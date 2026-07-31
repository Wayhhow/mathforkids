// ==========================================================================
// main.js — 应用入口
// 职责：初始化路由、注册视图、解锁音频、启动休息计时器
// ==========================================================================

import { startRouter, registerView, navigate, setBeforeEnter } from './router.js';
import * as audio from './audio.js';
import { restTimer } from './timer.js';
import * as store from './store.js';
import { renderHomeView } from './views/home.js';
import { renderLevelView } from './views/level.js';
import { renderChineseView } from './views/chinese.js';
import { renderEnglishView } from './views/english.js';
import { renderMistakeBookView } from './views/mistakeBook.js';
import { renderRewardsView } from './views/rewards.js';
import { renderLoginView } from './views/login.js';
import { getSession, isSupabaseConfigured } from './supabase.js';

// ---- 注册视图 ----
registerView('home', () => renderHomeView());
registerView('login', () => renderLoginView());
registerView('level', (params) => renderLevelView(params));
registerView('chinese', () => renderChineseView());
registerView('english', () => renderEnglishView());
registerView('mistakes', () => renderMistakeBookView());
registerView('rewards', () => renderRewardsView());

// ---- 音频配置 ----
// 注入 settingsGetter，使 audio 读取 store 中的设置
audio.configure({ settingsGetter: () => store.load().settings });

// ---- 音频解锁：浏览器策略要求首次用户交互后才允许播放 ----
let audioUnlocked = false;
function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  audio.unlock();
}
['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
  window.addEventListener(evt, unlockAudio, { once: true, passive: true });
});

// ---- 休息计时器：累计活动时长，15 分钟提醒 ----
function showRestToast() {
  const toastRoot = document.getElementById('toast-root');
  if (!toastRoot) return;

  const toast = document.createElement('div');
  toast.className = 'toast info';
  toast.innerHTML = `
    <span style="font-size:1.5em">👀</span>
    <div>
      <div style="font-weight:700">已经学了一会啦</div>
      <div style="font-size:0.85em;opacity:0.85">休息一下眼睛吧～看看远处的绿色植物</div>
    </div>
    <div class="toast-actions">
      <button class="toast-btn" data-action="continue">再练5分钟</button>
      <button class="toast-btn" data-action="rest">去休息</button>
    </div>
  `;
  toast.style.pointerEvents = 'auto';
  toastRoot.appendChild(toast);

  toast.querySelector('[data-action="continue"]').addEventListener('click', () => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 400);
    restTimer.reset();
    restTimer.start();
  });

  toast.querySelector('[data-action="rest"]').addEventListener('click', () => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 400);
    restTimer.pause();
    navigate('/home');
  });
}

function startRestTimer() {
  restTimer.onTimeout(showRestToast);
  restTimer.start();

  // 页面失焦时暂停计时（不算活动时长）
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      restTimer.pause();
    } else {
      if (!restTimer.isFired()) restTimer.start();
    }
  });

  // 页面卸载前刷盘
  window.addEventListener('beforeunload', () => {
    store.flush();
    restTimer.destroy();
  });
}

// ---- 路由拦截器：鉴权保护 ----
setBeforeEnter(async (route) => {
  const session = await getSession();

  // 如果 Supabase 未配置（CDN加载失败或未设置key），跳过登录直接进入
  if (!session && !isSupabaseConfigured()) {
    return null;
  }

  if (!session && route.name !== 'login') {
    return 'login';
  }

  if (session && route.name === 'login') {
    return 'home';
  }

  return null; // 允许正常进入
});


// ---- 启动 ----
async function boot() {
  await store.initStoreWithSupabase();
  startRouter();
  startRestTimer();
}

// DOM 就绪后启动
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => boot());
} else {
  boot();
}

export { navigate };
