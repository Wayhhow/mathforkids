/**
 * generators/multiplication.js
 * 三位数乘两位数出题引擎（北师大版四年级上册第三单元）。
 * 5 关递进：无进位/有进位/中间有0/末尾有0/综合
 *
 * 纯函数，无副作用。
 */

import { randInt, randPick, randBool } from '../utils/random.js';
import { questionId } from '../utils/format.js';
import { buildMulSteps } from '../vertical/steps.js';

const LEVEL_CONFIG = [
  { type: 'simple',     desc: '无/小进位' },
  { type: 'carry',      desc: '有进位' },
  { type: 'middleZero', desc: '中间有0' },
  { type: 'trailingZero', desc: '末尾有0' },
  { type: 'mixed',      desc: '综合+估算' },
];

// ===== 关卡 1：无/小进位 =====

function genSimple(rng) {
  // 选择不容易产生大进位的数字
  const a = randInt(100, 399, rng);
  const b = randInt(10, 29, rng);
  return makeQuestion(a, b, 1, rng);
}

// ===== 关卡 2：有进位 =====

function genCarry(rng) {
  const a = randInt(200, 999, rng);
  const b = randInt(30, 99, rng);
  return makeQuestion(a, b, 2, rng);
}

// ===== 关卡 3：中间有0 =====

function genMiddleZero(rng) {
  // 三位数中间有0：如 304, 508, 901
  const hundreds = randInt(1, 9, rng);
  const ones = randInt(1, 9, rng);
  const a = hundreds * 100 + ones; // 中间为0
  const b = randInt(12, 98, rng);
  return makeQuestion(a, b, 3, rng);
}

// ===== 关卡 4：末尾有0 =====

function genTrailingZero(rng) {
  // 被乘数或乘数末尾有0
  const useTrailingA = randBool(0.5, rng);

  let a, b;
  if (useTrailingA) {
    const base = randInt(10, 99, rng);
    a = base * 10; // 末尾0，如 340
    b = randInt(12, 99, rng);
  } else {
    a = randInt(100, 999, rng);
    b = randInt(2, 9, rng) * 10; // 末尾0，如 40
  }
  return makeQuestion(a, b, 4, rng);
}

// ===== 关卡 5：综合+估算 =====

function genMixed(rng) {
  const a = randInt(100, 999, rng);
  const b = randInt(10, 99, rng);
  const q = makeQuestion(a, b, 5, rng);

  // 综合关偶尓加估算题
  if (randBool(0.3, rng)) {
    return makeEstimate(a, b, rng);
  }
  return q;
}

// ===== 构建题目 =====

function makeQuestion(a, b, level, rng) {
  const product = a * b;
  const vertical = buildMulSteps(a, b);

  return {
    id: questionId('mul', level, { a, b }),
    areaId: 'mul', levelId: level,
    type: 'mul',
    prompt: {
      text: '用竖式计算：',
      display: `${a} × ${b} = ?`,
    },
    inputType: 'guided',
    answer: product,
    checker: 'number',
    vertical,
    explain: `先用个位乘${a}，再用十位乘${a}，最后把两个积相加。${a} × ${b} = ${product}。`,
  };
}

/** 估算题 */
function makeEstimate(a, b, rng) {
  // 把乘数估成整十数
  const aEst = Math.round(a / 100) * 100;
  const bEst = Math.round(b / 10) * 10;
  const estimate = aEst * bEst;
  const actual = a * b;

  return {
    id: questionId('mul', 5, { est: [a, b] }),
    areaId: 'mul', levelId: 5,
    type: 'estimate',
    prompt: {
      text: '估算下面的乘法（把乘数估成整十整百数）：',
      display: `${a} × ${b} ≈ ?`,
    },
    inputType: 'fill',
    answer: estimate,
    checker: 'number',
    explain: `${a} ≈ ${aEst}，${b} ≈ ${bEst}，${aEst} × ${bEst} = ${estimate}。`,
  };
}

// ===== 导出 =====

const GENERATORS = [genSimple, genCarry, genMiddleZero, genTrailingZero, genMixed];

export function generate(level, rng = Math.random) {
  const idx = Math.max(0, Math.min(GENERATORS.length - 1, level - 1));
  return GENERATORS[idx](rng);
}
