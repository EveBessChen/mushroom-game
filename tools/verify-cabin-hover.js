// verify-cabin-hover.js —— 验证去掉静态虚线方框 + hover 时显示轮廓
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

  // 打开小木屋中台
  await page.evaluate(() => window.__game.openCabinHub());
  await page.waitForTimeout(800);

  // 截图 1：默认状态（应该看不到虚线方框）
  await page.screenshot({ path: '/tmp/cabin-1-default.png' });

  // 截图 2：hover WAREHOUSE hotspot（应该显示黄色虚线轮廓 + 半透明背景 + 放大）
  // hotspot 是 28% × 36%，左上角 6% 6%。中心约 (6% + 14%, 6% + 18%) = (20%, 24%)。
  // 1280×800 视口：中心约 (256, 192)。考虑到 hover 整个 28% 范围，(220, 170) 比较稳。
  const box = await page.evaluate(() => {
    const el = document.querySelector('#cabin-hotspot-storage');
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
  });
  console.log('WAREHOUSE hotspot 中心:', JSON.stringify(box));
  await page.mouse.move(box.x, box.y);
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/cabin-2-hover-warehouse.png' });

  // 截图 3：hover COOKING hotspot
  const cookBox = await page.evaluate(() => {
    const el = document.querySelector('#cabin-hotspot-cooking');
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.move(cookBox.x, cookBox.y);
  await page.waitForTimeout(400);
  await page.screenshot({ path: '/tmp/cabin-3-hover-cooking.png' });

  // 验证：点击 WAREHOUSE 进入仓库面板 → 验证拖拽 grid + 返回按钮
  await page.evaluate(() => document.body.click());  // 先移开鼠标
  await page.waitForTimeout(200);
  await page.mouse.click(box.x, box.y);
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/cabin-4-storage-panel.png' });

  // 验证：返回按钮回到木屋场景
  const backVisible = await page.evaluate(() => {
    const btn = document.querySelector('#cabin-back');
    return btn && btn.offsetParent !== null;
  });
  console.log('返回按钮可见:', backVisible);
  await page.click('#cabin-back').catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/cabin-5-back-to-scene.png' });

  await browser.close();
  console.log('✅ 截图保存到 /tmp/cabin-1-default.png ~ /tmp/cabin-5-back-to-scene.png');
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1); });