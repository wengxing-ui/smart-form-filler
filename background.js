/**
 * Background Service Worker
 * - 按需注入 content script（快捷键 / 菜单 / popup）
 * - AI API 调用
 * - 右键菜单
 */

// ---- 注入 content script ----
async function ensureContentScript(tabId) {
  try {
    // 尝试发消息看是否已注入
    await chrome.tabs.sendMessage(tabId, { type: 'PING' });
    return true; // 已注入
  } catch (_) {
    // 未注入，执行注入
    await chrome.scripting.insertCSS({ target: { tabId }, files: ['content.css'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['data/generators.js'] });
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    return false; // 刚注入
  }
}

async function triggerFill(tabId) {
  const existed = await ensureContentScript(tabId);
  // 等一小段时间让 content script 初始化（如果刚注入）
  if (!existed) await new Promise(r => setTimeout(r, 200));
  chrome.tabs.sendMessage(tabId, { type: 'FILL_FIELDS' });
}

async function toggleFab(tabId) {
  await ensureContentScript(tabId);
  chrome.tabs.sendMessage(tabId, { type: 'TOGGLE_FAB' });
}

// ---- 快捷键 ----
chrome.commands.onCommand.addListener((command) => {
  if (command === 'trigger-fill') {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.id) triggerFill(tab.id);
    });
  }
});

// ---- 右键菜单 ----
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'toggle-fab',
    title: '🧪 显示/隐藏智能填充悬浮球',
    contexts: ['all'],
  });
  chrome.contextMenus.create({
    id: 'trigger-fill-menu',
    title: '⚡ 智能填充当前页面表单',
    contexts: ['all'],
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab?.id) return;
  if (info.menuItemId === 'toggle-fab') toggleFab(tab.id);
  if (info.menuItemId === 'trigger-fill-menu') triggerFill(tab.id);
});

// ---- 消息处理 ----
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 来自 popup 的注入请求
  if (request.type === 'INJECT') {
    chrome.tabs.query({ active: true, currentWindow: true }, ([tab]) => {
      if (tab?.id) triggerFill(tab.id).then(() => sendResponse({ ok: true }));
    });
    return true;
  }

  // AI API 调用
  if (request.type === 'LLM_FILL') {
    handleLlmFill(request.payload).then(sendResponse).catch(e => sendResponse({ error: e.message }));
    return true;
  }

  // 批量 contenteditable 主世界注入
  if (request.type === 'EXEC_IN_MAIN_BATCH' && sender.tab?.id) {
    const { items } = request.payload;
    chrome.scripting.executeScript({
      target: { tabId: sender.tab.id },
      world: 'MAIN',
      func: fillContentEditables,
      args: [items],
    }).then(() => sendResponse({ ok: true })).catch(e => sendResponse({ error: e.message }));
    return true;
  }
});

/**
 * 在页面主世界执行的 contenteditable 填充函数
 * 这里可以使用 execCommand，生成 trusted beforeinput 事件，Slate 等编辑器可正确响应
 */
function fillContentEditables(items) {
  for (const { uid, value } of items) {
    const el = document.querySelector('[data-sff-uid="' + uid + '"]');
    if (!el) continue;
    el.removeAttribute('data-sff-uid');
    el.focus();

    // Slate 编辑器：精确定位其内部文本节点
    const slateString = el.querySelector('[data-slate-string="true"]');
    if (slateString) {
      const textNode = slateString.firstChild;
      if (textNode && textNode.nodeType === Node.TEXT_NODE) {
        const sel = window.getSelection();
        const range = document.createRange();
        range.setStart(textNode, 0);
        range.setEnd(textNode, textNode.length);
        sel.removeAllRanges();
        sel.addRange(range);
        document.execCommand('insertText', false, value);
        continue;
      }
    }

    // 普通 contenteditable
    document.execCommand('selectAll');
    document.execCommand('delete');
    document.execCommand('insertText', false, value);
  }
}

// ---- AI API ----
async function handleLlmFill({ fields, llmConfig, formContext, coreModule, previousContext }) {
  const apiBase = (llmConfig.apiUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const apiUrl = apiBase.endsWith('/chat/completions') ? apiBase : apiBase + '/chat/completions';

  const now = new Date();
  const dateStr = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  const weekDay = ['日', '一', '二', '三', '四', '五', '六'][now.getDay()];

  const prompt = `你是专业的软件测试数据生成器。当前日期：${dateStr}（星期${weekDay}）。为以下字段生成真实、有业务逻辑的测试数据。

${coreModule ? '## 业务定位\n当前表单属于【' + coreModule + '】功能。所有字段值必须围绕该功能本身生成。\n' + (formContext ? '附-系统路径：' + formContext + '\n此路径仅说明这是一个什么类型的系统（如政务系统/企业管理系统），路径中的具体区域名称、公司名称、项目名称不得混入字段值，除非字段明确要求填写"所属区域""所属公司"等。\n' : '') + '\n' : (formContext ? '## 系统类型\n' + formContext + '（仅用于判断系统类型和行业领域，不要取路径中的具体名称填入字段）\n\n' : '')}
${previousContext && previousContext.fields ? '## 上一步已填内容（请与这些数据保持关联和一致性）\n' + previousContext.fields.map(f => '- ' + f.label + '：' + f.value).join('\n') + '\n\n当前步骤的字段应与上一步形成逻辑整体。\n' : ''}
## 字段生成规则

### 通用原则（最重要）
- 字段值应反映字段自身的抽象含义，不受页面路径中出现的具体企业/园区/项目名称影响
- 例如"政策发布"功能下，"政策标题"应生成国家/省/市级通用政策名，而不是与路径中某个具体园区绑定
- 例如"活动名称"应是通用的活动名，不绑定到路径中的公司名

### 日期/时间类型（date / datetime-local / time）
- 所有日期默认生成 ${now.getFullYear()} 年内的合理值
- 普通日期字段（发布日期/活动日期/创建日期等）：生成当前日期前后 30 天内的日期，格式 YYYY-MM-DD
- 开始×结束成对出现时：开始日期必须严格早于结束日期至少 3-7 天
- 最小×最大成对出现时：min 必须严格小于 max
- 发布时间/创建时间（datetime-local）：当前时间前后 7 天内，含时分秒
- 出生日期/生日：1970-2005 之间
- 入职日期：2018-2025 之间
- time 类型：HH:MM 格式

### 数字类型（number / range）
- 金额/价格/费用/总价/单价：0.01-99999 之间的合理金额，保留两位小数
- 折扣/优惠/优惠率/折扣率：1-99 的整数
- 数量/件数/库存/人数：1-999 的整数
- 年龄：18-65 整数
- 百分比/比例：1-100 整数
- 评分/分数/等级：1-100 的整数
- 排序/序号：正整数从 1 开始
- 最低×最高成对：最低严格小于最高
- 原价×现价/优惠价成对：现价严格小于原价

### 文本类型（text / textarea / richtext）
- 普通 input(type=text)：5-15 字，具体有业务含义
- textarea/多行文本框：20-50 字，像真实填写的描述
- 名称类字段（活动名称/项目名称/商品名称）：具体、有商业感
- 编码/编号类：有意义的编码格式，如 "GYS-2026-0715"

### 特殊 HTML 类型
- tel：11 位中国大陆手机号（1 开头）
- email：真实格式，如 zhangsan@company.cn
- url：真实格式，如 https://www.example.com
- 密码类型：8-16 位字母数字组合

### 逻辑约束
- 标记了"应早于"/"应晚于"/"相关"的字段，必须遵守约束
- 同一组字段的风格保持一致（如同一个活动的开始/结束日期）
- 不要所有数字都用 1、100、999 这些边角值
- 生成的值应有多样性，避免千篇一律。同一类型的字段（如"标题"）每次应生成不同风格的内容，而不是每次都类似

### 多样性示例（同一字段"政策标题"的不同合理值）
- "关于促进中小企业数字化转型的若干政策措施"
- "碳排放权交易管理办法（试行）"
- "外商投资准入特别管理措施（负面清单）"
- "关于进一步加强食品安全监管工作的通知"
- "先进制造业企业增值税加计抵减政策"

## 示例
- 线索:"活动开始时间" 类型:date → "2026-08-01"
- 线索:"活动结束时间" 类型:date → "2026-08-15"（比开始晚 14 天）
- 线索:"商品原价" 类型:number → 1299.00
- 线索:"优惠价格" 类型:number → 899.00（比原价低）
- 线索:"最低消费金额" 类型:number → 50.00
- 线索:"最高消费金额" 类型:number → 500.00（比最低高）
- 线索:"发布时间" 类型:datetime-local → "2026-06-28T09:30:00"
- 线索:"出生日期" 类型:date → "1992-05-20"
- 线索:"联系电话" 类型:tel → "13812345678"
- 线索:"工作邮箱" 类型:email → "zhangsan@company.cn"
- 线索:"供应商编码" 类型:text → "GYS-2026-0715"
- 线索:"活动说明" 类型:textarea → "本活动仅限注册会员参与，每个账户限购2件，优惠券不可叠加使用"
- 线索:"库存数量" 类型:number → 258
- 线索:"折扣比例" 类型:number → 85
- 线索:"活动名称" 类型:text → "618年中电器大促"

## 字段列表
${fields.map((f, i) => `${i}. 线索:"${f.clues}" 类型:${f.type}${f.tagName === 'textarea' ? '(多行)' : ''}${f.min != null ? ' 最小:' + f.min : ''}${f.max != null ? ' 最大:' + f.max : ''}${f.relation ? ' 【' + f.relation + '】' : ''}`).join('\n')}

只输出一行 JSON 数组，不含任何其他文字：
[{"index":0,"value":"填入值"},{"index":1,"value":"填入值"}]`;

  console.log('[BG] AI提示词(前300字):', prompt.substring(0, 300));

  const resp = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${llmConfig.apiKey}` },
    body: JSON.stringify({
      model: llmConfig.model || 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3, max_tokens: 2000,
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    console.error('[BG] AI HTTP ' + resp.status + ':', errText.substring(0, 300));
    return { error: `HTTP ${resp.status}: ${errText.substring(0, 200)}` };
  }

  const data = await resp.json();
  console.log('[BG] AI 原始返回结构:', JSON.stringify(data).substring(0, 500));
  let content = data.choices?.[0]?.message?.content
    || data.choices?.[0]?.text
    || data.choices?.[0]?.delta?.content
    || '';
  console.log('[BG] AI 提取文本:', content.substring(0, 300));

  if (!content) {
    return { error: 'AI返回了空内容，原始响应: ' + JSON.stringify(data).substring(0, 300) };
  }

  // 鲁棒 JSON 解析：容忍 markdown 代码块、前后空白、格式偏差
  const results = parseAiResults(content, fields.length);
  if (results) {
    return { results };
  }
  return { error: '无法解析AI返回: ' + content.substring(0, 300) };
}

/**
 * 鲁棒解析 AI 返回的填充结果
 * 按优先级尝试多种解析策略
 */
function parseAiResults(content, fieldCount) {
  // 预处理：去掉 markdown 代码块标记
  let text = content
    .replace(/```json\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  // 策略 1：标准 JSON 数组 [{index:0, value:"xxx"}, ...]
  let match = text.match(/\[[\s\S]*?\]/);
  if (match) {
    try {
      const arr = JSON.parse(match[0]);
      if (Array.isArray(arr) && arr.length > 0) {
        return arr.map(item => ({ index: item.index, value: String(item.value ?? '') }));
      }
    } catch (_) { /* 继续尝试 */ }
  }

  // 策略 2：逐个提取 "index":N, "value":"..." 对
  const pairs = [];
  const pairRe = /"index"\s*:\s*(\d+)\s*[,}][\s\S]*?"value"\s*:\s*"([^"]*)"/g;
  let pairMatch;
  while ((pairMatch = pairRe.exec(text)) !== null) {
    pairs.push({ index: parseInt(pairMatch[1]), value: pairMatch[2] });
  }
  if (pairs.length > 0) return pairs;

  // 策略 3：按行解析，匹配 "0. xxx" 或 "0: xxx" 格式
  const lines = text.split('\n').filter(Boolean);
  const lineResults = [];
  for (const line of lines) {
    const m = line.match(/^\s*(\d+)[.:\s)]\s*["']?(.+?)["']?\s*$/);
    if (m) {
      lineResults.push({ index: parseInt(m[1]), value: m[2].replace(/["']$/g, '').trim() });
    }
  }
  if (lineResults.length > 0) return lineResults;

  // 策略 4：全文只有几个 "值" 字段，按顺序分配 index
  const values = text.match(/"value"\s*:\s*"([^"]+)"/g);
  if (values && values.length > 0) {
    return values.map((v, i) => {
      const vm = v.match(/"value"\s*:\s*"([^"]+)"/);
      return { index: i, value: vm ? vm[1] : '' };
    });
  }

  return null;
}
