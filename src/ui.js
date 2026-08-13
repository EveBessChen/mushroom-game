// ui.js —— 屏幕上的所有 HUD 与弹窗
// 包含：血量/蘑菇/金币、顶部任务条、背包条、销毁确认、小木屋中台（仓库/烹饪/炼金/图鉴）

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

  // ====== 小木屋中台 ======
  showCabinHub(open, ctx, callbacks) {
    const hub = document.getElementById('cabin-hub');
    if (!hub) return;
    if (!open) { hub.style.display = 'none'; return; }
    hub.style.display = 'flex';

    // 渲染当前 tab
    const content = document.getElementById('cabin-content');
    const tabs = hub.querySelectorAll('.cabin-tab[data-tab]');
    let currentTab = 'storage';
    const render = (tabId) => {
      currentTab = tabId;
      tabs.forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
      content.innerHTML = '';
      if (tabId === 'storage') this._renderStorage(content, ctx, callbacks);
      else if (tabId === 'cooking') this._renderCooking(content, ctx, callbacks);
      else if (tabId === 'alchemy') this._renderAlchemy(content, ctx, callbacks);
      else if (tabId === 'bestiary') this._renderBestiary(content, ctx, callbacks);
    };
    tabs.forEach(t => t.addEventListener('click', () => render(t.dataset.tab)));
    hub.querySelector('#cabin-leave').onclick = () => callbacks.onLeave && callbacks.onLeave();
    hub.querySelector('#cabin-depart').onclick = () => callbacks.onDepart && callbacks.onDepart();
    render('storage');
    // 出发按钮状态
    this._updateDepartButton(ctx.missionComplete);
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
    // 列出当前背包里能做的菜
    const bp = ctx.bp;
    const recipes = [
      { name: '见手青煎蛋', need: { jianshouqing: 2 }, hp: 0.5, gold: 15, icon: '🍳' },
      { name: '奶浆菌炖汤', need: { naijiangjun: 2 }, hp: 1, gold: 12, icon: '🍲' },
      { name: '牛肝菌炒肉', need: { niuganjun: 1, jiyoujun: 1 }, hp: 1.5, gold: 25, icon: '🥘' },
      { name: '百菌大补汤', need: { jianshouqing: 1, jiyoujun: 1, niuganjun: 1, qingtoujun: 1, naijiangjun: 1 }, hp: 3, gold: 50, icon: '🍛' },
    ];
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