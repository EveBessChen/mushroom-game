// input.js —— 键盘 + 鼠标输入，转成游戏能用的状态
export class Input {
  constructor(dom) {
    this.keys = new Set();
    this.orbitDelta = 0;      // 鼠标拖动产生的水平旋转量
    this.zoomDelta = 0;       // 滚轮缩放
    this._dragging = false;
    this._lastX = 0;
    this._pressed = new Set(); // 本帧刚按下（用于“按一下”）

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this._pressed.add(k);
      this.keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    dom.addEventListener('pointerdown', (e) => { this._dragging = true; this._lastX = e.clientX; });
    window.addEventListener('pointerup', () => { this._dragging = false; });
    window.addEventListener('pointermove', (e) => {
      if (this._dragging) { this.orbitDelta += (e.clientX - this._lastX); this._lastX = e.clientX; }
    });
    dom.addEventListener('wheel', (e) => { this.zoomDelta += e.deltaY; e.preventDefault(); }, { passive: false });
  }

  // 轴向移动输入（屏幕方向）：x 右为正，y 前为正
  moveAxis() {
    const x = (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);
    const y = (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) - (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
    return { x, y };
  }
  orbitKeys() {
    return (this.keys.has('e') ? 1 : 0) - (this.keys.has('q') ? 1 : 0);
  }
  pressedOnce(k) { return this._pressed.has(k); }
  endFrame() { this._pressed.clear(); this.orbitDelta = 0; this.zoomDelta = 0; }
}
