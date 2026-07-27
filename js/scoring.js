/**
 * scoring.js
 * 计分 / 连击 / 星级 / 关末进度更新。
 * 纯函数：接收 state 返回 newState，无副作用，无 DOM/IO 依赖，便于单测。
 */

const BASE_POINT = 10;
const STREAK_BONUS_PER = 2;
const STREAK_BONUS_CAP = 20;

/** Date → YYYY-MM-DD（本地时区） */
function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** 判断 prev 是否是 today 的前一天（均为 YYYY-MM-DD） */
function isYesterday(prev, today) {
  const p = new Date(prev + 'T00:00:00');
  const t = new Date(today + 'T00:00:00');
  return (t - p) / 86400000 === 1;
}

/** 更新日连击：每日首答触发，连续则 +1，断则归 1 */
function updateDayStreak(day, today) {
  if (day.lastDate === today) return day;
  const count = day.lastDate && isYesterday(day.lastDate, today) ? day.count + 1 : 1;
  return { count, lastDate: today, best: Math.max(day.best, count) };
}

/**
 * 答题计分（每题调用）。
 * - 答对：基础 +10 分；连击加成（连对第 n 题加 (n-1)*2，封顶 +20，即连对 11 题及以上均 +20）
 * - 答错：连击归 0，不扣分
 * - 同步更新 current 连击、日连击、累计答题数
 *
 * @param {object} state
 * @param {{correct:boolean}} result
 * @param {Date|string} [now=new Date()] 可注入日期（Date 或 YYYY-MM-DD 字符串）便于测试
 * @returns {object} newState
 */
export function scoreAnswer(state, { correct }, now = new Date()) {
  const today = typeof now === 'string' ? now : toDateStr(now);
  const { points, streak, totalAnswered, totalCorrect } = state;

  const newCorrect = correct ? streak.correct + 1 : 0;
  const streakBonus = correct
    ? Math.min((newCorrect - 1) * STREAK_BONUS_PER, STREAK_BONUS_CAP)
    : 0;
  const gained = correct ? BASE_POINT + streakBonus : 0;

  return {
    ...state,
    points: points + gained,
    streak: {
      correct: newCorrect,
      day: updateDayStreak(streak.day, today),
    },
    totalAnswered: totalAnswered + 1,
    totalCorrect: totalCorrect + (correct ? 1 : 0),
  };
}

/**
 * 关末星级评定（10 题制）。
 * 全对 3 星 / 答对 9 题 2 星 / 答对 8 题 1 星（80% 通关线）/ 不足 8 题 0 星。
 * 非 10 题时按比例换算：>=100% 3星, >=90% 2星, >=80% 1星。
 *
 * @param {number} correctCount 答对题数
 * @param {number} [total=10] 总题数
 * @returns {0|1|2|3}
 */
export function starsOf(correctCount, total = 10) {
  if (total === 10) {
    if (correctCount >= 10) return 3;
    if (correctCount >= 9) return 2;
    if (correctCount >= 8) return 1;
    return 0;
  }
  const ratio = correctCount / total;
  if (ratio >= 1) return 3;
  if (ratio >= 0.9) return 2;
  if (ratio >= 0.8) return 1;
  return 0;
}

/**
 * 关末结算：更新对应关卡的进度。
 * 星级/最佳分取历史最大值，attempts +1，passed 在首次获得星级后置 true。
 *
 * @param {object} state
 * @param {string} areaId
 * @param {string|number} levelId
 * @param {number} stars 本次获得的星级
 * @param {number} score 本次得分
 * @returns {object} newState
 */
export function levelComplete(state, areaId, levelId, stars, score) {
  const area = state.progress[areaId] ?? {};
  const prev = area[levelId] ?? { stars: 0, bestScore: 0, passed: false, attempts: 0 };
  const next = {
    stars: Math.max(prev.stars, stars),
    bestScore: Math.max(prev.bestScore, score),
    passed: prev.passed || stars > 0,
    attempts: prev.attempts + 1,
  };
  return {
    ...state,
    progress: {
      ...state.progress,
      [areaId]: { ...area, [levelId]: next },
    },
  };
}
