/**
 * Popup 面板 - 自定义规则 & LLM 设置
 */

// ---- 平台检测，更新快捷键显示 ----
(function () {
  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
  const el = document.getElementById('shortcutDisplay');
  if (el) {
    el.innerHTML = isMac
      ? `<span class="key">⌘</span> + <span class="key">⇧</span> + <span class="key">F</span> <span style="margin-left:auto;color:#64748b;">触发填充</span>`
      : `<span class="key">Ctrl</span> + <span class="key">Shift</span> + <span class="key">F</span> <span style="margin-left:auto;color:#64748b;">触发填充</span>`;
  }
})();

// ---- 状态 ----
let customRules = [];
let llmConfig = { enabled: false, apiUrl: 'https://api.openai.com/v1/chat/completions', apiKey: '', model: 'gpt-4o-mini', fillMode: 'hybrid' };

// ---- DOM 元素 ----
const customRuleList = document.getElementById('customRuleList');
const addRuleBtn = document.getElementById('addRuleBtn');
const addRuleForm = document.getElementById('addRuleForm');
const saveRuleBtn = document.getElementById('saveRuleBtn');
const cancelRuleBtn = document.getElementById('cancelRuleBtn');
const newRuleKW = document.getElementById('newRuleKW');
const newRuleVal = document.getElementById('newRuleVal');

const llmEnabled = document.getElementById('llmEnabled');
const llmSettings = document.getElementById('llmSettings');
const fillMode = document.getElementById('fillMode');
const llmApiUrl = document.getElementById('llmApiUrl');
const llmApiKey = document.getElementById('llmApiKey');
const llmModel = document.getElementById('llmModel');
const injectBtn = document.getElementById('injectBtn');
const saveSettingsBtn = document.getElementById('saveSettingsBtn');

// ---- 初始化 ----
chrome.storage.local.get(['customRules', 'llmConfig'], (data) => {
  customRules = data.customRules || [];
  llmConfig = data.llmConfig || { enabled: false, apiUrl: 'https://api.openai.com/v1/chat/completions', apiKey: '', model: 'gpt-4o-mini', fillMode: 'hybrid' };
  renderCustomRules();
  renderLLMSettings();
});

// ---- 自定义规则渲染 ----
function renderCustomRules() {
  if (customRules.length === 0) {
    customRuleList.innerHTML = '<span style="font-size:11px;color:#94a3b8;">暂无自定义规则，点击"添加"创建</span>';
    return;
  }
  customRuleList.innerHTML = customRules.map((r, i) => `
    <div class="rule-item">
      <span class="kw">${escapeHtml(Array.isArray(r.keywords) ? r.keywords.join(',') : r.keywords)}</span>
      <span class="val">→ ${escapeHtml(r.value || '')}</span>
      <span class="del" data-index="${i}" title="删除">×</span>
    </div>
  `).join('');

  // 绑定删除事件
  customRuleList.querySelectorAll('.del').forEach(el => {
    el.addEventListener('click', () => {
      const idx = parseInt(el.dataset.index);
      customRules.splice(idx, 1);
      saveAndRender();
    });
  });
}

// ---- LLM 设置渲染 ----
function renderLLMSettings() {
  llmEnabled.checked = llmConfig.enabled || false;
  llmSettings.style.display = llmConfig.enabled ? 'block' : 'none';
  fillMode.value = llmConfig.fillMode || 'hybrid';
  llmApiUrl.value = llmConfig.apiUrl || 'https://api.openai.com/v1/chat/completions';
  llmApiKey.value = llmConfig.apiKey || '';
  llmModel.value = llmConfig.model || 'gpt-4o-mini';
}

// ---- 保存 ----
function saveAndRender() {
  chrome.storage.local.set({ customRules, llmConfig }, () => {
    renderCustomRules();
    renderLLMSettings();
  });
}

function saveSettings() {
  llmConfig.enabled = llmEnabled.checked;
  llmConfig.fillMode = fillMode.value;
  llmConfig.apiUrl = llmApiUrl.value.trim();
  llmConfig.apiKey = llmApiKey.value.trim();
  llmConfig.model = llmModel.value;
  saveAndRender();
}

// ---- 事件绑定 ----

addRuleBtn.addEventListener('click', () => {
  addRuleForm.style.display = 'block';
  addRuleBtn.style.display = 'none';
  newRuleKW.focus();
});

cancelRuleBtn.addEventListener('click', () => {
  addRuleForm.style.display = 'none';
  addRuleBtn.style.display = 'inline-block';
  newRuleKW.value = '';
  newRuleVal.value = '';
});

saveRuleBtn.addEventListener('click', () => {
  const kw = newRuleKW.value.trim();
  const val = newRuleVal.value.trim();
  if (!kw || !val) return;

  customRules.push({
    keywords: kw.split(',').map(s => s.trim()).filter(Boolean),
    value: val,
  });

  newRuleKW.value = '';
  newRuleVal.value = '';
  addRuleForm.style.display = 'none';
  addRuleBtn.style.display = 'inline-block';
  saveAndRender();
});

llmEnabled.addEventListener('change', () => {
  llmSettings.style.display = llmEnabled.checked ? 'block' : 'none';
});

injectBtn.addEventListener('click', () => {
  injectBtn.textContent = '⏳ 注入中...';
  chrome.runtime.sendMessage({ type: 'INJECT' }, () => {
    injectBtn.textContent = '✅ 已注入，页面右下角查看';
    setTimeout(() => { injectBtn.textContent = '⚡ 注入填充器到当前页面'; }, 2000);
    window.close(); // 关闭 popup
  });
});

saveSettingsBtn.addEventListener('click', saveSettings);

// 缓存管理
const cacheCountEl = document.getElementById('cacheCount');
const clearCacheBtn = document.getElementById('clearCacheBtn');

function updateCacheCount() {
  chrome.storage.local.get(['fieldCache'], (data) => {
    cacheCountEl.textContent = (data.fieldCache || []).length;
  });
}
updateCacheCount();

clearCacheBtn.addEventListener('click', () => {
  if (confirm('确定清空所有 AI 缓存？清空后需要重新通过 AI 积累。')) {
    chrome.storage.local.set({ fieldCache: [] }, () => {
      updateCacheCount();
    });
  }
});

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}
