// player.js —— 小女孩角色：加载 3D 模型 + 移动
// 相机相对移动：按 W 朝屏幕上方走（默认看到她的背面）
import * as THREE from 'three';
import { GLTFLoader } from '../../lib/loaders/GLTFLoader.js';
import { getLevel } from '../content/index.js';
import { movePlayer } from '../core/rules.js';
import { groundHeight } from '../core/terrain.js';

const PLAYER_SCALE = 1.6; // 让人物在世界地图里更显眼（避免陷在草地里）
const Y_LIFT = 0.15; // 脚底相对地面的微抬余量（Y 已跟随地形，这里只是避免脚底嵌入草面）

export async function createPlayer(scene) {
  const group = new THREE.Group();
  group.position.set(getLevel().playerStart.x, 0, getLevel().playerStart.z);
  scene.add(group);

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('assets/models/girl-with-basket-v2.glb');
  const model = gltf.scene;
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  // 先统一缩放，再按缩放后的包围盒定位——否则 scale 围绕模型原点放大，
  // 会把"脚底到中心的距离"也放大，导致脚底陷进地下。
  model.scale.setScalar(PLAYER_SCALE);
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.x -= center.x;   // 水平居中
  model.position.z -= center.z;
  model.position.y -= box.min.y;  // 脚底严格对齐 group 原点（Y=0）
  group.add(model);

  const state = {
    group,
    model,
    heading: Math.PI, // 初始朝向（面向 +z 的反方向，面向小木屋大致方向）
    moving: false,
    bob: 0,
  };

  function update(dt, input, camYaw, colliders) {
    const axis = input.moveAxis();
    // 玩法规则（core/rules.js 纯函数）：算出新位置与朝向
    const r = movePlayer(
      { x: group.position.x, z: group.position.z }, state.heading,
      axis, camYaw, dt, getLevel().bounds, colliders
    );
    state.moving = r.moving;
    state.heading = r.heading;
    group.position.x = r.x;
    group.position.z = r.z;
    // 玩家 Y 跟随地面高度：无论平地/高坡/低洼都贴合地面
    group.position.y = groundHeight(r.x, r.z, getLevel().bounds) + Y_LIFT;
    // 表现：转身 + 走路小颠簸（只读状态，不决定玩法）
    if (r.moving) {
      group.rotation.y = state.heading;
      state.bob += dt * 10;
      model.position.y = (model.userData.baseY ?? model.position.y) + Math.abs(Math.sin(state.bob)) * 0.08;
    } else {
      model.position.y = model.userData.baseY ?? model.position.y;
    }
    if (model.userData.baseY === undefined) model.userData.baseY = model.position.y;
  }

  // 把玩家瞬间移回出生点（关卡切换、复活用）
  function respawnToStart() {
    const l = getLevel();
    group.position.set(l.playerStart.x, groundHeight(l.playerStart.x, l.playerStart.z, l.bounds) + Y_LIFT, l.playerStart.z);
  }

  return { group, model, state, update, respawnToStart };
}