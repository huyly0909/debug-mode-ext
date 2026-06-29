/**
 * Debug Mode Ext - Background Service Worker
 */

const STORAGE_KEY = 'debugModeConfigs';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "debug-mode-toggle",
    title: "Debug",
    contexts: ["page", "selection", "link", "editable", "image", "video", "audio"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === "debug-mode-toggle") {
    if (!tab || !tab.url) return;
    
    const url = new URL(tab.url);
    const host = url.host;

    // Load configs from storage
    const result = await chrome.storage.local.get([STORAGE_KEY]);
    const configs = result[STORAGE_KEY] || [];

    const matchedConfig = configs.find(c => host === c.domain || host.endsWith('.' + c.domain));

    if (matchedConfig) {
      const [key, value] = matchedConfig.param.split('=');
      let isDebugActive = false;

      if (matchedConfig.mode === 'local_storage') {
        // Check local storage via injection
        const results = await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: (k) => window.localStorage.getItem(k),
          args: [key]
        });
        if (results && results[0] && results[0].result === value) {
          isDebugActive = true;
        }

        // Toggle local storage
        if (isDebugActive) {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: (k) => window.localStorage.removeItem(k),
            args: [key]
          });
        } else {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: (k, v) => window.localStorage.setItem(k, v),
            args: [key, value]
          });
        }
        
        // Reload tab to apply changes
        chrome.tabs.reload(tab.id);

      } else {
        // Toggle query param
        isDebugActive = url.searchParams.has(key) && url.searchParams.get(key) === value;
        
        if (isDebugActive) {
          url.searchParams.delete(key);
        } else {
          url.searchParams.set(key, value);
        }
        
        chrome.tabs.update(tab.id, { url: url.toString() });
      }
      
    } else {
      // No config found, show toast via content script injection
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: showToast,
        args: ["Chưa có config debug phù hợp cho domain này!"]
      });
    }
  }
});

// Function to be injected into the page to show a toast
function showToast(message) {
  const existingToast = document.getElementById('debug-ext-toast');
  if (existingToast) existingToast.remove();

  const toast = document.createElement('div');
  toast.id = 'debug-ext-toast';
  toast.textContent = message;
  
  // Minimal sleek styling for injected toast
  Object.assign(toast.style, {
    position: 'fixed',
    bottom: '24px',
    left: '50%',
    transform: 'translateX(-50%)',
    backgroundColor: '#1a1a2e',
    color: '#f87171',
    padding: '12px 20px',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    fontFamily: 'system-ui, -apple-system, sans-serif',
    boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
    border: '1px solid rgba(248, 113, 113, 0.3)',
    zIndex: '999999',
    transition: 'opacity 0.3s ease',
    opacity: '0'
  });

  document.body.appendChild(toast);
  
  // Fade in
  requestAnimationFrame(() => {
    toast.style.opacity = '1';
  });

  // Remove after 3 seconds
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}
