/**
 * generators/division.js
 * 三位数除以两位数出题引擎（北师大版四年级上册第六单元）。
 * 5 关递进：整十数/商一位/商两位不调商/需调商/综合
 *
 * 纯函数，无副作用。采用反推法（先定商与除数，反推被除数）保证整除。
 */

import { randInt, randPick, randBool } from '../utils/random.js';
import { questionId } from '../utils/format.js';
import { buildDivSteps } from '../vertical/steps.js';

// ===== 关卡 1：整十数除法 =====

function genTensDivisor(rng) {
  const divisor = randInt(2, 9, rng) * 10; // 20~90
  const quotient = randInt(2, 9, rng); // 商一位数
  const dividend = divisor * quotient;

  return makeQuestion(dividend, divisor, quotient, 1, rng);
}

// ===== 关卡 2：商一位数 =====

function genOneDigitQuotient(rng) {
  const divisor = randInt(12, 98, rng);
  const quotient = randInt(2, 9, rng);
  const dividend = divisor * quotient;

  return makeQuestion(dividend, divisor, quotient, 2, rng);
}

// ===== 关卡 3：商两位数（不调商）=====

function genTwoDigitNoAdjust(rng) {
  // 选择容易试商的除数（个位接近0或9，四舍五入误差小）
  const divisorOptions = [12, 13, 21, 22, 23, 31, 32, 33, 41, 42, 43];
  const divisor = randPick(divisorOptions, rng);
  const quotient = randInt(10, 49, rng);
  const dividend = divisor * quotient;

  return makeQuestion(dividend, divisor, quotient, 3, rng);
}

// ===== 关卡 4：需调商 =====

function genNeedAdjust(rng) {
  // 生成需要调商的题：除数个位在3~7之间，试商可能偏大或偏小
  const tens = randInt(1, 9, rng);
  const ones = randPick([3, 4, 5, 6, 7], rng); // 个位在3~7，四舍五入有偏差
  const divisor = tens * 10 + ones;
  const quotient = randInt(11, 49, rng);
  const dividend = divisor * quotient;

  return makeQuestion(dividend, divisor, quotient, 4, rng);
}

// ===== 关卡 5：综合（含余数）=====

function genMixed(rng) {
  const divisor = randInt(12, 98, rng);
  const quotient = randInt(2, 49, rng);
  const hasRemainder = randBool(0.3, rng);

  let dividend = divisor * quotient;
  let remainder = 0;
  if (hasRemainder) {
    remainder = randInt(1, divisor - 1, rng);
    dividend += remainder;
  }

  const q = makeQuestion(dividend, divisor, quotient, 5, rng);
  if (hasRemainder) {
    q.answer = { quotient, remainder };
    q.checker = 'division';
    q.prompt.display = `${dividend} ÷ ${divisor} = ?`;
    q.explain = `${dividend} ÷ ${divisor} = ${quotient}……${remainder}，验算：${divisor} × ${quotient} + ${remainder} = ${dividend}。`;
  }
  return q;
}

// ===== 构建题目 =====

function makeQuestion(dividend, divisor, quotient, level, rng) {
  const remainder = dividend - divisor * quotient;
  const vertical = buildDivSteps(dividend, divisor, quotient);

  return {
    id: questionId('div', level, { dividend, divisor }),
    areaId: 'div', levelId: level,
    type: 'div',
    prompt: {
      text: '用竖式计算：',
      display: `${dividend} ÷ ${divisor} = ?`,
    },
    inputType: 'guided',
    answer: { quotient, remainder: 0 },
    checker: 'division',
    vertical,
    explain:
      remainder > 0
        ? `${dividend} ÷ ${divisor} = ${quotient}……${remainder}，余数比除数小。`
        : `${dividend} ÷ ${divisor} = ${quotient}，没有余数。`,
  };
}

// ===== 导出 =====

const GENERATORS = [genTensDivisor, genOneDigitQuotient, genTwoDigitNoAdjust, genNeedAdjust, genMixed];

export function generate(level, rng = Math.random) {
  const idx = Math.max(0, Math.min(GENERATORS.length - 1, level - 1));
  return GENERATORS[idx](rng);
}
