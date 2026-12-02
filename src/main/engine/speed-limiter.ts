/**
 * Token-bucket rate limiter shared across all download segments.
 * When the limit is 0 (unlimited), acquire() resolves immediately.
 */
export class SpeedLimiter {
  private tokens: number;
  private limit: number; // bytes per second, 0 = unlimited
  private lastRefill: number;
  private waitQueue: Array<{ bytes: number; resolve: () => void }> = [];
  private refillTimer: ReturnType<typeof setInterval> | null = null;

  constructor(bytesPerSecond: number = 0) {
    this.limit = bytesPerSecond;
    this.tokens = bytesPerSecond > 0 ? bytesPerSecond : Infinity;
    this.lastRefill = Date.now();

    if (this.limit > 0) {
      this.startRefillTimer();
    }
  }

  /**
   * Check whether rate limiting is active.
   */
  isLimited(): boolean {
    return this.limit > 0;
  }

  /**
   * Request permission to transfer `bytes` bytes.
   * Resolves when enough tokens are available.
   */
  acquire(bytes: number): Promise<void> {
    if (this.limit <= 0) {
      return Promise.resolve();
    }

    if (this.tokens >= bytes) {
      this.tokens -= bytes;
      return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
      this.waitQueue.push({ bytes, resolve });
    });
  }

  /**
   * Update the rate limit. 0 = unlimited.
   */
  setLimit(bytesPerSecond: number): void {
    this.limit = bytesPerSecond;

    if (this.limit <= 0) {
      // Unlimited: resolve all waiting requests and stop timer
      this.tokens = Infinity;
      this.drainQueue();
      this.stopRefillTimer();
    } else {
      this.tokens = Math.min(this.tokens, this.limit);
      if (!this.refillTimer) {
        this.startRefillTimer();
      }
    }
  }

  /** Get the current limit in bytes/sec */
  getLimit(): number {
    return this.limit;
  }

  /** Destroy the limiter and release all waiters */
  destroy(): void {
    this.stopRefillTimer();
    this.drainQueue();
  }

  private startRefillTimer(): void {
    // Refill tokens every 50ms for smooth throttling
    const REFILL_INTERVAL_MS = 50;
    this.refillTimer = setInterval(() => {
      this.refill(REFILL_INTERVAL_MS);
    }, REFILL_INTERVAL_MS);
  }

  private stopRefillTimer(): void {
    if (this.refillTimer) {
      clearInterval(this.refillTimer);
      this.refillTimer = null;
    }
  }

  private refill(intervalMs: number): void {
    if (this.limit <= 0) return;

    const tokensToAdd = (this.limit * intervalMs) / 1000;
    this.tokens = Math.min(this.tokens + tokensToAdd, this.limit);
    this.lastRefill = Date.now();

    // Process waiting requests
    this.processQueue();
  }

  private processQueue(): void {
    while (this.waitQueue.length > 0) {
      const next = this.waitQueue[0];
      if (this.tokens >= next.bytes) {
        this.tokens -= next.bytes;
        this.waitQueue.shift();
        next.resolve();
      } else {
        break;
      }
    }
  }

  private drainQueue(): void {
    const queue = this.waitQueue.splice(0);
    for (const item of queue) {
      item.resolve();
    }
  }
}
