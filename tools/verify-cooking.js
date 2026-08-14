// verify-cooking.js —— V2 运行验证：烹饪系统全流程点击测试
// 覆盖：菜单解锁列表 → 点菜谱进选食材 → 点食材进石锅 → 匹配后点烹饪 → 回血/金币/扣食材 → 卷轴解锁 + 去重
const { chromium } = require('/Users/eve/.workbuddy/binaries/node/workspace/node_modules/playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });

  await page.goto('http://127.0.0.1:8017/index.html', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.click('button[data-action="start"]').catch(() => {});
  await page.waitForTimeout(300);
  await page.click('#story-skip').catch(() => {});
  await page.waitForTimeout(5500);

  // 塞食材：奶浆菌×3、见手青×2 在背篓；鸡油菌×2、青头菌×1 在仓库
  await page.evaluate(() => {
    const g = window.__game;
    g.inv.backpack.length = 0;
    g.inv.storage.length = 0;
    g.inv.backpack.push({ id: 'naijiangjun', name: '奶浆菌', color: 0xecf0f1, count: 3 });
    g.inv.backpack.push({ id: 'jianshouqing', name: '见手青', color: 0xc0392b, count: 2 });
    g.inv.storage.push({ id: 'jiyoujun', name: '鸡油菌', color: 0xf39c12, count: 2 });
    g.inv.storage.push({ id: 'qingtoujun', name: '青头菌', color: 0x27ae60, count: 1 });
    g.game.hp = 2;
    g.inv.gold = 0;
    g.inv.scrolls.length = 0;
  });

  // 打开烹饪面板
  await page.evaluate(() => window.__game.openCabinHub());
  await page.waitForTimeout(500);
  await page.click('#cabin-hotspot-cooking');
  await page.waitForTimeout(500);

  // 阶段 A：菜单列表
  const menu = await page.evaluate(() => ({
    enterCount: document.querySelectorAll('.recipe-enter').length,
    lockedCount: document.querySelectorAll('.recipe-card.locked').length,
    hasQingzhu: !!document.querySelector('.recipe-enter[data-id="qingzhu-tang"]'),
    hasEggRecipeUnlocked: !!document.querySelector('.recipe-enter[data-id="jianshouqing-chaodan"]'),
  }));
  console.log('[A 菜单] 可做菜谱=', menu.enterCount, '锁定菜谱=', menu.lockedCount,
    '清煮蘑菇汤(默认解锁)=', menu.hasQingzhu, '见手青炒蛋(卷轴)=', menu.hasEggRecipeUnlocked);
  await page.screenshot({ path: '/tmp/cooking-menu.png' });

  // 阶段 B：点清煮蘑菇汤 → 详情 → 放 2 份奶浆菌进锅 → 烹饪
  await page.click('.recipe-enter[data-id="qingzhu-tang"]');
  await page.waitForTimeout(400);
  const detail = await page.evaluate(() => ({
    stonePot: !!document.getElementById('stone-pot'),
    potEmpty: !!document.querySelector('.pot-empty'),
    chip: !!document.querySelector('.ingredient-chip[data-id="naijiangjun"]'),
    cookDisabled: document.querySelector('.pot-cook')?.disabled,
  }));
  console.log('[B 详情] 石锅=', detail.stonePot, '锅空=', detail.potEmpty,
    '奶浆菌食材在=', detail.chip, '烹饪初始禁用=', detail.cookDisabled);
  await page.screenshot({ path: '/tmp/cooking-detail.png' });

  await page.click('.ingredient-chip[data-id="naijiangjun"]');
  await page.click('.ingredient-chip[data-id="naijiangjun"]');
  await page.waitForTimeout(300);
  const pot = await page.evaluate(() => ({
    ids: JSON.stringify([...document.querySelectorAll('.pot-item')].map(b => b.dataset.id)),
    naijiangjunText: document.querySelector('.pot-item[data-id="naijiangjun"]')?.textContent?.trim(),
    cookDisabled: document.querySelector('.pot-cook')?.disabled,
  }));
  console.log('[B 石锅] 食材=', pot.ids, '奶浆菌=', pot.naijiangjunText, '烹饪可用=', !pot.cookDisabled);

  const beforeCook = await page.evaluate(() => ({
    hp: window.__game.game.hp, gold: window.__game.inv.gold,
    bpNaijiangjun: window.__game.inv.backpack.find(s => s.id === 'naijiangjun')?.count,
  }));
  await page.click('.pot-cook');
  await page.waitForTimeout(500);
  const afterCook = await page.evaluate(() => ({
    hp: window.__game.game.hp, gold: window.__game.inv.gold,
    bpNaijiangjun: window.__game.inv.backpack.find(s => s.id === 'naijiangjun')?.count,
    backToMenu: !!document.querySelector('.recipe-enter[data-id="qingzhu-tang"]'),
  }));
  console.log('[B 烹饪后] hp', beforeCook.hp, '→', afterCook.hp,
    '| gold', beforeCook.gold, '→', afterCook.gold,
    '| 背篓奶浆菌', beforeCook.bpNaijiangjun, '→', afterCook.bpNaijiangjun,
    '| 回到菜单=', afterCook.backToMenu);

  // 阶段 C：卷轴解锁 + 去重（走 collectScrolls 真实逻辑）
  await page.evaluate(() => {
    const g = window.__game;
    const s = g.world.scrolls.find(x => x.userData.recipeId === 'niuganjun-menfan');
    if (s) { g.player.group.position.x = s.position.x; g.player.group.position.z = s.position.z; }
  });
  await page.evaluate(() => window.__game.collectScrolls());
  const scroll1 = await page.evaluate(() => ({ len: window.__game.inv.scrolls.length, ids: JSON.stringify(window.__game.inv.scrolls) }));
  // 模拟关卡重开：卷轴重新出现，再捡一次（应去重，不新增）
  await page.evaluate(() => {
    const s = window.__game.world.scrolls.find(x => x.userData.recipeId === 'niuganjun-menfan');
    if (s) { s.userData.collected = false; s.visible = true; }
  });
  await page.evaluate(() => window.__game.collectScrolls());
  const scroll2 = await page.evaluate(() => ({ len: window.__game.inv.scrolls.length, ids: JSON.stringify(window.__game.inv.scrolls) }));
  console.log('[C 卷轴] 第一次=', scroll1.len, scroll1.ids, '| 第二次=', scroll2.len, scroll2.ids,
    scroll2.len === 1 && scroll2.len === scroll1.len ? '✓ 已去重' : '✗ 去重失败');

  // 阶段 D：卷轴解锁的菜谱出现在菜单（重开烹饪面板）
  await page.evaluate(() => window.__game.openCabinHub());
  await page.waitForTimeout(400);
  await page.click('#cabin-hotspot-cooking');
  await page.waitForTimeout(400);
  const unlockMenu = await page.evaluate(() => ({
    hasNiuganjun: !!document.querySelector('.recipe-enter[data-id="niuganjun-menfan"]'),
  }));
  console.log('[D 解锁后菜单] 牛肝菌焖饭(卷轴解锁)出现在菜单=', unlockMenu.hasNiuganjun);

  // 阶段 E：鸡蛋是后面剧情才有的食材 —— 见手青炒蛋里鸡蛋显示"还没获得"，做不了
  await page.evaluate(() => window.__game.inv.scrolls.push('jianshouqing-chaodan'));
  await page.evaluate(() => window.__game.openCabinHub());
  await page.waitForTimeout(400);
  await page.click('#cabin-hotspot-cooking');
  await page.waitForTimeout(400);
  await page.click('.recipe-enter[data-id="jianshouqing-chaodan"]');
  await page.waitForTimeout(400);
  const eggState = await page.evaluate(() => {
    const eggChip = document.querySelector('.ingredient-chip[data-id="egg"]');
    return {
      eggMissing: eggChip?.classList.contains('missing'),
      eggText: eggChip?.textContent?.trim(),
      cookDisabled: document.querySelector('.pot-cook')?.disabled,
    };
  });
  console.log('[E 鸡蛋] 未获得=', eggState.eggMissing, '文案=', eggState.eggText, '烹饪禁用=', eggState.cookDisabled);
  await page.screenshot({ path: '/tmp/cooking-egg-missing.png' });

  console.log('\nJS 错误数 =', errors.length);
  if (errors.length) console.log(errors.join('\n'));
  await browser.close();

  const failed =
    !(menu.hasQingzhu && menu.enterCount >= 3) ||
    !detail.stonePot ||
    pot.cookDisabled === true ||
    !(afterCook.hp > beforeCook.hp) ||
    !afterCook.backToMenu ||
    scroll2.len !== 1 ||
    !unlockMenu.hasNiuganjun ||
    !eggState.eggMissing;
  console.log(failed ? '\n❌ V2 烹饪测试有断言失败' : '\n✅ V2 烹饪测试全流程通过');
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error('SCRIPT ERROR', e); process.exit(1); });
