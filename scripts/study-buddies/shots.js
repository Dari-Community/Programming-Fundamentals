// Screenshots of study buddies from the real built app (dist), with the Supabase answers stubbed in the browser.
const { chromium, devices } = require('/tmp/pw/node_modules/playwright');
const fs = require('fs');
const OUT = '/workspace/work/barfi-social-shots';
const APP = 'http://127.0.0.1:4320/';
const SB = 'https://nrtferunhimpklnshqtk.supabase.co';
const ME = '11111111-1111-4111-8111-111111111111';
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 86400 * 30;
const JWT = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: ME, role: 'authenticated', exp, aud: 'authenticated', email: 'mina@example.com' })}.sig`;
const USER = { id: ME, aud: 'authenticated', role: 'authenticated', email: 'mina@example.com', app_metadata: { provider: 'email' }, user_metadata: {}, created_at: '2026-11-01T00:00:00Z' };
const SESSION = { access_token: JWT, refresh_token: 'r', token_type: 'bearer', expires_in: 86400 * 30, expires_at: exp, user: USER };
const av = (skin, hair) => ({ skin, hair });
const BUDDIES = [
  { id: 'b1', display_name: 'آریان', username: 'aryan', avatar: null, level: 4, streak: 12, practiced_today: true, nudged_today: false },
  { id: 'b2', display_name: 'گلناز', username: 'gulnaz', avatar: null, level: 3, streak: 5, practiced_today: false, nudged_today: false },
  { id: 'b3', display_name: 'علی', username: 'ali', avatar: null, level: 2, streak: 0, practiced_today: false, nudged_today: true },
];
const names = ['آریان', 'گلناز', 'علی', 'آیدا', 'مینا', 'فرید', 'سارا', 'احمد', 'زهره', 'نوید', 'پروین', 'شکیب'];
const COHORT = names.map((n, i) => ({ cohort_id: 'c1', user_id: i === 4 ? ME : `u${i}`, xp: [420, 385, 340, 300, 275, 230, 190, 160, 120, 80, 45, 10][i], display_name: n, avatar: null, level: 2 + (i % 4) }));

async function ctxFor(browser, { lang = 'fa', xp = 400, invite = null, seenPopup = true, inbox = [] }) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], locale: 'fa-AF', serviceWorkers: 'block' });
  await ctx.addInitScript(([lang, xp, session, invite, seen, me]) => {
    if (sessionStorage.getItem('init')) return; sessionStorage.setItem('init', '1');
    localStorage.setItem('barfi-auth', JSON.stringify(session));
    localStorage.setItem('barfi-onboarded', '1');
    localStorage.setItem('barfi-progress', JSON.stringify({ state: { language: lang, course: 'code', completed: [], xp,
      profile: { name: 'مینا', level: 0, reason: 0, goal: 1 }, sound: false, haptics: false, reminders: false, remindAsked: true }, version: 3 }));
    if (invite) localStorage.setItem('barfi-invite-pending', invite);
    if (seen) localStorage.setItem(`barfi-invite-popup:${me}`, '1');
    localStorage.setItem('barfi-referral-done', me);
  }, [lang, xp, SESSION, invite, seenPopup, ME]);
  await ctx.route(`${SB}/**`, async (route) => {
    const req = route.request(), u = new URL(req.url()), p = u.pathname;
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(body) });
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    if (p.startsWith('/auth/v1/user')) return json(USER);
    if (p.startsWith('/auth/v1/token')) return json(SESSION);
    if (p.startsWith('/auth/v1/')) return json({});
    const rpc = p.match(/\/rest\/v1\/rpc\/(\w+)/)?.[1];
    if (rpc === 'buddy_my_code') return json('K7M2QX');
    if (rpc === 'buddy_preview') return json([{ id: 'b1', display_name: 'آریان', username: 'aryan', avatar: null, level: 4, is_me: false, already_friends: false }]);
    if (rpc === 'buddy_list') return json(BUDDIES);
    if (rpc === 'buddy_inbox') return json(inbox);
    if (rpc === 'referral_claim') return json('none');
    if (rpc === 'league_my_cohort') return json(COHORT);
    if (rpc) return json([]);
    const one = (req.headers()['accept'] || '').includes('vnd.pgrst.object');
    if (p.endsWith('/weekly_xp') && req.method() === 'GET') return one ? json({ league: 'silver', xp: 275 }) : json([{ league: 'silver', xp: 275 }]);
    if (req.method() === 'GET') return one ? json(null, 406) : json([]);
    return route.fulfill({ status: 201, headers: { 'access-control-allow-origin': '*' }, body: '' });
  });
  await ctx.route('http://127.0.0.1:4320/i/K7M2QX*', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync('/workspace/work/barfi-social/dist/i/index.html') }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  return { ctx, page };
}

(async () => {
  const browser = await chromium.launch();
  const which = process.argv[2] || 'all';
  const want = (k) => which === 'all' || which === k;
  try {
    if (want('popup')) {
      const { ctx, page } = await ctxFor(browser, { seenPopup: false });
      await page.goto(APP); await page.waitForSelector('.invite-popup', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/1-invite-popup-level2.png` }); await ctx.close();
    }
    if (want('accept')) {
      const { ctx, page } = await ctxFor(browser, { invite: 'K7M2QX' });
      await page.goto(APP); await page.waitForSelector('.buddy-sheet', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(1200); await page.screenshot({ path: `${OUT}/2-accept-invite.png` }); await ctx.close();
    }
    if (want('list')) {
      const { ctx, page } = await ctxFor(browser, {});
      await page.goto(`${APP}?view=feed`); await page.waitForTimeout(3500);
      await page.locator('.find-link').first().click({ timeout: 10000 }).catch((e) => console.log('nofind', e.message));
      await page.waitForSelector('.invite-card', { timeout: 15000 }).catch(() => console.log('no invite card'));
      await page.waitForTimeout(1500);
      const scrollTo = () => page.evaluate(() => { const el = document.querySelector('.buddy-code-form'); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 260); });
      await scrollTo(); await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/3-buddies-list-nudge.png` });
      const nudge = page.locator('button', { hasText: 'تشویق 👋' }).first();
      if (await nudge.count()) { await nudge.click(); await page.waitForTimeout(800); await scrollTo(); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/3b-buddies-after-nudge.png` }); } else console.log('no nudge button');
      await ctx.close();
    }
    if (want('league')) {
      const { ctx, page } = await ctxFor(browser, {});
      await page.goto(`${APP}?view=league`); await page.waitForTimeout(6000);
      await page.screenshot({ path: `${OUT}/4-league-group.png` }); await ctx.close();
    }
    if (want('inbox')) {
      const { ctx, page } = await ctxFor(browser, { inbox: [{ id: 1, from_id: 'b2', display_name: 'گلناز', avatar: null, created_at: new Date().toISOString() }] });
      await page.goto(APP); await page.waitForSelector('.nudge-inbox', { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(800); await page.screenshot({ path: `${OUT}/5-nudge-received.png` }); await ctx.close();
    }
    if (want('web')) {
      for (const [name, dev] of [['6-web-invite-android', devices['Pixel 7']], ['7-web-invite-iphone', devices['iPhone 13']]]) {
        const ctx = await browser.newContext({ ...dev, serviceWorkers: 'block' });
        await ctx.route('http://127.0.0.1:4320/i/K7M2QX*', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync('/workspace/work/barfi-social/dist/i/index.html') }));
        const page = await ctx.newPage(); await page.goto(`${APP}i/K7M2QX`); await page.waitForTimeout(1200);
        await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); await ctx.close();
      }
    }
  } finally { await browser.close(); }
})();
