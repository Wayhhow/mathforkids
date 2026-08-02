/**
 * views/level.js
 * 答题主流程视图：出题 → 竖式引导 → 判答 → 反馈 → 进度 → 通关庆祝。
 * 由 router 注册，params: { area, level }
 *
 * 竖式题两种模式：
 *   - 例题（第1题）：逐步演示 + 讲解气泡，点"下一步"推进，最后点"开始练习"
 *   - 练习题（第2-10题）：竖式内联输入框，逐位填写即时校验，填完自动判对
 */

import { h, clearChildren } from '../utils/dom.js';
import { navigate } from '../router.js';
import { generate, getArea, getLevelName } from '../generators/index.js';
import { check } from '../checker.js';
import { scoreAnswer, starsOf, levelComplete } from '../scoring.js';
import { evaluate, BADGES } from '../badge.js';
import * as store from '../store.js';
import { saveQuizRecord } from '../supabase.js';
import * as audio from '../audio.js';
import { confetti } from '../confetti.js';
import { createStepController, createPracticeController } from '../vertical/render.js';

const QUESTIONS_PER_LEVEL = 10;
let state = store.load();

store.subscribe((s) => { state = s; });

/**
 * 注册到路由的渲染函数。
 * @param {{area:string, level:string}} params
 * @returns {HTMLElement}
 */
export function renderLevelView(params) {
  const areaId = params.area;
  const levelId = Number(params.level);
  const area = getArea(areaId);

  if (!area) {
    return h('div', { className: 'card center' }, [
      h('h1', { className: 'title' }, ['区域不存在']),
      h('a', { className: 'btn', href: '#/home' }, ['返回首页']),
    ]);
  }

  // 会话数据
  const session = {
    areaId,
    levelId,
    questions: [],
    currentIdx: 0,
    correctCount: 0,
    score: 0,
    answered: false,
  };

  // 预生成 10 题
  for (let i = 0; i < QUESTIONS_PER_LEVEL; i++) {
    session.questions.push(generate(areaId, levelId));
  }

  const root = h('div', { className: `app-container area-${areaId}` });

  // 顶部栏
  const topBar = h('div', { className: 'level-topbar' }, [
    h('a', { className: 'btn btn-ghost btn-sm', href: '#/home' }, ['← 返回']),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, [area.icon]),
      h('span', {}, [`${area.name} · ${getLevelName(areaId, levelId)}`]),
    ]),
    h('span', { className: 'chip' }, [
      h('span', { className: 'chip-icon' }, ['⭐']),
      h('span', {}, [String(state.points)]),
    ]),
  ]);

  // 进度圆点
  const progressDots = h('div', { className: 'progress-dots' });
  for (let i = 0; i < QUESTIONS_PER_LEVEL; i++) {
    progressDots.appendChild(h('span', { className: 'dot' }));
  }

  // 题目区域
  const questionArea = h('div', { className: 'card question-area' });

  // 组装
  root.appendChild(topBar);
  root.appendChild(progressDots);
  root.appendChild(questionArea);

  // 渲染第一题
  renderQuestion(root, session);

  return root;
}

/** 渲染当前题目 */
function renderQuestion(root, session) {
  const { questions, currentIdx } = session;
  const question = questions[currentIdx];
  const questionArea = root.querySelector('.question-area');
  clearChildren(questionArea);

  // 更新进度圆点
  updateProgressDots(root, session);

  // 题号行
  const qNumRow = h('div', { className: 'question-number-row', style: { display: 'flex', alignItems: 'center', gap: '8px', justifyContent: 'center', marginBottom: '4px' } });
  qNumRow.appendChild(h('div', { className: 'question-number' }, [
    `第 ${currentIdx + 1} / ${QUESTIONS_PER_LEVEL} 题`,
  ]));

  const isDemo = (currentIdx === 0 && question.inputType === 'guided' && question.vertical);
  if (isDemo) {
    qNumRow.appendChild(h('span', { className: 'v-demo-badge' }, ['📖 例题']));
  }

  questionArea.appendChild(qNumRow);

  // 题干
  const prompt = h('div', { className: 'question-prompt' }, [
    h('p', { className: 'prompt-text' }, [question.prompt.text]),
    h('div', { className: 'prompt-display' }, [question.prompt.display]),
  ]);

  questionArea.appendChild(prompt);

  // 竖式区域（guided 类型）
  if (question.inputType === 'guided' && question.vertical) {
    const verticalContainer = h('div', { className: 'vertical-container card-soft' });
    questionArea.appendChild(verticalContainer);

    // 讲解气泡
    const explainBubble = h('div', {
      className: 'v-explain-bubble',
      id: 'explain-bubble',
      role: 'status', 'aria-live': 'polite',
    });
    questionArea.appendChild(explainBubble);

    if (isDemo) {
      // ===== 例题模式：逐步演示 =====
      renderDemoMode(verticalContainer, explainBubble, question, session, root, questionArea);
    } else {
      // ===== 练习模式：逐位填空 =====
      renderPracticeMode(verticalContainer, explainBubble, question, session, root);
    }
  } else {
    // 非引导式：直接显示输入
    showAnswerInput(questionArea, question, session, root);
  }
}

/** 例题模式：步骤演示 */
function renderDemoMode(container, bubble, question, session, root, questionArea) {
  const ctrl = createStepController(question.vertical, container, {
    onStepChange: (step, explain) => {
      bubble.textContent = explain || '';
    },
  });

  // 显示第一步
  ctrl.next();
  bubble.textContent = ctrl.getCurrentExplain();

  // 步骤导航按钮
  const stepNav = h('div', { className: 'step-nav' });

  const prevBtn = h('button', {
    className: 'btn btn-ghost btn-sm',
    onclick: () => {
      ctrl.prev();
      bubble.textContent = ctrl.getCurrentExplain();
      updateBtns();
    },
  }, ['上一步']);

  const nextBtn = h('button', {
    className: 'btn btn-area btn-sm',
  }, ['下一步 →']);

  function updateBtns() {
    const s = ctrl.getCurrentStep();
    prevBtn.disabled = (s <= 0);
    if (ctrl.isDone()) {
      nextBtn.textContent = '开始练习 →';
      nextBtn.onclick = () => {
        // 例题完成，算对并进入下一题
        session.answered = true;
        session.correctCount++;
        state = scoreAnswer(state, { correct: true });
        session.score = state.points;
        session.questions[session.currentIdx]._correct = true;

        // 例题也评估勋章（badge.js 契约：每答一题后评估，streak10 可能在例题达成）
        const newBadges = evaluate(state);
        if (newBadges.length > 0) {
          state = { ...state, badges: [...state.badges, ...newBadges] };
          newBadges.forEach((bid) => {
            const badge = BADGES.find((b) => b.id === bid);
            if (badge) {
              audio.play('badge');
              showToast(`🏅 获得新勋章：${badge.name}！`, 'success');
            }
          });
        }

        store.save(state);
        audio.play('correct');
        goNext(session, root);
      };
    } else {
      nextBtn.textContent = '下一步 →';
      nextBtn.onclick = () => {
        const hasMore = ctrl.next();
        bubble.textContent = ctrl.getCurrentExplain();
        if (!hasMore) {
          bubble.textContent = '你学会了吗？点击"开始练习"来自己试一试吧！';
          bubble.classList.add('success');
        }
        updateBtns();
      };
    }
  }

  updateBtns();

  stepNav.appendChild(prevBtn);
  stepNav.appendChild(nextBtn);
  questionArea.appendChild(stepNav);
}

/** 练习模式：逐位填空 */
function renderPracticeMode(container, bubble, question, session, root) {
  bubble.textContent = '按照计算顺序，在空格中填入正确的数字吧！';

  const ctrl = createPracticeController(question.vertical, container, {
    onInput: (blankId, value, isCorrect) => {
      if (isCorrect) audio.play('click');
    },
    onWrong: () => {
      audio.play('wrong');
    },
    onComplete: () => {
      // 所有空位填完，自动判对
      session.answered = true;
      audio.play('correct');
      state = scoreAnswer(state, { correct: true });
      session.score = state.points;
      session.correctCount++;
      session.questions[session.currentIdx]._correct = true;

      // 检查新勋章
      const newBadges = evaluate(state);
      if (newBadges.length > 0) {
        state = { ...state, badges: [...state.badges, ...newBadges] };
        newBadges.forEach((bid) => {
          const badge = BADGES.find((b) => b.id === bid);
          if (badge) {
            audio.play('badge');
            showToast(`🏅 获得新勋章：${badge.name}！`, 'success');
          }
        });
      }

      store.save(state);

      // 显示反馈（不重复 bubble 文本，showFeedback 会显示"答对了"提示）
      showFeedback(root, question, { correct: true, correctAnswer: question.answer }, session);
    },
  });
}

/** 显示答案输入区域（非 guided 题型使用） */
function showAnswerInput(container, question, session, root) {
  const inputArea = h('div', { className: 'input-area' });

  if (question.inputType === 'choice') {
    // 选择题
    const optionsGrid = h('div', { className: 'options-grid' });
    question.options.forEach((opt, i) => {
      const card = h('button', {
        className: 'option-card',
        dataset: { value: opt },
        onclick: (e) => handleAnswer(question, opt, e.target.closest('.option-card'), session, root),
      }, [
        h('span', { className: 'opt-mark' }, [String.fromCharCode(65 + i)]),
        h('span', {}, [opt]),
      ]);
      optionsGrid.appendChild(card);
    });
    inputArea.appendChild(optionsGrid);
  } else if (question.inputType === 'fill') {
    // 填空题
    const inputRow = h('div', { className: 'fill-row' }, [
      h('input', {
        type: 'text',
        className: 'fill-input',
        placeholder: '在这里输入答案',
        autocomplete: 'off',
      }),
      h('button', {
        className: 'btn btn-area btn-lg',
        onclick: () => {
          const input = inputRow.querySelector('.fill-input');
          handleAnswer(question, input.value, null, session, root);
        },
      }, ['确认']),
    ]);
    inputArea.appendChild(inputRow);

    const input = inputRow.querySelector('.fill-input');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        handleAnswer(question, input.value, null, session, root);
      }
    });
    setTimeout(() => input.focus(), 100);
  } else if (question.inputType === 'guided') {
    // guided 模式不应该到这里（由 demo/practice 处理）
    //  fallback：使用原有输入框
    if (question.checker === 'division') {
      const divRow = h('div', { className: 'fill-row div-input-row' }, [
        h('span', {}, ['商：']),
        h('input', { type: 'number', className: 'fill-input fill-sm', placeholder: '商', autocomplete: 'off', 'aria-label': '商' }),
        h('span', {}, ['余数：']),
        h('input', { type: 'number', className: 'fill-input fill-sm', placeholder: '余数', autocomplete: 'off', 'aria-label': '余数' }),
        h('button', {
          className: 'btn btn-area btn-lg',
          onclick: () => {
            const inputs = divRow.querySelectorAll('.fill-input');
            const ans = {
              quotient: Number(inputs[0].value),
              remainder: Number(inputs[1].value || 0),
            };
            handleAnswer(question, ans, null, session, root);
          },
        }, ['确认']),
      ]);
      inputArea.appendChild(divRow);
    } else {
      const inputRow = h('div', { className: 'fill-row' }, [
        h('input', {
          type: 'number',
          className: 'fill-input',
          placeholder: '输入计算结果',
          autocomplete: 'off',
        }),
        h('button', {
          className: 'btn btn-area btn-lg',
          onclick: () => {
            const input = inputRow.querySelector('.fill-input');
            handleAnswer(question, input.value, null, session, root);
          },
        }, ['确认']),
      ]);
      inputArea.appendChild(inputRow);
    }
  }

  container.appendChild(inputArea);
}

/** 处理作答 */
function handleAnswer(question, userAnswer, optionEl, session, root) {
  if (session.answered) return;
  session.answered = true;

  const result = check(question, userAnswer);

  // 播放音效
  audio.play(result.correct ? 'correct' : 'wrong');

  // 更新计分
  state = scoreAnswer(state, { correct: result.correct });
  session.score = state.points;

  // 标记当前题正确与否
  session.questions[session.currentIdx]._correct = result.correct;

  if (result.correct) {
    session.correctCount++;
  } else {
    // 加入错题本
    state = store.addMistake(state, {
      id: question.id,
      areaId: question.areaId,
      levelId: question.levelId,
      question: {
        type: question.type,
        prompt: question.prompt,
        answer: question.answer,
        vertical: question.vertical,
        explain: question.explain,
      },
      userAnswer: typeof userAnswer === 'object' ? JSON.stringify(userAnswer) : String(userAnswer),
      correctAnswer: typeof result.correctAnswer === 'object' ? JSON.stringify(result.correctAnswer) : String(result.correctAnswer),
      ts: Date.now(),
    });
  }

  // 检查新勋章
  const newBadges = evaluate(state);
  if (newBadges.length > 0) {
    state = { ...state, badges: [...state.badges, ...newBadges] };
    newBadges.forEach((bid) => {
      const badge = BADGES.find((b) => b.id === bid);
      if (badge) {
        audio.play('badge');
        showToast(`🏅 获得新勋章：${badge.name}！`, 'success');
      }
    });
  }

  // 保存
  store.save(state);

  // 显示反馈
  showFeedback(root, question, result, session);
}

/** 显示答题反馈 */
function showFeedback(root, question, result, session) {
  const questionArea = root.querySelector('.question-area');
  const feedback = h('div', {
    className: `feedback ${result.correct ? 'correct' : 'wrong'} anim-pop`,
  }, [
    result.correct ? '太棒啦！答对了！🎉' : '再想想～别灰心！💪',
  ]);
  questionArea.appendChild(feedback);

  // 答错时显示解析
  if (!result.correct) {
    const explain = h('div', { className: 'card-soft explain-box' }, [
      h('p', { className: 'explain-title' }, ['正确答案：']),
      h('p', { className: 'explain-answer' }, [
        typeof result.correctAnswer === 'object'
          ? `${result.correctAnswer.quotient}……${result.correctAnswer.remainder}`
          : String(result.correctAnswer),
      ]),
      h('p', { className: 'explain-text' }, [question.explain]),
    ]);
    questionArea.appendChild(explain);
  }

  // 下一题按钮
  const nextBtn = h('button', {
    className: 'btn btn-area btn-lg btn-block',
    onclick: () => goNext(session, root),
  }, [
    session.currentIdx < QUESTIONS_PER_LEVEL - 1 ? '下一题 →' : '查看结果 🎉',
  ]);
  questionArea.appendChild(nextBtn);
}

/** 进入下一题或结算 */
function goNext(session, root) {
  session.currentIdx++;
  session.answered = false;

  if (session.currentIdx >= QUESTIONS_PER_LEVEL) {
    finishLevel(session, root);
  } else {
    renderQuestion(root, session);
  }
}

/** 关末结算 */
function finishLevel(session, root) {
  const stars = starsOf(session.correctCount, QUESTIONS_PER_LEVEL);
  const passed = stars > 0;

  state = levelComplete(state, session.areaId, session.levelId, stars, session.score);

  // 关末勋章评估：检测 area_*/all_math/first_pass/perfect 等通关类勋章
  // levelComplete 更新了 progress，此前 handleAnswer 的 evaluate 看不到本次通关结果
  const newBadges = evaluate(state);
  if (newBadges.length > 0) {
    state = { ...state, badges: [...state.badges, ...newBadges] };
    newBadges.forEach((bid) => {
      const badge = BADGES.find((b) => b.id === bid);
      if (badge) {
        audio.play('badge');
        showToast(`🏅 获得新勋章：${badge.name}！`, 'success');
      }
    });
  }

  store.save(state);
  store.flush();

  saveQuizRecord({
    subject: 'math',
    levelId: `${session.areaId}-${session.levelId}`,
    score: session.score,
    correctCount: session.correctCount,
    totalCount: QUESTIONS_PER_LEVEL,
    details: { passed, stars }
  });

  if (passed) {
    audio.play('levelup');
  }

  clearChildren(root);

  const panel = h('div', { className: 'card level-complete' }, [
    h('div', { className: 'complete-emoji' }, [passed ? '🎉' : '💪']),
    h('h1', { className: 'title' }, [passed ? '恭喜通关！' : '继续努力！']),
    h('div', { className: 'stars-display' }, [
      ...renderStars(stars),
    ]),
    h('div', { className: 'complete-stats' }, [
      h('div', { className: 'stat-item' }, [
        h('span', { className: 'stat-label' }, ['答对']),
        h('span', { className: 'stat-value' }, [`${session.correctCount} / ${QUESTIONS_PER_LEVEL}`]),
      ]),
      h('div', { className: 'stat-item' }, [
        h('span', { className: 'stat-label' }, ['当前积分']),
        h('span', { className: 'stat-value' }, [String(state.points)]),
      ]),
    ]),
    h('p', { className: 'complete-msg' }, [
      passed
        ? getEncouragement(stars)
        : '差一点点哦，再练一次就能通关啦！',
    ]),
  ]);

  const actions = h('div', { className: 'level-actions' }, [
    h('button', {
      className: 'btn btn-area btn-lg',
      onclick: () => navigate(`/level/${session.areaId}/${session.levelId}`),
    }, ['再练一次']),
    h('button', {
      className: 'btn btn-ghost btn-lg',
      onclick: () => navigate('/home'),
    }, ['返回首页']),
  ]);

  panel.appendChild(actions);
  root.appendChild(panel);

  if (passed && stars > 0) {
    const area = getArea(session.areaId);
    const canvas = h('canvas', {
      className: 'confetti-canvas',
      style: { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '999' },
    });
    document.body.appendChild(canvas);
    confetti(canvas, { colors: [area.color, '#FFD33D', '#34C759', '#FF6B6B'], duration: 3000 });
    setTimeout(() => canvas.remove(), 3500);
  }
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
  if (stars === 3) return '满分通关！太厉害啦！你是数学小天才！🌟';
  if (stars === 2) return '很棒！只错了一题，继续加油！👏';
  return '通关成功！多练习会更熟练哦！😊';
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

/** Toast 提示 */
function showToast(msg, type = 'info') {
  const toastRoot = document.getElementById('toast-root') || document.body;
  const toast = h('div', { className: `toast ${type}` }, [msg]);
  toastRoot.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('leaving');
    setTimeout(() => toast.remove(), 400);
  }, 3000);
}
