/**
 * format.js
 * 数字格式化工具：千分位、左填充、生成稳定 id。
 */

/** 1234567 → "1,234,567" */
export function formatNumber(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** 5, 3, '0' → "005" */
export function padLeft(val, len, char = '0') {
  return String(val).padStart(len, char);
}

/**
 * 根据题目内容生成稳定 id（同题去重用）。
 * 拼接关键信息后做简单 hash → base36。
 */
export function questionId(areaId, levelId, payload) {
  const raw = `${areaId}-${levelId}-${JSON.stringify(payload)}`;
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = ((hash << 5) - hash + raw.charCodeAt(i)) | 0;
  }
  return 'q_' + Math.abs(hash).toString(36);
}
