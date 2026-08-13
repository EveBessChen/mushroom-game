// verify-game.js —— 用 Playwright 打开游戏并截图验证
const { chromium } = require('playwright');
const fs = require('fs');

const OUT = '/tmp/gameshots';
fs.mkdirSync(OUT, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });

  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('[console] ' + m.text()); });
  page.on('pageerror', (e) => errors.push('[pageerror] ' + e.message));
  page.on('requestfailed', (r) => errors.push('[reqfail] ' + r.url() + ' ' + (r.failure() && r.failure().errorText)));

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'load' });

  try {
    await page.waitForFunction(() => {
      const el = document.getElementById('loading');
      return el && el.style.display === 'none';
    }, { timeout: 30000 });
    console.log('READY: loading overlay hidden (model loaded)');
  } catch (e) {
    console.log('WARN: loading overlay never hid. loading text =', await page.textContent('#loading').catch(() => '?'));
  }

  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/1-initial.png' });

  // 往前走 1.5 秒（看背面）
  await page.keyboard.down('w');
  await page.waitForTimeout(1500);
  await page.keyboard.up('w');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/2-moved.png' });

  // 打开总览地图
  await page.keyboard.press('m');
  await page.waitForTimeout(400);
  await page.screenshot({ path: OUT + '/3-overview-map.png' });
  await page.keyboard.press('m');
  await page.waitForTimeout(200);

  // 旋转视角看正面（模拟拖动）
  await page.mouse.move(550, 350);
  await page.mouse.down();
  await page.mouse.move(850, 350, { steps: 20 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/4-rotated.png' });

  console.log('ERRORS:', errors.length ? '\n' + errors.slice(0, 20).join('\n') : 'none');
  await browser.close();
})().catch(e => { console.error('SCRIPT ERROR', e); process.exit(1); });
