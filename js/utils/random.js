/**
 * random.js
 * 随机数工具：randInt / randPick / shuffle / createRng。
 * 纯函数，无副作用，支持种子随机便于测试。
 */

/** 返回 [min, max] 闭区间内的随机整数 */
export function randInt(min, max, rng = Math.random) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

/** 从数组中随机取一个元素 */
export function randPick(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length)];
}

/** Fisher–Yates 洗牌，返回新数组（不改原数组） */
export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 返回 true 的概率为 p（默认 0.5） */
export function randBool(p = 0.5, rng = Math.random) {
  return rng() < p;
}

/**
 * 创建带种子的伪随机数生成器（mulberry32）。
 * 同一种子产生同一序列，便于测试复现。
 * 返回函数 () => number ∈ [0, 1)。
 */
export function createRng(seed) {
  let s = seed >>> 0;
  return function () {
    s |= 0;
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
