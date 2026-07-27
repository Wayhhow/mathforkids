/**
 * vertical/render.js
 * 竖式渲染器：把 steps.js 产出的数据渲染为 DOM。
 * 支持类型：mul(整数乘法) / div(整数除法) / decimal(小数加减乘) / teens(十几乘十几速算)
 * 依赖 vertical.css 中的样式
 */

import { h, clearChildren } from '../utils/dom.js';

/**
 * 渲染竖式。
 * @param {object} verticalData  steps.js 产出的竖式数据
 * @param {number} currentStep   当前高亮的步骤索引（0-based），-1 表示不高亮
 * @returns {HTMLElement}         竖式 DOM 节点
 */
export function renderVertical(verticalData, currentStep = -1) {
  if (!verticalData) return h('div');

  const wrapper = h('div', { className: 'vertical-container-inner' });

  switch (verticalData.type) {
    case 'mul':
      renderMul(wrapper, verticalData, currentStep);
      break;
    case 'div':
      renderDiv(wrapper, verticalData, currentStep);
      break;
    case 'decimal':
      // 区分小数加减法（含 type:'decimal' 行）和小数乘法（含 type:'number' 行）
      if (verticalData.rows.some(r => r.type === 'decimal')) {
        renderDecimalAddSub(wrapper, verticalData, currentStep);
      } else {
        renderDecimalMul(wrapper, verticalData, currentStep);
      }
      break;
    case 'teens':
      renderTeens(wrapper, verticalData, currentStep);
      break;
  }

  // 步骤说明文字
  if (currentStep >= 0 && verticalData.steps?.[currentStep]) {
    wrapper.appendChild(
      h('div', { className: 'v-step-text' }, [verticalData.steps[currentStep].explain])
    );
  }

  return wrapper;
}

// ===== 整数乘法竖式 =====

function renderMul(container, data, currentStep) {
  const { rows, width } = data;
  const numCols = width - 1; // 去掉运算符列

  const board = h('div', { className: 'v-board v-mul' });

  rows.forEach((row) => {
    // 判断该行是否可见（有 step 属性的行需要按步骤显示）
    const stepNum = row.step;
    const isVisible = stepNum === undefined || stepNum <= currentStep;
    if (!isVisible) return;

    if (row.type === 'line') {
      const lineEl = h('div', { className: 'v-line' });
      lineEl.style.width = `${numCols * 0.85}em`;
      board.appendChild(lineEl);
      return;
    }

    const isActive = stepNum === currentStep;
    const isResult = row.type === 'result';

    const rowEl = h('div', { className: 'v-row' });

    // 运算符
    rowEl.appendChild(h('span', { className: 'v-op' }, [row.op || '']));

    // 数字右对齐
    const text = row.text || '';
    const totalWidth = row.totalWidth || numCols;
    const shift = row.shift || 0;
    const padLen = totalWidth - text.length - shift;

    for (let i = 0; i < padLen; i++) {
      rowEl.appendChild(h('span', { className: 'v-cell blank' }));
    }
    for (const ch of text) {
      rowEl.appendChild(h('span', {
        className: `v-cell ${isActive ? 'active' : ''} ${isResult ? 'result' : ''} reveal`,
      }, [ch]));
    }
    for (let i = 0; i < shift; i++) {
      rowEl.appendChild(h('span', { className: 'v-cell blank' }));
    }

    board.appendChild(rowEl);
  });

  container.appendChild(board);
}

// ===== 整数除法竖式 =====

function renderDiv(container, data, currentStep) {
  const { rows, steps, divisor, dividend } = data;
  const dStr = String(dividend);
  const dLen = dStr.length;
  const divStr = String(divisor);

  // 计算每个 workIndex 在哪一步被揭示
  const tryStepMap = {}; // workIndex → step index
  const subStepMap = {};
  steps.forEach((step, idx) => {
    if (step.action === 'try' && step.workIndex !== undefined) {
      tryStepMap[step.workIndex] = idx;
    }
    if (step.action === 'sub' && step.workIndex !== undefined) {
      subStepMap[step.workIndex] = idx;
    }
  });

  const board = h('div', { className: 'v-board v-div' });

  // 计算左侧除数+括号的宽度
  const leftWidth = `${divStr.length + 1.5}em`;

  rows.forEach((row) => {
    switch (row.type) {
      case 'quotient': {
        const rowEl = h('div', { className: 'v-row div-q-row' });
        // 左侧占位
        rowEl.appendChild(h('span', { className: 'div-left-pad', style: { width: leftWidth } }));
        // 商的数字
        row.cells.forEach((d, i) => {
          const isJudgeStep = currentStep >= 0 && steps[currentStep]?.action === 'judge';
          rowEl.appendChild(h('span', {
            className: `v-cell ${d === null ? 'blank' : ''} ${isJudgeStep ? 'active' : ''}`,
          }, [d === null ? '' : String(d)]));
        });
        board.appendChild(rowEl);
        break;
      }

      case 'dividend': {
        const rowEl = h('div', { className: 'v-row div-d-row' });
        // 除数 + 括号
        rowEl.appendChild(h('span', { className: 'div-divisor' }, [divStr]));
        rowEl.appendChild(h('span', { className: 'div-bracket' }, [')']));
        // 被除数数字
        row.digits.forEach((d) => {
          rowEl.appendChild(h('span', { className: 'v-cell' }, [String(d)]));
        });
        board.appendChild(rowEl);

        // 被除数下方的横线：只覆盖数字列，不包含左侧除数区域
        const dividendLine = h('div', { className: 'v-line div-main-line' });
        dividendLine.style.marginLeft = leftWidth;
        rowEl.after(dividendLine);
        break;
      }

      case 'product': {
        const wi = row.workIndex;
        const revealStep = tryStepMap[wi];
        if (revealStep === undefined || currentStep < revealStep) return; // 未到该步骤

        const isActive = currentStep === revealStep;
        const rowEl = h('div', { className: 'v-row div-product-row' });
        rowEl.appendChild(h('span', { className: 'div-left-pad', style: { width: leftWidth } }));
        row.cells.forEach((d) => {
          rowEl.appendChild(h('span', {
            className: `v-cell ${d === null ? 'blank' : 'product'} ${isActive ? 'active' : 'reveal'}`,
          }, [d === null ? '' : String(d)]));
        });
        board.appendChild(rowEl);
        break;
      }

      case 'difference': {
        const wi = row.workIndex;
        const revealStep = subStepMap[wi];
        if (revealStep === undefined || currentStep < revealStep) return;

        const isActive = currentStep === revealStep;
        const rowEl = h('div', { className: 'v-row div-diff-row' });
        rowEl.appendChild(h('span', { className: 'div-left-pad', style: { width: leftWidth } }));
        row.cells.forEach((d) => {
          rowEl.appendChild(h('span', {
            className: `v-cell ${d === null ? 'blank' : 'diff'} ${isActive ? 'active' : 'reveal'}`,
          }, [d === null ? '' : String(d)]));
        });
        board.appendChild(rowEl);

        // 在 product 之后、difference 之前应该有横线
        // 但由于我们按行迭代，横线需要在 product 行之后添加
        // 这里在 difference 前插入横线
        break;
      }

      case 'remainder': {
        // 余数行：仅在 check 步骤显示
        const checkStep = steps.findIndex(s => s.action === 'check');
        if (checkStep === -1 || currentStep < checkStep) return;
        const rowEl = h('div', { className: 'v-row div-remainder-row' });
        rowEl.appendChild(h('span', { className: 'div-left-pad', style: { width: leftWidth } }));
        rowEl.appendChild(h('span', { className: 'div-remainder-text' }, [
          `余 ${row.value}`,
        ]));
        board.appendChild(rowEl);
        break;
      }
    }
  });

  // 插入横线：在每对 product/difference 之间
  // 重新构建带横线的版本
  container.appendChild(board);

  // 后处理：在 product 行后插入横线
  // 由于 DOM 已构建，用 CSS ::after 或直接操作 DOM
  const productRows = board.querySelectorAll('.div-product-row');
  productRows.forEach((pr) => {
    const line = h('div', { className: 'v-line div-work-line' });
    line.style.marginLeft = leftWidth;
    pr.after(line);
  });
}

// ===== 小数加减法竖式 =====

function renderDecimalAddSub(container, data, currentStep) {
  const { rows, width } = data;

  const board = h('div', { className: 'v-board v-decimal v-decimal-addsub' });

  rows.forEach((row) => {
    if (row.type === 'line') {
      const lineEl = h('div', { className: 'v-line' });
      lineEl.style.width = `${width * 0.85 + 1.2}em`;
      board.appendChild(lineEl);
      return;
    }

    if (row.type !== 'decimal') return;

    const stepNum = row.step;
    const isVisible = stepNum === undefined || stepNum <= currentStep;
    if (!isVisible) return;

    const isActive = stepNum === currentStep;
    const isResult = row.isResult;

    const rowEl = h('div', { className: 'v-row' });

    // 运算符
    rowEl.appendChild(h('span', { className: 'v-op' }, [row.op || '']));

    // 整数部分
    for (const ch of row.intDigits) {
      if (ch === ' ') {
        rowEl.appendChild(h('span', { className: 'v-cell blank' }));
      } else {
        rowEl.appendChild(h('span', {
          className: `v-cell ${isActive ? 'active' : ''} ${isResult ? 'result' : ''} reveal`,
        }, [ch]));
      }
    }

    // 小数点
    rowEl.appendChild(h('span', { className: 'v-decimal-point' }, ['.']));

    // 小数部分
    for (const ch of row.decDigits) {
      if (ch === ' ' || ch === '0' && isResult) {
        rowEl.appendChild(h('span', {
          className: `v-cell ${isActive ? 'active' : ''} ${isResult ? 'result' : ''} reveal`,
        }, [ch]));
      } else {
        rowEl.appendChild(h('span', {
          className: `v-cell ${isActive ? 'active' : ''} ${isResult ? 'result' : ''} reveal`,
        }, [ch]));
      }
    }

    board.appendChild(rowEl);
  });

  container.appendChild(board);
}

// ===== 小数乘法竖式 =====

function renderDecimalMul(container, data, currentStep) {
  const { rows, width, finalResult } = data;

  const board = h('div', { className: 'v-board v-decimal v-decimal-mul' });

  rows.forEach((row) => {
    if (row.type === 'line') {
      const lineEl = h('div', { className: 'v-line' });
      lineEl.style.width = `${width * 0.85 + 1.2}em`;
      board.appendChild(lineEl);
      return;
    }

    const stepNum = row.step;
    const isVisible = stepNum === undefined || stepNum <= currentStep;
    if (!isVisible) return;

    const isActive = stepNum === currentStep;
    const isResult = row.isResult;

    const rowEl = h('div', { className: 'v-row' });

    // 运算符
    rowEl.appendChild(h('span', { className: 'v-op' }, [row.op || '']));

    // 数字右对齐
    const text = row.text || '';
    const totalWidth = row.totalWidth || (width - 1);
    const padLen = totalWidth - text.length;

    for (let i = 0; i < padLen; i++) {
      rowEl.appendChild(h('span', { className: 'v-cell blank' }));
    }

    // 如果是结果行且有小数位，需要标记小数点位置
    const decimalPlaces = row.decimalPlaces;
    if (isResult && decimalPlaces > 0) {
      // 在倒数 decimalPlaces 位前插入小数点
      const splitPos = text.length - decimalPlaces;
      for (let i = 0; i < text.length; i++) {
        if (i === splitPos) {
          rowEl.appendChild(h('span', { className: 'v-decimal-point' }, ['.']));
        }
        rowEl.appendChild(h('span', {
          className: `v-cell result ${isActive ? 'active' : ''} reveal`,
        }, [text[i]]));
      }
    } else {
      // 显示原始因数，标记小数位
      const displayDecimals = row.displayDecimals;
      if (displayDecimals > 0) {
        const splitPos = text.length - displayDecimals;
        for (let i = 0; i < text.length; i++) {
          if (i === splitPos) {
            rowEl.appendChild(h('span', { className: 'v-decimal-point' }, ['.']));
          }
          rowEl.appendChild(h('span', {
            className: `v-cell ${isActive ? 'active' : ''} reveal`,
          }, [text[i]]));
        }
      } else {
        for (const ch of text) {
          rowEl.appendChild(h('span', {
            className: `v-cell ${isActive ? 'active' : ''} reveal`,
          }, [ch]));
        }
      }
    }

    board.appendChild(rowEl);
  });

  // 如果有最终结果（含小数点），显示等式
  if (finalResult && currentStep >= 0) {
    // 结果已在行中显示
  }

  container.appendChild(board);
}

// ===== 十几乘十几速算法 =====

function renderTeens(container, data, currentStep) {
  const { a, b, product, aOnes, bOnes, onesProduct, carry1, sum, tensDigit, carry2, hundredsDigit, onesDigit, steps } = data;

  const board = h('div', { className: 'v-board v-teens' });

  // 题目
  board.appendChild(h('div', { className: 'teens-problem' }, [
    h('span', { className: 'teens-num' }, [String(a)]),
    h('span', { className: 'teens-op' }, [' × ']),
    h('span', { className: 'teens-num' }, [String(b)]),
    h('span', { className: 'teens-op' }, [' = ?']),
  ]));

  // 结果展示：百位 十位 个位
  const resultRow = h('div', { className: 'teens-result-row' });

  // 百位
  const showHundreds = currentStep >= 2;
  resultRow.appendChild(h('div', { className: 'teens-result-col' }, [
    h('div', { className: 'teens-label' }, ['百位']),
    h('div', {
      className: `teens-digit ${currentStep === 2 ? 'active' : ''} ${showHundreds ? '' : 'hidden'}`,
    }, [showHundreds ? String(hundredsDigit) : '?']),
    h('div', { className: 'teens-explain' }, [
      currentStep === 2
        ? `1${carry2 > 0 ? ` + ${carry2} = ${hundredsDigit}` : ''}`
        : '固定为 1',
    ]),
  ]));

  // 十位
  const showTens = currentStep >= 1;
  resultRow.appendChild(h('div', { className: 'teens-result-col' }, [
    h('div', { className: 'teens-label' }, ['十位']),
    h('div', {
      className: `teens-digit ${currentStep === 1 ? 'active' : ''} ${showTens ? '' : 'hidden'}`,
    }, [showTens ? String(tensDigit) : '?']),
    h('div', { className: 'teens-explain' }, [
      currentStep === 1
        ? `${aOnes} + ${bOnes}${carry1 > 0 ? ` + ${carry1}` : ''} = ${sum}`
        : '个位相加',
    ]),
  ]));

  // 个位
  const showOnes = currentStep >= 0;
  resultRow.appendChild(h('div', { className: 'teens-result-col' }, [
    h('div', { className: 'teens-label' }, ['个位']),
    h('div', {
      className: `teens-digit ${currentStep === 0 ? 'active' : ''} ${showOnes ? '' : 'hidden'}`,
    }, [showOnes ? String(onesDigit) : '?']),
    h('div', { className: 'teens-explain' }, [
      currentStep === 0
        ? `${aOnes} × ${bOnes} = ${onesProduct}`
        : '个位相乘',
    ]),
  ]));

  board.appendChild(resultRow);

  // 最终结果
  if (currentStep >= 2) {
    board.appendChild(h('div', { className: 'teens-final' }, [
      h('span', {}, [`${a} × ${b} = `]),
      h('span', { className: 'teens-final-num' }, [String(product)]),
    ]));
  }

  container.appendChild(board);
}

/**
 * 创建竖式分步引导控制器。
 * @param {object} verticalData  竖式数据
 * @param {HTMLElement} container 渲染容器
 * @returns {{ next: () => boolean, prev: () => void, goTo: (n:number) => void, isDone: () => boolean, currentStep: () => number }}
 */
export function createStepController(verticalData, container) {
  let step = -1;
  const total = verticalData.steps?.length ?? 0;

  function rerender() {
    clearChildren(container);
    container.appendChild(renderVertical(verticalData, step));
  }

  return {
    next() {
      if (step < total - 1) {
        step++;
        rerender();
        return step < total - 1; // 还有下一步
      }
      return false; // 已完成
    },
    prev() {
      if (step > 0) {
        step--;
        rerender();
      }
    },
    goTo(n) {
      step = Math.max(-1, Math.min(total - 1, n));
      rerender();
    },
    isDone() {
      return step >= total - 1;
    },
    currentStep() {
      return step;
    },
  };
}
