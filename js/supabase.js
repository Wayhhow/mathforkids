import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

let supabase = null;

if (SUPABASE_URL && SUPABASE_ANON_KEY) {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

export function isSupabaseConfigured() {
  return supabase !== null;
}

export async function login(email, password) {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function logout() {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function getSession() {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) return null;
  return data.session;
}

export async function getUser() {
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/**
 * 获取当前用户的应用状态（如分数、错题本等）
 */
export async function fetchUserState(userId) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_state')
    .select('state')
    .eq('user_id', userId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // 找不到记录
      return null;
    }
    console.error('Fetch user state error:', error);
    return null;
  }
  return data.state;
}

/**
 * 保存当前用户的应用状态
 */
export async function saveUserState(userId, state) {
  if (!supabase) return;
  await withRetry(
    async () => {
      const { error } = await supabase
        .from('user_state')
        .upsert(
          { user_id: userId, state, updated_at: new Date().toISOString() },
          { onConflict: 'user_id' }
        );
      if (error) throw error;
    },
    'Save user state'
  );
}

/**
 * 插入做题记录
 */
export async function saveQuizRecord(record) {
  if (!supabase) return;
  const user = await getUser();
  if (!user) return;

  const recordToSave = {
    user_id: user.id,
    subject: record.subject,     // 'math', 'chinese', 'english'
    level_id: record.levelId,    // 关卡号或类型
    score: record.score,         // 获得分数
    correct_count: record.correctCount, // 答对数
    total_count: record.totalCount,     // 总数
    details: record.details,     // 错题详情等额外信息
    created_at: new Date().toISOString()
  };

  await withRetry(
    async () => {
      const { error } = await supabase
        .from('quiz_records')
        .insert([recordToSave]);
      if (error) throw error;
    },
    'Save quiz record'
  );
}

// ===== 同步可靠性：重试 + 失败提示 =====

const MAX_RETRIES = 2;
const RETRY_BASE_MS = 500;

/**
 * 指数退避重试封装。最多 MAX_RETRIES 次重试（共 MAX_RETRIES+1 次尝试）。
 * 最终失败时通过 toast 提示用户，避免静默丢数据。
 */
async function withRetry(fn, label) {
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (e) {
      if (attempt === MAX_RETRIES) {
        console.error(`${label} failed after ${MAX_RETRIES + 1} attempts:`, e);
        notifySyncFailure();
        return null;
      }
      await new Promise((r) => setTimeout(r, RETRY_BASE_MS * Math.pow(2, attempt)));
    }
  }
}

/**
 * 同步失败的非阻塞提示（不依赖框架，直接操作 toast-root）。
 */
function notifySyncFailure() {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const toast = document.createElement('div');
  toast.className = 'toast info';
  toast.textContent = '⚠️ 数据同步失败，请检查网络后刷新页面';
  toast.style.pointerEvents = 'auto';
  root.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}
