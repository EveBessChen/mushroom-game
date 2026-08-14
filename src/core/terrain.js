// core/terrain.js —— 地面高度函数（单一事实源）
// 地形起伏由 world.js 生成，玩家贴地由 view/player.js 查询——两边必须用同一个公式，
// 否则会出现"地面上坡了、玩家还在地上"的错位。所以高度公式收敛到这里。

// 与 THREE.MathUtils.smoothstep 等价（Hermite 平滑）
export function smoothstep(x, min, max) {
  if (x <= min) return 0;
  if (x >= max) return 1;
  x = (x - min) / (max - min);
  return x * x * (3 - 2 * x);
}

// 世界坐标 (x, z) 处的地面高度
// 公式与 world.js 的 makeGround 顶点计算保持一致：
//   bump = sin(x*0.15) * cos(z*0.15) * 0.4   —— 轻微起伏
//   edge = smoothstep(d, bounds*0.7, bounds*1.4) —— 边缘抬升
export function groundHeight(x, z, bounds) {
  const d = Math.sqrt(x * x + z * z);
  const edge = smoothstep(d, bounds * 0.7, bounds * 1.4);
  const bump = Math.sin(x * 0.15) * Math.cos(z * 0.15) * 0.4;
  return bump * 0.3 + edge * 3;
}

// 桥在世界坐标系下的「半宽矩形」：中心 (x, z)，半宽 halfX（沿 X 轴），
// 半宽 halfZ（沿 Z 轴）。在 sampleRiverColliders 中，被任意一座桥覆盖的
// 河水碰撞点会被剔除，让玩家可以走上去。
// 桥方向用绝对坐标轴的好处：与河流控制点的方向无关，
// 改河流数据不会让桥突然变成"斜的"。
export function isOnBridge(px, pz, bridge) {
  return Math.abs(px - bridge.x) <= bridge.halfX
      && Math.abs(pz - bridge.z) <= bridge.halfZ;
}

// 把河流控制点数组采样成密集圆形碰撞器（玩家 movePlayer 会撞这些圆）
// river: [{x,z}, ...] 控制点；riverWidth: 河流宽度；
// bridges: [{x, z, halfX, halfZ}, ...] 桥列表（可选）；
// spacing: 相邻采样点距离（越小越密）。
// 返回 [{x, z, r}] 列表，r = riverWidth / 2。
// 与 minimap.js 用同一份 river 数据画河，视觉和碰撞天然同步。
export function sampleRiverColliders(river, riverWidth, bridges = [], spacing = 1.5) {
  if (!river || river.length < 2) return [];
  const r = riverWidth / 2;
  const colliders = [];
  for (let i = 0; i < river.length - 1; i++) {
    const a = river[i], b = river[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.sqrt(dx * dx + dz * dz);
    const steps = Math.max(1, Math.ceil(len / spacing));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = a.x + dx * t;
      const pz = a.z + dz * t;
      // 桥覆盖的采样点不放 collider（玩家从桥上走不会撞到河水）
      let onBridge = false;
      for (const br of bridges) {
        if (isOnBridge(px, pz, br)) { onBridge = true; break; }
      }
      if (onBridge) continue;
      colliders.push({ x: px, z: pz, r });
    }
  }
  return colliders;
}
