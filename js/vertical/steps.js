/**
 * vertical/steps.js
 * 竖式步骤引擎 —— 纯函数：输入数字，输出步骤序列。
 * 无 DOM 依赖，100% 可测试。
 *
 * 统一数据模型：
 *   每行 row = { type, cells: [...], leftPad: N, op: '×'|'−'|'' , highlight? , step?, isResult? }
 *     cells[i] = 数字字符 / ' ' (空格占位) / '.' (小数点) / {type:'blank', answer, blankId} (待填空位)
 *   横线 row = { type: 'line', colStart, colEnd, step?, thick? }
 *
 * 乘法：buildMulSteps(a, b)
 * 除法：buildDivSteps(dividend, divisor, quotient)
 * 小数加减法：buildDecimalAddSteps / buildDecimalSubSteps
 * 小数乘法：buildDecimalMulSteps
 * 十几乘十几：buildTeensMulSteps
 */

// Helper: make a cells array of length n filled with ' ', then put text right-aligned with optional shift
function makeNumCells(text, totalWidth, shift = 0) {
  const cells = new Array(totalWidth).fill(' ');
  const padLen = totalWidth - text.length - shift;
  for (let i = 0; i < text.length; i++) {
    cells[padLen + i] = text[i];
  }
  return cells;
}

/**
 * markBlanks(data) —— 在 buildXxxSteps 末尾调用，将需要用户填写的数字
 * 替换为 {type:'blank'} 对象，并按填写顺序填充 data.blanks 数组。
 *
 * 填写顺序规则：
 *   乘法/十几乘/小数乘：部分积→结果，每一行内从右到左（个位先填）
 *   除法：商位左→右，然后乘积/差值行内右→左
 *   小数加减：结果行从右到左
 */
function markBlanks(data) {
  data.blanks = [];
  const rows = data.rows;
  let globalOrder = 0;

  /**
   * 将一行中所有数字字符标为空位，rightToLeft=true 时从右到左排序。
   * 返回本次标记的空位数量。
   */
  function markRowDigits(row, ri, stepOrder, startOrderInStep, rightToLeft) {
    const cells = row.cells;
    const positions = [];
    for (let ci = 0; ci < cells.length; ci++) {
      const ch = cells[ci];
      if (typeof ch === 'string' && ch !== ' ' && ch !== '.') {
        positions.push(ci);
      }
    }
    if (rightToLeft) positions.reverse();
    let orderInStep = startOrderInStep;
    for (const ci of positions) {
      const answer = cells[ci];
      const id = `r${ri}c${ci}`;
      cells[ci] = { type: 'blank', answer: answer, blankId: id };
      data.blanks.push({
        id: id,
        answer: answer,
        rowIndex: ri,
        cellIndex: ci,
        stepOrder: stepOrder,
        orderInStep: orderInStep,
        globalOrder: globalOrder++,
      });
      orderInStep++;
    }
    return positions.length;
  }

  if (data.type === 'mul' || data.type === 'teens-mul' || data.type === 'decimal-mul') {
    for (let ri = 0; ri < rows.length; ri++) {
      const row = rows[ri];
      if (row.type !== 'num') continue;
      if (row.step === 0 && row.highlight) {
        // 第一部分积：右→左
        markRowDigits(row, ri, 0, 0, true);
      } else if (row.step === 1 && row.highlight) {
        // 第二部分积：右→左
        markRowDigits(row, ri, 1, 0, true);
      } else if (row.isResult) {
        // 结果行：右→左
        markRowDigits(row, ri, 2, 0, true);
      }
    }
  } else if (data.type === 'div') {
    // 找到 div-q 行
    let qRow = null, qRowIdx = -1;
    for (let ri = 0; ri < rows.length; ri++) {
      if (rows[ri].type === 'div-q') { qRow = rows[ri]; qRowIdx = ri; break; }
    }
    if (qRow) {
      // 找出所有商数字位置（左→右）
      const qPositions = [];
      for (let ci = 0; ci < qRow.cells.length; ci++) {
        const ch = qRow.cells[ci];
        if (typeof ch === 'string' && ch !== ' ') {
          qPositions.push(ci);
        }
      }

      // 按 qi 交替：先标商位，再标对应 prod/diff 行
      let qi = 0;
      for (let ri = 0; ri < rows.length; ri++) {
        const row = rows[ri];
        if (row.type === 'div-prod') {
          // 在处理 prod 行之前，先标记对应的商位
          if (qi < qPositions.length && qi < data.works.length) {
            const ci = qPositions[qi];
            const answer = qRow.cells[ci];
            const id = `r${qRowIdx}c${ci}`;
            const stepOrder = 1 + 2 * qi;
            qRow.cells[ci] = { type: 'blank', answer: answer, blankId: id };
            data.blanks.push({
              id: id, answer: answer, rowIndex: qRowIdx, cellIndex: ci,
              stepOrder: stepOrder, orderInStep: 0, globalOrder: globalOrder++,
            });
          }
          // 标记 prod 行数字（右→左）
          const stepOrder = 1 + 2 * qi;
          markRowDigits(row, ri, stepOrder, 1, true);
        } else if (row.type === 'div-diff') {
          // 标记 diff 行数字（右→左）
          const stepOrder = 2 + 2 * qi;
          markRowDigits(row, ri, stepOrder, 0, true);
          qi++;
        }
      }
    }
  } else if (data.type === 'decimal') {
    // 小数加减法：只填结果行，右→左
    for (let ri = 0; ri < rows.length; ri++) {
      const row = rows[ri];
      if (row.type === 'num' && row.isResult) {
        markRowDigits(row, ri, 1, 0, true);
      }
    }
  }
}

// ===== 整数乘法竖式 =====

export function buildMulSteps(a, b) {
  const aStr = String(a);
  const bStr = String(b);
  const bOnes = Number(bStr[bStr.length - 1]);
  const bTens = Number(bStr[bStr.length - 2] != null ? bStr[bStr.length - 2] : 0);

  const p1 = a * bOnes;
  const p2 = a * bTens;
  const product = a * b;

  // 数字区域宽度（不含运算符列）
  const numCols = Math.max(aStr.length, bStr.length, String(product).length,
                           String(p1).length, String(p2).length + 1);
  // grid 总列数 = 1(运算符) + numCols(数字)
  const totalCols = 1 + numCols;

  const rows = [
    // 被乘数：col 0 空运算符，col 1.. 右对齐数字
    { type: 'num', cells: makeNumCells(aStr, numCols), leftPad: 1, padCells: [''] },
    // 乘数：col 0 是 ×，col 1.. 右对齐数字
    { type: 'num', cells: makeNumCells(bStr, numCols), leftPad: 1, padCells: ['×'] },
    // 第一条横线：从 col 1 到末尾（数字区域）
    { type: 'line', colStart: 1, colEnd: totalCols },
    // 第一部分积
    { type: 'num', cells: makeNumCells(String(p1), numCols), leftPad: 1, padCells: [''], step: 0, highlight: true },
    // 第二部分积（shift:1 即右移一位 = 十位对齐）
    { type: 'num', cells: makeNumCells(String(p2), numCols, 1), leftPad: 1, padCells: [''], step: 1, highlight: true },
    // 第二条横线
    { type: 'line', colStart: 1, colEnd: totalCols, step: 2, thick: true },
    // 结果
    { type: 'num', cells: makeNumCells(String(product), numCols), leftPad: 1, padCells: [''], step: 2, isResult: true, highlight: true },
  ];

  const steps = [
    { n: 1, explain: `先用乘数个位的 ${bOnes} 去乘 ${a}，${a}×${bOnes}=${p1}，得数的个位和乘数的个位对齐，写在第一行。`, highlightRow: 3 },
    { n: 2, explain: `再用乘数十位的 ${bTens} 去乘 ${a}，${a}×${bTens}=${p2}，得数的末位和乘数的十位对齐（向左移一位），写在第二行。`, highlightRow: 4 },
    { n: 3, explain: `最后把两个部分积加起来：${p1} + ${p2 * 10} = ${product}，这就是最终答案！`, highlightRow: 6 },
  ];

  const result = { type: 'mul', rows, steps, totalCols, numCols };
  markBlanks(result);
  return result;
}

// ===== 整数除法竖式 =====

export function buildDivSteps(dividend, divisor, quotient) {
  const remainder = dividend - divisor * quotient;
  const dStr = String(dividend);
  const qStr = String(quotient);
  const divStr = String(divisor);
  const steps = [];

  // 找到被除数前几位 >= 除数（确定第一个商的位置）
  let firstChunkLen = 0;
  let chunk = 0;
  for (let i = 0; i < dStr.length; i++) {
    chunk = chunk * 10 + Number(dStr[i]);
    firstChunkLen = i + 1;
    if (chunk >= divisor) break;
  }

  const startCol = firstChunkLen - 1;

  steps.push({
    n: 1, action: 'judge',
    explain: `先看被除数的前${firstChunkLen}位 ${chunk}，${chunk >= divisor ? '大于等于' : '小于'}除数 ${divisor}，所以商是 ${qStr.length} 位数。`,
  });

  let cur = chunk;
  let pos = firstChunkLen - 1;
  const works = [];

  for (let qi = 0; qi < qStr.length; qi++) {
    const q = Number(qStr[qi]);
    const prod = divisor * q;
    const diff = cur - prod;

    steps.push({
      n: steps.length + 1, action: 'try',
      explain: `看 ${cur}，想 ${divisor} 乘几最接近 ${cur} 又不超过它？${divisor}×${q}=${prod}，在商的位置写 ${q}，把 ${prod} 写在 ${cur} 下面。`,
      workIndex: qi,
    });
    steps.push({
      n: steps.length + 1, action: 'sub',
      explain: `${cur} 减 ${prod} 等于 ${diff}。${qi < qStr.length - 1 ? `把被除数下一位落下来，继续除。` : (remainder > 0 ? `${diff} 比除数 ${divisor} 小，作为余数。` : `余数是 0，正好除尽。`)}`,
      workIndex: qi,
    });

    works.push({ quotient: q, current: cur, product: prod, diff, pos });

    if (qi < qStr.length - 1) {
      cur = diff * 10 + Number(dStr[pos + 1]);
      pos++;
    }
  }

  steps.push({
    n: steps.length + 1, action: 'check',
    explain: remainder > 0
      ? `余数 ${remainder} 比除数 ${divisor} 小，不能再除了。所以 ${dividend}÷${divisor}=${quotient}……${remainder}。`
      : `${dividend}÷${divisor}=${quotient}，正好除尽，没有余数。`,
  });

  // grid 列布局：
  //   0..divLenD-1 : 除数列
  //   divLenD      : 括号 )
  //   divLenD+1 .. divLenD+1+dLen-1 : 被除数/数字列
  const dLen = dStr.length;
  const divLenD = divStr.length;
  const bracketCol = divLenD;
  const numStart = divLenD + 1;
  const totalCols = numStart + dLen;

  // Helper: 把一个数（字符串形式）放在从 endPos 向左对齐的位置
  function placeNumber(numStr, endPos) {
    const cells = new Array(dLen).fill(' ');
    const len = numStr.length;
    for (let i = 0; i < len; i++) {
      const col = endPos - (len - 1) + i;
      if (col >= 0 && col < dLen) cells[col] = numStr[i];
    }
    return cells;
  }

  // Helper: 找到 cells 中第一个和最后一个非空格位置
  function nonBlankRange(cells) {
    let first = -1, last = -1;
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== ' ') { if (first < 0) first = i; last = i; }
    }
    return { first, last };
  }

  const rows = [];

  // 商的左侧占位（除数+括号，visibility:hidden），然后商的数字
  const qPad = divStr.split('').concat([')']);
  const qCells = new Array(dLen).fill(' ');
  for (let i = 0; i < qStr.length; i++) {
    const col = startCol + i;
    if (col < dLen) qCells[col] = qStr[i];
  }
  rows.push({ type: 'div-q', padCells: qPad, cells: qCells, step: 'try' });

  // 主横线（厂的横）：从 ) 列开始
  rows.push({ type: 'line', colStart: bracketCol, colEnd: totalCols, thick: true });

  // 被除数行：除数 + ) + 被除数
  const dPad = divStr.split('').concat([')']);
  rows.push({ type: 'div-d', padCells: dPad, cells: dStr.split(''), step: 'judge' });

  // 中间运算
  works.forEach((w, qi) => {
    const tryStep = 1 + 2 * qi;
    const subStep = 2 + 2 * qi;

    const prodStr = String(w.product);
    const prodCells = placeNumber(prodStr, w.pos);
    rows.push({ type: 'div-prod', padCells: new Array(divLenD + 1).fill(''), cells: prodCells, workIndex: w, step: tryStep, highlight: true });

    // 减法横线：只覆盖乘积的宽度
    const { first, last } = nonBlankRange(prodCells);
    if (first >= 0) {
      rows.push({ type: 'line', colStart: numStart + first, colEnd: numStart + last + 1, step: subStep });
    }

    // 差/落位
    let displayNum, displayPos;
    const wIdx = qi;
    if (wIdx < works.length - 1) {
      displayNum = works[wIdx + 1].current;
      displayPos = works[wIdx + 1].pos;
    } else {
      displayNum = w.diff;
      displayPos = w.pos;
    }
    const diffCells = placeNumber(String(displayNum), displayPos);
    if (displayNum !== 0 || wIdx === works.length - 1) {
      const isLast = (wIdx === works.length - 1);
      const showRemLabel = isLast && remainder > 0;
      rows.push({
        type: 'div-diff',
        padCells: new Array(divLenD + 1).fill(''),
        cells: diffCells,
        workIndex: w,
        step: subStep,
        highlight: true,
        remainder: showRemLabel ? remainder : null,
      });
    }
  });

  const result = { type: 'div', rows, steps, totalCols, numStart, dLen, divLenD, divisor, dividend: dStr, quotient: qStr, works, remainder, startCol };
  markBlanks(result);
  return result;
}

// ===== 小数加减法竖式 =====

function buildDecimalRows(aIntPadded, bIntPadded, resInt, aDecPadded, bDecPadded, resDec, op, isResultVal) {
  const maxInt = aIntPadded.length;
  const maxDec = aDecPadded.length;
  // 列布局：0=运算符, 1..maxInt=整数位, maxInt+1=小数点, maxInt+2..maxInt+1+maxDec=小数位
  const totalCols = 1 + maxInt + 1 + maxDec;
  const dotCol = 1 + maxInt;

  function makeCells(intPart, decPart, opChar, isRes) {
    const padCells = opChar ? [opChar] : [''];
    const cells = [];
    for (let i = 0; i < maxInt; i++) cells.push(intPart[i] === ' ' ? ' ' : intPart[i]);
    cells.push('.');
    for (let i = 0; i < maxDec; i++) cells.push(decPart[i] || '0');
    return { padCells, cells, isResult: isRes };
  }

  const rows = [
    { type: 'num', ...makeCells(aIntPadded, aDecPadded, op === '+' ? '+' : '−', false), step: 0, highlight: true },
    { type: 'num', ...makeCells(bIntPadded, bDecPadded, '', false), step: 0 },
    { type: 'line', colStart: 1, colEnd: totalCols },
    { type: 'num', ...makeCells(resInt, resDec, '', true), step: 1, isResult: true, highlight: true },
  ];
  return { rows, totalCols, dotCol, maxInt, maxDec };
}

export function buildDecimalAddSteps(a, b) {
  const aParts = String(a).split('.');
  const bParts = String(b).split('.');
  const aInt = aParts[0] || '0', aDec = aParts[1] || '';
  const bInt = bParts[0] || '0', bDec = bParts[1] || '';
  const maxDec = Math.max(aDec.length, bDec.length);
  const aDecPadded = aDec.padEnd(maxDec, '0'), bDecPadded = bDec.padEnd(maxDec, '0');
  const maxInt = Math.max(aInt.length, bInt.length);
  const aIntPadded = aInt.padStart(maxInt, ' '), bIntPadded = bInt.padStart(maxInt, ' ');
  const result = (Number(a) + Number(b)).toFixed(maxDec);
  const [ri, rd] = [result.split('.')[0].padStart(maxInt, ' '), (result.split('.')[1] || '').padEnd(maxDec, '0')];

  const { rows, totalCols, dotCol } = buildDecimalRows(aIntPadded, bIntPadded, ri, aDecPadded, bDecPadded, rd, '+', true);
  const steps = [
    { n: 1, explain: `小数加法，先把小数点对齐（也就是相同数位对齐），然后从最低位开始加起。`, highlightRow: 0 },
    { n: 2, explain: `逐位相加，满十进一，最后在结果里对齐上面的小数点点上小数点：${result}。`, highlightRow: 3 },
  ];
  const res = { type: 'decimal', rows, steps, totalCols, dotCol };
  markBlanks(res);
  return res;
}

export function buildDecimalSubSteps(a, b) {
  const aParts = String(a).split('.');
  const bParts = String(b).split('.');
  const aInt = aParts[0] || '0', aDec = aParts[1] || '';
  const bInt = bParts[0] || '0', bDec = bParts[1] || '';
  const maxDec = Math.max(aDec.length, bDec.length);
  const aDecPadded = aDec.padEnd(maxDec, '0'), bDecPadded = bDec.padEnd(maxDec, '0');
  const maxInt = Math.max(aInt.length, bInt.length);
  const aIntPadded = aInt.padStart(maxInt, ' '), bIntPadded = bInt.padStart(maxInt, ' ');
  const result = (Number(a) - Number(b)).toFixed(maxDec);
  const [ri, rd] = [result.split('.')[0].padStart(maxInt, ' '), (result.split('.')[1] || '').padEnd(maxDec, '0')];

  const { rows, totalCols, dotCol } = buildDecimalRows(aIntPadded, bIntPadded, ri, aDecPadded, bDecPadded, rd, '−', true);
  const steps = [
    { n: 1, explain: `小数减法，先把小数点对齐（相同数位对齐），从最低位开始减，不够减就向前一位借1当10。`, highlightRow: 0 },
    { n: 2, explain: `逐位相减，结果的小数点要和上面的小数点对齐：${result}。`, highlightRow: 3 },
  ];
  const res = { type: 'decimal', rows, steps, totalCols, dotCol };
  markBlanks(res);
  return res;
}

// ===== 小数乘法竖式 =====

export function buildDecimalMulSteps(a, b) {
  const aDec = (String(a).split('.')[1] || '').length;
  const bDec = (String(b).split('.')[1] || '').length;
  const totalDec = aDec + bDec;
  const aInt = Number(String(a).replace('.', ''));
  const bInt = Number(String(b).replace('.', ''));
  const productInt = aInt * bInt;
  const productStr = String(productInt);
  let result;
  if (totalDec === 0) result = productStr;
  else if (productStr.length > totalDec) result = productStr.slice(0, -totalDec) + '.' + productStr.slice(-totalDec);
  else result = '0.' + productStr.padStart(totalDec, '0');

  const mulData = buildMulSteps(aInt, bInt);
  const intResultStr = String(productInt);
  const numCols = mulData.numCols;
  const totalCols = 1 + numCols;

  // 结果行带小数点
  const resCells = new Array(numCols).fill(' ');
  const displayStr = result.replace('.', '');
  const dotPosFromRight = totalDec;
  const padLen = numCols - displayStr.length;
  for (let i = 0; i < displayStr.length; i++) resCells[padLen + i] = displayStr[i];
  // 记录小数点位置（grid column 是 1-based，padCells 占 1 列，所以加 1+1=2? 实际列号 = padCols(1) + cellIndex + 1）
  let dotCol;
  if (totalDec > 0 && padLen + displayStr.length - totalDec >= 0) {
    // dotCol 是在 grid 中的列号（1-based），padCells 占第1列，cells 从第2列开始
    dotCol = 1 + (padLen + displayStr.length - totalDec) + 1;
  }

  const rows = mulData.rows.slice(0, 6); // 取到第二条横线
  const resultRow = { type: 'num', cells: resCells, leftPad: 1, padCells: [''], step: 2, isResult: true, highlight: true };
  if (dotCol !== undefined) resultRow.dotCol = dotCol;
  rows.push(resultRow);

  const steps = [
    { n: 1, explain: `先把小数看成整数来算：${aInt} × ${bInt}，按照整数乘法算出积。`, highlightRow: 3 },
    { n: 2, explain: `数一两个因数一共有 ${totalDec} 位小数，就从积的右边数出 ${totalDec} 位，点上小数点。`, highlightRow: 4 },
    { n: 3, explain: `点好小数点后，结果就是 ${result}。`, highlightRow: 6 },
  ];

  const res = { type: 'decimal-mul', rows, steps, totalCols, numCols };
  // markBlanks 需要处理 resultRow（在最后一行），buildMulSteps 内部已对 mulData 调用了 markBlanks，
  // 但我们替换了结果行，需要重新标记。改为：不依赖 buildMulSteps 内部的 markBlanks，
  // 而是在构造完 rows 后统一调用。
  // 清空 blanks 并重新标记
  res.blanks = [];
  // 因为 buildMulSteps 已经 markBlanks 了 p1 和 p2 行（rows 0-4），我们只需要标记结果行。
  // 但由于 rows 引用的是 mulData.rows 的切片，p1/p2 行已被标记，我们只需要标记新的结果行。
  // 重新对整个结果做 markBlanks 更安全：先把所有 blank 对象还原为字符，再统一标记。
  for (let ri = 0; ri < res.rows.length; ri++) {
    const row = res.rows[ri];
    if (!row.cells) continue;
    for (let ci = 0; ci < row.cells.length; ci++) {
      const ch = row.cells[ci];
      if (typeof ch === 'object' && ch.type === 'blank') {
        row.cells[ci] = ch.answer; // 还原为字符
      }
    }
  }
  markBlanks(res);
  return res;
}

// ===== 十几乘十几：1a × 1b =====

export function buildTeensMulSteps(a, b) {
  // a, b 是 11..19 的数
  const ones = (a % 10) + (b % 10);        // 尾相加
  const step2 = ones * 10;                 // ×10
  const tails = (a % 10) * (b % 10);       // 尾相乘
  const result = a * b;

  // 用标准竖式渲染（基于 buildMulSteps），附加口诀说明
  const mulData = buildMulSteps(a, b);
  const steps = [
    { n: 1, explain: `十几乘十几可以用口诀"头乘头，尾加尾，尾乘尾"来快速计算。先看竖式：`, highlightRow: 0 },
    { n: 2, explain: `头乘头：1 × 1 = 1，这是百位。`, highlightRow: 0 },
    { n: 3, explain: `尾加尾：${a % 10} + ${b % 10} = ${ones}，${ones} × 10 = ${step2}，这是十位部分（写在第二行部分积）。`, highlightRow: 3 },
    { n: 4, explain: `尾乘尾：${a % 10} × ${b % 10} = ${tails}，这是个位。`, highlightRow: 4 },
    { n: 5, explain: `加起来：100 + ${step2} + ${tails} = ${result}。口诀是不是很快？`, highlightRow: 6 },
  ];
  return { ...mulData, steps, type: 'teens-mul' };
}
