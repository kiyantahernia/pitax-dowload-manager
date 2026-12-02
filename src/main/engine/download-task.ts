import { EventEmitter } from 'node:events';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as http from 'node:http';
import * as https from 'node:https';
import { URL } from 'node:url';
import { ENGINE, CATEGORY_EXTENSIONS } from '@shared/constants';
import type {
  DownloadItem,
  DownloadStatus,
  DownloadProgressUpdate,
  FileCategory,
  ResolvedFileInfo,
  SegmentState,
  AppSettings,
} from '@shared/types';
import { SegmentDownloader } from './segment-downloader';
import { SpeedLimiter } from './speed-limiter';
import {
  filterHeadersForRedirect,
  getUniqueTargetPath,
  resolveSafeTargetPath,
  sanitizeDownloadUrl,
  sanitizeFileName,
} from '../security';

export interface DownloadTaskOptions {
  id: string;
  url: string;
  fileName?: string;
  savePath: string;
  tempPath: string;
  category?: FileCategory;
  segments?: number;
  headers?: Record<string, string>;
  settings: AppSettings;
  speedLimiter: SpeedLimiter;
  existingItem?: DownloadItem;
}

export interface DownloadTaskEvents {
  progress: [DownloadProgressUpdate];
  completed: [DownloadItem];
  failed: [DownloadItem];
  'status-changed': [{ id: string; status: DownloadStatus }];
}

/**
 * Manages a single download operation:
 * URL resolution (HEAD + Range fallback), safe file allocation,
 * multi-threaded segments with dynamic splitting, and resume/retry.
 */
export class DownloadTask extends EventEmitter {
  private item: DownloadItem;
  private segmentDownloaders: SegmentDownloader[] = [];
  private speedLimiter: SpeedLimiter;
  private settings: AppSettings;
  private progressTimer: ReturnType<typeof setInterval> | null = null;
  private fd: number | null = null;
  private speedSamples: Array<{ time: number; bytes: number }> = [];
  private totalBytesAtLastSample: number = 0;
  private startTime: number = 0;
  private resolved: boolean = false;

  constructor(opts: DownloadTaskOptions) {
    super();

    this.settings = opts.settings;
    this.speedLimiter = opts.speedLimiter;

    if (opts.existingItem) {
      this.item = {
        ...opts.existingItem,
        fileName: sanitizeFileName(opts.existingItem.fileName),
      };
      this.resolved = this.item.fileSize > 0;
    } else {
      const initialName = opts.fileName
        ? sanitizeFileName(opts.fileName)
        : this.extractFileName(opts.url);
      const safePathInfo = resolveSafeTargetPath(
        opts.savePath,
        initialName,
        opts.settings.downloadDir || opts.savePath
      );

      this.item = {
        id: opts.id,
        url: opts.url,
        fileName: safePathInfo.safeFileName,
        savePath: safePathInfo.saveDir,
        tempPath: opts.tempPath,
        fileSize: 0,
        downloadedBytes: 0,
        status: 'pending',
        category: opts.category || this.detectCategory(safePathInfo.safeFileName),
        segments: [],
        segmentCount: opts.segments || opts.settings.defaultSegments,
        speed: 0,
        averageSpeed: 0,
        timeRemaining: 0,
        progress: 0,
        resumable: false,
        createdAt: Date.now(),
        headers: opts.headers,
      };
    }
  }

  getItem(): DownloadItem {
    return { ...this.item };
  }

  get id(): string {
    return this.item.id;
  }

  get status(): DownloadStatus {
    return this.item.status;
  }

  async start(): Promise<void> {
    if (this.item.status === 'completed') return;

    try {
      // Validate URL before resolving
      const validUrl = sanitizeDownloadUrl(this.item.url);
      if (!validUrl) {
        throw new Error('Invalid or unsupported download URL');
      }
      this.item.url = validUrl;

      // Resolve file info if not already done
      if (!this.resolved) {
        this.setStatus('resolving');
        const info = await this.resolveFileInfo(this.item.url, 0, this.item.headers);
        this.item.headers = filterHeadersForRedirect(this.item.headers, this.item.url, info.url);
        this.item.url = info.url;
        this.item.fileSize = info.fileSize;
        this.item.resumable = info.resumable;
        this.item.mimeType = info.mimeType;

        if (!this.item.fileName || this.item.fileName === 'download') {
          this.item.fileName = sanitizeFileName(info.fileName);
        } else {
          this.item.fileName = sanitizeFileName(this.item.fileName);
        }
        this.item.category = this.detectCategory(this.item.fileName);
        this.resolved = true;
      }

      // Resolve safe target path and prevent clobbering unrelated files on disk
      const safePathInfo = resolveSafeTargetPath(
        this.item.savePath,
        this.item.fileName,
        this.settings.downloadDir || this.item.savePath
      );
      this.item.savePath = safePathInfo.saveDir;
      fs.mkdirSync(this.item.savePath, { recursive: true });
      fs.mkdirSync(this.item.tempPath, { recursive: true });

      const unique = getUniqueTargetPath(this.item.savePath, safePathInfo.safeFileName);
      this.item.fileName = unique.fileName;
      const outputPath = unique.fullPath;

      // Determine segment count
      const segCount = this.calculateSegmentCount();
      this.item.segmentCount = segCount;

      // Pre-allocate or create output file safely
      if (this.item.fileSize > 0) {
        const fd = fs.openSync(outputPath, 'w');
        const zeroBuf = Buffer.alloc(1, 0);
        fs.writeSync(fd, zeroBuf, 0, 1, this.item.fileSize - 1);
        fs.closeSync(fd);
      } else {
        fs.writeFileSync(outputPath, Buffer.alloc(0));
      }

      // Open file descriptor for random-offset writes
      this.fd = fs.openSync(outputPath, 'r+');

      // Create segment downloaders
      this.createSegments();

      this.setStatus('downloading');
      this.startTime = Date.now();
      this.totalBytesAtLastSample = this.item.downloadedBytes;
      this.speedSamples = [];

      this.startProgressTimer();

      for (const seg of this.segmentDownloaders) {
        seg.start();
      }
    } catch (err) {
      this.item.error = err instanceof Error ? err.message : 'Failed to start download';
      this.setStatus('failed');
      this.emit('failed', this.getItem());
      this.cleanup();
    }
  }

  pause(): void {
    if (this.item.status !== 'downloading') return;

    for (const seg of this.segmentDownloaders) {
      seg.pause();
    }

    this.item.speed = 0;
    this.recalculateDownloadedBytes();
    this.setStatus('paused');
    this.stopProgressTimer();
    this.saveSegmentState();
    this.closeFd();
  }

  async resume(): Promise<void> {
    if (this.item.status !== 'paused') return;

    try {
      const safePathInfo = resolveSafeTargetPath(
        this.item.savePath,
        this.item.fileName,
        this.settings.downloadDir || this.item.savePath
      );
      const outputPath = safePathInfo.fullPath;

      // If no segments were ever created (e.g. interrupted before start), run start()
      if (!this.item.segments || this.item.segments.length === 0 || !fs.existsSync(outputPath)) {
        this.item.downloadedBytes = 0;
        this.item.progress = 0;
        this.resolved = false;
        await this.start();
        return;
      }

      this.fd = fs.openSync(outputPath, 'r+');
      this.recreateSegmentsFromState();

      this.setStatus('downloading');
      this.startTime = Date.now();
      this.recalculateDownloadedBytes();
      this.totalBytesAtLastSample = this.item.downloadedBytes;
      this.speedSamples = [];

      this.startProgressTimer();

      for (const seg of this.segmentDownloaders) {
        if (seg.status !== 'completed') {
          seg.start();
        }
      }
    } catch (err) {
      this.item.error = err instanceof Error ? err.message : 'Failed to resume download';
      this.setStatus('failed');
      this.emit('failed', this.getItem());
      this.cleanup();
    }
  }

  cancel(): void {
    for (const seg of this.segmentDownloaders) {
      seg.cancel();
    }

    this.item.speed = 0;
    this.setStatus('cancelled');
    this.stopProgressTimer();
    this.cleanup();

    try {
      const safePathInfo = resolveSafeTargetPath(
        this.item.savePath,
        this.item.fileName,
        this.settings.downloadDir || this.item.savePath
      );
      if (fs.existsSync(safePathInfo.fullPath)) {
        fs.unlinkSync(safePathInfo.fullPath);
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  async retry(): Promise<void> {
    if (this.item.status !== 'failed' && this.item.status !== 'cancelled') return;

    this.item.downloadedBytes = 0;
    this.item.progress = 0;
    this.item.speed = 0;
    this.item.averageSpeed = 0;
    this.item.timeRemaining = 0;
    this.item.error = undefined;
    this.item.segments = [];
    this.segmentDownloaders = [];
    this.resolved = false;

    await this.start();
  }

  deleteFile(): void {
    try {
      const safePathInfo = resolveSafeTargetPath(
        this.item.savePath,
        this.item.fileName,
        this.settings.downloadDir || this.item.savePath
      );
      if (fs.existsSync(safePathInfo.fullPath)) {
        fs.unlinkSync(safePathInfo.fullPath);
      }
    } catch {
      // Ignore
    }
  }

  /**
   * Resolve file information from a URL via HEAD with automatic GET Range=0-0 fallback.
   */
  static resolveUrl(url: string, userAgent: string): Promise<ResolvedFileInfo> {
    return new DownloadTask({
      id: 'temp',
      url,
      savePath: '',
      tempPath: '',
      settings: { userAgent } as AppSettings,
      speedLimiter: new SpeedLimiter(0),
    }).resolveFileInfo(url);
  }

  private resolveFileInfo(
    urlStr: string,
    redirectCount: number = 0,
    activeHeaders?: Record<string, string>
  ): Promise<ResolvedFileInfo> {
    return this.probeUrl(urlStr, 'HEAD', redirectCount, activeHeaders).catch(async () => {
      // Many CDNs block HEAD (403/405/501) or omit Content-Length: fall back to 1-byte Range GET
      return this.probeUrl(urlStr, 'GET', redirectCount, activeHeaders);
    });
  }

  private probeUrl(
    urlStr: string,
    method: 'HEAD' | 'GET',
    redirectCount: number = 0,
    activeHeaders?: Record<string, string>
  ): Promise<ResolvedFileInfo> {
    return new Promise((resolve, reject) => {
      const safeUrl = sanitizeDownloadUrl(urlStr);
      if (!safeUrl) {
        reject(new Error('Invalid or unsupported URL protocol'));
        return;
      }

      const parsed = new URL(safeUrl);
      const isHttps = parsed.protocol === 'https:';
      const transport = isHttps ? https : http;

      const reqHeaders: Record<string, string> = {
        ...(activeHeaders ?? {}),
        'User-Agent': this.settings.userAgent,
      };
      if (method === 'GET') {
        reqHeaders.Range = 'bytes=0-0';
      }

      const req = transport.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (isHttps ? 443 : 80),
          path: parsed.pathname + parsed.search,
          method,
          headers: reqHeaders,
          timeout: ENGINE.CONNECTION_TIMEOUT,
        },
        (res) => {
          if (
            res.statusCode &&
            [301, 302, 303, 307, 308].includes(res.statusCode) &&
            res.headers.location
          ) {
            res.resume();
            if (redirectCount >= ENGINE.MAX_REDIRECTS) {
              reject(new Error('Too many redirects'));
              return;
            }
            try {
              const nextUrl = new URL(res.headers.location, safeUrl).toString();
              const safeNextUrl = sanitizeDownloadUrl(nextUrl);
              if (!safeNextUrl) {
                reject(new Error('Unsafe redirect protocol blocked'));
                return;
              }
              const nextHeaders = filterHeadersForRedirect(activeHeaders, safeUrl, safeNextUrl);
              this.probeUrl(safeNextUrl, method, redirectCount + 1, nextHeaders)
                .then(resolve)
                .catch(reject);
            } catch {
              reject(new Error('Invalid redirect URL'));
            }
            return;
          }

          if (res.statusCode && res.statusCode >= 400) {
            res.destroy();
            reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
            return;
          }

          // Abort GET body immediately after reading headers
          res.destroy();

          let fileSize = 0;
          let resumable = false;

          const contentRange = res.headers['content-range'];
          if (typeof contentRange === 'string') {
            const match = contentRange.match(/bytes\s+\d+-\d+\/(\d+)/i);
            if (match) {
              fileSize = parseInt(match[1], 10) || 0;
              resumable = fileSize > 0;
            }
          }

          if (fileSize === 0) {
            fileSize = parseInt(res.headers['content-length'] || '0', 10) || 0;
            resumable = res.headers['accept-ranges'] === 'bytes' && fileSize > 0;
          }

          const contentType = res.headers['content-type'] || 'application/octet-stream';
          const fileName =
            this.extractFileNameFromHeaders(res.headers) || this.extractFileName(safeUrl);

          resolve({
            fileName: sanitizeFileName(fileName),
            fileSize,
            resumable,
            mimeType: contentType.split(';')[0].trim(),
            url: safeUrl,
          });
        }
      );

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Connection timeout'));
      });

      req.on('error', reject);
      req.end();
    });
  }

  private extractFileNameFromHeaders(headers: http.IncomingHttpHeaders): string | null {
    const cd = headers['content-disposition'];
    if (!cd) return null;

    const starMatch = cd.match(/filename\*\s*=\s*(?:UTF-8''|utf-8'')([^;\s]+)/i);
    if (starMatch) {
      return sanitizeFileName(starMatch[1]);
    }

    const match = cd.match(/filename\s*=\s*"?([^";\r\n]+)"?/i);
    if (match) {
      return sanitizeFileName(match[1]);
    }

    return null;
  }

  private extractFileName(urlStr: string): string {
    try {
      const parsed = new URL(urlStr);
      const pathSegments = parsed.pathname.split('/').filter(Boolean);
      const last = pathSegments[pathSegments.length - 1];
      if (last) {
        return sanitizeFileName(last);
      }
    } catch {
      // Ignore
    }
    return 'download';
  }

  private detectCategory(fileName: string): FileCategory {
    const ext = path.extname(fileName).toLowerCase().replace('.', '');
    for (const [cat, exts] of Object.entries(CATEGORY_EXTENSIONS)) {
      if ((exts as string[]).includes(ext)) {
        return cat as FileCategory;
      }
    }
    return 'general';
  }

  private calculateSegmentCount(): number {
    const { fileSize, resumable } = this.item;

    if (!resumable || fileSize <= 0) return 1;
    if (fileSize < ENGINE.MIN_SEGMENT_SIZE * 2) return 1;

    const maxAllowed = Math.min(32, Math.max(this.settings.maxSegments || 16, this.settings.defaultSegments || 8));
    let count = this.item.segmentCount || this.settings.defaultSegments;
    count = Math.min(count, maxAllowed);

    const maxBySize = Math.floor(fileSize / ENGINE.MIN_SEGMENT_SIZE);
    count = Math.min(count, maxBySize);

    return Math.max(1, count);
  }

  private createSegments(): void {
    this.segmentDownloaders = [];
    const { fileSize } = this.item;
    const segCount = this.item.segmentCount;

    if (fileSize <= 0 || segCount <= 1) {
      const seg = new SegmentDownloader({
        id: 0,
        url: this.item.url,
        fd: this.fd!,
        startByte: 0,
        endByte: fileSize > 0 ? fileSize - 1 : Number.MAX_SAFE_INTEGER,
        userAgent: this.settings.userAgent,
        speedLimiter: this.speedLimiter,
        headers: this.item.headers,
        maxRetries: this.settings.maxRetries,
        retryDelay: this.settings.retryDelay,
        autoRetry: this.settings.autoRetry,
        onProgress: this.onSegmentProgress.bind(this),
        onComplete: this.onSegmentComplete.bind(this),
        onError: this.onSegmentError.bind(this),
      });
      this.segmentDownloaders.push(seg);
      this.item.segments = [seg.getState()];
      return;
    }

    const segmentSize = Math.ceil(fileSize / segCount);
    const segments: SegmentState[] = [];

    for (let i = 0; i < segCount; i++) {
      const startByte = i * segmentSize;
      const endByte = Math.min((i + 1) * segmentSize - 1, fileSize - 1);

      const seg = new SegmentDownloader({
        id: i,
        url: this.item.url,
        fd: this.fd!,
        startByte,
        endByte,
        userAgent: this.settings.userAgent,
        speedLimiter: this.speedLimiter,
        headers: this.item.headers,
        maxRetries: this.settings.maxRetries,
        retryDelay: this.settings.retryDelay,
        autoRetry: this.settings.autoRetry,
        onProgress: this.onSegmentProgress.bind(this),
        onComplete: this.onSegmentComplete.bind(this),
        onError: this.onSegmentError.bind(this),
      });

      this.segmentDownloaders.push(seg);
      segments.push(seg.getState());
    }

    this.item.segments = segments;
  }

  private recreateSegmentsFromState(): void {
    this.segmentDownloaders = [];

    for (const segState of this.item.segments) {
      const seg = new SegmentDownloader({
        id: segState.id,
        url: this.item.url,
        fd: this.fd!,
        startByte: segState.startByte,
        endByte: segState.endByte,
        downloadedBytes: segState.downloadedBytes,
        userAgent: this.settings.userAgent,
        speedLimiter: this.speedLimiter,
        headers: this.item.headers,
        maxRetries: this.settings.maxRetries,
        retryDelay: this.settings.retryDelay,
        autoRetry: this.settings.autoRetry,
        onProgress: this.onSegmentProgress.bind(this),
        onComplete: this.onSegmentComplete.bind(this),
        onError: this.onSegmentError.bind(this),
      });
      this.segmentDownloaders.push(seg);
    }
  }

  private recalculateDownloadedBytes(): void {
    if (this.segmentDownloaders.length === 0) return;
    const total = this.segmentDownloaders.reduce((sum, s) => sum + s.downloadedBytes, 0);
    this.item.downloadedBytes =
      this.item.fileSize > 0 ? Math.min(this.item.fileSize, total) : total;
  }

  private onSegmentProgress(_segmentId: number, _bytesJustDownloaded: number): void {
    this.recalculateDownloadedBytes();
  }

  private onSegmentComplete(_segmentId: number): void {
    this.recalculateDownloadedBytes();
    this.updateSegmentStates();

    const allDone = this.segmentDownloaders.every((s) => s.status === 'completed');

    if (allDone) {
      this.item.progress = 100;
      this.item.speed = 0;
      this.item.timeRemaining = 0;
      this.item.completedAt = Date.now();
      this.setStatus('completed');
      this.stopProgressTimer();
      this.cleanup();
      this.emit('completed', this.getItem());
      return;
    }

    if (this.item.resumable && this.item.fileSize > 0) {
      this.tryDynamicSplit();
    }
  }

  private tryDynamicSplit(): void {
    const cap = Math.min(32, Math.max(this.settings.maxSegments || 16, this.settings.defaultSegments || 8));
    if (this.segmentDownloaders.length >= cap) {
      return;
    }

    let largestSeg: SegmentDownloader | null = null;
    let maxRemaining = 0;

    for (const seg of this.segmentDownloaders) {
      if (seg.status === 'downloading') {
        const rem = seg.remainingBytes;
        if (rem > maxRemaining) {
          maxRemaining = rem;
          largestSeg = seg;
        }
      }
    }

    const MIN_SPLIT_SIZE = 1024 * 1024; // 1 MB
    if (!largestSeg || maxRemaining < MIN_SPLIT_SIZE * 2) {
      return;
    }

    const currentPos = largestSeg.startByte + largestSeg.downloadedBytes;
    const endPos = largestSeg.endByte;
    const remainingToDownload = endPos - currentPos;

    if (remainingToDownload < MIN_SPLIT_SIZE * 2) {
      return;
    }

    const half = Math.floor(remainingToDownload / 2);
    const newEndForCurrent = currentPos + half;
    const newStartForNew = newEndForCurrent + 1;

    largestSeg.setEndByte(newEndForCurrent);

    const newId = this.segmentDownloaders.length;
    const newSeg = new SegmentDownloader({
      id: newId,
      url: this.item.url,
      fd: this.fd!,
      startByte: newStartForNew,
      endByte: endPos,
      userAgent: this.settings.userAgent,
      speedLimiter: this.speedLimiter,
      headers: this.item.headers,
      maxRetries: this.settings.maxRetries,
      retryDelay: this.settings.retryDelay,
      autoRetry: this.settings.autoRetry,
      onProgress: this.onSegmentProgress.bind(this),
      onComplete: this.onSegmentComplete.bind(this),
      onError: this.onSegmentError.bind(this),
    });

    this.segmentDownloaders.push(newSeg);
    this.item.segmentCount = this.segmentDownloaders.length;
    this.updateSegmentStates();

    newSeg.start();
  }

  private onSegmentError(_segmentId: number, error: Error): void {
    this.recalculateDownloadedBytes();
    this.updateSegmentStates();

    const allFailed = this.segmentDownloaders.every(
      (s) => s.status === 'failed' || s.status === 'completed'
    );
    const anyDownloading = this.segmentDownloaders.some(
      (s) => s.status === 'downloading'
    );

    if (allFailed && !anyDownloading) {
      this.item.error = error.message;
      this.item.speed = 0;
      this.setStatus('failed');
      this.stopProgressTimer();
      this.cleanup();
      this.emit('failed', this.getItem());
    }
  }

  private updateSegmentStates(): void {
    this.item.segments = this.segmentDownloaders.map((s) => s.getState());
  }

  private startProgressTimer(): void {
    this.stopProgressTimer();
    this.progressTimer = setInterval(() => {
      this.emitProgress();
    }, ENGINE.PROGRESS_INTERVAL);
  }

  private stopProgressTimer(): void {
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private emitProgress(): void {
    if (this.item.status !== 'downloading') return;

    this.recalculateDownloadedBytes();
    this.updateSegmentStates();

    const now = Date.now();
    const currentBytes = this.item.downloadedBytes;
    this.speedSamples.push({ time: now, bytes: currentBytes });

    const windowMs = ENGINE.SPEED_SAMPLE_WINDOW * 1000;
    this.speedSamples = this.speedSamples.filter((s) => now - s.time < windowMs);

    if (this.speedSamples.length >= 2) {
      const oldest = this.speedSamples[0];
      const timeDelta = (now - oldest.time) / 1000;
      const bytesDelta = Math.max(0, currentBytes - oldest.bytes);
      this.item.speed = timeDelta > 0 ? bytesDelta / timeDelta : 0;
    } else {
      this.item.speed = 0;
    }

    const totalElapsed = (now - this.startTime) / 1000;
    if (totalElapsed > 0) {
      this.item.averageSpeed =
        Math.max(0, this.item.downloadedBytes - this.totalBytesAtLastSample) / totalElapsed;
    }

    if (this.item.fileSize > 0) {
      this.item.progress = Math.min(
        100,
        (this.item.downloadedBytes / this.item.fileSize) * 100
      );
    }

    if (this.item.speed > 0 && this.item.fileSize > 0) {
      const remaining = Math.max(0, this.item.fileSize - this.item.downloadedBytes);
      this.item.timeRemaining = remaining / this.item.speed;
    } else {
      this.item.timeRemaining = 0;
    }

    const update: DownloadProgressUpdate = {
      id: this.item.id,
      downloadedBytes: this.item.downloadedBytes,
      speed: this.item.speed,
      averageSpeed: this.item.averageSpeed,
      timeRemaining: this.item.timeRemaining,
      progress: this.item.progress,
      segments: this.item.segments,
      status: this.item.status,
    };

    this.emit('progress', update);
  }

  private setStatus(status: DownloadStatus): void {
    this.item.status = status;
    this.emit('status-changed', { id: this.item.id, status });
  }

  private saveSegmentState(): void {
    this.updateSegmentStates();
  }

  private closeFd(): void {
    if (this.fd !== null) {
      try {
        fs.closeSync(this.fd);
      } catch {
        // Ignore
      }
      this.fd = null;
    }
  }

  private cleanup(): void {
    this.closeFd();
  }
}
