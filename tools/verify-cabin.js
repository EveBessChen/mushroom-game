// verify-cabin.js —— 验证小木屋中台加载了新的 cabin-interior.png 背景
const { chromium } = require('/Users/eve/.workbuddy/binaries/node/workspace/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const failed = [];
  page.on('requestfailed', (r) => failed.push(r.url() + ' -> ' + (r.failure() && r.failure().errorText)));

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(5500);

  // 直接通过调试接口打开小木屋中台
  await page.evaluate(() => window.__game.openCabinHub());
  await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/cabin-hub.png' });

  // 验证 .cabin-bg-actual 类已添加
  const cls = await page.evaluate(() => document.getElementById('cabin-hub-box')?.className || '');
  console.log('cabin-hub-box class:', JSON.stringify(cls));

  console.log('requestfailed:', failed.length ? failed.join('\n') : 'none');
  await browser.close();
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1); });