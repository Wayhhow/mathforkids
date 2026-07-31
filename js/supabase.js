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
