// check-spacing.mjs —— 校验关卡里树的摆放是否挡住关键路径/物体
// 树是碰撞物（r = 0.9 * s），乱摆会把玩家卡死。这个脚本检查：
//   1) 树 vs 树           —— 不能太挤（留玩家穿过的缝）
//   2) 树 vs 蘑菇/金币/卷轴 —— 不能挡住拾取（玩家要能走到采集距离内）
//   3) 树 vs 河流折线     —— 树不能长进河里/太贴河岸（否则堵住沿河走的路）
//   4) 树 vs 桥口         —— 桥两端入口不能被树堵住
//   5) 树 vs 落石区       —— 不能长在落石区正中心
//   6) 树 vs 出生点/小木屋 —— 出生点和木屋门口要畅通
//   7) 树 vs 地图边界     —— 树要在地图内
// 用法：node tools/check-spacing.mjs
import { LEVELS } from '../src/content/index.js';

const PLAYER_R = 0.6;          // 玩家半径（core/rules.js）
const CABIN_R = 4.2;           // 小木屋碰撞半径（world.js）
const TREE_R = (s) => 0.9 * s; // 树碰撞半径（world.js）

let errors = 0;
const fail = (msg) => { errors++; console.error('  ✗', msg); };

// 点到线段的最短距离
function distToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 === 0) return Math.hypot(px - ax, pz - az);
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// 点到河流折线的最短距离
function distToRiver(x, z, river) {
  let min = Infinity;
  for (let i = 0; i < river.length - 1; i++) {
    const d = distToSegment(x, z, river[i].x, river[i].z, river[i + 1].x, river[i + 1].z);
    if (d < min) min = d;
  }
  return min;
}

for (const [lid, lvl] of Object.entries(LEVELS)) {
  const b = lvl.bounds;
  const riverR = (lvl.riverWidth || 4.5) / 2;
  const trees = lvl.trees;
  const mushrooms = lvl.mushrooms || [];
  const golds = lvl.golds || [];
  const scrolls = lvl.scrolls || [];
  const rockZones = lvl.rockZones || [];
  const bridges = lvl.bridges || [];

  // 1) 树 vs 树
  for (let i = 0; i < trees.length; i++) {
    for (let j = i + 1; j < trees.length; j++) {
      const [x1, z1, s1] = trees[i], [x2, z2, s2] = trees[j];
      const d = Math.hypot(x1 - x2, z1 - z2);
      if (d < 2.0) fail(`${lid} 树${i}(${x1},${z1}) 与 树${j}(${x2},${z2}) 太近（${d.toFixed(1)} < 2.0）`);
    }
  }

  for (let i = 0; i < trees.length; i++) {
    const [x, z, s] = trees[i];
    const tr = TREE_R(s);
    const tag = `${lid} 树${i}(${x},${z})`;

    // 7) 地图边界：玩家活动半径是 bounds-2，外围一圈装饰树允许略超边界（树林围墙），
    //    但不要离中心太远（否则视觉上飘在雾外）。
    if (Math.hypot(x, z) > b + 8) fail(`${tag} 离地图中心太远（${Math.hypot(x, z).toFixed(1)} > ${b + 8}）`);

    // 2) 树 vs 蘑菇（采集距离 2.4，玩家要能靠近）
    for (const m of mushrooms) {
      const d = Math.hypot(x - m.x, z - m.z);
      if (d < tr + 2.6) fail(`${tag} 离蘑菇(${m.x},${m.z}) 太近（${d.toFixed(1)} < ${(tr + 2.6).toFixed(1)}）`);
    }
    // 树 vs 金币（拾取距离 1.4）
    for (const g of golds) {
      const d = Math.hypot(x - g.x, z - g.z);
      if (d < tr + 1.6) fail(`${tag} 离金币(${g.x},${g.z}) 太近（${d.toFixed(1)} < ${(tr + 1.6).toFixed(1)}）`);
    }
    // 树 vs 卷轴
    for (const sc of scrolls) {
      const d = Math.hypot(x - sc.x, z - sc.z);
      if (d < tr + 2.0) fail(`${tag} 离卷轴(${sc.x},${sc.z}) 太近（${d.toFixed(1)} < ${(tr + 2.0).toFixed(1)}）`);
    }

    // 3) 树 vs 河流折线（树不能长进水里——树中心离水面至少 0.6 单位，树干不插水）
    if (lvl.river && lvl.river.length >= 2) {
      const d = distToRiver(x, z, lvl.river);
      if (d < riverR + 0.6) fail(`${tag} 长进河里（离河 ${d.toFixed(1)} < ${(riverR + 0.6).toFixed(1)}）`);
    }

    // 4) 树 vs 桥口（桥两端入口）
    for (const br of bridges) {
      const mouth1 = { x: br.x, z: br.z - br.halfZ };
      const mouth2 = { x: br.x, z: br.z + br.halfZ };
      const d1 = Math.hypot(x - mouth1.x, z - mouth1.z);
      const d2 = Math.hypot(x - mouth2.x, z - mouth2.z);
      if (d1 < tr + 2.0) fail(`${tag} 离桥口1(${mouth1.x},${mouth1.z}) 太近（${d1.toFixed(1)}）`);
      if (d2 < tr + 2.0) fail(`${tag} 离桥口2(${mouth2.x},${mouth2.z}) 太近（${d2.toFixed(1)}）`);
    }

    // 5) 树 vs 落石区
    for (const rz of rockZones) {
      const d = Math.hypot(x - rz.x, z - rz.z);
      if (d < rz.radius + tr) fail(`${tag} 长进落石区(${rz.x},${rz.z}) 内（${d.toFixed(1)} < ${(rz.radius + tr).toFixed(1)}）`);
    }

    // 6) 树 vs 出生点 / 小木屋
    const dStart = Math.hypot(x - lvl.playerStart.x, z - lvl.playerStart.z);
    if (dStart < tr + 2.0) fail(`${tag} 离出生点太近（${dStart.toFixed(1)}）`);
    const dCabin = Math.hypot(x - lvl.cabin.x, z - lvl.cabin.z);
    if (dCabin < CABIN_R + tr + 1.0) fail(`${tag} 离小木屋太近（${dCabin.toFixed(1)} < ${(CABIN_R + tr + 1.0).toFixed(1)}）`);
  }

  console.log(`关卡 ${lid}（${lvl.name}）：树 ${trees.length} 棵、蘑菇 ${mushrooms.length} 朵、金币 ${golds.length} 个 校验完毕`);
}

console.log(errors === 0 ? '\n✅ 树的摆放全部通过' : `\n❌ 发现 ${errors} 个问题`);
process.exit(errors === 0 ? 0 : 1);
