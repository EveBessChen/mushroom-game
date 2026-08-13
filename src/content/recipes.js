// content/recipes.js —— 烹饪配方（唯一事实源）
// 内容数据层：烹饪配方同时被「烹饪界面」(view/ui.js) 和「烹饪规则」(core/rules.js) 读取。
// 之前这份数据在 main.js 和 ui.js 里各写了一份（容易改漏），现在统一到这里。

export const COOKING_RECIPES = [
  { id: 'jianshouqing-omelet', name: '见手青煎蛋', need: { jianshouqing: 2 }, hp: 0.5, gold: 15, icon: '🍳' },
  { id: 'naijiangjun-soup', name: '奶浆菌炖汤', need: { naijiangjun: 2 }, hp: 1, gold: 12, icon: '🍲' },
  { id: 'beef-mushroom', name: '牛肝菌炒肉', need: { niuganjun: 1, jiyoujun: 1 }, hp: 1.5, gold: 25, icon: '🥘' },
  { id: 'hundred-soup', name: '百菌大补汤', need: { jianshouqing: 1, jiyoujun: 1, niuganjun: 1, qingtoujun: 1, naijiangjun: 1 }, hp: 3, gold: 50, icon: '🍛' },
];
