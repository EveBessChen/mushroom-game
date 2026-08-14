// content/levels.js —— 关卡数据（LEVELS 字典 + 当前关卡切换）
// 内容数据层：关卡的地形、蘑菇摆放、金币、树、落石、任务、卷轴都是纯数据。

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
    // 木桥（玩家过河用）：桥面横跨河流（河大致东西走向 → 桥南北走向）。
    // halfX = 沿河半宽（沿 X 轴），halfZ = 跨河半长（沿 Z 轴，两头各搭在河两岸）。
    // 河宽 4.5，跨河半长 3.5（桥长 7）足以搭到南北两岸；沿河半宽 2（桥宽 4）够宽好走。
    bridges: [
      { x: 0, z: -7, halfX: 2, halfZ: 3.5 },
    ],
    // 落石区（多个）
    rockZones: [
      { x: -8, z: 6, radius: 4, warnTime: 2.0, damage: 1 },
    ],
    // 蘑菇定点摆放（12 朵，5 种品类）
    mushrooms: [
      // 见手青 ×3
      { type: 'jianshouqing', x: -22, z: 14 },
      { type: 'jianshouqing', x: -14, z: 22 },
      { type: 'jianshouqing', x: 14, z: 10 },
      // 鸡油菌 ×3
      { type: 'jiyoujun', x: -18, z: 6 },
      { type: 'jiyoujun', x: 0, z: 22 },
      { type: 'jiyoujun', x: 18, z: 14 },
      // 牛肝菌 ×2
      { type: 'niuganjun', x: -26, z: -16 },
      { type: 'niuganjun', x: 16, z: 22 },
      // 青头菌 ×2
      { type: 'qingtoujun', x: -20, z: -18 },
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
    // 烹饪卷轴（每个卷轴解锁一道菜谱，重复拾取不会解锁新的）
    scrolls: [
      { recipeId: 'niuganjun-menfan', x: 20, z: 6 },
      { recipeId: 'shijin-juntang', x: -18, z: 12 },
      { recipeId: 'jianshouqing-chaodan', x: 10, z: 20 },
      { recipeId: 'naijiangjun-yecong-tang', x: -10, z: 18 },
      { recipeId: 'mizhi-kaojun', x: 24, z: 0 },
    ],
    // 树（[x, z, 大小]）
    trees: [
      // 外围树林（一圈围墙，玩家到不了，纯装饰）
      [-32, 18, 1.2], [-32, 0, 1.0], [-30, -22, 1.3], [-22, -30, 1.1],
      [-6, -32, 1.2], [6, -32, 1.0], [20, -34, 1.2], [34, -20, 1.3],
      [36, 0, 1.1], [34, 20, 1.2], [18, 32, 1.1], [0, 34, 1.2],
      [-20, 34, 1.0], [-32, 28, 1.1],
      // 中部点缀
      [-14, -2, 0.9], [-16, 2, 0.8], [10, 2, 0.9], [28, 4, 1.0],
      [-26, 6, 0.9], [22, -6, 0.8],
      // 北侧稀疏林（河以北）
      [-12, -18, 0.9], [6, -22, 0.9], [16, -14, 0.9], [-24, -12, 1.0],
      [30, -14, 0.9],
      // 南侧稀疏林（河以南）
      [4, 16, 0.9], [-8, 22, 0.9], [22, 12, 0.9], [-30, 10, 1.0],
      [12, 28, 0.9],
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
    // 木桥：跨河半长 3.8（桥长 7.6 搭到南北两岸，河宽 5），沿河半宽 2.2（桥宽 4.4）。
    bridges: [
      { x: 0, z: 2, halfX: 2.2, halfZ: 3.8 },
    ],
    // 3 个落石区（难度更高）
    rockZones: [
      { x: -14, z: 8, radius: 4, warnTime: 2.0, damage: 1 },
      { x: 6, z: 14, radius: 4, warnTime: 1.8, damage: 1 },
      { x: 20, z: -8, radius: 4, warnTime: 2.2, damage: 1 },
    ],
    // 蘑菇：仍然是这 5 种（无新蘑菇，12 朵）
    mushrooms: [
      // 见手青 ×3
      { type: 'jianshouqing', x: -26, z: 16 },
      { type: 'jianshouqing', x: -12, z: 22 },
      { type: 'jianshouqing', x: 18, z: 18 },
      // 鸡油菌 ×2
      { type: 'jiyoujun', x: -22, z: 8 },
      { type: 'jiyoujun', x: 14, z: 26 },
      // 牛肝菌 ×3
      { type: 'niuganjun', x: -28, z: -18 },
      { type: 'niuganjun', x: 16, z: 28 },
      { type: 'niuganjun', x: 26, z: -16 },
      // 青头菌 ×2
      { type: 'qingtoujun', x: -22, z: -22 },
      { type: 'qingtoujun', x: 24, z: -22 },
      // 奶浆菌 ×2
      { type: 'naijiangjun', x: 22, z: -12 },
      { type: 'naijiangjun', x: 30, z: -22 },
    ],
    // 烹饪卷轴（每个卷轴解锁一道菜谱，重复拾取不会解锁新的）
    scrolls: [
      { recipeId: 'jiyoujun-chaodan', x: -14, z: 16 },
      { recipeId: 'niuganjun-chaorou', x: 10, z: 22 },
      { recipeId: 'xiangla-junsi', x: -4, z: -14 },
      { recipeId: 'larou-shuanggu-bao', x: 18, z: 10 },
      { recipeId: 'yecong-chao-jianshouqing', x: 0, z: -18 },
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
      // 外围树林
      [-36, 20, 1.2], [-36, 0, 1.0], [-34, -22, 1.3], [-22, -34, 1.1],
      [-2, -36, 1.2], [12, -36, 1.0], [26, -38, 1.2], [38, -22, 1.3],
      [38, 0, 1.1], [36, 22, 1.2], [18, 36, 1.1], [0, 38, 1.2],
      [-20, 38, 1.0], [-36, 32, 1.1],
      // 竹林点缀（更高的竹子，重排到河外/安全区）
      [-16, -10, 1.4], [-6, -20, 1.3], [18, -16, 1.4], [-28, -12, 1.3],
      [4, 26, 1.4], [-16, 30, 1.3], [28, 20, 1.4], [16, 8, 1.3],
      // 北侧稀疏林（河以北）
      [-10, -16, 0.9], [10, -24, 1.0], [20, -18, 0.9], [-34, -8, 1.0],
      [6, -10, 0.9],
      // 南侧稀疏林（河以南）
      [-6, 22, 0.9], [10, 30, 1.0], [26, 24, 0.9], [-26, 20, 0.9],
      [20, 26, 0.9],
    ],
    // 关卡任务：采 5 种蘑菇各 1 朵
    mission: {
      kind: 'collect-each',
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
