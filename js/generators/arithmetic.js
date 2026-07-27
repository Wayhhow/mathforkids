/**
 * generators/arithmetic.js
 * 运算律出题引擎（北师大版四年级上册第四单元）。
 * 5 关递进：识别/填空/加法简便/乘法简便/综合
 *
 * 纯函数，无副作用。
 */

import { randInt, randPick, randBool } from '../utils/random.js';
import { questionId } from '../utils/format.js';

// ===== 关卡 1：识别运算律 =====

function genIdentify(rng) {
  const laws = [
    {
      name: '加法交换律',
      expr: () => {
        const a = randInt(10, 99, rng), b = randInt(10, 99, rng);
        return { text: `${a} + ${b} = ${b} + ${a}`, a, b };
      },
      answer: '加法交换律',
    },
    {
      name: '加法结合律',
      expr: () => {
        const a = randInt(10, 49, rng), b = randInt(10, 49, rng), c = randInt(10, 49, rng);
        return { text: `(${a} + ${b}) + ${c} = ${a} + (${b} + ${c})`, a, b, c };
      },
      answer: '加法结合律',
    },
    {
      name: '乘法交换律',
      expr: () => {
        const a = randInt(2, 19, rng), b = randInt(2, 19, rng);
        return { text: `${a} × ${b} = ${b} × ${a}`, a, b };
      },
      answer: '乘法交换律',
    },
    {
      name: '乘法结合律',
      expr: () => {
        const a = randInt(2, 9, rng), b = randInt(2, 9, rng), c = randInt(2, 9, rng);
        return { text: `(${a} × ${b}) × ${c} = ${a} × (${b} × ${c})`, a, b, c };
      },
      answer: '乘法结合律',
    },
    {
      name: '乘法分配律',
      expr: () => {
        const a = randInt(2, 19, rng), b = randInt(2, 19, rng), c = randInt(2, 19, rng);
        return { text: `(${a} + ${b}) × ${c} = ${a} × ${c} + ${b} × ${c}`, a, b, c };
      },
      answer: '乘法分配律',
    },
  ];

  const law = randPick(laws, rng);
  const { text, ...data } = law.expr();
  const allNames = laws.map((l) => l.name);

  return {
    id: questionId('law', 1, { law: law.name, data }),
    areaId: 'law', levelId: 1,
    type: 'identify',
    prompt: { text: '下面运用了什么运算律？', display: text },
    inputType: 'choice',
    options: shuffleFour(allNames, law.answer, rng),
    answer: law.answer,
    checker: 'equal',
    explain: `${text}，运用了${law.answer}。`,
  };
}

// ===== 关卡 2：填空 =====

function genFill(rng) {
  const patterns = [
    () => {
      // 加法交换律：a + b = b + ___
      const a = randInt(10, 99, rng), b = randInt(10, 99, rng);
      return {
        text: `${a} + ${b} = ${b} + ☐`,
        answer: String(a),
        explain: `加法交换律：交换加数位置，和不变。${a} + ${b} = ${b} + ${a}。`,
      };
    },
    () => {
      // 乘法交换律：a × b = b × ___
      const a = randInt(2, 19, rng), b = randInt(2, 19, rng);
      return {
        text: `${a} × ${b} = ${b} × ☐`,
        answer: String(a),
        explain: `乘法交换律：交换因数位置，积不变。${a} × ${b} = ${b} × ${a}。`,
      };
    },
    () => {
      // 乘法结合律：(a×b)×c = a×(__×c)
      const a = randInt(2, 9, rng), b = randInt(2, 9, rng), c = randInt(2, 9, rng);
      return {
        text: `(${a} × ${b}) × ${c} = ${a} × (☐ × ${c})`,
        answer: String(b),
        explain: `乘法结合律：三个数相乘，先算前两个或先算后两个，积不变。☐ = ${b}。`,
      };
    },
    () => {
      // 乘法分配律：(a+b)×c = a×c + ___×c
      const a = randInt(2, 19, rng), b = randInt(2, 19, rng), c = randInt(2, 19, rng);
      return {
        text: `(${a} + ${b}) × ${c} = ${a} × ${c} + ☐ × ${c}`,
        answer: String(b),
        explain: `乘法分配律：两个数的和乘一个数等于分别乘再相加。☐ = ${b}。`,
      };
    },
  ];

  const q = randPick(patterns, rng)();
  return {
    id: questionId('law', 2, { fill: q.text }),
    areaId: 'law', levelId: 2,
    type: 'fill',
    prompt: { text: '填空（运用运算律）：', display: q.text },
    inputType: 'fill',
    answer: q.answer,
    checker: 'equal',
    explain: q.explain,
  };
}

// ===== 关卡 3：加法简便运算 =====

function genAddSimplify(rng) {
  const patterns = [
    // a + b + c，其中 a+c 凑整百
    () => {
      const c = randInt(1, 9, rng);
      const a = randInt(1, 9, rng) * 10 + c; // 个位=c
      const target = 100 - a % 100;
      const b = randInt(1, 9, rng) * 100 + target; // b + a 个位凑百
      const sum = a + b;
      return {
        expr: `${a} + ${b} + ${randInt(10, 89, rng)}`,
        ans: a + b + 0, // 简化
        make: (extra) => { const e = extra ?? randInt(10, 89, rng); return { expr: `${a} + ${e} + ${b}`, ans: a + e + b }; },
      };
    },
  ];

  const p = patterns[0]();
  const extra = randInt(10, 89, rng);
  const result = p.make(extra);
  const a = parseInt(result.expr.split(' + ')[0]);
  const b = parseInt(result.expr.split(' + ')[1]);
  const c = parseInt(result.expr.split(' + ')[2]);

  return {
    id: questionId('law', 3, { simplify: result.expr }),
    areaId: 'law', levelId: 3,
    type: 'simplifyAdd',
    prompt: { text: '用简便方法计算：', display: `${result.expr} = ?` },
    inputType: 'fill',
    answer: result.ans,
    checker: 'number',
    explain: `用加法交换律和结合律，先把 ${a} 和 ${c} 凑整：(${a} + ${c}) + ${b} = ${a + c} + ${b} = ${result.ans}。`,
  };
}

// ===== 关卡 4：乘法简便（结合律/分配律）=====

function genMulSimplify(rng) {
  const patterns = [
    // 25 × (4×k) = 100×k
    () => {
      const k = randInt(2, 9, rng);
      return {
        expr: `25 × ${4 * k}`,
        ans: 100 * k,
        explain: `25 × ${4 * k} = 25 × (4 × ${k}) = (25 × 4) × ${k} = 100 × ${k} = ${100 * k}。运用乘法结合律。`,
      };
    },
    // 125 × (8×k) = 1000×k
    () => {
      const k = randInt(2, 9, rng);
      return {
        expr: `125 × ${8 * k}`,
        ans: 1000 * k,
        explain: `125 × ${8 * k} = 125 × (8 × ${k}) = (125 × 8) × ${k} = 1000 × ${k} = ${1000 * k}。运用乘法结合律。`,
      };
    },
    // 25 × (40+k) = 25×40 + 25×k
    () => {
      const k = randInt(2, 9, rng);
      const n = 40 + k;
      const ans = 25 * n;
      return {
        expr: `25 × ${n}`,
        ans,
        explain: `25 × ${n} = 25 × (40 + ${k}) = 25 × 40 + 25 × ${k} = 1000 + ${25 * k} = ${ans}。运用乘法分配律。`,
      };
    },
    // 101 × k = 100×k + k
    () => {
      const k = randInt(11, 89, rng);
      const ans = 101 * k;
      return {
        expr: `101 × ${k}`,
        ans,
        explain: `101 × ${k} = (100 + 1) × ${k} = 100 × ${k} + ${k} = ${100 * k} + ${k} = ${ans}。运用乘法分配律。`,
      };
    },
    // 99 × k + k = 100 × k
    () => {
      const k = randInt(6, 9, rng);
      const ans = 100 * k;
      return {
        expr: `99 × ${k} + ${k}`,
        ans,
        explain: `99 × ${k} + ${k} = (99 + 1) × ${k} = 100 × ${k} = ${ans}。运用乘法分配律。`,
      };
    },
  ];

  const p = randPick(patterns, rng)();
  return {
    id: questionId('law', 4, { simplify: p.expr }),
    areaId: 'law', levelId: 4,
    type: 'simplifyMul',
    prompt: { text: '用简便方法计算：', display: `${p.expr} = ?` },
    inputType: 'fill',
    answer: p.ans,
    checker: 'number',
    explain: p.explain,
  };
}

// ===== 关卡 5：综合 =====

function genMixed(rng) {
  // 随机从3、4关类型中选，覆盖 levelId 为 5
  const q = randBool(0.5, rng) ? genAddSimplify(rng) : genMulSimplify(rng);
  return { ...q, levelId: 5 };
}

// ===== 导出 =====

const GENERATORS = [genIdentify, genFill, genAddSimplify, genMulSimplify, genMixed];

export function generate(level, rng = Math.random) {
  const idx = Math.max(0, Math.min(GENERATORS.length - 1, level - 1));
  return GENERATORS[idx](rng);
}

// ===== 辅助 =====

function shuffleFour(all, correct, rng) {
  const rest = all.filter((x) => x !== correct);
  // 随机取3个干扰项
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const picked = [correct, ...rest.slice(0, 3)];
  // 洗牌
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  return picked;
}
