// core/rules.js —— 玩法规则（纯函数，可无头测试）
// 「玩法内核」里的规则部分：决定游戏结果（能不能走、任务完成没、受伤扣多少、能不能做菜）。
// 全部是纯函数：输入状态/参数 → 返回新值，不碰 Three.js、不碰 DOM，所以能在无画面环境直接测试。

import { MAX_HP, BP_CAP, STORAGE_CAP } from './state.js';
import { COOKING_RECIPES } from '../content/index.js';

// 移动参数（手感调整在这里改）
const SPEED = 8;
const TURN_SPEED = 12;
const FACING_OFFSET = 0;
const PLAYER_RADIUS = 0.6;

// 相机相对移动：按 axis（屏幕方向）在圆形地图内移动，遇到树/小木屋被推出去。
// pos: {x, z}；heading: 朝向；axis: {x, y}；camYaw: 相机方位角；bounds: 圆形地图半径；colliders: [{x,z,r}]
export function movePlayer(pos, heading, axis, camYaw, dt, bounds, colliders) {
  const moving = (axis.x !== 0 || axis.y !== 0);
  let x = pos.x, z = pos.z, h = heading;

  if (moving) {
    const ang = Math.atan2(axis.x, axis.y) + camYaw;
    const dx = Math.sin(ang), dz = Math.cos(ang);
    x += dx * SPEED * dt;
    z += dz * SPEED * dt;
    const target = Math.atan2(dx, dz) + FACING_OFFSET;
    let diff = target - h;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    h += diff * Math.min(1, TURN_SPEED * dt);
  }

  // 圆形边界
  const maxR = bounds - 2;
  const r = Math.hypot(x, z);
  if (r > maxR) {
    x *= maxR / r;
    z *= maxR / r;
  }

  // 撞树 / 撞小木屋：推出去
  for (const c of colliders) {
    const ddx = x - c.x;
    const ddz = z - c.z;
    const d = Math.hypot(ddx, ddz);
    const min = c.r + PLAYER_RADIUS;
    if (d < min && d > 0.0001) {
      x = c.x + (ddx / d) * min;
      z = c.z + (ddz / d) * min;
    }
  }

  return { x, z, heading: h, moving };
}

// 任务进度与完成判定
export function missionProgress(mission, collectedThisLevel, collectedByType) {
  if (mission.kind === 'collect-any') {
    const current = collectedThisLevel;
    return { current, total: mission.count, complete: current >= mission.count };
  }
  if (mission.kind === 'collect-each') {
    const got = mission.types.filter(t => (collectedByType[t] || 0) > 0).length;
    return { current: got, total: mission.types.length, complete: got >= mission.types.length };
  }
  return { current: 0, total: 0, complete: false };
}

export function isMissionComplete(mission, collectedThisLevel, collectedByType) {
  return missionProgress(mission, collectedThisLevel, collectedByType).complete;
}

// 受伤：扣血，但不低于 0
export function applyDamage(hp, n) {
  return Math.max(0, hp - n);
}

// 烹饪：检查材料是否足够
export function canCook(backpack, recipe) {
  for (const [id, cnt] of Object.entries(recipe.need)) {
    const slot = backpack.find(s => s && s.id === id);
    if (!slot || slot.count < cnt) return false;
  }
  return true;
}

// 烹饪：扣除材料（就地修改 backpack）
export function applyCookCost(backpack, recipe) {
  for (const [id, cnt] of Object.entries(recipe.need)) {
    for (let i = 0; i < backpack.length; i++) {
      const s = backpack[i];
      if (s && s.id === id) {
        s.count -= cnt;
        if (s.count <= 0) backpack.splice(i, 1);
        break;
      }
    }
  }
}

// 往容器（背篓/仓库）加物品：同类型叠加，否则新增一格；满则失败。
// 这是背包的单一事实源，采蘑菇、仓库/背包移动都走这里。
// 返回 { ok, reason }：reason 可能 'full'（容器满）
export function addItem(container, item, cap) {
  const slot = container.find(s => s && s.id === item.id);
  if (slot) {
    slot.count += item.count;
    return { ok: true };
  }
  // 满格判定：用数组长度对比容量（而不是 find(s=>!s)，紧凑数组上恒为 undefined）
  if (container.length >= cap) return { ok: false, reason: 'full' };
  container.push({ ...item });
  return { ok: true };
}

// 背包 / 仓库之间的移动（就地修改 backpack / storage）
// 返回 { ok, reason }：reason 可能是 'empty'（来源空）或 'full'（目标满）
export function moveBetweenZones(backpack, storage, fromZone, fromIdx, toZone) {
  const from = fromZone === 'bp' ? backpack : storage;
  const to = toZone === 'bp' ? backpack : storage;
  const toCap = toZone === 'bp' ? BP_CAP : STORAGE_CAP;
  const it = from[fromIdx];
  if (!it) return { ok: false, reason: 'empty' };
  const res = addItem(to, it, toCap);
  if (!res.ok) return res;
  from.splice(fromIdx, 1);
  return { ok: true };
}

export { COOKING_RECIPES };
