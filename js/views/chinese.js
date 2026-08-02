/**
 * views/chinese.js
 * 识字练习视图：单元选择 → 练习 → 结算。
 * 由 router 注册，路由名 'chinese'。
 *
 * 练习模式：
 *   - 认读模式 (reading)：显示汉字，选择正确拼音
 *   - 词语配对 (wordMatch)：显示词语，选择正确生字
 *
 * 进度跟踪：state.progress.chinese = { mastered, attempts, correct }
 */

import { h, clearChildren } from '../utils/dom.js';
import { navigate } from '../router.js';
import { scoreAnswer, starsOf } from '../scoring.js';
import * as store from '../store.js';
import * as audio from '../audio.js';
import { confetti } from '../confetti.js';
import { evaluate, BADGES } from '../badge.js';
import { CHINESE_UNITS, getCharsByUnit, TOTAL_CHARS } from '../data/chineseChars.js';
import { saveQuizRecord } from '../supabase.js';

const QUESTIONS_PER_SESSION = 10;

let state = store.load();
store.subscribe((s) => { state = s; });

// ===== 视图内部状态 =====
let view = {
  screen: 'select',     // 'select' | 'practice' | 'complete'
  selectedUnit: 1,      // 1~8 或 'all'
  mode: 'reading',      // 'reading' | 'wordMatch'
  session: null,        // 练习会话对象
  showChart: true,      // 是否展开拼音参考表
};

// ===== 主入口 =====

export function renderChineseView() {
  state = store.load();
  view = {
    screen: 'select',
    selectedUnit: 1,
    mode: 'reading',
    session: null,
    showChart: true,
  };
  const root = h('div', { className: 'app-container area-chinese' });
  renderScreen(root);
  return root;
}

/** 分发到对应屏幕 */
function renderScreen(root) {
  clearChildren(root);
  if (view.screen === 'select') {
    renderSelectScreen(root);
  } else if (view.screen === 'practice') {
    renderPracticeScreen(root);
  } else if (view.screen === 'complete') {
    renderCompleteScreen(root);
  }
}

// ===== 选择屏幕 =====

function renderSelectScreen(root) {
  const chineseProg = state.progress.chinese ?? { mastered: [], attempts: 0, correct: 0 };
  const masteredSet = new Set(chineseProg.mastered);
  const accuracy = chineseProg.attempts > 0
    ? Math.round((chineseProg.correct / chineseProg.attempts) * 100)
    : 0;

  // 顶部栏
  const topbar = h('div', { className: 'topbar' }, [
    h('a', { className: 'btn btn-ghost btn-sm', href: '#/home' }, ['← 返回首页']),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, ['⭐']),
      h('span', {}, [String(state.points)]),
    ]),
  ]);
  root.appendChild(topbar);

  // Hero
  const hero = h('div', { className: 'chinese-hero' }, [
    h('h1', { className: 'hero-title' }, ['识字闯关']),
    h('p', { className: 'hero-sub' }, ['部编版四年级上册 · 识字练习']),
    h('div', { className: 'home-stats' }, [
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['📝']),
        h('span', {}, [`已掌握 ${masteredSet.size} / ${TOTAL_CHARS} 字`]),
      ]),
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['✅']),
        h('span', {}, [`正确率 ${accuracy}%`]),
      ]),
      h('span', { className: 'chip' }, [
        h('span', { className: 'chip-icon' }, ['🔥']),
        h('span', {}, [`连对 ${state.streak.correct} 题`]),
      ]),
    ]),
  ]);
  root.appendChild(hero);

  // 模式选择
  const modeSection = h('div', { className: 'card' }, [
    h('div', { className: 'chinese-section-title' }, ['选择练习模式']),
    h('div', { className: 'chinese-mode-grid' }, [
      h('div', {
        className: `chinese-mode-card ${view.mode === 'reading' ? 'active' : ''}`,
        onclick: () => { view.mode = 'reading'; renderScreen(root); },
      }, [
        h('span', { className: 'mode-emoji' }, ['📖']),
        h('div', { className: 'mode-name' }, ['认读模式']),
        h('div', { className: 'mode-desc' }, ['看字选拼音']),
      ]),
      h('div', {
        className: `chinese-mode-card ${view.mode === 'wordMatch' ? 'active' : ''}`,
        onclick: () => { view.mode = 'wordMatch'; renderScreen(root); },
      }, [
        h('span', { className: 'mode-emoji' }, ['🔤']),
        h('div', { className: 'mode-name' }, ['词语配对']),
        h('div', { className: 'mode-desc' }, ['看词选生字']),
      ]),
    ]),
  ]);
  root.appendChild(modeSection);

  // 单元选择
  const unitCards = CHINESE_UNITS.map((unit) => {
    const unitMastered = unit.chars.filter((c) => masteredSet.has(c.char)).length;
    const isSelected = view.selectedUnit === unit.id;
    return h('div', {
      className: `chinese-unit-card ${isSelected ? 'active' : ''}`,
      onclick: () => { view.selectedUnit = unit.id; renderScreen(root); },
    }, [
      h('div', { className: 'unit-card-head' }, [
        h('span', { className: 'unit-num' }, [String(unit.id)]),
        h('span', { className: 'unit-name' }, [unit.name]),
      ]),
      h('div', { className: 'unit-card-desc' }, [unit.desc]),
      h('div', { className: 'unit-card-progress' }, [
        h('span', {}, [`${unitMastered}/${unit.chars.length} 字`]),
        h('span', { className: 'unit-progress-bar' }, [
          h('span', {
            className: 'unit-progress-fill',
            style: { width: `${(unitMastered / unit.chars.length) * 100}%` },
          }),
        ]),
      ]),
    ]);
  });

  // "全部" 选项
  unitCards.push(h('div', {
    className: `chinese-unit-card ${view.selectedUnit === 'all' ? 'active' : ''}`,
    onclick: () => { view.selectedUnit = 'all'; renderScreen(root); },
  }, [
    h('div', { className: 'unit-card-head' }, [
      h('span', { className: 'unit-num' }, ['★']),
      h('span', { className: 'unit-name' }, ['全部单元']),
    ]),
    h('div', { className: 'unit-card-desc' }, ['综合复习所有生字']),
    h('div', { className: 'unit-card-progress' }, [
      h('span', {}, [`${masteredSet.size}/${TOTAL_CHARS} 字`]),
      h('span', { className: 'unit-progress-bar' }, [
        h('span', {
          className: 'unit-progress-fill',
          style: { width: `${(masteredSet.size / TOTAL_CHARS) * 100}%` },
        }),
      ]),
    ]),
  ]));

  const unitSection = h('div', { className: 'card' }, [
    h('div', { className: 'chinese-section-title' }, ['选择单元']),
    h('div', { className: 'chinese-unit-grid' }, unitCards),
  ]);
  root.appendChild(unitSection);

  // 拼音参考表
  root.appendChild(renderPinyinChart(root));

  // 开始按钮
  const startBtn = h('button', {
    className: 'btn btn-area btn-lg btn-block',
    onclick: () => startSession(root),
  }, ['开始练习 →']);
  root.appendChild(h('div', { style: { marginTop: 'var(--sp-5)' } }, [startBtn]));
}

/** 拼音参考表 */
function renderPinyinChart(root) {
  const chars = getCharsByUnit(view.selectedUnit);
  const chineseProg = state.progress.chinese ?? { mastered: [] };
  const masteredSet = new Set(chineseProg.mastered);

  const chartItems = chars.map((c) => {
    const isMastered = masteredSet.has(c.char);
    return h('div', {
      className: `pinyin-chart-item ${isMastered ? 'mastered' : ''}`,
    }, [
      h('div', { className: 'pinyin-chart-char' }, [c.char]),
      h('div', { className: 'pinyin-chart-pinyin' }, [c.pinyin]),
      isMastered ? h('div', { className: 'pinyin-chart-mark' }, ['✓']) : null,
    ]);
  });

  const unitName = view.selectedUnit === 'all'
    ? '全部单元'
    : (CHINESE_UNITS.find((u) => u.id === view.selectedUnit)?.name ?? '');

  const chartContent = h('div', { className: 'pinyin-chart-grid' }, chartItems);

  const header = h('div', {
    className: 'chinese-section-title row between',
    style: { cursor: 'pointer' },
    onclick: () => { view.showChart = !view.showChart; renderScreen(root); },
  }, [
    h('span', {}, [`拼音参考表 · ${unitName}（${chars.length} 字）`]),
    h('span', { style: { fontSize: 'var(--fs-sm)', color: 'var(--text-soft)' } },
      [view.showChart ? '收起 ▲' : '展开 ▼']),
  ]);

  const card = h('div', { className: 'card' }, [header]);
  if (view.showChart) {
    card.appendChild(chartContent);
  }
  return card;
}

// ===== 练习屏幕 =====

function renderPracticeScreen(root) {
  const session = view.session;
  const unitName = session.unitId === 'all'
    ? '全部单元'
    : (CHINESE_UNITS.find((u) => u.id === session.unitId)?.name ?? '');
  const modeName = session.mode === 'reading' ? '认读模式' : '词语配对';

  // 顶部栏
  const topbar = h('div', { className: 'level-topbar' }, [
    h('button', {
      className: 'btn btn-ghost btn-sm',
      onclick: () => { view.screen = 'select'; renderScreen(root); },
    }, ['← 返回']),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, ['📖']),
      h('span', {}, [`${unitName} · ${modeName}`]),
    ]),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, ['⭐']),
      h('span', {}, [String(state.points)]),
    ]),
  ]);
  root.appendChild(topbar);

  // 进度圆点
  const progressDots = h('div', { className: 'progress-dots' });
  for (let i = 0; i < QUESTIONS_PER_SESSION; i++) {
    progressDots.appendChild(h('span', { className: 'dot' }));
  }
  root.appendChild(progressDots);

  // 题目区域
  const questionArea = h('div', { className: 'card question-area' });
  root.appendChild(questionArea);

  // 渲染第一题
  renderQuestion(root, session);
}

/** 渲染当前题目 */
function renderQuestion(root, session) {
  const { questions, currentIdx } = session;
  const question = questions[currentIdx];
  const questionArea = root.querySelector('.question-area');
  clearChildren(questionArea);

  // 更新进度圆点
  updateProgressDots(root, session);

  // 题号
  questionArea.appendChild(h('div', { className: 'question-number' }, [
    `第 ${currentIdx + 1} / ${QUESTIONS_PER_SESSION} 题`,
  ]));

  if (question.type === 'reading') {
    // 认读模式：显示汉字，选拼音
    questionArea.appendChild(h('div', { className: 'question-prompt' }, [
      h('p', { className: 'prompt-text' }, ['选出正确的读音']),
    ]));

    // 大字展示
    const charDisplay = h('div', { className: 'chinese-char-display anim-pop' }, [
      h('span', { className: 'chinese-char' }, [question.char]),
    ]);
    questionArea.appendChild(charDisplay);

    // 词语提示
    questionArea.appendChild(h('div', { className: 'chinese-word-hint' }, [
      h('span', { className: 'hint-label' }, ['词语：']),
      h('span', { className: 'hint-word' }, [question.word]),
    ]));

    // 拼音选项
    questionArea.appendChild(renderOptions(question, session, root, 'pinyin'));
  } else {
    // 词语配对：显示词语，选生字
    questionArea.appendChild(h('div', { className: 'question-prompt' }, [
      h('p', { className: 'prompt-text' }, ['选出组成这个词语的生字']),
    ]));

    // 词语展示
    const wordDisplay = h('div', { className: 'chinese-word-display anim-pop' }, [
      h('span', { className: 'chinese-word-text' }, [question.word]),
    ]);
    questionArea.appendChild(wordDisplay);

    // 释义提示
    questionArea.appendChild(h('div', { className: 'chinese-word-hint' }, [
      h('span', { className: 'hint-label' }, ['释义：']),
      h('span', { className: 'hint-word' }, [question.meaning]),
    ]));

    // 汉字选项
    questionArea.appendChild(renderOptions(question, session, root, 'char'));
  }
}

/** 渲染选项卡片 */
function renderOptions(question, session, root, optionType) {
  const optionsGrid = h('div', { className: 'options-grid chinese-options-grid' });

  question.options.forEach((opt, i) => {
    const card = h('button', {
      className: 'option-card chinese-option-card',
      dataset: { value: opt },
      onclick: (e) => {
        handleAnswer(question, opt, e.target.closest('.option-card'), session, root);
      },
    }, [
      h('span', { className: 'opt-mark' }, [String.fromCharCode(65 + i)]),
      h('span', {
        className: optionType === 'pinyin' ? 'opt-pinyin' : 'opt-char',
      }, [opt]),
    ]);
    optionsGrid.appendChild(card);
  });

  return optionsGrid;
}

/** 处理作答 */
function handleAnswer(question, userAnswer, optionEl, session, root) {
  if (session.answered) return;
  session.answered = true;

  const correct = userAnswer === question.answer;

  // 播放音效
  audio.play(correct ? 'correct' : 'wrong');

  // 更新计分（复用数学的计分系统）
  state = scoreAnswer(state, { correct });
  session.score = state.points;

  // 标记当前题
  session.questions[session.currentIdx]._correct = correct;
  if (correct) session.correctCount++;

  // 更新识字进度
  state = updateChineseProgress(state, correct, question.char);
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

  // 高亮选项
  const allOptions = root.querySelectorAll('.chinese-option-card');
  allOptions.forEach((card) => {
    const val = card.dataset.value;
    if (val === question.answer) {
      card.classList.add('correct');
    } else if (val === userAnswer && !correct) {
      card.classList.add('wrong');
    } else {
      card.style.opacity = '0.5';
    }
  });

  // 显示反馈
  showFeedback(root, question, correct, session);
}

/** 显示答题反馈 */
function showFeedback(root, question, correct, session) {
  const questionArea = root.querySelector('.question-area');

  const feedback = h('div', {
    className: `feedback ${correct ? 'correct' : 'wrong'} anim-pop`,
  }, [
    correct ? '太棒啦！答对了！🎉' : '再想想～别灰心！💪',
  ]);
  questionArea.appendChild(feedback);

  // 显示详细解析
  const explain = h('div', { className: 'card-soft explain-box chinese-explain' }, [
    h('div', { className: 'chinese-explain-row' }, [
      h('span', { className: 'explain-char' }, [question.char]),
      h('div', { className: 'explain-info' }, [
        h('div', { className: 'explain-pinyin' }, [question.pinyin]),
        h('div', { className: 'explain-word' }, [
          h('span', { className: 'explain-label' }, ['词语：']),
          question.word,
        ]),
        h('div', { className: 'explain-meaning' }, [
          h('span', { className: 'explain-label' }, ['释义：']),
          question.meaning,
        ]),
      ]),
    ]),
  ]);
  questionArea.appendChild(explain);

  // 下一题按钮
  const nextBtn = h('button', {
    className: 'btn btn-area btn-lg btn-block',
    onclick: () => goNext(session, root),
  }, [
    session.currentIdx < QUESTIONS_PER_SESSION - 1 ? '下一题 →' : '查看结果 🎉',
  ]);
  questionArea.appendChild(nextBtn);
}

/** 进入下一题或结算 */
function goNext(session, root) {
  session.currentIdx++;
  session.answered = false;

  if (session.currentIdx >= QUESTIONS_PER_SESSION) {
    finishSession(session, root);
  } else {
    renderQuestion(root, session);
  }
}

// ===== 结算屏幕 =====

function finishSession(session, root) {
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

  // 刷新状态
  store.flush();

  saveQuizRecord({
    subject: 'chinese',
    levelId: 'practice',
    score: 0,
    correctCount: session.correctCount,
    totalCount: QUESTIONS_PER_SESSION,
    details: { passed, stars }
  });

  // 通关音效
  if (passed) {
    audio.play('levelup');
  }

  view.screen = 'complete';
  clearChildren(root);

  // 计算本次新掌握的字数
  const chineseProg = state.progress.chinese ?? { mastered: [] };
  const newMastered = session.questions.filter(
    (q) => q._correct && !session.prevMastered.has(q.char)
  ).length;

  // 结算面板
  const panel = h('div', { className: 'card level-complete' }, [
    h('div', { className: 'complete-emoji' }, [passed ? '🎉' : '💪']),
    h('h1', { className: 'title' }, [passed ? '练习完成！' : '继续努力！']),
    h('div', { className: 'stars-display' }, [...renderStars(stars)]),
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
        h('span', { className: 'stat-value' }, [`${newMastered} 字`]),
      ]),
    ]),
    h('div', { className: 'complete-stats' }, [
      h('div', { className: 'stat-item' }, [
        h('span', { className: 'stat-label' }, ['已掌握']),
        h('span', { className: 'stat-value' }, [`${chineseProg.mastered.length} / ${TOTAL_CHARS} 字`]),
      ]),
    ]),
    h('p', { className: 'complete-msg' }, [
      passed
        ? getEncouragement(stars)
        : '差一点点哦，多读多练就能全对啦！',
    ]),
  ]);

  // 按钮
  const actions = h('div', { className: 'level-actions' }, [
    h('button', {
      className: 'btn btn-area btn-lg',
      onclick: () => startSession(root),
    }, ['再练一次']),
    h('button', {
      className: 'btn btn-ghost btn-lg',
      onclick: () => { view.screen = 'select'; renderScreen(root); },
    }, ['选择单元']),
    h('button', {
      className: 'btn btn-ghost btn-lg',
      onclick: () => navigate('/home'),
    }, ['返回首页']),
  ]);
  panel.appendChild(actions);
  root.appendChild(panel);

  // 撒彩纸
  if (passed && stars > 0) {
    const canvas = h('canvas', {
      className: 'confetti-canvas',
      style: { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '999' },
    });
    document.body.appendChild(canvas);
    confetti(canvas, { colors: ['#E74C3C', '#FFD33D', '#34C759', '#FF6B6B'], duration: 3000 });
    setTimeout(() => canvas.remove(), 3500);
  }
}

// ===== 会话管理 =====

/** 开始一轮练习 */
function startSession(root) {
  state = store.load();
  const chars = getCharsByUnit(view.selectedUnit);
  const chineseProg = state.progress.chinese ?? { mastered: [] };

  // 优先练习未掌握的字，不足时从已掌握中补充
  const notMastered = chars.filter((c) => !chineseProg.mastered.includes(c.char));
  const mastered = chars.filter((c) => chineseProg.mastered.includes(c.char));
  const pool = shuffle([...notMastered, ...shuffle(mastered)]);

  // 生成题目
  const questions = generateQuestions(pool, view.mode, QUESTIONS_PER_SESSION, chars);

  view.session = {
    unitId: view.selectedUnit,
    mode: view.mode,
    questions,
    currentIdx: 0,
    correctCount: 0,
    score: 0,
    answered: false,
    prevMastered: new Set(chineseProg.mastered), // 记录练习前已掌握的字
  };

  view.screen = 'practice';
  renderScreen(root);
}

// ===== 题目生成 =====

/** 洗牌 */
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 生成一组练习题。
 * @param {Array} pool  出题字池（已按优先级排序）
 * @param {string} mode  练习模式
 * @param {number} count 题目数
 * @param {Array} allChars 干扰项来源池
 */
function generateQuestions(pool, mode, count, allChars) {
  const numQuestions = Math.min(count, pool.length);
  const questions = [];

  for (let i = 0; i < numQuestions; i++) {
    const charData = pool[i];

    if (mode === 'reading') {
      // 认读模式：4 个拼音选项（去重）
      const distractors = [];
      const usedPinyin = new Set([charData.pinyin]);
      for (const c of shuffle(allChars)) {
        if (!usedPinyin.has(c.pinyin)) {
          usedPinyin.add(c.pinyin);
          distractors.push(c.pinyin);
          if (distractors.length >= 3) break;
        }
      }
      const options = shuffle([charData.pinyin, ...distractors]);
      questions.push({
        type: 'reading',
        char: charData.char,
        pinyin: charData.pinyin,
        word: charData.word,
        meaning: charData.meaning,
        options,
        answer: charData.pinyin,
      });
    } else {
      // 词语配对：4 个汉字选项（去重）
      const distractors = [];
      const usedChars = new Set([charData.char]);
      for (const c of shuffle(allChars)) {
        if (!usedChars.has(c.char)) {
          usedChars.add(c.char);
          distractors.push(c.char);
          if (distractors.length >= 3) break;
        }
      }
      const options = shuffle([charData.char, ...distractors]);
      questions.push({
        type: 'wordMatch',
        word: charData.word,
        char: charData.char,
        pinyin: charData.pinyin,
        meaning: charData.meaning,
        options,
        answer: charData.char,
      });
    }
  }

  // 如果字池不足 count，循环复用
  while (questions.length < count && questions.length > 0) {
    const extra = { ...questions[questions.length % pool.length] };
    extra.options = shuffle([...extra.options]);
    questions.push(extra);
  }

  return questions;
}

// ===== 进度更新 =====

/** 更新识字进度（纯函数：返回新 state） */
function updateChineseProgress(state, correct, char) {
  const chinese = state.progress.chinese ?? { mastered: [], attempts: 0, correct: 0 };
  const masteredSet = new Set(chinese.mastered);
  if (correct) masteredSet.add(char);
  return {
    ...state,
    progress: {
      ...state.progress,
      chinese: {
        mastered: [...masteredSet],
        attempts: chinese.attempts + 1,
        correct: chinese.correct + (correct ? 1 : 0),
      },
    },
  };
}

// ===== UI 辅助 =====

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

/** 渲染星星 */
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
  if (stars === 3) return '满分通关！你是识字小达人！🌟';
  if (stars === 2) return '很棒！只错了一题，继续加油！👏';
  return '通关成功！多读多认会更熟练哦！😊';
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
