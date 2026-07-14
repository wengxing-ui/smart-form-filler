/**
 * 智能表单填充器 v2.1 - Content Script
 */

(function () {
  'use strict';

  if (window.__SFF_INJECTED__) return;
  window.__SFF_INJECTED__ = true;

  // 会话上下文：记住上一次填充的内容，实现多步表单间的数据关联
  let sessionContext = null;

  function initWhenReady() {
    if (document.body) { init(); return; }
    const observer = new MutationObserver(() => {
      if (document.body) { observer.disconnect(); init(); }
    });
    observer.observe(document.documentElement, { childList: true });
  }

  function init() {
    injectCriticalStyles();

    // ============ 悬浮球 ============
    const FAB = document.createElement('div');
    FAB.id = '__sff_fab__';
    FAB.innerHTML = `
      <button id="__sff_btn__" title="智能填充表单 (⌘⇧F / Ctrl+Shift+F)">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 22 8.5 22 15.5 12 22 2 15.5 2 8.5 12 2"/>
          <line x1="12" y1="22" x2="12" y2="15.5"/>
          <polyline points="22 8.5 12 15.5 2 8.5"/>
          <polyline points="2 8.5 12 2 22 8.5"/>
        </svg>
      </button>
      <div id="__sff_toast__"></div>
    `;
    document.body.appendChild(FAB);

    // ============ 结果面板 ============
    const COUNTER = document.createElement('div');
    COUNTER.id = '__sff_counter__';
    setDisplay(COUNTER, 'none');
    COUNTER.innerHTML = `
      <div class="__sff_counter_header__" id="__sff_counter_header__">
        <span id="__sff_counter_title__">填充结果</span>
        <button id="__sff_counter_close__">&times;</button>
      </div>
      <div class="__sff_counter_body__" id="__sff_counter_body__"></div>
    `;
    document.body.appendChild(COUNTER);

    // ============ DOM 引用 ============
    const btn = document.getElementById('__sff_btn__');
    const toast = document.getElementById('__sff_toast__');
    const counterEl = document.getElementById('__sff_counter__');
    const counterBody = document.getElementById('__sff_counter_body__');
    const counterClose = document.getElementById('__sff_counter_close__');
    const counterHeader = document.getElementById('__sff_counter_header__');
    let toastTimer = null;

    // ============ 悬浮球：点击 vs 拖拽 ============
    let dragMoved = false;      // 本次 mousedown 期间是否发生了移动
    const DRAG_THRESHOLD = 4;   // 移动超过 4px 才算拖拽

    btn.addEventListener('click', (e) => {
      if (dragMoved) return;    // 拖拽不触发填充
      e.stopPropagation();
      fillAllFields();
    }, true);                   // 捕获阶段，确保先于冒泡

    btn.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      dragMoved = false;
      const sx = e.clientX, sy = e.clientY;
      const rect = FAB.getBoundingClientRect();
      const fx = rect.left, fy = rect.top;

      function onMove(ev) {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
          dragMoved = true;
        }
        if (!dragMoved) return;
        FAB.style.right = 'auto';
        FAB.style.bottom = 'auto';
        FAB.style.left = Math.min(Math.max(fx + dx, 0), window.innerWidth - 52) + 'px';
        FAB.style.top  = Math.min(Math.max(fy + dy, 0), window.innerHeight - 52) + 'px';
      }

      function onUp() {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      }

      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      e.preventDefault();
    });

    // ============ 悬浮球右键 → 隐藏 ============
    btn.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setDisplay(FAB, 'none');
      showToast('已隐藏，右键页面任意位置可恢复');
    });

    // ============ 背景消息 ============
    chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
      if (msg.type === 'PING') {
        sendResponse({ ok: true });
        return;
      }
      if (msg.type === 'FILL_FIELDS') {
        fillAllFields();
        return;
      }
      if (msg.type === 'TOGGLE_FAB') {
        if (FAB.style.display === 'none') {
          setDisplay(FAB, 'block');
          showToast('已恢复显示');
        } else {
          setDisplay(FAB, 'none');
          showToast('已隐藏，右键页面可恢复');
        }
      }
    });

    // ============ 结果面板：关闭 + 拖拽 ============
    counterClose.addEventListener('click', (e) => {
      e.stopPropagation();
      setDisplay(counterEl, 'none');
    });

    // 点击面板外关闭
    document.addEventListener('click', (e) => {
      if (counterEl.style.display === 'none') return;
      if (!counterEl.contains(e.target) && e.target !== btn && !btn.contains(e.target)) {
        setDisplay(counterEl, 'none');
      }
    });

    // 结果面板拖拽
    let panelDragging = false, panelMoved = false;
    let pdsx, pdsy, pfx, pfy;

    counterHeader.addEventListener('mousedown', (e) => {
      if (e.target === counterClose) return; // 不拦截关闭按钮
      panelDragging = true;
      panelMoved = false;
      pdsx = e.clientX; pdsy = e.clientY;
      const rect = counterEl.getBoundingClientRect();
      pfx = rect.left; pfy = rect.top;
      counterHeader.style.cursor = 'grabbing';
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!panelDragging) return;
      const dx = e.clientX - pdsx, dy = e.clientY - pdsy;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) panelMoved = true;
      if (!panelMoved) return;
      counterEl.style.right = 'auto';
      counterEl.style.top = Math.max(0, Math.min(pfy + dy, window.innerHeight - 200)) + 'px';
      counterEl.style.left = Math.max(0, Math.min(pfx + dx, window.innerWidth - 400)) + 'px';
    });

    document.addEventListener('mouseup', () => {
      if (!panelDragging) return;
      panelDragging = false;
      counterHeader.style.cursor = '';
    });

    // ============ 快捷键切换显隐（Ctrl+Shift+H / Cmd+Shift+H）============
    document.addEventListener('keydown', (e) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.shiftKey && (e.key === 'H' || e.key === 'h')) {
        e.preventDefault(); e.stopPropagation();
        if (FAB.style.display === 'none') {
          setDisplay(FAB, 'block');
          showToast('悬浮球已显示');
        } else {
          setDisplay(FAB, 'none');
          showToast('悬浮球已隐藏（⌘⇧H 恢复 / 右键页面恢复）');
        }
      }
    });

    // ============ 工具函数 ============

    function setDisplay(el, val) {
      el.style.setProperty('display', val, 'important');
    }

    function showToast(msg, duration = 2000) {
      toast.textContent = msg;
      toast.classList.add('__sff_show__');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('__sff_show__'), duration);
    }

    function isVisible(el) {
      if (!el) return false;
      const rect = el.getBoundingClientRect();
      const style = window.getComputedStyle(el);
      return rect.width > 0 && rect.height > 0
        && style.display !== 'none' && style.visibility !== 'hidden'
        && style.opacity !== '0' && !el.disabled && !el.readOnly;
    }

    function getInputType(el) {
      if (el.isContentEditable) return 'contenteditable';
      const tag = el.tagName.toLowerCase();
      if (tag === 'textarea') return 'textarea';
      if (tag === 'select') return 'select';
      if (tag === 'input') {
        const t = (el.type || 'text').toLowerCase();
        return ['submit','button','reset','image','hidden','file','color','range','checkbox','radio'].includes(t) ? 'skip' : t;
      }
      return 'skip';
    }

    function setNativeValue(el, value, extra) {
      // contenteditable：收集起来，后面批量注入主世界
      if (el.isContentEditable) {
        el.textContent = value;
        return 'pending';
      }

      // select 多选
      if (el.tagName === 'SELECT' && el.multiple && extra && extra.values) {
        Array.from(el.options).forEach(o => { o.selected = false; });
        for (const v of extra.values) {
          const opt = el.querySelector(`option[value="${CSS.escape(v)}"]`);
          if (opt) opt.selected = true;
        }
        el.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
        return;
      }

      // input / textarea / select
      const tag = el.tagName;
      let proto = null;
      if (tag === 'TEXTAREA') proto = HTMLTextAreaElement.prototype;
      else if (tag === 'INPUT') proto = HTMLInputElement.prototype;
      else if (tag === 'SELECT') proto = HTMLSelectElement.prototype;

      if (proto) {
        const desc = Object.getOwnPropertyDescriptor(proto, 'value');
        if (desc && desc.set) desc.set.call(el, value);
        else el.value = value;
      } else {
        el.value = value;
      }

      el.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
      el.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      el.dispatchEvent(new InputEvent('input', { bubbles: true, cancelable: true, inputType: 'insertText', data: value }));
    }

    /**
     * 批量注入 contenteditable 到页面主世界
     * 通过 background.js → chrome.scripting.executeScript(world:'MAIN') 绕过 CSP
     */
    function batchFillContentEditables(items) {
      return new Promise((resolve) => {
        // 给每个元素打标记
        const list = items.map(({ el, value }) => {
          const uid = 'sff_' + Math.random().toString(36).slice(2, 10);
          el.setAttribute('data-sff-uid', uid);
          return { uid, value };
        });

        chrome.runtime.sendMessage({
          type: 'EXEC_IN_MAIN_BATCH',
          payload: { items: list },
        }, (response) => {
          console.log('[智能表单填充器] 主世界注入完成:', response);
          resolve();
        });
      });
    }

    function getElInfo(el) {
      const tag = el.tagName.toLowerCase();
      let type = el.isContentEditable ? 'richtext' : (el.type || 'text');
      if (tag === 'textarea') type = 'textarea';

      return {
        clues: getFieldClues(el).substring(0, 80),
        type,
        tagName: tag,
        placeholder: el.isContentEditable ? '' : (el.placeholder || ''),
        min: el.min || null,
        max: el.max || null,
        required: el.required || false,
      };
    }

    // ============ 表单上下文 ============
    function getFormContext() {
      const parts = [];
      const title = document.title || '';
      if (title) parts.push(title.split(/[-–—|]/)[0].trim());
      const h1 = document.querySelector('h1, h2, .page-title, .ant-page-header-heading-title, .el-page-header__title')?.textContent?.trim();
      if (h1 && h1 !== parts[0]) parts.push(h1);
      const breadcrumb = document.querySelector('.ant-breadcrumb, .breadcrumb, .el-breadcrumb, [class*="breadcrumb"]')?.textContent?.trim();
      if (breadcrumb) parts.push(breadcrumb.replace(/\s+/g, ' '));

      const fullPath = parts.filter(Boolean).join(' > ').substring(0, 150);

      // 从面包屑中提取核心功能模块（最靠近表单的那个，排除动作词）
      const actionWords = /新增|编辑|详情|查看|列表|导入|导出|删除|配置|设置$/;
      const breadcrumbParts = breadcrumb ? breadcrumb.split(/[>\s\/]+/).filter(Boolean).map(s => s.trim()) : [];
      const coreModule = breadcrumbParts
        .filter(s => s.length >= 2 && !actionWords.test(s) && s !== '首页' && s !== 'Home')
        .pop() || '';

      return { full: fullPath, core: coreModule };
    }

    // ============ 字段关系检测 ============
    function annotateFieldRelations(fields) {
      const startKw = '开始,起始,生效,启用,开通,最早,最小,最低,最少,下限,min,原价,市场价,标准价,定价'.split(',');
      const endKw = '结束,截止,失效,停用,到期,最晚,最大,最高,最多,上限,max,优惠价,折扣价,活动价,促销价,售价,现价,会员价,秒杀价'.split(',');

      function baseName(clues) {
        let s = clues;
        [...startKw, ...endKw].forEach(kw => { s = s.replace(new RegExp(kw, 'gi'), ''); });
        return s.replace(/[-_:\s]+/g, '').toLowerCase();
      }
      function hasStart(clues) { return startKw.some(k => clues.includes(k)); }
      function hasEnd(clues) { return endKw.some(k => clues.includes(k)); }

      const paired = new Set();
      for (let i = 0; i < fields.length; i++) {
        if (paired.has(i)) continue;
        const bi = baseName(fields[i].clues);
        if (bi.length < 2) continue;

        for (let j = i + 1; j < fields.length; j++) {
          if (paired.has(j)) continue;
          const bj = baseName(fields[j].clues);
          if (bj.length < 2) continue;

          if (bi === bj || bi.includes(bj) || bj.includes(bi)) {
            const iS = hasStart(fields[i].clues), iE = hasEnd(fields[i].clues);
            const jS = hasStart(fields[j].clues), jE = hasEnd(fields[j].clues);

            if (iS && jE) {
              fields[i].relation = '应早于 #' + j;
              fields[j].relation = '应晚于 #' + i;
              paired.add(i); paired.add(j);
            } else if (jS && iE) {
              fields[j].relation = '应早于 #' + i;
              fields[i].relation = '应晚于 #' + j;
              paired.add(i); paired.add(j);
            } else if ((fields[i].type === 'number' || fields[i].type === 'date') &&
                       (fields[j].type === 'number' || fields[j].type === 'date')) {
              fields[i].relation = '可能与 #' + j + ' 相关';
              fields[j].relation = '可能与 #' + i + ' 相关';
            }
          }
        }
      }
    }

    function escapeHtml(str) {
      const div = document.createElement('div');
      div.textContent = str;
      return div.innerHTML;
    }

    // ============ 核心：填充 ============

    async function fillAllFields() {
      const settings = await loadSettings();
      const customRules = settings.customRules || [];
      let fieldCache = settings.fieldCache || [];
      const llmConfig = settings.llmConfig || {};
      const fillMode = llmConfig.fillMode || 'hybrid';
      console.log('[智能表单填充器] 当前模式:', fillMode, 'AI启用:', llmConfig.enabled, '缓存:', fieldCache.length + '条');

      const inputs = document.querySelectorAll('input, textarea, select, [contenteditable="true"]');
      let filledCount = 0, skippedCount = 0, aiCount = 0;
      const results = [];
      const unmatched = [];
      const pendingCE = []; // contenteditable 最后批量注入主世界

      for (const el of inputs) {
        // Ant Design 组件内的 input 跳过（由 fillAntSelects 专门处理）
        if (el.closest('.ant-select')) continue;

        const type = getInputType(el);
        if (type === 'skip') continue;
        if (!isVisible(el)) continue;

        const hasValue = el.isContentEditable
          ? (el.textContent && el.textContent.trim() !== '')
          : (el.value && el.value.trim() !== '');
        if (hasValue) { skippedCount++; continue; }

        if (el.tagName === 'SELECT') {
          const chosen = selectOption(el);
          if (chosen) {
            if (chosen.multi) {
              setNativeValue(el, null, { values: chosen.values });
            } else {
              setNativeValue(el, chosen.value);
            }
            results.push({ el, label: getFieldClues(el).substring(0, 40) || '(未知字段)', value: chosen.text, matched: el.multiple ? '多选' : '下拉框' });
            filledCount++;
          }
          continue;
        }

        // contenteditable：Slate 编辑器无法填充（内部数据模型与DOM分离），跳过
        if (type === 'contenteditable') {
          if (el.closest('[data-slate-editor]')) {
            skippedCount++;
            results.push({ el, label: getFieldClues(el).substring(0, 40) || '(富文本)', value: '⚠ Slate编辑器需手动填写', matched: '跳过' });
            continue;
          }
          if (fillMode === 'ai-only') {
            unmatched.push({ el, ...getElInfo(el) });
          } else {
            const result = generateValue(el, customRules, llmConfig, fieldCache);
            if (result.value) {
              pendingCE.push({ el, value: result.value });
              results.push({ el, label: result.clues.substring(0, 40) || '(未知字段)', value: result.value, matched: result.matched });
              filledCount++;
            } else {
              unmatched.push({ el, ...getElInfo(el) });
              skippedCount++;
            }
          }
          continue;
        }

        // 普通 input/textarea

        if (fillMode === 'ai-only') {
          unmatched.push({ el, ...getElInfo(el) });
          continue;
        }

        const result = generateValue(el, customRules, llmConfig, fieldCache);
        if (result.value) {
          setNativeValue(el, result.value);
          results.push({ label: result.clues.substring(0, 40) || '(未知字段)', value: result.value, matched: result.matched });
          filledCount++;
        } else {
          unmatched.push({ el, ...getElInfo(el) });
          skippedCount++;
        }
      }

      // AI 处理
      if (unmatched.length > 0 && llmConfig.enabled && llmConfig.apiKey) {
        showToast(`AI 处理 ${unmatched.length} 个字段中...`);
        annotateFieldRelations(unmatched);
        const ctx = getFormContext();
        const t0 = Date.now();
        const llmResults = await llmFill(unmatched, llmConfig, ctx);
        aiCount = llmResults.length;
        console.log(`[智能表单填充器] AI 返回 ${aiCount}/${unmatched.length}，耗时 ${Date.now() - t0}ms`);
        for (const r of llmResults) {
          if (!r.value) continue;
          if (r.el && r.el.isContentEditable) {
            pendingCE.push({ el: r.el, value: r.value });
          } else {
            setNativeValue(r.el, r.value);
          }
          results.push({ el: r.el, label: r.clues.substring(0, 40), value: r.value, matched: 'AI' });
          filledCount++;
          fieldCache = addToCache(r.clues, r.value, fieldCache);
        }
        chrome.storage.local.set({ fieldCache });
      } else if (unmatched.length > 0 && fillMode === 'ai-only' && !llmConfig.enabled) {
        showToast('AI 直填模式需要先开启 AI 并填入 API Key');
      }

      // 批量注入 contenteditable 到主世界
      if (pendingCE.length > 0) {
        await batchFillContentEditables(pendingCE);
      }

      // Ant Design Select 组件（点击模拟）— 先收起结果面板避免遮挡
      setDisplay(counterEl, 'none');
      const antFilled = await fillAntSelects();
      if (antFilled > 0) console.log('[智能表单填充器] AntD 下拉填充:', antFilled, '个');

      // 扫描其他自定义下拉
      const customSelects = scanCustomSelects();
      if (customSelects.length > 0) {
        console.log('[智能表单填充器] 检测到自定义下拉:', customSelects.map(s => s.label));
      }

      showResults(results, filledCount + antFilled, skippedCount, unmatched.length, fillMode, llmConfig, customSelects);
      const msg = fillMode === 'ai-only' && aiCount === 0
        ? `规则填充 ${filledCount} 个字段`
        : `已填充 ${filledCount} 个字段`;
      showToast(msg);

      // 保存本次填充上下文，供下一步表单关联使用
      const ctxFields = results
        .filter(r => r.label && r.value && !r.value.startsWith('⚠'))
        .slice(0, 15)
        .map(r => ({ label: r.label, value: r.value }));
      if (ctxFields.length > 0) {
        sessionContext = {
          fields: ctxFields,
          formContext: getFormContext(),
          timestamp: Date.now(),
        };
      }
    }

    // ============ 设置 ============

    function loadSettings() {
      return new Promise((resolve) => {
        chrome.storage.local.get(['customRules', 'llmConfig', 'fieldCache'], (data) => {
          console.log('[智能表单填充器] 读取设置, 缓存条目:', (data.fieldCache || []).length);
          resolve({
            customRules: data.customRules || [],
            llmConfig: data.llmConfig || {},
            fieldCache: data.fieldCache || [],
          });
        });
      });
    }

    // ============ LLM 调用 ============

    async function llmFill(unmatched, llmConfig, ctx) {
      const fields = unmatched.map(u => ({
        clues: u.clues, type: u.type, tagName: u.tagName,
        placeholder: u.placeholder, min: u.min, max: u.max,
        relation: u.relation || null,
      }));

      console.log('[智能表单填充器] 通过 Background 调用 AI，共 ' + fields.length + ' 个字段，上下文:', ctx.full, '核心:', ctx.core, '上一步:', sessionContext?.fields?.length || 0, '个字段');

      const t0 = Date.now();
      try {
        const response = await chrome.runtime.sendMessage({
          type: 'LLM_FILL',
          payload: { fields, llmConfig, formContext: ctx.full, coreModule: ctx.core, previousContext: sessionContext },
        });

        const elapsed = Date.now() - t0;
        console.log('[智能表单填充器] AI 耗时 ' + elapsed + 'ms');

        if (response.error) {
          console.error('[智能表单填充器] AI 错误:', response.error);
          showToast('AI 出错，查看控制台');
          return [];
        }

        if (response.results) {
          return response.results.map(item => ({
            el: unmatched[item.index]?.el,
            clues: unmatched[item.index]?.clues || '',
            value: String(item.value),
          }));
        }
      } catch (e) {
        console.error('[智能表单填充器] Background 通信失败:', e.message);
        showToast('Background 通信异常: ' + e.message);
      }
      return [];
    }

    // ============ 结果面板 ============

    /**
     * 填充 Ant Design Select 组件（点击模拟）
     */
    async function fillAntSelects() {
      const wrappers = document.querySelectorAll('.ant-select:not(.ant-select-disabled):not(.ant-select-open)');
      let count = 0;
      for (const w of wrappers) {
        // 有选中项（有文本内容）就跳过
        const selected = w.querySelector('.ant-select-selection-item');
        if (selected && selected.textContent.trim()) continue;
        // TreeSelect 的已有值
        if (!w.querySelector('.ant-select-selection-placeholder') && !w.querySelector('.ant-select-selection-search-input[value=""]')) continue;

        const selector = w.querySelector('.ant-select-selector');
        if (!selector) continue;

        const isMulti = w.classList.contains('ant-select-multiple');

        // 点击打开下拉
        selector.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        selector.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
        selector.dispatchEvent(new MouseEvent('click', { bubbles: true }));

        // 等下拉出现
        await sleep(300);

        // 找下拉选项
        const dropdown = document.querySelector('.ant-select-dropdown:not(.ant-select-dropdown-hidden), .ant-select-tree-dropdown:not(.ant-select-dropdown-hidden)');
        if (!dropdown) { continue; }

        // TreeSelect 用 .ant-select-tree-title，普通 Select 用 .ant-select-item-option
        const options = dropdown.querySelectorAll(
          '.ant-select-tree-node-content-wrapper:not(.ant-select-tree-node-content-wrapper-disabled), ' +
          '.ant-select-item-option:not(.ant-select-item-option-disabled)'
        );
        const real = Array.from(options).filter(o => {
          const text = o.textContent.trim();
          return text && text !== '请选择' && text !== '--' && text !== '不限' && text !== '全部';
        });
        const pool = real.length > 0 ? real : Array.from(options);
        if (pool.length === 0) { continue; }

        if (isMulti) {
          // 多选：选1~2个
          const cnt = Math.min(randInt(1, 2), pool.length);
          for (let i = 0; i < cnt && i < pool.length; i++) {
            const idx = Math.floor(Math.random() * pool.length);
            const opt = pool.splice(idx, 1)[0];
            opt.dispatchEvent(new MouseEvent('click', { bubbles: true }));
            await sleep(150);
          }
          // 点击空白关闭
          document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          await sleep(100);
        } else {
          // 单选：随机选一个
          const chosen = pool[Math.floor(Math.random() * pool.length)];
          chosen.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          await sleep(100);
        }
        count++;
      }
      return count;
    }

    function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
    function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

    function scanCustomSelects() {
      const wrappers = document.querySelectorAll('.el-select:not(.is-disabled), .arco-select:not(.arco-select-disabled), [class*="Select"]:not([class*="Disabled"])');
      const found = [];
      wrappers.forEach(w => {
        // AntD 由 fillAntSelects 专门处理，这里不报
        if (w.classList.contains('ant-select')) return;
        const label = w.closest('.el-form-item, .form-item, .form-group, td')?.textContent?.trim().substring(0, 30)
          || w.getAttribute('aria-label')
          || w.querySelector('input')?.placeholder
          || '';
        const isMulti = w.classList.contains('el-select--multiple')
          || w.querySelector('[class*="multi"], [class*="Multi"]');
        found.push({
          label: label || '(自定义下拉)',
          type: isMulti ? '自定义多选' : '自定义单选',
          lib: w.classList.contains('el-select') ? 'Element' : w.classList.contains('arco-select') ? 'Arco' : '其他',
        });
      });
      return found;
    }

    function showResults(results, filled, skipped, unmatchedCnt, fillMode, llmConfig, customSelects) {
      // 统计数据
      const stats = {};
      results.forEach(r => { const k = r.matched || '未知'; stats[k] = (stats[k] || 0) + 1; });
      const statStr = Object.entries(stats).sort((a,b) => b[1]-a[1]).map(([k,v]) => `${k} ${v}`).join(' · ');

      const lines = results.map((r, i) => {
        const matchLabel = r.matched === '_default' ? '默认' : (r.matched || '未知');
        const tagClass = r.matched === '跳过' ? '__sff_tag_skip__'
          : (r.matched === 'AI' ? '__sff_tag_ai__'
          : (r.matched === '缓存' ? '__sff_tag_cache__'
          : (r.matched === '自定义' ? '__sff_tag_custom__'
          : (r.matched === '_default' ? '__sff_tag_default__' : '__sff_tag_hit__'))));
        const uid = 'sff_row_' + i;
        // 存储元素引用以便点击高亮
        if (r.el) r.el.setAttribute('data-sff-row', uid);
        return `<div class="__sff_result_row__" id="${uid}" data-sff-clickable="true" title="点击定位到页面字段">
          <div class="__sff_result_label__">${escapeHtml(r.label)}</div>
          <div class="__sff_result_value__">→ ${escapeHtml(r.value)}</div>
          <span class="__sff_result_tag__ ${tagClass}">${escapeHtml(matchLabel)}</span>
        </div>`;
      });

      const total = filled + skipped + (fillMode === 'ai-only' ? 0 : (unmatchedCnt || 0));
      const modeLabel = fillMode === 'ai-only' ? '🤖 AI直填' : '📋 混合';

      const csLines = (customSelects || []).map(s =>
        `<div class="__sff_result_row__" style="border-left:3px solid #f59e0b;">
          <div class="__sff_result_label__">${escapeHtml(s.label)}</div>
          <div class="__sff_result_value__">⚠ ${s.lib} ${s.type}</div>
          <span class="__sff_result_tag__ __sff_tag_skip__">未处理</span>
        </div>`
      );

      counterBody.innerHTML = `
        <div class="__sff_counter_summary__">
          <div style="display:flex;justify-content:space-between;">
            <span>${modeLabel} · 填 <strong style="color:#22c55e">${filled}</strong>/<strong>${total}</strong></span>
            <span style="color:#94a3b8;font-size:11px;">点击行定位 · 拖标题移动</span>
          </div>
          <div style="margin-top:4px;font-size:11px;color:#64748b;">${statStr}</div>
        </div>
        <div class="__sff_result_list__">${lines.join('')}${csLines.join('')}</div>
        ${(customSelects || []).length > 0 ? '' : ''}
        ${unmatchedCnt > 0 && !llmConfig.enabled && fillMode !== 'ai-only'
          ? `<div style="margin-top:8px;padding:8px 12px;background:#fef3c7;border-radius:6px;font-size:12px;color:#92400e;">💡 ${unmatchedCnt} 个未匹配，可开启 AI 兜底</div>`
          : ''}
      `;

      setDisplay(counterEl, 'flex');

      // 绑定点击高亮
      counterBody.querySelectorAll('[data-sff-clickable]').forEach(row => {
        row.addEventListener('click', () => {
          const targetEl = document.querySelector(`[data-sff-row="${row.id}"]`);
          if (targetEl) {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            targetEl.style.transition = 'box-shadow 0.3s';
            targetEl.style.boxShadow = '0 0 0 4px #667eea';
            setTimeout(() => { targetEl.style.boxShadow = ''; }, 2000);
            // 清理属性
            targetEl.removeAttribute('data-sff-row');
          }
        });
      });
    }

    // ============ 日志 ============
    const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
    console.log(`[智能表单填充器] 已就绪，${isMac ? '⌘⇧F' : 'Ctrl+Shift+F'} 或点击悬浮球触发`);
  }

  // ============ 内联样式 ============

  function injectCriticalStyles() {
    const style = document.createElement('style');
    style.id = '__sff_styles__';
    style.textContent = `
      #__sff_fab__{position:fixed!important;right:20px!important;bottom:120px!important;z-index:2147483647!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif!important;pointer-events:auto!important}
      #__sff_btn__{width:48px!important;height:48px!important;border-radius:50%!important;border:none!important;background:linear-gradient(135deg,#667eea,#764ba2)!important;color:#fff!important;cursor:pointer!important;box-shadow:0 4px 16px rgba(102,126,234,.45)!important;display:flex!important;align-items:center!important;justify-content:center!important;transition:transform .15s,box-shadow .15s!important;padding:0!important;margin:0!important;outline:none!important;pointer-events:auto!important}
      #__sff_btn__:hover{transform:scale(1.1)!important;box-shadow:0 6px 24px rgba(102,126,234,.6)!important}
      #__sff_btn__:active{cursor:grabbing!important;transform:scale(.95)!important}
      #__sff_toast__{position:absolute!important;right:56px!important;top:50%!important;transform:translateY(-50%)!important;background:rgba(30,41,59,.92)!important;color:#fff!important;padding:8px 16px!important;border-radius:8px!important;font-size:13px!important;white-space:nowrap!important;opacity:0!important;pointer-events:none!important;transition:opacity .25s!important;backdrop-filter:blur(8px)!important;box-shadow:0 2px 8px rgba(0,0,0,.25)!important}
      #__sff_toast__.__sff_show__{opacity:1!important}
      #__sff_counter__{position:fixed!important;right:20px!important;bottom:200px!important;width:380px!important;max-height:480px!important;background:#fff!important;border-radius:14px!important;box-shadow:0 8px 40px rgba(0,0,0,.18)!important;z-index:2147483646!important;display:none!important;flex-direction:column!important;overflow:hidden!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif!important;font-size:13px!important;color:#1e293b!important;animation:__sff_si__ .25s ease-out!important;pointer-events:auto!important;user-select:none!important}
      @keyframes __sff_si__{from{opacity:0;transform:translateY(-10px)}to{opacity:1;transform:translateY(0)}}
      .__sff_counter_header__{display:flex!important;justify-content:space-between!important;align-items:center!important;padding:14px 18px!important;border-bottom:1px solid #e2e8f0!important;font-weight:600!important;font-size:14px!important;background:#f8fafc!important;cursor:grab!important;border-radius:14px 14px 0 0!important}
      .__sff_counter_header__ button{background:none!important;border:none!important;font-size:20px!important;cursor:pointer!important;color:#94a3b8!important;padding:0!important;line-height:1!important;width:28px!important;height:28px!important;border-radius:6px!important;display:flex!important;align-items:center!important;justify-content:center!important}
      .__sff_counter_header__ button:hover{background:#e2e8f0!important;color:#475569!important}
      .__sff_counter_body__{padding:14px 18px!important;overflow-y:auto!important;flex:1!important}
      .__sff_counter_summary__{margin-bottom:12px!important;padding:10px 14px!important;background:#f1f5f9!important;border-radius:8px!important;font-size:13px!important;line-height:1.6!important}
      .__sff_result_list__{display:flex!important;flex-direction:column!important;gap:6px!important}
      .__sff_result_row__{display:grid!important;grid-template-columns:1fr auto auto!important;align-items:center!important;gap:8px!important;padding:7px 10px!important;background:#f8fafc!important;border-radius:6px!important;border:1px solid #f1f5f9!important}
      [data-sff-clickable]{cursor:pointer!important}
      [data-sff-clickable]:hover{background:#eef2ff!important;border-color:#c7d2fe!important}
      .__sff_result_label__{font-size:12px!important;color:#64748b!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
      .__sff_result_value__{font-size:12px!important;color:#1e293b!important;font-weight:500!important;text-align:right!important;max-width:160px!important;overflow:hidden!important;text-overflow:ellipsis!important;white-space:nowrap!important}
      .__sff_result_tag__{font-size:11px!important;padding:1px 7px!important;border-radius:10px!important;font-weight:500!important;white-space:nowrap!important}
      .__sff_tag_hit__{background:#dcfce7!important;color:#16a34a!important}
      .__sff_tag_default__{background:#fef9c3!important;color:#a16207!important}
      .__sff_tag_ai__{background:#ede9fe!important;color:#7c3aed!important}
      .__sff_tag_custom__{background:#dbeafe!important;color:#2563eb!important}
      .__sff_tag_cache__{background:#e0f2fe!important;color:#0284c7!important}
      .__sff_tag_skip__{background:#fee2e2!important;color:#dc2626!important}
    `;
    document.head.appendChild(style);
  }

  initWhenReady();
})();
