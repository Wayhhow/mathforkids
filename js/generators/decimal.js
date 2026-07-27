/**
 * generators/decimal.js
 * 小数竖式计算出题引擎。
 * 5 关递进：小数加法/小数减法/小数乘法/小数除法/综合
 *
 * 纯函数，无副作用。
 */

import { randInt, randPick, randBool } from '../utils/random.js';
import { questionId } from '../utils/format.js';
import { buildDecimalAddSteps, buildDecimalSubSteps, buildDecimalMulSteps } from '../vertical/steps.js';

/**
 * 生成随机小数（1~maxDec 位小数，末位非零保证小数位数）。
 * @param {number} intMin  整数部分下限
 * @param {number} intMax  整数部分上限
 * @param {number} maxDec  最大小数位数
 * @param {Function} rng   随机数生成器
 * @returns {number}
 */
function randDecimal(intMin, intMax, maxDec, rng) {
  const intPart = randInt(intMin, intMax, rng);
  const decPlaces = randInt(1, maxDec, rng);
  let decStr = '';
  for (let i = 0; i < decPlaces; i++) {
    // 末位必须 1~9，否则 Number 会丢掉末尾零
    const isLast = i === decPlaces - 1;
    decStr += isLast ? randInt(1, 9, rng) : randInt(0, 9, rng);
  }
  return Number(`${intPart}.${decStr}`);
}

/** 四舍五入到指定小数位（返回 number，避免浮点误差） */
function roundDec(n, places) {
  return Number(n.toFixed(places));
}

/** 获取数字的实际小数位数 */
function decPlacesOf(n) {
  return (String(n).split('.')[1] || '').length;
}

// ===== 关卡 1：小数加法 =====

function genAdd(rng, level = 1) {
  const a = randDecimal(1, 99, 2, rng);
  const b = randDecimal(1, 99, 2, rng);
  const maxDec = Math.max(decPlacesOf(a), decPlacesOf(b));
  const result = roundDec(a + b, maxDec);
  const vertical = buildDecimalAddSteps(a, b);

  return {
    id: questionId('decimal', level, { a, b }),
    areaId: 'decimal', levelId: level,
    type: 'decimal',
    prompt: {
      text: '用竖式计算小数加法：',
      display: `${a} + ${b} = ?`,
    },
    inputType: 'guided',
    answer: result,
    checker: 'number',
    vertical,
    explain: `小数点对齐，从最低位算起逐位相加。${a} + ${b} = ${result}。`,
  };
}

// ===== 关卡 2：小数减法 =====

function genSub(rng, level = 2) {
  let a = randDecimal(1, 99, 2, rng);
  let b = randDecimal(1, 99, 2, rng);
  // 确保 a >= b，结果非负
  if (a < b) [a, b] = [b, a];
  const maxDec = Math.max(decPlacesOf(a), decPlacesOf(b));
  const result = roundDec(a - b, maxDec);
  const vertical = buildDecimalSubSteps(a, b);

  return {
    id: questionId('decimal', level, { a, b }),
    areaId: 'decimal', levelId: level,
    type: 'decimal',
    prompt: {
      text: '用竖式计算小数减法：',
      display: `${a} − ${b} = ?`,
    },
    inputType: 'guided',
    answer: result,
    checker: 'number',
    vertical,
    explain: `小数点对齐，从最低位算起逐位相减。${a} − ${b} = ${result}。`,
  };
}

// ===== 关卡 3：小数乘法 =====

function genMul(rng, level = 3) {
  const useIntSecond = randBool(0.5, rng);
  // 一个因数带 1 位小数
  const a = randDecimal(1, 9, 1, rng);
  // 另一个因数是整数或 1 位小数
  const b = useIntSecond ? randInt(2, 9, rng) : randDecimal(1, 9, 1, rng);
  const totalDec = decPlacesOf(a) + decPlacesOf(b);
  const result = roundDec(a * b, totalDec);
  const vertical = buildDecimalMulSteps(a, b);

  return {
    id: questionId('decimal', level, { a, b }),
    areaId: 'decimal', levelId: level,
    type: 'decimal',
    prompt: {
      text: '用竖式计算小数乘法：',
      display: `${a} × ${b} = ?`,
    },
    inputType: 'guided',
    answer: result,
    checker: 'number',
    vertical,
    explain: `按整数乘法算出积，再数两个因数共 ${totalDec} 位小数，从积右边起数 ${totalDec} 位点小数点。${a} × ${b} = ${result}。`,
  };
}

// ===== 关卡 4：小数除法 =====

function genDiv(rng, level = 4) {
  const useIntDividend = randBool(0.5, rng);

  let dividend, divisor, answer;

  if (useIntDividend) {
    // 整数 ÷ 小整数 = 有限小数
    // 除数只含因子 2 和 5，保证商为有限小数
    divisor = randPick([2, 4, 5, 8, 10, 20, 25], rng);
    dividend = randInt(1, 99, rng);
    answer = roundDec(dividend / divisor, 4);
  } else {
    // 小数 ÷ 整数
    divisor = randInt(2, 9, rng);
    const quotient = randDecimal(1, 20, 1, rng); // 1 位小数商
    dividend = roundDec(divisor * quotient, 2);
    answer = quotient;
  }

  return {
    id: questionId('decimal', level, { a: dividend, b: divisor }),
    areaId: 'decimal', levelId: level,
    type: 'decimal',
    prompt: {
      text: '计算小数除法：',
      display: `${dividend} ÷ ${divisor} = ?`,
    },
    inputType: 'fill',
    answer,
    checker: 'number',
    explain: `${dividend} ÷ ${divisor} = ${answer}。`,
  };
}

// ===== 关卡 5：综合 =====

function genMixed(rng) {
  const type = randInt(1, 4, rng);
  switch (type) {
    case 1: return genAdd(rng, 5);
    case 2: return genSub(rng, 5);
    case 3: return genMul(rng, 5);
    default: return genDiv(rng, 5);
  }
}

// ===== 导出 =====

const GENERATORS = [genAdd, genSub, genMul, genDiv, genMixed];

export function generate(level, rng = Math.random) {
  const idx = Math.max(0, Math.min(GENERATORS.length - 1, level - 1));
  return GENERATORS[idx](rng);
}
