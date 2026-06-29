/**
 * Debug Mode Ext - Popup Logic
 */

const STORAGE_KEY = 'debugModeConfigs';

// DOM Elements
const configList = document.getElementById('configList');
const addConfigForm = document.getElementById('addConfigForm');
const domainInput = document.getElementById('domainInput');
const modeInput = document.getElementById('modeInput');
const keyInput = document.getElementById('keyInput');
const valueInput = document.getElementById('valueInput');
const lsHint = document.getElementById('lsHint');
const formTitle = document.querySelector('.add-form-container .section-title');
const addFormContainer = document.getElementById('addFormContainer');
const btnToggleAdd = document.getElementById('btnToggleAdd');
const currentTabSection = document.getElementById('currentTabSection');
const toast = document.getElementById('toast');
const toastMsg = document.getElementById('toastMsg');

let configs = [];
let activeTab = null;
let editingDomain = null;

// ── Initialization ────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  updateFormForMode();
  modeInput.addEventListener('change', updateFormForMode);
  btnToggleAdd.addEventListener('click', toggleAddForm);
  
  // Handle Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (addFormContainer.style.display === 'block') {
        e.preventDefault();
        addFormContainer.style.display = 'none';
        resetForm();
      }
    }
  });

  await loadConfigs();
  await checkActiveTab();
});

function toggleAddForm() {
  if (addFormContainer.style.display === 'none') {
    addFormContainer.style.display = 'block';
    resetForm();
    domainInput.focus();
  } else {
    addFormContainer.style.display = 'none';
  }
}

function updateFormForMode() {
  const isLS = modeInput.value === 'local_storage';
  lsHint.style.display = isLS ? 'block' : 'none';
  if (isLS) {
    valueInput.placeholder = 'Value (e.g. true, 1, "string")';
  } else {
    valueInput.placeholder = 'Value (e.g. 1)';
  }
}

// ── Storage Management ────────────────────────────────────────────

async function loadConfigs() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      configs = result[STORAGE_KEY] || [];
      renderConfigs();
      resolve();
    });
  });
}

async function saveConfigs() {
  return new Promise((resolve) => {
    // Sort before saving: newest first
    configs.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    chrome.storage.local.set({ [STORAGE_KEY]: configs }, () => {
      renderConfigs();
      checkActiveTab();
      resolve();
    });
  });
}

// ── UI Rendering ──────────────────────────────────────────────────

function renderConfigs() {
  configList.innerHTML = '';
  
  if (configs.length === 0) {
    configList.innerHTML = '<div style="color: var(--text-muted); font-size: 12px; padding: 4px;">No domains saved yet.</div>';
    return;
  }

  configs.forEach((config, index) => {
    const item = document.createElement('div');
    item.className = 'config-item';
    
    const details = document.createElement('div');
    details.className = 'config-details';
    
    const domainEl = document.createElement('div');
    domainEl.className = 'config-domain';
    domainEl.textContent = config.domain;
    
    const paramEl = document.createElement('div');
    paramEl.className = 'config-param';
    const displayParam = config.key ? `${config.key} = ${config.value}` : (config.param || '');
    paramEl.innerHTML = `${displayParam} <span class="mode-badge">${config.mode === 'local_storage' ? 'Local Storage' : 'Query Param'}</span>`;
    
    details.appendChild(domainEl);
    details.appendChild(paramEl);
    
    if (config.updatedAt) {
      const timeEl = document.createElement('div');
      timeEl.className = 'config-time';
      const date = new Date(config.updatedAt);
      timeEl.textContent = `${date.toLocaleDateString()} ${date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`;
      details.appendChild(timeEl);
    }
    
    
    const actions = document.createElement('div');
    actions.className = 'config-actions';
    
    const btnEdit = document.createElement('button');
    btnEdit.className = 'btn-action btn-edit';
    btnEdit.title = 'Edit';
    btnEdit.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>`;
    btnEdit.onclick = () => editConfig(config);
    
    const btnDel = document.createElement('button');
    btnDel.className = 'btn-action btn-delete';
    btnDel.title = 'Remove';
    btnDel.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path></svg>`;
    btnDel.onclick = () => removeConfig(index);
    
    actions.appendChild(btnEdit);
    actions.appendChild(btnDel);
    
    item.appendChild(details);
    item.appendChild(actions);
    
    configList.appendChild(item);
  });
}

// ── Actions ───────────────────────────────────────────────────────

addConfigForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const domain = domainInput.value.trim();
  const key = keyInput.value.trim();
  const value = valueInput.value.trim();
  const mode = modeInput.value;
  
  if (!domain || !key || !value) {
    showToast('Domain, Key and Value are required!');
    return;
  }
  
  let cleanDomain = domain.replace(/^https?:\/\//, '').split('/')[0];
  if (!cleanDomain) {
    showToast('Domain is required!');
    return;
  }
  
  const param = `${key}=${value}`;
  const updatedAt = Date.now();
  
  if (editingDomain) {
    const editIdx = configs.findIndex(c => c.domain === editingDomain);
    if (editIdx >= 0) {
      configs[editIdx] = { domain: cleanDomain, key, value, param, mode, updatedAt };
    } else {
      configs.push({ domain: cleanDomain, key, value, param, mode, updatedAt });
    }
  } else {
    const existingIdx = configs.findIndex(c => c.domain === cleanDomain);
    if (existingIdx >= 0) {
      configs[existingIdx] = { domain: cleanDomain, key, value, param, mode, updatedAt };
    } else {
      configs.push({ domain: cleanDomain, key, value, param, mode, updatedAt });
    }
  }
  
  await saveConfigs();
  
  resetForm();
  addFormContainer.style.display = 'none';
  showToast('Config saved');
});

function editConfig(config) {
  addFormContainer.style.display = 'block';
  editingDomain = config.domain;
  domainInput.value = config.domain;
  modeInput.value = config.mode || 'query';
  keyInput.value = config.key || (config.param || '').split('=')[0];
  valueInput.value = config.value != null ? String(config.value) : (config.param || '').split('=').slice(1).join('=');
  
  updateFormForMode();
  
  formTitle.textContent = 'Edit Config';
  domainInput.focus();
}

function resetForm() {
  editingDomain = null;
  domainInput.value = '';
  keyInput.value = '';
  valueInput.value = '';
  formTitle.textContent = 'Add New';
}

async function removeConfig(index) {
  configs.splice(index, 1);
  await saveConfigs();
}

// ── Tab Logic ─────────────────────────────────────────────────────

async function checkActiveTab() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tabs || tabs.length === 0) return;
    
    activeTab = tabs[0];
    if (!activeTab.url) return;
    
    const url = new URL(activeTab.url);
    const host = url.host; // e.g. localhost:5174 or google.com
    
    // Find matching config
    const matchedConfig = configs.find(c => {
      return host === c.domain || host.endsWith('.' + c.domain);
    });
    
    if (matchedConfig) {
      // Support both new (key/value) and old (param) formats
      const key = matchedConfig.key || (matchedConfig.param || '').split('=')[0];
      const value = matchedConfig.value != null ? String(matchedConfig.value) : (matchedConfig.param || '').split('=').slice(1).join('=');
      let isDebugActive = false;

      if (matchedConfig.mode === 'local_storage') {
        const results = await chrome.scripting.executeScript({
          target: { tabId: activeTab.id },
          func: (k) => window.localStorage.getItem(k),
          args: [key]
        });
        // localStorage always stores strings — compare as string
        if (results && results[0] && results[0].result === String(value)) {
          isDebugActive = true;
        }
      } else {
        isDebugActive = url.searchParams.has(key) && url.searchParams.get(key) === String(value);
      }

      renderCurrentTabAction(url, matchedConfig, key, value, isDebugActive);
    } else {
      currentTabSection.style.display = 'none';
      currentTabSection.innerHTML = '';
    }
    
  } catch (err) {
    console.error('Error checking active tab:', err);
  }
}

function renderCurrentTabAction(currentUrl, config, key, value, isDebugActive) {
  currentTabSection.style.display = 'flex';
  currentTabSection.innerHTML = '';
  
  const info = document.createElement('div');
  info.className = 'current-tab-info';
  
  const title = document.createElement('div');
  title.className = 'section-title';
  title.style.marginBottom = '4px';
  title.textContent = 'Active Tab Matches';
  
  const paramEl = document.createElement('div');
  paramEl.className = 'current-param';
  paramEl.innerHTML = `<code>${key} = ${value}</code> <span class="mode-badge">${config.mode === 'local_storage' ? 'Local Storage' : 'Query Param'}</span>`;
  
  info.appendChild(title);
  info.appendChild(paramEl);
  
  const btn = document.createElement('button');
  btn.className = `btn-toggle-debug ${isDebugActive ? 'active' : ''}`;
  
  if (isDebugActive) {
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18"></path><path d="M6 6l12 12"></path></svg>
      Disable Debug Mode
    `;
    btn.onclick = () => toggleDebugMode(currentUrl, config, key, value, false);
  } else {
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>
      Enable Debug Mode
    `;
    btn.onclick = () => toggleDebugMode(currentUrl, config, key, value, true);
  }
  
  currentTabSection.appendChild(info);
  currentTabSection.appendChild(btn);
}

async function toggleDebugMode(currentUrl, config, key, value, enable) {
  if (enable) {
    showToast('Enabling debug mode...');
    if (config.mode === 'local_storage') {
      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        func: (k, v) => window.localStorage.setItem(k, v),
        args: [key, value]
      });
    } else {
      currentUrl.searchParams.set(key, value);
    }
  } else {
    showToast('Disabling debug mode...');
    if (config.mode === 'local_storage') {
      await chrome.scripting.executeScript({
        target: { tabId: activeTab.id },
        func: (k) => window.localStorage.removeItem(k),
        args: [key]
      });
    } else {
      currentUrl.searchParams.delete(key);
    }
  }
  
  // Reload the tab
  if (config.mode === 'local_storage') {
    chrome.tabs.reload(activeTab.id);
  } else {
    chrome.tabs.update(activeTab.id, { url: currentUrl.toString() });
  }
  
  // Close popup after a short delay
  setTimeout(() => window.close(), 500);
}

// ── Toast ────────────────────────────────────────────────────────

function showToast(msg) {
  toastMsg.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 1500);
}
