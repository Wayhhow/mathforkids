/**
 * vertical/render.js
 * 竖式渲染 + 交互控制器
 * 支持两种模式：
 *   - demo（例题演示）：逐步揭示数字，用户点"下一步"推进
 *   - practice（填空练习）：在空位处显示输入框，逐位填写即时校验
 */

import {
  buildMulSteps,
  buildDivSteps,
  buildDecimalAddSteps,
  buildDecimalSubSteps,
  buildDecimalMulSteps,
  buildTeensMulSteps,
} from './steps.js';

function h(tag, attrs, children) {
  attrs = attrs || {};
  children = children || [];
  const el = document.createElement(tag);
  for (const k in attrs) {
    if (k === 'className') {
      el.className = attrs[k];
    } else if (k === 'style') {
      const s = attrs[k];
      for (const sk in s) el.style[sk] = s[sk];
    } else if (k.startsWith('on') && typeof attrs[k] === 'function') {
      el.addEventListener(k.slice(2).toLowerCase(), attrs[k]);
    } else if (k === 'dataset') {
      for (const dk in attrs[k]) el.dataset[dk] = attrs[k][dk];
    } else {
      el.setAttribute(k, attrs[k]);
    }
  }
  const kids = Array.isArray(children) ? children : [children];
  for (let i = 0; i < kids.length; i++) {
    const child = kids[i];
    if (child == null || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else {
      el.appendChild(child);
    }
  }
  return el;
}

function isRowVisible(row, step) {
  if (row.step === undefined) return true;
  if (typeof row.step === 'number') return row.step <= step;
  if (row.step === 'try') return step >= 0;
  if (row.step === 'judge') return step >= 0;
  return true;
}

/**
 * practice 模式下判断一行是否已"到达"（即应该显示）。
 * 对于包含 blank 的行（div-prod, div-diff），只有当当前激活 blank 的 globalOrder
 * 已经达到或超过该行第一个 blank 的 globalOrder 时才显示。
 * 对于紧跟 div-prod 后面的横线，与对应的 prod 行一起显示。
 */
function isRowReached(row, ri, data, opts) {
  const activeOrder = opts.activeBlankOrder != null ? opts.activeBlankOrder : 0;
  const blanks = data.blanks || [];

  // div-q（商位行）、div-d（被除数字）、主横线（thick）始终显示
  if (row.type === 'div-q' || row.type === 'div-d') return true;
  if (row.type === 'line' && row.thick) return true;
  // 乘法/小数的非高亮 num 行（被乘数、乘数）始终显示
  if (row.type === 'num' && !row.highlight && !row.isResult) return true;

  // 找该行的 blanks
  function rowBlankOrders(rowIdx) {
    const orders = [];
    for (const b of blanks) {
      if (b.rowIndex === rowIdx) orders.push(b.globalOrder);
    }
    return orders.sort((a, b) => a - b);
  }

  if (row.type === 'div-prod' || row.type === 'div-diff') {
    const orders = rowBlankOrders(ri);
    if (orders.length === 0) return true; // 没有 blank 的行始终显示
    // 该行的第一个 blank 是否已到达（当前正在填或已填过）
    return orders[0] <= activeOrder;
  }

  // 横线（非 thick，即 prod 和 diff 之间的横线）：和前一个 prod/diff 行保持一致
  if (row.type === 'line' && !row.thick) {
    // 向前找到最近的非 line 行
    for (let prev = ri - 1; prev >= 0; prev--) {
      const pr = data.rows[prev];
      if (pr.type === 'line') continue;
      return isRowReached(pr, prev, data, opts);
    }
    return true;
  }

  return true;
}

function makeColStyle(col, gridRow) {
  return { gridColumn: col + ' / span 1', gridRow: gridRow + ' / span 1' };
}

function makeSpanStyle(c1, c2, gridRow) {
  return { gridColumn: c1 + ' / ' + c2, gridRow: gridRow + ' / span 1' };
}

/**
 * 规范化 options 参数（向后兼容：第二个参数为数字时视为 demo 的 currentStep）
 */
function normalizeOptions(data, opts) {
  if (opts == null) return { mode: 'demo', currentStep: data.steps.length - 1 };
  if (typeof opts === 'number') return { mode: 'demo', currentStep: opts };
  return Object.assign({ mode: 'demo', currentStep: 0, practiceStep: 0, filledBlanks: new Set(), activeBlankId: null, wrongBlankId: null, filledValues: new Map() }, opts);
}

/**
 * renderVertical(data, options)
 * options: { mode, currentStep, practiceStep, filledBlanks, activeBlankId, wrongBlankId, filledValues }
 */
export function renderVertical(data, options) {
  const opts = normalizeOptions(data, options);
  const mode = opts.mode;
  const step = (mode === 'practice') ? opts.practiceStep : opts.currentStep;
  const filledBlanks = opts.filledBlanks || new Set();
  const activeBlankId = opts.activeBlankId || null;
  const wrongBlankId = opts.wrongBlankId || null;
  const filledValues = opts.filledValues || new Map();

  const wrap = h('div', { className: 'v-wrap' });

  var hasRemainder = false;
  for (var ri2 = 0; ri2 < data.rows.length; ri2++) {
    if (data.rows[ri2].remainder != null) { hasRemainder = true; break; }
  }
  const extraCols = hasRemainder ? 4 : 0;
  const totalCols = data.totalCols + extraCols;

  const colDef = 'repeat(' + totalCols + ', 1.1ch)';
  const board = h('div', {
    className: 'v-board v-' + (data.type || 'mul'),
    style: {
      display: 'grid',
      gridTemplateColumns: colDef,
      gridAutoRows: 'auto',
      alignContent: 'start',
    },
  });

  let gridRow = 1;
  for (let ri = 0; ri < data.rows.length; ri++) {
    const row = data.rows[ri];
    if (!isRowVisible(row, step)) continue;
    // practice 模式：对 div-prod/div-diff 行以及它们后面的横线，
    // 检查该行（或关联的 prod 行）的第一个 blank 是否已到达
    if (mode === 'practice' && !isRowReached(row, ri, data, opts)) continue;
    const cells = renderRowCells(row, data, opts, gridRow, extraCols);
    for (let ci = 0; ci < cells.length; ci++) {
      board.appendChild(cells[ci]);
    }
    gridRow++;
  }

  wrap.appendChild(board);
  return wrap;
}

function renderRowCells(row, data, opts, gridRow, extraCols) {
  extraCols = extraCols || 0;
  const cells = [];
  const mode = opts.mode;
  const step = (mode === 'practice') ? opts.practiceStep : opts.currentStep;
  const filledBlanks = opts.filledBlanks || new Set();
  const activeBlankId = opts.activeBlankId || null;
  const wrongBlankId = opts.wrongBlankId || null;
  const filledValues = opts.filledValues || new Map();

  if (row.type === 'line') {
    const cls = 'v-line' + (row.thick ? ' thick' : '');
    cells.push(h('div', {
      className: cls,
      style: makeSpanStyle(row.colStart + 1, row.colEnd + 1, gridRow),
    }));
    return cells;
  }

  const padCells = row.padCells || [];
  const numCells = row.cells || [];
  const isResult = !!row.isResult;

  // padCells 渲染（运算符、除数、括号等）
  const padHidden = (row.type === 'div-q' || row.type === 'div-prod' || row.type === 'div-diff');

  for (let i = 0; i < padCells.length; i++) {
    const ch = padCells[i];
    const col = i + 1;
    if (ch === '') {
      cells.push(h('span', {
        className: 'v-cell v-pad-empty',
        style: makeColStyle(col, gridRow),
      }, ''));
    } else if (ch === ')') {
      const cls = 'v-cell v-bracket' + (padHidden ? ' v-pad-hidden' : '');
      cells.push(h('span', {
        className: cls,
        style: makeColStyle(col, gridRow),
      }, ')'));
    } else {
      var isDiv = row.type && row.type.indexOf('div-') === 0;
      var cls = 'v-cell ' + (isDiv ? ('v-divisor-digit' + (padHidden ? ' v-pad-hidden' : '')) : 'v-op');
      cells.push(h('span', {
        className: cls,
        style: makeColStyle(col, gridRow),
      }, ch));
    }
  }

  // 商的高亮位（judge 步骤）
  var qHighlightIdx = -1;
  if (row.type === 'div-q') {
    if (mode === 'demo' && step === 0) {
      for (var qi = 0; qi < numCells.length; qi++) {
        const c = numCells[qi];
        if (typeof c === 'object' && c.type === 'blank') { if (c.answer !== ' ') { qHighlightIdx = qi; break; } }
        else if (c !== ' ') { qHighlightIdx = qi; break; }
      }
    }
  }

  // numCells 渲染
  for (let i = 0; i < numCells.length; i++) {
    const ch = numCells[i];
    const col = padCells.length + i + 1;

    // 空格占位
    if (ch === ' ') {
      cells.push(h('span', { className: 'v-cell v-blank', style: makeColStyle(col, gridRow) }));
      continue;
    }

    // 小数点
    if (ch === '.') {
      cells.push(h('span', { className: 'v-cell v-dot', style: makeColStyle(col, gridRow) }, '.'));
      continue;
    }

    // blank 对象（待填空位）
    if (typeof ch === 'object' && ch.type === 'blank') {
      const blankId = ch.blankId;
      const answer = ch.answer;

      if (mode === 'demo') {
        // demo 模式：直接显示答案数字
        let cls = 'v-cell v-digit';
        if (isResult) cls += ' result';
        if (row.type === 'div-q') cls += ' q-digit';
        if (row.type === 'div-d') cls += ' d-digit';
        if (row.step === step || (row.type === 'div-q' && i === qHighlightIdx)) cls += ' active';
        cls += ' reveal';
        cells.push(h('span', { className: cls, style: makeColStyle(col, gridRow) }, answer));
      } else {
        // practice 模式
        const isFilled = filledBlanks.has(blankId);
        const isActive = (activeBlankId === blankId);
        const isWrong = (wrongBlankId === blankId);
        // 查找该 blank 的 stepOrder，判断是否应该显示
        const blankInfo = (data.blanks || []).find(b => b.id === blankId);
        const blankStep = blankInfo ? blankInfo.stepOrder : 0;
        const isFuture = (blankStep > step);

        if (isFuture) {
          // 还未到达的空位：显示为空占位
          cells.push(h('span', { className: 'v-cell v-blank', style: makeColStyle(col, gridRow) }));
        } else if (isFilled) {
          // 已填正确：显示绿色数字
          let cls = 'v-cell v-digit v-input-filled correct reveal';
          if (isResult) cls += ' result';
          if (row.type === 'div-q') cls += ' q-digit';
          cells.push(h('span', { className: cls, style: makeColStyle(col, gridRow) }, filledValues.get(blankId) || answer));
        } else {
          // 待填：渲染 input
          let inputCls = 'v-cell v-input';
          if (isActive) inputCls += ' active';
          if (isWrong) inputCls += ' wrong';
          if (row.type === 'div-q') inputCls += ' q-input';
          const input = h('input', {
            type: 'text',
            className: inputCls,
            style: makeColStyle(col, gridRow),
            maxlength: '1',
            inputmode: 'numeric',
            pattern: '[0-9]',
            autocomplete: 'off',
            dataset: { blankId: blankId },
            'aria-label': '请输入数字',
          });
          cells.push(input);
        }
      }
      continue;
    }

    // 普通数字字符（已知数，始终可见）
    var cls = 'v-cell v-digit';
    if (isResult) cls += ' result';
    if (row.type === 'div-q') cls += ' q-digit';
    if (row.type === 'div-d') cls += ' d-digit';
    // demo 模式下当前步骤高亮
    if (mode === 'demo') {
      const isActive = (typeof row.step === 'number') && (row.step === step) && !!row.highlight;
      if (isActive) cls += ' active';
      if (row.type === 'div-q' && i === qHighlightIdx) cls += ' active';
      cls += ' reveal';
    }
    cells.push(h('span', { className: cls, style: makeColStyle(col, gridRow) }, ch));
  }

  // decimal-mul 结果行小数点（通过 row.dotCol 渲染）
  if (row.dotCol !== undefined && isRowVisible(row, step)) {
    cells.push(h('span', {
      className: 'v-cell v-dot',
      style: makeColStyle(row.dotCol, gridRow),
    }, '.'));
  }

  // 填充满额外列
  for (let i = 0; i < extraCols; i++) {
    const col = data.totalCols + 1 + i;
    cells.push(h('span', { className: 'v-cell v-blank', style: makeColStyle(col, gridRow) }));
  }

  // 余数标签
  if (row.remainder != null) {
    cells.push(h('span', {
      className: 'v-rem-label',
      style: {
        gridColumn: (data.totalCols + 1) + ' / span 3',
        gridRow: gridRow + ' / span 1',
      },
    }, '余' + row.remainder));
  }

  return cells;
}

// ===== Demo 模式控制器（例题演示） =====

export function createStepController(verticalData, container, options) {
  options = options || {};
  let step = -1;
  let currentEl = null;

  function render() {
    if (currentEl) container.removeChild(currentEl);
    currentEl = renderVertical(verticalData, { mode: 'demo', currentStep: step });
    container.appendChild(currentEl);
  }

  function next() {
    if (step < verticalData.steps.length - 1) {
      step++;
      render();
      if (options.onStepChange) options.onStepChange(step, getCurrentExplain());
      return true;
    }
    // 所有步骤完成
    if (options.onComplete) options.onComplete();
    return false;
  }

  function prev() {
    if (step > 0) {
      step--;
      render();
      if (options.onStepChange) options.onStepChange(step, getCurrentExplain());
      return true;
    }
    return false;
  }

  function reset() {
    step = -1;
    render();
  }

  function goTo(s) {
    step = Math.max(-1, Math.min(verticalData.steps.length - 1, s));
    render();
  }

  function isDone() {
    return step >= verticalData.steps.length - 1;
  }

  function getCurrentStep() {
    return step;
  }

  function getCurrentExplain() {
    if (step < 0 || step >= verticalData.steps.length) return '';
    return verticalData.steps[step].explain || '';
  }

  render();
  return { next, prev, reset, goTo, isDone, getCurrentStep, getCurrentExplain, render };
}

// ===== Practice 模式控制器（填空练习） =====

export function createPracticeController(verticalData, container, options) {
  options = options || {};
  const blanks = verticalData.blanks || [];

  // 计算初始 practiceStep：从第一个空位的 stepOrder 开始
  let practiceStep = blanks.length > 0 ? blanks[0].stepOrder : 0;

  let currentBlankIndex = 0;
  const filledBlanks = new Set();
  const filledValues = new Map();
  let wrongBlankId = null;
  let currentEl = null;
  let destroyed = false;

  // 事件处理器引用（用于销毁时移除）
  const inputHandler = onInputEvent;
  const keydownHandler = onKeydownEvent;
  const focusHandler = onFocusEvent;

  function render() {
    if (currentEl) container.removeChild(currentEl);
    const activeBlankId = (currentBlankIndex < blanks.length) ? blanks[currentBlankIndex].id : null;
    const activeBlankOrder = (currentBlankIndex < blanks.length) ? blanks[currentBlankIndex].globalOrder : 99999;
    currentEl = renderVertical(verticalData, {
      mode: 'practice',
      practiceStep: practiceStep,
      filledBlanks: filledBlanks,
      activeBlankId: activeBlankId,
      activeBlankOrder: activeBlankOrder,
      wrongBlankId: wrongBlankId,
      filledValues: filledValues,
    });
    container.appendChild(currentEl);
    // 聚焦当前空位
    focusCurrent();
  }

  function focusCurrent() {
    // 延迟聚焦（等 DOM 更新）
    requestAnimationFrame(() => {
      if (destroyed) return;
      if (currentBlankIndex >= blanks.length) return;
      const blank = blanks[currentBlankIndex];
      const input = container.querySelector(`.v-input[data-blank-id="${blank.id}"]`);
      if (input) {
        input.focus();
        // 选中内容（如果有）
        if (input.select) input.select();
      }
    });
  }

  function advance() {
    wrongBlankId = null;
    currentBlankIndex++;

    // 检查是否进入新步骤
    if (currentBlankIndex < blanks.length) {
      const nextStep = blanks[currentBlankIndex].stepOrder;
      if (nextStep > practiceStep) {
        practiceStep = nextStep;
      }
      render();
    } else {
      // 所有空位填完
      render();
      if (options.onComplete) options.onComplete(true);
    }
  }

  function goBack() {
    if (currentBlankIndex > 0) {
      wrongBlankId = null;
      currentBlankIndex--;
      const prevBlank = blanks[currentBlankIndex];
      // 从已填集合中移除
      filledBlanks.delete(prevBlank.id);
      filledValues.delete(prevBlank.id);
      // 回退 practiceStep
      practiceStep = prevBlank.stepOrder;
      render();
    }
  }

  function onInputEvent(e) {
    const target = e.target;
    if (!target.classList || !target.classList.contains('v-input')) return;

    const blankId = target.dataset.blankId;
    const blank = blanks.find(b => b.id === blankId);
    if (!blank) return;

    // 只接受第一个数字字符
    let val = target.value;
    // 过滤非数字
    val = val.replace(/[^0-9]/g, '');
    if (val.length === 0) {
      target.value = '';
      return;
    }
    const digit = val[val.length - 1]; // 取最后输入的数字
    target.value = digit;

    if (digit === blank.answer) {
      // 正确
      wrongBlankId = null;
      filledBlanks.add(blankId);
      filledValues.set(blankId, digit);
      if (options.onInput) options.onInput(blankId, digit, true);
      // 短暂显示绿色后前进
      render();
      setTimeout(() => {
        if (!destroyed) advance();
      }, 150);
    } else {
      // 错误
      wrongBlankId = blankId;
      if (options.onWrong) options.onWrong(blankId);
      // 添加 wrong 类并抖动
      target.classList.add('wrong');
      // 震动
      if (navigator.vibrate) {
        try { navigator.vibrate(200); } catch(e) {}
      }
      // 清空
      setTimeout(() => {
        if (!destroyed) {
          target.value = '';
          target.classList.remove('wrong');
          wrongBlankId = null;
          render();
        }
      }, 500);
    }
  }

  function onKeydownEvent(e) {
    const target = e.target;
    if (!target.classList || !target.classList.contains('v-input')) return;

    if (e.key === 'Backspace') {
      if (!target.value) {
        // 当前为空，回退到上一个空位
        e.preventDefault();
        goBack();
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      // Enter 触发 input 事件逻辑（如果有值）
      if (target.value) {
        onInputEvent({ target });
      }
    }
  }

  function onFocusEvent(e) {
    const target = e.target;
    if (!target.classList || !target.classList.contains('v-input')) return;
    // 如果聚焦的不是当前空位，将焦点移回当前空位
    const blankId = target.dataset.blankId;
    const currentBlank = blanks[currentBlankIndex];
    if (currentBlank && blankId !== currentBlank.id) {
      focusCurrent();
    }
  }

  // 绑定事件委托
  container.addEventListener('input', inputHandler);
  container.addEventListener('keydown', keydownHandler);
  container.addEventListener('focusin', focusHandler);

  function focus() {
    focusCurrent();
  }

  function getCurrentBlank() {
    return blanks[currentBlankIndex] || null;
  }

  function isDone() {
    return currentBlankIndex >= blanks.length;
  }

  function destroy() {
    destroyed = true;
    container.removeEventListener('input', inputHandler);
    container.removeEventListener('keydown', keydownHandler);
    container.removeEventListener('focusin', focusHandler);
  }

  // 初始渲染
  render();

  return { render, focus, getCurrentBlank, isDone, destroy, reset: () => { currentBlankIndex = 0; filledBlanks.clear(); filledValues.clear(); wrongBlankId = null; practiceStep = blanks.length > 0 ? blanks[0].stepOrder : 0; render(); } };
}

export {
  buildMulSteps,
  buildDivSteps,
  buildDecimalAddSteps,
  buildDecimalSubSteps,
  buildDecimalMulSteps,
  buildTeensMulSteps,
};
