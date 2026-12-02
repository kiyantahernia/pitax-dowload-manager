import type { DownloadItem } from '@shared/types';

export interface QueueEntry {
  id: string;
  priority: number; // higher = higher priority
  addedAt: number;
}

/**
 * Manages download queue ordering and concurrency slots.
 */
export class QueueManager {
  private queue: QueueEntry[] = [];
  private activeCount: number = 0;
  private maxParallel: number;

  constructor(maxParallel: number = 3) {
    this.maxParallel = maxParallel;
  }

  /** Add a download ID to the queue with optional priority */
  enqueue(id: string, priority: number = 0): void {
    // Remove if already in queue
    this.queue = this.queue.filter((e) => e.id !== id);
    this.queue.push({ id, priority, addedAt: Date.now() });
    this.sortQueue();
  }

  /** Remove a download from the queue */
  dequeue(id: string): void {
    this.queue = this.queue.filter((e) => e.id !== id);
  }

  /** Get the next download ID that should start (or null if at capacity) */
  getNext(): string | null {
    if (this.activeCount >= this.maxParallel) return null;
    if (this.queue.length === 0) return null;
    const entry = this.queue.shift()!;
    return entry.id;
  }

  /** Peek at all queued IDs in priority order */
  peekAll(): string[] {
    return this.queue.map((e) => e.id);
  }

  /** Reorder a download in the queue (move to a specific position) */
  reorder(id: string, newIndex: number): void {
    const idx = this.queue.findIndex((e) => e.id === id);
    if (idx === -1) return;

    const [entry] = this.queue.splice(idx, 1);
    const clampedIndex = Math.max(0, Math.min(newIndex, this.queue.length));
    this.queue.splice(clampedIndex, 0, entry);
  }

  /** Mark a download as started (consuming a parallel slot) */
  markActive(): void {
    this.activeCount++;
  }

  /** Mark a download as finished (freeing a parallel slot) */
  markInactive(): void {
    this.activeCount = Math.max(0, this.activeCount - 1);
  }

  /** Get current active count */
  getActiveCount(): number {
    return this.activeCount;
  }

  /** Check if there is room for more parallel downloads */
  hasCapacity(): boolean {
    return this.activeCount < this.maxParallel;
  }

  /** Update the max parallel downloads limit */
  setMaxParallel(max: number): void {
    this.maxParallel = max;
  }

  /** Get current queue size */
  size(): number {
    return this.queue.length;
  }

  /** Check if a download is currently queued */
  isQueued(id: string): boolean {
    return this.queue.some((e) => e.id === id);
  }

  /** Clear the entire queue */
  clear(): void {
    this.queue = [];
  }

  private sortQueue(): void {
    this.queue.sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return a.addedAt - b.addedAt;
    });
  }
}
