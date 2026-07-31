import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

let supabase = null;
let initPromise = null;

/**
 * 异步初始化 Supabase 客户端。
 * 使用动态 import，CDN 加载失败时自动降级为 null（纯本地模式）。
 */
async function initSupabase() {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
    try {
      const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm');
      supabase = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      return supabase;
    } catch (e) {
      console.warn('Supabase CDN load failed, running in local-only mode:', e.message);
      supabase = null;
      return null;
    }
  })();
  return initPromise;
}

export async function ensureSupabase() {
  await initSupabase();
  return supabase;
}

export function isSupabaseConfigured() {
  return supabase !== null;
}

export async function login(email, password) {
  await ensureSupabase();
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (error) throw error;
  return data;
}

export async function logout() {
  await ensureSupabase();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function getSession() {
  await ensureSupabase();
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) return null;
  return data.session;
}

export async function getUser() {
  await ensureSupabase();
  if (!supabase) return null;
  const { data: { user } } = await supabase.auth.getUser();
  return user;
}

/**
 * 获取当前用户的应用状态（如分数、错题本等）
 */
export async function fetchUserState(userId) {
  await ensureSupabase();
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
  await ensureSupabase();
  if (!supabase) return;
  const { error } = await supabase
    .from('user_state')
    .upsert({ user_id: userId, state }, { onConflict: 'user_id' });
  if (error) {
    console.error('Save user state error:', error);
  }
}

/**
 * 插入做题记录
 */
export async function saveQuizRecord(record) {
  await ensureSupabase();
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

  const { error } = await supabase
    .from('quiz_records')
    .insert([recordToSave]);

  if (error) {
    console.error('Save quiz record error:', error);
  }
}
