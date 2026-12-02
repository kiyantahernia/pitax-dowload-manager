const PITAXDM_SERVER = 'http://127.0.0.1:8989'

const DEFAULT_CONFIG = {
  interceptDownloads: true,
  videoPanel: true,
  minFileSizeKB: 50,
  extensions: [
    'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'img', 'bin',
    'exe', 'msi', 'apk', 'dmg', 'deb', 'rpm', 'appimage',
    'mp4', 'mkv', 'avi', 'mov', 'webm', 'flv', 'wmv', 'ogv',
    'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a', 'opus',
    'pdf', 'docx', 'xlsx', 'pptx', 'epub'
  ]
}

// Short TTL cache to prevent duplicate triggers between content script & downloads API
const recentDispatched = new Map()
function isRecentlyDispatched(url) {
  const now = Date.now()
  for (const [k, ts] of recentDispatched.entries()) {
    if (now - ts > 1500) recentDispatched.delete(k)
  }
  const prev = recentDispatched.get(url)
  if (prev && now - prev < 1500) return true
  recentDispatched.set(url, now)
  return false
}

async function getConfig() {
  const { config } = await chrome.storage.local.get(['config'])
  return { ...DEFAULT_CONFIG, ...(config || {}) }
}

function updateBadge(enabled) {
  chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' })
  if (!enabled) {
    chrome.action.setBadgeBackgroundColor({ color: '#27272a' })
  }
}

// Initialize settings, badge, and context menus
chrome.runtime.onInstalled.addListener(async () => {
  const { config } = await chrome.storage.local.get(['config'])
  if (!config) {
    await chrome.storage.local.set({ config: DEFAULT_CONFIG })
  }
  const cfg = await getConfig()
  updateBadge(cfg.interceptDownloads !== false)

  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'pitaxdm-download-link',
      title: 'Download with PitaXDM',
      contexts: ['link']
    })

    chrome.contextMenus.create({
      id: 'pitaxdm-download-media',
      title: 'Download Media with PitaXDM',
      contexts: ['video', 'audio', 'image']
    })

    chrome.contextMenus.create({
      id: 'pitaxdm-download-page',
      title: 'Download All Links with PitaXDM',
      contexts: ['page']
    })
  })
})

chrome.runtime.onStartup.addListener(async () => {
  const cfg = await getConfig()
  updateBadge(cfg.interceptDownloads !== false)
})

async function checkServer() {
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 1000)
    const res = await fetch(`${PITAXDM_SERVER}/ping`, { method: 'GET', signal: controller.signal })
    clearTimeout(timeoutId)
    return res.ok
  } catch {
    return false
  }
}

async function sendToPitaXDM(url, options = {}) {
  if (!url || !/^https?:\/\//i.test(url)) return false
  if (isRecentlyDispatched(url)) return true

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 2000)

    const res = await fetch(`${PITAXDM_SERVER}/add-download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url,
        fileName: options.fileName,
        fileSize: options.fileSize || 0,
        mime: options.mime || '',
        referrer: options.referrer,
        headers: options.headers,
        startImmediately: options.startImmediately
      }),
      signal: controller.signal
    })

    clearTimeout(timeoutId)
    const data = await res.json()
    return !!data.ok
  } catch {
    return false
  }
}

async function buildBrowserHeaders(url, referrer) {
  const headers = {}
  try {
    const cookies = await chrome.cookies.getAll({ url })
    if (cookies && cookies.length > 0) {
      headers['Cookie'] = cookies.map((c) => `${c.name}=${c.value}`).join('; ')
    }
  } catch {
    // Ignore cookie read errors
  }
  if (referrer && /^https?:\/\//i.test(referrer)) {
    headers['Referer'] = referrer
  }
  return headers
}

// Handle Context Menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'pitaxdm-download-link' && info.linkUrl) {
    const headers = await buildBrowserHeaders(info.linkUrl, tab?.url)
    await sendToPitaXDM(info.linkUrl, { referrer: tab?.url, headers })
  } else if (info.menuItemId === 'pitaxdm-download-media' && info.srcUrl) {
    const headers = await buildBrowserHeaders(info.srcUrl, tab?.url)
    await sendToPitaXDM(info.srcUrl, { referrer: tab?.url, headers })
  } else if (info.menuItemId === 'pitaxdm-download-page' && tab?.id) {
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const links = Array.from(document.querySelectorAll('a[href]'))
          .map((a) => a.href)
          .filter((href) => /^https?:\/\//i.test(href))
        return Array.from(new Set(links))
      }
    }, async (results) => {
      const links = results?.[0]?.result || []
      for (const l of links.slice(0, 50)) {
        await sendToPitaXDM(l, { referrer: tab.url, startImmediately: false })
      }
    })
  }
})

// Instant browser download interception
chrome.downloads.onCreated.addListener(async (downloadItem) => {
  const cfg = await getConfig()
  if (cfg.interceptDownloads === false) return

  const url = downloadItem.finalUrl || downloadItem.url
  if (!url || !/^https?:\/\//i.test(url)) return

  const cleanUrl = url.split('?')[0].toLowerCase()
  const ext = cleanUrl.split('.').pop() || ''
  const totalBytes = downloadItem.totalBytes > 0 ? downloadItem.totalBytes : (downloadItem.fileSize || 0)
  const shouldIntercept = cfg.extensions.includes(ext) || totalBytes > (cfg.minFileSizeKB * 1024)

  if (!shouldIntercept) return

  const headers = await buildBrowserHeaders(url, downloadItem.referrer)
  const success = await sendToPitaXDM(url, {
    fileName: downloadItem.filename,
    fileSize: totalBytes,
    mime: downloadItem.mime,
    referrer: downloadItem.referrer,
    headers
  })

  if (success) {
    try {
      chrome.downloads.cancel(downloadItem.id, () => {
        chrome.downloads.erase({ id: downloadItem.id })
      })
    } catch {
      // Ignore
    }
  }
})

// Popup & content script bridge
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.type === 'GET_STATE') {
    Promise.all([checkServer(), getConfig()]).then(([online, cfg]) => {
      const enabled = cfg.interceptDownloads !== false
      updateBadge(enabled)
      sendResponse({ online, enabled })
    })
    return true
  }

  if (request.type === 'TOGGLE_ENABLED') {
    (async () => {
      const cfg = await getConfig()
      const nextEnabled = cfg.interceptDownloads === false
      cfg.interceptDownloads = nextEnabled
      cfg.videoPanel = nextEnabled
      await chrome.storage.local.set({ config: cfg })
      updateBadge(nextEnabled)
      sendResponse({ enabled: nextEnabled })
    })()
    return true
  }

  if (request.type === 'PING_SERVER') {
    checkServer().then((status) => sendResponse({ online: status }))
    return true
  }

  if (request.type === 'ADD_DOWNLOAD') {
    (async () => {
      const opts = request.options || {}
      const headers = opts.headers || await buildBrowserHeaders(request.url, opts.referrer)
      const ok = await sendToPitaXDM(request.url, { ...opts, headers })
      sendResponse({ ok })
    })()
    return true
  }
})
