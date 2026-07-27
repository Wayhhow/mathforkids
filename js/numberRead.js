/**
 * numberRead.js
 * 数字 → 中文读法（北师大版规则）。
 * 纯函数，无副作用，100% 可测试。
 *
 * 规则：
 * 1. 分级（个/万/亿），每 4 位一段
 * 2. 每级末尾的 0 不读
 * 3. 中间连续 0 只读一个"零"
 * 4. 整级为 0 不读级名
 * 5. 级间千位为 0 需用"零"衔接
 */

const DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
const PLACE = ['', '十', '百', '千'];
const LEVEL = ['', '万', '亿'];

/**
 * 读一个 0~9999 的 4 位段（不含级名）。
 * 处理段内 0 的规则：末尾 0 不读，中间连续 0 只读一个"零"。
 */
function readGroup(n) {
  if (n === 0) return '';
  const d = [
    Math.floor(n / 1000) % 10,
    Math.floor(n / 100) % 10,
    Math.floor(n / 10) % 10,
    n % 10,
  ];

  let s = '';
  let zeroPending = false; // 标记前面是否有未处理的 0

  for (let i = 0; i < 4; i++) {
    if (d[i] === 0) {
      zeroPending = true;
    } else {
      // 前面有 0 且已有输出 → 补"零"
      if (zeroPending && s) s += '零';
      zeroPending = false;
      s += DIGITS[d[i]] + PLACE[3 - i];
    }
  }

  // "一十" 在段首可省略"一"（如 10→"十" 而非"一十"）
  // 但仅当这是最高有效位时；此处统一处理末位为十的情况
  if (s === '一十') s = '十';

  return s;
}

/**
 * 将非负整数转为中文读法。
 * @param {number} num 0 ~ 999999999999（千亿级以内）
 * @returns {string} 中文读法，如 "一千零二十万零三百四十"
 */
export function readNumber(num) {
  if (num === 0) return '零';
  if (num < 0) return '负' + readNumber(-num);

  // 从低到高每 4 位一段
  const groups = [];
  let n = num;
  do {
    groups.push(n % 10000);
    n = Math.floor(n / 10000);
  } while (n > 0);

  let result = '';

  for (let i = groups.length - 1; i >= 0; i--) {
    const g = groups[i];
    const level = LEVEL[i];

    if (g === 0) continue; // 整段为 0，跳过（不读级名）

    let part = readGroup(g);

    // 级间衔接：前段已读 且 本段千位为 0 → 补"零"
    if (result && g < 1000) {
      part = '零' + part;
    }

    result += part + level;
  }

  return result || '零';
}
