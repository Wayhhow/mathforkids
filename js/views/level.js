/**
 * views/level.js
 * 答题主流程视图：出题 → 竖式引导 → 判答 → 反馈 → 进度 → 通关庆祝。
 * 由 router 注册，params: { area, level }
 */

import { h, clearChildren } from '../utils/dom.js';
import { navigate } from '../router.js';
import { generate, getArea, getLevelName } from '../generators/index.js';
import { check } from '../checker.js';
import { scoreAnswer, starsOf, levelComplete } from '../scoring.js';
import { evaluate, BADGES } from '../badge.js';
import * as store from '../store.js';
import * as audio from '../audio.js';
import { confetti } from '../confetti.js';
import { createStepController } from '../vertical/render.js';

const QUESTIONS_PER_LEVEL = 10;
let state = store.load();

/** 刷新 state（由 store.subscribe 触发） */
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
    answered: false, // 当前题是否已作答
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

  // 题号
  const qNum = h('div', { className: 'question-number' }, [
    `第 ${currentIdx + 1} / ${QUESTIONS_PER_LEVEL} 题`,
  ]);

  // 题干
  const prompt = h('div', { className: 'question-prompt' }, [
    h('p', { className: 'prompt-text' }, [question.prompt.text]),
    h('div', { className: 'prompt-display' }, [question.prompt.display]),
  ]);

  questionArea.appendChild(qNum);
  questionArea.appendChild(prompt);

  // 竖式区域（guided 类型）
  let stepController = null;
  if (question.inputType === 'guided' && question.vertical) {
    const verticalContainer = h('div', { className: 'vertical-container card-soft' });
    questionArea.appendChild(verticalContainer);
    stepController = createStepController(question.vertical, verticalContainer);
    // 初始显示第一步
    stepController.next();

    // 步骤导航
    const stepNav = h('div', { className: 'step-nav' }, [
      h('button', {
        className: 'btn btn-ghost btn-sm',
        onclick: () => stepController.prev(),
      }, ['上一步']),
      h('button', {
        className: 'btn btn-area btn-sm',
        onclick: () => {
          const hasMore = stepController.next();
          if (!hasMore) {
            // 步骤完成，显示输入框
            showAnswerInput(questionArea, question, session, root);
          }
        },
      }, ['下一步 →']),
    ]);
    questionArea.appendChild(stepNav);
  } else {
    // 非引导式：直接显示输入
    showAnswerInput(questionArea, question, session, root);
  }
}

/** 显示答案输入区域 */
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

    // 回车提交
    const input = inputRow.querySelector('.fill-input');
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        handleAnswer(question, input.value, null, session, root);
      }
    });
    // 自动聚焦
    setTimeout(() => input.focus(), 100);
  } else if (question.inputType === 'guided') {
    // 引导式竖式：输入最终结果
    if (question.checker === 'division') {
      // 除法：输入商和余数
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
      const inputs = divRow.querySelectorAll('.fill-input');
      inputs[0].addEventListener('keydown', (e) => {
        if (e.key === 'Enter') inputs[1].focus();
      });
      inputs[1].addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          const ans = {
            quotient: Number(inputs[0].value),
            remainder: Number(inputs[1].value || 0),
          };
          handleAnswer(question, ans, null, session, root);
        }
      });
      setTimeout(() => inputs[0].focus(), 100);
    } else {
      // 乘法：输入积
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
      const input = inputRow.querySelector('.fill-input');
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          handleAnswer(question, input.value, null, session, root);
        }
      });
      setTimeout(() => input.focus(), 100);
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

  // 标记当前题正确与否（供进度圆点着色）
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
    // 关末结算
    finishLevel(session, root);
  } else {
    renderQuestion(root, session);
  }
}

/** 关末结算 */
function finishLevel(session, root) {
  const stars = starsOf(session.correctCount, QUESTIONS_PER_LEVEL);
  const passed = stars > 0;

  // 更新进度
  state = levelComplete(state, session.areaId, session.levelId, stars, session.score);

  // 关末检查勋章（如 first_pass、area 通关等依赖 progress 的勋章）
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

  // 播放通关音效
  if (passed) {
    audio.play('levelup');
  }

  clearChildren(root);

  // 通关庆祝面板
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

  // 按钮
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

  // 通关撒彩纸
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
      // 已答题：根据是否答对着色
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


