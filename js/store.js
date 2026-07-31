/**
 * store.js
 * 状态管理：localStorage 持久化 + 内存 state 镜像。
 * 核心错题逻辑用纯函数（接收 state 返回 newState），副作用（读写 localStorage、订阅通知）封装在统一接口。
 *
 * 单键：math_practice_v1
 */

import { fetchUserState, saveUserState, getUser } from './supabase.js';

const STORAGE_KEY = 'math_practice_v1';
const SCHEMA_VERSION = 1;
const SAVE_DEBOUNCE_MS = 300;
const MISTAKES_QUOTA = 100;

/** 创建全新默认 state */
export function defaultState() {
  return {
    version: SCHEMA_VERSION,
    points: 0,
    streak: { correct: 0, day: { count: 0, lastDate: '', best: 0 } },
    progress: {
      chinese: { mastered: [], attempts: 0, correct: 0 },
      english: { mastered: [], attempts: 0, correct: 0 },
    },
    mistakes: [],
    badges: [],
    totalAnswered: 0,
    totalCorrect: 0,
    settings: { sound: true, restReminder: true },
  };
}

/**
 * 规范化英语模块进度：补齐缺失子字段。
 * 增量式补充，不影响其它模块（如 chinese）的进度字段。
 */
function normalizeEnglishProgress(en) {
  if (!en || typeof en !== 'object') return { mastered: [], attempts: 0, correct: 0 };
  return {
    mastered: Array.isArray(en.mastered) ? en.mastered : [],
    attempts: typeof en.attempts === 'number' ? en.attempts : 0,
    correct: typeof en.correct === 'number' ? en.correct : 0,
  };
}

/**
 * Schema 迁移：按版本号逐步升级旧数据，并补齐缺失字段。
 * 当前版本为 1，主要做"字段补齐"：把任意旧结构归一化为完整 v1。
 */
export function migrate(old) {
  if (!old || typeof old !== 'object') return defaultState();
  const def = defaultState();
  const s = { ...def, ...old };
  s.version = SCHEMA_VERSION;
  s.streak = {
    correct: old.streak?.correct ?? def.streak.correct,
    day: {
      count: old.streak?.day?.count ?? 0,
      lastDate: old.streak?.day?.lastDate ?? '',
      best: old.streak?.day?.best ?? 0,
    },
  };
  s.progress = old.progress && typeof old.progress === 'object' ? { ...old.progress } : {};
  // 补齐识字进度（chinese 模块）
  if (!s.progress.chinese || typeof s.progress.chinese !== 'object') {
    s.progress.chinese = { mastered: [], attempts: 0, correct: 0 };
  } else {
    s.progress.chinese = {
      mastered: Array.isArray(s.progress.chinese.mastered) ? s.progress.chinese.mastered : [],
      attempts: s.progress.chinese.attempts ?? 0,
      correct: s.progress.chinese.correct ?? 0,
    };
  }
  // 补齐英语单词进度（english 模块）
  s.progress.english = normalizeEnglishProgress(s.progress.english);
  s.mistakes = Array.isArray(old.mistakes) ? old.mistakes.map(normalizeMistake) : [];
  s.badges = Array.isArray(old.badges) ? old.badges : [];
  s.settings = { ...def.settings, ...(old.settings ?? {}) };
  s.points = old.points ?? 0;
  s.totalAnswered = old.totalAnswered ?? 0;
  s.totalCorrect = old.totalCorrect ?? 0;
  return s;
}

// ===== 订阅 =====
const listeners = new Set();

/** 订阅 state 变更，返回取消订阅函数 */
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify(state) {
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch (e) {
      // 单个 listener 异常不影响其他订阅者
      console.warn('[store] listener error', e);
    }
  });
}

// ===== 持久化 =====
let saveTimer = null;
let pendingState = null;

/**
 * 防御性写入：配额超限时优先丢弃已掌握错题，逐步缩减直至成功。
 * 全程 try/catch，永不抛出。
 */
function writeNow(state) {
  const nonMastered = state.mistakes.filter((m) => !m.mastered);
  const candidates = [
    state,
    { ...state, mistakes: nonMastered },
    { ...state, mistakes: nonMastered.slice(0, 50) },
    { ...state, mistakes: nonMastered.slice(0, 20) },
    { ...state, mistakes: nonMastered.slice(0, 5) },
    { ...state, mistakes: [] },
  ];
  for (const c of candidates) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(c));

      // 异步同步到 Supabase
      getUser().then(user => {
        if (user) {
          saveUserState(user.id, c);
        }
      });

      return true;
    } catch (e) {
      // 配额超限，尝试下一个更小的候选
    }
  }
  console.warn('[store] 持久化失败：所有缩减尝试均超限');
  return false;
}

/**
 * 保存 state（debounce 300ms），同时通知订阅者。
 * @param {object} state 新 state（应通过纯函数 immutable 更新后传入）
 */
export function save(state) {
  currentState = state;
  pendingState = state;
  notify(state);
  if (saveTimer !== null) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (pendingState) writeNow(pendingState);
  }, SAVE_DEBOUNCE_MS);
}

/** 立即刷盘（用于关末、页面卸载等关键节点） */
export function flush() {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (pendingState) writeNow(pendingState);
}

let currentState = null;

export async function initStoreWithSupabase() {
  const user = await getUser();
  if (user) {
    const remoteState = await fetchUserState(user.id);
    if (remoteState) {
      currentState = migrate(remoteState);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
    } else {
      currentState = loadFromLocal();
    }
  } else {
    currentState = loadFromLocal();
  }
}

/** 从 localStorage 读取并迁移；失败返回默认 state */
function loadFromLocal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return migrate(JSON.parse(raw));
  } catch (e) {
    console.warn('[store] 读取失败，使用默认 state', e);
    return defaultState();
  }
}

export function load() {
  if (currentState) return currentState;
  return loadFromLocal();
}

// ===== 错题操作（纯函数：接收 state 返回 newState） =====

function normalizeMistake(m) {
  return {
    id: m.id ?? genId(),
    areaId: m.areaId,
    levelId: m.levelId,
    question: m.question,
    userAnswer: m.userAnswer,
    correctAnswer: m.correctAnswer,
    ts: m.ts ?? Date.now(),
    retries: m.retries ?? 0,
    mastered: m.mastered ?? false,
  };
}

function genId() {
  return 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
}

/** 配额管理：超限时优先丢弃已掌握错题，其次丢弃最旧未掌握 */
function trimToQuota(list) {
  if (list.length <= MISTAKES_QUOTA) return list;
  const sorted = [...list].sort((a, b) => b.ts - a.ts); // 新 → 旧
  const notMastered = sorted.filter((m) => !m.mastered);
  const mastered = sorted.filter((m) => m.mastered);
  const kept = notMastered.slice(0, MISTAKES_QUOTA);
  if (kept.length < MISTAKES_QUOTA) {
    kept.push(...mastered.slice(0, MISTAKES_QUOTA - kept.length));
  }
  return kept;
}

/**
 * 添加错题。同 id 已存在则更新（再次答错 → 重新标记未掌握）。
 * id 建议由调用方按题目内容生成稳定值，以实现"同题去重"。
 */
export function addMistake(state, mistake) {
  const m = normalizeMistake(mistake);
  const existing = state.mistakes.find((x) => x.id === m.id);
  let next;
  if (existing) {
    next = state.mistakes.map((x) =>
      x.id === m.id
        ? { ...x, userAnswer: m.userAnswer, correctAnswer: m.correctAnswer, ts: m.ts, mastered: false }
        : x
    );
  } else {
    next = trimToQuota([m, ...state.mistakes]);
  }
  return { ...state, mistakes: next };
}

/** 增加错题的重练次数 */
export function incRetry(state, id) {
  return {
    ...state,
    mistakes: state.mistakes.map((m) =>
      m.id === id ? { ...m, retries: m.retries + 1 } : m
    ),
  };
}

/** 标记错题为已掌握（软删除：不再出现在重练列表，但仍保留可清理） */
export function markMastered(state, id) {
  return {
    ...state,
    mistakes: state.mistakes.map((m) =>
      m.id === id ? { ...m, mastered: true } : m
    ),
  };
}

/** 清理所有已掌握错题（释放存储） */
export function purgeMastered(state) {
  return { ...state, mistakes: state.mistakes.filter((m) => !m.mastered) };
}

/** 返回未掌握错题列表（重练用） */
export function retryList(state) {
  return state.mistakes.filter((m) => !m.mastered);
}
