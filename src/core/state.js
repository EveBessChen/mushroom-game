// core/state.js —— 权威游戏状态
// 这是「玩法内核」里的状态部分：只有 core/rules.js 和 core/systems.js 应该修改这些状态。
// 表现层（view/）只能读，不能改。状态不依赖 Three.js / DOM，可以无头测试。

import { MUSHROOM_TYPES } from '../content/index.js';

// 常量（数值调整在这里改）
export const BP_CAP = 4;       // 背篓容量
export const STORAGE_CAP = 10; // 仓库容量
export const MAX_HP = 3;       // 最大血量（3 滴）

// 跨关卡持久库存
export function createInventory() {
  return {
    backpack: [],   // 最多 BP_CAP 格
    storage: [],    // 最多 STORAGE_CAP 格
    scrolls: [],    // 已获得的卷轴类型
    discovered: [], // 已发现的蘑菇类型（图鉴用）
    gold: 0,        // 金币（跨关卡）
    allMushroomTypes: Object.entries(MUSHROOM_TYPES).map(([id, t]) => ({ id, ...t })),
  };
}

// 关卡内状态（每次进关重置）
export function createLevelState() {
  return {
    hp: MAX_HP,
    collectedThisLevel: 0,
    collectedByType: {},
    won: false,
    over: false,
    cabinOpen: false,
    missionComplete: false,
  };
}

// 重置关卡内状态（进关 / 重开本关时调用）
export function resetLevelState(g) {
  g.hp = MAX_HP;
  g.collectedThisLevel = 0;
  g.collectedByType = {};
  g.won = false;
  g.over = false;
  g.cabinOpen = false;
  g.missionComplete = false;
}
