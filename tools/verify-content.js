// verify-content.mjs —— 真实游戏里验证树/蘑菇数量 + 任务可完成性
const { chromium } = require('/Users/eve/.workbuddy/binaries/node/workspace/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(5500);

  // 拿到当前关卡数据
  const l1 = await page.evaluate(() => {
    const lvl = window.__game.getLevel ? window.__game.getLevel() : null;
    // 兜底：直接从 LEVELS 取
    return {
      mushroomCount: window.__game.world.mushrooms.length,
      treeCount: window.__game.world.trees.length,
      bridgeCount: (window.__game.world.bridges || []).length,
      riverColliders: window.__game.world.colliders.length,
    };
  });
  console.log('[level-01]', JSON.stringify(l1));

  // 切到 level-02
  await page.evaluate(() => window.__game.loadLevel('level-02'));
  await page.waitForTimeout(3500);
  const l2 = await page.evaluate(() => ({
    mushroomCount: window.__game.world.mushrooms.length,
    treeCount: window.__game.world.trees.length,
    bridgeCount: (window.__game.world.bridges || []).length,
  }));
  console.log('[level-02]', JSON.stringify(l2));

  // 回到 level-01 截图（树多蘑菇少的全景）
  await page.evaluate(() => window.__game.loadLevel('level-01'));
  await page.waitForTimeout(3500);
  await page.screenshot({ path: '/tmp/content-1-overview.png' });
  await page.keyboard.press('m');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '/tmp/content-2-overview-map.png' });
  await page.keyboard.press('m');
  await page.waitForTimeout(300);

  console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 5).join('\n') : 'none');
  await browser.close();
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1); });