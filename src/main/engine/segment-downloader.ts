import * as http from 'node:http';
import * as https from 'node:https';
import * as fs from 'node:fs';
import { URL } from 'node:url';
import { ENGINE } from '@shared/constants';
import type { SegmentState } from '@shared/types';
import { SpeedLimiter } from './speed-limiter';
import { filterHeadersForRedirect, sanitizeDownloadUrl } from '../security';

// Reusable Keep-Alive HTTP/HTTPS Agents tuned for normal home routers & PCs
const sharedHttpAgent = new http.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 32,
  maxFreeSockets: 16,
  timeout: 45000,
});

const sharedHttpsAgent = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: 30000,
  maxSockets: 32,
  maxFreeSockets: 16,
  timeout: 45000,
});

export interface SegmentDownloaderOptions {
  id: number;
  url: string;
  fd: number; // file descriptor of the output file
  startByte: number;
  endByte: number;
  downloadedBytes?: number; // for resume
  userAgent: string;
  speedLimiter: SpeedLimiter;
  headers?: Record<string, string>;
  maxRetries: number;
  retryDelay: number; // seconds
  autoRetry: boolean;
  onProgress: (segmentId: number, bytesDownloaded: number) => void;
  onComplete: (segmentId: number) => void;
  onError: (segmentId: number, error: Error) => void;
}

/**
 * Write complete buffer at offset, handling any short writes cleanly.
 */
function writeAllSync(fd: number, buf: Buffer, length: number, position: number): void {
  let written = 0;
  while (written < length) {
    const chunkWritten = fs.writeSync(fd, buf, written, length - written, position + written);
    if (chunkWritten <= 0) {
      throw new Error('Failed to write full chunk to disk');
    }
    written += chunkWritten;
  }
}

/**
 * Downloads a specific byte range of a file using HTTP Range requests.
 * Uses 256 KB batch write buffers and persistent sockets for smooth disk I/O.
 */
export class SegmentDownloader {
  private opts: SegmentDownloaderOptions;
  private currentRequest: http.ClientRequest | null = null;
  private _downloadedBytes: number;
  private _flushedBytes: number;
  private _status: SegmentState['status'] = 'pending';
  private _speed: number = 0;
  private retryCount: number = 0;
  private aborted: boolean = false;
  private destroyed: boolean = false;

  // Batch Disk Write Buffer (256 KB aligned for optimal home SSD/HDD I/O & low RAM)
  private writeBuffers: Buffer[] = [];
  private bufferedBytes: number = 0;
  private readonly FLUSH_THRESHOLD = 256 * 1024; // 256 KB

  constructor(opts: SegmentDownloaderOptions) {
    this.opts = opts;
    const initialBytes = opts.downloadedBytes ?? 0;
    this._downloadedBytes = initialBytes;
    this._flushedBytes = initialBytes;
  }

  /** Get current state */
  getState(): SegmentState {
    return {
      id: this.opts.id,
      startByte: this.opts.startByte,
      endByte: this.opts.endByte,
      downloadedBytes: this._downloadedBytes,
      speed: this._speed,
      status: this._status,
    };
  }

  get downloadedBytes(): number {
    return this._downloadedBytes;
  }

  get status(): SegmentState['status'] {
    return this._status;
  }

  get startByte(): number {
    return this.opts.startByte;
  }

  get endByte(): number {
    return this.opts.endByte;
  }

  get remainingBytes(): number {
    const total = this.opts.endByte - this.opts.startByte + 1;
    return Math.max(0, total - this._downloadedBytes);
  }

  /**
   * Dynamically truncate this segment's end byte when stealing work for another connection.
   */
  setEndByte(newEndByte: number): void {
    this.opts.endByte = newEndByte;
    const currentPos = this.opts.startByte + this._downloadedBytes;
    if (currentPos > newEndByte && this._status === 'downloading') {
      if (this.currentRequest) {
        this.currentRequest.destroy();
        this.currentRequest = null;
      }
      this.flushBuffer();
      this._status = 'completed';
      this.opts.onComplete(this.opts.id);
    }
  }

  /** Start downloading this segment */
  start(): void {
    if (this.destroyed) return;
    if (this._status === 'completed') return;

    this.aborted = false;
    this._status = 'downloading';
    this.doRequest(this.opts.url, 0, this.opts.headers);
  }

  /** Pause this segment (abort current request safely after flushing disk buffer) */
  pause(): void {
    if (this._status !== 'downloading') return;
    this.aborted = true;
    this._status = 'paused';
    this._speed = 0;
    this.flushBuffer();
    if (this.currentRequest) {
      this.currentRequest.destroy();
      this.currentRequest = null;
    }
  }

  /** Resume this segment */
  resume(): void {
    if (this._status !== 'paused') return;
    this.start();
  }

  /** Cancel and destroy this segment */
  cancel(): void {
    this.destroyed = true;
    this.aborted = true;
    this._status = 'failed';
    this._speed = 0;
    this.writeBuffers = [];
    this.bufferedBytes = 0;
    if (this.currentRequest) {
      this.currentRequest.destroy();
      this.currentRequest = null;
    }
  }

  private flushBuffer(): void {
    if (this.writeBuffers.length === 0 || this.bufferedBytes === 0) return;

    const toWrite = Buffer.concat(this.writeBuffers, this.bufferedBytes);
    this.writeBuffers = [];
    const count = this.bufferedBytes;
    this.bufferedBytes = 0;

    const writePosition = this.opts.startByte + this._flushedBytes;
    try {
      writeAllSync(this.opts.fd, toWrite, count, writePosition);
      this._flushedBytes += count;
    } catch (err) {
      this.handleError(err instanceof Error ? err : new Error('File write error'));
    }
  }

  private doRequest(
    urlStr: string,
    redirectCount: number,
    activeHeaders?: Record<string, string>
  ): void {
    if (this.aborted || this.destroyed) return;

    const safeUrl = sanitizeDownloadUrl(urlStr);
    if (!safeUrl) {
      this.handleError(new Error('Invalid or unsupported protocol in URL'));
      return;
    }

    const parsed = new URL(safeUrl);
    const isHttps = parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const agent = isHttps ? sharedHttpsAgent : sharedHttpAgent;

    const rangeStart = this.opts.startByte + this._flushedBytes;
    const rangeEnd = this.opts.endByte;

    // Reset buffered un-flushed data if resuming/retrying from flushed offset
    this.writeBuffers = [];
    this.bufferedBytes = 0;
    this._downloadedBytes = this._flushedBytes;

    // If we already have all bytes for this segment
    if (rangeStart > rangeEnd) {
      this._status = 'completed';
      this.opts.onComplete(this.opts.id);
      return;
    }

    const isBounded = rangeEnd < Number.MAX_SAFE_INTEGER;
    const headers: Record<string, string> = {
      ...(activeHeaders ?? {}),
      'User-Agent': this.opts.userAgent,
      Connection: 'keep-alive',
    };
    if (isBounded) {
      headers.Range = `bytes=${rangeStart}-${rangeEnd}`;
    } else if (rangeStart > 0) {
      headers.Range = `bytes=${rangeStart}-`;
    }

    const requestOptions: http.RequestOptions = {
      hostname: parsed.hostname,
      port: parsed.port || (isHttps ? 443 : 80),
      path: parsed.pathname + parsed.search,
      method: 'GET',
      headers,
      agent,
      timeout: ENGINE.CONNECTION_TIMEOUT,
    };

    const req = transport.request(requestOptions, (res) => {
      // Handle redirects safely (strip sensitive headers across origins)
      if (
        res.statusCode &&
        [301, 302, 303, 307, 308].includes(res.statusCode) &&
        res.headers.location
      ) {
        res.resume();
        if (redirectCount >= ENGINE.MAX_REDIRECTS) {
          this.handleError(new Error(`Too many redirects (${ENGINE.MAX_REDIRECTS})`));
          return;
        }
        try {
          const nextUrl = new URL(res.headers.location, safeUrl).toString();
          const safeNextUrl = sanitizeDownloadUrl(nextUrl);
          if (!safeNextUrl) {
            this.handleError(new Error('Blocked unsafe redirect target protocol'));
            return;
          }
          const nextHeaders = filterHeadersForRedirect(activeHeaders, safeUrl, safeNextUrl);
          this.doRequest(safeNextUrl, redirectCount + 1, nextHeaders);
        } catch {
          this.handleError(new Error('Invalid redirect URL'));
        }
        return;
      }

      // Check for acceptable status codes (200 or 206)
      if (res.statusCode && res.statusCode !== 200 && res.statusCode !== 206) {
        res.resume();
        this.handleError(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
        return;
      }

      // Guard against servers ignoring Range when requesting non-zero start offset!
      if (res.statusCode === 200 && rangeStart > 0) {
        res.resume();
        this.handleError(new Error('Server ignored Range header (returned HTTP 200 for partial range)'));
        return;
      }

      if (res.socket) {
        res.socket.setNoDelay(true);
        res.socket.setKeepAlive(true, 30000);
        res.socket.setTimeout(ENGINE.SOCKET_TIMEOUT, () => {
          this.handleError(new Error('Socket timeout'));
          req.destroy();
        });
      }

      let finishedByRange = false;

      res.on('data', async (chunk: Buffer) => {
        if (this.aborted || this.destroyed || finishedByRange) {
          res.destroy();
          return;
        }

        // Clamp incoming data strictly to this segment's byte ceiling
        let effectiveChunk = chunk;
        if (isBounded) {
          const currentPos = this.opts.startByte + this._downloadedBytes;
          const remainingAllowed = this.opts.endByte - currentPos + 1;
          if (remainingAllowed <= 0) {
            finishedByRange = true;
            this.flushBuffer();
            res.destroy();
            if (this._status === 'downloading') {
              this._status = 'completed';
              this._speed = 0;
              this.currentRequest = null;
              this.opts.onComplete(this.opts.id);
            }
            return;
          }
          if (effectiveChunk.length > remainingAllowed) {
            effectiveChunk = chunk.subarray(0, remainingAllowed);
          }
        }

        // Speed limiting (Zero overhead when unlimited)
        if (this.opts.speedLimiter.isLimited()) {
          try {
            await this.opts.speedLimiter.acquire(effectiveChunk.length);
          } catch {
            return;
          }
        }

        if (this.aborted || this.destroyed || finishedByRange) return;

        // Buffer chunk for batch writing (256 KB alignment)
        this.writeBuffers.push(effectiveChunk);
        this.bufferedBytes += effectiveChunk.length;
        this._downloadedBytes += effectiveChunk.length;
        this.opts.onProgress(this.opts.id, effectiveChunk.length);

        if (this.bufferedBytes >= this.FLUSH_THRESHOLD) {
          this.flushBuffer();
        }

        // If segment reached its endByte (e.g., dynamically split), finish immediately
        if (isBounded && this.opts.startByte + this._downloadedBytes > this.opts.endByte) {
          finishedByRange = true;
          this.flushBuffer();
          res.destroy();
          if (this._status === 'downloading') {
            this._status = 'completed';
            this._speed = 0;
            this.currentRequest = null;
            this.opts.onComplete(this.opts.id);
          }
        }
      });

      res.on('end', () => {
        if (this.aborted || this.destroyed || finishedByRange) return;

        // Flush all remaining buffered bytes before completing
        this.flushBuffer();

        this._status = 'completed';
        this._speed = 0;
        this.currentRequest = null;
        this.opts.onComplete(this.opts.id);
      });

      res.on('error', (err: Error) => {
        if (this.aborted || this.destroyed || finishedByRange) return;
        this.handleError(err);
      });
    });

    req.on('socket', (socket) => {
      socket.setNoDelay(true);
      socket.setKeepAlive(true, 30000);
    });

    req.on('timeout', () => {
      req.destroy();
      this.handleError(new Error('Connection timeout'));
    });

    req.on('error', (err: Error) => {
      if (this.aborted || this.destroyed) return;
      this.handleError(err);
    });

    req.end();
    this.currentRequest = req;
  }

  private handleError(error: Error): void {
    if (this.aborted || this.destroyed) return;
    this.currentRequest = null;

    // Rollback un-flushed memory buffer so retry resumes cleanly from flushed offset
    this.writeBuffers = [];
    this.bufferedBytes = 0;
    this._downloadedBytes = this._flushedBytes;

    if (this.opts.autoRetry && this.retryCount < this.opts.maxRetries) {
      this.retryCount++;
      const delay = Math.min(
        ENGINE.RETRY_DELAY_BASE * Math.pow(2, this.retryCount - 1),
        ENGINE.RETRY_DELAY_MAX
      );
      setTimeout(() => {
        if (!this.aborted && !this.destroyed) {
          this.doRequest(this.opts.url, 0, this.opts.headers);
        }
      }, delay);
    } else {
      this._status = 'failed';
      this._speed = 0;
      this.opts.onError(this.opts.id, error);
    }
  }
}
