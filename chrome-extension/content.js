(function () {
  const DOWNLOAD_EXTENSIONS = new Set([
    'zip', 'rar', '7z', 'tar', 'gz', 'bz2', 'xz', 'iso', 'img', 'bin',
    'exe', 'msi', 'apk', 'dmg',
    'mp4', 'mkv', 'avi', 'mov', 'webm', 'flv', 'wmv',
    'mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a',
    'pdf', 'docx', 'xlsx', 'pptx'
  ])

  let extensionEnabled = true

  chrome.storage.local.get(['config'], (result) => {
    if (result?.config) {
      extensionEnabled = result.config.interceptDownloads !== false
    }
    if (extensionEnabled) {
      attachVideoButtons()
    }
  })

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.config) {
      extensionEnabled = changes.config.newValue?.interceptDownloads !== false
      document.querySelectorAll('.pitaxdm-video-btn').forEach((el) => {
        el.style.display = extensionEnabled ? 'inline-flex' : 'none'
      })
      if (extensionEnabled) attachVideoButtons()
    }
  })

  // Direct link click capture for known downloadable file extensions
  document.addEventListener('click', (e) => {
    if (!extensionEnabled) return
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return

    let target = e.target
    while (target && target.tagName !== 'A') {
      target = target.parentElement
    }

    if (!target || !target.href || !/^https?:\/\//i.test(target.href)) return

    try {
      const parsed = new URL(target.href)
      const pathname = parsed.pathname.toLowerCase()
      const ext = pathname.split('.').pop()

      if (ext && DOWNLOAD_EXTENSIONS.has(ext)) {
        chrome.runtime.sendMessage({
          type: 'ADD_DOWNLOAD',
          url: target.href,
          options: {
            referrer: window.location.href,
            fileName: decodeURIComponent(pathname.split('/').pop() || '')
          }
        })
      }
    } catch {
      // Ignore invalid links
    }
  }, true)

  function findMediaUrls() {
    const urls = new Set()

    document.querySelectorAll('video').forEach((v) => {
      if (v.src && /^https?:\/\//i.test(v.src)) urls.add(v.src)
      if (v.currentSrc && /^https?:\/\//i.test(v.currentSrc)) urls.add(v.currentSrc)
      v.querySelectorAll('source').forEach((s) => {
        if (s.src && /^https?:\/\//i.test(s.src)) urls.add(s.src)
      })
    })

    document.querySelectorAll('audio').forEach((a) => {
      if (a.src && /^https?:\/\//i.test(a.src)) urls.add(a.src)
      a.querySelectorAll('source').forEach((s) => {
        if (s.src && /^https?:\/\//i.test(s.src)) urls.add(s.src)
      })
    })

    return Array.from(urls)
  }

  function attachVideoButtons() {
    if (!extensionEnabled || !document.body) return
    const videos = document.querySelectorAll('video')
    videos.forEach((video) => {
      if (video.dataset.pitaxdmAttached) return
      video.dataset.pitaxdmAttached = 'true'

      const parent = video.parentElement
      if (!parent) return

      const btn = document.createElement('button')
      btn.className = 'pitaxdm-video-btn'
      btn.type = 'button'
      btn.innerHTML = `
        <svg width="14" height="14" viewBox="0 0 100 100" fill="none">
          <path d="M50 22V58M31 41L50 60L69 41M20.5 57V69A9 9 0 0 0 29.5 78H70.5A9 9 0 0 0 79.5 69V57" stroke="currentColor" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
        <span>Download Video</span>
      `

      btn.addEventListener('click', (e) => {
        e.preventDefault()
        e.stopPropagation()

        const mediaSrc = video.currentSrc || video.src
        if (mediaSrc && /^https?:\/\//i.test(mediaSrc)) {
          chrome.runtime.sendMessage({
            type: 'ADD_DOWNLOAD',
            url: mediaSrc,
            options: { referrer: window.location.href }
          })
        } else {
          const allMedia = findMediaUrls()
          if (allMedia.length > 0) {
            chrome.runtime.sendMessage({
              type: 'ADD_DOWNLOAD',
              url: allMedia[0],
              options: { referrer: window.location.href }
            })
          }
        }
      })

      const style = window.getComputedStyle(parent)
      if (style.position === 'static') {
        parent.style.position = 'relative'
      }

      parent.appendChild(btn)
    })
  }

  const observer = new MutationObserver(() => {
    if (extensionEnabled) attachVideoButtons()
  })

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true })
    attachVideoButtons()
  }
})()
