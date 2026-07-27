/**
 * audio.js
 * 音效管理器（副作用层，不含业务规则）。
 * - 音效映射 {correct,wrong,levelup,click,badge} → ./assets/audio/*.wav
 * - 懒加载 Audio 对象缓存（首次播放才创建）
 * - 首屏交互 unlock() 绕过浏览器自动播放策略
 * - 可静音；播放前读取 settings.sound（由外部注入，避免与 store 循环依赖）
 */

const AUDIO_BASE = './assets/audio/';
const SOUND_MAP = {
  correct: 'correct.wav',
  wrong: 'wrong.wav',
  levelup: 'levelup.wav',
  click: 'click.wav',
  badge: 'badge.wav',
};

const cache = new Map();
let muted = false;
let unlocked = false;
// 设置来源：默认始终开启；由 main.js 调用 configure 注入 () => state.settings
let settingsGetter = () => ({ sound: true });

/** 注入配置：settingsGetter 返回当前 settings 对象 */
export function configure({ settingsGetter: getter } = {}) {
  if (typeof getter === 'function') settingsGetter = getter;
}

/** 懒加载并缓存 Audio 实例 */
function getAudio(name) {
  if (!SOUND_MAP[name]) return null;
  if (cache.has(name)) return cache.get(name);
  const a = new Audio(AUDIO_BASE + SOUND_MAP[name]);
  a.preload = 'none';
  cache.set(name, a);
  return a;
}

/**
 * 播放音效。读取 settings.sound 决定是否播放。
 * @param {string} name correct|wrong|levelup|click|badge
 */
export function play(name) {
  if (muted) return;
  const settings = settingsGetter() ?? {};
  if (settings.sound === false) return;
  const a = getAudio(name);
  if (!a) return;
  a.currentTime = 0;
  const p = a.play();
  if (p && typeof p.catch === 'function') {
    p.catch(() => { /* 自动播放被拦截，忽略 */ });
  }
}

/**
 * 首屏交互解锁：浏览器策略要求用户手势后才能播放。
 * 应在首次 pointerdown / keydown 时调用一次（由 main.js 绑定）。
 */
export function unlock() {
  if (unlocked) return;
  unlocked = true;
  const a = getAudio('click');
  if (!a) return;
  // 用静音片段激活播放通道
  a.muted = true;
  const p = a.play();
  if (p && typeof p.catch === 'function') p.catch(() => {});
  a.muted = false;
}

/** 手动静音/取消静音（独立于 settings.sound，优先级更高） */
export function setMuted(flag) {
  muted = !!flag;
}

export function isMuted() {
  return muted;
}

export function isUnlocked() {
  return unlocked;
}
