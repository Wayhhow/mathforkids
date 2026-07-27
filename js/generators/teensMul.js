/**
 * generators/teensMul.js
 * 十几乘十几速算法出题引擎。
 * 5 关递进：入门速算/全部十几/进位练习/求和进位/综合速算
 *
 * 速算法原理（a=10+x, b=10+y，x,y 为个位）：
 *   1. 个位×个位 x×y → 结果末位（可能有进位）
 *   2. 个位+个位 x+y（+进位）→ 结果十位
 *   3. 百位固定为 1（+进位）
 *
 * 纯函数，无副作用。
 */

import { randInt, randPick } from '../utils/random.js';
import { questionId } from '../utils/format.js';
import { buildTeensMulSteps } from '../vertical/steps.js';

// 预计算：个位×个位 >= 10 的数对
const CARRY_ONES_PAIRS = [];
for (let i = 1; i <= 9; i++) {
  for (let j = 1; j <= 9; j++) {
    if (i * j >= 10) CARRY_ONES_PAIRS.push([i, j]);
  }
}

// 预计算：个位+个位 >= 10 的数对
const CARRY_SUM_PAIRS = [];
for (let i = 1; i <= 9; i++) {
  for (let j = 1; j <= 9; j++) {
    if (i + j >= 10) CARRY_SUM_PAIRS.push([i, j]);
  }
}

// ===== 关卡 1：11×11 到 15×15（小个位）=====

function genSmall(rng) {
  const a = randInt(11, 15, rng);
  const b = randInt(11, 15, rng);
  return makeQuestion(a, b, 1, rng);
}

// ===== 关卡 2：11×11 到 19×19（全部十几）=====

function genAll(rng) {
  const a = randInt(11, 19, rng);
  const b = randInt(11, 19, rng);
  return makeQuestion(a, b, 2, rng);
}

// ===== 关卡 3：个位积 >= 10（有进位）=====

function genCarryOnes(rng) {
  const [aOnes, bOnes] = randPick(CARRY_ONES_PAIRS, rng);
  const a = 10 + aOnes;
  const b = 10 + bOnes;
  return makeQuestion(a, b, 3, rng);
}

// ===== 关卡 4：个位和 >= 10（求和进位）=====

function genCarrySum(rng) {
  const [aOnes, bOnes] = randPick(CARRY_SUM_PAIRS, rng);
  const a = 10 + aOnes;
  const b = 10 + bOnes;
  return makeQuestion(a, b, 4, rng);
}

// ===== 关卡 5：综合速算（全部 11~19）=====

function genMixed(rng) {
  const a = randInt(11, 19, rng);
  const b = randInt(11, 19, rng);
  return makeQuestion(a, b, 5, rng);
}

// ===== 构建题目 =====

function makeQuestion(a, b, level, rng) {
  const product = a * b;
  const vertical = buildTeensMulSteps(a, b);

  const aOnes = a % 10;
  const bOnes = b % 10;
  const onesProduct = aOnes * bOnes;
  const carry1 = Math.floor(onesProduct / 10);
  const sum = aOnes + bOnes + carry1;
  const carry2 = Math.floor(sum / 10);
  const hundredsDigit = 1 + carry2;

  // 拼接速算法步骤说明
  let explain = '速算法：';
  explain += `① 个位×个位 ${aOnes}×${bOnes}=${onesProduct}`;
  if (carry1 > 0) explain += `，进${carry1}`;
  explain += `；② 个位+个位 ${aOnes}+${bOnes}`;
  if (carry1 > 0) explain += `+${carry1}`;
  explain += `=${sum}`;
  if (carry2 > 0) explain += `，进${carry2}`;
  explain += `；③ 百位为1`;
  if (carry2 > 0) explain += `+${carry2}=${hundredsDigit}`;
  explain += `；最终结果=${product}。`;

  return {
    id: questionId('teens', level, { a, b }),
    areaId: 'teens', levelId: level,
    type: 'teens',
    prompt: {
      text: '用速算法计算（个位×个位，个位+个位，百位为1）：',
      display: `${a} × ${b} = ?`,
    },
    inputType: 'guided',
    answer: product,
    checker: 'number',
    vertical,
    explain,
  };
}

// ===== 导出 =====

const GENERATORS = [genSmall, genAll, genCarryOnes, genCarrySum, genMixed];

export function generate(level, rng = Math.random) {
  const idx = Math.max(0, Math.min(GENERATORS.length - 1, level - 1));
  return GENERATORS[idx](rng);
}
