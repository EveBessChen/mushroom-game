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

// 烹饪：配方是否已解锁（starter 默认解锁；卷轴配方需在 unlockedRecipeIds 里）
export function isRecipeUnlocked(recipe, unlockedRecipeIds) {
  if (recipe.unlock === 'starter') return true;
  return (unlockedRecipeIds || []).includes(recipe.id);
}

// 合并背篓 + 仓库，得到每种食材的总数量 { 食材id: 数量 }
export function totalIngredients(backpack, storage) {
  const tot = {};
  for (const arr of [backpack, storage]) {
    for (const s of arr) {
      if (s && s.id) tot[s.id] = (tot[s.id] || 0) + (s.count || 0);
    }
  }
  return tot;
}

// 烹饪：检查背篓 + 仓库里的食材是否足够做这道菜
export function canCookRecipe(backpack, storage, recipe) {
  const tot = totalIngredients(backpack, storage);
  for (const [id, cnt] of Object.entries(recipe.ingredients)) {
    if ((tot[id] || 0) < cnt) return false;
  }
  return true;
}

// 烹饪：扣除食材（就地修改，先扣背篓、再扣仓库）
export function applyCookCost(backpack, storage, recipe) {
  for (const [id, cnt] of Object.entries(recipe.ingredients)) {
    let remaining = cnt;
    for (const arr of [backpack, storage]) {
      const slot = arr.find(s => s && s.id === id);
      if (!slot) continue;
      const take = Math.min(slot.count, remaining);
      slot.count -= take;
      remaining -= take;
      if (slot.count <= 0) arr.splice(arr.indexOf(slot), 1);
      if (remaining <= 0) break;
    }
  }
}

// 石锅：往锅里加一份食材（锅里只是暂存，不真正消耗背包）
// 只有当该食材是这道菜需要的、且还没加够数量时才成功。
export function addToPot(pot, recipe, ingredientId) {
  const req = recipe.ingredients;
  if (!(ingredientId in req)) return { ok: false, reason: 'not-needed' };
  const cur = pot[ingredientId] || 0;
  if (cur >= req[ingredientId]) return { ok: false, reason: 'enough' };
  pot[ingredientId] = cur + 1;
  return { ok: true };
}

// 石锅：从锅里取回一份食材
export function removeFromPot(pot, ingredientId) {
  const cur = pot[ingredientId] || 0;
  if (cur <= 0) return { ok: false, reason: 'empty' };
  pot[ingredientId] = cur - 1;
  if (pot[ingredientId] <= 0) delete pot[ingredientId];
  return { ok: true };
}

// 石锅：锅里的食材是否与配方完全匹配（种类 + 数量都要对）
export function potMatchesRecipe(pot, recipe) {
  const req = recipe.ingredients;
  const reqKeys = Object.keys(req);
  const potKeys = Object.keys(pot).filter(k => (pot[k] || 0) > 0);
  if (potKeys.length !== reqKeys.length) return false;
  for (const [id, cnt] of Object.entries(req)) {
    if ((pot[id] || 0) !== cnt) return false;
  }
  return true;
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
