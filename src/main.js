// main.js —— 游戏入口：初始化、关卡管理、玩法逻辑、背包、中台
import * as THREE from 'three';
import {
  LEVELS, getLevel, setLevel, getLevelId,
  MUSHROOM_TYPES, SCROLL_TYPES,
} from './content.js';
import { buildWorld } from './world.js';
import { createPlayer } from './player.js';
import { FollowCamera } from './camera.js';
import { Input } from './input.js';
import { GameMap } from './minimap.js';
import { UI } from './ui.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 12, 20);

const input = new Input(canvas);
const ui = new UI();

// 库存（跨关卡持久）
const inv = {
  backpack: [],   // 最多 4 格
  storage: [],    // 最多 10 格
  scrolls: [],    // 烹饪/炼金卷轴
  discovered: [], // 已发现的蘑菇类型（图鉴用）
  gold: 0,        // 金币（跨关卡）
  // 蘑菇图鉴里所有类型（用于图鉴面板）
  allMushroomTypes: Object.entries(MUSHROOM_TYPES).map(([id, t]) => ({ id, ...t })),
};

const BP_CAP = 4;
const STORAGE_CAP = 10;

// 关卡内状态（每次重置）
const game = {
  hp: 3,
  collectedThisLevel: 0, // 本关采到多少蘑菇（不计背包丢弃的）
  collectedByType: {},   // 本关按种类统计（用于 L2 mission）
  won: false,
  over: false,
  cabinOpen: false,
  missionComplete: false,
};

let world = null;
let player = null;
let followCam = null;
let map = null;

// 落石独立状态机（每关多个）
const rocks = [];

async function loadLevel(levelId) {
  // 清理当前世界对象
  if (world) {
    for (const m of world.mushrooms) scene.remove(m);
    for (const g of world.golds) scene.remove(g);
    if (world.scrolls) for (const s of world.scrolls) scene.remove(s);
    if (world.cabin) scene.remove(world.cabin);
    for (const t of world.trees) scene.remove(t);
    for (const r of world.rockZones) {
      scene.remove(r.warn); scene.remove(r.rock);
    }
  }

  setLevel(levelId);
  const lvl = getLevel();
  world = buildWorld(scene);

  // 玩家
  if (!player) {
    player = await createPlayer(scene);
  } else {
    player.respawnToStart();
    // 重新定位玩家到新关卡起点
  }

  // 相机与地图
  if (!followCam) followCam = new FollowCamera(camera);
  if (!map) map = new GameMap(document.getElementById('minimap'), document.getElementById('bigmap'), world);
  else { map.world = world; map.updateBounds(); }

  // 重置本关状态
  game.hp = 3;
  game.collectedThisLevel = 0;
  game.collectedByType = {};
  game.won = false;
  game.over = false;
  game.cabinOpen = false;
  game.missionComplete = false;
  rocks.length = 0;
  for (let i = 0; i < world.rockZones.length; i++) {
    rocks.push({ index: i, phase: 'idle', t: Math.random() * 3 });
  }

  ui.setLevelName(lvl.name);
  ui.setHearts(game.hp);
  ui.setGold(inv.gold);
  refreshMissionUI();
  renderBackpack();
  refreshActionHints();
  document.getElementById('cabin-hub').style.display = 'none';
  ui.hideBanner();
}

// 任务 UI 刷新
function refreshMissionUI() {
  const lvl = getLevel();
  const m = lvl.mission;
  if (m.kind === 'collect-any') {
    ui.setMission(m.label, game.collectedThisLevel, m.count, game.missionComplete);
  } else if (m.kind === 'collect-each') {
    const got = m.types.filter(t => game.collectedByType[t] > 0).length;
    ui.setMission(m.label, got, m.types.length, game.missionComplete);
  }
}

// 判断任务是否完成
function checkMission() {
  const m = getLevel().mission;
  if (m.kind === 'collect-any') game.missionComplete = game.collectedThisLevel >= m.count;
  else if (m.kind === 'collect-each') game.missionComplete = m.types.every(t => game.collectedByType[t] > 0);
}

// 背包渲染
function renderBackpack() {
  ui.renderBackpack(inv.backpack, onDragOutFromBar);
}

// 拖出背篓条 → 销毁确认
function onDragOutFromBar(slotIdx) {
  const it = inv.backpack[slotIdx];
  if (!it) return;
  ui.showConfirm({
    title: '确定销毁？',
    desc: `丢弃 1 个${it.name}（背篓里还有 ×${it.count}）`,
  }, () => destroyFromBackpack(slotIdx));
}

// 销毁背篓里的 1 个（背包或仓库）
function destroyFromBackpack(slotIdx) {
  const it = inv.backpack[slotIdx];
  if (!it) return;
  it.count -= 1;
  if (it.count <= 0) inv.backpack.splice(slotIdx, 1);
  renderBackpack();
  ui.hint('已销毁 1 个', 1200);
}

// 采蘑菇（玩家靠近时按空格）
function tryCollect() {
  if (game.cabinOpen) return;
  const p = player.group.position;
  let best = null, bestD = 2.4;
  for (const m of world.mushrooms) {
    if (m.userData.collected) continue;
    const d = Math.hypot(m.position.x - p.x, m.position.z - p.z);
    if (d < bestD) { bestD = d; best = m; }
  }
  if (!best) return;
  const type = best.userData.type;
  const t = MUSHROOM_TYPES[type];

  // 加入背篓（4 格，按品类叠加）
  let slot = inv.backpack.find(s => s && s.id === type);
  if (!slot) {
    slot = inv.backpack.find(s => !s);
    if (!slot) {
      ui.hint('背篓满了！回小木屋存仓库吧', 2000);
      return;
    }
    const idx = inv.backpack.indexOf(slot);
    inv.backpack[idx] = { id: type, name: t.name, color: t.color, count: 1 };
  } else {
    slot.count += 1;
  }

  // 标记采到、给金币
  best.userData.collected = true;
  best.visible = false;
  inv.gold += t.gold;
  game.collectedThisLevel += 1;
  game.collectedByType[type] = (game.collectedByType[type] || 0) + 1;

  // 图鉴：发现新种类
  if (!inv.discovered.includes(type)) inv.discovered.push(type);

  ui.setGold(inv.gold);
  refreshMissionUI();
  renderBackpack();
  checkMission();
  ui.hint(`采到 ${t.name}！+${t.gold} 金币 · 背篓 ×${slot.count}`, 1800);
}

// 捡金币
function collectGold() {
  const p = player.group.position;
  for (const g of world.golds) {
    if (g.userData.collected) continue;
    if (Math.hypot(g.position.x - p.x, g.position.z - p.z) < 1.4) {
      g.userData.collected = true; g.visible = false;
      inv.gold += g.userData.amount;
      ui.setGold(inv.gold);
      ui.hint(`捡到金币 +${g.userData.amount}`, 1200);
    }
  }
}

// 捡卷轴
function collectScrolls() {
  if (!world.scrolls) return;
  const p = player.group.position;
  for (const s of world.scrolls) {
    if (s.userData.collected) continue;
    if (Math.hypot(s.position.x - p.x, s.position.z - p.z) < 1.6) {
      s.userData.collected = true; s.visible = false;
      if (!inv.scrolls.includes(s.userData.type)) inv.scrolls.push(s.userData.type);
      ui.hint(`获得道具 📜 ${SCROLL_TYPES[s.userData.type].name}！`, 2200);
    }
  }
}

// 进小木屋（按空格靠近时）
function tryEnterCabin() {
  if (game.cabinOpen) return;
  const p = player.group.position;
  const lvl = getLevel();
  if (Math.hypot(p.x - lvl.cabin.x, p.z - lvl.cabin.z) < 6.5) {
    openCabinHub();
  }
}

function openCabinHub() {
  game.cabinOpen = true;
  ui.showCabinHub(true, {
    bp: inv.backpack,
    bpCap: BP_CAP,
    storage: inv.storage,
    storageCap: STORAGE_CAP,
    scrolls: inv.scrolls,
    discovered: inv.discovered,
    allMushroomTypes: inv.allMushroomTypes,
    mushroomNames: Object.fromEntries(Object.entries(MUSHROOM_TYPES).map(([k, v]) => [k, v.name])),
    missionComplete: game.missionComplete,
  }, {
    onLeave: closeCabinHub,
    onDepart: departToNext,
    onMove: onStorageMove,
    onCook: onCook,
  });
}

function closeCabinHub() {
  game.cabinOpen = false;
  ui.showCabinHub(false);
}

function departToNext() {
  const cur = getLevelId();
  const order = Object.keys(LEVELS);
  const next = order[(order.indexOf(cur) + 1) % order.length];
  if (next === cur) {
    ui.hint('已经是最后一关啦！', 1800);
    return;
  }
  closeCabinHub();
  ui.showBanner('出发！', `进入第 ${order.indexOf(next) + 1} 关：${LEVELS[next].name}`);
  setTimeout(() => {
    loadLevel(next);
    document.getElementById('banner').classList.remove('show');
  }, 1200);
}

// 仓库与背篓互相拖动
function onStorageMove(fromZone, fromIdx, toZone) {
  const from = fromZone === 'bp' ? inv.backpack : inv.storage;
  const to = toZone === 'bp' ? inv.backpack : inv.storage;
  const toCap = toZone === 'bp' ? BP_CAP : STORAGE_CAP;
  const it = from[fromIdx];
  if (!it) return;
  // 同类型叠加优先
  const stackSlot = to.find(s => s && s.id === it.id);
  if (stackSlot) {
    stackSlot.count += it.count;
  } else {
    const empty = to.find(s => !s);
    if (!empty) {
      ui.hint('目标格子满了', 1200);
      return;
    }
    const idx = to.indexOf(empty);
    to[idx] = { ...it };
  }
  // 清空来源
  from.splice(fromIdx, 1);
  openCabinHub(); // 重新渲染（hack：直接重开以刷新）
}

// 烹饪
function onCook(recipeIdx) {
  const recipes = [
    { need: { jianshouqing: 2 }, hp: 0.5, gold: 15 },
    { need: { naijiangjun: 2 }, hp: 1, gold: 12 },
    { need: { niuganjun: 1, jiyoujun: 1 }, hp: 1.5, gold: 25 },
    { need: { jianshouqing: 1, jiyoujun: 1, niuganjun: 1, qingtoujun: 1, naijiangjun: 1 }, hp: 3, gold: 50 },
  ];
  const r = recipes[recipeIdx];
  // 检查材料
  for (const [id, cnt] of Object.entries(r.need)) {
    const slot = inv.backpack.find(s => s && s.id === id);
    if (!slot || slot.count < cnt) {
      ui.hint('材料不够', 1200);
      return;
    }
  }
  // 扣除材料
  for (const [id, cnt] of Object.entries(r.need)) {
    for (let i = 0; i < inv.backpack.length; i++) {
      const s = inv.backpack[i];
      if (s && s.id === id) {
        s.count -= cnt;
        if (s.count <= 0) inv.backpack.splice(i, 1);
        break;
      }
    }
  }
  // 恢复 HP（最多 3）
  game.hp = Math.min(3, game.hp + r.hp);
  inv.gold += r.gold;
  ui.setHearts(game.hp);
  ui.setGold(inv.gold);
  ui.hint(`烹饪成功！+${r.hp} ❤️ +${r.gold} 金币`, 2200);
  openCabinHub(); // 刷新
}

// 落石更新（多落石）
function updateRocks(dt) {
  const p = player.group.position;
  for (const rz of world.rockZones) {
    if (!rz.__idx) {
      rz.__idx = rocks.length;
      rocks.push({ phase: 'idle', t: Math.random() * 3 });
    }
    const r = rocks[rz.__idx];
    r.t += dt;
    if (r.phase === 'idle') {
      if (r.t > 6) { r.phase = 'warn'; r.t = 0; }
    } else if (r.phase === 'warn') {
      rz.warn.material.opacity = 0.25 + Math.abs(Math.sin(r.t * 8)) * 0.3;
      if (r.t > rz.zone.warnTime) {
        r.phase = 'fall'; r.t = 0;
        rz.rock.visible = true; rz.rock.position.y = 30;
      }
    } else if (r.phase === 'fall') {
      const k = Math.min(1, r.t / 0.35);
      rz.rock.position.y = 30 - (30 - 1.2) * k * k;
      rz.rock.rotation.x += dt * 8; rz.rock.rotation.z += dt * 6;
      if (k >= 1) {
        r.phase = 'rest'; r.t = 0;
        rz.warn.material.opacity = 0;
        if (Math.hypot(p.x - rz.zone.x, p.z - rz.zone.z) < rz.zone.radius) damage(rz.zone.damage);
      }
    } else if (r.phase === 'rest') {
      if (r.t > 0.8) { rz.rock.visible = false; r.phase = 'idle'; r.t = 0; }
    }
  }
}

function damage(n) {
  if (game.won || game.over || game.cabinOpen) return;
  game.hp = Math.max(0, game.hp - n);
  ui.setHearts(game.hp);
  if (game.hp <= 0) {
    game.over = true;
    ui.showBanner('太累啦 😴', '回到起点休息一下… 按 R 重新开始');
    setTimeout(respawn, 1800);
  } else {
    ui.hint('哎呀！被石头砸到了 -1 ❤️', 1500);
  }
}

function respawn() {
  player.respawnToStart();
  game.hp = 3;
  game.over = false;
  ui.setHearts(game.hp);
  ui.hideBanner();
}

function refreshActionHints() {
  if (game.cabinOpen || game.won || game.over) {
    document.getElementById('action-hint').style.opacity = '0';
    return;
  }
  const p = player.group.position;
  const lvl = getLevel();
  let hint = null;
  // 蘑菇
  for (const m of world.mushrooms) {
    if (!m.userData.collected && Math.hypot(m.position.x - p.x, m.position.z - p.z) < 2.4) {
      hint = '按「空格」采蘑菇 🍄';
      break;
    }
  }
  // 卷轴
  if (!hint && world.scrolls) {
    for (const s of world.scrolls) {
      if (!s.userData.collected && Math.hypot(s.position.x - p.x, s.position.z - p.z) < 2.4) {
        hint = '按「空格」捡卷轴 📜';
        break;
      }
    }
  }
  // 小木屋
  if (!hint && Math.hypot(p.x - lvl.cabin.x, p.z - lvl.cabin.z) < 6.5) {
    hint = '按「空格」进入小木屋 🏠';
  }
  document.getElementById('action-hint').style.opacity = hint ? '1' : '0';
  document.getElementById('action-hint').textContent = hint || '';
}

const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (input.pressedOnce('m')) {
    map.overviewOpen = !map.overviewOpen;
    document.getElementById('overview-wrap').style.display = map.overviewOpen ? 'flex' : 'none';
  }
  if (input.pressedOnce('r') && !game.cabinOpen) resetLevel();
  if (input.pressedOnce(' ') && !game.cabinOpen && !game.won && !game.over) {
    tryCollect();
    tryEnterCabin();
    collectScrolls();
  }

  if (!game.over && !game.cabinOpen) {
    player.update(dt, input, followCam.yaw, world.colliders);
    collectGold();
    if (!game.won) { updateRocks(dt); }
  }
  followCam.update(dt, input, player.group.position);
  refreshActionHints();

  // 装饰动画
  const t = performance.now() * 0.001;
  for (const m of world.mushrooms) if (!m.userData.collected) m.rotation.y += dt * 0.8;
  for (const g of world.golds) if (!g.userData.collected) { g.rotation.y += dt * 2; g.position.y = 0.7 + Math.sin(t * 2 + g.position.x) * 0.12; }
  if (world.scrolls) for (const s of world.scrolls) if (!s.userData.collected) { s.rotation.y += dt * 1.2; s.position.y = 0.8 + Math.sin(t * 2 + s.position.x) * 0.18; }

  map.update(player.group.position, player.state.heading);
  renderer.render(scene, camera);
  input.endFrame();
}

function resetLevel() {
  // 重置当前关：玩家回到起点、HP=3、蘑菇/金币/卷轴/落石全部复位
  // 背篓、仓库、金币、图鉴、卷轴不动
  player.respawnToStart();
  game.hp = 3;
  game.collectedThisLevel = 0;
  game.collectedByType = {};
  game.won = false;
  game.over = false;
  game.missionComplete = false;
  for (const m of world.mushrooms) { m.userData.collected = false; m.visible = true; }
  for (const g of world.golds) { g.userData.collected = false; g.visible = true; }
  if (world.scrolls) for (const s of world.scrolls) { s.userData.collected = false; s.visible = true; }
  // 重置落石状态
  rocks.length = 0;
  for (const rz of world.rockZones) {
    rz.__idx = undefined;
    rz.warn.material.opacity = 0;
    rz.rock.visible = false;
    rz.rock.position.y = 40;
  }
  ui.setHearts(game.hp);
  refreshMissionUI();
  ui.hideBanner();
  ui.hint('重新开始本关', 1800);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

(async function init() {
  try {
    await loadLevel('level-01');
    document.getElementById('loading').style.display = 'none';
    ui.hint('用 W A S D 走路，按空格采蘑菇，去小木屋吧！', 4000);
    requestAnimationFrame(loop);
  } catch (err) {
    document.getElementById('loading').textContent = '加载失败：' + err.message;
    console.error(err);
  }
})();

// 暴露给调试 / 测试用（不影响游戏逻辑）
window.__game = {
  openCabinHub,
  loadLevel,
  inv,
  get game() { return game; },
  get world() { return world; },
  get player() { return player; },
};