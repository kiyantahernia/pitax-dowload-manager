import React from 'react'
import {
  FileText,
  FileArchive,
  FileCode,
  FileSpreadsheet,
  FileAudio,
  FileVideo,
  FileImage,
  File,
  Cpu,
  Disc,
} from 'lucide-react'

interface FileTypeIconProps {
  fileName: string
  className?: string
  size?: number
}

export function getFileCategoryInfo(fileName: string): {
  type: string
  label: string
  color: string
  bgColor: string
  badgeText: string
} {
  const ext = fileName.split('.').pop()?.toLowerCase() || ''

  switch (ext) {
    // PDF
    case 'pdf':
      return {
        type: 'pdf',
        label: 'PDF Document',
        color: 'text-red-500 dark:text-red-400',
        bgColor: 'bg-red-500/10 border-red-500/20',
        badgeText: 'PDF',
      }

    // Archives
    case 'rar':
      return {
        type: 'archive',
        label: 'WinRAR Archive',
        color: 'text-purple-500 dark:text-purple-400',
        bgColor: 'bg-purple-500/10 border-purple-500/20',
        badgeText: 'RAR',
      }
    case 'zip':
    case '7z':
    case 'tar':
    case 'gz':
    case 'bz2':
    case 'xz':
      return {
        type: 'archive',
        label: `${ext.toUpperCase()} Archive`,
        color: 'text-amber-500 dark:text-amber-400',
        bgColor: 'bg-amber-500/10 border-amber-500/20',
        badgeText: ext.toUpperCase(),
      }

    // Executables / Installers
    case 'exe':
    case 'msi':
    case 'bat':
    case 'cmd':
      return {
        type: 'executable',
        label: `${ext.toUpperCase()} Executable`,
        color: 'text-blue-500 dark:text-blue-400',
        bgColor: 'bg-blue-500/10 border-blue-500/20',
        badgeText: ext.toUpperCase(),
      }
    case 'apk':
      return {
        type: 'executable',
        label: 'Android Package',
        color: 'text-emerald-500 dark:text-emerald-400',
        bgColor: 'bg-emerald-500/10 border-emerald-500/20',
        badgeText: 'APK',
      }
    case 'iso':
    case 'img':
    case 'bin':
      return {
        type: 'disk',
        label: 'Disk Image',
        color: 'text-cyan-500 dark:text-cyan-400',
        bgColor: 'bg-cyan-500/10 border-cyan-500/20',
        badgeText: ext.toUpperCase(),
      }

    // Video
    case 'mp4':
    case 'mkv':
    case 'avi':
    case 'mov':
    case 'wmv':
    case 'flv':
    case 'webm':
    case 'ogv':
      return {
        type: 'video',
        label: `${ext.toUpperCase()} Video`,
        color: 'text-violet-500 dark:text-violet-400',
        bgColor: 'bg-violet-500/10 border-violet-500/20',
        badgeText: ext.toUpperCase(),
      }

    // Audio
    case 'mp3':
    case 'flac':
    case 'wav':
    case 'aac':
    case 'ogg':
    case 'm4a':
      return {
        type: 'audio',
        label: `${ext.toUpperCase()} Audio`,
        color: 'text-pink-500 dark:text-pink-400',
        bgColor: 'bg-pink-500/10 border-pink-500/20',
        badgeText: ext.toUpperCase(),
      }

    // Documents
    case 'doc':
    case 'docx':
    case 'rtf':
    case 'odt':
      return {
        type: 'document',
        label: 'Word Document',
        color: 'text-blue-600 dark:text-blue-400',
        bgColor: 'bg-blue-600/10 border-blue-600/20',
        badgeText: 'DOC',
      }
    case 'xls':
    case 'xlsx':
    case 'csv':
      return {
        type: 'spreadsheet',
        label: 'Excel Spreadsheet',
        color: 'text-emerald-600 dark:text-emerald-400',
        bgColor: 'bg-emerald-600/10 border-emerald-600/20',
        badgeText: 'XLS',
      }
    case 'ppt':
    case 'pptx':
      return {
        type: 'presentation',
        label: 'PowerPoint Presentation',
        color: 'text-orange-500 dark:text-orange-400',
        bgColor: 'bg-orange-500/10 border-orange-500/20',
        badgeText: 'PPT',
      }
    case 'txt':
    case 'md':
    case 'json':
    case 'xml':
    case 'log':
      return {
        type: 'text',
        label: `${ext.toUpperCase()} Document`,
        color: 'text-zinc-500 dark:text-zinc-400',
        bgColor: 'bg-zinc-500/10 border-zinc-500/20',
        badgeText: ext.toUpperCase(),
      }

    // Images
    case 'jpg':
    case 'jpeg':
    case 'png':
    case 'gif':
    case 'webp':
    case 'svg':
    case 'ico':
      return {
        type: 'image',
        label: `${ext.toUpperCase()} Image`,
        color: 'text-teal-500 dark:text-teal-400',
        bgColor: 'bg-teal-500/10 border-teal-500/20',
        badgeText: ext.toUpperCase(),
      }

    default:
      return {
        type: 'general',
        label: ext ? `${ext.toUpperCase()} File` : 'File',
        color: 'text-zinc-600 dark:text-zinc-300',
        bgColor: 'bg-zinc-500/10 border-zinc-500/20',
        badgeText: ext ? ext.slice(0, 4).toUpperCase() : 'FILE',
      }
  }
}

export default function FileTypeIcon({ fileName, size = 48, className = '' }: FileTypeIconProps) {
  const ext = fileName.split('.').pop()?.toLowerCase() || ''
  const info = getFileCategoryInfo(fileName)

  // System-like rich graphic icon rendering
  return (
    <div className={`relative flex flex-col items-center justify-center select-none ${className}`}>
      {/* PDF Icon (Adobe / Windows style) */}
      {info.type === 'pdf' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <path
              d="M6 4C6 1.79086 7.79086 0 10 0H32L46 14V50C46 52.2091 44.2091 54 42 54H10C7.79086 54 6 52.2091 6 50V4Z"
              fill="#E11D48"
            />
            <path d="M32 0V14H46L32 0Z" fill="#BE123C" />
            {/* White folded sheet lines */}
            <rect x="12" y="24" width="24" height="2.5" rx="1" fill="white" opacity="0.9" />
            <rect x="12" y="30" width="18" height="2.5" rx="1" fill="white" opacity="0.9" />
            {/* PDF Badge */}
            <rect x="10" y="37" width="28" height="11" rx="2" fill="white" />
            <text
              x="24"
              y="45.5"
              textAnchor="middle"
              fill="#E11D48"
              fontSize="8"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              PDF
            </text>
          </svg>
        </div>
      )}

      {/* Archive Icon (WinRAR / ZIP style) */}
      {info.type === 'archive' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            {/* WinRAR style stacked books or zipped archive */}
            <rect x="6" y="6" width="36" height="42" rx="3" fill="#7C3AED" />
            <rect x="6" y="6" width="36" height="42" rx="3" stroke="#5B21B6" strokeWidth="2" />
            {/* Belt */}
            <rect x="6" y="22" width="36" height="8" fill="#F59E0B" />
            <rect x="20" y="20" width="8" height="12" rx="1" fill="#FEF3C7" stroke="#D97706" strokeWidth="1.5" />
            {/* Spine lines */}
            <line x1="12" y1="12" x2="36" y2="12" stroke="white" strokeWidth="2" opacity="0.7" />
            <line x1="12" y1="16" x2="28" y2="16" stroke="white" strokeWidth="2" opacity="0.7" />
            {/* Extension Badge */}
            <rect x="11" y="35" width="26" height="10" rx="2" fill="white" />
            <text
              x="24"
              y="43"
              textAnchor="middle"
              fill="#7C3AED"
              fontSize="7.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}

      {/* Executable Icon (Windows EXE / Installer style) */}
      {info.type === 'executable' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <rect x="5" y="4" width="38" height="46" rx="4" fill="#0284C7" />
            {/* Windows app titlebar bar */}
            <rect x="5" y="4" width="38" height="10" rx="4" fill="#0369A1" />
            <circle cx="10" cy="9" r="1.5" fill="white" opacity="0.8" />
            <circle cx="14" cy="9" r="1.5" fill="white" opacity="0.8" />
            {/* Setup gear / box in center */}
            <rect x="14" y="20" width="20" height="16" rx="2" fill="#E0F2FE" />
            <path d="M19 28L24 23L29 28H26V33H22V28H19Z" fill="#0284C7" />
            {/* Extension Badge */}
            <rect x="12" y="39" width="24" height="9" rx="2" fill="white" />
            <text
              x="24"
              y="46"
              textAnchor="middle"
              fill="#0284C7"
              fontSize="7.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}

      {/* Video Icon */}
      {info.type === 'video' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <rect x="5" y="6" width="38" height="42" rx="4" fill="#18181B" stroke="#3F3F46" strokeWidth="2" />
            {/* Film sprocket holes */}
            <rect x="7" y="9" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="7" y="16" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="7" y="23" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="7" y="30" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="7" y="37" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="37" y="9" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="37" y="16" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="37" y="23" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="37" y="30" width="4" height="4" rx="1" fill="#71717A" />
            <rect x="37" y="37" width="4" height="4" rx="1" fill="#71717A" />
            {/* Play triangle */}
            <polygon points="21,21 31,27 21,33" fill="#A855F7" />
            {/* Extension Badge */}
            <rect x="12" y="38" width="24" height="8" rx="2" fill="#A855F7" />
            <text
              x="24"
              y="44.5"
              textAnchor="middle"
              fill="white"
              fontSize="6.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}

      {/* Audio Icon */}
      {info.type === 'audio' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <rect x="5" y="6" width="38" height="42" rx="4" fill="#DB2777" />
            <circle cx="24" cy="24" r="11" fill="#9D174D" />
            <circle cx="24" cy="24" r="4" fill="white" />
            {/* Music note */}
            <path d="M22 17V26A3 3 0 1 1 19 23H22" stroke="white" strokeWidth="2" strokeLinecap="round" />
            {/* Badge */}
            <rect x="12" y="38" width="24" height="8" rx="2" fill="white" />
            <text
              x="24"
              y="44.5"
              textAnchor="middle"
              fill="#DB2777"
              fontSize="7"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}

      {/* Disk Image (ISO / IMG) */}
      {info.type === 'disk' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <circle cx="24" cy="26" r="18" fill="#0891B2" />
            <circle cx="24" cy="26" r="12" stroke="#06B6D4" strokeWidth="2" opacity="0.6" />
            <circle cx="24" cy="26" r="6" fill="#164E63" />
            <circle cx="24" cy="26" r="2.5" fill="white" />
            {/* Badge */}
            <rect x="12" y="42" width="24" height="8" rx="2" fill="white" />
            <text
              x="24"
              y="48.5"
              textAnchor="middle"
              fill="#0891B2"
              fontSize="7"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}

      {/* Word / Document */}
      {info.type === 'document' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <path
              d="M6 4C6 1.79086 7.79086 0 10 0H32L46 14V50C46 52.2091 44.2091 54 42 54H10C7.79086 54 6 52.2091 6 50V4Z"
              fill="#2563EB"
            />
            <path d="M32 0V14H46L32 0Z" fill="#1D4ED8" />
            <rect x="12" y="22" width="24" height="2.5" rx="1" fill="white" opacity="0.9" />
            <rect x="12" y="28" width="24" height="2.5" rx="1" fill="white" opacity="0.9" />
            <rect x="12" y="34" width="16" height="2.5" rx="1" fill="white" opacity="0.9" />
            {/* Badge */}
            <rect x="11" y="40" width="26" height="9" rx="2" fill="white" />
            <text
              x="24"
              y="47"
              textAnchor="middle"
              fill="#2563EB"
              fontSize="7.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}

      {/* Spreadsheet / Excel */}
      {info.type === 'spreadsheet' && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <path
              d="M6 4C6 1.79086 7.79086 0 10 0H32L46 14V50C46 52.2091 44.2091 54 42 54H10C7.79086 54 6 52.2091 6 50V4Z"
              fill="#059669"
            />
            <path d="M32 0V14H46L32 0Z" fill="#047857" />
            {/* Grid */}
            <rect x="12" y="20" width="24" height="16" fill="#D1FAE5" rx="1" />
            <line x1="12" y1="28" x2="36" y2="28" stroke="#059669" strokeWidth="1" />
            <line x1="24" y1="20" x2="24" y2="36" stroke="#059669" strokeWidth="1" />
            {/* Badge */}
            <rect x="11" y="40" width="26" height="9" rx="2" fill="white" />
            <text
              x="24"
              y="47"
              textAnchor="middle"
              fill="#059669"
              fontSize="7.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}

      {/* Default / Fallback File Icon */}
      {['general', 'text', 'presentation', 'image'].includes(info.type) && (
        <div className="relative flex items-center justify-center">
          <svg width={size} height={size * 1.15} viewBox="0 0 48 56" fill="none">
            <path
              d="M6 4C6 1.79086 7.79086 0 10 0H32L46 14V50C46 52.2091 44.2091 54 42 54H10C7.79086 54 6 52.2091 6 50V4Z"
              fill="#3F3F46"
            />
            <path d="M32 0V14H46L32 0Z" fill="#27272A" />
            <rect x="12" y="22" width="24" height="2.5" rx="1" fill="white" opacity="0.6" />
            <rect x="12" y="28" width="18" height="2.5" rx="1" fill="white" opacity="0.6" />
            {/* Badge */}
            <rect x="10" y="38" width="28" height="10" rx="2" fill="#18181B" stroke="#52525B" strokeWidth="1" />
            <text
              x="24"
              y="45.5"
              textAnchor="middle"
              fill="white"
              fontSize="7.5"
              fontWeight="900"
              fontFamily="sans-serif"
            >
              {info.badgeText}
            </text>
          </svg>
        </div>
      )}
    </div>
  )
}
