// 调试脚本：加载游戏页面，抓取控制台错误/网络失败，并截图
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error' || msg.type() === 'warning') {
      consoleErrors.push(`[${msg.type()}] ${msg.text()}`);
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(`PAGEERROR: ${err.message}\n  at ${err.stack ? err.stack.split('\n').slice(0, 4).join('\n  ') : ''}`);
  });
  page.on('requestfailed', (req) => {
    failedRequests.push(`REQFAIL: ${req.url()} -> ${req.failure() ? req.failure().errorText : 'unknown'}`);
  });

  try {
    await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  } catch (e) {
    pageErrors.push(`GOTO FAILED: ${e.message}`);
  }

  // 等 6 秒，让模型加载和初始化跑完
  await page.waitForTimeout(6000);

  const loadingVisible = await page.evaluate(() => {
    const el = document.getElementById('loading');
    return el ? getComputedStyle(el).display : 'unknown';
  });

  console.log('=== loading overlay display:', loadingVisible, '===');
  console.log('=== CONSOLE ERRORS (' + consoleErrors.length + ') ===');
  consoleErrors.forEach((e) => console.log(e));
  console.log('=== PAGE ERRORS (' + pageErrors.length + ') ===');
  pageErrors.forEach((e) => console.log(e));
  console.log('=== FAILED REQUESTS (' + failedRequests.length + ') ===');
  failedRequests.forEach((e) => console.log(e));

  await page.screenshot({ path: '/tmp/debug-shot.png' });
  console.log('=== screenshot saved: /tmp/debug-shot.png ===');

  // 检查游戏是否真的在跑（canvas 是否有内容、状态值）
  const state = await page.evaluate(() => {
    const canvas = document.getElementById('game');
    const hearts = document.getElementById('hearts') ? document.getElementById('hearts').textContent : 'n/a';
    const count = document.getElementById('mushroom-count') ? document.getElementById('mushroom-count').textContent : 'n/a';
    return {
      hasCanvas: !!canvas,
      canvasSize: canvas ? canvas.width + 'x' + canvas.height : 'none',
      hearts,
      count,
    };
  });
  console.log('=== GAME STATE ===');
  console.log(JSON.stringify(state, null, 2));

  await browser.close();
})();
