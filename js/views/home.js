/**
 * views/home.js
 * 首页：关卡地图（4区域 × 5关）+ 积分/勋章入口。
 */

import { h } from '../utils/dom.js';
import { navigate } from '../router.js';
import { AREAS, getLevelName } from '../generators/index.js';
import * as store from '../store.js';
import { BADGES } from '../badge.js';
import { TOTAL_CHARS } from '../data/chineseChars.js';
import { ENGLISH_CATEGORIES } from '../data/englishWords.js';

// 计算英语总词汇量
const _ALL_WORDS = ENGLISH_CATEGORIES.flatMap((c) => c.words);
const TOTAL_ENGLISH_WORDS = new Set(_ALL_WORDS.map((w) => w.word)).size;

let state = store.load();
store.subscribe((s) => { state = s; });

export function renderHomeView() {
  state = store.load(); // 确保最新
  const root = h('div', { className: 'app-container' });

  // 顶部状态栏
  const topbar = h('div', { className: 'topbar' }, [
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, ['⭐']),
      h('span', {}, [String(state.points)]),
    ]),
    h('div', { className: 'row', style: { gap: 'var(--sp-2)' } }, [
      h('a', { className: 'btn btn-ghost btn-sm', href: '#/mistakes' }, ['📝 错题本']),
      h('a', { className: 'btn btn-ghost btn-sm', href: '#/rewards' }, ['🏅 勋章']),
      h('button', {
        className: 'btn btn-ghost btn-sm',
        onclick: async () => {
          const { logout } = await import('../supabase.js');
          await logout();
          window.location.hash = '#/login';
          window.location.reload();
        }
      }, ['🚪 注销'])
    ]),
  ]);
  root.appendChild(topbar);

  // Hero 区域
  const hero = h('div', { className: 'home-hero' }, [
    h('h1', { className: 'hero-title' }, ['学习闯关大冒险']),
    h('p', { className: 'hero-sub' }, ['数学 · 语文 · 英语 三科练习']),
    h('div', { className: 'home-stats' }, [
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['✅']),
        h('span', {}, [`答对 ${state.totalCorrect} 题`]),
      ]),
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['🔥']),
        h('span', {}, [`连对 ${state.streak.correct} 题`]),
      ]),
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['📅']),
        h('span', {}, [`连续 ${state.streak.day.count} 天`]),
      ]),
    ]),
  ]);
  root.appendChild(hero);

  // 区域关卡地图
  AREAS.forEach((area) => {
    const areaProgress = state.progress[area.id] ?? {};

    const areaCard = h('div', { className: `card area-${area.id}` }, [
      h('div', { className: 'row between' }, [
        h('div', { className: 'row', style: { gap: 'var(--sp-2)' } }, [
          h('span', { style: { fontSize: 'var(--fs-2xl)' } }, [area.icon]),
          h('div', {}, [
            h('div', { style: { fontFamily: 'var(--font-title)', fontSize: 'var(--fs-xl)', color: 'var(--area-ink)' } }, [area.name]),
            h('div', { style: { fontSize: 'var(--fs-sm)', color: 'var(--text-soft)' } }, [area.desc]),
          ]),
        ]),
      ]),
    ]);

    // 5 关列表
    const levelMap = h('div', { className: 'level-map' });
    for (let lv = 1; lv <= area.levels; lv++) {
      const lvProg = areaProgress[lv] ?? { stars: 0, passed: false };
      const prevPassed = lv === 1 || (areaProgress[lv - 1]?.passed);
      const locked = !prevPassed;

      const stars = '⭐'.repeat(lvProg.stars) + '·'.repeat(3 - lvProg.stars);

      const item = h('div', {
        className: `level-item ${locked ? 'locked' : ''}`,
        onclick: () => {
          if (!locked) navigate(`/level/${area.id}/${lv}`);
        },
      }, [
        h('span', { className: 'level-num' }, [String(lv)]),
        h('div', { className: 'level-info' }, [
          h('div', { className: 'level-name' }, [getLevelName(area.id, lv)]),
          h('div', { className: 'level-stars' }, [lvProg.passed ? stars : '未挑战']),
        ]),
        h('span', { className: 'level-lock' }, [locked ? '🔒' : lvProg.passed ? '✅' : '▶️']),
      ]);

      levelMap.appendChild(item);
    }

    areaCard.appendChild(levelMap);
    root.appendChild(areaCard);
  });

  // 识字练习入口
  const chineseProg = state.progress.chinese ?? { mastered: [], attempts: 0, correct: 0 };
  const chineseMastered = chineseProg.mastered.length;
  const chineseCard = h('div', { className: 'card area-chinese', style: { cursor: 'pointer' }, onclick: () => navigate('/chinese') }, [
    h('div', { className: 'row', style: { gap: 'var(--sp-2)' } }, [
      h('span', { style: { fontSize: 'var(--fs-2xl)' } }, ['📖']),
      h('div', {}, [
        h('div', { style: { fontFamily: 'var(--font-title)', fontSize: 'var(--fs-xl)', color: 'var(--area-ink)' } }, ['识字闯关']),
        h('div', { style: { fontSize: 'var(--fs-sm)', color: 'var(--text-soft)' } }, ['部编版四年级上册 · 认字学词']),
      ]),
    ]),
    h('div', { className: 'row between', style: { marginTop: 'var(--sp-3)' } }, [
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['✅']),
        h('span', {}, [`已掌握 ${chineseMastered} / ${TOTAL_CHARS} 字`]),
      ]),
      h('span', { className: 'btn btn-area btn-sm' }, ['开始识字 →']),
    ]),
  ]);
  root.appendChild(chineseCard);

  // 英语单词练习入口
  const englishProg = state.progress.english ?? { mastered: [], attempts: 0, correct: 0 };
  const englishMastered = (englishProg.mastered ?? []).length;
  const englishCard = h('div', { className: 'card area-english', style: { cursor: 'pointer' }, onclick: () => navigate('/english') }, [
    h('div', { className: 'row', style: { gap: 'var(--sp-2)' } }, [
      h('span', { style: { fontSize: 'var(--fs-2xl)' } }, ['🔤']),
      h('div', {}, [
        h('div', { style: { fontFamily: 'var(--font-title)', fontSize: 'var(--fs-xl)', color: 'var(--area-ink)' } }, ['英语单词乐园']),
        h('div', { style: { fontSize: 'var(--fs-sm)', color: 'var(--text-soft)' } }, ['外研版小学英语 · 基础词汇']),
      ]),
    ]),
    h('div', { className: 'row between', style: { marginTop: 'var(--sp-3)' } }, [
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['✅']),
        h('span', {}, [`已掌握 ${englishMastered} / ${TOTAL_ENGLISH_WORDS} 词`]),
      ]),
      h('span', { className: 'btn btn-area btn-sm' }, ['开始背单词 →']),
    ]),
  ]);
  root.appendChild(englishCard);

  // 底部勋章预览
  const earnedCount = state.badges.length;
  const badgePreview = h('div', { className: 'card', style: { textAlign: 'center' } }, [
    h('p', { style: { color: 'var(--text-soft)', fontSize: 'var(--fs-sm)' } }, [
      `已获得 ${earnedCount} / ${BADGES.length} 枚勋章`,
    ]),
    h('a', { className: 'btn btn-ghost btn-sm', href: '#/rewards' }, ['查看全部 →']),
  ]);
  root.appendChild(badgePreview);

  return root;
}
