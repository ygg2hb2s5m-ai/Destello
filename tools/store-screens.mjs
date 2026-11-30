// App Store screenshots: the built app at the iPhone sizes App Store Connect lists, with a drawn status bar, in
// English and Spanish, or the store languages asked for: the required "medium display" (iPhone 17 Pro,
// 402 x 874 pt = 1206 x 2622 px), the large one (iPhone 17 Pro Max, 440 x 956 pt = 1320 x 2868 px) and the iPhone
// Duo's inner display held wide (951 x 669 pt = 2853 x 2007 px; its status bar is at the side, so none is drawn).
// Usage: node tools/store-screens.mjs [locale …]   → fastlane/screenshots/<locale>/*.png
//   The locales are the folder names in fastlane/metadata (fr-FR, ja, zh-Hans, …); without any, en-US and es-ES.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { extname, join } from 'node:path';
import { detectLang } from '../src/i18n.js';

const root = new URL('../', import.meta.url).pathname, dist = join(root, 'dist'), out = join(root, 'qa/store/raw');
const STORE = readdirSync(join(root, 'fastlane/metadata'), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'review_information').map((d) => d.name);
const locales = process.argv.length > 2 ? process.argv.slice(2) : ['en-US', 'es-ES'];
const unknown = locales.filter((l) => !STORE.includes(l));
if (unknown.length) { console.error(`Not a store locale: ${unknown.join(', ')}. Choose from: ${STORE.join(' ')}`); process.exit(1); }
rmSync(join(root, 'qa/store'), { recursive: true, force: true });
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const TYPES = { '.html': 'text/html', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (q, s) => {
  const p = join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  try { s.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); s.end(await readFile(p)); } catch { s.writeHead(404); s.end(); }
}).listen(0);
const SIZES = { medium: [402, 874, 59], large: [440, 956, 62], duo: [951, 669, 0] }; // pt: width, height, status bar (drawn by tools/store-screens.py)
const browser = await chromium.launch({ args: ['--enable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function run(locale, dir, size, shots) {
  const [W, H, BAR] = SIZES[size];
  mkdirSync(join(out, dir), { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: W, height: H - BAR }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block',
    timezoneId: 'Europe/London', locale,
  });
  await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style');
    st.textContent = ':root{--dock-b:34px!important}.sb{padding-bottom:64px!important}#form-body{padding-bottom:0!important}';
    document.head.append(st);
  }));
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-10-12T16:50:00Z')); // 17:50 in London: golden hour
  await page.addInitScript((dev) => { localStorage.setItem('sr.dev', JSON.stringify(dev)); localStorage.setItem('sr.install', '"no"'); }, size === 'duo' ? 'duo' : '17pm');
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction((l) => document.documentElement.lang === l, detectLang([locale])); // the language pack is in
  const shot = (name) => page.screenshot({ path: join(out, dir, `${size}-${name}.png`) });
  const pause = () => page.waitForTimeout(400);
  const scroll = (top, target) => page.evaluate(([top, target]) => (target ? document.querySelector(target) : window).scrollBy({ top, behavior: 'instant' }), [top, target]);
  await shots({ page, shot, pause, scroll, size });
  await ctx.close();
}

const tour = async ({ page, shot, pause, scroll, size }) => {
  await pause(); await shot('1-home');
  await page.tap('.card[data-id="golden-portrait"] .open'); await pause(); await shot('2-recipe');
  await scroll(360, '#sheet');
  for (const n of [1, 2, 3]) await page.tap(`.check li:nth-child(${n}) input`);
  await page.locator('.check .why summary').nth(1).tap(); await pause(); await shot('3-steps');
  await page.tap('#sheet [data-close]'); await page.tap('[data-now]'); await page.waitForTimeout(800);
  await scroll(size === 'duo' ? 176 : 200); await pause(); await shot('4-now'); // to the filters (the Duo's header is one line shorter)
  await page.tap('#clear'); await page.evaluate(() => scrollTo(0, 0));
  // Saved: two recipes starred and one of your own (a version of Golden Portrait), with New recipe and Edit.
  for (const id of ['golden-glow', 'starry-sky']) {
    await page.tap(`.card[data-id="${id}"] .open`); await page.tap('#sheet [data-act="save"]'); await page.tap('#sheet [data-close]');
  }
  await page.tap('.card[data-id="golden-portrait"] .open'); await page.tap('#sheet [data-act="copy"]'); await page.waitForSelector('#edit[open]');
  await page.tap('#edit [type="submit"]'); await page.waitForSelector('#sheet[open]'); await page.tap('#sheet [data-close]');
  await page.evaluate(() => scrollTo(0, 0)); await pause(); await shot('5-saved');
  await page.tap('[data-tab="settings"]'); await page.tap('[data-look="dark"]'); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(500); await shot('6-settings');
};
for (const size of Object.keys(SIZES)) for (const l of locales) await run(l === 'en-US' ? 'en-GB' : l, l, size, tour);
await browser.close();
server.close();
execSync(`python3 ${join(root, 'tools/store-screens.py')}`, { stdio: 'inherit' });
