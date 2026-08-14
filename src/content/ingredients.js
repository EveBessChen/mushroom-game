// content/ingredients.js —— 食材（蘑菇 + 特殊食材）的统一定义
// 内容数据层：烹饪系统里所有能进「石锅」的食材都在这张表里。
// 蘑菇来自 mushrooms.js，特殊食材（鸡蛋/大米等）在这里定义，它们在后面的剧情里才会获得。

import { MUSHROOM_TYPES } from './mushrooms.js';

// 特殊食材：目前游戏里还没有获取途径（后面的剧情/关卡会加入）
export const SPECIAL_INGREDIENTS = {
  egg: {
    name: '鸡蛋', icon: '🥚', color: 0xf3e5c0,
    obtain: '后面的剧情里获得', description: '土鸡下的蛋，炒起来特别香。',
  },
  rice: {
    name: '大米', icon: '🍚', color: 0xffffff,
    obtain: '后面的剧情里获得', description: '白花花的米，焖饭、煮粥都好吃。',
  },
  wild_garlic: {
    name: '野葱', icon: '🧅', color: 0x7cb342,
    obtain: '后面的剧情里获得', description: '山里采的野葱，提鲜一绝。',
  },
  cured_meat: {
    name: '腊肉', icon: '🥓', color: 0xb04a3c,
    obtain: '后面的剧情里获得', description: '奶奶腌的腊肉，咸香扑鼻。',
  },
  chili: {
    name: '干辣椒', icon: '🌶️', color: 0xd23c2a,
    obtain: '后面的剧情里获得', description: '晒干的辣椒，放一点就香辣开胃。',
  },
  honey: {
    name: '野蜂蜜', icon: '🍯', color: 0xe8a33d,
    obtain: '后面的剧情里获得', description: '山里采的野蜂蜜，甜丝丝的。',
  },
};

// 统一食材表：蘑菇（补 icon）+ 特殊食材。烹饪 UI 用它查名称/图标/颜色。
export const INGREDIENT_TYPES = {
  ...Object.fromEntries(Object.entries(MUSHROOM_TYPES).map(([id, t]) => [id, { ...t, icon: '🍄' }])),
  ...SPECIAL_INGREDIENTS,
};

// 判断某个食材 id 是不是特殊食材（还没法在野外采到）
export function isSpecialIngredient(id) {
  return Object.prototype.hasOwnProperty.call(SPECIAL_INGREDIENTS, id);
}
