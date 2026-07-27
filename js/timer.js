/**
 * timer.js
 * 计时与休息提醒（副作用层，不含业务规则）。
 * - createStopwatch(): 纯计时器，累计活动时长，可注入假时钟便于测试
 * - RestReminder: 累计活动时长（非墙上时钟），暂停/离开不计入，达阈值触发回调
 * - restTimer: 全局单例
 */

const REST_THRESHOLD_MS = 15 * 60 * 1000; // 15 分钟
const TICK_INTERVAL_MS = 1000;

/**
 * 创建秒表。仅累计"运行中"的时长，暂停/重置不计入。
 * @param {() => number} [nowFn=Date.now] 可注入假时钟（返回毫秒时间戳）
 */
export function createStopwatch(nowFn = Date.now) {
  let accumulated = 0;
  let running = false;
  let startTs = 0;

  function start() {
    if (running) return;
    running = true;
    startTs = nowFn();
  }

  function pause() {
    if (!running) return;
    accumulated += nowFn() - startTs;
    running = false;
  }

  function reset() {
    accumulated = 0;
    running = false;
    startTs = 0;
  }

  function elapsed() {
    return running ? accumulated + (nowFn() - startTs) : accumulated;
  }

  function isRunning() {
    return running;
  }

  return { start, pause, reset, elapsed, isRunning };
}

/**
 * 休息提醒：累计活动时长达阈值触发回调，本轮只触发一次，reset 后重新计时。
 * 暂停期间不计入。需由内部 setInterval 驱动 tick；start() 启动，pause() 暂停。
 *
 * @param {object} [options]
 * @param {number} [options.threshold=15min] 触发阈值（毫秒）
 * @param {() => number} [options.nowFn=Date.now] 可注入假时钟
 */
export class RestReminder {
  constructor({ threshold = REST_THRESHOLD_MS, nowFn = Date.now } = {}) {
    this.threshold = threshold;
    this.sw = createStopwatch(nowFn);
    this.callback = null;
    this.fired = false;
    this.timer = null;
  }

  start() {
    this.sw.start();
    if (this.timer) return;
    this.timer = setInterval(() => this.tick(), TICK_INTERVAL_MS);
  }

  pause() {
    this.sw.pause();
  }

  reset() {
    this.sw.reset();
    this.fired = false;
  }

  /** 注册达时回调 */
  onTimeout(cb) {
    this.callback = cb;
  }

  /** 当前累计活动时长（毫秒） */
  elapsed() {
    return this.sw.elapsed();
  }

  /** 本轮是否已触发 */
  isFired() {
    return this.fired;
  }

  /** 周期检查：达阈值且未触发则触发回调 */
  tick() {
    if (this.fired) return;
    if (this.sw.elapsed() >= this.threshold) {
      this.fired = true;
      if (typeof this.callback === 'function') {
        try {
          this.callback();
        } catch (e) {
          console.warn('[timer] rest callback error', e);
        }
      }
    }
  }

  /** 销毁定时器（页面卸载或不再需要时调用） */
  destroy() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

/** 全局休息提醒单例 */
export const restTimer = new RestReminder();
