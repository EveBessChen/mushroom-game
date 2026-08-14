// V1 无头测试：验证 core/rules.js 的纯函数规则（不需要浏览器、不需要画面）。
// 用法：node tools/test-core.mjs
import assert from 'node:assert';
import {
  movePlayer, missionProgress, isMissionComplete, applyDamage,
  isRecipeUnlocked, totalIngredients, canCookRecipe, applyCookCost,
  addToPot, removeFromPot, potMatchesRecipe,
  moveBetweenZones, addItem,
} from '../src/core/rules.js';
import { groundHeight, sampleRiverColliders, isOnBridge } from '../src/core/terrain.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓', name); }
  catch (e) { failed++; console.error('  ✗', name, '\n     ', e.message); }
}

// ---- 移动规则 ----
test('movePlayer 前进', () => {
  const r = movePlayer({ x: 0, z: 0 }, Math.PI, { x: 0, y: 1 }, 0, 0.1, 38, []);
  assert.ok(r.z > 0, '应朝 +z 前进');
  assert.ok(r.moving);
});

test('movePlayer 无输入时不动', () => {
  const r = movePlayer({ x: 5, z: 5 }, Math.PI, { x: 0, y: 0 }, 0, 0.1, 38, []);
  assert.equal(r.x, 5);
  assert.equal(r.z, 5);
  assert.ok(!r.moving);
});

test('movePlayer 边界限制', () => {
  const bounds = 38;
  const r = movePlayer({ x: bounds - 2, z: 0 }, Math.PI, { x: 1, y: 0 }, 0, 1.0, bounds, []);
  assert.ok(Math.hypot(r.x, r.z) <= bounds - 2 + 0.001, `不能超出边界（实际 ${Math.hypot(r.x, r.z)}）`);
});

test('movePlayer 碰撞推挤', () => {
  const colliders = [{ x: 0, z: 1, r: 0.9 }];
  const r = movePlayer({ x: 0, z: 0 }, Math.PI, { x: 0, y: 1 }, 0, 0.1, 38, colliders);
  const d = Math.hypot(r.x - 0, r.z - 1);
  assert.ok(d >= 1.49, `碰撞后距离应 >= 1.5（实际 ${d}）`);
});

// ---- 任务规则 ----
test('mission collect-any 完成', () => {
  const m = { kind: 'collect-any', count: 10 };
  assert.ok(isMissionComplete(m, 10, {}));
  assert.ok(!isMissionComplete(m, 9, {}));
});

test('mission collect-each 完成', () => {
  const m = { kind: 'collect-each', types: ['a', 'b', 'c'] };
  assert.ok(isMissionComplete(m, 0, { a: 1, b: 1, c: 1 }));
  assert.ok(!isMissionComplete(m, 0, { a: 1, b: 1 }));
});

test('missionProgress 进度数', () => {
  const p = missionProgress({ kind: 'collect-any', count: 10 }, 4, {});
  assert.deepEqual({ current: p.current, total: p.total }, { current: 4, total: 10 });
});

// ---- 受伤 ----
test('applyDamage 不低于 0', () => {
  assert.equal(applyDamage(1, 2), 0);
  assert.equal(applyDamage(3, 1), 2);
});

// ---- 烹饪 ----
test('isRecipeUnlocked starter 默认解锁', () => {
  assert.ok(isRecipeUnlocked({ id: 'a', unlock: 'starter' }, []));
});

test('isRecipeUnlocked 卷轴配方需在解锁列表里', () => {
  assert.ok(isRecipeUnlocked({ id: 'a', unlock: 'scroll' }, ['a']));
  assert.ok(!isRecipeUnlocked({ id: 'a', unlock: 'scroll' }, []));
  assert.ok(!isRecipeUnlocked({ id: 'a', unlock: 'scroll' }, ['b']));
});

test('totalIngredients 合并背篓+仓库', () => {
  const bp = [{ id: 'a', count: 2 }];
  const st = [{ id: 'a', count: 3 }, { id: 'b', count: 1 }];
  assert.deepEqual(totalIngredients(bp, st), { a: 5, b: 1 });
});

test('canCookRecipe 检查合并后的食材', () => {
  const recipe = { ingredients: { jianshouqing: 2, egg: 1 } };
  const bp = [{ id: 'jianshouqing', count: 1 }];
  const st = [{ id: 'jianshouqing', count: 1 }, { id: 'egg', count: 1 }];
  assert.ok(canCookRecipe(bp, st, recipe));
  assert.ok(!canCookRecipe([{ id: 'jianshouqing', count: 2 }], [], recipe), '缺鸡蛋应不能做');
});

test('applyCookCost 先扣背篓再扣仓库', () => {
  const bp = [{ id: 'jianshouqing', count: 1 }];
  const st = [{ id: 'jianshouqing', count: 3 }];
  applyCookCost(bp, st, { ingredients: { jianshouqing: 2 } });
  assert.equal(bp.length, 0, '背篓里的应被扣光');
  assert.equal(st[0].count, 2, '仓库里应剩 2');
});

test('applyCookCost 食材跨容器不足时扣到 0', () => {
  const bp = [{ id: 'egg', count: 2 }];
  const st = [];
  applyCookCost(bp, st, { ingredients: { egg: 1 } });
  assert.equal(bp[0].count, 1);
});

// ---- 石锅 ----
test('addToPot 加一份进锅', () => {
  const pot = {};
  const r = addToPot(pot, { ingredients: { jianshouqing: 2 } }, 'jianshouqing');
  assert.ok(r.ok);
  assert.equal(pot.jianshouqing, 1);
});

test('addToPot 加到需求数量上限后拒绝', () => {
  const pot = { jianshouqing: 2 };
  const r = addToPot(pot, { ingredients: { jianshouqing: 2 } }, 'jianshouqing');
  assert.ok(!r.ok);
  assert.equal(r.reason, 'enough');
  assert.equal(pot.jianshouqing, 2, '不能超过需求数量');
});

test('addToPot 不需要的食材拒绝', () => {
  const pot = {};
  const r = addToPot(pot, { ingredients: { jianshouqing: 2 } }, 'egg');
  assert.ok(!r.ok);
  assert.equal(r.reason, 'not-needed');
});

test('removeFromPot 取回一份', () => {
  const pot = { jianshouqing: 1 };
  assert.ok(removeFromPot(pot, 'jianshouqing').ok);
  assert.deepEqual(pot, {});
});

test('potMatchesRecipe 完全匹配才通过', () => {
  const recipe = { ingredients: { jianshouqing: 2, egg: 1 } };
  assert.ok(potMatchesRecipe({ jianshouqing: 2, egg: 1 }, recipe), '恰好匹配应通过');
  assert.ok(!potMatchesRecipe({ jianshouqing: 2 }, recipe), '缺鸡蛋不通过');
  assert.ok(!potMatchesRecipe({ jianshouqing: 1, egg: 1 }, recipe), '数量不对不通过');
  assert.ok(!potMatchesRecipe({ jianshouqing: 2, egg: 1, jiyoujun: 1 }, recipe), '多放食材不通过');
});

// ---- 背包移动 ----
test('moveBetweenZones 同类型叠加', () => {
  const backpack = [{ id: 'a', name: 'A', count: 2 }];
  const storage = [{ id: 'a', name: 'A', count: 3 }];
  const r = moveBetweenZones(backpack, storage, 'bp', 0, 'storage');
  assert.ok(r.ok);
  assert.equal(storage[0].count, 5);
  assert.equal(backpack.length, 0);
});

test('moveBetweenZones 空来源', () => {
  const r = moveBetweenZones([], [], 'bp', 0, 'storage');
  assert.ok(!r.ok);
  assert.equal(r.reason, 'empty');
});

// ---- addItem（采蘑菇入背篓的核心规则）----
test('addItem 空容器新增', () => {
  const bp = [];
  const r = addItem(bp, { id: 'jianshouqing', count: 1 }, 4);
  assert.ok(r.ok);
  assert.equal(bp.length, 1);
  assert.equal(bp[0].count, 1);
});

test('addItem 同类型叠加（不新增格子）', () => {
  const bp = [{ id: 'jianshouqing', count: 2 }];
  const r = addItem(bp, { id: 'jianshouqing', count: 1 }, 4);
  assert.ok(r.ok);
  assert.equal(bp.length, 1);
  assert.equal(bp[0].count, 3);
});

test('addItem 不同类型新增一格', () => {
  const bp = [{ id: 'jianshouqing', count: 2 }];
  const r = addItem(bp, { id: 'jiyoujun', count: 1 }, 4);
  assert.ok(r.ok);
  assert.equal(bp.length, 2);
});

test('addItem 满格（4 格 4 品类）返回 full', () => {
  const bp = [
    { id: 'a', count: 1 }, { id: 'b', count: 1 },
    { id: 'c', count: 1 }, { id: 'd', count: 1 },
  ];
  const r = addItem(bp, { id: 'e', count: 1 }, 4);
  assert.ok(!r.ok);
  assert.equal(r.reason, 'full');
  assert.equal(bp.length, 4, '满格不应新增');
});

test('addItem 满格但同类型可叠加', () => {
  const bp = [
    { id: 'a', count: 1 }, { id: 'b', count: 1 },
    { id: 'c', count: 1 }, { id: 'd', count: 1 },
  ];
  const r = addItem(bp, { id: 'a', count: 2 }, 4);
  assert.ok(r.ok, '满格但有同类型应能叠加');
  assert.equal(bp[0].count, 3);
});

test('moveBetweenZones 目标满格（仓库 10 格塞满）返回 full', () => {
  const storage = Array.from({ length: 10 }, (_, i) => ({ id: 'x' + i, count: 1 }));
  const backpack = [{ id: 'k', count: 1 }];
  const r = moveBetweenZones(backpack, storage, 'bp', 0, 'storage');
  assert.ok(!r.ok);
  assert.equal(r.reason, 'full');
  assert.equal(backpack.length, 1, '移动失败来源不应减少');
});

// ---- 河流碰撞采样 ----
test('sampleRiverColliders level-01 河流点数充足', () => {
  const river = [
    { x: -38, z: -6 }, { x: -22, z: -2 }, { x: -8, z: -10 },
    { x: 6, z: -3 }, { x: 18, z: -10 }, { x: 38, z: -8 },
  ];
  const colliders = sampleRiverColliders(river, 4.5, [], 1.5);
  assert.ok(colliders.length > 40, `至少 40 个点（实际 ${colliders.length}）`);
  assert.equal(colliders[0].r, 2.25, '半径 = riverWidth/2');
  assert.equal(colliders[0].x, -38);
  assert.equal(colliders[0].z, -6);
});

test('sampleRiverColliders 空/单点返回空数组', () => {
  assert.equal(sampleRiverColliders(null, 4).length, 0);
  assert.equal(sampleRiverColliders([], 4).length, 0);
  assert.equal(sampleRiverColliders([{ x: 0, z: 0 }], 4).length, 0);
});

test('movePlayer 被河流碰撞器推出', () => {
  // 玩家在 (0, 0)，河控制点 (0, -8) 附近，river collider 也在那
  // 玩家向 -z 方向走，最终会被河流 collider 推回（不会穿过河）
  const river = [{ x: -10, z: -8 }, { x: 10, z: -8 }];
  const riverColliders = sampleRiverColliders(river, 4.5, [], 1.5);
  // 从 (0, 0) 向 -z 走，每帧 dt=0.0167（60fps），共 300 帧=5 秒。
  // 每帧步长 0.13 远小于 collider 间距 1.5，不会跳过碰撞。
  let pos = { x: 0, z: 0 };
  let heading = Math.PI;
  const stepDt = 0.0167;
  for (let i = 0; i < 300; i++) {
    const rr = movePlayer(pos, heading, { x: 0, y: -1 }, 0, stepDt, 38, riverColliders);
    pos = { x: rr.x, z: rr.z };
    heading = rr.heading;
  }
  // 河在 z=-8，riverWidth/2=2.25，玩家最终应在 z > -10 这一侧
  assert.ok(pos.z > -10, `应被河流挡住，z 应 > -10（实际 ${pos.z}）`);
  // 玩家从 -z 方向靠近，被推回对岸，停在 z ≈ -8 + 2.25 + 0.6 = -5.15 附近
  assert.ok(Math.abs(pos.z - (-8 + 2.25 + 0.6)) < 1.5, `玩家 z 应停在河对岸边界附近 -5.15±1.5，实际 ${pos.z}`);
});

// ---- 桥：覆盖区的河水碰撞器被剔除，玩家可以走上去 ----
test('isOnBridge 矩形命中判定', () => {
  const b = { x: 0, z: -7, halfX: 3, halfZ: 3 };
  assert.ok(isOnBridge(0, -7, b), '中心点应在桥上');
  assert.ok(isOnBridge(2.9, -7, b), 'x 接近边界应在');
  assert.ok(!isOnBridge(3.1, -7, b), 'x 超边界应不在');
  assert.ok(!isOnBridge(0, -10.1, b), 'z 在桥下方应不在');
});

test('sampleRiverColliders 桥覆盖的碰撞点被剔除', () => {
  // 河是横线 z=-7，长 80 单位（-40 到 40），采样后点数应非常多
  const river = [{ x: -40, z: -7 }, { x: 40, z: -7 }];
  const noBridge = sampleRiverColliders(river, 4.5, []);
  const bridges = [{ x: 0, z: -7, halfX: 3, halfZ: 3 }];
  const onBridge = sampleRiverColliders(river, 4.5, bridges, 1.5);
  // 桥覆盖区长度 (2*halfX)=6，河全长 80；理论上剔除 (6/spacing+1) ≈ 5 个点
  assert.ok(onBridge.length < noBridge.length, `有桥应比没桥的 collider 少 (${onBridge.length} vs ${noBridge.length})`);
  // 桥中心点 (0, -7) 不应该有 collider
  const center = onBridge.find(c => Math.abs(c.x - 0) < 0.1 && Math.abs(c.z + 7) < 0.1);
  assert.equal(center, undefined, '桥中心点的河水碰撞器应被剔除');
  // 桥外的点（例如 x≈19.3, z=-7）仍应该有 collider（没误伤）
  const outside = onBridge.find(c => Math.abs(c.x - 19.3) < 0.5 && Math.abs(c.z + 7) < 0.5);
  assert.ok(outside, '桥外的河水碰撞器应保留');
});

test('movePlayer 走桥过河（桥覆盖区可穿过）', () => {
  // 河 z=-7 全长 -40~40，只在桥的位置开口
  const river = [{ x: -40, z: -7 }, { x: 40, z: -7 }];
  const bridges = [{ x: 0, z: -7, halfX: 3, halfZ: 3 }];
  const colliders = sampleRiverColliders(river, 4.5, bridges, 1.5);
  // 从桥南方 (0, 5) 向 -z 走到桥北方 (0, -19) — 即穿过桥的开口
  let pos = { x: 0, z: 5 };
  let heading = Math.PI;
  const stepDt = 0.0167;
  let crossed = false;
  for (let i = 0; i < 600; i++) {
    const rr = movePlayer(pos, heading, { x: 0, y: -1 }, 0, stepDt, 38, colliders);
    pos = { x: rr.x, z: rr.z };
    heading = rr.heading;
    if (pos.z < -8.5) { crossed = true; break; }
  }
  assert.ok(crossed, `玩家应能过桥到 z<-8.5（实际 z=${pos.z.toFixed(2)}）`);
});

test('movePlayer 不在桥上时仍被河水挡住', () => {
  // 河水一直挡着，但桥只在 x=0 处开口，所以走 (10, 5) 向 -z 仍会被挡
  const river = [{ x: -40, z: -7 }, { x: 40, z: -7 }];
  const bridges = [{ x: 0, z: -7, halfX: 3, halfZ: 3 }];
  const colliders = sampleRiverColliders(river, 4.5, bridges, 1.5);
  let pos = { x: 10, z: 5 };
  let heading = Math.PI;
  for (let i = 0; i < 300; i++) {
    const rr = movePlayer(pos, heading, { x: 0, y: -1 }, 0, 0.0167, 38, colliders);
    pos = { x: rr.x, z: rr.z };
    heading = rr.heading;
  }
  // 玩家停在 x≈10 附近、z > -8（被河挡住没过桥）
  assert.ok(pos.z > -8, `不在桥附近时仍被河水挡住，z 应 > -8（实际 ${pos.z}）`);
});

// ---- 地形高度（用于确认河流 mesh 应该跟随地面） ----
test('groundHeight 在地图边缘会被抬升（河水 mesh 必须跟随地形）', () => {
  const bounds = 38;
  // 河流 level-01 的两个端点都在 d≈38 附近
  const yEdge = groundHeight(-38, -6, bounds);
  const yMiddle = groundHeight(0, -7, bounds);
  assert.ok(yEdge > 0.5, `边缘地形应被抬升 > 0.5（实际 ${yEdge}）`);
  assert.ok(Math.abs(yMiddle) < 0.2, `中部地形应接近 0（实际 ${yMiddle}）`);
});

console.log(`\n${failed === 0 ? '✅' : '❌'} V1 测试：${passed} 通过，${failed} 失败`);
process.exit(failed === 0 ? 0 : 1);
