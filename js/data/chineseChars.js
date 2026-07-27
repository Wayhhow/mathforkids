/**
 * data/chineseChars.js
 * 部编版四年级上册语文 · 识字数据
 * 按单元组织（8 个单元），每个单元 15-20 个生字。
 * 每个生字包含：char(汉字)、pinyin(带声调拼音)、word(常用词)、meaning(简要释义)。
 *
 * 数据来源：部编版（统编版）四年级上册语文课本生字表。
 */

export const CHINESE_UNITS = [
  {
    id: 1,
    name: '自然奇观',
    desc: '观潮 · 走月亮 · 繁星',
    chars: [
      { char: '观', pinyin: 'guān', word: '观察', meaning: '观看' },
      { char: '潮', pinyin: 'cháo', word: '潮水', meaning: '海潮' },
      { char: '据', pinyin: 'jù', word: '根据', meaning: '依据' },
      { char: '堤', pinyin: 'dī', word: '堤坝', meaning: '大堤' },
      { char: '阔', pinyin: 'kuò', word: '宽阔', meaning: '广阔' },
      { char: '薄', pinyin: 'bó', word: '薄雾', meaning: '淡薄' },
      { char: '沸', pinyin: 'fèi', word: '沸腾', meaning: '水开了' },
      { char: '涨', pinyin: 'zhǎng', word: '涨潮', meaning: '水位升高' },
      { char: '屹', pinyin: 'yì', word: '屹立', meaning: '稳固地立着' },
      { char: '昂', pinyin: 'áng', word: '昂首', meaning: '高高抬起' },
      { char: '震', pinyin: 'zhèn', word: '震动', meaning: '地震' },
      { char: '霎', pinyin: 'shà', word: '霎时', meaning: '极短的时间' },
      { char: '余', pinyin: 'yú', word: '余波', meaning: '剩余' },
      { char: '淘', pinyin: 'táo', word: '淘气', meaning: '淘洗' },
      { char: '牵', pinyin: 'qiān', word: '牵手', meaning: '拉引' },
      { char: '鹅', pinyin: 'é', word: '白鹅', meaning: '一种家禽' },
      { char: '卵', pinyin: 'luǎn', word: '卵石', meaning: '蛋形' },
      { char: '俗', pinyin: 'sú', word: '风俗', meaning: '习俗' },
      { char: '跃', pinyin: 'yuè', word: '跳跃', meaning: '飞跃' },
      { char: '穗', pinyin: 'suì', word: '稻穗', meaning: '谷物的花实' },
    ],
  },
  {
    id: 2,
    name: '提问与观察',
    desc: '一个豆荚里的五粒豆 · 蝙蝠和雷达 · 呼风唤雨的世纪',
    chars: [
      { char: '豌', pinyin: 'wān', word: '豌豆', meaning: '一种植物' },
      { char: '按', pinyin: 'àn', word: '按照', meaning: '用手压' },
      { char: '适', pinyin: 'shì', word: '舒适', meaning: '合适' },
      { char: '恐', pinyin: 'kǒng', word: '恐怕', meaning: '害怕' },
      { char: '僵', pinyin: 'jiāng', word: '僵硬', meaning: '不能动' },
      { char: '硬', pinyin: 'yìng', word: '坚硬', meaning: '坚固' },
      { char: '枪', pinyin: 'qiāng', word: '手枪', meaning: '一种武器' },
      { char: '探', pinyin: 'tàn', word: '探索', meaning: '试探' },
      { char: '绳', pinyin: 'shéng', word: '绳子', meaning: '绳索' },
      { char: '苍', pinyin: 'cāng', word: '苍蝇', meaning: '青色' },
      { char: '证', pinyin: 'zhèng', word: '证明', meaning: '证据' },
      { char: '唤', pinyin: 'huàn', word: '呼唤', meaning: '叫喊' },
      { char: '技', pinyin: 'jì', word: '技术', meaning: '技能' },
      { char: '获', pinyin: 'huò', word: '获得', meaning: '收获' },
      { char: '赖', pinyin: 'lài', word: '依赖', meaning: '依靠' },
      { char: '潜', pinyin: 'qián', word: '潜水', meaning: '在水面下' },
      { char: '联', pinyin: 'lián', word: '联系', meaning: '联结' },
      { char: '质', pinyin: 'zhì', word: '质量', meaning: '品质' },
      { char: '哲', pinyin: 'zhé', word: '哲学', meaning: '智慧' },
      { char: '碍', pinyin: 'ài', word: '阻碍', meaning: '妨碍' },
    ],
  },
  {
    id: 3,
    name: '观察与发现',
    desc: '爬山虎的脚 · 蟋蟀的住宅',
    chars: [
      { char: '墙', pinyin: 'qiáng', word: '墙壁', meaning: '围墙' },
      { char: '虎', pinyin: 'hǔ', word: '老虎', meaning: '猛兽' },
      { char: '操', pinyin: 'cāo', word: '操场', meaning: '操作' },
      { char: '占', pinyin: 'zhàn', word: '占领', meaning: '占据' },
      { char: '嫩', pinyin: 'nèn', word: '嫩绿', meaning: '娇嫩' },
      { char: '舒', pinyin: 'shū', word: '舒服', meaning: '舒适' },
      { char: '顺', pinyin: 'shùn', word: '顺利', meaning: '顺着' },
      { char: '均', pinyin: 'jūn', word: '均匀', meaning: '平均' },
      { char: '叠', pinyin: 'dié', word: '重叠', meaning: '折叠' },
      { char: '隙', pinyin: 'xì', word: '间隙', meaning: '缝隙' },
      { char: '茎', pinyin: 'jīng', word: '根茎', meaning: '植物的茎' },
      { char: '柄', pinyin: 'bǐng', word: '叶柄', meaning: '把柄' },
      { char: '萎', pinyin: 'wěi', word: '枯萎', meaning: '干枯' },
      { char: '宅', pinyin: 'zhái', word: '住宅', meaning: '住所' },
      { char: '临', pinyin: 'lín', word: '临近', meaning: '面对' },
      { char: '选', pinyin: 'xuǎn', word: '选择', meaning: '挑选' },
      { char: '择', pinyin: 'zé', word: '选择', meaning: '抉择' },
      { char: '址', pinyin: 'zhǐ', word: '地址', meaning: '处所' },
      { char: '良', pinyin: 'liáng', word: '良好', meaning: '优良' },
      { char: '慎', pinyin: 'shèn', word: '谨慎', meaning: '小心' },
    ],
  },
  {
    id: 4,
    name: '神话故事',
    desc: '盘古开天地 · 精卫填海 · 普罗米修斯',
    chars: [
      { char: '盘', pinyin: 'pán', word: '盘子', meaning: '盛器' },
      { char: '翻', pinyin: 'fān', word: '翻开', meaning: '翻转' },
      { char: '劈', pinyin: 'pī', word: '劈开', meaning: '用刀破开' },
      { char: '缓', pinyin: 'huǎn', word: '缓慢', meaning: '不急' },
      { char: '浊', pinyin: 'zhuó', word: '浑浊', meaning: '不清澈' },
      { char: '丈', pinyin: 'zhàng', word: '丈夫', meaning: '长度单位' },
      { char: '厚', pinyin: 'hòu', word: '厚度', meaning: '深厚' },
      { char: '肢', pinyin: 'zhī', word: '肢体', meaning: '四肢' },
      { char: '躯', pinyin: 'qū', word: '躯干', meaning: '身体' },
      { char: '液', pinyin: 'yè', word: '液体', meaning: '汁液' },
      { char: '滋', pinyin: 'zī', word: '滋润', meaning: '滋养' },
      { char: '帝', pinyin: 'dì', word: '皇帝', meaning: '君主' },
      { char: '少', pinyin: 'shào', word: '少年', meaning: '年纪小' },
      { char: '曰', pinyin: 'yuē', word: '子曰', meaning: '叫做' },
      { char: '竭', pinyin: 'jié', word: '竭力', meaning: '尽' },
      { char: '溺', pinyin: 'nì', word: '溺水', meaning: '淹没' },
      { char: '堙', pinyin: 'yīn', word: '堙没', meaning: '填塞' },
      { char: '怨', pinyin: 'yuàn', word: '抱怨', meaning: '怨恨' },
      { char: '惩', pinyin: 'chéng', word: '惩罚', meaning: '处罚' },
      { char: '罚', pinyin: 'fá', word: '罚款', meaning: '处分' },
    ],
  },
  {
    id: 5,
    name: '写事',
    desc: '爬天都峰 · 麻雀 · 为中华之崛起而读书',
    chars: [
      { char: '攀', pinyin: 'pān', word: '攀登', meaning: '抓住东西向上爬' },
      { char: '痕', pinyin: 'hén', word: '痕迹', meaning: '印记' },
      { char: '铁', pinyin: 'tiě', word: '铁路', meaning: '金属' },
      { char: '索', pinyin: 'suǒ', word: '绳索', meaning: '搜索' },
      { char: '狂', pinyin: 'kuáng', word: '狂风', meaning: '猛烈' },
      { char: '袭', pinyin: 'xí', word: '袭击', meaning: '偷袭' },
      { char: '撤', pinyin: 'chè', word: '撤退', meaning: '撤离' },
      { char: '斩', pinyin: 'zhǎn', word: '斩断', meaning: '砍' },
      { char: '截', pinyin: 'jié', word: '截断', meaning: '切断' },
      { char: '隆', pinyin: 'lóng', word: '隆重', meaning: '盛大' },
      { char: '凸', pinyin: 'tū', word: '凸起', meaning: '高出' },
      { char: '崖', pinyin: 'yá', word: '山崖', meaning: '高地的边际' },
      { char: '绕', pinyin: 'rào', word: '绕道', meaning: '环绕' },
      { char: '迅', pinyin: 'xùn', word: '迅速', meaning: '快' },
      { char: '速', pinyin: 'sù', word: '速度', meaning: '快慢' },
      { char: '杂', pinyin: 'zá', word: '杂物', meaning: '混合' },
      { char: '峰', pinyin: 'fēng', word: '山峰', meaning: '高而尖的山顶' },
      { char: '陡', pinyin: 'dǒu', word: '陡峭', meaning: '坡度大' },
      { char: '链', pinyin: 'liàn', word: '链条', meaning: '铁链' },
      { char: '颤', pinyin: 'chàn', word: '颤抖', meaning: '发抖' },
    ],
  },
  {
    id: 6,
    name: '童年生活',
    desc: '牛和鹅 · 一只窝囊的大老虎 · 卡罗纳',
    chars: [
      { char: '舅', pinyin: 'jiù', word: '舅舅', meaning: '母亲的兄弟' },
      { char: '摔', pinyin: 'shuāi', word: '摔倒', meaning: '跌倒' },
      { char: '凭', pinyin: 'píng', word: '凭借', meaning: '依靠' },
      { char: '倦', pinyin: 'juàn', word: '疲倦', meaning: '累了' },
      { char: '宴', pinyin: 'yàn', word: '宴会', meaning: '酒席' },
      { char: '荒', pinyin: 'huāng', word: '荒地', meaning: '荒凉' },
      { char: '塔', pinyin: 'tǎ', word: '宝塔', meaning: '塔形建筑' },
      { char: '膝', pinyin: 'xī', word: '膝盖', meaning: '大腿与小腿连接处' },
      { char: '抛', pinyin: 'pāo', word: '抛弃', meaning: '扔' },
      { char: '萌', pinyin: 'méng', word: '萌芽', meaning: '发芽' },
      { char: '柴', pinyin: 'chái', word: '柴火', meaning: '烧火用的木棍' },
      { char: '煤', pinyin: 'méi', word: '煤炭', meaning: '一种矿物燃料' },
      { char: '餐', pinyin: 'cān', word: '餐厅', meaning: '吃饭' },
      { char: '砸', pinyin: 'zá', word: '砸碎', meaning: '用重物打' },
      { char: '坛', pinyin: 'tán', word: '论坛', meaning: '坛子' },
      { char: '殷', pinyin: 'yīn', word: '殷切', meaning: '深厚' },
      { char: '豁', pinyin: 'huō', word: '豁达', meaning: '开通' },
      { char: '批', pinyin: 'pī', word: '批评', meaning: '批示' },
      { char: '亏', pinyin: 'kuī', word: '亏本', meaning: '损失' },
      { char: '拳', pinyin: 'quán', word: '拳头', meaning: '握紧的手' },
    ],
  },
  {
    id: 7,
    name: '家国情怀',
    desc: '出塞 · 凉州词 · 夏日绝句 · 为中华之崛起而读书',
    chars: [
      { char: '塞', pinyin: 'sài', word: '边塞', meaning: '可做屏障的险要地方' },
      { char: '秦', pinyin: 'qín', word: '秦朝', meaning: '朝代名' },
      { char: '征', pinyin: 'zhēng', word: '长征', meaning: '出征' },
      { char: '词', pinyin: 'cí', word: '词语', meaning: '语言中最小单位' },
      { char: '催', pinyin: 'cuī', word: '催促', meaning: '催赶' },
      { char: '醉', pinyin: 'zuì', word: '喝醉', meaning: '饮酒过量' },
      { char: '项', pinyin: 'xiàng', word: '项目', meaning: '颈的后部' },
      { char: '杰', pinyin: 'jié', word: '杰出', meaning: '才能出众' },
      { char: '魂', pinyin: 'hún', word: '灵魂', meaning: '精神' },
      { char: '亦', pinyin: 'yì', word: '亦是', meaning: '也' },
      { char: '雄', pinyin: 'xióng', word: '英雄', meaning: '强有力的' },
      { char: '伟', pinyin: 'wěi', word: '伟大', meaning: '宏大' },
      { char: '凡', pinyin: 'fán', word: '平凡', meaning: '平常' },
      { char: '崛', pinyin: 'jué', word: '崛起', meaning: '突起' },
      { char: '豪', pinyin: 'háo', word: '自豪', meaning: '气魄大' },
      { char: '铅', pinyin: 'qiān', word: '铅笔', meaning: '一种金属元素' },
      { char: '振', pinyin: 'zhèn', word: '振奋', meaning: '挥动' },
      { char: '胸', pinyin: 'xiōng', word: '胸怀', meaning: '胸膛' },
      { char: '怀', pinyin: 'huái', word: '怀抱', meaning: '心存' },
      { char: '赞', pinyin: 'zàn', word: '赞美', meaning: '夸奖' },
    ],
  },
  {
    id: 8,
    name: '历史故事',
    desc: '王戎不取道旁李 · 西门豹治邺 · 故事二则',
    chars: [
      { char: '戎', pinyin: 'róng', word: '戎装', meaning: '军事' },
      { char: '诸', pinyin: 'zhū', word: '诸位', meaning: '众' },
      { char: '竞', pinyin: 'jìng', word: '竞争', meaning: '比赛' },
      { char: '唯', pinyin: 'wéi', word: '唯一', meaning: '只' },
      { char: '豹', pinyin: 'bào', word: '豹子', meaning: '一种猛兽' },
      { char: '淹', pinyin: 'yān', word: '淹没', meaning: '被水覆盖' },
      { char: '旱', pinyin: 'hàn', word: '干旱', meaning: '长期无雨' },
      { char: '徒', pinyin: 'tú', word: '徒弟', meaning: '步行' },
      { char: '磕', pinyin: 'kē', word: '磕头', meaning: '碰在硬东西上' },
      { char: '淌', pinyin: 'tǎng', word: '淌水', meaning: '流淌' },
      { char: '凿', pinyin: 'záo', word: '开凿', meaning: '挖掘' },
      { char: '拄', pinyin: 'zhǔ', word: '拄拐', meaning: '靠着' },
      { char: '惰', pinyin: 'duò', word: '懒惰', meaning: '懒' },
      { char: '熬', pinyin: 'áo', word: '熬夜', meaning: '久煮' },
      { char: '涉', pinyin: 'shè', word: '涉水', meaning: '徒步过水' },
      { char: '溉', pinyin: 'gài', word: '灌溉', meaning: '浇灌' },
      { char: '娶', pinyin: 'qǔ', word: '娶妻', meaning: '把女子迎回家' },
      { char: '绸', pinyin: 'chóu', word: '丝绸', meaning: '薄而软的丝织品' },
      { char: '吊', pinyin: 'diào', word: '吊桥', meaning: '悬挂' },
      { char: '苇', pinyin: 'wěi', word: '芦苇', meaning: '一种植物' },
    ],
  },
];

/**
 * 获取所有单元的汉字（用于"全部"模式）。
 * @returns {Array} 所有汉字的扁平数组
 */
export function getAllChars() {
  const all = [];
  for (const unit of CHINESE_UNITS) {
    for (const c of unit.chars) {
      all.push({ ...c, unitId: unit.id, unitName: unit.name });
    }
  }
  return all;
}

/**
 * 根据 unitId 获取单元数据。
 * @param {number|string} unitId - 单元ID，'all' 表示全部
 * @returns {Array} 该单元的汉字数组
 */
export function getCharsByUnit(unitId) {
  if (unitId === 'all' || unitId === 0) {
    return getAllChars();
  }
  const unit = CHINESE_UNITS.find((u) => u.id === Number(unitId));
  return unit ? unit.chars.map((c) => ({ ...c, unitId: unit.id, unitName: unit.name })) : [];
}

/** 所有汉字的总数 */
export const TOTAL_CHARS = getAllChars().length;
