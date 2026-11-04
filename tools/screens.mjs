// Screenshots: drives the built app at iPhone 17 Pro size (402 x 815 pt below the
// status bar, 3x) through its main screens, then frames them with tools/screens.py.
// Usage: node tools/screens.mjs   → qa/screens/*.png, media/overview.jpg and media/duo.jpg (the iPhone Duo, closed and open)
// The Work screen is shown with a London salary, 09:30 to 18:30 with an hour at 13:00, at 17:50.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { extname, join } from 'node:path';

const root = new URL('../', import.meta.url).pathname, dist = join(root, 'dist'), out = join(root, 'qa/screens/raw');
rmSync(join(root, 'qa/screens'), { recursive: true, force: true }); // only this run's screens
mkdirSync(out, { recursive: true });
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (q, s) => {
  const p = join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  try { s.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); s.end(await readFile(p)); } catch { s.writeHead(404); s.end(); }
}).listen(0);

// The software GPU renders backdrop blur (the glass layers) the way Safari does; plain headless mode only partly blurs.
const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({
  viewport: { width: 402, height: 815 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block',
  geolocation: { latitude: 51.5072, longitude: -0.1276 }, permissions: ['geolocation'], timezoneId: 'Europe/London', locale: 'en-GB',
});
// The phone's bottom safe area (home indicator), which desktop Chromium reports as 0.
await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
  const st = document.createElement('style');
  st.textContent = ':root{--dock-b:28px!important}.sb{padding-bottom:58px!important}#form-body{padding-bottom:0!important}';
  document.head.append(st);
}));
await ctx.addInitScript(() => localStorage.setItem('sr.work', JSON.stringify({ pay: 3600, per: 'month', cur: 'GBP', start: '09:30', end: '18:30', brk: '13:00', brkMin: 60, days: [1, 2, 3, 4, 5] })));
const page = await ctx.newPage();
await page.clock.setFixedTime(new Date('2026-10-12T16:50:00Z')); // 17:50 in London: golden hour
await page.goto(`http://localhost:${server.address().port}/`);
const shot = (name) => page.screenshot({ path: join(out, name + '.png') });
const scroll = (top, target) => page.evaluate(([top, target]) => (target ? document.querySelector(target) : window).scrollBy({ top, behavior: 'instant' }), [top, target]);
const pause = () => page.waitForTimeout(400);
const top = () => page.evaluate(() => scrollTo(0, 0));

await pause();
await shot('01-phone');
await page.tap('#phones [data-dev="18p"]'); await pause();
await shot('02-home');
await page.tap('[data-special]'); await pause(); await scroll(330); await pause();
await shot('03-mine');
await top(); await page.tap('[data-special]');
await page.tap('.card[data-id="night-street"] .open'); await pause();
await shot('04-recipe');
await scroll(330, '#sheet');
for (const n of [1, 2]) await page.tap(`.check li:nth-child(${n}) input`);
await page.locator('.check .why summary').nth(1).tap();
await pause();
await shot('05-steps');
await page.tap('#sheet [data-close]'); await page.tap('[data-now]'); await page.waitForTimeout(800); await scroll(190); await pause();
await shot('06-now');
await page.tap('#clear'); await top(); await page.tap('.card[data-id="golden-glow"] .open'); await pause();
await page.tap('[data-act="copy"]'); await pause();
await page.selectOption('#form [name="timer"]', '3');
await page.evaluate(() => [['ev', '-0.7']].forEach(([n, v]) => {
  const r = document.querySelector(`#form [name="${n}"]`); r.value = v; r.dispatchEvent(new Event('input', { bubbles: true }));
}));
await pause();
await shot('07-editor');
// Escape asks before an edited form goes: Discard, which goes back to the recipe; close it for Settings, in dark.
await page.keyboard.press('Escape'); await page.tap('#edit #toast button'); await page.waitForSelector('#sheet[open]'); await page.tap('#sheet [data-close]');
await page.tap('[data-tab="work"]'); await top(); await page.waitForTimeout(1200);
await shot('08-work');
await page.tap('[data-tab="settings"]'); await page.tap('[data-look="dark"]'); await top(); await page.waitForTimeout(500);
await shot('09-dark');
// Spanish: the app follows the phone's language.
const es = await browser.newContext({ viewport: { width: 402, height: 815 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block', locale: 'es-ES' });
await es.addInitScript(() => addEventListener('DOMContentLoaded', () => {
  const st = document.createElement('style');
  st.textContent = ':root{--dock-b:28px!important}';
  document.head.append(st);
}));
const esPage = await es.newPage();
await esPage.addInitScript(() => localStorage.setItem('sr.dev', '"17p"'));
await esPage.goto(`http://localhost:${server.address().port}/`);
await esPage.waitForFunction(() => document.documentElement.lang === 'es');
await esPage.tap('.card[data-id="golden-portrait"] .open'); await esPage.waitForTimeout(500);
await esPage.screenshot({ path: join(out, '10-spanish.png') });
// iPhone Duo, recognised from its screen as on the phone: closed, the outer display (466 x 678 pt; its status bar and
// controls are a column at the right edge, 84 pt, with the navigation beside it), and open, held wide (951 x 669), a
// recipe's steps. The column and the home indicator are given as the safe areas the phone reports.
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
for (const [name, w, h, tour] of [['duo-closed', 466, 678, async (p) => { await p.tap('[data-special]'); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(400); }],
  ['duo-open', 951, 669, async (p) => { await p.tap('.card[data-id="golden-portrait"] .open'); await p.waitForTimeout(400); await p.evaluate(() => document.querySelector('#sheet').scrollBy({ top: 300, behavior: 'instant' })); for (const n of [1, 2]) await p.tap(`.check li:nth-child(${n}) input`); await p.waitForTimeout(400); }]]) {
  const duo = await browser.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block', userAgent: UA, timezoneId: 'Europe/London', locale: 'en-GB' });
  await duo.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = ':root{--sar:84px!important;--sab:34px!important;--dock-b:28px!important}.sb{padding-bottom:58px!important}';
    document.head.append(st);
  }));
  const dp = await duo.newPage();
  await dp.clock.setFixedTime(new Date('2026-10-12T16:50:00Z'));
  await dp.goto(`http://localhost:${server.address().port}/`); await dp.waitForTimeout(400);
  await tour(dp);
  await dp.screenshot({ path: join(out, name + '.png') });
  await duo.close();
}
await browser.close();
server.close();
execSync(`python3 ${join(root, 'tools/screens.py')}`, { stdio: 'inherit' });
