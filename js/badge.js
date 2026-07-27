/**
 * badge.js
 * 勋章判定规则表 + evaluate。纯函数：接收 state 返回结果，无副作用。
 *
 * 注意：streak10（连击高手）依赖 state.streak.correct（当前连对数），
 *   该值在答错时归 0。因此 evaluate 应在"每答一题后"与"关末"均调用一次，
 *   以确保连对 10 题的峰值不被漏判。
 *
 * 覆盖三科：数学 7 区域通关 + 语文识字掌握 + 英语单词掌握。
 */

import { TOTAL_CHARS } from './data/chineseChars.js';
import { ENGLISH_CATEGORIES } from './data/englishWords.js';

const LEVELS_PER_AREA = 5;
const MATH_AREAS = ['big', 'mul', 'law', 'div', 'decimal', 'teens', 'mental'];

// 英语总词汇量（去重）
const _ALL_EN_WORDS = ENGLISH_CATEGORIES.flatMap((c) => c.words);
const TOTAL_ENGLISH_WORDS = new Set(_ALL_EN_WORDS.map((w) => w.word)).size;

/** 检查某数学区域 5 关是否全部 passed */
export function areaCleared(s, areaId) {
  const area = s.progress[areaId];
  if (!area) return false;
  for (let i = 1; i <= LEVELS_PER_AREA; i++) {
    if (!area[i] || !area[i].passed) return false;
  }
  return true;
}

/** 语文已掌握字数 */
function chineseMasteredCount(s) {
  const c = s.progress?.chinese;
  return Array.isArray(c?.mastered) ? c.mastered.length : 0;
}

/** 英语已掌握词数 */
function englishMasteredCount(s) {
  const e = s.progress?.english;
  return Array.isArray(e?.mastered) ? e.mastered.length : 0;
}

function anyLevelPassed(s) {
  return Object.values(s.progress).some((area) =>
    typeof area === 'object' && area !== null &&
    Object.values(area).some((lv) => lv && typeof lv === 'object' && lv.passed)
  );
}

function anyThreeStars(s) {
  return Object.values(s.progress).some((area) =>
    typeof area === 'object' && area !== null &&
    Object.values(area).some((lv) => lv && typeof lv === 'object' && lv.stars >= 3)
  );
}

function allMathAreasCleared(s) {
  return MATH_AREAS.every((a) => areaCleared(s, a));
}

/** 三科达人：数学全通关 + 语文全掌握 + 英语全掌握 */
function allSubjectsMastered(s) {
  return allMathAreasCleared(s)
    && chineseMasteredCount(s) >= TOTAL_CHARS
    && englishMasteredCount(s) >= TOTAL_ENGLISH_WORDS;
}

export const BADGES = [
  // —— 通用成就 ——
  { id: 'first_pass', name: '初出茅庐', desc: '通过第一关', test: (s) => anyLevelPassed(s) },
  { id: 'perfect', name: '满分小达人', desc: '获得首个3星', test: (s) => anyThreeStars(s) },
  { id: 'streak10', name: '连击高手', desc: '连续答对10题', test: (s) => s.streak.correct >= 10 },
  { id: 'day5', name: '勤奋之星', desc: '连续5天练习', test: (s) => s.streak.day.best >= 5 },
  { id: 'q100', name: '百题斩', desc: '累计答对100题', test: (s) => s.totalCorrect >= 100 },

  // —— 数学区域通关 ——
  { id: 'area_big', name: '大数探索家', desc: '通关大数的认识', test: (s) => areaCleared(s, 'big') },
  { id: 'area_mul', name: '乘法骑士', desc: '通关乘法', test: (s) => areaCleared(s, 'mul') },
  { id: 'area_law', name: '运算律大师', desc: '通关运算律', test: (s) => areaCleared(s, 'law') },
  { id: 'area_div', name: '除法勇士', desc: '通关除法', test: (s) => areaCleared(s, 'div') },
  { id: 'area_decimal', name: '小数航海家', desc: '通关小数计算', test: (s) => areaCleared(s, 'decimal') },
  { id: 'area_teens', name: '速算高手', desc: '通关十几乘十几', test: (s) => areaCleared(s, 'teens') },
  { id: 'area_mental', name: '口算达人', desc: '通关口算训练', test: (s) => areaCleared(s, 'mental') },
  { id: 'all_math', name: '数学全能王', desc: '通关全部数学区域', test: (s) => allMathAreasCleared(s) },

  // —— 语文识字 ——
  { id: 'cn_50', name: '识字小达人', desc: '掌握50个生字', test: (s) => chineseMasteredCount(s) >= 50 },
  { id: 'cn_all', name: '识字大师', desc: '掌握全部生字', test: (s) => chineseMasteredCount(s) >= TOTAL_CHARS },

  // —— 英语单词 ——
  { id: 'en_50', name: '单词小能手', desc: '掌握50个单词', test: (s) => englishMasteredCount(s) >= 50 },
  { id: 'en_all', name: '词汇大师', desc: '掌握全部单词', test: (s) => englishMasteredCount(s) >= TOTAL_ENGLISH_WORDS },

  // —— 三科综合 ——
  { id: 'allthree', name: '三科全能', desc: '三科全部完成', test: (s) => allSubjectsMastered(s) },
];

/** 根据 id 查找勋章定义 */
export function getBadge(id) {
  return BADGES.find((b) => b.id === id) ?? null;
}

/**
 * 评估当前 state，返回"新获得"的 badgeId 列表（已拥有的不重复返回）。
 * @param {object} state
 * @returns {string[]} 新获得的 badgeId（按 BADGES 顺序）
 */
export function evaluate(state) {
  const owned = new Set(state.badges);
  const newly = [];
  for (const b of BADGES) {
    if (!owned.has(b.id)) {
      try {
        if (b.test(state)) newly.push(b.id);
      } catch (e) {
        // 单条规则异常不影响其他勋章判定
        console.warn(`[badge] rule ${b.id} error`, e);
      }
    }
  }
  return newly;
}
