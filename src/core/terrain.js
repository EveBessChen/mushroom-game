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
