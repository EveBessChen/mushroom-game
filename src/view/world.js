// world.js —— 搭建当前关卡的环境：地形、河流、小木屋、松树、蘑菇、金币、落石区、卷轴
import * as THREE from 'three';
import { getLevel, MUSHROOM_TYPES, SCROLL_TYPES } from '../content/index.js';
import { groundHeight, sampleRiverColliders } from '../core/terrain.js';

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
    c.position.set(p.x, 0.05, p.z);
    c.receiveShadow = true;
    group.add(c);
  }
  scene.add(group);
  return group;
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
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.9, 8), mat(0xf6e7c8));
  stem.position.y = 0.45; stem.castShadow = true; g.add(stem);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(t.color));
  cap.position.y = 0.85; cap.castShadow = true; g.add(cap);
  // 白点点缀
  for (let i = 0; i < 4; i++) {
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), mat(0xffffff));
    const a = (i / 4) * Math.PI * 2;
    dot.position.set(Math.cos(a) * 0.4, 1.15, Math.sin(a) * 0.4);
    g.add(dot);
  }
  g.position.set(spot.x, 0, spot.z);
  g.userData = { type: spot.type, collected: false, baseY: 0, isMushroom: true };
  scene.add(g);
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
  // 河流采样自 lvl.river（与 minimap.js 同一份数据），视觉和碰撞天然同步
  const colliders = [
    ...lvl.trees.map(([x, z, s]) => ({ x, z, r: 0.9 * s })),
    { x: lvl.cabin.x, z: lvl.cabin.z, r: 4.2 },
    ...sampleRiverColliders(lvl.river, lvl.riverWidth),
  ];

  return { cabin, trees, mushrooms, golds, scrolls, rockZones, colliders, lvl };
}