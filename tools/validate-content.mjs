// V0 内容校验：检查内容数据层的 schema、ID 引用、数值范围、坐标合法性。
// 用法：node tools/validate-content.mjs
import { MUSHROOM_TYPES, INGREDIENT_TYPES, LEVELS, COOKING_RECIPES } from '../src/content/index.js';

let errors = 0;
const fail = (msg) => { errors++; console.error('  ✗', msg); };
const ok = (msg) => console.log('  ✓', msg);

// 1. 蘑菇图鉴：必填字段 + 稀有度 + 数值
const RARITIES = ['UR', 'SSR', 'SR', 'R', 'N'];
for (const [id, t] of Object.entries(MUSHROOM_TYPES)) {
  for (const f of ['name', 'rarity', 'color', 'gold', 'scientificName', 'habitat', 'edibility', 'fact']) {
    if (t[f] === undefined) fail(`蘑菇 ${id} 缺少字段 ${f}`);
  }
  if (!RARITIES.includes(t.rarity)) fail(`蘑菇 ${id} 稀有度非法: ${t.rarity}`);
  if (t.gold < 0) fail(`蘑菇 ${id} 金币为负: ${t.gold}`);
}
ok(`蘑菇图鉴 ${Object.keys(MUSHROOM_TYPES).length} 种字段齐全`);

// 2. 关卡：引用、坐标范围、任务
for (const [lid, lvl] of Object.entries(LEVELS)) {
  const b = lvl.bounds;
  if (!lvl.id || lvl.id !== lid) fail(`${lid} 的 id 与键不一致`);
  if (!(b > 0)) fail(`${lid} bounds 非法`);

  for (const m of lvl.mushrooms) {
    if (!MUSHROOM_TYPES[m.type]) fail(`${lid} 蘑菇类型不存在: ${m.type}`);
    if (Math.hypot(m.x, m.z) > b) fail(`${lid} 蘑菇越界: ${m.type} (${m.x}, ${m.z})`);
  }
  for (const rz of (lvl.rockZones || [])) {
    if (Math.hypot(rz.x, rz.z) > b) fail(`${lid} 落石区越界: (${rz.x}, ${rz.z})`);
    if (!(rz.damage > 0)) fail(`${lid} 落石伤害非法`);
  }
  for (const s of (lvl.scrolls || [])) {
    if (!COOKING_RECIPES.some(r => r.id === s.recipeId)) fail(`${lid} 卷轴解锁的配方不存在: ${s.recipeId}`);
    if (Math.hypot(s.x, s.z) > b + 8) fail(`${lid} 卷轴越界: ${s.recipeId} (${s.x}, ${s.z})`);
  }
  for (const br of (lvl.bridges || [])) {
    // 桥中心在 bounds+5 内（可以贴边）+ halfX/halfZ 合法且小于 10
    if (Math.hypot(br.x, br.z) > b + 5) fail(`${lid} 桥中心越界: (${br.x}, ${br.z})`);
    if (!(br.halfX > 0 && br.halfZ > 0)) fail(`${lid} 桥半宽非法: ${JSON.stringify(br)}`);
    if (br.halfX > 10 || br.halfZ > 10) fail(`${lid} 桥过大: 半宽 ${br.halfX}/${br.halfZ}`);
  }
  // 出生点/小木屋是圆形地图边缘的地标（略超 bounds 是设计意图：
  // 玩家移动边界是 bounds-2，进木屋触发距离 6.5，故允许 bounds+8 内的地标）
  if (Math.hypot(lvl.playerStart.x, lvl.playerStart.z) > b + 8) fail(`${lid} 出生点太远`);
  if (Math.hypot(lvl.cabin.x, lvl.cabin.z) > b + 8) fail(`${lid} 小木屋太远`);

  const m = lvl.mission;
  if (m.kind === 'collect-any') {
    if (!(m.count > 0)) fail(`${lid} collect-any 数量非法`);
  } else if (m.kind === 'collect-each') {
    if (!m.types || m.types.length === 0) fail(`${lid} collect-each 缺 types`);
    for (const t of (m.types || [])) if (!MUSHROOM_TYPES[t]) fail(`${lid} mission 类型不存在: ${t}`);
  } else {
    fail(`${lid} mission.kind 非法: ${m.kind}`);
  }

  for (const t of (lvl.discoverable || [])) if (!MUSHROOM_TYPES[t]) fail(`${lid} discoverable 类型不存在: ${t}`);
  ok(`关卡 ${lid}（${lvl.name}）校验通过`);
}

// 3. 烹饪配方：原料引用、数值、解锁方式
const RECIPE_IDS = new Set();
let starterCount = 0;
for (const r of COOKING_RECIPES) {
  if (!r.id) fail('存在无 id 的配方');
  if (RECIPE_IDS.has(r.id)) fail(`配方 id 重复: ${r.id}`);
  RECIPE_IDS.add(r.id);
  if (!r.name) fail(`配方 ${r.id} 缺少 name`);
  if (!r.ingredients || Object.keys(r.ingredients).length === 0) fail(`配方「${r.name}」缺少食材`);
  for (const id of Object.keys(r.ingredients)) {
    if (!INGREDIENT_TYPES[id]) fail(`配方「${r.name}」食材不存在: ${id}`);
  }
  if (!(r.hp > 0)) fail(`配方「${r.name}」回复量非法: ${r.hp}`);
  if (!(r.gold >= 0)) fail(`配方「${r.name}」金币为负: ${r.gold}`);
  if (r.unlock !== 'starter' && r.unlock !== 'scroll') fail(`配方「${r.name}」unlock 非法: ${r.unlock}`);
  if (r.unlock === 'starter') starterCount++;
}
ok(`烹饪配方 ${COOKING_RECIPES.length} 个引用合法（其中默认解锁 ${starterCount} 个）`);

// 4. 配方数量与基础菜数量（用户要求：总量 20，前 5 个纯菌菇）
if (COOKING_RECIPES.length !== 20) fail(`配方总数应为 20，实际 ${COOKING_RECIPES.length}`);
const basicCount = COOKING_RECIPES.filter(r => Object.keys(r.ingredients).every(id => MUSHROOM_TYPES[id])).length;
if (basicCount < 5) fail(`基础菜（纯菌菇）应至少 5 个，实际 ${basicCount}`);
ok(`基础菜（纯菌菇）${basicCount} 个`);

console.log(errors === 0 ? '\n✅ V0 内容校验全部通过' : `\n❌ V0 校验发现 ${errors} 个问题`);
process.exit(errors === 0 ? 0 : 1);
