// main.js —— 游戏入口（应用编排层）
// 职责：初始化 Three.js、组合各层、调度命令、管理关卡生命周期与游戏循环。
// 玩法「决定结果」的规则在 core/，数据在 content/，画面在 view/，输入在 platform/。
import * as THREE from 'three';
import {
  LEVELS, getLevel, setLevel, getLevelId,
  MUSHROOM_TYPES,
} from './content/index.js';
import { buildWorld } from './view/world.js';
import { createPlayer } from './view/player.js';
import { FollowCamera } from './view/camera.js';
import { Input } from './platform/input.js';
import { GameMap } from './view/minimap.js';
import { UI, StartScreen, StoryScreen } from './view/ui.js';
import {
  BP_CAP, STORAGE_CAP, MAX_HP,
  createInventory, createLevelState, resetLevelState,
} from './core/state.js';
import {
  missionProgress, isMissionComplete, applyDamage,
  canCookRecipe, applyCookCost, potMatchesRecipe,
  moveBetweenZones, addItem, COOKING_RECIPES,
} from './core/rules.js';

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
const startScreen = new StartScreen();
const storyScreen = new StoryScreen();

// 权威状态（来自 core/state.js）
const inv = createInventory();   // 跨关卡持久库存
const game = createLevelState(); // 关卡内状态

let world = null;
let player = null;
let followCam = null;
let map = null;

// 落石独立状态机（每关多个；强依赖 Three.js 表现对象，留在编排层）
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
    if (world.bridges) for (const b of world.bridges) scene.remove(b.mesh);
  }

  setLevel(levelId);
  const lvl = getLevel();
  world = buildWorld(scene);

  // 玩家
  if (!player) {
    player = await createPlayer(scene);
  } else {
    player.respawnToStart();
  }

  // 相机与地图
  if (!followCam) followCam = new FollowCamera(camera);
  if (!map) map = new GameMap(document.getElementById('minimap'), document.getElementById('bigmap'), world);
  else { map.world = world; map.updateBounds(); }

  // 重置本关状态（背篓/仓库/金币/图鉴跨关保留，不在 resetLevelState 里动）
  resetLevelState(game);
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
  const p = missionProgress(lvl.mission, game.collectedThisLevel, game.collectedByType);
  ui.setMission(lvl.mission.label, p.current, p.total, game.missionComplete);
}

// 判断任务是否完成
function checkMission() {
  game.missionComplete = isMissionComplete(getLevel().mission, game.collectedThisLevel, game.collectedByType);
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

// 销毁背篓里的 1 个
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

  // 加入背篓（4 格，按品类叠加）——核心规则在 core/rules.js 的 addItem
  const res = addItem(inv.backpack, { id: type, name: t.name, color: t.color, count: 1 }, BP_CAP);
  if (!res.ok) {
    ui.hint('背篓满了！回小木屋存仓库吧', 2000);
    return;
  }
  const slot = inv.backpack.find(s => s && s.id === type);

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

// 捡卷轴（每个卷轴解锁一道菜谱；重复拾取不会解锁新的）
function collectScrolls() {
  if (!world.scrolls) return;
  const p = player.group.position;
  for (const s of world.scrolls) {
    if (s.userData.collected) continue;
    if (Math.hypot(s.position.x - p.x, s.position.z - p.z) < 1.6) {
      s.userData.collected = true; s.visible = false;
      const recipeId = s.userData.recipeId;
      const recipe = COOKING_RECIPES.find(r => r.id === recipeId);
      if (recipe && !inv.scrolls.includes(recipeId)) {
        inv.scrolls.push(recipeId);
        ui.hint(`获得卷轴 📜 解锁新菜谱：${recipe.name}！`, 2600);
      } else if (recipe) {
        ui.hint(`这个菜谱已经学过啦：${recipe.name}`, 2200);
      }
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

// 仓库与背篓互相拖动（规则在 core/rules.js）
function onStorageMove(fromZone, fromIdx, toZone) {
  const res = moveBetweenZones(inv.backpack, inv.storage, fromZone, fromIdx, toZone);
  if (!res.ok) {
    if (res.reason === 'full') ui.hint('目标格子满了', 1200);
    return;
  }
  // 关键：拖拽成功后只刷新当前面板，绝不退出/重置回木屋场景。
  // 之前调 openCabinHub() 会重置 sceneView/panelView 显示，导致拖一个物品就退回小屋。
  ui.refreshActivePanel();
}

// 烹饪（规则在 core/rules.js，配方在 content/recipes.js）
function onCook(recipeId, pot) {
  const r = COOKING_RECIPES.find(x => x.id === recipeId);
  if (!r) return;
  // 双重校验：石锅食材要匹配配方，且背篓+仓库里真的有这些食材
  if (!potMatchesRecipe(pot, r)) { ui.hint('食材还没配齐', 1200); return; }
  if (!canCookRecipe(inv.backpack, inv.storage, r)) { ui.hint('食材不够啦', 1200); return; }
  applyCookCost(inv.backpack, inv.storage, r);
  game.hp = Math.min(MAX_HP, game.hp + r.hp);
  inv.gold += r.gold;
  ui.setHearts(game.hp);
  ui.setGold(inv.gold);
  ui.hint(`烹饪成功！${r.name} +${r.hp} ❤️ +${r.gold} 金币`, 2600);
  renderBackpack();          // 背篓被扣了食材，刷新背篓条
  ui.finishCooking();        // 清空选菜状态
  ui.refreshActivePanel();   // 回到菜单，可继续做下一道菜
}

// 落石更新（多落石；状态机依赖 Three.js 表现对象，留在编排层）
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
  game.hp = applyDamage(game.hp, n);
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
  game.hp = MAX_HP;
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
  resetLevelState(game);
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
  // 先隐藏 loading（避免和开始界面重叠）
  document.getElementById('loading').style.display = 'none';

  // 阶段 1：开始界面（用户点"开始游戏"才往下走）
  startScreen.show({
    onStart: () => {
      startScreen.hide();
      // 阶段 2：叙述画面（5 幕故事，最后一幕"下一幕"变成"开始探险"）
      storyScreen.show({
        onFinish: startGame,
      });
    },
  });

  async function startGame() {
    storyScreen.hide();
    document.getElementById('loading').style.display = 'flex';
    try {
      await loadLevel('level-01');
      document.getElementById('loading').style.display = 'none';
      ui.hint('用 W A S D 走路，按空格采蘑菇，去小木屋吧！', 4000);
      requestAnimationFrame(loop);
    } catch (err) {
      document.getElementById('loading').textContent = '加载失败：' + err.message;
      console.error(err);
    }
  }
})();

// 暴露给调试 / 测试用（不影响游戏逻辑）
window.__game = {
  openCabinHub,
  loadLevel,
  collectScrolls,
  inv,
  get game() { return game; },
  get world() { return world; },
  get player() { return player; },
};
