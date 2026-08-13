// content.js —— 关卡数据 + 蘑菇种类 + 蘑菇图鉴科普信息

// ============ 蘑菇种类 + 真实图鉴信息 ============
export const MUSHROOM_TYPES = {
  jianshouqing: {
    name: '见手青',
    rarity: 'R',
    color: 0xc0392b,
    mapColor: '#e05545',
    gold: 12,
    nickname: '小人儿菌',
    scientificName: '兰茂牛肝菌 / Lanmaoa asiatica',
    habitat: '云南松林、栎树林；夏秋雨后大量出现。',
    edibility: '可食，但必须充分煮熟。生食或未煮透会引起神经性中毒，据说会看到小人跳舞，故云南人叫它"小人儿菌"。',
    fact: '掰开菌肉或切口处，菌肉会迅速变青蓝色，这正是"见手青"名字的由来。',
  },
  jiyoujun: {
    name: '鸡油菌',
    rarity: 'R',
    color: 0xf39c12,
    mapColor: '#f5a623',
    gold: 10,
    nickname: '黄菌',
    scientificName: '鸡油菌 / Cantharellus cibarius',
    habitat: '松林、针阔混交林；多生于林地落叶层。',
    edibility: '可食，香气浓郁似杏仁味，是世界著名的食用菌。',
    fact: '颜色金黄如鸡油，伞盖像小喇叭，是法式料理里常见的食材。',
  },
  niuganjun: {
    name: '牛肝菌',
    rarity: 'R',
    color: 0x8b5a2b,
    mapColor: '#a06535',
    gold: 10,
    nickname: '黄赖头',
    scientificName: '美味牛肝菌 / Boletus edulis',
    habitat: '云南松、华山松林下；常与松树共生。',
    edibility: '可食，肉质肥厚。注意区分有毒牛肝菌（菌肉变蓝或菌褶红色）。',
    fact: '云南人叫它"黄赖头"，因为它常藏在落叶下面，要赖在地上才能找到。',
  },
  qingtoujun: {
    name: '青头菌',
    rarity: 'R',
    color: 0x27ae60,
    mapColor: '#3cc278',
    gold: 10,
    nickname: '青冈菌',
    scientificName: '变绿红菇 / Russula virescens',
    habitat: '云南松林、青冈栎林；夏秋雨后。',
    edibility: '可食，味道鲜美，是云南人最常吃的菌之一。',
    fact: '菌盖有独特的绿色龟裂纹，像裂开的瓷釉，所以又叫"绿头菌"。',
  },
  naijiangjun: {
    name: '奶浆菌',
    rarity: 'N',
    color: 0xecf0f1,
    mapColor: '#f2f2f2',
    gold: 6,
    nickname: '谷熟菌',
    scientificName: '多汁乳菇 / Lactarius volemus',
    habitat: '松林、栎树林；常成群出现。',
    edibility: '可食，肉质细嫩。掰开会流出白色乳汁（"奶浆"），受伤后慢慢变棕。',
    fact: '云南民间叫它"谷熟菌"，因为它常在稻谷成熟时节大量出现。',
  },
};

// ============ 道具 ============
export const SCROLL_TYPES = {
  cooking: {
    name: '烹饪卷轴',
    icon: '📜',
    color: '#fff2c5',
    description: '奶奶留下的烹饪秘诀。获得后就能在小木屋的灶台上烹饪蘑菇，回复体力。',
  },
};

// ============ 关卡数据 ============
export const LEVELS = {
  'level-01': {
    id: 'level-01',
    name: '山脚松林',
    bounds: 38, // 圆形地图半径
    playerStart: { x: -28, z: 26 },
    cabin: { x: 28, z: -26 },
    river: [
      { x: -38, z: -6 }, { x: -22, z: -2 }, { x: -8, z: -10 },
      { x: 6, z: -3 }, { x: 18, z: -10 }, { x: 38, z: -8 },
    ],
    riverWidth: 4.5,
    // 落石区（多个）
    rockZones: [
      { x: -8, z: 6, radius: 4, warnTime: 2.0, damage: 1 },
    ],
    // 蘑菇定点摆放（17 朵，5 种品类）
    mushrooms: [
      // 见手青 ×5
      { type: 'jianshouqing', x: -22, z: 14 },
      { type: 'jianshouqing', x: -14, z: 22 },
      { type: 'jianshouqing', x: -6, z: 10 },
      { type: 'jianshouqing', x: 6, z: 16 },
      { type: 'jianshouqing', x: 14, z: 10 },
      // 鸡油菌 ×4
      { type: 'jiyoujun', x: -18, z: 6 },
      { type: 'jiyoujun', x: 0, z: 22 },
      { type: 'jiyoujun', x: 10, z: 20 },
      { type: 'jiyoujun', x: 18, z: 14 },
      // 牛肝菌 ×3
      { type: 'niuganjun', x: -26, z: -16 },
      { type: 'niuganjun', x: -8, z: 26 },
      { type: 'niuganjun', x: 16, z: 22 },
      // 青头菌 ×3
      { type: 'qingtoujun', x: -20, z: -18 },
      { type: 'qingtoujun', x: 4, z: -16 },
      { type: 'qingtoujun', x: 20, z: -20 },
      // 奶浆菌 ×2
      { type: 'naijiangjun', x: 22, z: -14 },
      { type: 'naijiangjun', x: 26, z: -18 },
    ],
    // 金币
    golds: [
      { x: -22, z: 10, amount: 10 },
      { x: -10, z: 16, amount: 10 },
      { x: 0, z: 14, amount: 15 },
      { x: 8, z: 12, amount: 10 },
      { x: 14, z: 16, amount: 15 },
      { x: -16, z: -12, amount: 10 },
      { x: 8, z: -18, amount: 15 },
      { x: 22, z: -10, amount: 20 },
    ],
    // 树（[x, z, 大小]）
    trees: [
      [-32, 18, 1.2], [-32, 0, 1.0], [-30, -22, 1.3], [-22, -30, 1.1],
      [-6, -32, 1.2], [6, -32, 1.0], [20, -34, 1.2], [34, -20, 1.3],
      [36, 0, 1.1], [34, 20, 1.2], [18, 32, 1.1], [0, 34, 1.2],
      [-20, 34, 1.0], [-32, 28, 1.1],
      // 中部点缀
      [-14, -2, 0.9], [-16, 2, 0.8], [10, 2, 0.9], [28, 4, 1.0],
      [-26, 6, 0.9], [22, -6, 0.8],
    ],
    // 关卡任务：采 10 朵任意蘑菇
    mission: {
      kind: 'collect-any', // 任意品类，达到数量即完成
      count: 10,
      label: '采 10 朵任意蘑菇',
    },
    // 该关出现的所有蘑菇种类（让玩家可以在这关发现图鉴里的哪些种类）
    discoverable: ['jianshouqing', 'jiyoujun', 'niuganjun', 'qingtoujun', 'naijiangjun'],
  },
  'level-02': {
    id: 'level-02',
    name: '山腰竹林',
    bounds: 42,
    playerStart: { x: -32, z: 30 },
    cabin: { x: 32, z: -30 },
    river: [
      { x: -42, z: 4 }, { x: -24, z: 8 }, { x: -8, z: -2 },
      { x: 8, z: 6 }, { x: 22, z: 0 }, { x: 42, z: 4 },
    ],
    riverWidth: 5,
    // 3 个落石区（难度更高）
    rockZones: [
      { x: -14, z: 8, radius: 4, warnTime: 2.0, damage: 1 },
      { x: 6, z: 14, radius: 4, warnTime: 1.8, damage: 1 },
      { x: 20, z: -8, radius: 4, warnTime: 2.2, damage: 1 },
    ],
    // 蘑菇：仍然是这 5 种（无新蘑菇）
    mushrooms: [
      // 见手青 ×4
      { type: 'jianshouqing', x: -26, z: 16 },
      { type: 'jianshouqing', x: -12, z: 22 },
      { type: 'jianshouqing', x: 0, z: 18 },
      { type: 'jianshouqing', x: 18, z: 18 },
      // 鸡油菌 ×4
      { type: 'jiyoujun', x: -22, z: 8 },
      { type: 'jiyoujun', x: -2, z: 28 },
      { type: 'jiyoujun', x: 14, z: 26 },
      { type: 'jiyoujun', x: 24, z: 14 },
      // 牛肝菌 ×4
      { type: 'niuganjun', x: -28, z: -18 },
      { type: 'niuganjun', x: -10, z: 30 },
      { type: 'niuganjun', x: 16, z: 28 },
      { type: 'niuganjun', x: 26, z: -16 },
      // 青头菌 ×3
      { type: 'qingtoujun', x: -22, z: -22 },
      { type: 'qingtoujun', x: 4, z: -22 },
      { type: 'qingtoujun', x: 24, z: -22 },
      // 奶浆菌 ×3
      { type: 'naijiangjun', x: 22, z: -12 },
      { type: 'naijiangjun', x: 28, z: -18 },
      { type: 'naijiangjun', x: 30, z: -22 },
    ],
    // 烹饪卷轴（第2关触发烹饪系统的关键道具）
    scrolls: [
      { type: 'cooking', x: 6, z: -16 },
    ],
    golds: [
      { x: -22, z: 12, amount: 12 },
      { x: -10, z: 18, amount: 10 },
      { x: 0, z: 14, amount: 18 },
      { x: 12, z: 14, amount: 12 },
      { x: 20, z: 18, amount: 18 },
      { x: -18, z: -14, amount: 12 },
      { x: 4, z: -22, amount: 18 },
      { x: 22, z: -8, amount: 25 },
      { x: 0, z: 6, amount: 12 },
    ],
    trees: [
      [-36, 20, 1.2], [-36, 0, 1.0], [-34, -22, 1.3], [-22, -34, 1.1],
      [-2, -36, 1.2], [12, -36, 1.0], [26, -38, 1.2], [38, -22, 1.3],
      [38, 0, 1.1], [36, 22, 1.2], [18, 36, 1.1], [0, 38, 1.2],
      [-20, 38, 1.0], [-36, 32, 1.1],
      // 竹林点缀（更高的竹子）
      [-14, -2, 1.4], [-18, 2, 1.3], [12, 2, 1.4], [30, 4, 1.4],
      [-26, 6, 1.3], [22, -6, 1.4], [-12, 12, 1.4], [16, 10, 1.4],
    ],
    // 关卡任务：采 5 种蘑菇各 1 朵（"5 个特定蘑菇" = 每种至少 1 朵）
    mission: {
      kind: 'collect-each',
      // 每种蘑菇至少 1 朵
      types: ['jianshouqing', 'jiyoujun', 'niuganjun', 'qingtoujun', 'naijiangjun'],
      label: '5 种蘑菇各采 1 朵',
    },
    discoverable: ['jianshouqing', 'jiyoujun', 'niuganjun', 'qingtoujun', 'naijiangjun'],
  },
};

// ============ 活动关卡（可变，单一） ============
let _activeLevelId = 'level-01';
export function getLevel() { return LEVELS[_activeLevelId]; }
export function getLevelId() { return _activeLevelId; }
export function setLevel(id) {
  if (LEVELS[id]) { _activeLevelId = id; return LEVELS[id]; }
  return null;
}
export function getAllLevels() { return Object.values(LEVELS); }

// 向后兼容：旧的 import { LEVEL } 也指向当前关卡
export const LEVEL = new Proxy({}, {
  get(_, key) { return getLevel()[key]; },
  has(_, key) { return key in getLevel(); },
});