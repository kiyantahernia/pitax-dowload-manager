export const IPC = {
  DOWNLOAD_ADD: 'download:add',
  DOWNLOAD_PAUSE: 'download:pause',
  DOWNLOAD_RESUME: 'download:resume',
  DOWNLOAD_CANCEL: 'download:cancel',
  DOWNLOAD_DELETE: 'download:delete',
  DOWNLOAD_RETRY: 'download:retry',
  DOWNLOAD_PAUSE_ALL: 'download:pause-all',
  DOWNLOAD_RESUME_ALL: 'download:resume-all',
  DOWNLOAD_ADD_BATCH: 'download:add-batch',
  DOWNLOAD_SCHEDULE: 'download:schedule',
  DOWNLOAD_RESOLVE_URL: 'download:resolve-url',

  DOWNLOAD_PROGRESS: 'download:progress',
  DOWNLOAD_COMPLETED: 'download:completed',
  DOWNLOAD_FAILED: 'download:failed',
  DOWNLOAD_ADDED: 'download:added',
  DOWNLOAD_REMOVED: 'download:removed',
  DOWNLOAD_STATUS_CHANGED: 'download:status-changed',

  STORE_GET_DOWNLOADS: 'store:get-downloads',
  STORE_GET_SETTINGS: 'store:get-settings',
  STORE_UPDATE_SETTINGS: 'store:update-settings',
  STORE_GET_STATS: 'store:get-stats',

  DIALOG_SELECT_DIR: 'dialog:select-directory',
  SHELL_OPEN_FILE: 'shell:open-file',
  SHELL_OPEN_FOLDER: 'shell:open-folder',

  CLIPBOARD_URL_DETECTED: 'clipboard:url-detected',

  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_CLOSE: 'window:close',
  WINDOW_CLOSE_CURRENT: 'window:close-current',
  WINDOW_OPEN_PROGRESS: 'window:open-progress',
  WINDOW_OPEN_COMPLETE: 'window:open-complete',
  WINDOW_GET_INFO_DATA: 'window:get-info-data',
  WINDOW_IS_MAXIMIZED: 'window:is-maximized',

  SETTINGS_CHANGED: 'settings:changed',
} as const;

/** File extension → category mapping */
export const CATEGORY_EXTENSIONS: Record<string, string[]> = {
  video: ['mp4', 'mkv', 'avi', 'mov', 'wmv', 'flv', 'webm', 'mpg', 'mpeg', 'm4v', '3gp', 'ogv', 'ts'],
  music: ['mp3', 'flac', 'wav', 'aac', 'ogg', 'wma', 'm4a', 'opus', 'aiff', 'ape'],
  document: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'txt', 'rtf', 'odt', 'csv', 'epub', 'mobi'],
  program: ['exe', 'msi', 'dmg', 'deb', 'rpm', 'appimage', 'apk', 'appx', 'msix'],
  compressed: ['zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'cab', 'tgz'],
};

/** Category display info */
export const CATEGORY_INFO = {
  general: { label: 'All Downloads', labelFa: 'همه دانلودها', icon: 'FolderDown' },
  video: { label: 'Videos', labelFa: 'ویدیو', icon: 'Film' },
  music: { label: 'Music', labelFa: 'موزیک', icon: 'Music' },
  document: { label: 'Documents', labelFa: 'اسناد', icon: 'FileText' },
  program: { label: 'Programs', labelFa: 'برنامه‌ها', icon: 'AppWindow' },
  compressed: { label: 'Archives', labelFa: 'فشرده', icon: 'Archive' },
} as const;

/** Default application settings tuned for a standard PC and broadband internet */
export const DEFAULT_SETTINGS = {
  downloadDir: '',  // Will be set to system Downloads folder
  tempDir: '',      // Will be set to app temp folder
  maxParallelDownloads: 2,
  defaultSegments: 8,
  maxSegments: 16,
  speedLimit: 0,
  autoStartDownload: true,
  clipboardMonitor: false,
  minimizeToTray: true,
  startMinimized: false,
  showNotifications: true,
  soundOnComplete: true,
  language: 'en' as const,
  theme: 'dark' as const,
  autoRetry: true,
  maxRetries: 5,
  retryDelay: 3,
  userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
};

/** Download engine constants tuned for stability and throughput */
export const ENGINE = {
  MIN_SEGMENT_SIZE: 512 * 1024,        // 512 KB minimum segment (avoids handshake overhead on small files)
  MAX_SEGMENT_SIZE: 50 * 1024 * 1024,  // 50 MB maximum segment
  PROGRESS_INTERVAL: 250,              // Progress update interval (ms)
  SPEED_SAMPLE_WINDOW: 3,              // Responsive speed calculation window (seconds)
  CONNECTION_TIMEOUT: 20_000,          // Connection timeout (ms)
  SOCKET_TIMEOUT: 30_000,              // Socket inactivity timeout (ms)
  MAX_REDIRECTS: 10,                   // Maximum HTTP redirects
  RETRY_DELAY_BASE: 1000,              // Base retry delay (ms)
  RETRY_DELAY_MAX: 30_000,             // Maximum retry delay (ms)
};

/** Supported URL protocols */
export const SUPPORTED_PROTOCOLS = ['http:', 'https:'];

/** URL regex pattern for clipboard detection */
export const URL_PATTERN = /https?:\/\/[^\s<>"{}|\\^`\[\]]+\.[^\s<>"{}|\\^`\[\]]+/gi;

/** Downloadable file extensions for clipboard detection */
export const DOWNLOADABLE_EXTENSIONS = [
  ...CATEGORY_EXTENSIONS.video,
  ...CATEGORY_EXTENSIONS.music,
  ...CATEGORY_EXTENSIONS.document,
  ...CATEGORY_EXTENSIONS.program,
  ...CATEGORY_EXTENSIONS.compressed,
  'bin', 'img', 'dat',
];
