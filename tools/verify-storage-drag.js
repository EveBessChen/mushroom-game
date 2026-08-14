// verify-storage-drag.js —— 验证仓库连续多次拖拽不退出（Issue: 拖一个就退回小屋）
const { chromium } = require('/Users/eve/.workbuddy/binaries/node/workspace/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(5500);

  // 给背包塞 3 种蘑菇（模拟已采集）
  await page.evaluate(() => {
    const g = window.__game;
    g.inv.backpack.length = 0;
    g.inv.backpack.push({ id: 'jianshouqing', name: '见手青', color: 0xc0392b, count: 3 });
    g.inv.backpack.push({ id: 'jiyoujun', name: '鸡油菌', color: 0xf39c12, count: 2 });
    g.inv.backpack.push({ id: 'niuganjun', name: '牛肝菌', color: 0x8e5b3a, count: 4 });
  });

  // 打开小木屋中台，点进仓库
  await page.evaluate(() => window.__game.openCabinHub());
  await page.waitForTimeout(500);
  const hs = await page.evaluate(() => {
    const el = document.querySelector('#cabin-hotspot-storage');
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(hs.x, hs.y);
  await page.waitForTimeout(500);

  // 辅助函数：模拟一次从背包格子拖到仓库
  async function dragOne() {
    return page.evaluate(() => {
      const slot = document.querySelector('.bp-grid[data-zone="bp"] .bp-slot.filled');
      const target = document.querySelector('.bp-grid[data-zone="storage"]');
      if (!slot || !target) return { ok: false, reason: 'no slot/target' };
      const idx = slot.dataset.idx;
      const zone = slot.dataset.zone;
      const dt = new DataTransfer();
      slot.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
      target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
      return { ok: true, from: `${zone}:${idx}` };
    });
  }

  // 连续拖拽 3 次，每次检查是否仍停留在仓库面板
  for (let i = 0; i < 3; i++) {
    const before = await page.evaluate(() => ({
      bp: window.__game.inv.backpack.length,
      st: window.__game.inv.storage.length,
      panelVisible: document.getElementById('cabin-panel').style.display !== 'none',
      sceneVisible: document.getElementById('cabin-scene').style.display !== 'none',
    }));
    const drag = await dragOne();
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => ({
      bp: window.__game.inv.backpack.length,
      st: window.__game.inv.storage.length,
      panelVisible: document.getElementById('cabin-panel').style.display !== 'none',
      sceneVisible: document.getElementById('cabin-scene').style.display !== 'none',
    }));
    console.log(`[拖拽 ${i + 1}]`, JSON.stringify(drag),
      `→ 背包 ${before.bp}→${after.bp}, 仓库 ${before.st}→${after.st}`,
      `| 面板显示=${after.panelVisible}, 场景显示=${after.sceneVisible}`,
      after.panelVisible && !after.sceneVisible ? '✓ 仍在仓库' : '✗ 退回小屋了！');
  }

  await page.screenshot({ path: '/tmp/storage-after-3-drags.png' });

  // 点返回，确认回到木屋场景
  await page.click('#cabin-back');
  await page.waitForTimeout(400);
  const backState = await page.evaluate(() => ({
    panelVisible: document.getElementById('cabin-panel').style.display !== 'none',
    sceneVisible: document.getElementById('cabin-scene').style.display !== 'none',
  }));
  console.log('[点返回] 面板显示=', backState.panelVisible, '场景显示=', backState.sceneVisible,
    backState.sceneVisible && !backState.panelVisible ? '✓ 回到小屋' : '✗ 没回小屋');

  await browser.close();
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1); });