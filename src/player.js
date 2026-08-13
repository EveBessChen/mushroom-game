// player.js —— 小女孩角色：加载 3D 模型 + 移动
// 相机相对移动：按 W 朝屏幕上方走（默认看到她的背面）
import * as THREE from 'three';
import { GLTFLoader } from '../lib/loaders/GLTFLoader.js';
import { getLevel } from './content.js';

const FACING_OFFSET = 0; // 模型朝向校正（若她走路对着侧面/背面，改成 Math.PI 等）
const SPEED = 8;
const TURN_SPEED = 12; // 转身平滑
const PLAYER_SCALE = 1.6; // 让人物在世界地图里更显眼（避免陷在草地里）
const Y_LIFT = 0.15; // 抬起一点，避免地面起伏把脚埋住

export async function createPlayer(scene) {
  const group = new THREE.Group();
  group.position.set(getLevel().playerStart.x, 0, getLevel().playerStart.z);
  scene.add(group);

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync('assets/models/girl-with-basket-v2.glb');
  const model = gltf.scene;
  model.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  // 让模型"站稳"在地面中心
  const box = new THREE.Box3().setFromObject(model);
  const center = box.getCenter(new THREE.Vector3());
  model.position.sub(center);          // 居中
  model.position.y += (box.max.y - box.min.y) / 2 + Y_LIFT; // 再抬起到脚底贴地
  model.scale.setScalar(PLAYER_SCALE);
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
    const moving = (axis.x !== 0 || axis.y !== 0);
    state.moving = moving;
    const lvl = getLevel();
    if (moving) {
      // 相机相对方向
      const ang = Math.atan2(axis.x, axis.y) + camYaw;
      const dx = Math.sin(ang), dz = Math.cos(ang);
      group.position.x += dx * SPEED * dt;
      group.position.z += dz * SPEED * dt;
      // 面向移动方向（平滑转身）
      const target = Math.atan2(dx, dz) + FACING_OFFSET;
      let diff = target - state.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      state.heading += diff * Math.min(1, TURN_SPEED * dt);
      group.rotation.y = state.heading;
      // 走路小颠簸
      state.bob += dt * 10;
      model.position.y = (model.userData.baseY ?? model.position.y) + Math.abs(Math.sin(state.bob)) * 0.08;
    } else {
      model.position.y = model.userData.baseY ?? model.position.y;
    }
    if (model.userData.baseY === undefined) model.userData.baseY = model.position.y;

    // 边界（圆形区域）
    const maxR = lvl.bounds - 2;
    const r = Math.hypot(group.position.x, group.position.z);
    if (r > maxR) {
      group.position.x *= maxR / r;
      group.position.z *= maxR / r;
    }
    // 撞树/撞小木屋：推出去
    for (const c of colliders) {
      const ddx = group.position.x - c.x;
      const ddz = group.position.z - c.z;
      const d = Math.hypot(ddx, ddz);
      const min = c.r + 0.6;
      if (d < min && d > 0.0001) {
        group.position.x = c.x + (ddx / d) * min;
        group.position.z = c.z + (ddz / d) * min;
      }
    }
  }

  // 把玩家瞬间移回出生点（关卡切换、复活用）
  function respawnToStart() {
    const l = getLevel();
    group.position.set(l.playerStart.x, 0, l.playerStart.z);
  }

  return { group, model, state, update, respawnToStart };
}