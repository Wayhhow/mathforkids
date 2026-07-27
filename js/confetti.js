/**
 * confetti.js
 * 通关彩纸动画（canvas 副作用层，不含业务规则）。
 * - 50~80 个彩色粒子（区域色），重力下落 + 旋转 + 淡出，持续约 3 秒
 * - prefers-reduced-motion 时直接跳过，不执行任何动画
 */

const DEFAULT_DURATION_MS = 3000;
const PARTICLE_MIN = 50;
const PARTICLE_MAX = 80;
const GRAVITY = 0.08;

// 区域色 + 节日色
const DEFAULT_COLORS = ['#3FA9F5', '#FF9F40', '#5BC85B', '#9B6EE8', '#FFD33D', '#FF6B6B', '#34C759'];

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    return false;
  }
}

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

/**
 * 在给定 canvas 上撒彩纸。
 * @param {HTMLCanvasElement} canvasEl
 * @param {object} [options]
 * @param {string[]} [options.colors] 自定义颜色（默认区域色）
 * @param {number} [options.duration=3000] 动画时长（毫秒）
 * @returns {Function} 取消函数（取消后续帧）
 */
export function confetti(canvasEl, options = {}) {
  if (!canvasEl || prefersReducedMotion()) return () => {};

  const ctx = canvasEl.getContext('2d');
  if (!ctx) return () => {};

  const colors = options.colors && options.colors.length ? options.colors : DEFAULT_COLORS;
  const duration = options.duration ?? DEFAULT_DURATION_MS;

  const dpr = window.devicePixelRatio || 1;
  const w = canvasEl.clientWidth || canvasEl.width;
  const h = canvasEl.clientHeight || canvasEl.height;
  canvasEl.width = Math.max(1, Math.floor(w * dpr));
  canvasEl.height = Math.max(1, Math.floor(h * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const count = Math.floor(rand(PARTICLE_MIN, PARTICLE_MAX + 1));
  const fadeStart = duration - 600;
  const particles = [];
  for (let i = 0; i < count; i++) {
    particles.push({
      x: rand(0, w),
      y: rand(-h * 0.2, 0),
      w: rand(6, 12),
      h: rand(8, 16),
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: rand(-1.5, 1.5),
      vy: rand(2, 5),
      rot: rand(0, Math.PI * 2),
      vrot: rand(-0.2, 0.2),
      life: 1,
    });
  }

  const startTs = performance.now();
  let raf = 0;

  function frame(now) {
    const t = now - startTs;
    ctx.clearRect(0, 0, w, h);
    let alive = 0;
    for (const p of particles) {
      if (p.life <= 0) continue;
      alive++;
      p.vy += GRAVITY;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      if (t > fadeStart) p.life -= 0.02;
      if (p.y > h + 20 || p.life <= 0) {
        p.life = 0;
        continue;
      }
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (alive > 0 && t < duration + 500) {
      raf = requestAnimationFrame(frame);
    } else {
      ctx.clearRect(0, 0, w, h);
    }
  }

  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
