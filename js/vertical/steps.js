/**
 * vertical/steps.js
 * 竖式步骤引擎 —— 纯函数：输入数字，输出步骤序列。
 * 无 DOM 依赖，100% 可测试。
 *
 * 乘法：buildMulSteps(a, b) → { type:'mul', rows, steps, width }
 * 除法：buildDivSteps(dividend, divisor, quotient) → { type:'div', rows, steps, width }
 * 小数加减法：buildDecimalAddSteps / buildDecimalSubSteps
 * 小数乘法：buildDecimalMulSteps
 * 十几乘十几：buildTeensMulSteps
 */

// ===== 乘法竖式（整数）=====

export function buildMulSteps(a, b) {
  const aStr = String(a);
  const bStr = String(b);
  const bOnes = Number(bStr[bStr.length - 1]);
  const bTens = Number(bStr[bStr.length - 2] ?? 0);

  const p1 = a * bOnes;
  const p2 = a * bTens;
  const product = a * b;

  // 最宽行：积的位数 + 1（运算符列）
  const width = Math.max(aStr.length, bStr.length, String(product).length, String(p1).length, String(p2).length + 1) + 1;

  const rows = [
    { type: 'number', text: aStr, op: '', col: 1 },
    { type: 'number', text: bStr, op: '×', col: 1 },
    { type: 'line', col: 1, span: width },
    { type: 'number', text: String(p1), col: 1, step: 0, rightAlign: true, totalWidth: width - 1 },
    { type: 'number', text: String(p2), col: 1, step: 1, rightAlign: true, shift: 1, totalWidth: width - 1 },
    { type: 'line', col: 1, span: width, step: 2 },
    { type: 'result', text: String(product), col: 1, step: 2, rightAlign: true, totalWidth: width - 1 },
  ];

  const steps = [
    { n: 1, explain: `用个位 ${bOnes} 去乘 ${a}，得到 ${p1}`, highlightRow: 3 },
    { n: 2, explain: `用十位 ${bTens} 去乘 ${a}，得到 ${p2}，结果对齐十位写`, highlightRow: 4 },
    { n: 3, explain: `把两个部分积相加：${p1} + ${p2 * 10} = ${product}`, highlightRow: 6 },
  ];

  return { type: 'mul', rows, steps, width };
}

// ===== 除法竖式（整数）=====

export function buildDivSteps(dividend, divisor, quotient) {
  const remainder = dividend - divisor * quotient;
  const dStr = String(dividend);
  const qStr = String(quotient);
  const steps = [];

  // 找到被除数前几位 >= 除数（确定第一个商的位置）
  let firstChunkLen = 0;
  let chunk = 0;
  for (let i = 0; i < dStr.length; i++) {
    chunk = chunk * 10 + Number(dStr[i]);
    firstChunkLen = i + 1;
    if (chunk >= divisor) break;
  }

  // 商的第一位对齐被除数第 (firstChunkLen - 1) 位（0-indexed）
  const startCol = firstChunkLen - 1;

  steps.push({
    n: 1, action: 'judge',
    explain: `被除数前${firstChunkLen}位 ${chunk} ${chunk >= divisor ? '≥' : '<'} 除数 ${divisor}，商是 ${qStr.length} 位数`,
  });

  // 逐步计算：从第一个 chunk 开始，每次除后落下一位
  let cur = chunk;
  let pos = firstChunkLen - 1; // 当前 chunk 最后一位在 dStr 中的位置
  const works = [];

  for (let qi = 0; qi < qStr.length; qi++) {
    const q = Number(qStr[qi]);
    const prod = divisor * q;
    const diff = cur - prod;

    steps.push({
      n: steps.length + 1, action: 'try',
      explain: `${divisor} × ${q} = ${prod}，写在 ${cur} 下面`,
      workIndex: qi,
    });
    steps.push({
      n: steps.length + 1, action: 'sub',
      explain: `${cur} − ${prod} = ${diff}${qi < qStr.length - 1 ? '，落下一位继续' : ''}`,
      workIndex: qi,
    });

    works.push({ quotient: q, current: cur, product: prod, diff, pos });

    // 落下一位
    if (qi < qStr.length - 1) {
      cur = diff * 10 + Number(dStr[pos + 1]);
      pos++;
    }
  }

  steps.push({
    n: steps.length + 1, action: 'check',
    explain: remainder > 0
      ? `余数 ${remainder} 比除数 ${divisor} 小，商 ${quotient} 余 ${remainder}`
      : `${dividend} ÷ ${divisor} = ${quotient}，没有余数`,
  });

  // 构建渲染行
  // 格式：除数 | ) | 被除数... | 商在上方
  const divLen = dStr.length;
  const width = 2 + divLen + 1; // 除数 + 括号 + 被除数 + 余数空间

  const rows = [];

  // 商行：商的数字对齐被除数
  const quotientCells = [];
  // 商从 startCol 开始对齐
  for (let i = 0; i < divLen; i++) {
    const qIdx = i - startCol;
    quotientCells.push(qIdx >= 0 && qIdx < qStr.length ? Number(qStr[qIdx]) : null);
  }
  rows.push({ type: 'quotient', cells: quotientCells, divisor: divisor, step: 'try' });

  // 被除数行（带除号和除数）
  rows.push({ type: 'dividend', digits: [...dStr].map(Number), divisor: divisor, step: 'judge' });

  // 中间运算行
  works.forEach((w, wi) => {
    // 乘积行
    const prodStr = String(w.product);
    const prodCells = [];
    for (let i = 0; i < divLen; i++) {
      if (i <= w.pos && i > w.pos - prodStr.length) {
        prodCells.push(Number(prodStr[prodStr.length - 1 - (w.pos - i)]));
      } else {
        prodCells.push(null);
      }
    }
    rows.push({ type: 'product', cells: prodCells, workIndex: wi });

    // 差行（始终显示，最后的 0 也要展示）
    {
      const diffStr = String(w.diff);
      const diffCells = [];
      for (let i = 0; i < divLen; i++) {
        if (i <= w.pos && i > w.pos - diffStr.length) {
          diffCells.push(Number(diffStr[diffStr.length - 1 - (w.pos - i)]));
        } else {
          diffCells.push(null);
        }
      }
      rows.push({ type: 'difference', cells: diffCells, workIndex: wi });
    }
  });

  // 余数行
  if (remainder > 0) {
    const remStr = String(remainder);
    const remCells = [];
    for (let i = 0; i < divLen; i++) {
      if (i === divLen - 1) {
        remCells.push(Number(remStr[remStr.length - 1 - (divLen - 1 - i)]));
      } else {
        remCells.push(null);
      }
    }
    // 简化：余数显示在最后
    rows.push({ type: 'remainder', value: remainder });
  }

  return { type: 'div', rows, steps, width, divisor, dividend: dStr, quotient: qStr, works, remainder };
}

// ===== 小数加减法竖式 =====

export function buildDecimalAddSteps(a, b) {
  // 对齐小数位
  const aParts = String(a).split('.');
  const bParts = String(b).split('.');
  const aInt = aParts[0] || '0';
  const aDec = aParts[1] || '';
  const bInt = bParts[0] || '0';
  const bDec = bParts[1] || '';
  const maxDec = Math.max(aDec.length, bDec.length);
  const aDecPadded = aDec.padEnd(maxDec, '0');
  const bDecPadded = bDec.padEnd(maxDec, '0');
  const maxInt = Math.max(aInt.length, bInt.length);
  const aIntPadded = aInt.padStart(maxInt, ' ');
  const bIntPadded = bInt.padStart(maxInt, ' ');

  const result = (Number(a) + Number(b)).toFixed(maxDec);
  const resultParts = result.split('.');
  const resultInt = (resultParts[0] || '0').padStart(maxInt, ' ');
  const resultDec = (resultParts[1] || '').padEnd(maxDec, '0');

  const width = maxInt + 1 + maxDec + 1; // 整数 + 小数点 + 小数 + 运算符

  const rows = [
    { type: 'decimal', intDigits: aIntPadded, decDigits: aDecPadded, op: '+', step: 0 },
    { type: 'decimal', intDigits: bIntPadded, decDigits: bDecPadded, op: '', step: 0 },
    { type: 'line', span: width },
    { type: 'decimal', intDigits: resultInt, decDigits: resultDec, op: '', isResult: true, step: 1 },
  ];

  const steps = [
    { n: 1, explain: `小数点对齐：${a} + ${b}，从最低位算起`, highlightRow: 0 },
    { n: 2, explain: `逐位相加，结果小数点对齐：${result}`, highlightRow: 3 },
  ];

  return { type: 'decimal', rows, steps, width, hasDecimal: true };
}

export function buildDecimalSubSteps(a, b) {
  const aParts = String(a).split('.');
  const bParts = String(b).split('.');
  const aInt = aParts[0] || '0';
  const aDec = aParts[1] || '';
  const bInt = bParts[0] || '0';
  const bDec = bParts[1] || '';
  const maxDec = Math.max(aDec.length, bDec.length);
  const aDecPadded = aDec.padEnd(maxDec, '0');
  const bDecPadded = bDec.padEnd(maxDec, '0');
  const maxInt = Math.max(aInt.length, bInt.length);
  const aIntPadded = aInt.padStart(maxInt, ' ');
  const bIntPadded = bInt.padStart(maxInt, ' ');

  const result = (Number(a) - Number(b)).toFixed(maxDec);
  const resultParts = result.split('.');
  const resultInt = (resultParts[0] || '0').padStart(maxInt, ' ');
  const resultDec = (resultParts[1] || '').padEnd(maxDec, '0');

  const width = maxInt + 1 + maxDec + 1;

  const rows = [
    { type: 'decimal', intDigits: aIntPadded, decDigits: aDecPadded, op: '−', step: 0 },
    { type: 'decimal', intDigits: bIntPadded, decDigits: bDecPadded, op: '', step: 0 },
    { type: 'line', span: width },
    { type: 'decimal', intDigits: resultInt, decDigits: resultDec, op: '', isResult: true, step: 1 },
  ];

  const steps = [
    { n: 1, explain: `小数点对齐：${a} − ${b}，从最低位算起`, highlightRow: 0 },
    { n: 2, explain: `逐位相减，结果小数点对齐：${result}`, highlightRow: 3 },
  ];

  return { type: 'decimal', rows, steps, width, hasDecimal: true };
}

// ===== 小数乘法竖式 =====

export function buildDecimalMulSteps(a, b) {
  // 计算小数位数
  const aDec = (String(a).split('.')[1] || '').length;
  const bDec = (String(b).split('.')[1] || '').length;
  const totalDec = aDec + bDec;

  // 转为整数计算
  const aInt = Number(String(a).replace('.', ''));
  const bInt = Number(String(b).replace('.', ''));
  const productInt = aInt * bInt;

  // 结果
  const productStr = String(productInt);
  let result;
  if (totalDec === 0) {
    result = productStr;
  } else if (productStr.length > totalDec) {
    result = productStr.slice(0, -totalDec) + '.' + productStr.slice(-totalDec);
  } else {
    result = '0.' + '0'.repeat(totalDec - productStr.length) + productStr;
  }

  const aStr = String(a);
  const bStr = String(b);
  const aIntStr = String(aInt);
  const bIntStr = String(bInt);
  const prodIntStr = String(productInt);

  // 末位对齐
  const maxLen = Math.max(aIntStr.length, bIntStr.length, prodIntStr.length);
  const width = maxLen + 1;

  const rows = [
    { type: 'number', text: aStr.replace('.', ''), displayDecimals: aDec, op: '×', rightAlign: true, totalWidth: maxLen, step: 0 },
    { type: 'number', text: bStr.replace('.', ''), displayDecimals: bDec, op: '', rightAlign: true, totalWidth: maxLen, step: 0 },
    { type: 'line', span: width },
    { type: 'number', text: prodIntStr, op: '', rightAlign: true, totalWidth: maxLen, isResult: true, step: 1, decimalPlaces: totalDec },
  ];

  const steps = [
    { n: 1, explain: `按整数乘法计算：${aInt} × ${bInt} = ${productInt}`, highlightRow: 3 },
    { n: 2, explain: `两个因数共 ${totalDec} 位小数，从积的右边数 ${totalDec} 位点小数点：${result}`, highlightRow: 3 },
  ];

  return { type: 'decimal', rows, steps, width, hasDecimal: true, finalResult: result };
}

// ===== 十几乘十几速算法 =====

export function buildTeensMulSteps(a, b) {
  // a 和 b 都是 11~19
  const aOnes = a % 10;
  const bOnes = b % 10;
  const product = a * b;

  // 速算法步骤：
  // 1. 个位×个位 = 结果的个位（可能有进位）
  const onesProduct = aOnes * bOnes;
  const onesDigit = onesProduct % 10;
  const carry1 = Math.floor(onesProduct / 10);

  // 2. 个位相加 + 进位 = 结果的十位
  const sum = aOnes + bOnes + carry1;
  const tensDigit = sum % 10;
  const carry2 = Math.floor(sum / 10);

  // 3. 百位固定为1 + 进位
  const hundredsDigit = 1 + carry2;

  const resultStr = String(product);

  const rows = [
    { type: 'teens', a, b, aOnes, bOnes, onesProduct, carry1, sum, tensDigit, carry2, hundredsDigit, onesDigit, tensDigit, product, resultStr },
  ];

  const steps = [
    {
      n: 1,
      explain: `个位乘个位：${aOnes} × ${bOnes} = ${onesProduct}，个位写 ${onesDigit}${carry1 > 0 ? `，进 ${carry1}` : ''}`,
      highlight: 'ones',
    },
    {
      n: 2,
      explain: `个位相加${carry1 > 0 ? '再加进位' : ''}：${aOnes} + ${bOnes}${carry1 > 0 ? ` + ${carry1}` : ''} = ${sum}，十位写 ${tensDigit}${carry2 > 0 ? `，进 ${carry2}` : ''}`,
      highlight: 'tens',
    },
    {
      n: 3,
      explain: `百位固定为 1${carry2 > 0 ? ` + 进位 ${carry2} = ${hundredsDigit}` : ''}，最终结果：${hundredsDigit}${tensDigit}${onesDigit} = ${product}`,
      highlight: 'hundreds',
    },
  ];

  return { type: 'teens', rows, steps, a, b, product, aOnes, bOnes, onesProduct, carry1, sum, tensDigit, carry2, hundredsDigit, onesDigit };
}
