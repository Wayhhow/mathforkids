/**
 * checker.js
 * 答案校验：按 question.checker 类型分发。
 * 纯函数，无副作用。
 */

/**
 * 校验用户答案是否正确。
 * @param {object} question  题目对象（含 answer, checker 字段）
 * @param {string|number|object} userAnswer 用户答案
 * @returns {{ correct: boolean, correctAnswer: * }}
 */
export function check(question, userAnswer) {
  const { answer, checker } = question;
  let correct = false;

  switch (checker) {
    case 'equal':
      // 字符串精确比较（去首尾空格）
      correct = String(userAnswer).trim() === String(answer).trim();
      break;

    case 'number':
      // 数值比较（兼容字符串输入）
      correct = Number(userAnswer) === Number(answer);
      break;

    case 'reading':
      // 中文读数比较：去空格、去"零"差异
      correct = normalizeReading(userAnswer) === normalizeReading(answer);
      break;

    case 'expression':
      // 表达式结构匹配：如 "b+a" 或 "b+c" 等价
      correct = normalizeExpression(userAnswer) === normalizeExpression(answer);
      break;

    case 'division':
      // 除法：{ quotient, remainder }
      correct =
        Number(userAnswer?.quotient) === Number(answer.quotient) &&
        Number(userAnswer?.remainder ?? 0) === Number(answer.remainder ?? 0);
      break;

    default:
      correct = String(userAnswer).trim() === String(answer).trim();
  }

  return { correct, correctAnswer: answer };
}

/** 归一化中文读数：去空格、统一"两"→"二" */
function normalizeReading(s) {
  return String(s)
    .replace(/\s+/g, '')
    .replace(/两/g, '二');
}

/** 归一化表达式：去空格、统一运算符号 */
function normalizeExpression(s) {
  return String(s)
    .replace(/\s+/g, '')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\+/g, '+');
}
