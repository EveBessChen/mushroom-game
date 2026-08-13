// camera.js —— 第三人称跟随相机：默认在小女孩身后（看到背面），可拖动/按键旋转看正面
import * as THREE from 'three';

export class FollowCamera {
  constructor(camera) {
    this.camera = camera;
    this.yaw = Math.PI;      // 相机方位角（默认在角色身后）
    this.pitch = 0.42;       // 俯仰角
    this.dist = 11;          // 跟随距离
    this.target = new THREE.Vector3();
    this.pos = new THREE.Vector3();
  }

  update(dt, input, playerPos) {
    // 鼠标拖动 + Q/E 旋转视角
    this.yaw -= input.orbitDelta * 0.006;
    this.yaw -= input.orbitKeys() * dt * 2.2;
    // 滚轮缩放
    this.dist += input.zoomDelta * 0.02;
    this.dist = THREE.MathUtils.clamp(this.dist, 6, 20);

    const cy = Math.cos(this.pitch), sy = Math.sin(this.pitch);
    this.pos.set(
      playerPos.x - Math.sin(this.yaw) * this.dist * cy,
      playerPos.y + this.dist * sy + 2,
      playerPos.z - Math.cos(this.yaw) * this.dist * cy
    );
    // 平滑跟随
    this.camera.position.lerp(this.pos, 1 - Math.pow(0.001, dt));
    this.target.set(playerPos.x, playerPos.y + 2.2, playerPos.z);
    this.camera.lookAt(this.target);
  }
}
