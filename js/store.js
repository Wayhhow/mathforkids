/**
 * store.js
 * 状态管理：localStorage 持久化 + 内存 state 镜像。
 * 核心错题逻辑用纯函数（接收 state 返回 newState），副作用（读写 localStorage、订阅通知）封装在统一接口。
 *
 * 单键：math_practice_v1
 */

import { fetchUserState, saveUserState, getUser } from './supabase.js';
import { evaluate } from './badge.js';

const STORAGE_KEY = 'math_practice_v1';
const SCHEMA_VERSION = 1;
const SAVE_DEBOUNCE_MS = 300;
const MISTAKES_QUOTA = 100;

// ===== Supabase 写入串行化 =====
// 多次 writeNow 触发的 saveUserState 若并行，后发先至会覆盖远端数据。
// 用 Promise 链保证按发起顺序串行执行。
let saveChain = Promise.resolve();

function enqueueRemoteSave(state) {
  saveChain = saveChain
    .then(() => getUser())
    .then((user) => (user ? saveUserState(user.id, state) : null))
    .catch((e) => console.warn('[store] remote save failed', e));
  return saveChain;
}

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
  s.totalAnswered = old.totalAnswered ?? 0;
  s.totalCorrect = old.totalCorrect ?? 0;
  // 一题一星：points 始终等于已答题数，丢弃旧的加分制积分
  s.points = s.totalAnswered;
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

      // 串行同步到 Supabase（避免并发 upsert 互相覆盖）
      enqueueRemoteSave(c);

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

/**
 * 合并数学区域进度：每关取 stars/bestScore/attempts 的 max，passed 取或。
 * 数学区域结构：{ [levelId]: { stars, bestScore, passed, attempts } }
 */
function mergeMathArea(baseArea, locArea) {
  const merged = { ...(baseArea && typeof baseArea === 'object' ? baseArea : {}) };
  if (!locArea || typeof locArea !== 'object') return merged;
  for (const lvId of Object.keys(locArea)) {
    const b = merged[lvId] ?? { stars: 0, bestScore: 0, passed: false, attempts: 0 };
    const l = locArea[lvId];
    if (!l || typeof l !== 'object') continue;
    merged[lvId] = {
      stars: Math.max(b.stars ?? 0, l.stars ?? 0),
      bestScore: Math.max(b.bestScore ?? 0, l.bestScore ?? 0),
      passed: (b.passed ?? false) || (l.passed ?? false),
      attempts: Math.max(b.attempts ?? 0, l.attempts ?? 0),
    };
  }
  return merged;
}

/**
 * 合并语文/英语进度：mastered 取并集，attempts/correct 取 max。
 * 结构：{ mastered: [], attempts, correct }
 */
function mergeSubjectProgress(baseArea, locArea) {
  const base = baseArea && typeof baseArea === 'object' ? baseArea : { mastered: [], attempts: 0, correct: 0 };
  const loc = locArea && typeof locArea === 'object' ? locArea : { mastered: [], attempts: 0, correct: 0 };
  const baseSet = new Set(Array.isArray(base.mastered) ? base.mastered : []);
  const locSet = new Set(Array.isArray(loc.mastered) ? loc.mastered : []);
  return {
    mastered: [...new Set([...baseSet, ...locSet])],
    attempts: Math.max(base.attempts ?? 0, loc.attempts ?? 0),
    correct: Math.max(base.correct ?? 0, loc.correct ?? 0),
  };
}

/**
 * 合并整个 progress 对象（数学区域 + 语文 + 英语）。
 */
function mergeProgress(baseProg, locProg) {
  const base = (baseProg && typeof baseProg === 'object') ? { ...baseProg } : {};
  const loc = (locProg && typeof locProg === 'object') ? locProg : {};
  const result = { ...base };
  for (const areaId of Object.keys(loc)) {
    const locArea = loc[areaId];
    if (!locArea || typeof locArea !== 'object') continue;
    if (areaId === 'chinese' || areaId === 'english') {
      result[areaId] = mergeSubjectProgress(base[areaId], locArea);
    } else {
      result[areaId] = mergeMathArea(base[areaId], locArea);
    }
  }
  return result;
}

/**
 * 合并错题列表：按 id 去重，同 id 取较新 ts / max retries / mastered 取或。
 */
function mergeMistakes(baseList, locList) {
  const byId = new Map();
  const base = Array.isArray(baseList) ? baseList : [];
  const loc = Array.isArray(locList) ? locList : [];
  for (const m of base) byId.set(m.id, m);
  for (const m of loc) {
    const existing = byId.get(m.id);
    if (!existing) {
      byId.set(m.id, m);
    } else {
      byId.set(m.id, {
        ...existing,
        ts: Math.max(existing.ts ?? 0, m.ts ?? 0),
        retries: Math.max(existing.retries ?? 0, m.retries ?? 0),
        mastered: (existing.mastered ?? false) || (m.mastered ?? false),
      });
    }
  }
  return [...byId.values()];
}

/**
 * 合并 local 与 remote state，字段级取 max / 并集，确保不丢数据。
 * 解决 initStoreWithSupabase 中 remote 旧数据覆盖 local 新数据的问题。
 */
function mergeStates(localRaw, remoteRaw) {
  if (!localRaw) return migrate(remoteRaw);
  if (!remoteRaw) return migrate(localRaw);
  const base = migrate(remoteRaw);
  const loc = migrate(localRaw);
  return {
    ...base,
    points: Math.max(base.points ?? 0, loc.points ?? 0),
    totalAnswered: Math.max(base.totalAnswered ?? 0, loc.totalAnswered ?? 0),
    totalCorrect: Math.max(base.totalCorrect ?? 0, loc.totalCorrect ?? 0),
    streak: {
      correct: loc.streak.correct,
      day: {
        count: loc.streak.day.count,
        lastDate: loc.streak.day.lastDate,
        best: Math.max(base.streak.day.best ?? 0, loc.streak.day.best ?? 0),
      },
    },
    progress: mergeProgress(base.progress, loc.progress),
    badges: [...new Set([...(base.badges ?? []), ...(loc.badges ?? [])])],
    mistakes: mergeMistakes(base.mistakes ?? [], loc.mistakes ?? []),
    settings: loc.settings,
  };
}

export async function initStoreWithSupabase() {
  const user = await getUser();
  if (user) {
    const remoteState = await fetchUserState(user.id);
    const localState = loadFromLocal();
    if (remoteState && localState) {
      // 两端都有有效数据：字段级合并，不丢数据
      currentState = mergeStates(localState, remoteState);
    } else if (remoteState) {
      currentState = migrate(remoteState);
    } else {
      currentState = localState ?? defaultState();
    }

    // 勋章自愈：基于持久化进度补回历史因竞态丢失的勋章
    // 注意：streak10 等依赖瞬时值的勋章无法自愈，但若曾获得应在 badges 数组中
    const healed = evaluate(currentState);
    if (healed.length > 0) {
      currentState = {
        ...currentState,
        badges: [...currentState.badges, ...healed],
      };
      console.warn('[store] 自愈补充勋章:', healed);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(currentState));
    // 合并后回写 remote，保持两端一致（串行化，避免与后续 save 竞态）
    if (remoteState && localState) {
      enqueueRemoteSave(currentState);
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
