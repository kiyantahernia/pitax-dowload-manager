export interface ScheduledEntry {
  id: string;
  startTime: number;
  endTime?: number;
  startTimer: ReturnType<typeof setTimeout> | null;
  endTimer: ReturnType<typeof setTimeout> | null;
}

export type SchedulerCallback = (id: string, action: 'start' | 'stop') => void;

/**
 * Schedules downloads to start and optionally stop at specific times.
 */
export class Scheduler {
  private entries: Map<string, ScheduledEntry> = new Map();
  private callback: SchedulerCallback;

  constructor(callback: SchedulerCallback) {
    this.callback = callback;
  }

  /**
   * Schedule a download to start (and optionally stop) at specific times.
   * If the start time is in the past, the download starts immediately.
   */
  schedule(id: string, startTime: number, endTime?: number): void {
    // Cancel any existing schedule for this ID
    this.cancel(id);

    const now = Date.now();
    const entry: ScheduledEntry = {
      id,
      startTime,
      endTime,
      startTimer: null,
      endTimer: null,
    };

    // Schedule start
    const startDelay = Math.max(0, startTime - now);
    entry.startTimer = setTimeout(() => {
      this.callback(id, 'start');
      entry.startTimer = null;
    }, startDelay);

    // Schedule end (if provided)
    if (endTime && endTime > now) {
      const endDelay = Math.max(0, endTime - now);
      entry.endTimer = setTimeout(() => {
        this.callback(id, 'stop');
        entry.endTimer = null;
        // Clean up entry after both timers have fired
        if (!entry.startTimer) {
          this.entries.delete(id);
        }
      }, endDelay);
    }

    this.entries.set(id, entry);
  }

  /** Cancel a scheduled download */
  cancel(id: string): void {
    const entry = this.entries.get(id);
    if (!entry) return;

    if (entry.startTimer) {
      clearTimeout(entry.startTimer);
      entry.startTimer = null;
    }
    if (entry.endTimer) {
      clearTimeout(entry.endTimer);
      entry.endTimer = null;
    }

    this.entries.delete(id);
  }

  /** Get all scheduled download IDs and their times */
  getScheduled(): Array<{ id: string; startTime: number; endTime?: number }> {
    const result: Array<{ id: string; startTime: number; endTime?: number }> = [];
    for (const entry of this.entries.values()) {
      result.push({
        id: entry.id,
        startTime: entry.startTime,
        endTime: entry.endTime,
      });
    }
    return result;
  }

  /** Check if a download is scheduled */
  isScheduled(id: string): boolean {
    return this.entries.has(id);
  }

  /** Destroy all scheduled timers */
  destroy(): void {
    for (const entry of this.entries.values()) {
      if (entry.startTimer) clearTimeout(entry.startTimer);
      if (entry.endTimer) clearTimeout(entry.endTimer);
    }
    this.entries.clear();
  }
}
