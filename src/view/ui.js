// ui.js —— 屏幕上的所有 HUD 与弹窗
// 包含：血量/蘑菇/金币、顶部任务条、背包条、销毁确认、小木屋中台（仓库/烹饪/炼金/图鉴）
import { COOKING_RECIPES } from '../content/index.js';

export class UI {
  constructor() {
    this.heartsEl = document.getElementById('hearts');
    this.countEl = document.getElementById('mushroom-count');
    this.goldEl = document.getElementById('gold-count');
    this.hintEl = document.getElementById('hint');
    this.bannerEl = document.getElementById('banner');
    this.levelNameEl = document.getElementById('level-name');
    this.missionEl = document.getElementById('mission-banner');
    this.missionTextEl = document.getElementById('mission-text');
    this.missionProgEl = document.getElementById('mission-progress');
    this._hintTimer = null;
    // 小木屋中台的运行状态（拖拽后只刷新当前面板，不重置显示）
    this._cabin = null;        // { sceneView, panelView, panelContent, ctx, callbacks }
    this._activeZone = null;   // 当前打开的面板：'storage' | 'cooking' | 'alchemy' | 'bestiary' | null(木屋场景)
  }

  setLevelName(n) { this.levelNameEl.textContent = n; }
  setHearts(hp) {
    let s = '';
    for (let i = 0; i < 3; i++) {
      if (hp >= i + 1) s += '❤️';
      else if (hp >= i + 0.5) s += '💗';
      else s += '🤍';
    }
    this.heartsEl.textContent = s;
  }
  setMushrooms(collected, total) { this.countEl.textContent = `🍄 ${collected}`; }
  setGold(g) { this.goldEl.textContent = `💰 ${g}`; }

  setMission(text, current, total, complete = false) {
    this.missionTextEl.textContent = text;
    this.missionProgEl.textContent = complete ? '✅ 已完成' : `${current} / ${total}`;
    this.missionProgEl.style.color = complete ? '#2c7a3f' : '#5b3a1e';
    this.missionEl.classList.toggle('mission-complete', complete);
  }

  hint(text, ms = 2200) {
    this.hintEl.textContent = text;
    this.hintEl.style.opacity = '1';
    clearTimeout(this._hintTimer);
    this._hintTimer = setTimeout(() => { this.hintEl.style.opacity = '0'; }, ms);
  }

  showBanner(title, sub) {
    this.bannerEl.innerHTML = `<div class="banner-title">${title}</div><div class="banner-sub">${sub || ''}</div>`;
    this.bannerEl.classList.add('show');
  }
  hideBanner() { this.bannerEl.classList.remove('show'); }

  // ====== 背包（外部，常显） ======
  renderBackpack(items, onDragOut) {
    const bar = document.getElementById('backpack-bar');
    if (!bar) return;
    bar.inner.innerHTML = '';
    for (let i = 0; i < bar.slotCount; i++) {
      const slot = document.createElement('div');
      slot.className = 'bp-slot';
      const it = items[i];
      if (it) {
        const color = (it.color !== undefined) ? `#${it.color.toString(16).padStart(6, '0')}` : '#aaa';
        slot.classList.add('filled');
        slot.style.borderColor = color;
        slot.draggable = true;
        slot.dataset.slot = i;
        slot.innerHTML = `
          <div class="bp-icon" style="background:${color}"></div>
          <div class="bp-count">×${it.count}</div>
          <div class="bp-name">${it.name}</div>
        `;
        slot.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', `bp:${i}`);
          e.dataTransfer.effectAllowed = 'move';
          slot.classList.add('dragging');
        });
        slot.addEventListener('dragend', (e) => {
          slot.classList.remove('dragging');
          // 拖出背篓条 → 弹销毁确认
          const r = bar.getBoundingClientRect();
          const inside = e.clientX >= r.left && e.clientX <= r.right
                      && e.clientY >= r.top && e.clientY <= r.bottom;
          if (!inside) onDragOut && onDragOut(i);
        });
      } else {
        slot.classList.add('empty');
        slot.textContent = '+';
      }
      bar.inner.appendChild(slot);
    }
    // 拖出区域检测
    bar.dropzone.addEventListener('dragover', (e) => { e.preventDefault(); bar.dropzone.classList.add('drop-hot'); });
    bar.dropzone.addEventListener('dragleave', () => bar.dropzone.classList.remove('drop-hot'));
    bar.dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      bar.dropzone.classList.remove('drop-hot');
      const idx = parseInt(e.dataTransfer.getData('text/plain'), 10);
      if (!Number.isNaN(idx)) onDragOut && onDragOut(idx);
    });
  }

  // ====== 销毁确认 ======
  showConfirm({ title, desc }, onYes) {
    const modal = document.getElementById('confirm-modal');
    const titleEl = document.getElementById('confirm-title');
    const descEl = document.getElementById('confirm-desc');
    const yesBtn = document.getElementById('confirm-yes');
    const noBtn = document.getElementById('confirm-no');
    titleEl.textContent = title;
    descEl.textContent = desc || '';
    modal.style.display = 'flex';
    const close = () => {
      modal.style.display = 'none';
      yesBtn.removeEventListener('click', yesHandler);
      noBtn.removeEventListener('click', noHandler);
    };
    const yesHandler = () => { close(); onYes && onYes(); };
    const noHandler = () => close();
    yesBtn.addEventListener('click', yesHandler);
    noBtn.addEventListener('click', noHandler);
  }

  // ====== 小木屋中台（4a：4 个 hotspot 点击进入系统面板，返回回到木屋场景） ======
  showCabinHub(open, ctx, callbacks) {
    const hub = document.getElementById('cabin-hub');
    if (!hub) return;
    if (!open) { hub.style.display = 'none'; return; }
    hub.style.display = 'flex';

    // 4b：cabin-interior.png 已生成（基于 A2_cabin_3d_lowpoly.png 图生图去掉小女孩），
    // 给 #cabin-hub-box 加 .cabin-bg-actual 类，让木屋内部背景图生效
    document.getElementById('cabin-hub-box')?.classList.add('cabin-bg-actual');

    const sceneView = document.getElementById('cabin-scene');
    const panelView = document.getElementById('cabin-panel');
    const panelContent = document.getElementById('cabin-panel-content');

    // 保存运行状态（拖拽/烹饪后只刷新当前面板，不重置回木屋场景）
    this._cabin = { sceneView, panelView, panelContent, ctx, callbacks };
    this._activeZone = null;

    // 离开按钮
    hub.querySelector('#cabin-leave').onclick = () => {
      hub.style.display = 'none';
      this._activeZone = null;
      callbacks.onLeave && callbacks.onLeave();
    };
    // 出发按钮
    const departBtn = hub.querySelector('#cabin-depart');
    this._updateDepartButton(ctx.missionComplete);
    departBtn.onclick = () => {
      hub.style.display = 'none';
      this._activeZone = null;
      callbacks.onDepart && callbacks.onDepart();
    };

    // 4 个 hotspot 点击进入对应系统（复用现有 _renderStorage / _renderCooking / _renderAlchemy / _renderBestiary）
    hub.querySelectorAll('.cabin-hotspot').forEach((hs) => {
      hs.onclick = () => {
        panelContent.innerHTML = '';
        const zone = hs.dataset.zone;
        if (zone === 'storage') this._renderStorage(panelContent, ctx, callbacks);
        else if (zone === 'cooking') this._renderCooking(panelContent, ctx, callbacks);
        else if (zone === 'alchemy') this._renderAlchemy(panelContent, ctx, callbacks);
        else if (zone === 'bestiary') this._renderBestiary(panelContent, ctx, callbacks);
        this._activeZone = zone;
        sceneView.style.display = 'none';
        panelView.style.display = 'flex';
      };
    });
    // 返回按钮：回到木屋场景
    hub.querySelector('#cabin-back').onclick = () => {
      this._activeZone = null;
      panelView.style.display = 'none';
      sceneView.style.display = 'block';
    };

    // 默认显示木屋场景
    sceneView.style.display = 'block';
    panelView.style.display = 'none';
  }

  // 拖拽/烹饪后只刷新当前打开的面板（不退出、不重置回木屋场景），
  // 让玩家可以连续无限次操作，直到点「返回小木屋」或「离开」。
  refreshActivePanel() {
    if (!this._cabin) return;
    const { panelContent, ctx, callbacks } = this._cabin;
    panelContent.innerHTML = '';
    const zone = this._activeZone;
    if (zone === 'storage') this._renderStorage(panelContent, ctx, callbacks);
    else if (zone === 'cooking') this._renderCooking(panelContent, ctx, callbacks);
    else if (zone === 'alchemy') this._renderAlchemy(panelContent, ctx, callbacks);
    else if (zone === 'bestiary') this._renderBestiary(panelContent, ctx, callbacks);
  }

  _updateDepartButton(missionComplete) {
    const btn = document.getElementById('cabin-depart');
    if (!btn) return;
    btn.disabled = !missionComplete;
    btn.textContent = missionComplete ? '🚀 出发下一关' : '🎯 任务未完成，出发';
    btn.classList.toggle('ready', missionComplete);
  }

  // 仓库：左侧是背包（4格），右侧是仓库（10格）。支持双向拖拽。
  _renderStorage(content, ctx, callbacks) {
    content.innerHTML = `
      <div class="cabin-section">
        <h3>🎒 背包 <span class="muted">（4 格）</span></h3>
        <div class="bp-grid" data-zone="bp"></div>
      </div>
      <div class="cabin-section">
        <h3>🏠 仓库 <span class="muted">（${ctx.storageCap} 格，已用 ${ctx.storage.length}）</span></h3>
        <div class="bp-grid" data-zone="storage"></div>
      </div>
    `;
    this._renderSlotGrid(content.querySelector('[data-zone="bp"]'), ctx.bp, ctx.bpCap, 'bp', ctx, callbacks);
    this._renderSlotGrid(content.querySelector('[data-zone="storage"]'), ctx.storage, ctx.storageCap, 'storage', ctx, callbacks);
  }

  _renderSlotGrid(el, items, cap, zoneId, ctx, callbacks) {
    el.innerHTML = '';
    for (let i = 0; i < cap; i++) {
      const slot = document.createElement('div');
      slot.className = 'bp-slot' + (items[i] ? ' filled' : ' empty');
      const it = items[i];
      if (it) {
        const color = (it.color !== undefined) ? `#${it.color.toString(16).padStart(6, '0')}` : '#aaa';
        slot.style.borderColor = color;
        slot.draggable = true;
        slot.dataset.zone = zoneId;
        slot.dataset.idx = i;
        slot.innerHTML = `
          <div class="bp-icon" style="background:${color}"></div>
          <div class="bp-count">×${it.count}</div>
          <div class="bp-name">${it.name}</div>
        `;
        slot.addEventListener('dragstart', (e) => {
          e.dataTransfer.setData('text/plain', `${zoneId}:${i}`);
          e.dataTransfer.effectAllowed = 'move';
          slot.classList.add('dragging');
        });
        slot.addEventListener('dragend', () => slot.classList.remove('dragging'));
      } else {
        slot.textContent = '+';
      }
      el.appendChild(slot);
    }
    el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drop-hot'); });
    el.addEventListener('dragleave', () => el.classList.remove('drop-hot'));
    el.addEventListener('drop', (e) => {
      e.preventDefault();
      el.classList.remove('drop-hot');
      const data = e.dataTransfer.getData('text/plain');
      const [fromZone, fromIdxStr] = data.split(':');
      const fromIdx = parseInt(fromIdxStr, 10);
      callbacks.onMove && callbacks.onMove(fromZone, fromIdx, zoneId);
    });
  }

  // 烹饪：用蘑菇做菜 → 恢复 HP
  _renderCooking(content, ctx, callbacks) {
    const hasScroll = ctx.scrolls.includes('cooking');
    if (!hasScroll) {
      content.innerHTML = `
        <div class="cabin-cooking-locked">
          <div class="big-icon">🔒</div>
          <h3>烹饪台还没解锁</h3>
          <p>在山里找到 <b>烹饪卷轴 📜</b> 后，就能做菜回复体力啦。</p>
          <p class="muted">小提示：第 2 关竹林里藏着卷轴哦。</p>
        </div>
      `;
      return;
    }
    // 列出当前背包里能做的菜（配方统一来自 content/recipes.js）
    const bp = ctx.bp;
    const recipes = COOKING_RECIPES;
    const cards = recipes.map((r, i) => {
      const ok = Object.entries(r.need).every(([k, v]) => (bp.find(x => x && x.id === k)?.count || 0) >= v);
      const bpTypes = Object.keys(r.need);
      const need = Object.entries(r.need).map(([k, v]) => `${v}×${(ctx.mushroomNames[k] || k)}`).join(' + ');
      return `
        <div class="recipe-card ${ok ? '' : 'disabled'}">
          <div class="recipe-icon">${r.icon}</div>
          <div class="recipe-name">${r.name}</div>
          <div class="recipe-need">${need}</div>
          <div class="recipe-hp">+${r.hp} ❤️</div>
          <button class="recipe-cook" data-idx="${i}" ${ok ? '' : 'disabled'}>${ok ? '🍳 烹饪' : '材料不足'}</button>
        </div>
      `;
    }).join('');
    content.innerHTML = `
      <div class="cabin-cooking">
        <h3>🍳 灶台</h3>
        <p class="muted">用蘑菇做菜，回复体力；做好了还能卖钱。</p>
        <div class="recipe-grid">${cards}</div>
      </div>
    `;
    content.querySelectorAll('.recipe-cook').forEach(b => {
      b.addEventListener('click', () => {
        const idx = parseInt(b.dataset.idx, 10);
        callbacks.onCook && callbacks.onCook(idx);
      });
    });
  }

  // 炼金：用毒蘑菇或收藏品 → 做成防护/攻击道具（先做基础架子）
  _renderAlchemy(content, ctx, callbacks) {
    content.innerHTML = `
      <div class="cabin-alchemy">
        <h3>🧪 炼金台</h3>
        <p class="muted">用蘑菇和材料炼出防护道具（蘑菇伞）、烟雾弹等。</p>
        <div class="recipe-grid">
          <div class="recipe-card disabled">
            <div class="recipe-icon">☂️</div>
            <div class="recipe-name">蘑菇伞</div>
            <div class="recipe-need">2×奶浆菌 + 1×牛肝菌</div>
            <div class="recipe-hp">躲雷 / 落石</div>
            <button disabled>第 2 关解锁</button>
          </div>
          <div class="recipe-card disabled">
            <div class="recipe-icon">💨</div>
            <div class="recipe-name">烟雾弹</div>
            <div class="recipe-need">3×青头菌 + 1×鸡油菌</div>
            <div class="recipe-hp">让怪物迷路</div>
            <button disabled>第 2 关解锁</button>
          </div>
          <div class="recipe-card disabled">
            <div class="recipe-icon">🌶️</div>
            <div class="recipe-name">辣椒喷雾</div>
            <div class="recipe-need">2×见手青 + 1×奶浆菌</div>
            <div class="recipe-hp">赶走野猪</div>
            <button disabled>第 2 关解锁</button>
          </div>
        </div>
        <p class="muted" style="margin-top:14px">这些配方稍后开放，先把卷轴和材料收集好 ✨</p>
      </div>
    `;
  }

  // 图鉴：一本书
  _renderBestiary(content, ctx, callbacks) {
    const types = ctx.allMushroomTypes;
    const cards = types.map((t, i) => {
      const found = ctx.discovered.includes(t.id);
      return `
        <div class="bestiary-card ${found ? 'found' : 'unknown'}" data-idx="${i}">
          <div class="bestiary-icon" style="background:${found ? '#' + t.color.toString(16).padStart(6, '0') : '#999'}">
            ${found ? '🍄' : '?'}
          </div>
          <div class="bestiary-name">${found ? t.name : '???'}</div>
          ${found ? `<div class="bestiary-rarity">${t.rarity === 'N' ? '普通' : t.rarity === 'R' ? '上品' : t.rarity}</div>` : `<div class="bestiary-rarity muted">未发现</div>`}
        </div>
      `;
    }).join('');
    content.innerHTML = `
      <div class="cabin-bestiary">
        <h3>📖 蘑菇图鉴</h3>
        <p class="muted">点击任意蘑菇查看真实科普说明。</p>
        <div class="bestiary-grid">${cards}</div>
        <div class="bestiary-detail" id="bestiary-detail">
          <div class="muted">← 点一本查看详情</div>
        </div>
      </div>
    `;
    content.querySelectorAll('.bestiary-card').forEach(c => {
      c.addEventListener('click', () => {
        const idx = parseInt(c.dataset.idx, 10);
        const t = types[idx];
        const detail = document.getElementById('bestiary-detail');
        if (ctx.discovered.includes(t.id)) {
          detail.innerHTML = `
            <h4>${t.name} <span class="muted">· ${t.nickname || ''}</span></h4>
            <div class="bd-row"><b>学名：</b>${t.scientificName}</div>
            <div class="bd-row"><b>生长地：</b>${t.habitat}</div>
            <div class="bd-row"><b>食用：</b>${t.edibility}</div>
            <div class="bd-row"><b>小知识：</b>${t.fact}</div>
          `;
        } else {
          detail.innerHTML = `
            <h4>???</h4>
            <div class="muted">这种蘑菇你还没见过。去山里找到它，自动收录进图鉴。</div>
          `;
        }
        content.querySelectorAll('.bestiary-card').forEach(x => x.classList.toggle('selected', x === c));
      });
    });
  }
}

// ====== 开始界面 ======
// 三板块：开始游戏 / 读取存档 / 设置（存档和设置先占位"暂未开放"）
export class StartScreen {
  constructor() {
    this.el = document.getElementById('start-screen');
    this._listeners = {};
    this.el.querySelectorAll('[data-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('disabled')) return;
        const cb = this._listeners[btn.dataset.action];
        if (cb) cb();
      });
    });
  }
  show(callbacks = {}) {
    // 支持 {onStart, onLoad, onSettings}——去掉 on 前缀转小写，匹配按钮 data-action
    for (const [k, v] of Object.entries(callbacks)) {
      const action = k.replace(/^on/, '').toLowerCase();
      this._listeners[action] = v;
    }
    this.el.style.display = 'flex';
  }
  hide() { this.el.style.display = 'none'; }
}

// ====== 叙述画面 ======
// 7 幕 3D 低多边形故事，玩家点"下一幕"前进或"跳过"直接进游戏；最后一幕"下一幕"变成"开始探险"
export class StoryScreen {
  constructor() {
    this.el = document.getElementById('story-screen');
    this.imgEl = document.getElementById('story-img');
    this.textEl = document.getElementById('story-text');
    this.nextBtn = document.getElementById('story-next');
    this.skipBtn = document.getElementById('story-skip');
    this.progressEl = document.getElementById('story-progress');
    this._idx = 0;
    this._onFinish = null;

    this.nextBtn.addEventListener('click', () => this._next());
    this.skipBtn.addEventListener('click', () => this._finish());
  }

  // 7 幕文案（用户口述整理，补了"进山/教认蘑菇/采蘑菇"三个中间场景）
  static SCENES = [
    { img: 'assets/textures/story/scene-1.png',
      text: '在云北平原的深处，有一个被群山环绕的小山谷。小姑娘从小就跟着奶奶住在这里，听着山风与鸟鸣长大。' },
    { img: 'assets/textures/story/scene-2.png',
      text: '奶奶总是牵着她的小手走进山林。山路上的每一棵树、每一朵花，奶奶都认得。' },
    { img: 'assets/textures/story/scene-3.png',
      text: '奶奶蹲在大树边，指着树根旁的小蘑菇，教小姑娘辨认哪些能吃、哪些要小心。' },
    { img: 'assets/textures/story/scene-4.png',
      text: '小姑娘最喜欢的事，就是背上小竹篓，跟着奶奶采遍山里各种各样的蘑菇。' },
    { img: 'assets/textures/story/scene-5.png',
      text: '如今小姑娘已经十岁了。奶奶的年纪越来越大，身体也大不如前。' },
    { img: 'assets/textures/story/scene-6.png',
      text: '听村里的老人说，山顶的七彩蘑菇能治好奶奶的病。小姑娘鼓起勇气，背起小竹篓，第一次独自走进了神秘的山林。' },
    { img: 'assets/textures/story/scene-7.png',
      text: '为了实现奶奶采遍山里所有蘑菇的心愿，也为了找回那朵七彩蘑菇，小姑娘背起竹篓，踏上了旅程。' },
  ];

  show({ onFinish }) {
    this._onFinish = onFinish;
    this._idx = 0;
    this._render();
    this.el.style.display = 'flex';
  }
  hide() { this.el.style.display = 'none'; }

  _render() {
    const s = StoryScreen.SCENES[this._idx];
    // 图片：有素材就显示，没素材（占位阶段）保持文字提示
    if (s.img) {
      this.imgEl.innerHTML = `<img src="${s.img}" alt="scene ${this._idx + 1}" onerror="this.style.display='none'; this.parentNode.textContent='🖼️ 场景图加载中…'">`;
    }
    this.textEl.textContent = s.text;
    this.progressEl.textContent = `第 ${this._idx + 1} / ${StoryScreen.SCENES.length} 幕`;
    const isLast = this._idx === StoryScreen.SCENES.length - 1;
    this.nextBtn.textContent = isLast ? '🚀 开始探险' : '下一幕 →';
  }

  _next() {
    if (this._idx < StoryScreen.SCENES.length - 1) {
      this._idx++;
      this._render();
    } else {
      this._finish();
    }
  }
  _finish() {
    this.hide();
    if (this._onFinish) this._onFinish();
  }
}