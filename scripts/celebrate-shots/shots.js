// Screen recording of the lesson-end sequence and screenshots of the winter home, Pixel 7.
// usage: node shots.js seq|home|probe [theme]
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const fs = require('fs');
const OUT = '/workspace/work/barfi-celebrate-shots';
const BASE = 'http://127.0.0.1:4321/';
const mode = process.argv[2] || 'probe', theme = process.argv[3] || 'dark';
const day = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };
function seed(extra = {}) {
  const history = {}; for (let i = 1; i <= 22; i++) history[day(-i)] = 20 + (i % 3) * 10;
  return { state: {
    language: 'fa', course: 'en', completed: ['en-greetings'], xp: 2160, streak: { count: 22, last: day(-1) }, history,
    profile: { name: 'Mina Wali', level: 0, reason: 0, goal: 1 }, sound: false, haptics: false, themeMode: theme, streakShown: '', ...extra,
  }, version: 3 };
}
(async () => {
  const browser = await chromium.launch();
  const dev = process.env.NARROW ? { ...devices['Pixel 7'], viewport: { width: 360, height: 760 }, screen: { width: 360, height: 760 } } : devices['Pixel 7'];
  const sfx = process.env.NARROW ? '-360' : '';
  if (mode === 'seq' || mode === 'probe') {
    const ctx = await browser.newContext({ ...dev, locale: 'fa-AF', recordVideo: mode === 'seq' ? { dir: OUT + '/raw', size: dev.viewport } : undefined });
    const s = seed();
    await ctx.addInitScript((s) => { localStorage.setItem('barfi-progress', JSON.stringify(s)); }, s);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text()); });
    await page.goto(BASE + 'shots-demo.html?theme=' + theme);
    await page.waitForSelector('.cs', { timeout: 60000 });
    const snap = async (n) => { if (mode === 'probe') await page.screenshot({ path: `${OUT}/probe${sfx}-${theme}-${n}.png` }); };
    await page.waitForTimeout(300); await snap('a-enter');
    await page.waitForTimeout(1900); await snap('b-results');
    await page.waitForTimeout(900);
    await page.click('.cs-cta');
    await page.waitForTimeout(700); await snap('c-fly');
    await page.waitForTimeout(1200); await snap('d-count');
    await page.waitForTimeout(1600); await snap('e-progress');
    await page.waitForTimeout(800);
    await page.click('.cs-cta');
    await page.waitForTimeout(450); await snap('f-gray');
    await page.waitForTimeout(700); await snap('g-ignite');
    await page.waitForTimeout(700); await snap('h-roll');
    await page.waitForTimeout(1700); await snap('i-streak');
    await page.waitForTimeout(1200);
    await page.click('.cs-cta');
    await page.waitForTimeout(800);
    const v = page.video();
    await ctx.close();
    if (v) { const p = await v.path(); fs.renameSync(p, `${OUT}/lesson-end-sequence-${theme}.webm`); console.log('video', `${OUT}/lesson-end-sequence-${theme}.webm`); }
  }
  if (mode === 'home') {
    for (const th of ['light', 'dark']) {
      const ctx = await browser.newContext({ ...dev, locale: 'fa-AF', colorScheme: th });
      await ctx.addInitScript((s) => { localStorage.setItem('barfi-progress', JSON.stringify(s)); }, seed({ themeMode: th, streak: { count: 22, last: day(0) } }));
      const page = await ctx.newPage();
      page.on('pageerror', (e) => console.log('pageerror', e.message));
      await page.goto(BASE);
      await page.waitForSelector('.unit-banner', { timeout: 60000 });
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${OUT}/winter-home-${th}${sfx}.png` });
      console.log('shot', th);
      await ctx.close();
    }
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
