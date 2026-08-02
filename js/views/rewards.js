/**
 * views/rewards.js
 * 勋章墙：展示所有勋章，已获得/未获得。
 */

import { h } from '../utils/dom.js';
import { BADGES } from '../badge.js';
import * as store from '../store.js';

let state = store.load();
store.subscribe((s) => { state = s; });

export function renderRewardsView() {
  state = store.load();
  const root = h('div', { className: 'app-container' });

  // 顶部
  const topbar = h('div', { className: 'topbar' }, [
    h('a', { className: 'btn btn-ghost btn-sm', href: '#/home' }, ['← 返回']),
    h('h1', { className: 'title', style: { fontSize: 'var(--fs-xl)' } }, ['🏅 勋章墙']),
  ]);
  root.appendChild(topbar);

  const earned = new Set(state.badges);
  const earnedCount = earned.size;

  // 统计
  root.appendChild(h('div', { className: 'card', style: { textAlign: 'center', marginBottom: 'var(--sp-5)' } }, [
    h('div', { style: { fontSize: 'var(--fs-2xl)', fontFamily: 'var(--font-title)' } }, [
      `${earnedCount} / ${BADGES.length}`,
    ]),
    h('p', { style: { color: 'var(--text-soft)', fontSize: 'var(--fs-sm)' } }, [
      earnedCount === BADGES.length ? '全部勋章已收集！太厉害了！🎉' : '继续努力，收集所有勋章！',
    ]),
  ]));

  // 勋章网格
  const grid = h('div', { className: 'grid grid-2', style: { gap: 'var(--sp-5)' } });

  BADGES.forEach((badge) => {
    const isEarned = earned.has(badge.id);
    const emoji = getBadgeEmoji(badge.id);

    const item = h('div', { className: 'badge-item' }, [
      h('div', { className: `badge ${isEarned ? 'unlocked' : 'locked'} ${isEarned ? 'anim-pop' : ''}` }, [
        isEarned ? emoji : '❓',
      ]),
      h('div', {
        className: 'badge-name',
        style: { fontWeight: isEarned ? '700' : '500', color: isEarned ? undefined : 'var(--text-soft)' },
      }, [
        badge.name,
      ]),
      h('div', {
        className: 'badge-cond',
        style: { fontSize: 'var(--fs-xs)', color: 'var(--text-soft)', textAlign: 'center', maxWidth: '120px', minHeight: '32px' },
      }, [
        badge.desc,
      ]),
    ]);
    grid.appendChild(item);
  });

  root.appendChild(grid);

  return root;
}

/** 勋章对应 emoji */
function getBadgeEmoji(id) {
  const map = {
    first_pass: '🎯',
    perfect: '⭐',
    streak10: '🔥',
    day5: '📅',
    q100: '💯',
    area_big: '🌍',
    area_mul: '🏰',
    area_law: '🌲',
    area_div: '⛏️',
    area_decimal: '🌊',
    area_teens: '⚡',
    area_mental: '🏁',
    all_math: '🧮',
    cn_50: '📖',
    cn_all: '📚',
    en_50: '🔤',
    en_all: '📗',
    allthree: '👑',
  };
  return map[id] ?? '🏅';
}
