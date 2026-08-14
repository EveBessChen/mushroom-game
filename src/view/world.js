// world.js —— 搭建当前关卡的环境：地形、河流、小木屋、松树、蘑菇、金币、落石区、卷轴
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/loaders/GLTFLoader.js';
import { getLevel, MUSHROOM_TYPES, SCROLL_TYPES } from '../content/index.js';
import { groundHeight, sampleRiverColliders } from '../core/terrain.js';

// 蘑菇 type -> 生成的 3D 模型文件名(中文,存 assets/models/mushrooms/)
const MUSHROOM_MODEL_MAP = {
  jianshouqing: '见手青',
  jiyoujun: '鸡油菌',
  niuganjun: '牛肝菌',
  qingtoujun: '青头菌',
  naijiangjun: '奶浆菌',
};
// 目标蘑菇高度(归一化,和旧的程序化占位体差不多大,略大更显眼)
const MUSHROOM_TARGET_HEIGHT = 1.4;
// 已加载的 GLB 场景模板缓存(name -> gltf.scene),避免同一种类重复 loadAsync
const _modelCache = new Map();

async function loadMushroomTemplate(name) {
  if (_modelCache.has(name)) return _modelCache.get(name);
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(`assets/models/mushrooms/${name}.glb`);
  const model = gltf.scene;
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  _modelCache.set(name, model);
  return model;
}

// 低多边形风格的通用材质
function mat(color, rough = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, flatShading: true });
}

function makeGround(scene, lvl) {
  const size = lvl.bounds * 2 + 30;
  const geo = new THREE.PlaneGeometry(size, size, 24, 24);
  geo.rotateX(-Math.PI / 2);
  // 轻微起伏（边缘略高，中间平缓好走）——高度统一用 core/terrain.js 的 groundHeight
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, groundHeight(pos.getX(i), pos.getZ(i), lvl.bounds));
  }
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, mat(0x7ec850));
  ground.receiveShadow = true;
  scene.add(ground);

  // 天空色背景 + 雾，营造山林氛围
  scene.background = new THREE.Color(0xcfeeff);
  scene.fog = new THREE.Fog(0xcfeeff, 60, 160);
}

function makeRiver(scene, lvl) {
  if (!lvl.river || lvl.river.length < 2) return null;
  const pts = lvl.river.map(p => new THREE.Vector3(p.x, 0, p.z));
  const curve = new THREE.CatmullRomCurve3(pts);
  const group = new THREE.Group();
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3fa9f5, roughness: 0.3, metalness: 0.1 });
  const samples = 90;
  for (let i = 0; i <= samples; i++) {
    const p = curve.getPoint(i / samples);
    const c = new THREE.Mesh(new THREE.CircleGeometry(lvl.riverWidth / 2, 12), waterMat);
    c.rotation.x = -Math.PI / 2;
    // 关键：水面 Y 紧贴 groundHeight（让河水不会被边缘抬升的地形埋掉）。
    // 地图边缘地形可被抬到 1.3 单位（见 core/terrain.groundHeight 的 smoothstep），
    // 之前固定 y=0.05 会让两端彻底沉到地下看不见——这就是用户报告的"两处过不去但看不到河"。
    c.position.set(p.x, groundHeight(p.x, p.z, lvl.bounds) + 0.05, p.z);
    c.receiveShadow = true;
    group.add(c);
  }
  scene.add(group);
  return group;
}

// 低多边形木板桥：桥面横跨河流——河流大致沿 X 轴（东西）走，
// 所以桥的「长边」沿 Z 轴（南北，跨越河岸两侧），「短边」沿 X 轴（沿河方向）。
// 数据由 levels.js 给的 halfX（沿河半宽）/ halfZ（跨河半长）决定外观尺寸（碰撞剔除用同一份）。
function makeBridge(scene, bridge, lvl) {
  const g = new THREE.Group();

  // 桥面：略厚一点（视觉上像木板），高度贴近地面（不要陷下去，但又要保证玩家走上去不被卡）
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x9b6a3f, roughness: 0.85, metalness: 0, flatShading: true });
  const widthX = bridge.halfX * 2; // 沿 X（沿河方向，桥的宽度）
  const lengthZ = bridge.halfZ * 2; // 沿 Z（跨越河方向，桥的长度，两头各搭在河两岸）
  const boardH = 0.35;

  // 把桥面定位到当地地面高度上 + 让桥面比地面高一点点，避免踩上去视觉上卡进草地
  const y = groundHeight(bridge.x, bridge.z, lvl.bounds) + 0.18;
  const board = new THREE.Mesh(new THREE.BoxGeometry(widthX, boardH, lengthZ), boardMat);
  board.position.set(bridge.x, y, bridge.z);
  board.castShadow = true;
  board.receiveShadow = true;
  g.add(board);

  // 木板条：横向铺（每块木板长边沿 X，即桥宽方向），沿 Z 一块接一块排到对岸
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x6b4626, roughness: 0.9 });
  const stripeCount = 6;
  for (let i = 0; i < stripeCount; i++) {
    const t = (i + 0.5) / stripeCount - 0.5;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(widthX * 0.98, 0.04, 0.12),
      stripeMat,
    );
    stripe.position.set(bridge.x, y + boardH / 2 + 0.02, bridge.z + t * lengthZ * 0.88);
    g.add(stripe);
  }

  // 栏杆：桥的两侧（沿 X 方向分开），沿 Z 方向延伸——从这岸一路到对岸
  const railMat = new THREE.MeshStandardMaterial({ color: 0x7b4a21, roughness: 0.85, flatShading: true });
  const railY = y + boardH / 2 + 0.55;
  for (const side of [-1, 1]) {
    const railX = bridge.x + side * (widthX / 2 - 0.15);
    // 顶部横木（沿 Z，横跨整座桥）
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, lengthZ * 1.02), railMat);
    top.position.set(railX, railY, bridge.z);
    top.castShadow = true;
    g.add(top);
    // 立柱沿 Z 排一排（两端 + 中间，共 5 根）
    for (let i = 0; i < 5; i++) {
      const pz = bridge.z + (i / 4 - 0.5) * lengthZ * 0.95;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.18), railMat);
      post.position.set(railX, railY - 0.55, pz);
      post.castShadow = true;
      g.add(post);
    }
  }

  // 桥桩：2 根方木立在桥的两端（Z 方向，即两个岸边），视觉提示桥头搭在岸上
  const pileMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1f, roughness: 0.95 });
  for (const pz of [bridge.z - lengthZ / 2 + 0.6, bridge.z + lengthZ / 2 - 0.6]) {
    const pile = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 0.45), pileMat);
    pile.position.set(bridge.x, y - 0.55, pz);
    g.add(pile);
  }

  scene.add(g);
  return { mesh: g, bridge, isPlayerPassable: true };
}

function makeCabin(scene, lvl) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(7, 4.5, 6), mat(0x9c6b3f));
  body.position.y = 2.25; body.castShadow = true; body.receiveShadow = true;
  g.add(body);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 3, 4), mat(0xb03a2e));
  roof.position.y = 4.5 + 1.5; roof.rotation.y = Math.PI / 4; roof.castShadow = true;
  g.add(roof);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.3), mat(0x5b3a1e));
  door.position.set(0, 1.3, 3.05); g.add(door);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1), mat(0x7b7d7d));
  chimney.position.set(2, 5.8, -1); chimney.castShadow = true; g.add(chimney);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 0.2), mat(0xfff3b0, 0.4));
  win.position.set(-2, 2.6, 3.05); g.add(win);
  g.position.set(lvl.cabin.x, 0, lvl.cabin.z);
  scene.add(g);
  return g;
}

function makeTree(scene, x, z, s) {
  const g = new THREE.Group();
  // 较高的、细长的竹子（s>1.3）还是松树？
  const isBamboo = s >= 1.3;
  if (isBamboo) {
    // 竹子：高细圆柱 + 一小撮叶子
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.18 * s, 4.5 * s, 6), mat(0x6b8e23));
    trunk.position.y = 2.25 * s; trunk.castShadow = true; g.add(trunk);
    for (let i = 0; i < 3; i++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry((0.5 - i * 0.12) * s, 6, 6), mat(0x6fa84a));
      leaf.position.y = (3.5 + i * 0.5) * s;
      leaf.position.x = (i % 2 === 0 ? 0.2 : -0.2) * s;
      leaf.castShadow = true;
      g.add(leaf);
    }
  } else {
    // 松树
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.45 * s, 1.6 * s, 6), mat(0x7b4a21));
    trunk.position.y = 0.8 * s; trunk.castShadow = true; g.add(trunk);
    const greens = [0x2e8b57, 0x2f9e5f, 0x35b06a];
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((2.2 - i * 0.6) * s, 1.8 * s, 7), mat(greens[i % 3]));
      cone.position.y = (1.6 + i * 1.3) * s; cone.castShadow = true; g.add(cone);
    }
  }
  g.position.set(x, 0, z);
  scene.add(g);
  return g;
}

function makeMushroom(scene, spot) {
  const t = MUSHROOM_TYPES[spot.type];
  const g = new THREE.Group();
  g.position.set(spot.x, 0, spot.z);
  g.userData = { type: spot.type, collected: false, baseY: 0, isMushroom: true };
  scene.add(g);

  // 先用低多边形程序化几何体占位(即使 3D 模型还没加载完/失败也能看到蘑菇)
  const placeholder = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 8), mat(0xf6e7c8));
  stem.position.y = 0.45; stem.castShadow = true; placeholder.add(stem);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(t.color));
  cap.position.y = 0.85; cap.castShadow = true; placeholder.add(cap);
  for (let i = 0; i < 4; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), mat(0xffffff));
    const a = (i / 4) * Math.PI * 2;
    dot.position.set(Math.cos(a) * 0.4, 1.15, Math.sin(a) * 0.4);
    placeholder.add(dot);
  }
  g.add(placeholder);

  // 异步加载新生成的 3D 模型,成功后替换占位体
  const modelName = MUSHROOM_MODEL_MAP[spot.type];
  if (modelName) {
    loadMushroomTemplate(modelName)
      .then((template) => {
        // 若已被采走(关卡切换等),不再替换
        if (g.userData.collected || !g.parent) return;
        const model = template.clone(true);
        // 先统一缩放,再按缩放后包围盒对齐脚底(和 player.js 同理)
        const box0 = new THREE.Box3().setFromObject(model);
        const h0 = Math.max(box0.max.y - box0.min.y, 0.001);
        model.scale.setScalar(MUSHROOM_TARGET_HEIGHT / h0);
        const box = new THREE.Box3().setFromObject(model);
        const center = box.getCenter(new THREE.Vector3());
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;
        // 移除占位几何体,换上 3D 模型
        g.remove(placeholder);
        g.add(model);
      })
      .catch((err) => {
        console.warn(`蘑菇模型加载失败(保留占位): ${modelName}`, err && err.message);
      });
  }

  return g;
}

function makeGold(scene, spot) {
  const coin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 0.12, 16),
    new THREE.MeshStandardMaterial({ color: 0xffd54a, roughness: 0.25, metalness: 0.7 })
  );
  coin.position.set(spot.x, 0.7, spot.z);
  coin.castShadow = true;
  coin.userData = { amount: spot.amount, collected: false, isGold: true };
  scene.add(coin);
  return coin;
}

function makeScroll(scene, spot) {
  // 一个发光的卷轴道具：黄色长方体 + 飘带
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 0.9, 8),
    new THREE.MeshStandardMaterial({ color: 0xfff2c5, emissive: 0xffd54a, emissiveIntensity: 0.4, roughness: 0.5 })
  );
  body.rotation.z = Math.PI / 2;
  body.position.y = 0.8;
  body.castShadow = true;
  g.add(body);
  // 飘带
  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.5, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xc0392b })
  );
  ribbon.position.set(0.4, 0.8, 0);
  g.add(ribbon);
  g.position.set(spot.x, 0, spot.z);
  g.userData = { type: spot.type, collected: false, isScroll: true };
  scene.add(g);
  return g;
}

function makeRockZone(scene, zone) {
  // 预警圈（默认隐藏，预警时显示红色闪烁）
  const warn = new THREE.Mesh(
    new THREE.CircleGeometry(zone.radius, 24),
    new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.0, depthWrite: false })
  );
  warn.rotation.x = -Math.PI / 2;
  warn.position.set(zone.x, 0.06, zone.z);
  scene.add(warn);
  // 落石本体（默认藏在高处）
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 0), mat(0x8a8d8f));
  rock.position.set(zone.x, 40, zone.z);
  rock.castShadow = true;
  rock.visible = false;
  scene.add(rock);
  return { warn, rock, zone, phase: 'idle', t: 0 };
}

// 记录每个落石的独立状态机
export function buildWorld(scene) {
  const lvl = getLevel();
  makeGround(scene, lvl);
  makeRiver(scene, lvl);
  const cabin = makeCabin(scene, lvl);

  const trees = lvl.trees.map(([x, z, s]) => makeTree(scene, x, z, s));
  const mushrooms = lvl.mushrooms.map(spot => makeMushroom(scene, spot));
  const golds = lvl.golds.map(spot => makeGold(scene, spot));
  const scrolls = (lvl.scrolls || []).map(spot => makeScroll(scene, spot));
  const rockZones = (lvl.rockZones || []).map(z => makeRockZone(scene, z));
  const bridges = (lvl.bridges || []).map(b => makeBridge(scene, b, lvl));

  // 灯光：环境光 + 太阳（平行光，带阴影）
  scene.add(new THREE.AmbientLight(0xffffff, 0.75));
  const sun = new THREE.DirectionalLight(0xfff2d9, 1.1);
  sun.position.set(40, 70, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = lvl.bounds + 20;
  sun.shadow.camera.left = -sc; sun.shadow.camera.right = sc;
  sun.shadow.camera.top = sc; sun.shadow.camera.bottom = -sc;
  sun.shadow.camera.far = 200;
  scene.add(sun);

  // 可碰撞物（树 + 小木屋 + 河流采样），用圆形半径做推挤
  // 河流采样自 lvl.river（与 minimap.js 同一份数据），视觉和碰撞天然同步；
  // 桥覆盖区域的采样点会被剔除，玩家可走上桥过河。
  const colliders = [
    ...lvl.trees.map(([x, z, s]) => ({ x, z, r: 0.9 * s })),
    { x: lvl.cabin.x, z: lvl.cabin.z, r: 4.2 },
    ...sampleRiverColliders(lvl.river, lvl.riverWidth, lvl.bridges || []),
  ];

  return { cabin, trees, mushrooms, golds, scrolls, rockZones, bridges, colliders, lvl };
}