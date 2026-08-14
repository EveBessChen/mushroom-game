// quick-check.js —— 检查第一关每个蘑菇是否被 3D 模型替换(GLB 加载成功)
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

  const consoleErrors = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => consoleErrors.push('PAGE: ' + e.message));

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded', timeout: 15000 });
  await page.waitForTimeout(1500);
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(7000); // 等 GLB 加载

  // 1. 检查蘑菇状态
  const info = await page.evaluate(() => {
    const g = window.__game;
    return g.world.mushrooms.map((m, i) => {
      // 占位体 = children[0] 是 placeholder Group(里面有 stem/cap/dots)
      // GLB 模型 = children[0] 是 GLTF 场景(可能 Group 包裹 Mesh)
      const first = m.children[0];
      const isPlaceholder = first && first.type === 'Group' && first.children.length === 3 &&
        first.children.some(c => c.geometry?.type === 'CylinderGeometry') &&
        first.children.some(c => c.geometry?.type === 'SphereGeometry');
      const hasGLB = first && !isPlaceholder;
      // 统计 GLB 模型里的 Mesh 数
      let meshCount = 0;
      if (hasGLB && first) {
        first.traverse(o => { if (o.isMesh) meshCount++; });
      }
      return {
        idx: i,
        type: m.userData.type,
        pos: `${m.position.x.toFixed(1)},${m.position.z.toFixed(1)}`,
        state: isPlaceholder ? '占位' : (hasGLB ? 'GLB' : '?'),
        meshes: meshCount,
      };
    });
  });
  console.log('=== 蘑菇状态 ===');
  info.forEach(m => console.log(`  [${m.idx}] ${m.type} @(${m.pos}) → ${m.state} (${m.meshes} meshes)`));
  const glbCount = info.filter(m => m.state === 'GLB').length;
  const placeholderCount = info.filter(m => m.state === '占位').length;
  console.log(`\n汇总: GLB=${glbCount}, 占位=${placeholderCount}, 总=${info.length}`);

  // 2. 走到最近的一个见手青蘑菇旁边,截图看效果
  // 玩家初始 (-28, 26), 见手青蘑菇在 (-22, 14)
  await page.evaluate(() => {
    const g = window.__game;
    g.player.group.position.set(-22, 0, 14);
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/mushroom-jianshouqing-closeup.png' });
  console.log('截图1: 见手青特写 → /tmp/mushroom-jianshouqing-closeup.png');

  // 3. 走到最近的鸡油菌蘑菇 (-18, 6)
  await page.evaluate(() => {
    const g = window.__game;
    g.player.group.position.set(-18, 0, 6);
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/mushroom-jiyoujun-closeup.png' });
  console.log('截图2: 鸡油菌特写 → /tmp/mushroom-jiyoujun-closeup.png');

  // 4. 走到最近的牛肝菌蘑菇 (-26, -16) (目前还是占位)
  await page.evaluate(() => {
    const g = window.__game;
    g.player.group.position.set(-26, 0, -16);
  });
  await page.waitForTimeout(1000);
  await page.screenshot({ path: '/tmp/mushroom-niuganjun-placeholder.png' });
  console.log('截图3: 牛肝菌(占位状态)→ /tmp/mushroom-niuganjun-placeholder.png');

  console.log(`\nConsole errors: ${consoleErrors.length}`);
  if (consoleErrors.length) console.log(consoleErrors.slice(0, 3));

  await browser.close();
})();