// 全面验证游戏：截图初始、采蘑菇、背包、小木屋中台、图鉴、第2关
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(e.message));
  page.on('requestfailed', (r) => failedRequests.push(r.url() + ' -> ' + r.failure().errorText));

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(1500);
  // 跳过开始界面（点"开始游戏"）+ 跳过叙述画面（点"跳过"），直接进游戏
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(5500); // 等模型加载

  // 1. 初始画面
  await page.screenshot({ path: '/tmp/v2-1-initial.png' });
  const ui0 = await page.evaluate(() => ({
    missionText: document.getElementById('mission-text')?.textContent,
    missionProgress: document.getElementById('mission-progress')?.textContent,
    backpackSlots: document.querySelectorAll('#backpack-bar .bp-slot').length,
  }));
  console.log('[1] initial:', JSON.stringify(ui0));

  // 2. 通过调试接口直接给背篓塞一些蘑菇 + 触发中台
  await page.evaluate(() => {
    const g = window.__game;
    // 给背篓填几种蘑菇
    g.inv.backpack[0] = { id: 'jianshouqing', name: '见手青', color: 0xc0392b, count: 3 };
    g.inv.backpack[1] = { id: 'jiyoujun', name: '鸡油菌', color: 0xf39c12, count: 2 };
    g.inv.backpack[2] = { id: 'naijiangjun', name: '奶浆菌', color: 0xecf0f1, count: 4 };
    g.inv.gold = 188;
    g.inv.discovered = ['jianshouqing', 'jiyoujun', 'naijiangjun'];
    // 触发背包渲染
    document.querySelectorAll('#backpack-bar .bp-slot').length; // force query
  });
  // 触发 UI 重渲染（通过模拟点击背篓区域使其重新渲染——用 setHearts 之类的）
  await page.evaluate(() => {
    // 重新调用 renderBackpack：直接通过 ui 模块触发不可行，模拟方式：手动更新 DOM
    // 但 main.js 没暴露 renderBackpack。我们改用：手动刷新整张图
    // 简化：直接修改 visible state 通过 dispatch event
  });
  // 简化方式：模拟玩家走到蘑菇旁采蘑菇
  // 通过 keyboard.press 多次空格键（玩家位置在蘑菇附近时会采到）
  await page.keyboard.press('KeyW');
  await page.waitForTimeout(1500);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(200);
  }
  await page.screenshot({ path: '/tmp/v2-2-collect.png' });
  const ui2 = await page.evaluate(() => ({
    missionProgress: document.getElementById('mission-progress')?.textContent,
    backpackFilled: document.querySelectorAll('#backpack-bar .bp-slot.filled').length,
    gold: document.getElementById('gold-count')?.textContent,
  }));
  console.log('[2] after collect:', JSON.stringify(ui2));

  // 3. 打开中台（通过调试接口）→ 现在是 4 个 hotspot，点击仓库 hotspot 看仓库
  await page.evaluate(() => window.__game.openCabinHub());
  await page.waitForTimeout(500);
  await page.click('#cabin-hotspot-storage');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/v2-3-storage.png' });
  console.log('[3] storage hotspot saved');

  // 4. 返回木屋场景，点图鉴 hotspot → 看图鉴
  await page.click('#cabin-back');
  await page.waitForTimeout(300);
  await page.click('#cabin-hotspot-bestiary');
  await page.waitForTimeout(400);
  // 点第一张蘑菇卡片
  await page.evaluate(() => {
    const cards = document.querySelectorAll('.bestiary-card');
    if (cards[0]) cards[0].click();
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: '/tmp/v2-4-bestiary.png' });
  console.log('[4] bestiary hotspot saved');

  // 5. 返回，点烹饪 hotspot → 看烹饪
  await page.click('#cabin-back');
  await page.waitForTimeout(300);
  await page.click('#cabin-hotspot-cooking');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/v2-5-cooking.png' });
  console.log('[5] cooking hotspot saved');

  // 6. 返回，点炼金 hotspot → 看炼金
  await page.click('#cabin-back');
  await page.waitForTimeout(300);
  await page.click('#cabin-hotspot-alchemy');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/v2-6-alchemy.png' });
  console.log('[6] alchemy hotspot saved');

  // 7. 关闭中台 + 触发第 2 关
  await page.evaluate(() => {
    document.getElementById('cabin-hub').style.display = 'none';
    window.__game.game.cabinOpen = false;
    window.__game.loadLevel('level-02');
  });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: '/tmp/v2-7-level2.png' });
  const ui7 = await page.evaluate(() => ({
    level: document.getElementById('level-name')?.textContent,
    missionText: document.getElementById('mission-text')?.textContent,
    backpackFilled: document.querySelectorAll('#backpack-bar .bp-slot.filled').length,
  }));
  console.log('[7] level 2:', JSON.stringify(ui7));

  console.log('=== ERRORS ===');
  console.log('Console errors:', consoleErrors.length, consoleErrors);
  console.log('Page errors:', pageErrors.length, pageErrors);
  console.log('Failed requests:', failedRequests.length, failedRequests);

  await browser.close();
})();