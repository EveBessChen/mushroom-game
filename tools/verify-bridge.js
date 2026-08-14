// verify-bridge.js —— 真实截图验证 Issue 6 修复
// 1. 启动游戏 → 跳过开始界面 + 故事
// 2. 截：初始画面（确认能看到河 + 桥）
// 3. 截：小地图（确认桥被画出）
// 4. 截：M 总览地图（确认桥被画出 + 图例有 🟫木桥）
// 5. 把玩家瞬移到桥南端，让玩家向北走 5 秒 → 截图确认穿过了河
const { chromium } = require('/Users/eve/.workbuddy/binaries/node/workspace/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('[console] ' + m.text()); });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(5500);

  // 截初始画面
  await page.screenshot({ path: '/tmp/bridge-1-initial.png' });

  // 把玩家瞬移到桥南端（z=5, x=0）—— 朝北走到桥北（z=-15），验证能过河
  await page.evaluate(() => {
    const p = window.__game.player.group.position;
    p.x = 0; p.z = 5;
  });
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/bridge-2-south.png' });

  // 朝北走 6 秒
  await page.keyboard.down('w');
  await page.waitForTimeout(6000);
  await page.keyboard.up('w');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/bridge-3-after-walk.png' });

  // 拿到玩家最新位置
  const after = await page.evaluate(() => {
    const p = window.__game.player.group.position;
    return { x: p.x.toFixed(2), z: p.z.toFixed(2) };
  });
  console.log('[player after walking north for 6s]', JSON.stringify(after));

  // 截小地图
  const miniCanvas = await page.$('#minimap');
  await miniCanvas.screenshot({ path: '/tmp/bridge-4-minimap.png' });

  // 打开总览地图（M 键）并截
  await page.keyboard.press('m');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/bridge-5-overview.png' });
  await page.keyboard.press('m');
  await page.waitForTimeout(300);

  // 关掉浏览器
  console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 20).join('\n') : 'none');
  await browser.close();
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1); });
