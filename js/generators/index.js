/**
 * generators/index.js
 * 出题注册表：areaId/levelId → generator。
 * 统一入口 generate(areaId, levelId, rng) → Question
 */

import * as bigNumber from './bigNumber.js';
import * as multiplication from './multiplication.js';
import * as arithmetic from './arithmetic.js';
import * as division from './division.js';
import * as decimal from './decimal.js';
import * as teensMul from './teensMul.js';
import * as mentalMath from './mentalMath.js';

/**
 * 区域配置（与 UI 配色、关卡地图对应）
 */
export const AREAS = [
  {
    id: 'big',
    name: '大数的认识',
    theme: '数字星球',
    color: '#3FA9F5',
    icon: '🌍',
    desc: '读写、比较、改写大数',
    levels: 5,
    generator: bigNumber,
  },
  {
    id: 'mul',
    name: '三位数乘两位数',
    theme: '乘法城堡',
    color: '#FF9F40',
    icon: '🏰',
    desc: '笔算乘法、竖式计算',
    levels: 5,
    generator: multiplication,
  },
  {
    id: 'law',
    name: '运算律',
    theme: '魔法森林',
    color: '#5BC85B',
    icon: '🌲',
    desc: '运算律识别与简便运算',
    levels: 5,
    generator: arithmetic,
  },
  {
    id: 'div',
    name: '三位数除以两位数',
    theme: '除法矿山',
    color: '#9B6EE8',
    icon: '⛏️',
    desc: '笔算除法、试商调商',
    levels: 5,
    generator: division,
  },
  {
    id: 'decimal',
    name: '小数计算',
    theme: '小数海洋',
    color: '#00B8A9',
    icon: '🌊',
    desc: '小数加减乘除竖式',
    levels: 5,
    generator: decimal,
  },
  {
    id: 'teens',
    name: '十几乘十几',
    theme: '速算乐园',
    color: '#F78FB3',
    icon: '⚡',
    desc: '速算法巧算',
    levels: 5,
    generator: teensMul,
  },
  {
    id: 'mental',
    name: '口算训练',
    theme: '口算竞技场',
    color: '#FFD93D',
    icon: '🏁',
    desc: '基础口算练习',
    levels: 5,
    generator: mentalMath,
  },
];

/** 关卡名称表（用于UI显示） */
export const LEVEL_NAMES = {
  big: ['读万以内数', '读亿以内含0数', '比较大小', '大数改写', '四舍五入'],
  mul: ['基础乘法', '进位乘法', '中间有0', '末尾有0', '综合与估算'],
  law: ['识别运算律', '运算律填空', '加法简便', '乘法简便', '综合练习'],
  div: ['整十数除法', '商一位数', '商两位数', '试商调商', '综合与余数'],
  decimal: ['小数加法', '小数减法', '小数乘法', '小数除法', '综合练习'],
  teens: ['入门速算', '全部十几', '进位练习', '求和进位', '综合速算'],
  mental: ['一位数加减', '两位数加减', '乘除口诀', '两位数运算', '混合运算'],
};

/**
 * 生成一道题目。
 * @param {string} areaId  区域ID：'big' | 'mul' | 'law' | 'div' | 'decimal' | 'teens' | 'mental'
 * @param {number} levelId 关卡ID：1~5
 * @param {Function} [rng] 随机数生成器（默认 Math.random，可传种子便于测试）
 * @returns {object} Question 对象
 */
export function generate(areaId, levelId, rng = Math.random) {
  const area = AREAS.find((a) => a.id === areaId);
  if (!area) throw new Error(`未知区域: ${areaId}`);
  return area.generator.generate(levelId, rng);
}

/** 获取区域配置 */
export function getArea(areaId) {
  return AREAS.find((a) => a.id === areaId) ?? null;
}

/** 获取关卡名称 */
export function getLevelName(areaId, levelId) {
  const names = LEVEL_NAMES[areaId];
  if (!names) return `第${levelId}关`;
  return names[levelId - 1] ?? `第${levelId}关`;
}
