document.addEventListener('DOMContentLoaded', () => {
  const stateChecking = document.getElementById('state-checking')
  const stateOffline = document.getElementById('state-offline')
  const stateOnline = document.getElementById('state-online')
  const toggleBtn = document.getElementById('toggle-btn')
  const toggleDot = document.getElementById('toggle-dot')
  const toggleLabel = document.getElementById('toggle-label')

  function renderToggleState(enabled) {
    if (enabled) {
      toggleBtn.className = 'toggle-btn enabled'
      toggleDot.className = 'dot online'
      toggleLabel.textContent = 'Enabled — Disable'
    } else {
      toggleBtn.className = 'toggle-btn disabled'
      toggleDot.className = 'dot offline'
      toggleLabel.textContent = 'Disabled — Enable'
    }
  }

  function refreshState() {
    chrome.runtime.sendMessage({ type: 'GET_STATE' }, (res) => {
      stateChecking.classList.add('hidden')
      if (chrome.runtime.lastError || !res || !res.online) {
        stateOffline.classList.remove('hidden')
        stateOnline.classList.add('hidden')
      } else {
        stateOffline.classList.add('hidden')
        stateOnline.classList.remove('hidden')
        renderToggleState(res.enabled !== false)
      }
    })
  }

  toggleBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'TOGGLE_ENABLED' }, (res) => {
      if (!chrome.runtime.lastError && res) {
        renderToggleState(res.enabled !== false)
      }
    })
  })

  refreshState()
})
