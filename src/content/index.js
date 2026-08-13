// content/index.js —— 内容数据层统一出口
// 其它层从这里读取内容，不要直接 import 子文件（除非你知道自己在做什么）。

export { MUSHROOM_TYPES } from './mushrooms.js';
export { SCROLL_TYPES } from './items.js';
export { LEVELS, LEVEL, getLevel, getLevelId, setLevel, getAllLevels } from './levels.js';
export { COOKING_RECIPES } from './recipes.js';
