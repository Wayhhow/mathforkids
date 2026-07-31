// ==========================================================================
// router.js — hash 路由表 + 视图切换
// 路由模式：hash（#/home、#/level/big/1、#/mistakes、#/rewards）
// GitHub Pages 无需服务器 rewrite，刷新不丢页面
// ==========================================================================

// 路由表：name -> 正则 + 参数名顺序
const ROUTES = [
  { name: 'home',     pattern: /^#\/home$/,                   params: [] },
  { name: 'level',    pattern: /^#\/level\/([a-z]+)\/(\d+)$/, params: ['area', 'level'] },
  { name: 'chinese',  pattern: /^#\/chinese$/,                params: [] },
  { name: 'english',  pattern: /^#\/english$/,                params: [] },
  { name: 'mistakes', pattern: /^#\/mistakes$/,               params: [] },
  { name: 'rewards',  pattern: /^#\/rewards$/,                params: [] },
  { name: 'login',    pattern: /^#\/login$/,                  params: [] },
];

// 视图渲染器注册表：name -> (params) => HTMLElement | string
// views 层后续通过 registerView 注入；未注册时渲染占位，保证骨架可跑
const views = Object.create(null);

/**
 * 注册视图渲染器
 * @param {string} name   路由名（home / level / mistakes / rewards）
 * @param {(params:object)=>Node|string} renderer
 */
export function registerView(name, renderer) {
  views[name] = renderer;
}

/** 将 hash 解析为路由对象 { name, params }；无匹配时兜底回 home */
export function matchRoute(hash) {
  const h = hash || '#/home';
  for (const route of ROUTES) {
    const m = h.match(route.pattern);
    if (m) {
      const params = {};
      route.params.forEach((key, i) => { params[key] = m[i + 1]; });
      return { name: route.name, params, matched: true };
    }
  }
  return { name: 'home', params: {}, matched: false };
}

// 当前路由（模块内单例，由 render 更新）
let current = matchRoute(location.hash);

/** 获取当前路由快照 */
export function currentRoute() {
  return current;
}

// 供外部注入拦截器逻辑
let beforeEnter = null;
export function setBeforeEnter(fn) {
  beforeEnter = fn;
}

/** 解析当前 hash 并把对应视图渲染到 #app */
export async function render() {
  current = matchRoute(location.hash);

  if (beforeEnter) {
    const nextRoute = await beforeEnter(current);
    if (nextRoute && nextRoute !== current.name) {
      navigate('/' + nextRoute);
      return;
    }
  }

  const app = document.getElementById('app');
  if (!app) return;

  const renderer = views[current.name];
  let content;
  try {
    content = renderer ? renderer(current.params) : fallbackView(current.name);
  } catch (err) {
    console.error('[router] 视图渲染失败:', current.name, err);
    content = fallbackView(current.name);
  }

  app.innerHTML = '';
  if (content instanceof Node) {
    app.appendChild(content);
  } else {
    app.innerHTML = String(content);
  }

  // 视图切换后滚动归位
  window.scrollTo(0, 0);
  // 焦点归位到主区，便于屏幕阅读器与键盘导航
  app.focus({ preventScroll: true });
}

/**
 * 跳转：仅修改 hash，由 hashchange 事件触发 render
 * @param {string} path 形如 '/home' 或 '#/level/big/1'
 */
export function navigate(path) {
  if (!path) path = '/home';
  let hash = path.startsWith('#') ? path : '#' + (path.startsWith('/') ? path : '/' + path);
  if (location.hash === hash) {
    render(); // 同址也刷新（如重做当前关）
  } else {
    location.hash = hash;
  }
}

/** 视图未注册时的占位（保证骨架阶段可运行） */
function fallbackView(name) {
  const el = document.createElement('div');
  el.className = 'card center col';
  el.innerHTML = `
    <h1 class="title" style="font-size:var(--fs-2xl)">即将上线</h1>
    <p style="color:var(--text-soft)">视图「${name}」尚未注册。</p>
    <a class="btn" href="#/home" style="margin-top:var(--sp-4)">回到首页</a>`;
  return el;
}

/**
 * 启动路由：绑定 hashchange，无 hash 时跳转 #/home，并首次渲染
 * 由 main.js 调用
 */
export function startRouter() {
  window.addEventListener('hashchange', render);
  if (!location.hash) {
    location.hash = '#/home';
  } else {
    render();
  }
}
