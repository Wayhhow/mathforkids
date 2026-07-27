/**
 * generators/bigNumber.js
 * 大数的认识出题引擎（北师大版四年级上册第一单元）。
 * 5 关递进：读写/读写含0/比较/改写/四舍五入
 *
 * 纯函数，无副作用。
 */

import { randInt, randPick, randBool } from '../utils/random.js';
import { readNumber } from '../numberRead.js';
import { questionId } from '../utils/format.js';

// ===== 关卡配置 =====

const LEVEL_CONFIG = [
  { type: 'readWan',     desc: '万以内数的读法' },
  { type: 'readYi',      desc: '亿以内含0的读法' },
  { type: 'compare',     desc: '大数比较大小' },
  { type: 'rewrite',     desc: '大数改写（万/亿）' },
  { type: 'round',       desc: '四舍五入' },
];

// ===== 关卡 1：万以内读法 =====

function genReadWan(rng) {
  // 5位数，万级，控制0的位置
  const patterns = [
    () => randInt(10000, 19999, rng),          // 万级无0
    () => randInt(10001, 10099, rng) * 1,       // 中间有0：如 10050
    () => { const a = randInt(1, 9, rng); const b = randInt(0, 9, rng); return a * 10000 + b * 100; }, // 如 30500
    () => { const a = randInt(1, 9, rng); return a * 10000 + randInt(100, 999, rng); }, // 如 51234
  ];
  const num = randPick(patterns, rng)();
  const answer = readNumber(num);

  // 干扰项：常见错误
  const distractors = new Set([answer]);
  // 漏零版
  const noZero = answer.replace(/零/g, '');
  if (noZero !== answer) distractors.add(noZero);
  // 多零版
  distractors.add(answer.replace('零', '零零'));
  // 随机干扰
  while (distractors.size < 4) {
    distractors.add(readNumber(randInt(10000, 99999, rng)));
  }

  const options = shuffleOptions([...distractors], answer, rng);

  return {
    id: questionId('big', 1, { read: num }),
    areaId: 'big', levelId: 1,
    type: 'readWan',
    prompt: { text: `读出下面的数：`, display: formatDisplay(num) },
    inputType: 'choice',
    options,
    answer,
    checker: 'reading',
    explain: `分级：${formatDisplay(num)}，读作"${answer}"。注意0的读法。`,
  };
}

// ===== 关卡 2：亿以内含0读法 =====

function genReadYi(rng) {
  // 6~9位数，含0
  const patterns = [
    () => { const a = randInt(1, 9, rng); const b = randInt(0, 9, rng); return a * 10000000 + b * 10000 + randInt(100, 999, rng); }, // 如 30500123
    () => { const a = randInt(1, 9, rng); return a * 1000000 + randInt(100, 999, rng); }, // 如 5000123
    () => { const a = randInt(1, 9, rng); const b = randInt(1, 9, rng); return a * 10000000 + b * 100 + randInt(0, 9, rng); }, // 如 3007006
    () => randInt(100000, 999999, rng), // 6位数
    () => { const a = randInt(1, 9, rng); const b = randInt(1, 9, rng); return a * 100000000 + b; }, // 如 100000008
  ];
  const num = randPick(patterns, rng)();
  const answer = readNumber(num);

  const distractors = new Set([answer]);
  const noZero = answer.replace(/零/g, '');
  if (noZero !== answer) distractors.add(noZero);
  while (distractors.size < 4) {
    distractors.add(readNumber(randInt(100000, 999999999, rng)));
  }

  const options = shuffleOptions([...distractors], answer, rng);

  return {
    id: questionId('big', 2, { read: num }),
    areaId: 'big', levelId: 2,
    type: 'readYi',
    prompt: { text: `读出下面的数：`, display: formatDisplay(num) },
    inputType: 'choice',
    options,
    answer,
    checker: 'reading',
    explain: `分级后读数：${formatDisplay(num)}，读作"${answer}"。级末尾0不读，中间连续0只读一个"零"。`,
  };
}

// ===== 关卡 3：比较大小 =====

function genCompare(rng) {
  const sameDigits = randBool(0.5, rng); // 一半同位数比较

  let a, b;
  if (sameDigits) {
    // 同位数（6~8位）
    const digits = randInt(6, 8, rng);
    do {
      a = randInt(Math.pow(10, digits - 1), Math.pow(10, digits) - 1, rng);
      b = randInt(Math.pow(10, digits - 1), Math.pow(10, digits) - 1, rng);
    } while (a === b);
  } else {
    // 异位数
    const da = randInt(5, 8, rng);
    const db = randInt(5, 8, rng);
    a = randInt(Math.pow(10, da - 1), Math.pow(10, da) - 1, rng);
    b = randInt(Math.pow(10, db - 1), Math.pow(10, db) - 1, rng);
  }

  // 确保 a ≠ b
  if (a === b) b = a + 1;

  const answer = a > b ? '>' : a < b ? '<' : '=';

  return {
    id: questionId('big', 3, { cmp: [a, b] }),
    areaId: 'big', levelId: 3,
    type: 'compare',
    prompt: { text: `比较大小：`, display: `${formatDisplay(a)}  ☐  ${formatDisplay(b)}` },
    inputType: 'choice',
    options: ['>', '<', '='],
    answer,
    checker: 'equal',
    explain: `位数不同时位数多的更大；位数相同时从高位起逐位比较。${formatDisplay(a)} ${answer} ${formatDisplay(b)}。`,
  };
}

// ===== 关卡 4：改写（万/亿）=====

function genRewrite(rng) {
  const useYi = randBool(0.3, rng);

  if (useYi) {
    // 改写成"亿"
    const base = randInt(1, 99, rng);
    const num = base * 100000000;
    const answer = `${base}亿`;

    const distractors = new Set([answer]);
    distractors.add(`${base}万`);
    distractors.add(`${base * 10000}亿`);
    distractors.add(`${base * 10}亿`);

    return {
      id: questionId('big', 4, { rewrite: num }),
      areaId: 'big', levelId: 4,
      type: 'rewrite',
      prompt: { text: `把下面的数改写成以"亿"为单位的数：`, display: formatDisplay(num) },
      inputType: 'choice',
      options: shuffleOptions([...distractors], answer, rng),
      answer,
      checker: 'equal',
      explain: `去掉末尾8个0，加上"亿"字。${formatDisplay(num)} = ${answer}。`,
    };
  }

  // 改写成"万"
  const base = randInt(1, 9999, rng);
  const num = base * 10000;
  const answer = `${base}万`;

  const distractors = new Set([answer]);
  distractors.add(`${base}亿`);
  distractors.add(`${base * 10}万`);
  distractors.add(String(num));

  return {
    id: questionId('big', 4, { rewrite: num }),
    areaId: 'big', levelId: 4,
    type: 'rewrite',
    prompt: { text: `把下面的数改写成以"万"为单位的数：`, display: formatDisplay(num) },
    inputType: 'choice',
    options: shuffleOptions([...distractors], answer, rng),
    answer,
    checker: 'equal',
    explain: `去掉末尾4个0，加上"万"字。${formatDisplay(num)} = ${answer}。`,
  };
}

// ===== 关卡 5：四舍五入 =====

function genRound(rng) {
  const toWan = randBool(0.6, rng);

  if (toWan) {
    // 四舍五入到万位
    const num = randInt(100000, 9999999, rng);
    const rounded = Math.round(num / 10000) * 10000;
    const answer = `${Math.round(num / 10000)}万`;

    const distractors = new Set([answer]);
    distractors.add(`${Math.floor(num / 10000)}万`); // 四舍（偏小）
    distractors.add(`${Math.ceil(num / 10000)}万`); // 五入（偏大）

    return {
      id: questionId('big', 5, { round: num, to: 'wan' }),
      areaId: 'big', levelId: 5,
      type: 'round',
      prompt: { text: `用四舍五入法把下面的数省略万位后面的尾数：`, display: formatDisplay(num) },
      inputType: 'choice',
      options: shuffleOptions([...distractors], answer, rng),
      answer,
      checker: 'equal',
      explain: `看千位（${Math.floor(num / 1000) % 10}），${Math.floor(num / 1000) % 10 >= 5 ? '≥5进一' : '<5舍去'}，约等于 ${answer}。`,
    };
  }

  // 四舍五入到亿位
  const num = randInt(100000000, 9999999999, rng);
  const answer = `${Math.round(num / 100000000)}亿`;

  const distractors = new Set([answer]);
  distractors.add(`${Math.floor(num / 100000000)}亿`);
  distractors.add(`${Math.ceil(num / 100000000)}亿`);

  return {
    id: questionId('big', 5, { round: num, to: 'yi' }),
    areaId: 'big', levelId: 5,
    type: 'round',
    prompt: { text: `用四舍五入法把下面的数省略亿位后面的尾数：`, display: formatDisplay(num) },
    inputType: 'choice',
    options: shuffleOptions([...distractors], answer, rng),
    answer,
    checker: 'equal',
    explain: `看千万位，${Math.floor(num / 10000000) % 10 >= 5 ? '≥5进一' : '<5舍去'}，约等于 ${answer}。`,
  };
}

// ===== 导出 =====

const GENERATORS = [genReadWan, genReadYi, genCompare, genRewrite, genRound];

/**
 * 生成大数的认识题目。
 * @param {number} level 1~5
 * @param {Function} rng 随机数生成器
 * @returns {object} Question
 */
export function generate(level, rng = Math.random) {
  const idx = Math.max(0, Math.min(GENERATORS.length - 1, level - 1));
  return GENERATORS[idx](rng);
}

// ===== 辅助 =====

/** 数字按4位分级显示：1234567 → "123,4567" → 分级用空格：123 4567 */
function formatDisplay(num) {
  return String(num).replace(/\B(?=(\d{4})+(?!\d))/g, ',');
}

/** 打乱选项，返回4个选项（含正确答案） */
function shuffleOptions(arr, correct, rng) {
  const unique = [...new Set(arr)];
  // 确保正确答案在内
  if (!unique.includes(correct)) unique.unshift(correct);
  // 取前4个（含正确答案）
  const picked = unique.slice(0, 4);
  if (!picked.includes(correct)) picked[0] = correct;
  // 洗牌
  for (let i = picked.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [picked[i], picked[j]] = [picked[j], picked[i]];
  }
  return picked;
}
