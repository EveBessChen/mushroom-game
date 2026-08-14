// verify-assets.js —— 精确列出游戏中所有加载失败的资源（404 等）
const { chromium } = require('/Users/eve/.workbuddy/binaries/node/workspace/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const failed = [];   // 请求失败（404 等）
  const warns = [];    // console.warn
  const errs = [];     // console.error / pageerror
  page.on('requestfailed', (r) => failed.push(r.url() + ' -> ' + (r.failure() ? r.failure().errorText : '?')));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push(m.text());
    if (m.type() === 'warning') warns.push(m.text());
  });
  page.on('pageerror', (e) => errs.push('[pageerror] ' + e.message));

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(6000); // 等模型加载

  console.log('===== 请求失败（404 等）=====');
  const missing = failed.filter(u => u.includes('404'));
  for (const u of missing) console.log('  ✗ ' + u);
  console.log(`  共 ${missing.length} 个缺失资源`);

  console.log('===== console.warn（蘑菇模型兜底提示等）=====');
  for (const w of warns) console.log('  ⚠ ' + w.slice(0, 120));
  console.log(`  共 ${warns.length} 个 warning`);

  console.log('===== console.error / pageerror =====');
  for (const e of errs) console.log('  ✗ ' + e.slice(0, 120));
  console.log(`  共 ${errs.length} 个 error`);

  await browser.close();
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1); });