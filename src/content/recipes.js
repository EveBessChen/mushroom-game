// content/recipes.js —— 烹饪配方（唯一事实源）
// 内容数据层：烹饪配方同时被「烹饪界面」(view/ui.js) 和「烹饪规则」(core/rules.js) 读取。
//
// 字段说明：
//   id          配方唯一 id（卷轴用它来解锁）
//   name        菜名
//   icon        图标
//   ingredients 所需食材 { 食材id: 数量 }（食材 id 见 ingredients.js）
//   hp          回血量（游戏中上限 3 滴，超出被截断）
//   gold        做好后额外卖得的金币
//   unlock      'starter' = 默认解锁；否则 = 需要卷轴（卷轴 id 同配方 id）
//   desc        一句话介绍
//
// 设计规则：
//   - 前 5 个是「基础菜」（只用菌菇，不用特殊食材）
//   - 前 3 个默认解锁（单菇或双菇组合，找到蘑菇就能做）
//   - 后面 15 个是「进阶菜」，需要鸡蛋/大米/腊肉等特殊食材（这些食材在后面的剧情里才获得）

export const COOKING_RECIPES = [
  // ===== 基础菜（纯菌菇，前 5 个）=====
  { id: 'qingzhu-tang', name: '清煮蘑菇汤', icon: '🍲', ingredients: { naijiangjun: 2 }, hp: 0.5, gold: 12, unlock: 'starter', desc: '把奶浆菌丢进水里慢慢煮，暖暖的一锅汤。' },
  { id: 'qingchao-jianshouqing', name: '清炒见手青', icon: '🍳', ingredients: { jianshouqing: 2 }, hp: 0.5, gold: 15, unlock: 'starter', desc: '见手青一定要炒熟！炒熟了才安全好吃。' },
  { id: 'shuanggu-xiaochao', name: '双菇小炒', icon: '🥘', ingredients: { jiyoujun: 1, qingtoujun: 1 }, hp: 1, gold: 20, unlock: 'starter', desc: '鸡油菌配青头菌，两种香气混在一起。' },
  { id: 'niuganjun-menfan', name: '牛肝菌焖饭', icon: '🍚', ingredients: { niuganjun: 1, jiyoujun: 1 }, hp: 1.5, gold: 25, unlock: 'scroll', desc: '牛肝菌的肉香渗进米饭里，越吃越香。' },
  { id: 'shijin-juntang', name: '什锦菌菇汤', icon: '🍲', ingredients: { jianshouqing: 1, jiyoujun: 1, qingtoujun: 1 }, hp: 1.5, gold: 30, unlock: 'scroll', desc: '三种蘑菇一起煮，汤鲜得很。' },

  // ===== 进阶菜（菌菇 + 特殊食材，后 15 个）=====
  { id: 'jianshouqing-chaodan', name: '见手青炒蛋', icon: '🍳', ingredients: { jianshouqing: 2, egg: 2 }, hp: 2, gold: 40, unlock: 'scroll', desc: '见手青和鸡蛋一起炒，云南人的家常菜。' },
  { id: 'jiyoujun-chaodan', name: '鸡油菌炒蛋', icon: '🍳', ingredients: { jiyoujun: 2, egg: 1 }, hp: 2, gold: 35, unlock: 'scroll', desc: '金黄的鸡油菌配嫩鸡蛋，香喷喷。' },
  { id: 'niuganjun-chaorou', name: '牛肝菌炒腊肉', icon: '🥘', ingredients: { niuganjun: 2, cured_meat: 1 }, hp: 2.5, gold: 45, unlock: 'scroll', desc: '腊肉的咸香把牛肝菌的鲜都带出来了。' },
  { id: 'qingtoujun-menfan', name: '青头菌焖饭', icon: '🍚', ingredients: { qingtoujun: 2, rice: 2 }, hp: 2, gold: 35, unlock: 'scroll', desc: '青头菌焖进饭里，清香扑鼻。' },
  { id: 'naijiangjun-yecong-tang', name: '奶浆菌野葱汤', icon: '🍲', ingredients: { naijiangjun: 2, wild_garlic: 1 }, hp: 1.5, gold: 25, unlock: 'scroll', desc: '撒一把野葱，奶浆菌汤更香了。' },
  { id: 'shijin-chaodan', name: '什锦菌炒蛋', icon: '🍳', ingredients: { jianshouqing: 1, jiyoujun: 1, egg: 2 }, hp: 2.5, gold: 50, unlock: 'scroll', desc: '各种蘑菇和鸡蛋炒一大盘，超满足。' },
  { id: 'mizhi-kaojun', name: '蜜汁烤鸡油菌', icon: '🍯', ingredients: { jiyoujun: 2, honey: 1 }, hp: 2, gold: 40, unlock: 'scroll', desc: '刷上野蜂蜜烤，甜丝丝的。' },
  { id: 'xiangla-junsi', name: '香辣菌丝', icon: '🌶️', ingredients: { niuganjun: 1, jianshouqing: 1, chili: 1 }, hp: 2, gold: 35, unlock: 'scroll', desc: '放点干辣椒，香辣又开胃。' },
  { id: 'larou-shuanggu-bao', name: '腊肉双菇煲', icon: '🍲', ingredients: { jiyoujun: 1, qingtoujun: 1, cured_meat: 1 }, hp: 2.5, gold: 45, unlock: 'scroll', desc: '腊肉和双菇在锅里咕嘟咕嘟。' },
  { id: 'jungu-danhua-zhou', name: '菌菇蛋花粥', icon: '🍚', ingredients: { rice: 2, egg: 1, naijiangjun: 1 }, hp: 2.5, gold: 40, unlock: 'scroll', desc: '软软的粥里飘着蛋花和菌香。' },
  { id: 'yecong-chao-jianshouqing', name: '野葱炒见手青', icon: '🥘', ingredients: { jianshouqing: 2, wild_garlic: 1 }, hp: 1.5, gold: 30, unlock: 'scroll', desc: '野葱提味，见手青炒得香喷喷。' },
  { id: 'fengmi-juntang', name: '蜂蜜菌菇甜汤', icon: '🍲', ingredients: { qingtoujun: 2, honey: 1 }, hp: 2, gold: 35, unlock: 'scroll', desc: '甜甜的菌菇汤，喝一口暖暖的。' },
  { id: 'shanzhen-laweifan', name: '山珍腊味饭', icon: '🍚', ingredients: { rice: 2, niuganjun: 1, cured_meat: 1 }, hp: 3, gold: 55, unlock: 'scroll', desc: '山里的菌和腊肉焖成一锅饭，香得不得了。' },
  { id: 'wuxian-dabutang', name: '五鲜大补汤', icon: '🍲', ingredients: { jianshouqing: 1, jiyoujun: 1, qingtoujun: 1, niuganjun: 1, naijiangjun: 1 }, hp: 3, gold: 60, unlock: 'scroll', desc: '五种蘑菇一起炖，喝了浑身是劲！' },
  { id: 'qicai-moguwang-tang', name: '七彩蘑菇王汤', icon: '🌈', ingredients: { jianshouqing: 1, jiyoujun: 1, qingtoujun: 1, niuganjun: 1, naijiangjun: 1, honey: 1 }, hp: 3, gold: 80, unlock: 'scroll', desc: '传说中能治好奶奶病的七彩蘑菇汤！（终极料理）' },
];

// 便捷查询：按 id 找配方
export function getRecipe(id) {
  return COOKING_RECIPES.find(r => r.id === id);
}
