export type DownloadStatus =
  | 'pending'
  | 'resolving'
  | 'downloading'
  | 'paused'
  | 'completed'
  | 'failed'
  | 'queued'
  | 'scheduled'
  | 'merging'
  | 'cancelled';

/** Category for organizing downloaded files */
export type FileCategory =
  | 'general'
  | 'video'
  | 'music'
  | 'document'
  | 'program'
  | 'compressed';

/** State of an individual download segment */
export interface SegmentState {
  id: number;
  startByte: number;
  endByte: number;
  downloadedBytes: number;
  speed: number;
  status: 'pending' | 'downloading' | 'completed' | 'failed' | 'paused';
}

/** A single download item */
export interface DownloadItem {
  id: string;
  url: string;
  fileName: string;
  savePath: string;
  tempPath: string;
  fileSize: number;
  downloadedBytes: number;
  status: DownloadStatus;
  category: FileCategory;
  segments: SegmentState[];
  segmentCount: number;
  speed: number;
  averageSpeed: number;
  timeRemaining: number;
  progress: number;
  resumable: boolean;
  createdAt: number;
  completedAt?: number;
  scheduledAt?: number;
  error?: string;
  mimeType?: string;
  headers?: Record<string, string>;
}

/** Application settings */
export interface AppSettings {
  downloadDir: string;
  tempDir: string;
  maxParallelDownloads: number;
  defaultSegments: number;
  maxSegments: number;
  speedLimit: number; // bytes/sec, 0 = unlimited
  autoStartDownload: boolean;
  clipboardMonitor: boolean;
  minimizeToTray: boolean;
  startMinimized: boolean;
  showNotifications: boolean;
  soundOnComplete: boolean;
  language: 'en' | 'fa';
  theme: 'dark' | 'light' | 'system';
  autoRetry: boolean;
  maxRetries: number;
  retryDelay: number; // seconds
  userAgent: string;
}

/** Progress update sent from main to renderer */
export interface DownloadProgressUpdate {
  id: string;
  downloadedBytes: number;
  speed: number;
  averageSpeed: number;
  timeRemaining: number;
  progress: number;
  segments: SegmentState[];
  status: DownloadStatus;
}

/** Request to add a new download */
export interface AddDownloadRequest {
  url: string;
  fileName?: string;
  savePath?: string;
  category?: FileCategory;
  segments?: number;
  headers?: Record<string, string>;
  startImmediately?: boolean;
}

/** Request to add multiple downloads */
export interface BatchDownloadRequest {
  urls: string[];
  savePath?: string;
  category?: FileCategory;
}

/** Request to schedule a download */
export interface ScheduleRequest {
  id: string;
  startTime: number; // timestamp
  endTime?: number;  // timestamp, optional stop time
}

/** File info resolved from URL */
export interface ResolvedFileInfo {
  fileName: string;
  fileSize: number;
  resumable: boolean;
  mimeType: string;
  url: string; // final URL after redirects
}

/** Application statistics */
export interface AppStats {
  totalDownloads: number;
  completedDownloads: number;
  totalBytesDownloaded: number;
  activeDownloads: number;
  queuedDownloads: number;
  currentSpeed: number;
}
