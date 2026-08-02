/**
 * views/english.js
 * 英语单词练习视图：外研版小学英语基础词汇。
 *
 * 三种练习方式：
 *   - 看英文选中文（en2cn）：显示英文单词 + 音标，从 4 个中文释义中选对
 *   - 看中文选英文（cn2en）：显示中文释义，从 4 个英文单词中选对
 *   - 拼写练习（spell）：  显示中文释义 + 音标 + 首字母提示，键入英文单词
 *
 * 每次练习 10 题，复用现有计分（scoreAnswer）、星级（starsOf）、音效与进度体系。
 * 进度存放于 state.progress.english = { mastered:[], attempts, correct }。
 */

import { h, clearChildren } from '../utils/dom.js';
import { navigate } from '../router.js';
import { scoreAnswer, starsOf } from '../scoring.js';
import * as store from '../store.js';
import * as audio from '../audio.js';
import { evaluate, BADGES } from '../badge.js';
import { confetti } from '../confetti.js';
import { ENGLISH_CATEGORIES } from '../data/englishWords.js';
import { saveQuizRecord } from '../supabase.js';

const QUESTIONS_PER_SESSION = 10;

// 所有词汇的扁平列表（供跨分类取干扰项）
const ALL_WORDS = ENGLISH_CATEGORIES.flatMap((c) => c.words);
const UNIQUE_WORD_COUNT = new Set(ALL_WORDS.map((w) => w.word)).size;

// 练习方式定义
const MODES = [
  { id: 'en2cn', label: '看英文选中文' },
  { id: 'cn2en', label: '看中文选英文' },
  { id: 'spell', label: '拼写练习' },
];

/** 获取分类：支持 'all' 返回全部词汇的伪分类 */
function getCategory(id) {
  if (id === 'all') {
    return { id: 'all', name: '全部词汇', icon: '📚', words: ALL_WORDS };
  }
  return ENGLISH_CATEGORIES.find((c) => c.id === id) ?? ENGLISH_CATEGORIES[0];
}

// 模块级 state 镜像，跟随 store 订阅更新
let state = store.load();
store.subscribe((s) => { state = s; });

// ==========================================================================
// 入口
// ==========================================================================

/**
 * 渲染英语单词练习视图。
 * @returns {HTMLElement}
 */
export function renderEnglishView() {
  state = store.load(); // 确保最新
  // 可变的界面选择状态（分类 + 方式）
  const ui = { categoryId: ENGLISH_CATEGORIES[0].id, mode: 'en2cn' };
  const root = h('div', { className: 'app-container area-english' });
  renderStartScreen(root, ui);
  return root;
}

// ==========================================================================
// 起始屏：分类选择 + 方式选择 + 词汇表 + 开始
// ==========================================================================

function renderStartScreen(root, ui) {
  state = store.load();
  clearChildren(root);

  const en = state.progress.english ?? { mastered: [], attempts: 0, correct: 0 };
  const masteredSet = new Set(Array.isArray(en.mastered) ? en.mastered : []);

  // 顶部栏
  const topbar = h('div', { className: 'level-topbar' }, [
    h('a', { className: 'btn btn-ghost btn-sm', href: '#/home' }, ['← 返回首页']),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, ['⭐']),
      h('span', {}, [String(state.points)]),
    ]),
  ]);

  // Hero
  const hero = h('div', { className: 'home-hero' }, [
    h('h1', { className: 'hero-title', style: { color: 'var(--area-ink)' } }, ['英语单词乐园']),
    h('p', { className: 'hero-sub' }, ['外研版小学英语 · 基础词汇']),
    h('div', { className: 'home-stats' }, [
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['✅']),
        h('span', {}, [`已掌握 ${(en.mastered ?? []).length} / ${UNIQUE_WORD_COUNT}`]),
      ]),
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['📝']),
        h('span', {}, [`练习 ${en.attempts ?? 0} 题`]),
      ]),
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['🎯']),
        h('span', {}, [`答对 ${en.correct ?? 0} 题`]),
      ]),
    ]),
  ]);

  // 分类选择
  const catGrid = h('div', { className: 'grid grid-2' });
  ENGLISH_CATEGORIES.forEach((cat) => {
    const catMastered = cat.words.filter((w) => masteredSet.has(w.word)).length;
    const selected = cat.id === ui.categoryId;
    catGrid.appendChild(h('button', {
      className: `btn ${selected ? 'btn-area' : 'btn-ghost'} btn-block`,
      style: { flexDirection: 'column', minHeight: '72px', gap: 'var(--sp-1)', padding: 'var(--sp-3)' },
      onclick: () => { ui.categoryId = cat.id; renderStartScreen(root, ui); },
    }, [
      h('span', { style: { fontSize: 'var(--fs-xl)' } }, [cat.icon]),
      h('span', { style: { fontFamily: 'var(--font-title)' } }, [cat.name]),
      h('span', { style: { fontSize: 'var(--fs-xs)', opacity: '.7' } }, [`${catMastered}/${cat.words.length}`]),
    ]));
  });
  // "全部词汇" 选项
  const allMastered = ALL_WORDS.filter((w) => masteredSet.has(w.word)).length;
  const allSelected = ui.categoryId === 'all';
  catGrid.appendChild(h('button', {
    className: `btn ${allSelected ? 'btn-area' : 'btn-ghost'} btn-block`,
    style: { flexDirection: 'column', minHeight: '72px', gap: 'var(--sp-1)', padding: 'var(--sp-3)' },
    onclick: () => { ui.categoryId = 'all'; renderStartScreen(root, ui); },
  }, [
    h('span', { style: { fontSize: 'var(--fs-xl)' } }, ['📚']),
    h('span', { style: { fontFamily: 'var(--font-title)' } }, ['全部词汇']),
    h('span', { style: { fontSize: 'var(--fs-xs)', opacity: '.7' } }, [`${allMastered}/${UNIQUE_WORD_COUNT}`]),
  ]));

  // 方式选择
  const modeRow = h('div', { className: 'row wrap', style: { gap: 'var(--sp-3)' } });
  MODES.forEach((m) => {
    const selected = m.id === ui.mode;
    modeRow.appendChild(h('button', {
      className: `btn ${selected ? 'btn-area' : 'btn-ghost'}`,
      onclick: () => { ui.mode = m.id; renderStartScreen(root, ui); },
    }, [m.label]));
  });

  // 当前分类词汇表（参考资料）
  const category = getCategory(ui.categoryId);
  const wordList = h('div', { className: 'grid grid-2' });
  category.words.forEach((w) => {
    const isMastered = masteredSet.has(w.word);
    wordList.appendChild(h('div', { className: 'card-soft', style: { display: 'flex', flexDirection: 'column', gap: 'var(--sp-1)' } }, [
      h('div', { className: 'row between' }, [
        h('span', {
          style: { fontFamily: 'var(--font-num)', fontSize: 'var(--fs-lg)', fontWeight: '700', color: 'var(--area-ink)' },
        }, [w.word]),
        h('span', { style: { fontSize: 'var(--fs-md)' } }, [isMastered ? '✅' : '']),
      ]),
      h('span', { style: { fontSize: 'var(--fs-sm)', color: 'var(--text-soft)' } }, [w.phonetic]),
      h('span', { style: { fontSize: 'var(--fs-md)' } }, [w.meaning]),
    ]));
  });

  // 开始按钮
  const startBtn = h('button', {
    className: 'btn btn-area btn-lg btn-block',
    onclick: () => startSession(root, ui),
  }, ['开始练习 🚀']);

  // 组装
  root.appendChild(topbar);
  root.appendChild(h('div', { className: 'main-stack' }, [
    hero,
    h('div', { className: 'card' }, [
      h('div', { style: { fontFamily: 'var(--font-title)', fontSize: 'var(--fs-lg)', color: 'var(--area-ink)', marginBottom: 'var(--sp-3)' } }, ['选择分类']),
      catGrid,
    ]),
    h('div', { className: 'card' }, [
      h('div', { style: { fontFamily: 'var(--font-title)', fontSize: 'var(--fs-lg)', color: 'var(--area-ink)', marginBottom: 'var(--sp-3)' } }, ['选择练习方式']),
      modeRow,
    ]),
    h('div', { className: 'card' }, [
      h('div', { style: { fontFamily: 'var(--font-title)', fontSize: 'var(--fs-lg)', color: 'var(--area-ink)', marginBottom: 'var(--sp-3)' } }, [`${category.icon} ${category.name} 词汇表`]),
      wordList,
    ]),
    startBtn,
  ]));
}

// ==========================================================================
// 练习屏
// ==========================================================================

function startSession(root, ui) {
  const category = getCategory(ui.categoryId);
  const pool = shuffle([...category.words]);
  const selected = pool.slice(0, Math.min(QUESTIONS_PER_SESSION, pool.length));

  const session = {
    categoryId: category.id,
    mode: ui.mode,
    questions: selected.map((w) => buildQuestion(w, ui.mode, category.id)),
    currentIdx: 0,
    correctCount: 0,
    score: 0,
    answered: false,
    newlyMastered: [],
  };

  renderPractice(root, session, ui);
}

function renderPractice(root, session, ui) {
  clearChildren(root);
  const category = getCategory(session.categoryId);

  const topbar = h('div', { className: 'level-topbar' }, [
    h('button', {
      className: 'btn btn-ghost btn-sm',
      onclick: () => renderStartScreen(root, ui),
    }, ['← 返回']),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, [category.icon]),
      h('span', {}, [category.name]),
    ]),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, ['⭐']),
      h('span', {}, [String(state.points)]),
    ]),
  ]);

  const progressDots = h('div', { className: 'progress-dots' });
  for (let i = 0; i < QUESTIONS_PER_SESSION; i++) {
    progressDots.appendChild(h('span', { className: 'dot' }));
  }

  const questionArea = h('div', { className: 'card question-area' });

  root.appendChild(topbar);
  root.appendChild(progressDots);
  root.appendChild(questionArea);

  renderQuestion(root, session, ui);
}

function renderQuestion(root, session, ui) {
  const { questions, currentIdx } = session;
  const question = questions[currentIdx];
  const questionArea = root.querySelector('.question-area');
  clearChildren(questionArea);

  updateProgressDots(root, session);

  questionArea.appendChild(h('div', { className: 'question-number' }, [
    `第 ${currentIdx + 1} / ${QUESTIONS_PER_SESSION} 题`,
  ]));

  questionArea.appendChild(h('div', { className: 'question-prompt' }, [
    h('p', { className: 'prompt-text' }, [question.prompt]),
  ]));

  // 大字显示区
  if (question.mode === 'en2cn') {
    questionArea.appendChild(h('div', { style: { textAlign: 'center', padding: 'var(--sp-3) 0' } }, [
      h('div', {
        style: {
          fontFamily: 'var(--font-num)', fontSize: '56px', fontWeight: '700',
          color: 'var(--area-ink)', lineHeight: '1.1', wordBreak: 'break-word',
        },
      }, [question.display]),
      h('div', {
        style: { fontSize: 'var(--fs-lg)', color: 'var(--text-soft)', marginTop: 'var(--sp-2)' },
      }, [question.phonetic]),
    ]));
  } else if (question.mode === 'cn2en') {
    questionArea.appendChild(h('div', { style: { textAlign: 'center', padding: 'var(--sp-3) 0' } }, [
      h('div', {
        style: {
          fontFamily: 'var(--font-title)', fontSize: '56px',
          color: 'var(--area-ink)', lineHeight: '1.1',
        },
      }, [question.display]),
    ]));
  } else {
    // 拼写：中文释义 + 音标 + 首字母提示
    questionArea.appendChild(h('div', { style: { textAlign: 'center', padding: 'var(--sp-3) 0' } }, [
      h('div', {
        style: {
          fontFamily: 'var(--font-title)', fontSize: '48px',
          color: 'var(--area-ink)', lineHeight: '1.1',
        },
      }, [question.display]),
      h('div', {
        style: { fontSize: 'var(--fs-lg)', color: 'var(--text-soft)', marginTop: 'var(--sp-2)' },
      }, [question.phonetic]),
      h('div', { className: 'card-soft', style: { marginTop: 'var(--sp-3)', textAlign: 'center' } }, [
        h('div', {
          style: {
            fontFamily: 'var(--font-num)', fontSize: 'var(--fs-2xl)', fontWeight: '700',
            letterSpacing: '6px', color: 'var(--area-ink)',
          },
        }, [question.hint.display]),
        h('div', {
          style: { fontSize: 'var(--fs-sm)', color: 'var(--text-soft)', marginTop: 'var(--sp-1)' },
        }, [`共 ${question.hint.count} 个字母，首字母是 ${question.hint.first.toUpperCase()}`]),
      ]),
    ]));
  }

  showEnglishInput(questionArea, question, session, root, ui);
}

function showEnglishInput(container, question, session, root, ui) {
  const inputArea = h('div', { className: 'input-area' });

  if (question.inputType === 'choice') {
    const grid = h('div', { className: 'options-grid' });
    question.options.forEach((opt, i) => {
      grid.appendChild(h('button', {
        className: 'option-card',
        dataset: { value: opt },
        onclick: (e) => handleAnswer(question, opt, e.target.closest('.option-card'), session, root, ui),
      }, [
        h('span', { className: 'opt-mark' }, [String.fromCharCode(65 + i)]),
        h('span', {}, [opt]),
      ]));
    });
    inputArea.appendChild(grid);
  } else {
    // 拼写输入
    const inputRow = h('div', { className: 'fill-row' }, [
      h('input', {
        type: 'text',
        className: 'fill-input',
        placeholder: '输入英文单词',
        autocomplete: 'off',
        autocapitalize: 'none',
        spellcheck: 'false',
        'aria-label': '输入英文单词',
      }),
      h('button', {
        className: 'btn btn-area btn-lg',
        onclick: () => {
          const input = inputRow.querySelector('.fill-input');
          handleAnswer(question, input.value, null, session, root, ui);
        },
      }, ['确认']),
    ]);
    inputArea.appendChild(inputRow);

    const input = inputRow.querySelector('.fill-input');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleAnswer(question, input.value, null, session, root, ui);
    });
    setTimeout(() => input.focus(), 100);
  }

  container.appendChild(inputArea);
}

// ==========================================================================
// 作答处理 + 反馈
// ==========================================================================

function handleAnswer(question, userAnswer, optionEl, session, root, ui) {
  if (session.answered) return;
  session.answered = true;

  const result = checkAnswer(question, userAnswer);
  audio.play(result.correct ? 'correct' : 'wrong');

  const masteredBefore = (state.progress.english?.mastered) ?? [];
  const wasMastered = masteredBefore.includes(question.word.word);

  // 计分（积分 / 连击 / 累计答题）
  state = scoreAnswer(state, { correct: result.correct });
  // 英语模块进度
  state = updateEnglishProgress(state, { correct: result.correct, word: question.word.word });

  if (result.correct && !wasMastered) {
    session.newlyMastered.push(question.word.word);
  }

  session.score = state.points;
  session.questions[session.currentIdx]._correct = result.correct;
  session.correctCount += result.correct ? 1 : 0;

  store.save(state);

  // 检查新勋章
  const newBadges = evaluate(state);
  if (newBadges.length > 0) {
    state = { ...state, badges: [...state.badges, ...newBadges] };
    newBadges.forEach((bid) => {
      const badge = BADGES.find((b) => b.id === bid);
      if (badge) {
        audio.play('badge');
        showToast(`🏅 获得新勋章：${badge.name}！`);
      }
    });
    store.save(state);
  }

  // 选择题：标记选项正误并禁用
  if (question.inputType === 'choice') {
    const cards = root.querySelectorAll('.option-card');
    cards.forEach((card) => {
      if (card.dataset.value === question.correctAnswer) {
        card.classList.add('correct');
      } else if (card === optionEl) {
        card.classList.add('wrong');
      }
      card.disabled = true;
    });
  }

  showEnglishFeedback(root, question, result, session, ui);
}

function showEnglishFeedback(root, question, result, session, ui) {
  const questionArea = root.querySelector('.question-area');

  questionArea.appendChild(h('div', {
    className: `feedback ${result.correct ? 'correct' : 'wrong'} anim-pop`,
  }, [result.correct ? '太棒啦！答对了！🎉' : '再想想～别灰心！💪']));

  if (!result.correct) {
    questionArea.appendChild(h('div', { className: 'card-soft explain-box' }, [
      h('p', { className: 'explain-title' }, ['正确答案：']),
      h('p', { className: 'explain-answer' }, [`${question.word.word}  ${question.word.phonetic}`]),
      h('p', { className: 'explain-text' }, [question.word.meaning]),
    ]));
  }

  questionArea.appendChild(h('button', {
    className: 'btn btn-area btn-lg btn-block',
    onclick: () => goNext(session, root, ui),
  }, [session.currentIdx < QUESTIONS_PER_SESSION - 1 ? '下一题 →' : '查看结果 🎉']));
}

function goNext(session, root, ui) {
  session.currentIdx++;
  session.answered = false;

  if (session.currentIdx >= QUESTIONS_PER_SESSION) {
    finishSession(session, root, ui);
  } else {
    renderQuestion(root, session, ui);
  }
}

// ==========================================================================
// 结算屏
// ==========================================================================

function finishSession(session, root, ui) {
  const stars = starsOf(session.correctCount, QUESTIONS_PER_SESSION);
  const passed = stars > 0;

  // 关末勋章评估（满足 badge.js 契约：关末也评估一次）
  const newBadges = evaluate(state);
  if (newBadges.length > 0) {
    state = { ...state, badges: [...state.badges, ...newBadges] };
    newBadges.forEach((bid) => {
      const badge = BADGES.find((b) => b.id === bid);
      if (badge) {
        audio.play('badge');
        showToast(`🏅 获得新勋章：${badge.name}！`);
      }
    });
    store.save(state);
  }

  store.flush();

  saveQuizRecord({
    subject: 'english',
    levelId: session.mode, // 'en2cn', 'cn2en', 'spell', 'mixed'
    score: 0,
    correctCount: session.correctCount,
    totalCount: QUESTIONS_PER_SESSION,
    details: { passed, stars }
  });

  if (passed) audio.play('levelup');

  clearChildren(root);

  const panel = h('div', { className: 'card level-complete' }, [
    h('div', { className: 'complete-emoji' }, [passed ? '🎉' : '💪']),
    h('h1', { className: 'title' }, [passed ? '练习完成！' : '继续努力！']),
    h('div', { className: 'stars-display' }, renderStars(stars)),
    h('div', { className: 'complete-stats' }, [
      h('div', { className: 'stat-item' }, [
        h('span', { className: 'stat-label' }, ['答对']),
        h('span', { className: 'stat-value' }, [`${session.correctCount} / ${QUESTIONS_PER_SESSION}`]),
      ]),
      h('div', { className: 'stat-item' }, [
        h('span', { className: 'stat-label' }, ['当前积分']),
        h('span', { className: 'stat-value' }, [String(state.points)]),
      ]),
      h('div', { className: 'stat-item' }, [
        h('span', { className: 'stat-label' }, ['新掌握']),
        h('span', { className: 'stat-value' }, [String(session.newlyMastered.length)]),
      ]),
    ]),
    h('p', { className: 'complete-msg' }, [
      passed ? getEncouragement(stars) : '差一点点哦，多读几遍就能记住啦！',
    ]),
    h('div', { className: 'level-actions' }, [
      h('button', {
        className: 'btn btn-area btn-lg',
        onclick: () => startSession(root, ui),
      }, ['再练一次']),
      h('button', {
        className: 'btn btn-ghost btn-lg',
        onclick: () => navigate('/home'),
      }, ['返回首页']),
    ]),
  ]);

  root.appendChild(panel);

  // 通关撒彩纸
  if (passed && stars > 0) {
    const canvas = h('canvas', {
      className: 'confetti-canvas',
      style: { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '999' },
    });
    document.body.appendChild(canvas);
    confetti(canvas, { colors: ['#2E86C1', '#FFD33D', '#34C759', '#FF6B6B', '#9B6EE8'], duration: 3000 });
    setTimeout(() => canvas.remove(), 3500);
  }
}

// ==========================================================================
// 工具函数
// ==========================================================================

/** Fisher–Yates 洗牌（返回新数组） */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 构建一组选项：1 个正确答案 + (count-1) 个干扰项。
 * 干扰项优先取自同分类，不足时从全局补足；保证不重复。
 */
function buildOptions(correct, sameCategoryPool, globalPool, count = 4) {
  const distractors = [];
  const seen = new Set([correct]);

  const fill = (pool) => {
    for (const v of shuffle([...pool])) {
      if (distractors.length >= count - 1) break;
      if (!seen.has(v)) {
        distractors.push(v);
        seen.add(v);
      }
    }
  };
  fill(sameCategoryPool);
  fill(globalPool);

  return shuffle([correct, ...distractors]);
}

/** 拼写提示：首字母 + 其余字母以占位符展示 */
function spellingHint(word) {
  const letters = word.replace(/\s/g, '');
  const first = letters[0] || '';
  const rest = Array.from({ length: Math.max(0, letters.length - 1) }, () => '_');
  const display = rest.length ? `${first} ${rest.join(' ')}` : first;
  return { first, display, count: letters.length };
}

/** 构建一道题 */
function buildQuestion(word, mode, categoryId) {
  const category = getCategory(categoryId);

  if (mode === 'en2cn') {
    const sameCat = category.words.map((w) => w.meaning);
    const global = ALL_WORDS.map((w) => w.meaning);
    const options = buildOptions(word.meaning, sameCat, global, 4);
    return {
      word, mode, inputType: 'choice',
      prompt: '选出正确的中文意思',
      display: word.word, phonetic: word.phonetic,
      options, correctAnswer: word.meaning,
    };
  }

  if (mode === 'cn2en') {
    const sameCat = category.words.map((w) => w.word);
    const global = ALL_WORDS.map((w) => w.word);
    const options = buildOptions(word.word, sameCat, global, 4);
    return {
      word, mode, inputType: 'choice',
      prompt: '选出正确的英文单词',
      display: word.meaning, phonetic: '',
      options, correctAnswer: word.word,
    };
  }

  // spell
  return {
    word, mode, inputType: 'fill',
    prompt: '拼出这个英文单词',
    display: word.meaning, phonetic: word.phonetic,
    hint: spellingHint(word.word),
    correctAnswer: word.word,
  };
}

/** 判答：拼写模式忽略大小写与空格 */
function checkAnswer(question, userAnswer) {
  if (question.inputType === 'fill') {
    const norm = (s) => String(s).toLowerCase().replace(/\s/g, '');
    const correct = norm(question.correctAnswer) === norm(userAnswer);
    return { correct, correctAnswer: question.correctAnswer };
  }
  const correct = String(userAnswer) === String(question.correctAnswer);
  return { correct, correctAnswer: question.correctAnswer };
}

/** 更新英语模块进度（纯函数：返回新 state） */
function updateEnglishProgress(state, { correct, word }) {
  const en = state.progress.english && typeof state.progress.english === 'object'
    ? state.progress.english
    : { mastered: [], attempts: 0, correct: 0 };
  const mastered = Array.isArray(en.mastered) ? en.mastered : [];
  const nextMastered = correct && !mastered.includes(word) ? [...mastered, word] : mastered;

  return {
    ...state,
    progress: {
      ...state.progress,
      english: {
        mastered: nextMastered,
        attempts: (en.attempts ?? 0) + 1,
        correct: (en.correct ?? 0) + (correct ? 1 : 0),
      },
    },
  };
}

/** 更新进度圆点 */
function updateProgressDots(root, session) {
  const dots = root.querySelectorAll('.progress-dots .dot');
  dots.forEach((dot, i) => {
    dot.className = 'dot';
    if (i < session.currentIdx) {
      dot.classList.add(session.questions[i]._correct ? 'done' : 'wrong');
    } else if (i === session.currentIdx) {
      dot.classList.add('current');
    }
  });
}

/** 渲染星级 */
function renderStars(stars) {
  const els = [];
  for (let i = 0; i < 3; i++) {
    els.push(h('span', {
      className: `star ${i < stars ? 'star-on' : 'star-off'}`,
    }, ['⭐']));
  }
  return els;
}

/** 根据星级返回鼓励语 */
function getEncouragement(stars) {
  if (stars === 3) return '满分通关！太厉害啦！你是英语小达人！🌟';
  if (stars === 2) return '很棒！只错了一题，继续加油！👏';
  return '通关成功！多读几遍会更熟练哦！😊';
}

/** 显示 Toast 通知（勋章等） */
function showToast(text) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const toast = document.createElement('div');
  toast.className = 'toast info';
  toast.textContent = text;
  toast.style.pointerEvents = 'auto';
  root.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}
