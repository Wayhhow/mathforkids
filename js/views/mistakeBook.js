/**
 * views/mistakeBook.js
 * 错题本：查看错题、一键重练、标记已掌握。
 */

import { h } from '../utils/dom.js';
import { navigate } from '../router.js';
import * as store from '../store.js';
import { getArea, getLevelName } from '../generators/index.js';

let state = store.load();
store.subscribe((s) => { state = s; });

export function renderMistakeBookView() {
  state = store.load();
  const root = h('div', { className: 'app-container' });

  // 顶部
  const topbar = h('div', { className: 'topbar' }, [
    h('a', { className: 'btn btn-ghost btn-sm', href: '#/home' }, ['← 返回']),
    h('h1', { className: 'title', style: { fontSize: 'var(--fs-xl)' } }, ['📝 错题本']),
  ]);
  root.appendChild(topbar);

  const mistakes = store.retryList(state);
  const masteredCount = state.mistakes.filter((m) => m.mastered).length;

  // 统计
  root.appendChild(h('div', { className: 'row', style: { gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)', flexWrap: 'wrap' } }, [
    h('span', { className: 'chip' }, [`待重练：${mistakes.length}`]),
    h('span', { className: 'chip' }, [`已掌握：${masteredCount}`]),
    masteredCount > 0
      ? h('button', {
          className: 'btn btn-ghost btn-sm',
          onclick: () => {
            state = store.purgeMastered(state);
            store.save(state);
            navigate('/mistakes');
          },
        }, ['清理已掌握'])
      : null,
  ]));

  if (mistakes.length === 0) {
    root.appendChild(h('div', { className: 'card empty-state' }, [
      h('div', { className: 'empty-icon' }, ['🎉']),
      h('p', {}, ['太棒了！没有需要重练的错题！']),
      h('p', { style: { fontSize: 'var(--fs-sm)' } }, ['继续闯关，保持好成绩！']),
      h('a', { className: 'btn btn-area', href: '#/home', style: { marginTop: 'var(--sp-4)' } }, ['去闯关']),
    ]));
    return root;
  }

  // 错题列表
  const list = h('div', { className: 'mistake-list' });
  mistakes.forEach((m) => {
    const area = getArea(m.areaId);
    const q = m.question;

    const item = h('div', { className: `mistake-item area-${m.areaId}` }, [
      h('div', { className: 'mistake-prompt' }, [
        q.prompt?.display ?? q.prompt?.text ?? '题目',
      ]),
      h('div', { className: 'mistake-meta' }, [
        h('span', {}, [area ? `${area.icon} ${area.name}` : m.areaId]),
        h('span', {}, [getLevelName(m.areaId, m.levelId)]),
        h('span', {}, [`重练 ${m.retries} 次`]),
      ]),
      h('div', { className: 'mistake-meta' }, [
        h('span', { style: { color: 'var(--c-wrong)' } }, [`你的答案：${m.userAnswer}`]),
        h('span', { style: { color: 'var(--c-correct)' } }, [`正确答案：${m.correctAnswer}`]),
      ]),
      h('div', { className: 'mistake-actions' }, [
        h('button', {
          className: 'btn btn-area btn-sm',
          onclick: () => navigate(`/level/${m.areaId}/${m.levelId}`),
        }, ['重练此关']),
        h('button', {
          className: 'btn btn-ghost btn-sm',
          onclick: () => {
            state = store.markMastered(state, m.id);
            store.save(state);
            navigate('/mistakes');
          },
        }, ['✅ 已掌握']),
      ]),
    ]);
    list.appendChild(item);
  });
  root.appendChild(list);

  return root;
}
