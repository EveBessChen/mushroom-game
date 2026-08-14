// minimap.js —— 角落小地图 + 按 M 打开的缩略总览地图
// 显示：小女孩位置、小木屋位置、河流、蘑菇、金币、落石区、卷轴
import { getLevel, MUSHROOM_TYPES } from '../content/index.js';

export class GameMap {
  constructor(smallCanvas, bigCanvas, world) {
    this.small = smallCanvas;
    this.big = bigCanvas;
    this.world = world;
    this.overviewOpen = false;
    this.updateBounds();
  }

  updateBounds() {
    this.b = getLevel().bounds;
  }

  // 世界坐标 → 画布坐标
  proj(x, z, size) {
    return [((x + this.b) / (2 * this.b)) * size, ((z + this.b) / (2 * this.b)) * size];
  }

  drawBase(ctx, size, labels) {
    const lvl = getLevel();
    // 地形底
    ctx.fillStyle = '#8ed06a';
    ctx.fillRect(0, 0, size, size);
    // 边界草圈
    ctx.strokeStyle = '#5ea344';
    ctx.lineWidth = Math.max(2, size * 0.01);
    ctx.strokeRect(0, 0, size, size);

    // 河流
    if (lvl.river && lvl.river.length >= 2) {
      ctx.strokeStyle = '#3fa9f5';
      ctx.lineWidth = Math.max(3, size * (lvl.riverWidth / (2 * this.b)));
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      lvl.river.forEach((p, i) => {
        const [px, py] = this.proj(p.x, p.z, size);
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // 河上的木桥（横向木板桥）：棕色矩形 + 白色横条纹理，标注桥能过河
    if (lvl.bridges) {
      for (const br of lvl.bridges) {
        const [bx, by] = this.proj(br.x, br.z, size);
        const w = (br.halfX * 2 / (2 * this.b)) * size;
        const h = (br.halfZ * 2 / (2 * this.b)) * size;
        // 桥面（深棕）
        ctx.fillStyle = '#7b4a21';
        ctx.fillRect(bx - w / 2, by - h / 2, w, h);
        // 木板横条（浅色板缝）
        ctx.fillStyle = '#c89968';
        const slatCount = 5;
        for (let i = 0; i < slatCount; i++) {
          const t = (i + 0.5) / slatCount - 0.5;
          const sy = by + t * h * 0.85;
          ctx.fillRect(bx - w / 2, sy - 1, w, 2);
        }
        // 描边
        ctx.strokeStyle = '#3a2515';
        ctx.lineWidth = Math.max(1, size * 0.005);
        ctx.strokeRect(bx - w / 2, by - h / 2, w, h);
        if (labels) {
          ctx.fillStyle = '#3a2515';
          ctx.font = `${size * 0.038}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('木桥', bx, by + h * 0.42);
        }
      }
    }

    // 树
    ctx.fillStyle = '#2e8b57';
    for (const [x, z, s] of lvl.trees) {
      const [px, py] = this.proj(x, z, size);
      ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, size * 0.006 * s), 0, 7); ctx.fill();
    }

    // 落石区（多个）
    if (lvl.rockZones) {
      ctx.strokeStyle = '#e0245e';
      ctx.lineWidth = Math.max(1.5, size * 0.006);
      for (const rz of lvl.rockZones) {
        const [rx, ry] = this.proj(rz.x, rz.z, size);
        ctx.beginPath(); ctx.arc(rx, ry, (rz.radius / (2 * this.b)) * size, 0, 7); ctx.stroke();
      }
    }

    // 小木屋
    const [cx, cy] = this.proj(lvl.cabin.x, lvl.cabin.z, size);
    const hs = size * 0.03;
    ctx.fillStyle = '#9c6b3f'; ctx.fillRect(cx - hs, cy - hs * 0.4, hs * 2, hs * 1.4);
    ctx.fillStyle = '#b03a2e';
    ctx.beginPath(); ctx.moveTo(cx - hs * 1.2, cy - hs * 0.4); ctx.lineTo(cx, cy - hs * 1.4); ctx.lineTo(cx + hs * 1.2, cy - hs * 0.4); ctx.closePath(); ctx.fill();
    if (labels) { ctx.fillStyle = '#5b3a1e'; ctx.font = `${size * 0.045}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText('小木屋', cx, cy + hs * 2.1); }
  }

  drawItems(ctx, size) {
    // 金币
    for (const g of this.world.golds) {
      if (g.userData.collected) continue;
      const [px, py] = this.proj(g.position.x, g.position.z, size);
      ctx.fillStyle = '#ffd54a';
      ctx.beginPath(); ctx.arc(px, py, Math.max(2, size * 0.009), 0, 7); ctx.fill();
      ctx.strokeStyle = '#c98a00'; ctx.lineWidth = 1; ctx.stroke();
    }
    // 蘑菇
    for (const m of this.world.mushrooms) {
      if (m.userData.collected) continue;
      const t = MUSHROOM_TYPES[m.userData.type];
      const [px, py] = this.proj(m.position.x, m.position.z, size);
      ctx.fillStyle = t.mapColor;
      ctx.beginPath(); ctx.arc(px, py, Math.max(2, size * 0.009), 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(px, py - size * 0.003, Math.max(1, size * 0.003), 0, 7); ctx.fill();
    }
    // 卷轴
    if (this.world.scrolls) {
      for (const s of this.world.scrolls) {
        if (s.userData.collected) continue;
        const [px, py] = this.proj(s.position.x, s.position.z, size);
        ctx.fillStyle = '#fff2c5';
        ctx.beginPath(); ctx.arc(px, py, Math.max(2, size * 0.009), 0, 7); ctx.fill();
        ctx.strokeStyle = '#c98a00'; ctx.lineWidth = 1; ctx.stroke();
      }
    }
  }

  drawPlayer(ctx, size, playerPos, heading) {
    const [px, py] = this.proj(playerPos.x, playerPos.z, size);
    const a = Math.atan2(Math.cos(heading), Math.sin(heading)); // 画布朝向
    const r = Math.max(4, size * 0.016);
    ctx.save();
    ctx.translate(px, py); ctx.rotate(a);
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#e05545'; ctx.lineWidth = Math.max(1.5, size * 0.006);
    ctx.beginPath(); ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, r * 0.7); ctx.lineTo(-r * 0.7, -r * 0.7); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  update(playerPos, heading) {
    // 小地图（角落，常显）
    const s = this.small.width;
    const ctx = this.small.getContext('2d');
    ctx.clearRect(0, 0, s, s);
    this.drawBase(ctx, s, false);
    this.drawItems(ctx, s);
    this.drawPlayer(ctx, s, playerPos, heading);

    // 总览地图（打开时）
    if (this.overviewOpen) {
      const lvl = getLevel();
      const bs = this.big.width;
      const bctx = this.big.getContext('2d');
      bctx.clearRect(0, 0, bs, bs);
      this.drawBase(bctx, bs, true);
      this.drawItems(bctx, bs);
      this.drawPlayer(bctx, bs, playerPos, heading);
      // 出发点标注
      const [sx, sy] = this.proj(lvl.playerStart.x, lvl.playerStart.z, bs);
      bctx.fillStyle = '#333'; bctx.font = `${bs * 0.04}px sans-serif`; bctx.textAlign = 'center';
      bctx.fillText('出发点', sx, sy + bs * 0.05);
      // 河流标注
      if (lvl.river && lvl.river.length) {
        const mid = lvl.river[Math.floor(lvl.river.length / 2)];
        const [wx, wy] = this.proj(mid.x, mid.z, bs);
        bctx.fillStyle = '#1a6fb5'; bctx.fillText('河流', wx, wy - bs * 0.03);
      }
      // 图例
      const ly = bs - bs * 0.05;
      bctx.font = `${bs * 0.032}px sans-serif`; bctx.textAlign = 'left';
      bctx.fillStyle = '#2c2c2a';
      bctx.fillText('⚪你  🟤小木屋  🔵河流  🟫木桥  ●蘑菇  🟡金币  📜卷轴  红圈=落石区', bs * 0.04, ly);
    }
  }
}