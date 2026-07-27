/**
 * generators/mentalMath.js
 * 口算练习出题引擎。
 * 5 关递进：一位数加减/两位数加减一位/表内乘除/两位数加减两位/混合运算
 *
 * 纯函数，无副作用。
 */

import { randInt, randBool } from '../utils/random.js';
import { questionId } from '../utils/format.js';

// ===== 关卡 1：一位数加减法 =====

function genSingleDigit(rng) {
  const isAdd = randBool(0.5, rng);
  let a, b, answer, display;

  if (isAdd) {
    a = randInt(1, 9, rng);
    b = randInt(1, 9, rng);
    answer = a + b;
    display = `${a} + ${b}`;
  } else {
    a = randInt(1, 9, rng);
    b = randInt(1, a, rng); // 确保 a >= b
    answer = a - b;
    display = `${a} − ${b}`;
  }

  return {
    id: questionId('mental', 1, { a, b, op: isAdd ? '+' : '-' }),
    areaId: 'mental', levelId: 1,
    type: 'mental',
    prompt: {
      text: '口算：',
      display: `${display} = ?`,
    },
    inputType: 'fill',
    answer,
    checker: 'number',
    explain: `${display} = ${answer}。`,
  };
}

// ===== 关卡 2：两位数加减一位数 =====

function genTwoDigitOneDigit(rng) {
  const isAdd = randBool(0.5, rng);
  let a, b, answer, display;

  if (isAdd) {
    a = randInt(10, 99, rng);
    b = randInt(1, 9, rng);
    answer = a + b;
    display = `${a} + ${b}`;
  } else {
    a = randInt(10, 99, rng);
    b = randInt(1, 9, rng);
    answer = a - b;
    display = `${a} − ${b}`;
  }

  return {
    id: questionId('mental', 2, { a, b, op: isAdd ? '+' : '-' }),
    areaId: 'mental', levelId: 2,
    type: 'mental',
    prompt: {
      text: '口算：',
      display: `${display} = ?`,
    },
    inputType: 'fill',
    answer,
    checker: 'number',
    explain: `${display} = ${answer}。`,
  };
}

// ===== 关卡 3：表内乘除法 =====

function genMulTable(rng) {
  const isMul = randBool(0.5, rng);
  let a, b, answer, display;

  if (isMul) {
    a = randInt(2, 9, rng);
    b = randInt(2, 9, rng);
    answer = a * b;
    display = `${a} × ${b}`;
  } else {
    // 反推法：先定除数和商，再算被除数
    b = randInt(2, 9, rng);
    const q = randInt(2, 9, rng);
    a = b * q;
    answer = q;
    display = `${a} ÷ ${b}`;
  }

  return {
    id: questionId('mental', 3, { a, b, op: isMul ? '×' : '÷' }),
    areaId: 'mental', levelId: 3,
    type: 'mental',
    prompt: {
      text: '口算：',
      display: `${display} = ?`,
    },
    inputType: 'fill',
    answer,
    checker: 'number',
    explain: `${display} = ${answer}。`,
  };
}

// ===== 关卡 4：两位数加减两位数 =====

function genTwoDigitTwoDigit(rng) {
  const isAdd = randBool(0.5, rng);
  let a, b, answer, display;

  if (isAdd) {
    a = randInt(10, 99, rng);
    b = randInt(10, 99, rng);
    answer = a + b;
    display = `${a} + ${b}`;
  } else {
    a = randInt(10, 99, rng);
    b = randInt(10, a, rng); // 确保 a >= b
    answer = a - b;
    display = `${a} − ${b}`;
  }

  return {
    id: questionId('mental', 4, { a, b, op: isAdd ? '+' : '-' }),
    areaId: 'mental', levelId: 4,
    type: 'mental',
    prompt: {
      text: '口算：',
      display: `${display} = ?`,
    },
    inputType: 'fill',
    answer,
    checker: 'number',
    explain: `${display} = ${answer}。`,
  };
}

// ===== 关卡 5：混合运算 =====

function genMixed(rng) {
  const type = randInt(1, 4, rng);
  let expression, answer, explain;

  switch (type) {
    case 1: {
      // a + b × c（先乘后加）
      const a = randInt(1, 20, rng);
      const b = randInt(2, 9, rng);
      const c = randInt(2, 9, rng);
      const product = b * c;
      expression = `${a} + ${b} × ${c}`;
      answer = a + product;
      explain = `先算乘法：${b}×${c}=${product}，再算加法：${a}+${product}=${answer}。${expression} = ${answer}。`;
      break;
    }
    case 2: {
      // a ÷ b + c（先除后加）
      const b = randInt(2, 9, rng);
      const q = randInt(2, 9, rng);
      const a = b * q;
      const c = randInt(1, 20, rng);
      expression = `${a} ÷ ${b} + ${c}`;
      answer = q + c;
      explain = `先算除法：${a}÷${b}=${q}，再算加法：${q}+${c}=${answer}。${expression} = ${answer}。`;
      break;
    }
    case 3: {
      // a × b − c（先乘后减）
      const a = randInt(2, 9, rng);
      const b = randInt(2, 9, rng);
      const product = a * b;
      const c = randInt(1, product - 1, rng); // 确保结果为正
      expression = `${a} × ${b} − ${c}`;
      answer = product - c;
      explain = `先算乘法：${a}×${b}=${product}，再算减法：${product}−${c}=${answer}。${expression} = ${answer}。`;
      break;
    }
    default: {
      // a − b ÷ c（先除后减）
      const c = randInt(2, 9, rng);
      const q = randInt(2, 9, rng);
      const b = c * q;
      const a = randInt(q + 1, q + 50, rng); // 确保结果为正
      expression = `${a} − ${b} ÷ ${c}`;
      answer = a - q;
      explain = `先算除法：${b}÷${c}=${q}，再算减法：${a}−${q}=${answer}。${expression} = ${answer}。`;
      break;
    }
  }

  return {
    id: questionId('mental', 5, { expr: expression }),
    areaId: 'mental', levelId: 5,
    type: 'mental',
    prompt: {
      text: '口算：',
      display: `${expression} = ?`,
    },
    inputType: 'fill',
    answer,
    checker: 'number',
    explain,
  };
}

// ===== 导出 =====

const GENERATORS = [genSingleDigit, genTwoDigitOneDigit, genMulTable, genTwoDigitTwoDigit, genMixed];

export function generate(level, rng = Math.random) {
  const idx = Math.max(0, Math.min(GENERATORS.length - 1, level - 1));
  return GENERATORS[idx](rng);
}
