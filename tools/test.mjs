// Data lint, App Store package checks and Playwright tests of dist/ at iPhone sizes, with screenshots.
// Usage: node tools/test.mjs [screenshot-dir]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import http from 'node:http';
import { extname, join } from 'node:path';
import { HtmlValidate } from 'html-validate';
import { GROUPS, DEVICES, MODELS, SCREENS as BY_SCREEN, OLDER, EVERYDAY, RECIPES, STYLES, OLD_STYLES, NEED } from '../src/data.js';
import htmlRules from '../.htmlvalidate.mjs';
import { LANGS, EN } from '../src/i18n.js';
import { safeWork, status, milestone, shift, paidNominal, hourly, workdaysIn, CURRENCIES, CUR_FOR } from '../src/pay.js';
import { checkPack, PENDING } from './i18n-check.mjs';
import { SOURCES, render, renderHtml, gaps } from './sources.mjs';

let fails = 0;
// On GitHub Actions a failed check is also an annotation, so it shows on the run's page without opening the log.
const note = (m) => process.env.GITHUB_ACTIONS && console.log('::error title=Check failed::' + String(m).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
const ok = (c, m) => { if (!c || process.env.V) console.log((c ? '✓ ' : '✗ ') + m); if (!c) { fails++; note(m); } };
// A check that stops the run (a timeout) is one too.
if (process.env.GITHUB_ACTIONS) process.on('uncaughtException', (e) => { note(e?.stack || e); console.error(e); process.exit(1); });

// ---- data lint -----------------------------------------------------------
const ZOOMS = new Set(DEVICES.flatMap((d) => d.zoom));
ok(new Set(RECIPES.map((r) => r.id)).size === RECIPES.length, 'recipe ids unique');
for (const r of RECIPES) {
  const s = r.s, id = r.id;
  for (const [g, chips] of GROUPS) ok(Array.isArray(r[g]) && r[g].every((k) => chips.includes(k)), `${id}: ${g} tags valid`);
  ok(r.time.length > 0 && r.look.length > 0, `${id}: has time and look`);
  ok(STYLES.includes(s.style[0]), `${id}: style ${s.style[0]} known`);
  const [, t = 0, c = 0, p = 100] = s.style;
  ok(Math.abs(t) <= 100 && Math.abs(c) <= 100 && p >= 0 && p <= 100, `${id}: style values in range`);
  ok(Math.abs(s.ev ?? 0) <= 2, `${id}: EV within ±2`);
  ok(s.timer == null || [0, 3, 5, 10].includes(s.timer), `${id}: timer valid`);
  ok(!s.dual || !/(60|120)$/.test(s.video || ''), `${id}: Dual Capture records 24 or 30 fps`);
  ok(s.mode === 'Selfie' || ZOOMS.has(s.zoom), `${id}: zoom ${s.zoom} exists on some device`);
  ok(r.tips.length > 0, `${id}: has tips`);
}
for (const [g, chips] of GROUPS) for (const k of chips) ok(RECIPES.filter((r) => r[g].includes(k)).length >= 3, `chip ${k} has at least 3 recipes`);
// No tip a phone is shown names something that phone lacks: such a tip carries a need flag and is left out there, as
// the steps are (Make my version copies only the tips shown).
{
  const LACK = [[/Center Stage|rotate icon|Auto Rotate/, 'cs'], [/Dual Capture|small window|both cameras/, 'dual'], [/\b60 fps\b/, 'cine60'], [/\bRAW\b/, 'raw'], [/\b8x\b/, 'z8'], [/\bGrain\b/, 'tex'], [/Shutter Speed/, 'man'], [/Portrait mode recognizes/, 'pets'],
    [/flower icon|Forest Macro/, 'macro'], [/Lens Correction|\b0\.5x\b/, 'uw'], [/Action mode/, 'act'], [/Audio Mix/, 'mix'], [/iPhone Duo|[Hh]alf-fold|Smart Take|Duo Preview|Kid Cue|Outer Display Options/, 'fold'], [/\bTone [−+]?\d/, 'styles']];
  const bad = [];
  for (const r of RECIPES) for (const d of DEVICES) r.tips.forEach((tip, i) => { if (!r.tipNeed[i] || NEED[r.tipNeed[i]](d)) for (const [re, k] of LACK) if (re.test(tip) && !NEED[k](d)) bad.push(`${r.id} on ${d.id}: ${tip.slice(0, 50)}`); });
  ok(!bad.length, `no tip names what the phone lacks` + (bad.length ? ` (${bad.length}): ` + bad.slice(0, 4).join(' | ') : ''));
}
ok(EVERYDAY.every((id) => RECIPES.some((r) => r.id === id)) && new Set(EVERYDAY).size === EVERYDAY.length, 'the everyday order names existing recipes once each');
// The App Store app's model table: every hardware identifier names a phone in the list, and every phone has one.
ok(Object.keys(MODELS).every((k) => /^iPhone\d+,\d+$/.test(k)), 'hardware identifiers look like iPhone18,1');
// The screens a web page tells iPhones by: every model has its own entry; only the Air and the Duo have a size no other
// iPhone has; the sizes Display Zoom and Safari's fingerprinting protection report are taken for no iPhone.
{
  const ids = new Set(DEVICES.map((d) => d.id)), E = Object.entries(BY_SCREEN);
  ok(E.every(([k, l]) => { const m = /^(\d+)x(\d+)@[23]$/.exec(k); return m && +m[1] < +m[2] && l.length && l.every((x) => ids.has(x) || x === 'old'); }), 'each screen is short side x long side @ scale, naming listed models or older iPhones');
  ok(DEVICES.every((d) => E.some(([, l]) => l.includes(d.id))), 'every model has its screen');
  ok(E.filter(([, l]) => l.length === 1 && l[0] !== 'old').every(([, [id]]) => ['air', 'duo'].includes(id) && E.every(([, l]) => l.length === 1 || !l.includes(id))), 'only the iPhone Air and the iPhone Duo have a screen of their own');
  ok(!['320x568@3', '375x667@3', '414x896@3', '320x693@3', '375x812@3'].some((k) => k in BY_SCREEN), 'the sizes Display Zoom and fingerprinting protection report are taken for no iPhone');
  ok(OLDER.length === 3 && OLDER.every((id) => ids.has(id) && EN['phone.other'].includes(DEVICES.find((d) => d.id === id).name + ' ')), 'older iPhones are offered the three models the "Not in the list?" hint names');
  // Every setting has a source (tools/sources.json → docs/SOURCES.md): each profile field, each notable absent feature,
  // Apple's pages first; no entry unverified or contradicted; the document current.
  { const g = gaps(); ok(!g.length, 'every capability flag of every profile has a source, none unverified' + (g.length ? ': ' + g.slice(0, 5).join('; ') : ''));
    ok(readFileSync(new URL('../docs/SOURCES.md', import.meta.url), 'utf8') === render() && readFileSync(new URL('../site/sources.html', import.meta.url), 'utf8') === renderHtml(), 'docs/SOURCES.md and site/sources.html are current (node tools/sources.mjs)');
    ok(readFileSync(new URL('../site/support.html', import.meta.url), 'utf8').includes('<a href="sources.html">Where the settings come from</a>'), 'the support page links to where the settings come from');
    const n = Object.values(SOURCES.models).reduce((a, r) => a + r.length, 0);
    const all = Object.values(SOURCES.models).flat(), apple = all.filter((e) => /^https:\/\/([a-z]+\.)?apple\.com\//.test(e.url)).length;
    ok(n >= 290 && apple >= n * 0.65 && all.every((e) => /^https:\/\/[a-z0-9.-]+\.[a-z]+\//.test(e.url)), `${n} source entries, ${apple} of them on Apple's own pages, the rest on named reviews`); }
}
ok(Object.values(MODELS).every((id) => DEVICES.some((d) => d.id === id)) && DEVICES.every((d) => Object.values(MODELS).includes(d.id)), 'every hardware identifier maps to a listed iPhone, and every iPhone has one');
// Language packs: one per language besides English, complete and within the label limits.
const PACK = {};
for (const code of Object.keys(LANGS).filter((c) => c !== 'en')) {
  const f = new URL(`../src/lang/${code}.json`, import.meta.url);
  if (!existsSync(f)) { ok(false, `lang/${code}.json exists`); continue; }
  PACK[code] = JSON.parse(readFileSync(f, 'utf8'));
  const errs = checkPack(PACK[code], code);
  ok(!errs.length, `lang/${code}.json is complete and fits` + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
}
// Urdu says “tap” one way throughout (… پر تھپتھپائیں), as its steps do.
ok(!JSON.stringify(PACK.ur).includes('ٹیپ'), 'lang/ur.json says tap one way');
console.log(`data lint: ${RECIPES.length} recipes, ${DEVICES.length} devices, ${Object.keys(PACK).length + 1} languages`);

// ---- the Work screen's arithmetic (src/pay.js) -----------------------------
// The reference day: an hourly wage of 17.24, 09:30 to 18:00 with an hour's break at 12:00, Monday to Friday, seen on
// Monday 2 November 2026 at 15:05:35 (the first workday of the month).
{
  const at = (y, mo, d, h, m, s = 0) => new Date(y, mo - 1, d, h, m, s);
  const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;
  const cfg = safeWork({ pay: 17.24, per: 'hour', cur: 'CNY', start: '09:30', end: '18:00', brk: '12:00', brkMin: 60, days: [1, 2, 3, 4, 5] });
  const st = status(cfg, at(2026, 11, 2, 15, 5, 35));
  ok(st.state === 'working' && near(st.earned, 79.18) && st.left === 10465 && near(st.pct, 61.2, 0.05) && near(st.worked / 3600, 4.593, 0.001) && st.paid === 27000 && near(st.dayPay, 129.3, 1e-9) && near(st.hourly, 17.24, 1e-9) && near(st.perSecond, 17.24 / 3600, 1e-12),
    `the reference day at 15:05:35: at work, 79.18 earned, 2 h 54 min 25 s to go, 61.2% of 7.5 h, a full day 129.30 (${JSON.stringify({ state: st.state, earned: st.earned, left: st.left, pct: st.pct })})`);
  ok(near(st.monthSoFar, st.earned, 1e-9) && near(st.monthFull, 129.3 * 21, 1e-6) && workdaysIn(cfg, at(2026, 11, 2, 12, 0)) === 21, 'the month so far is today alone on 2 November (a Monday, its first workday); a full month is 21 days');
  const m = milestone(st);
  ok(m.amount === 100 && !m.done && near(m.seconds, (100 - st.earned) / st.perSecond, 1), 'the next round amount of the day is 100, about 1 h 12 min away');
  const before = status(cfg, at(2026, 11, 2, 8, 0)), bm = milestone(before);
  ok(before.state === 'before' && before.untilStart === 5400 && before.earned === 0 && bm.amount === 5 && near(bm.seconds, 5400 + 5 / st.perSecond, 1), 'before work: nothing earned, work starts in 1 h 30 min, the first round amount (5) counts the wait in');
  const lunch = status(cfg, at(2026, 11, 2, 12, 30)), lm = milestone(lunch);
  ok(lunch.state === 'lunch' && lunch.worked === 9000 && near(lunch.earned, 43.1, 1e-9) && +lunch.lunchEnd === +at(2026, 11, 2, 13, 0) && lm.amount === 50 && near(lm.seconds, 1800 + (50 - 43.1) / st.perSecond, 1), 'the lunch break: 2.5 h worked, 43.10 earned, back at 13:00, the next round amount (50) counts the rest of the break in');
  const done = status(cfg, at(2026, 11, 2, 19, 0));
  ok(done.state === 'done' && done.worked === 27000 && near(done.earned, 129.3, 1e-9) && done.pct === 100 && +done.next === +at(2026, 11, 3, 9, 30) && milestone(done).done && near(milestone(done).amount, 129.3, 1e-9), 'off work: the full day earned, the next workday Tuesday 09:30, the full pay is in');
  const sun = status(cfg, at(2026, 11, 1, 12, 0)), sat = status(cfg, at(2026, 11, 7, 12, 0));
  ok(sun.state === 'off' && sun.earned === 0 && sun.monthSoFar === 0 && +sun.next === +at(2026, 11, 2, 9, 30) && milestone(sun) === null && sat.state === 'off' && near(sat.monthSoFar, 5 * 129.3, 1e-6) && +sat.next === +at(2026, 11, 9, 9, 30), 'a day off: nothing earned, the next workday named, no round amount; Saturday 7 November counts the five workdays before it');
  const stopped = safeWork({ ...cfg, off: +at(2026, 11, 2, 14, 0) }), fr = status(stopped, at(2026, 11, 2, 15, 5, 35));
  ok(fr.frozen && fr.state === 'working' && fr.worked === 12600 && near(fr.earned, 60.34, 1e-9) && +fr.at === +at(2026, 11, 2, 14, 0) && !status(stopped, at(2026, 11, 3, 10, 0)).frozen && near(status(stopped, at(2026, 11, 3, 10, 0)).earned, 17.24 * 0.5, 1e-9), 'stopped at 14:00, the numbers stay at 14:00 for the day; the next day counts again');
  // The three ways of paying give the same hourly rate for the same day.
  const monthly = safeWork({ ...cfg, pay: 3000, per: 'month' }), daily = safeWork({ ...cfg, pay: 129.3, per: 'day' });
  ok(near(hourly(monthly, at(2026, 11, 2, 12, 0)), 3000 / (21 * 7.5), 1e-9) && near(status(monthly, at(2026, 11, 2, 12, 0)).monthFull, 3000, 1e-6) && near(hourly(daily, at(2026, 11, 2, 12, 0)), 17.24, 1e-9), 'a monthly salary is spread over the month’s workdays and paid hours; daily pay over the paid hours');
  // A break that runs past the end of the shift counts only as far as the end; one outside it does not count.
  ok(shift(safeWork({ ...cfg, brk: '17:30' }), at(2026, 11, 2, 0, 0)).paid === 8 * 3600 && paidNominal(safeWork({ ...cfg, brk: '17:30' })) === 8 * 3600 && shift(safeWork({ ...cfg, brk: '18:30' }), at(2026, 11, 2, 0, 0)).brk === null && shift(safeWork({ ...cfg, brk: '18:30' }), at(2026, 11, 2, 0, 0)).paid === 8.5 * 3600, 'a break straddling the end of the day deducts only the part inside it; a break after the day deducts nothing');
  // A night shift is keyed to the day it starts: Tuesday 01:00 is still Monday's shift (and Monday is not paid twice);
  // Tuesday 06:30 is before Tuesday's; on the 1st at 01:00 the month is still the one the shift started in.
  const night = safeWork({ pay: 20, per: 'hour', start: '22:00', end: '06:00', brk: '02:00', brkMin: 30, days: [1, 2, 3, 4, 5] });
  const tue2 = status(night, at(2026, 11, 3, 1, 0)), tue630 = status(night, at(2026, 11, 3, 6, 30)), dec1 = status(night, at(2026, 12, 1, 1, 0)), brk = status(night, at(2026, 11, 4, 2, 10));
  ok(tue2.state === 'working' && tue2.worked === 3 * 3600 && tue2.earned === 60 && tue2.monthSoFar === 60 && tue630.state === 'before' && tue630.earned === 0 && tue630.monthSoFar === 150 && dec1.state === 'working' && dec1.monthSoFar === 20 * 150 + 60 && brk.state === 'lunch' && +brk.lunchEnd === +at(2026, 11, 4, 2, 30) && status(night, at(2026, 11, 7, 23, 0)).state === 'off' && status(night, at(2026, 11, 7, 3, 0)).state === 'working',
    `a night shift belongs to the day it starts (${JSON.stringify({ tue2: [tue2.state, tue2.earned, tue2.monthSoFar], tue630: [tue630.state, tue630.monthSoFar], dec1: [dec1.state, dec1.monthSoFar], sat: status(night, at(2026, 11, 7, 3, 0)).state })})`);
  // The night the clocks change (America/New_York, 1 November 2026: 25 hours) is paid for its real hours, while the
  // hourly rate stays the one of an ordinary day.
  const tz = process.env.TZ;
  process.env.TZ = 'America/New_York';
  const ny = safeWork({ pay: 3000, per: 'month', start: '22:00', end: '06:00', brk: '02:00', brkMin: 30, days: [0, 1, 2, 3, 4, 5, 6] });
  const long = shift(ny, at(2026, 10, 31, 0, 0)), short = shift(ny, at(2026, 3, 7, 0, 0)), plain = shift(ny, at(2026, 11, 9, 0, 0));
  ok(long.paid === 8.5 * 3600 && short.paid === 6.5 * 3600 && plain.paid === 7.5 * 3600 && paidNominal(ny) === 7.5 * 3600 && near(hourly(ny, at(2026, 10, 31, 0, 0)), hourly(ny, at(2026, 10, 9, 0, 0)), 1e-9) && near(status(ny, at(2026, 11, 1, 5, 59)).pct, 99.8, 0.05),
    `the night the clocks change is paid for its real hours (${long.paid / 3600}, ${short.paid / 3600}) at an ordinary day’s rate`);
  if (tz === undefined) delete process.env.TZ; else process.env.TZ = tz;
  // Nothing divides by zero: no workdays chosen, a break as long as the day, daily pay with no paid hours.
  const finite = (s) => ['worked', 'paid', 'left', 'untilStart', 'hourly', 'perSecond', 'earned', 'dayPay', 'monthSoFar', 'monthFull', 'pct'].every((k) => Number.isFinite(s[k]));
  const none = status(safeWork({ pay: 100, per: 'month', days: [] }), at(2026, 11, 2, 12, 0)), eaten = status(safeWork({ pay: 100, per: 'day', start: '09:00', end: '10:00', brk: '09:00', brkMin: 120 }), at(2026, 11, 2, 9, 30));
  ok(finite(none) && none.state === 'off' && none.next === null && milestone(none) === null && finite(eaten) && eaten.paid === 0 && eaten.pct === 0 && eaten.hourly === 0 && milestone(eaten) === null, 'no workdays, or a break as long as the day: every number stays finite, nothing is promised');
  // Stored or hand-edited settings come back to known values; pay 0 is nothing to count.
  const bad = safeWork({ pay: 'abc', per: 'x', cur: 'ab', start: '25:00', end: '9:00', brk: '', brkMin: 37, days: ['1', 1, 9, 3.5, 'x'], off: 'soon' });
  ok(bad.pay === null && bad.per === 'month' && bad.cur === '' && bad.start === '09:00' && bad.end === '18:00' && bad.brk === '12:00' && bad.brkMin === 60 && JSON.stringify(bad.days) === '[1]' && bad.off === 0 && safeWork({ pay: 0 }).pay === null && safeWork({ pay: -5 }).pay === null && safeWork({ pay: '12.5', cur: 'EUR', days: [5, 6, 0] }).pay === 12.5 && safeWork({ pay: '12.5', cur: 'EUR' }).cur === 'EUR' && JSON.stringify(safeWork(null).days) === '[1,2,3,4,5]',
    `settings from an earlier version or edited by hand come back to known values (${JSON.stringify(bad)})`);
  // Every language has a currency to start with, every currency offered is one this Node's Intl knows, and the money
  // formats of the languages written in other digits still use Latin digits as the app asks.
  const known = (c) => { try { new Intl.NumberFormat('en', { style: 'currency', currency: c }); return true; } catch { return false; } };
  ok(Object.keys(LANGS).every((l) => CURRENCIES.includes(CUR_FOR[l])) && CURRENCIES.every(known) && new Set(CURRENCIES).size === CURRENCIES.length, `every language starts with one of the ${CURRENCIES.length} currencies offered, all of them known to Intl`);
  const latn = (l, c) => new Intl.NumberFormat(l, { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol', numberingSystem: 'latn', minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(79.1875);
  ok([['bn', 'BDT'], ['mr', 'INR'], ['ar', 'SAR'], ['hi', 'INR']].every(([l, c]) => /79\.1875|79,1875/.test(latn(l, c)) && !/[০-৯०-९٠-٩]/.test(latn(l, c))), 'amounts in Bengali, Marathi, Arabic and Hindi are written in Latin digits, like every number in the app');
}

// ---- App Store package --------------------------------------------------
// The store listing in every language gives the same privacy and help addresses the app links to in Settings › About.
const HTML = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
const href = (id) => HTML.match(new RegExp(`id="${id}" href="([^"]+)"`))?.[1];
const META = new URL('../fastlane/metadata/', import.meta.url);
const STORE = readdirSync(META, { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== 'review_information').map((d) => d.name);
const meta = (l, f) => readFileSync(new URL(`${l}/${f}.txt`, META), 'utf8').trim();
ok(href('privacy') && href('help') && STORE.every((l) => meta(l, 'privacy_url') === href('privacy') && meta(l, 'support_url') === href('help')), `all ${STORE.length} store listings give the app’s privacy and help addresses`);
// The support page and privacy policy App Review opens: valid HTML, and the support page names every iPhone in the app.
for (const p of ['privacy', 'support', 'sources']) ok((await new HtmlValidate(htmlRules).validateFile(new URL(`../site/${p}.html`, import.meta.url).pathname)).valid, `site/${p}.html is valid HTML`);
ok(['privacy', 'support', 'sources'].every((p) => existsSync(new URL(`../dist/${p}.html`, import.meta.url)) && readFileSync(new URL(`../dist/${p}.html`, import.meta.url), 'utf8') === readFileSync(new URL(`../site/${p}.html`, import.meta.url), 'utf8')), 'the three site pages are built beside the app, so Deploy app publishes them at its address');
ok(href('help').startsWith('https://ygg2hb2s5m-ai.github.io/destello/') && readFileSync(new URL('../.github/ISSUE_TEMPLATE/config.yml', import.meta.url), 'utf8').includes(href('help')), 'the app, the listings and the issue template point at the one public address, the app\'s own');
const SUPPORT = readFileSync(new URL('../site/support.html', import.meta.url), 'utf8');
ok(DEVICES.every((d) => SUPPORT.includes(d.name + ',') || SUPPORT.includes(d.name + ' and') || SUPPORT.includes(d.name + '.')), 'the support page lists every iPhone the app knows');
// Its answers match the app: Delete is at the bottom of your own recipe (not in the editor), and no link leads to a
// repository a visitor cannot open.
ok(SUPPORT.includes('open it and tap Delete at the bottom') && !/github\.com\/[^"]*\/issues/.test(SUPPORT + readFileSync(new URL('../site/privacy.html', import.meta.url), 'utf8')), 'the support page says where Delete is, and the site pages link to nothing private');
// The notes for App Review and the README give the number of recipes the app has; the listings (below) what every model lists.
const COUNT = String(RECIPES.length);
ok(readFileSync(new URL('review_information/notes.txt', META), 'utf8').includes(COUNT + ' step-by-step') && readFileSync(new URL('../README.md', import.meta.url), 'utf8').includes(COUNT + ' step-by-step'), `the review notes and the README say ${COUNT} recipes`);
// One listing per app language, each within App Store Connect's limits (counted in characters).
const LIMITS = { name: 30, subtitle: 30, keywords: 100, promotional_text: 170, description: 4000 };
const CODES = Object.keys(LANGS);
ok(STORE.length === CODES.length && CODES.every((c) => STORE.some((l) => l === c || l.startsWith(c + '-'))), `a store listing in each of the ${CODES.length} languages`);
for (const l of STORE) {
  const bad = Object.keys(LIMITS).filter((f) => { const n = [...meta(l, f)].length; return !n || n > LIMITS[f]; });
  ok(!bad.length, `${l} listing: every text present and within its limit` + (bad.length ? ': ' + bad.join(', ') : ''));
}
// Property lists are read with Python's plistlib, which is strict about their XML (tools/icons.mjs uses Python too).
const IOS = new URL('../ios/', import.meta.url).pathname;
const plist = (f) => { try { return JSON.parse(execSync(`python3 -c 'import json, plistlib, sys; print(json.dumps(plistlib.load(open(sys.argv[1], "rb"))))' '${IOS + f}'`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString()); } catch { return null; } };
const info = plist('Destello/Info.plist'), privacy = plist('Destello/PrivacyInfo.xcprivacy'), exporting = plist('ExportOptions.plist');
ok(info && privacy && exporting, 'Info.plist, the privacy manifest and the export options parse');
ok([...(info?.CFBundleLocalizations ?? [])].sort().join() === [...CODES].sort().join(), `the app tells iOS its ${CODES.length} languages`);
ok(info?.ITSAppUsesNonExemptEncryption === false && exporting?.method === 'app-store-connect' && exporting?.signingStyle === 'automatic', 'uploads are signed automatically for App Store Connect, with no encryption question');
// Apple's required-reason APIs: any the Swift code calls has to be declared in the privacy manifest, with a reason.
const SWIFT = readdirSync(IOS + 'Destello').filter((f) => f.endsWith('.swift')).map((f) => readFileSync(IOS + 'Destello/' + f, 'utf8')).join('\n');
const REASONS = { UserDefaults: /UserDefaults/, FileTimestamp: /creationDate|modificationDate|attributesOfItem|getattrlist|\b[fl]?stat\(/, SystemBootTime: /systemUptime|mach_absolute_time/, DiskSpace: /volume\w*Capacity|statfs|systemFreeSize/, ActiveKeyboards: /activeInputModes/ };
const calls = Object.keys(REASONS).filter((k) => REASONS[k].test(SWIFT));
const declared = (privacy?.NSPrivacyAccessedAPITypes ?? []).map((a) => a.NSPrivacyAccessedAPIType?.replace('NSPrivacyAccessedAPICategory', ''));
ok(privacy?.NSPrivacyTracking === false && !privacy.NSPrivacyTrackingDomains?.length && privacy.NSPrivacyCollectedDataTypes?.length === 0, 'the privacy manifest: no tracking, nothing collected');
ok(SWIFT && calls.every((k) => declared.includes(k)), 'every required-reason API the Swift code calls is declared' + (calls.length ? ` (${calls.join(', ')})` : ''));
// The shell, if WebKit's content process dies, reloads the page where it was (the open recipe is in the URL) with a
// renewed boot script, and not in an endless loop.
const SHELL = readFileSync(IOS + 'Destello/Shell.swift', 'utf8'), crash = SHELL.slice(SHELL.indexOf('func webViewWebContentProcessDidTerminate'), SHELL.indexOf('private func refreshBootScript'));
ok(crash.includes('webView.url') && crash.includes('refreshBootScript(webView)') && /restarts\.count <= \d/.test(crash), 'after a WebKit crash the App Store app reopens the page where it was, with a fresh boot script, at most a few times a minute');
// The Xcode project: whole, and the app target set for iPhone, full screen, the icon set and this version.
const PBX = readFileSync(IOS + 'Destello.xcodeproj/project.pbxproj', 'utf8'), BARE = PBX.replace(/"(?:[^"\\]|\\.)*"|\/\*[\s\S]*?\*\//g, '');
const OBJECTS = new Set([...PBX.matchAll(/^\t\t([0-9A-F]{24}) (?:\/\*.*?\*\/ )?= \{/gm)].map((m) => m[1]));
ok(OBJECTS.size > 10 && PBX.match(/\b[0-9A-F]{24}\b/g).every((id) => OBJECTS.has(id)) && BARE.split('{').length === BARE.split('}').length && BARE.split('(').length === BARE.split(')').length, 'the Xcode project is whole: brackets balance and every object it refers to exists');
const TARGET = [...PBX.matchAll(/buildSettings = \{([^}]*)\}/g)].map((m) => m[1]).filter((b) => b.includes('PRODUCT_BUNDLE_IDENTIFIER'));
const setting = (b, k) => b.match(new RegExp(`\\b${k} = "?([^";]*)"?;`))?.[1];
const { version: VERSION } = JSON.parse(readFileSync(new URL('../iterations.json', import.meta.url), 'utf8'));
ok(TARGET.length === 2 && TARGET.every((b) => setting(b, 'MARKETING_VERSION') === VERSION && setting(b, 'TARGETED_DEVICE_FAMILY') === '1' && setting(b, 'INFOPLIST_KEY_UILaunchScreen_Generation') === 'YES'
  && setting(b, 'ASSETCATALOG_COMPILER_APPICON_NAME') === 'AppIcon' && existsSync(IOS + setting(b, 'INFOPLIST_FILE')) && setting(b, 'PRODUCT_BUNDLE_IDENTIFIER') === setting(TARGET[0], 'PRODUCT_BUNDLE_IDENTIFIER')), `the app target, Debug and Release: version ${VERSION}, iPhone only, full screen, its icon set and Info.plist`);
ok([...PBX.matchAll(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g)].map((m) => m[1]).join() === '26.0,26.0', 'the app runs on iOS 26 and later');
const WORKFLOW = readFileSync(new URL('../.github/workflows/ios.yml', import.meta.url), 'utf8');
ok(existsSync(IOS + 'Destello.xcodeproj/xcshareddata/xcschemes/Destello.xcscheme') && WORKFLOW.includes('-project ios/Destello.xcodeproj -scheme Destello') && WORKFLOW.includes('-exportOptionsPlist ios/ExportOptions.plist'), 'the upload workflow builds the shared scheme with these export options');
ok(/printf '27\.1\\n%s\\n' "\$v" \| sort -V -C \|\| echo "::warning::/.test(WORKFLOW), 'the upload workflow warns when its Xcode is older than 27.1 (the iPhone Duo then shows the app in a smaller window)');
ok(WORKFLOW.includes(`for p in /Applications/Xcode_[0-9]*.app; do readlink -f "$p"; done | sort -uV | grep -v -i -E 'beta|release_candidate' | tail -1`), 'the upload workflow resolves each Xcode to its real path before skipping betas and release candidates (the 27.2 release candidate also answers to Xcode_27.2.app)');
ok(/^app_identifier\("io\.github\.ygg2hb2s5m-ai\.destello"\)$/m.test(readFileSync(new URL('../fastlane/Appfile', import.meta.url), 'utf8')) && readFileSync(new URL('../ios/Destello.xcodeproj/project.pbxproj', import.meta.url), 'utf8').includes('io.github.ygg2hb2s5m-ai.destello'), 'fastlane/Appfile names the app with the bundle identifier of the Xcode project, so fastlane deliver asks nothing');
ok(/default: xcode-27\n\s+options: \[xcode-27, macos-26\]/.test(WORKFLOW) && WORKFLOW.includes("runs-on: ${{ inputs.runner || 'xcode-27' }}"), 'the upload workflow builds on the Xcode 27.1 computer unless macos-26 is chosen');
// The web app inside the App Store app is this build, file for file (tools/build.mjs copies it there).
const DIST = new URL('../dist/', import.meta.url).pathname, WEB = IOS + 'Destello/Web/';
const tree = (d, p = '') => readdirSync(d + p, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? tree(d, p + e.name + '/') : [p + e.name]));
const BUNDLED = tree(WEB).sort();
const MANIFEST = JSON.parse(readFileSync(DIST + 'manifest.webmanifest', 'utf8')), PAGE_DESC = readFileSync(DIST + 'index.html', 'utf8').match(/<meta name="description" content="([^"]*)"/)?.[1];
ok(MANIFEST.description === PAGE_DESC && /iPhone 15 and later/.test(PAGE_DESC), 'the install description is the page’s own, for iPhone 15 and later');
ok(/INFOPLIST_KEY_UISupportedInterfaceOrientations_iPhone = "UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight";/.test(PBX) && !PBX.includes('UIRequiresFullScreen'), 'the App Store app turns with the phone every way and does not demand the full screen (the iPhone Duo\'s inner display can share it in Split View)');
ok(BUNDLED.join() === ['icon-180.png', 'index.html', 'manifest.webmanifest', ...Object.keys(PACK).map((c) => `lang/${c}.json`)].sort().join() && BUNDLED.every((f) => existsSync(DIST + f) && readFileSync(WEB + f).equals(readFileSync(DIST + f))), `the App Store app carries this build: ${BUNDLED.length} files, each as in dist/`);
// PNG headers: the size, and any transparency (an alpha channel, or a tRNS chunk before the image data).
const png = (f) => {
  const b = readFileSync(f), chunks = [];
  for (let i = 8; i + 8 <= b.length && chunks.at(-1) !== 'IDAT'; i += 12 + b.readUInt32BE(i)) chunks.push(b.toString('latin1', i + 4, i + 8));
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), alpha: [4, 6].includes(b[25]) || chunks.includes('tRNS') };
};
const ICONS = IOS + 'Destello/Assets.xcassets/AppIcon.appiconset/';
const icons = JSON.parse(readFileSync(ICONS + 'Contents.json', 'utf8')).images.map((i) => ({ look: i.appearances?.[0]?.value ?? 'light', ...(existsSync(ICONS + i.filename) ? png(ICONS + i.filename) : {}) }));
ok(icons.map((i) => i.look).join() === 'light,dark,tinted' && icons.every((i) => i.w === 1024 && i.h === 1024), 'the app icon in light, dark and tinted, each 1024 × 1024');
ok(icons[0].alpha === false, 'the store icon has no transparency (App Store Connect refuses one)');
// Screenshots: the six screens at the sizes App Store Connect takes for these iPhones (the iPhone Duo's inner display
// held wide), opaque, for listed locales.
const SHOTS = new URL('../fastlane/screenshots/', import.meta.url).pathname, SIZES = { medium: [1206, 2622], large: [1320, 2868], duo: [2853, 2007] };
const SCREENS = Object.keys(SIZES).flatMap((s) => ['1-home', '2-recipe', '3-steps', '4-now', '5-saved', '6-settings'].map((n) => `${s}-${n}.png`)).sort();
for (const l of readdirSync(SHOTS, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)) {
  const files = readdirSync(SHOTS + l).sort();
  ok(STORE.includes(l) && files.join() === SCREENS.join() && files.every((f) => { const { w, h, alpha } = png(SHOTS + l + '/' + f), [W, H] = SIZES[f.split('-')[0]]; return w === W && h === H && !alpha; }), `${l} screenshots: six screens at 1206 × 2622, at 1320 × 2868 and for the iPhone Duo at 2853 × 2007, opaque`);
}
// What only the developer can fill in (APPSTORE.md, step 1) is listed, not failed.
const LEFT = [['COPYRIGHT_HOLDER', 'fastlane/metadata/copyright.txt'], ['CONTACT_EMAIL', 'site/privacy.html'], ['CONTACT_EMAIL', 'site/support.html']].filter(([k, f]) => readFileSync(new URL('../' + f, import.meta.url), 'utf8').includes(k)).map(([k, f]) => `${k} in ${f}`);
if (['first_name', 'last_name', 'phone_number', 'email_address'].some((f) => !readFileSync(new URL(`review_information/${f}.txt`, META), 'utf8').trim())) LEFT.push('the review contact in fastlane/metadata/review_information/');
if (LEFT.length) console.log(`App Store: before you submit, fill in ${LEFT.join('; ')} (APPSTORE.md, step 1)`);

// ---- browser checks ------------------------------------------------------
const require = createRequire(execSync('npm root -g').toString().trim() + '/');
const { chromium } = require('playwright');
const dist = new URL('../dist/', import.meta.url).pathname;
const shots = process.argv[2] || new URL('../qa/', import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// app.html is served inside the same skeleton claude.ai wraps it in (charset, phone viewport, small reset).
const SKELETON = ['<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  '<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style></head><body>', '</body></html>'];
const server = http.createServer(async (q, s) => {
  const p = join(dist, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
  try {
    let b = await readFile(p);
    if (p.endsWith('app.html')) b = SKELETON[0] + SKELETON[1] + b + SKELETON[2];
    s.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); s.end(b);
  } catch { s.writeHead(404); s.end(); }
}).listen(0);
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
// Every context except the first-visit test has already answered "Which iPhone?" (iPhone 17 Pro).
const phone = async (w, h, { fresh, ...extra } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, ...extra });
  if (!fresh) await ctx.addInitScript(() => { if (localStorage.getItem('sr.dev') == null) localStorage.setItem('sr.dev', '"17p"'); });
  return ctx;
};
const count = (page) => page.locator('.card[data-id]').count();
// Closes the editor and the recipe it goes back to (closed without saving, it reopens the recipe it came from).
const closeAll = (page) => page.evaluate(() => new Promise((done) => {
  document.querySelector('#edit').close();
  let n = 0; const tick = () => { const s = document.querySelector('#sheet'); if (s.open) { s.close(); done(); } else if (++n > 20) done(); else setTimeout(tick, 25); };
  setTimeout(tick, 25); // the recipe reopens a moment after the editor closes, if it came from one
}));
const nb = (x) => x.replace(/\u00a0/g, ' '); // numbers keep their units with no-break spaces
const steps = async (page) => (await page.locator('#sheet .check li label').allTextContents()).map(nb);
const text = async (page, sel) => nb(await page.textContent(sel));
// Closed once the sheet's close event has also taken its address out of the URL (else a hash set next can be undone).
const close = async (page) => { await page.click('#sheet [data-close]'); await page.waitForSelector('#sheet:not([open])', { state: 'attached' }); await page.waitForFunction(() => !location.hash, null, { timeout: 2000 }).catch(() => {}); };
const choose = async (page, dev) => { await page.click('.lede [data-phone]'); await page.click(`#phones [data-dev="${dev}"]`); };
const byId = (id) => RECIPES.find((r) => r.id === id);
// The recipes a phone lists: what its hardware can make (need flags; macro, Dual Capture, a Center Stage selfie).
const canOn = (r, dev) => { const d = DEVICES.find((x) => x.id === dev); return r.need.every((n) => NEED[n](d)) && !(r.s.macro && !d.macro) && !(r.s.dual && !d.dual) && !(r.s.mode === 'Selfie' && !d.cs)
  && !(d.ppl && r.s.mode === 'Portrait' && !r.subject.some((k) => k === 'people' || k === 'kids')); };
// The listings promise no more recipes than any model lists: 60+ (each iPhone lists between the fewest and all of them).
{
  const fewest = Math.min(...DEVICES.map((d) => RECIPES.filter((r) => canOn(r, d.id)).length));
  ok(fewest >= 60 && STORE.every((l) => ['description', 'promotional_text'].every((f) => meta(l, f).includes('60') && !meta(l, f).includes(COUNT))), `all ${STORE.length} listings say 60+ recipes, not ${COUNT}: each iPhone lists ${fewest} to ${COUNT}`);
  ok(STORE.every((l) => DEVICES.every((d) => meta(l, 'description').includes(d.name))), `all ${STORE.length} listings name every iPhone the app knows`);
}
const shown = (dev) => RECIPES.filter((r) => canOn(r, dev)).length;

// ---- the main walk-through -------------------------------------------------
{
  const ctx = await phone(402, 874), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  const n0 = await count(page);
  ok(n0 === shown('17p'), `renders all ${n0} recipes iPhone 17 Pro can make`);
  ok((await page.textContent('.lede')).startsWith('Step-by-step camera settings for your iPhone 17 Pro'), 'one line says what the app does, for which iPhone');
  ok((await page.locator('#phones[open]').count()) === 0, 'no phone question once it was answered');
  // Two questions; every choice is visible without sideways scrolling
  ok((await page.locator('.ask').allTextContents()).join('|') === 'What are you shooting?|When?', 'home asks What and When');
  ok(await page.$$eval('#filters .chip', (els) => els.every((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })), 'every choice is on screen (the rows wrap)');
  ok((await page.locator('#filters .chip').count()) === 1 + 11 + 5, '“Made for my iPhone”, eleven subjects, Now and four times of day');
  await page.click('[data-special]');
  const sp = await page.locator('.card[data-id]').evaluateAll((els) => els.map((e) => e.dataset.id));
  ok(sp.length > 0 && sp.length === RECIPES.filter((r) => r.need.length && canOn(r, '17p')).length && sp.every((id) => byId(id).need.length), `“Made for my iPhone” lists the ${sp.length} recipes made around iPhone 17 Pro’s hardware`);
  await page.click('[data-special]');
  await page.click('.chip[data-k="night"]');
  const n1 = await count(page);
  ok(n1 > 0 && n1 < n0, `Night narrows to ${n1}`);
  await page.reload();
  ok((await page.locator('.chip[data-k="night"][aria-pressed="true"]').count()) === 1 && (await count(page)) === n1, 'a reload keeps the choice');
  ok((await page.locator('.card').evaluateAll((els) => els.map((e) => e.dataset.id))).every((id) => byId(id).time.includes('night')), 'every Night result is tagged night');
  await page.click('.chip[data-k="people"]');
  const n2 = await count(page);
  ok(n2 > 0 && n2 < n1, `Night + People narrows to ${n2}`);
  await page.click('.chip[data-k="day"]');
  ok((await page.locator('.chip[data-g="time"][aria-pressed="true"]').allTextContents()).join() === 'Daytime', 'one choice per question: Daytime replaces Night');
  await page.click('.chip[data-k="day"]');
  ok((await page.locator('.chip[data-g="time"][aria-pressed="true"]').count()) === 0, 'tapping the chosen button again clears it');
  await page.click('#clear');
  ok((await count(page)) === n0 && (await page.locator('#filters [aria-pressed="true"]').count()) === 0, 'Clear restores all');
  ok(await page.$$eval('#filters .chip', (els) => els.every((c) => c.getBoundingClientRect().height >= 43.99)), 'choices are at least 44 pt tall');

  // The phone: from the header line, then the recipe adapts
  await choose(page, 'air');
  ok((await page.textContent('.lede .phone')) === 'iPhone Air' && (await page.locator('#phones[open]').count()) === 0, 'choosing iPhone Air closes the list and names it');
  await page.locator('.card[data-id="neon-signs"]').click();
  ok((await page.locator('#sheet[open]').count()) === 1, 'sheet opens');
  ok((await page.locator('#sheet .notes li').count()) >= 1 && (await steps(page)).some((x) => x.includes('Tap 2x.')), 'Air: the 4x recipe uses 2x, with a note');
  await close(page);
  ok((await page.locator('#sheet[open]').count()) === 0, 'sheet closes');
  await choose(page, '18p');
  ok((await count(page)) === shown('18p') && (await page.locator('.card[data-id="panning-blur"]').count()) === 1, '18 Pro lists the recipes made for its shutter, aperture and Texture');
  await page.locator('.card[data-id="summer-film-roll"]').click();
  ok((await steps(page)).some((x) => x === 'Tap Lens Aperture and choose f/4.'), '18 Pro: aperture step on the Main camera, named Lens Aperture as in the Camera');
  await close(page);
  await page.locator('.card[data-id="starry-sky"]').click();
  let st = await steps(page);
  ok(!st.some((x) => x.includes('Aperture')), '18 Pro: no aperture step on the Ultra Wide (0.5x)');
  ok(st[0] === 'Open Camera and choose Photo.' && st.filter((x) => x.includes('Tap the six dots at the bottom right')).length === 1, 'steps start in the Camera app and open Camera Controls once');
  ok(await page.$eval('.check label span', (e) => getComputedStyle(e, '::before').content === 'counter(step) ". "'), 'steps are numbered');
  ok(!st.some((x) => /Exposure and set it to ±/.test(x)), 'no step sets a value that does not change');
  ok((await page.textContent('#sheet .setup summary')) === 'Before you start: do this once in the Settings app' && !(await page.getAttribute('#sheet .setup', 'open')), 'one-time Settings switches wait, folded, before the steps');
  await page.click('#sheet .setup summary');
  ok((await page.textContent('#sheet .setup ol')).includes('Settings › Camera › Formats'), 'the folded list names the Settings path');
  await page.locator('#sheet .why summary').first().click();
  ok((await page.locator('#sheet .why[open] p').first().textContent()).length > 20, '“Why?” explains a step in one sentence');
  ok(await page.$$eval('.check label', (els) => els.every((e) => e.getBoundingClientRect().height >= 43.99)), 'checklist rows are 44 pt tall');
  const boxes = page.locator('.check input');
  ok((await text(page, '#done')) === 'Do each step in the Camera app, then check it off here.' && (await page.getAttribute('#done', 'aria-live')) === 'polite', 'before any step was ever checked, the line says how the checklist works');
  await boxes.nth(0).check(); await boxes.nth(1).check();
  ok((await page.textContent('#done')) === `2 of ${await boxes.count()} done`, 'steps tick off with a progress count');
  await page.click('[data-act="save"]');
  ok(await boxes.nth(1).isChecked() && (await page.getAttribute('[data-act="save"]', 'aria-pressed')) === 'true', 'Save (at the top) keeps ticked steps');
  await page.click('[data-act="save"]');
  await page.reload(); await page.waitForSelector('#sheet[open]');
  ok((await page.locator('.check input').nth(1).isChecked()) && (await text(page, '#done')).startsWith('2 of'), 'a reload (back from the Camera app) keeps the open recipe and its ticked steps');
  for (const b of await page.locator('.check input').all()) await b.check();
  ok((await text(page, '#done')) === 'All set: you’re ready to shoot.', 'with every step checked, the line says All set');
  await page.waitForSelector('#sheet[open] #toast:not(:empty)');
  ok(await page.evaluate(() => { const el = document.querySelector('#sheet[open] #toast:not(:empty)'), b = el?.getBoundingClientRect(); return !!b && el.textContent.includes('All set') && b.top >= 0 && b.bottom <= innerHeight && document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('#toast') === el; }), 'and a toast says so in the recipe, in view and on top');
  // Scrolled to the end while it shows: when it goes, nothing moves under the finger.
  const room = () => page.evaluate(() => { const s = document.querySelector('#sheet'); return [s.scrollHeight, s.scrollTop, s.getBoundingClientRect().top]; });
  await page.evaluate(() => { const s = document.querySelector('#sheet'); s.scrollTop = s.scrollHeight; });
  const withMsg = await room();
  await page.waitForSelector('#sheet[open] #toast:empty', { state: 'attached', timeout: 5000 });
  const afterMsg = await room();
  ok(withMsg.every((v, i) => Math.abs(v - afterMsg[i]) < 1), 'the toast takes no room in the recipe: nothing moves when it goes');
  await page.locator('.check input').first().uncheck();
  ok(/^\d+ of \d+ done$/.test(await text(page, '#done')), 'unchecking one goes back to the count');
  await close(page);
  ok(await page.waitForFunction(() => !location.hash, null, { timeout: 2000 }).then(() => true, () => false), 'closing the recipe takes it out of the address');
  await page.locator('.card[data-id="starry-sky"]').click(); await page.waitForSelector('#sheet[open]');
  const nBoxes = await page.locator('.check input').count();
  ok((await text(page, '#done')) === `${nBoxes - 1} of ${nBoxes} done` && !(await page.locator('.check input').first().isChecked()), 'reopening the recipe keeps its ticks (closing it by accident loses nothing)');
  await close(page);
  await page.evaluate(() => { const all = JSON.parse(localStorage.getItem('sr.ticks')); for (const v of Object.values(all)) v.at -= 4 * 3600e3; localStorage.setItem('sr.ticks', JSON.stringify(all)); });
  await page.locator('.card[data-id="starry-sky"]').click(); await page.waitForSelector('#sheet[open]');
  ok(!(await page.locator('.check input:checked').count()), 'three hours later the recipe starts fresh');
  await close(page);

  // Steps say only what changes, and put a style back afterwards
  await choose(page, '17p');
  await page.locator('.card[data-id="plain-daylight"]').click();
  st = await steps(page);
  ok(!st.some((x) => /Flash|Timer|Night|HEIF/.test(x)) && !(await page.locator('#sheet .setup').count()), 'a daylight recipe has no flash, timer, Night mode or format steps, and no Settings trip');
  ok((await text(page, '#sheet .after')).includes('set Styles back to Standard') && !st.at(-1).includes('Standard'), 'a recipe with a style ends with a plain line putting Standard back, not a step to tick');
  await close(page);
  await page.locator('.card[data-id="birthday-candles"]').click();
  ok((await steps(page)).some((x) => x.includes('Tap Flash and choose Off')), 'in dim light the steps turn the automatic flash off');
  await close(page);
  await page.locator('.card[data-id="golden-glow"]').click();
  ok((await steps(page)).some((x) => x === 'Tap Live and choose On.'), 'Live is checked, never toggled blindly');
  await close(page);
  await page.locator('.card[data-id="light-trails"]').click();
  st = await steps(page);
  ok(st.some((x) => x === 'Tap Live and choose On.') && st.some((x) => x.includes('Night mode')) && !st.some((x) => x.includes('RAW')), 'Light Trails: a Live Photo with Night mode off, for Long Exposure');
  await close(page);
  await page.locator('.card[data-id="disposable-flash"]').click();
  st = await steps(page);
  ok(st.some((x) => x.includes('Flash and choose On')) && !st.some((x) => x.includes('Night mode')), 'with the flash on there is no Night mode step');
  await close(page);
  await page.locator('.card[data-id="studio-headshot"]').click();
  ok((await page.textContent('#sheet .notes')).includes('Portrait mode on iPhone 17 Pro has no Night mode') && (await page.textContent('#sheet .notes')).includes('Texture is only on iPhone 18 Pro and iPhone Duo, so photos on iPhone 17 Pro come out without it'), 'iPhone 17 Pro: no Night mode portraits any more (Apple lists the 12 Pro to 16 Pro models), and the Texture note names only Texture');
  await close(page);
  await page.locator('.card[data-id="things-on-a-table"]').click();
  ok((await steps(page)).some((x) => x === 'Drag the Palette slider under the pad to 80.') && !(await steps(page)).some((x) => x.includes('Tone 0 and Color 0')), 'fine-tuning names only what moves');
  await close(page);

  // Verified camera rules on other phones
  await choose(page, '17');
  await page.locator('.card[data-id="faded-film-35"]').click();
  ok((await text(page, '#sheet .notes')) === 'On iPhone 17For the 35 mm look, crop the photo a little in Photos.', '17: 35 mm not asserted; the note says what to do instead');
  await close(page);
  await page.evaluate(() => (location.hash = 'storm-clouds-raw')); await page.waitForSelector('#sheet[open]'); // a RAW recipe it does not list, from a link
  ok((await page.locator('#sheet .notes li').count()) === 1 && (await text(page, '#sheet .notes')).includes('HEIF Max (48 MP)'), '17: no ProRAW gives one clear format note, with the size its 48 MP Ultra Wide saves');
  await close(page);
  await page.locator('.card[data-id="studio-headshot"]').click();
  ok((await page.textContent('#sheet .notes')).includes('Portrait mode on iPhone 17 has no Night mode'), '17: no Night mode portraits, so it says so, naming the phone');
  await close(page);
  await choose(page, 'air');
  await page.locator('.card[data-id="faded-film-35"]').click();
  ok((await steps(page)).some((x) => x.includes('Tap 1x until it shows 1.4x.')), 'Air: 35 mm is 1.4x');
  await close(page);
  await choose(page, '17e');
  ok((await count(page)) === shown('17e') && !(await page.locator('.card[data-id="travel-dual-capture"], .card[data-id="forest-macro"], .card[data-id="group-selfie"], .card[data-id="moon-up-close"]').count()) && !(await page.locator('[data-special]').count()), '17e: recipes it cannot make are left out, and it has no “Made for my iPhone” choice');
  await page.locator('.card[data-id="faded-film-35"]').click();
  ok((await page.textContent('#sheet .notes')).includes('earlier Photographic Styles'), '17e: says when its earlier styles cannot make the look');
  await close(page);
  await page.locator('.card[data-id="golden-glow"]').click();
  st = await steps(page);
  ok(st.some((x) => x.includes('Tap Styles and choose Warm.')) && !st.some((x) => x.includes('Tone')), '17e: Amber becomes the earlier Warm style, with no Tone/Color numbers');
  await close(page);
  await page.locator('.card[data-id="noir-rain"]').click();
  ok((await page.textContent('#sheet .notes')).includes('Mono or Noir') && (await steps(page)).some((x) => x.includes('choose Rich Contrast')), '17e: black and white points to the Photos filters');
  await close(page);
  await choose(page, '18p');
  await page.reload();
  ok((await page.textContent('.lede .phone')) === 'iPhone 18 Pro', 'the phone is remembered after reload');

  // Saved: starred recipes and your own, never filtered
  await page.locator('.card[data-id="golden-glow"]').click();
  await page.click('[data-act="save"]');
  await close(page);
  ok((await page.locator('.card[data-id="golden-glow"] .star').count()) === 1, 'a saved recipe shows a star');
  await page.click('.chip[data-k="night"]');
  await page.click('[data-tab="saved"]');
  ok((await count(page)) === 1 && !(await page.locator('#filters').isVisible()) && (await page.isVisible('#list-title')), 'Saved lists it, with no filters (Night is still chosen on Recipes)');

  // Make my version: a short form, the rest folded away
  await page.click('[data-tab="recipes"]');
  await page.click('#clear');
  await page.locator('.card[data-id="golden-glow"]').click();
  await page.click('[data-act="copy"]');
  ok((await page.locator('#edit[open]').count()) === 1 && (await page.textContent('#edit-title')) === 'My version', 'editor opens from Make my version');
  ok(!(await page.getAttribute('#form .more', 'open')) && !(await page.locator('#form [name="lock"]').isVisible()), 'rare settings wait under More settings');
  ok((await page.locator('#form [name="zoom"] option').allTextContents()).join(' ') === '0.5x 1x 1.2x 1.5x 2x 4x 8x', 'lens list is this phone’s');
  await page.fill('#form [name="name"]', '<img src=x onerror=alert(1)> Glow');
  await page.selectOption('#form [name="timer"]', '10');
  await page.selectOption('#form [name="mode"]', 'Portrait');
  ok(await page.locator('#form [name="depth"]').isVisible(), 'Portrait shows depth');
  await page.click('#form .more summary');
  ok(await page.locator('#form [name="tex"]').isVisible() && !(await page.locator('#form [name="live"]').isVisible()), '18 Pro: Texture under More settings; Portrait hides Live');
  await page.click('#edit [type="submit"]');
  ok((await page.locator('#sheet[open] h2').textContent()).endsWith('Glow') && (await steps(page)).some((x) => x.includes('choose 10s')), 'my version opens after saving, with its own steps');
  ok((await page.locator('#sheet img, #list img').count()) === 0, 'user text is escaped');
  await close(page);
  ok((await count(page)) === 2 && (await page.getAttribute('[data-tab="saved"]', 'aria-current')) === 'page' && (await page.locator('.card .tag').first().textContent()) === 'Mine', 'Saved shows my version, marked Mine');
  await page.locator('.card[data-id]').first().click();
  await page.click('[data-act="edit"]');
  await page.fill('#form [name="name"]', '');
  await page.click('#edit [type="submit"]');
  ok((await page.locator('#edit[open]').count()) === 1, 'empty name blocks save');
  ok((await text(page, '#name-err')) === 'Give the recipe a name.' && (await page.getAttribute('#form [name="name"]', 'aria-invalid')) === 'true' && (await page.evaluate(() => document.activeElement?.name)) === 'name', 'and says so under the field, which has the focus');
  await page.fill('#form [name="name"]', 'Glow');
  ok(!(await text(page, '#name-err')) && !(await page.getAttribute('#form [name="name"]', 'aria-invalid')), 'the message goes once a name is typed');
  await page.click('#edit [data-close]'); await page.waitForSelector('#edit #toast:not(:empty)');
  ok((await page.locator('#edit[open]').count()) === 1 && (await text(page, '#toast > span')) === 'Discard your changes?', 'an edited form asks before X closes it');
  await page.click('#toast button');
  await page.waitForSelector('#sheet[open]');
  ok(!(await page.locator('#edit[open]').count()) && (await page.textContent('#sheet h2')).endsWith('Glow'), 'Discard in the message closes it, back in the recipe it was opened from');
  await page.click('[data-act="edit"]'); await page.fill('#form [name="name"]', 'Glow 2');
  await page.keyboard.press('Escape'); await page.waitForSelector('#edit #toast:not(:empty)');
  ok((await page.locator('#edit[open]').count()) === 1 && (await text(page, '#toast > span')) === 'Discard your changes?', 'and before Escape does');
  await page.keyboard.press('Escape');
  await page.reload();
  ok((await page.getAttribute('[data-tab="recipes"]', 'aria-current')) === 'page' && (await page.locator('#filters [aria-pressed="true"]').count()) === 0, 'each visit starts on Recipes with nothing chosen');
  await page.click('[data-tab="saved"]');
  ok((await count(page)) === 2, 'Saved and my version persist after reload');
  await page.locator('.card[data-id]').first().click();
  await page.click('[data-act="del"]');
  ok((await count(page)) === 1, 'one tap deletes my version');
  await page.waitForSelector('#toast button');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('#toast button')), 'Undo has the focus, one tap or key away');
  await page.click('#toast button');
  ok((await count(page)) === 2, 'Undo brings it back');
  await page.locator('.card[data-id]').first().click();
  await page.click('[data-act="del"]');
  await page.click('[data-tab="recipes"]');

  // Pull a sheet down to close it; the editor only from its header
  await page.locator('.card[data-id="golden-glow"]').click();
  const pull = (dy) => page.evaluate((dy) => {
    const d = document.querySelector('#sheet'), fire = (type, y) => d.dispatchEvent(new TouchEvent(type, {
      bubbles: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: d, clientX: 200, clientY: y })] }));
    fire('touchstart', 300); fire('touchmove', 300 + dy); fire('touchend', 300 + dy);
  }, dy);
  await pull(40);
  ok((await page.locator('#sheet[open]').count()) === 1, 'a small pull keeps the sheet open');
  await pull(160);
  ok((await page.locator('#sheet[open]').count()) === 0, 'pulling down closes the sheet');
  await page.locator('.card[data-id="golden-glow"]').click();
  await page.click('[data-act="copy"]');
  const pullForm = (y) => page.evaluate((y) => {
    const d = document.querySelector('#edit'), top = d.getBoundingClientRect().top, fire = (type, cy) => d.dispatchEvent(new TouchEvent(type, {
      bubbles: true, touches: type === 'touchend' ? [] : [new Touch({ identifier: 1, target: d, clientX: 200, clientY: top + cy })] }));
    fire('touchstart', y); fire('touchmove', y + 160); fire('touchend', y + 160);
  }, y);
  await pullForm(300);
  ok((await page.locator('#edit[open]').count()) === 1, 'pulling inside the editor does not discard it');
  await pullForm(30); await page.waitForSelector('#sheet[open]');
  ok((await page.locator('#edit[open]').count()) === 0, 'pulling the editor header closes it, back in the recipe');
  await close(page);

  // Touch targets of 44 pt: Save in the editor's header and the About links
  await page.locator('.card[data-id]').first().click(); await page.click('[data-act="copy"]');
  ok(await page.$eval('#edit [type="submit"]', (b) => b.getBoundingClientRect().height >= 43.99), 'Save in the editor is 44 pt tall');
  await page.click('#edit [data-close]'); await page.waitForSelector('#sheet[open]'); await close(page);
  await page.click('[data-tab="settings"]');
  ok(await page.$$eval('.fine a', (as) => as.every((x) => x.getBoundingClientRect().height >= 43.99)), 'the About links are 44 pt tall');
  await page.click('[data-tab="recipes"]');
  await page.reload(); await page.waitForSelector('#list .card'); // a fresh page: the keyboard starts at the top
  await page.keyboard.press('Tab');
  ok(await page.evaluate(() => { const b = document.activeElement, r = b?.getBoundingClientRect(); return b?.id === 'skip' && r.width > 100 && r.height >= 43.99 && r.top >= 0; }), 'the keyboard’s first stop is Skip to the recipes, seen while it has the focus');
  await page.keyboard.press('Enter');
  ok(await page.evaluate(() => { const b = document.activeElement, r = b.getBoundingClientRect(); return b === document.querySelector('#list .card .open') && r.bottom < document.querySelector('.tabs').getBoundingClientRect().top; }), 'and it lands on the first recipe, past the search and the questions, clear of the navigation bar');
  ok(await page.$eval('#skip', (b) => b.getBoundingClientRect().width <= 1), 'away from it, it is out of sight');
  await page.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });

  // Navigation: one floating glass capsule with three evenly spaced entries
  const dock = await page.$eval('.tabs', (d) => {
    const r = d.getBoundingClientRect(), cs = getComputedStyle(d), w = [...d.children].map((b) => Math.round(b.getBoundingClientRect().width));
    return { b: innerHeight - r.bottom, l: r.left, r: innerWidth - r.right, round: parseFloat(cs.borderTopLeftRadius) >= r.height / 2, blur: /blur/.test(cs.backdropFilter || cs.webkitBackdropFilter), n: w.length, even: Math.max(...w) - Math.min(...w) <= 1 };
  });
  ok(dock.b >= 12 && dock.l >= 16 && dock.r >= 16 && dock.round && dock.blur && dock.n === 4 && dock.even, 'navigation is one floating, rounded, blurred capsule with four even entries: ' + JSON.stringify(dock));
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  ok(await page.evaluate(() => [...document.querySelectorAll('.card')].at(-1).getBoundingClientRect().bottom <= document.querySelector('.tabs').getBoundingClientRect().top), 'the last recipe scrolls clear of the navigation bar');

  // Settings: My iPhone, Appearance System → Light → Dark, remembered; System follows the phone again
  const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.click('[data-tab="settings"]');
  ok((await page.locator('#settings').isVisible()) && !(await page.locator('#list').isVisible()) && (await page.getAttribute('[data-tab="settings"]', 'aria-current')) === 'page', 'Settings entry shows the settings page');
  ok((await page.textContent('#phone-name')) === 'iPhone 18 Pro', 'Settings names my iPhone');
  await page.click('#settings [data-phone]');
  ok((await page.locator('#phones[open]').count()) === 1, 'My iPhone opens the phone list');
  await page.click('#phones [data-close]');
  ok((await page.getAttribute('[data-look="system"]', 'aria-pressed')) === 'true', 'appearance starts at System');
  await page.click('[data-look="light"]');
  ok((await page.getAttribute('[data-look="light"]', 'aria-pressed')) === 'true' && (await bg()) === 'rgb(242, 243, 245)', 'Light chosen');
  await page.click('[data-look="dark"]');
  ok((await bg()) === 'rgb(11, 12, 15)', 'Dark overrides a light phone setting');
  await page.reload();
  ok((await bg()) === 'rgb(11, 12, 15)' && (await page.locator('#list').isVisible()), 'Dark is remembered after reload; the app reopens on the recipes');
  await page.click('[data-tab="settings"]');
  await page.click('[data-look="system"]');
  ok((await bg()) === 'rgb(242, 243, 245)', 'System follows the phone again');
  ok((await page.textContent('#ver')) === 'Version 0.1.', 'Settings shows version 0.1');
  await page.click('[data-tab="recipes"]');

  // Search: from the start of words, names first
  await page.fill('#q', 'petal');
  ok((await count(page)) === 1 && (await page.locator('.card[data-id="garden-flowers"]').count()) === 1, 'search finds by note text');
  await page.fill('#q', 'cafe');
  ok((await page.locator('.card[data-id="cafe-table"]').count()) === 1, 'search ignores accents');
  await page.fill('#q', 'pet');
  ok((await page.locator('.card[data-id="cafe-table"]').count()) === 0 && (await count(page)) > 0, '“pet” finds pets, not “appetizing”');
  await page.fill('#q', 'ski');
  ok((await page.locator('.card[data-id]').first().getAttribute('data-id')) === 'ski-action', 'a name match comes first');
  await page.fill('#q', 'grandson');
  ok((await page.locator('.card[data-id="birthday-candles"]').count()) === 1, 'everyday words find recipes: “grandson” finds Kids');
  await page.fill('#q', 'dinner');
  ok((await count(page)) > 0 && (await page.locator('.card[data-id]').evaluateAll((els) => els.map((e) => e.dataset.id))).every((id) => byId(id).subject.includes('food')), '“dinner” finds food');
  await page.fill('#q', 'garden');
  ok((await page.locator('.card[data-id]').first().getAttribute('data-id')) === 'garden-flowers', '“garden” finds Garden Flowers first');
  await page.fill('#q', 'slow motion');
  ok((await count(page)) > 0 && (await page.locator('.card[data-id]').evaluateAll((els) => els.map((e) => e.dataset.id))).every((id) => byId(id).s.mode === 'Slo-mo'), 'mode words find recipes: “slow motion”');
  await page.fill('#q', '');
  await page.click('.chip[data-k="day"]');
  await page.fill('#q', 'stars');
  ok((await page.locator('#filters .chip').count()) === 0 && (await page.locator('.card[data-id="starry-sky"]').count()) === 1, 'typing searches every recipe: the choices step aside and are cleared');
  await page.fill('#q', '');
  ok((await page.locator('#filters .chip').count()) > 0 && (await page.locator('#filters [aria-pressed="true"]').count()) === 0, 'an empty search brings the choices back, none chosen');
  await page.click('.chip[data-k="action"]'); const nAction = await count(page);
  await page.click('.chip[data-k="blue"]', { force: true });
  ok(nAction > 0 && (await count(page)) === nAction && (await page.locator('.chip[data-k="blue"]').getAttribute('aria-disabled')) === 'true', 'a choice that would show no recipe is dimmed for VoiceOver too, and a tap on it changes nothing');
  ok((await page.$eval('.chip[data-k="blue"]', (c) => getComputedStyle(c).borderTopStyle)) === 'dashed' && (await text(page, '#toast > span')) === `No recipe fits ${(await text(page, '.chip[data-k="blue"]')).trim()} with what you chose.`, 'it is drawn as an outline, not only in a lighter colour, and the tap says which choice has nothing');
  await page.click('#clear');
  await page.fill('#q', 'kids playing');
  ok((await page.locator('.card[data-id="playground-burst"]').count()) === 1 && (await count(page)) < n0, 'two words find the recipes that have either, when none has both');
  await page.fill('#q', 'my dogs');
  ok((await page.locator('.card[data-id]').first().getAttribute('data-id')) === 'dog-run', '“my dogs” skips the filler word, takes the plural as singular, and puts Dog Run first');
  await page.fill('#q', 'xyzzy');
  ok((await count(page)) === 0 && (await page.textContent('.empty')).includes('family, garden or birthday'), 'no match suggests words to try');
  await page.fill('#q', '');

  // Best match first: explicit Night recipes before ones that suit any time
  await page.click('.chip[data-k="night"]');
  const order = await page.locator('.card[data-id]').evaluateAll((els) => els.map((e) => e.dataset.id));
  const tagged = order.map((id) => byId(id).time.length === 1);
  ok(tagged.indexOf(false) === -1 || tagged.lastIndexOf(true) < tagged.indexOf(false), 'the most specific matches are listed first');
  await page.click('#clear');

  // Now without location: the time zone's city, said as "about"
  await page.click('[data-now]');
  await page.waitForFunction(() => document.querySelector('#sun')?.textContent);
  ok((await page.getAttribute('[data-now]', 'aria-pressed')) === 'true' && !(await page.locator('.chip[data-g="time"][aria-pressed="true"]').count()) && (await page.locator('.chip[data-g="time"].lit').count()) === 1, 'Now picks the time of day: only Now is pressed, the light it found is ringed');
  ok(/^It’s .+ about /.test(await page.textContent('#sun')), 'without location the sentence says “about”: ' + (await page.textContent('#sun')));
  const sunNode = await page.$('#sun');
  await page.click('[data-now]');
  ok((await page.locator('#filters [aria-pressed="true"]').count()) === 0 && !(await page.isVisible('#sun')), 'Now again turns it off');
  ok(await sunNode.evaluate((el) => el.isConnected), 'the Now sentence is one live line that stays in the page (VoiceOver hears it change)');
  await page.click('[data-now]'); await page.waitForSelector('.chip.lit');
  const litK = await page.getAttribute('.chip.lit', 'data-k');
  await page.click('.chip.lit');
  ok((await page.getAttribute(`.chip[data-k="${litK}"]`, 'aria-pressed')) === 'true' && (await page.getAttribute('[data-now]', 'aria-pressed')) === 'false' && !(await page.locator('.chip.lit').count()), 'tapping the ringed light makes it the choice, in place of Now');
  await page.click('#clear');
  ok(await page.evaluate(() => !!document.querySelector('meta[http-equiv="Content-Security-Policy"]')), 'installed app sets a Content Security Policy');
  ok(errors.length === 0, 'no console errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// First visit: "Which iPhone do you have?", answered once.
{
  const ctx = await phone(390, 844, { fresh: true }), page = await ctx.newPage();
  await page.goto(url);
  ok((await page.locator('#phones[open]').count()) === 1 && (await page.locator('#phones .opt').count()) === DEVICES.length && !(await page.locator('#phones [aria-pressed="true"]').count()), 'first visit asks which iPhone, listing every model, none chosen yet');
  ok((await page.textContent('#phones .hint')).includes('Settings › General › About'), 'it says where to look');
  ok(await page.$$eval('#phones .opt', (els) => els.every((e) => e.getBoundingClientRect().height >= 43.99)), 'models are big buttons');
  ok(await page.$eval('#phones .sb', (sb) => sb.querySelector('#phone-list').compareDocumentPosition(sb.querySelector('.hint')) & Node.DOCUMENT_POSITION_FOLLOWING), 'the phones come first, the help below them');
  await page.click('#phones [data-dev="17e"]');
  ok((await page.textContent('.lede .phone')) === 'iPhone 17e', 'the answer is used');
  await page.reload();
  ok((await page.locator('#phones[open]').count()) === 0 && (await page.textContent('.lede .phone')) === 'iPhone 17e', 'and remembered: not asked again');
  await ctx.close();
}
{
  const ctx = await phone(402, 874, { fresh: true }), page = await ctx.newPage();
  await page.goto(url + '#starry-sky');
  ok((await page.locator('#phones[open]').count()) === 1, 'a first visit by link asks the phone first');
  await page.click('#phones [data-close]');
  ok((await page.locator('#sheet[open] h2').textContent()) === 'Starry Sky', 'then opens the linked recipe');
  await page.reload();
  ok((await page.locator('#phones[open]').count()) === 1, 'closing the question without an answer asks again next visit');
  await page.click('#phones [data-close]'); await page.waitForSelector('#toast:not(:empty)');
  ok((await text(page, '#toast > span')) === 'Steps are for iPhone 17 Pro until you choose your iPhone.', 'and it says which iPhone the steps are for meanwhile');
  await page.click('#toast button');
  ok((await page.locator('#phones[open]').count()) === 1, 'its Choose button asks again');
  await ctx.close();
}

// Every recipe's sheet reads cleanly on every phone (one page per phone, in parallel).
await Promise.all(DEVICES.map(async ({ id: dev }) => {
  // Reduced motion: seven pages open 64 sheets each in parallel, so no click may land mid-animation.
  const ctx = await phone(402, 874, { reducedMotion: 'reduce' }), page = await ctx.newPage();
  await page.addInitScript((d) => localStorage.setItem('sr.dev', JSON.stringify(d)), dev);
  await page.goto(url);
  for (const r of RECIPES) {
    await page.evaluate((id) => (location.hash = id), r.id);
    await page.waitForSelector('#sheet[open]');
    const t = await page.locator('#sheet-body').textContent(), n = await page.locator('#sheet .check li').count();
    ok(!/undefined|NaN|null|\[object|\{\w+\}/.test(t) && n >= 1, `${dev} ${r.id}: sheet text is clean, with steps`);
    await close(page);
  }
  await ctx.close();
}));

// Now at a fixed time, placed by the phone's time zone (no location request): London, midsummer.
{
  const ctx = await phone(402, 874, { timezoneId: 'Europe/London', locale: 'en-GB' }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-06-21T12:00:00Z'));
  await page.goto(url);
  await page.click('[data-now]');
  await page.waitForFunction(() => document.querySelector('#sun')?.textContent);
  ok((await page.locator('.chip[data-g="time"].lit').getAttribute('data-k')) === 'day', 'Now uses the time zone’s city: midsummer noon in London is Daytime');
  ok((await page.textContent('#sun')) === 'It’s daytime. Sunset light starts at about 20:28.', 'one sentence with the next change (“about”, since it is the city, not the spot), 24-hour as the phone is set: ' + (await page.textContent('#sun')));
  await page.click('.chip[data-k="landscape"]');
  ok((await page.getAttribute('[data-now]', 'aria-pressed')) === 'true' && (await page.textContent('#sun')).includes('Sunset light'), 'another choice keeps Now');
  await page.clock.setFixedTime(new Date('2026-06-21T20:50:00Z'));
  await page.click('[data-now]'); await page.click('[data-now]');
  await page.waitForFunction(() => document.querySelector('#sun')?.textContent && document.querySelector('.chip[data-g="time"].lit')?.dataset.k !== 'day');
  ok(/^It’s (sunset light|dusk) until about \d/.test(await page.textContent('#sun')), 'Now at dusk: ' + (await page.textContent('#sun')));
  await ctx.close();
}
// Now at an October sunset and dusk in New York: a party, the kids and the pets indoors still have their recipes
// (made by day and by night, so for any light).
for (const [at, k, id] of [['2026-10-21T22:05:00Z', 'events', 'birthday-candles'], ['2026-10-21T22:30:00Z', 'kids', 'birthday-candles'], ['2026-10-21T22:30:00Z', 'pets', 'aquarium']]) {
  const ctx = await phone(402, 874, { timezoneId: 'America/New_York' }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(at));
  await page.goto(url);
  await page.click(`.chip[data-k="${k}"]`); await page.click('[data-now]');
  await page.waitForFunction(() => document.querySelector('#sun')?.textContent);
  const light = await page.getAttribute('.chip.lit', 'data-k');
  ok(['golden', 'blue'].includes(light) && (await page.locator(`.card[data-id="${id}"]`).count()) === 1, `${k} + Now at ${light === 'golden' ? 'sunset' : 'dusk'} lists ${id} (indoors, made by day and by night): ` + (await page.textContent('#sun')));
  await ctx.close();
}

// Now stays Now after a reload (Safari reloads the page after a trip to the Camera app) and reads the light anew.
{
  const ctx = await phone(402, 874, { timezoneId: 'Europe/London' }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-10-21T16:20:00Z')); // 17:20 in London: sunset light
  await page.goto(url); await page.click('[data-now]'); await page.waitForFunction(() => document.querySelector('#sun')?.textContent);
  const before = await page.getAttribute('.chip.lit', 'data-k');
  await page.clock.setFixedTime(new Date('2026-10-21T19:30:00Z')); // 20:30: night
  await page.reload(); await page.waitForFunction(() => document.querySelector('#sun')?.textContent);
  const after = await page.getAttribute('.chip.lit', 'data-k');
  ok(before === 'golden' && after === 'night' && (await page.getAttribute('[data-now]', 'aria-pressed')) === 'true', `after a reload Now is still on and reads the light again (${before} → ${after})`);
  await ctx.close();
}
// iOS may close the installed app while the Camera app is in use: the next launch reopens the recipe that was open,
// with its ticks; one closed on purpose does not come back.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true })); // on the Home Screen
  await page.goto(url + '#starry-sky'); await page.waitForSelector('#sheet[open]');
  await page.locator('.check input').nth(0).check(); await page.locator('.check input').nth(1).check();
  const later = await ctx.newPage(); await later.goto(url); await later.waitForSelector('#sheet[open]'); // a new launch: no address, no session
  ok((await later.textContent('#sheet h2')) === 'Starry Sky' && (await later.locator('.check input:checked').count()) === 2, 'a new launch reopens the recipe that was open, with its ticks');
  await close(later);
  const again = await ctx.newPage(); await again.goto(url); await again.waitForTimeout(400);
  ok((await again.locator('#sheet[open]').count()) === 0, 'a recipe closed on purpose does not come back');
  await ctx.close();
}

// In a wide time zone, Now reads the light where most of its people live, not at the city the zone is named after:
// at 17:45 in India, Mumbai, Delhi and Bengaluru still have sunset light (Kolkata's has gone), and so does most of
// China at 17:50.
for (const [tz, at] of [['Asia/Kolkata', '2026-10-21T12:15:00Z'], ['Asia/Shanghai', '2026-10-21T09:50:00Z'], ['Asia/Kolkata', '2026-10-21T11:37:00Z'],
  ['Asia/Shanghai', '2026-10-21T09:17:00Z'], ['America/New_York', '2026-10-21T21:53:00Z']]) { // and at the eastern edges' own sunset: Kolkata, Shanghai, Boston
  const ctx = await phone(402, 874, { timezoneId: tz }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(at));
  await page.goto(url); await page.click('[data-now]');
  await page.waitForFunction(() => document.querySelector('#sun')?.textContent);
  ok((await page.getAttribute('.chip.lit', 'data-k')) === 'golden', `Now in ${tz} at ${at}: sunset light, as for most people there: ` + (await page.textContent('#sun')));
  await ctx.close();
}
// Through a whole dusk or dawn in a wide zone, Now's light moves one way only (day, sunset light, dusk, night; the
// reverse at dawn), and the time its sentence gives is when it changes. Each step moves the clock and brings the app
// back on screen, which reads the sun again.
for (const [tz, from, want] of [['Asia/Shanghai', '2026-12-15T07:30:00Z', 'day golden blue night'], ['Asia/Shanghai', '2026-12-14T21:30:00Z', 'night blue golden day'],
  ['Asia/Kolkata', '2026-10-21T10:45:00Z', 'day golden blue night'], ['America/New_York', '2026-06-21T23:30:00Z', 'day golden blue night'], ['Europe/London', '2026-10-21T15:30:00Z', 'day golden blue night']]) {
  const ctx = await phone(402, 874, { timezoneId: tz, locale: 'en-GB' }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(from));
  await page.goto(url); await page.click('[data-now]'); await page.waitForFunction(() => document.querySelector('#sun')?.textContent);
  const seen = [], late = [];
  let said = null;
  for (let m = 0; m <= 240; m += 4) {
    await page.clock.setFixedTime(new Date(Date.parse(from) + m * 6e4));
    const r = await page.evaluate(() => { document.dispatchEvent(new Event('visibilitychange')); const d = new Date(); return { k: document.querySelector('.chip.lit')?.dataset.k, s: document.querySelector('#sun').textContent, at: d.getHours() * 60 + d.getMinutes() }; });
    if (r.k !== seen.at(-1)) { if (said != null && Math.abs(r.at - said) > 6) late.push(`${r.k} at ${r.at} (said ${said})`); seen.push(r.k); }
    const hhmm = r.s.match(/(\d{1,2}):(\d{2})/);
    said = hhmm ? +hhmm[1] * 60 + +hhmm[2] : null;
  }
  ok(seen.join(' ') === want && !late.length, `Now in ${tz} from ${from} moves one way: ${seen.join(' → ')}` + (late.length ? '; changed away from the time it said: ' + late.join(', ') : ', each change at the time it said'));
  await ctx.close();
}

// Spanish: Automatic language follows the phone.
{
  const ctx = await phone(402, 874, { locale: 'es-ES' }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.lang === 'es');
  ok((await page.getAttribute('html', 'lang')) === 'es', 'page language follows the phone (es)');
  ok((await page.textContent('[data-tab="saved"]')) === 'Guardadas' && (await page.textContent('[data-tab="recipes"]')) === PACK.es.ui['tab.recipes'] && (await page.textContent('h1')) === 'Destello', 'static text in Spanish');
  await page.fill('#q', 'fotos de mi nieta');
  ok((await page.locator('.card[data-id]').evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.id))).includes('two-generations'), '“fotos de mi nieta” finds the grandparent-and-child recipe near the top');
  await page.fill('#q', '');
  ok((await page.textContent('#ask-what')) === PACK.es.ui['q.what'] && [PACK.es.ui['search.ph'], PACK.es.ui.search].includes(await page.getAttribute('#q', 'placeholder')), 'the questions and search hint in Spanish (the short hint when the examples do not fit)');
  await page.fill('#q', PACK.es.ui['kw.kids'].split(' ').find((w) => w.length > 5));
  ok((await page.locator('.card[data-id="birthday-candles"]').count()) === 1, 'Spanish everyday words find recipes');
  await page.fill('#q', '');
  ok((await page.locator('.chip[data-k="night"]').textContent()) === PACK.es.ui['c.night'], 'choices in Spanish');
  ok((await page.getAttribute('.tabs', 'aria-label')) === 'Secciones' && (await page.textContent('[data-tab="settings"]')) === 'Ajustes', 'navigation bar in Spanish');
  ok((await page.locator('.card[data-id="starry-sky"]').textContent()).includes('Cielo estrellado'), 'recipe names in Spanish');
  await page.fill('#q', 'estrellado');
  ok((await page.locator('.card[data-id="starry-sky"]').count()) === 1, 'search finds Spanish text');
  await page.fill('#q', '');
  await choose(page, '17e');
  await page.locator('.card[data-id="starry-sky"]').click();
  const sheetText = await page.locator('#sheet-body').textContent();
  ok(sheetText.includes('Paso a paso') && sheetText.includes('iPhone 17e no tiene lente') && !/undefined|\{\w+\}/.test(sheetText), 'sheet and notes in Spanish without missing strings');
  ok(sheetText.includes(PACK.es.ui['st.ctlOpen']) && sheetText.includes(PACK.es.ui['why']), 'steps and “Why?” in Spanish');
  await close(page);
  await page.click('[data-tab="settings"]');
  ok((await page.inputValue('#lang')) === 'auto' && (await page.locator('#lang option').first().textContent()) === 'Automático · Español', 'Settings: Automatic language, showing it resolved to Español');
  ok(errors.length === 0, 'no console errors in Spanish' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// Korean is matched anywhere in a word (it is written in long compounds), like Chinese, Japanese and Thai.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('sr.lang', '"ko"'));
  await page.goto(url);
  await page.waitForFunction(() => document.documentElement.lang === 'ko');
  const word = PACK.ko.recipes['starry-sky'][0].split(' ').find((w) => [...w].length >= 3);
  await page.fill('#q', [...word].slice(1).join(''));
  ok((await page.locator('.card[data-id="starry-sky"]').count()) === 1, `Korean search matches inside a word (${word})`);
  await ctx.close();
}
ok(PENDING.size === 0, 'no strings wait for translation');

// Stored data from earlier builds keeps working: a saved recipe under its old id, a recipe with the 5 s timer.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => {
    if (localStorage.getItem('sr.seeded')) return;
    localStorage.setItem('sr.seeded', '1');
    localStorage.setItem('sr.saved', JSON.stringify(['jewellery-macro']));
    localStorage.setItem('sr.mine', JSON.stringify([{ id: 'u1', name: 'Group shot', s: { mode: 'Photo', timer: 5 } }]));
    localStorage.setItem('sr.tab', '"mine"');
    localStorage.setItem('sr.f', '{"place":["coast"]}');
  });
  await page.goto(url);
  ok((await page.getAttribute('[data-tab="recipes"]', 'aria-current')) === 'page' && (await count(page)) === shown('17p') + 1, 'old remembered tab and filters are ignored');
  await page.click('[data-tab="saved"]');
  ok((await page.locator('.card[data-id="jewelry-macro"]').count()) === 1 && (await page.locator('.card[data-id="u1"]').count()) === 1, 'a recipe saved under its old id and an old own recipe are in Saved');
  await page.locator('.card[data-id="u1"]').click();
  ok((await steps(page)).some((x) => x.includes('Tap Timer and choose 5s.')), 'an older stored recipe keeps its 5 s timer');
  await page.goto(url + '#jewellery-macro');
  ok((await page.locator('#sheet[open] h2').textContent()) === 'Jewelry Macro', 'an old link opens the renamed recipe');
  await ctx.close();
}

// Settings › Language: a choice overrides the phone, is remembered, and right-to-left languages mirror the layout.
{
  const ctx = await phone(402, 874, { locale: 'en-US' }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.click('[data-tab="settings"]');
  ok((await page.locator('#lang option').count()) === Object.keys(LANGS).length + 1, `Settings lists Automatic and ${Object.keys(LANGS).length} languages`);
  await page.selectOption('#lang', 'de');
  await page.waitForFunction(() => document.documentElement.lang === 'de');
  ok((await page.textContent('[data-tab="settings"]')) === PACK.de.ui['tab.settings'] && (await page.textContent('#set-title')) === PACK.de.ui['tab.settings'], 'choosing Deutsch switches the app to German');
  await page.selectOption('#lang', 'ar');
  await page.waitForFunction(() => document.documentElement.lang === 'ar');
  ok((await page.getAttribute('html', 'dir')) === 'rtl', 'Arabic sets right-to-left');
  await page.click('[data-tab="recipes"]');
  ok(await page.$eval('#filters .chip', (c) => c.getBoundingClientRect().right > innerWidth - 40), 'right to left: the choices start at the right edge');
  await page.reload();
  await page.waitForFunction(() => document.documentElement.lang === 'ar');
  ok((await page.getAttribute('html', 'dir')) === 'rtl', 'the chosen language is remembered');
  await page.click('[data-tab="settings"]');
  await page.selectOption('#lang', 'auto');
  await page.waitForFunction(() => document.documentElement.lang === 'en');
  ok((await page.getAttribute('html', 'dir')) === 'ltr' && (await page.textContent('[data-tab="settings"]')) === 'Settings', 'Automatic returns to the phone language (English)');
  ok(errors.length === 0, 'no errors while switching languages' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// The Work screen: first use, Pay and hours, the day's pay by the second on the reference day (Monday 2 November 2026,
// 15:05:35 in Shanghai, an hourly wage of 17.24 CNY, 09:30 to 18:00 with an hour at 12:00), Stop and Start, the lunch
// break, the end of the day, a day off, the next day; what Settings shows; language and currency from the sheet.
const WORK_EXAMPLE = { pay: 17.24, per: 'hour', cur: 'CNY', start: '09:30', end: '18:00', brk: '12:00', brkMin: 60, days: [1, 2, 3, 4, 5] };
{
  const ctx = await phone(402, 874, { locale: 'en-US', timezoneId: 'Asia/Shanghai' }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-11-02T15:05:35+08:00') });
  await page.goto(url);
  await page.click('[data-tab="work"]');
  ok((await page.locator('#work-body .w-start').count()) === 1 && (await text(page, '#work-body .w-start h3')) === 'Your pay, by the second' && (await text(page, '#settings .work-sum')) === 'Not set yet' && (await page.getAttribute('body', 'data-view')) === 'work' && !(await page.locator('#list .card').count()),
    'first use: the Work tab opens on a card that says what it does, with Set up; Settings’ row reads Not set yet; no recipe list is built underneath');
  ok(await page.evaluate(() => getComputedStyle(document.querySelector('.top')).position === 'absolute' && getComputedStyle(document.querySelector('.home')).display === 'none'), 'the Work screen opens on its own large title, like Saved and Settings');
  await page.click('#work-body [data-work-set]'); await page.waitForSelector('#wset[open]');
  ok(await page.evaluate(() => document.activeElement?.id === 'wset-title'), 'Set up opens Pay and hours on its title');
  ok((await page.locator('#wform [name="lang"] option').count()) === Object.keys(LANGS).length + 1 && (await page.inputValue('#wform [name="cur"]')) === '' && (await text(page, '#wform [name="cur"] option:checked')).startsWith('Automatic · US Dollar') && (await page.locator('#wform [data-day]').count()) === 7 && (await page.locator('#wform [data-day][aria-pressed="true"]').count()) === 5 && (await page.getAttribute('#wform [data-day="1"]', 'aria-label')) === 'Monday',
    'the sheet offers every language, the currency that goes with it (Automatic · US Dollar in English), and the seven weekdays with Monday to Friday pressed, each named in full for VoiceOver');
  ok(await page.$$eval('#wform input', (els) => els.every((e) => parseFloat(getComputedStyle(e).fontSize) >= 16 && e.getBoundingClientRect().height >= 44)), 'every field is at least 16 px and 44 pt tall, so iOS neither zooms nor misses a tap');
  await page.selectOption('#wform [name="per"]', 'hour'); await page.fill('#wform [name="pay"]', '17.24');
  await page.fill('#wform [name="start"]', '09:30'); await page.fill('#wform [name="end"]', '18:00');
  await page.selectOption('#wform [name="cur"]', 'CNY');
  ok((await text(page, '#wform .money b')) === '¥' && (await page.evaluate(() => JSON.parse(localStorage.getItem('sr.work')))).pay === 17.24, 'the amount field shows the chosen currency’s sign, and every change is kept at once');
  await page.click('#wset [data-close]'); await page.waitForSelector('#wset:not([open])', { state: 'attached' });
  ok(await page.waitForFunction(() => document.activeElement?.matches('.w-pick'), null, { timeout: 2000 }).then(() => true, () => false), 'closed, the focus lands on the Pay and hours row (Set up has gone)');
  const read = async () => ({ state: await text(page, '.w-state'), left: await text(page, '.w-left'), amount: await text(page, '.w-amount'), rate: await text(page, '.w-rate'), fun: await text(page, '.w-fun'), pct: await text(page, '.w-pct'), worked: await text(page, '.w-worked'), sum: await text(page, '.w-sum'), rows: await page.$$eval('.w-rows dd', (els) => els.map((e) => e.textContent)), toggle: await text(page, '#w-toggle'), date: await text(page, '.w-date'), bar: await page.$eval('.w-bar', (p) => [p.value, p.getAttribute('aria-labelledby')]) });
  await page.clock.runFor(1000);
  let r = await read();
  ok(r.date === 'Monday, November 2' && r.state === 'At work' && /^Off work in 2 hr 54 min 2\d sec$/.test(r.left) && /^¥79\.1[89]\d\d$/.test(r.amount) && r.rate === 'Earning ¥0.0048 a second' && /^In 1 hr 1[12] min, today’s pay reaches ¥100\.$/.test(r.fun) && /^61\.[23]%$/.test(r.pct) && r.worked === 'Worked 4.59 hr of 7.50 hr' && /^¥79\.1[89]$/.test(r.sum) && r.rows.join(' ') === '¥17.24 ¥129.30 ¥2,715.30' && r.toggle === 'Stop the counter' && Math.abs(r.bar[0] - 61.25) < 0.1 && r.bar[1] === 'w-hours-h',
    `the reference day as the screen shows it (${JSON.stringify(r)})`);
  ok(await page.evaluate(() => !document.querySelector('.w-amount').getAttribute('aria-live') && document.querySelector('.w-state').getAttribute('aria-live') === 'polite' && document.querySelector('.w-pct').getAttribute('aria-hidden') === 'true'), 'VoiceOver hears the day’s state when it changes, never the ticking amount or the percentage twice');
  const amount = r.amount, left = r.left;
  await page.clock.runFor(2000);
  r = await read();
  ok(r.amount > amount && r.left !== left && Math.abs((parseFloat(r.amount.slice(1)) - parseFloat(amount.slice(1))) - 2 * 17.24 / 3600) < 0.0002, `two seconds later the amount has grown by two seconds’ pay and the countdown moved (${amount} → ${r.amount})`);
  const node = await page.evaluateHandle(() => document.querySelector('.w-state'));
  await page.focus('#w-toggle'); await page.click('#w-toggle');
  r = await read();
  const stopped = r.amount;
  ok(r.state === 'Counter off' && r.left === 'Stopped at 3:05 PM' && r.toggle === 'Start the counter' && await page.$eval('#w-toggle', (b) => b.classList.contains('pri') && document.activeElement === b) && await page.evaluate((n) => n === document.querySelector('.w-state') && document.querySelector('.w-hero').classList.contains('off'), node),
    'Stop: the counter stops where it is, Start becomes the one dark button, the focus stays on it and the state line is the same node (so VoiceOver hears the change)');
  await page.clock.runFor(3000);
  ok((await text(page, '.w-amount')) === stopped && (await text(page, '.w-left')) === 'Stopped at 3:05 PM', 'stopped, nothing moves');
  await page.click('[data-tab="settings"]'); await page.click('[data-tab="work"]'); await page.clock.runFor(1000);
  ok((await text(page, '.w-amount')) === stopped && (await text(page, '#w-toggle')) === 'Start the counter', 'and it stays stopped after leaving and coming back');
  await page.click('#w-toggle'); await page.clock.runFor(1500);
  ok((await text(page, '.w-state')) === 'At work' && (await text(page, '.w-amount')) > stopped && (await text(page, '#w-toggle')) === 'Stop the counter' && await page.$eval('#w-toggle', (b) => !b.classList.contains('pri')), 'Start: counting again from the clock, not from where it stopped');
  // Through the day: the lunch break, the end of the day, then Sunday and Tuesday morning.
  await page.clock.setSystemTime(new Date('2026-11-02T12:29:59+08:00')); await page.clock.runFor(1500);
  r = await read();
  ok(r.state === 'Lunch break' && r.left === 'Back at 1:00 PM' && /^¥43\.10\d\d$/.test(r.amount) && /^In 54 min, today’s pay reaches ¥50\.$/.test(r.fun), `the lunch break: Back at 1:00 PM, the amount holds at ¥43.10 (${JSON.stringify([r.state, r.left, r.amount, r.fun])})`);
  await page.clock.setSystemTime(new Date('2026-11-02T18:00:01+08:00')); await page.clock.runFor(1500);
  r = await read();
  ok(r.state === 'Off work' && r.left === 'Next workday: Tuesday 9:30 AM' && r.amount === '¥129.3000' && r.fun === 'Today’s full pay is in: ¥129.30.' && r.pct === '100.0%' && r.sum === '¥129.30' && r.toggle === 'Stop the counter', `off work: the full day, the next workday, the full pay is in (${JSON.stringify([r.state, r.left, r.amount, r.fun])})`);
  await page.clock.setSystemTime(new Date('2026-11-08T10:00:00+08:00')); await page.clock.runFor(1500);
  r = await read();
  ok(r.date === 'Sunday, November 8' && r.state === 'Day off' && r.left === 'Next workday: Monday 9:30 AM' && r.amount === '¥0.0000' && r.fun === '' && r.sum === '¥646.50' && await page.$eval('.w-fun', (e) => getComputedStyle(e).display === 'none'), `a day off, with the five workdays gone by in the month (${JSON.stringify([r.date, r.state, r.left, r.sum])})`);
  await page.clock.setSystemTime(new Date('2026-11-03T07:00:00+08:00')); await page.clock.runFor(1500);
  r = await read();
  ok(r.date === 'Tuesday, November 3' && r.state === 'Before work' && /^Work starts in 2 hr (29 min 5\d|30 min 0) sec$/.test(r.left) && /^In 2 hr 4\d min, today’s pay reaches ¥5\.$/.test(r.fun) && r.sum === '¥129.30', `before work on Tuesday: the countdown to the start, the first round amount counts the wait in (${JSON.stringify([r.state, r.left, r.fun])})`);
  // Settings: the row says what is set; the sheet from there changes the language and the currency for the whole app.
  await page.click('[data-tab="settings"]');
  ok((await text(page, '#settings .work-sum')) === 'Hourly wage ¥17.24 · 9:30 AM–6:00 PM', 'Settings › Pay and hours shows the kind of pay, the amount and the hours');
  await page.click('#settings [data-work-set]'); await page.waitForSelector('#wset[open]');
  await page.selectOption('#wform [name="lang"]', 'de'); await page.waitForFunction(() => document.documentElement.lang === 'de');
  ok((await page.inputValue('#lang')) === 'de' && (await page.inputValue('#wform [name="lang"]')) === 'de' && (await text(page, '#wset-title')) === PACK.de.ui['w.settings'] && await page.evaluate(() => document.activeElement?.name === 'lang' && document.querySelector('#wset').open),
    'the sheet’s Language menu switches the whole app, Settings › Language follows, and the sheet is rebuilt in German with the focus still on the menu');
  await page.selectOption('#wform [name="lang"]', 'en'); await page.waitForFunction(() => document.documentElement.lang === 'en');
  await page.selectOption('#wform [name="cur"]', 'EUR');
  await page.click('#wset [data-close]'); await page.waitForSelector('#wset:not([open])', { state: 'attached' });
  ok(await page.waitForFunction(() => document.activeElement?.closest('#settings [data-work-set]'), null, { timeout: 2000 }).then(() => true, () => false) && (await text(page, '#settings .work-sum')) === 'Hourly wage €17.24 · 9:30 AM–6:00 PM', 'closed from Settings, the focus returns to its row, now in euros');
  await page.click('[data-tab="work"]'); await page.clock.runFor(1000);
  ok((await text(page, '.w-amount')).startsWith('€'), 'the Work screen counts in euros');
  // The next visit keeps the pay and hours and opens on Recipes, like every visit.
  await page.reload(); await page.waitForSelector('#list .card');
  await page.click('[data-tab="work"]'); await page.clock.runFor(1000);
  ok((await page.getAttribute('body', 'data-view')) === 'work' && (await text(page, '.w-state')) === 'Before work' && (await text(page, '.w-amount')).startsWith('€'), 'the next visit remembers the pay, hours and currency');
  ok(!errors.length, 'Work: no page errors' + (errors.length ? ': ' + errors[0] : ''));
  await ctx.close();
}
// Automatic currency follows the language (CNY for Chinese), and a stop made on an earlier day no longer holds.
{
  const ctx = await phone(402, 874, { locale: 'zh-CN', timezoneId: 'Asia/Shanghai' }), page = await ctx.newPage();
  await page.addInitScript((w) => localStorage.setItem('sr.work', JSON.stringify({ ...w, cur: '', off: new Date('2026-11-02T14:00:00+08:00').getTime() })), WORK_EXAMPLE);
  await page.clock.install({ time: new Date('2026-11-03T10:00:00+08:00') });
  await page.goto(url); await page.waitForFunction(() => document.documentElement.lang === 'zh-Hans');
  await page.click('[data-tab="work"]'); await page.clock.runFor(1000);
  ok((await text(page, '.w-amount')).startsWith('¥') && (await text(page, '.w-state')) === PACK['zh-Hans'].ui['w.working'] && (await text(page, '#w-toggle')) === PACK['zh-Hans'].ui['w.stop'] && (await page.evaluate(() => JSON.parse(localStorage.getItem('sr.work')).off)) === 0,
    'in Chinese the amount is in yuan by itself; yesterday’s stop is over, the counter runs and Stop is offered');
  await ctx.close();
}

// Every language at 375 pt (the narrowest width, iPhone Display Zoom): the navigation labels fit, nothing scrolls sideways,
// and recipes, steps and the editor render without missing strings.
for (let i = 0, codes = Object.keys(LANGS); i < codes.length; i += 8) {
  await Promise.all(codes.slice(i, i + 8).map(async (code) => {
    const ctx = await phone(375, 667, { reducedMotion: 'reduce' }), page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript(([c, w]) => { localStorage.setItem('sr.lang', JSON.stringify(c)); localStorage.setItem('sr.work', JSON.stringify(w)); }, [code, WORK_EXAMPLE]);
    await page.goto(url);
    await page.waitForFunction((c) => document.documentElement.lang === c, code);
    // A prefix or particle written against the phone name stays on its line (Hebrew ל-, Korean 에, Japanese 向けの).
    const lede = await page.textContent('#lede');
    const glued = code === 'he' ? lede.includes('-\u2060') && (await page.textContent('[data-special]')).includes('-\u2060') : ['ko', 'ja'].includes(code) ? lede.includes('\u2060') : true;
    const fits = await page.evaluate(() => {
      const bad = [];
      document.querySelectorAll('.tabs button').forEach((b) => b.scrollWidth > b.clientWidth + 1 && bad.push('tab ' + b.textContent));
      document.querySelectorAll('.tabs span').forEach((x) => x.getBoundingClientRect().height > parseFloat(getComputedStyle(x).lineHeight) * 1.5 && bad.push('tab wraps ' + x.textContent));
      document.querySelectorAll('#filters .chip').forEach((c) => c.getBoundingClientRect().right > innerWidth + 1 && bad.push('choice ' + c.textContent));
      if (document.documentElement.scrollWidth > innerWidth) bad.push('page scrolls sideways');
      // A card title never splits a word: its tag moves under it when the longest word would not fit beside the tag.
      const c = document.createElement('canvas').getContext('2d');
      document.querySelectorAll('.card .ch h2').forEach((h) => {
        const cs = getComputedStyle(h.querySelector('button')); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const words = h.textContent.trim().split(/[\s\u00a0]+|(?<=-)/).filter((w) => !/[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]/.test(w));
        if (words.some((w) => c.measureText(w).width > h.clientWidth + 1)) bad.push('card title splits ' + h.textContent.trim());
      });
      return bad;
    });
    for (const id of ['starry-sky', 'golden-portrait', 'ski-action']) {
      await page.locator(`.card[data-id="${id}"]`).click();
      if (/undefined|\{\w+\}/.test(await page.textContent('#sheet-body'))) fits.push(id + ' missing string');
      if (await page.evaluate(() => document.querySelector('#sheet').scrollWidth > document.querySelector('#sheet').clientWidth)) fits.push(id + ' sheet scrolls sideways');
      await close(page);
    }
    await page.locator('.card[data-id="starry-sky"]').click();
    await page.click('[data-act="copy"]');
    await page.waitForSelector('#edit[open]');
    if (await page.evaluate(() => document.querySelector('#edit').scrollWidth > document.querySelector('#edit').clientWidth)) fits.push('editor scrolls sideways');
    // The search box keeps a hint that fits (measured as text), also at the largest text size.
    const hintFits = () => page.evaluate(() => {
      const q = document.querySelector('#q'), cs = getComputedStyle(q), x = document.createElement('span');
      x.textContent = q.placeholder; x.style.cssText = `position: absolute; white-space: pre; font: ${cs.font}`;
      document.body.append(x); const w = x.getBoundingClientRect().width; x.remove();
      return !!q.placeholder && w <= q.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    });
    await closeAll(page);
    if (!await hintFits()) fits.push('the search hint is missing or cut');
    await page.click('[data-tab="settings"]'); await page.click('#larger'); await page.locator('#size').fill('11');
    const whole = await page.evaluate(() => { const h = document.querySelector('#set-title'), x = document.createElement('span'); x.style.cssText = `position: absolute; white-space: pre; font: ${getComputedStyle(h).font}`; document.body.append(x);
      const ok = h.textContent.trim().split(/\s+/).every((w) => { x.textContent = w; return x.getBoundingClientRect().width <= h.clientWidth + 1; }); x.remove(); return ok; });
    if (!whole) fits.push('the Settings title splits a word at the largest size');
    await page.click('[data-tab="recipes"]');
    if (!await hintFits()) fits.push('the search hint is missing or cut at the largest size');
    if (await page.evaluate(() => innerWidth !== 375 || document.documentElement.scrollWidth > innerWidth)) fits.push('the list widens the page at the largest size');
    // Saved at the largest size: New recipe, then a recipe of your own with its tag and Edit; nothing cut or sideways.
    // Titles keep whole words at the largest size (shrinking if they must), here the longest recipe name and the editor.
    const titleFits = (sel) => page.evaluate((sel) => {
      const h = document.querySelector(sel), x = document.createElement('span'); x.style.cssText = `position: absolute; white-space: pre; font: ${getComputedStyle(h).font}`; document.body.append(x);
      const ok = h.textContent.trim().split(/[\s\u00a0]+|(?<=-)/).filter((w) => !/[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]/.test(w))
        .every((w) => { x.textContent = w; return x.getBoundingClientRect().width <= h.clientWidth + 1; }); x.remove(); return ok; }, sel);
    await page.locator('.card[data-id="pink-peaks-at-sunset"]').click();
    if (!await titleFits('#sheet-title')) fits.push('a recipe title splits a word at the largest size');
    await close(page);
    await page.click('[data-tab="saved"]'); await page.click('[data-new]'); await page.waitForSelector('#edit[open]');
    if (!await titleFits('#edit-title')) fits.push('the editor title splits a word at the largest size');
    if (await page.evaluate(() => document.querySelector('#edit').scrollWidth > document.querySelector('#edit').clientWidth)) fits.push('the new-recipe editor scrolls sideways at the largest size');
    if (/undefined|\{\w+\}/.test(await page.textContent('#form-body'))) fits.push('the editor has a missing string');
    await page.click('#edit [type="submit"]'); await page.waitForSelector('#sheet[open]'); await close(page);
    fits.push(...await page.evaluate(() => {
      const bad = [], inside = (el, box) => { const r = el.getBoundingClientRect(); return r.left >= box.left - 1 && r.right <= box.right + 1; };
      if (document.documentElement.scrollWidth > innerWidth) bad.push('Saved scrolls sideways');
      const nb = document.querySelector('#saved-bar [data-new]');
      if (!nb || nb.getBoundingClientRect().right > innerWidth + 1 || nb.scrollWidth > nb.clientWidth + 1) bad.push('the New recipe button is cut');
      const card = document.querySelector('#list .card'), box = card?.getBoundingClientRect(), ed = card?.querySelector('[data-edit]'), tag = card?.querySelector('.tag');
      if (!ed) bad.push('no Edit on a recipe of your own');
      else if (!inside(ed, box) || ed.scrollWidth > ed.clientWidth + 1) bad.push('Edit is cut or outside its card');
      if (tag && !inside(tag, box)) bad.push('the Mine tag is outside its card');
      return bad;
    }));
    // A recipe's own buttons at the largest size: your own (Edit, Delete) and a built-in one (Save, Share, Make my version).
    const sheetFits = (what) => page.evaluate((what) => {
      const sh = document.querySelector('#sheet'), box = sh.getBoundingClientRect(), bad = [];
      if (sh.scrollWidth > sh.clientWidth + 1) bad.push(what + ' sheet scrolls sideways');
      sh.querySelectorAll('.acts .btn, .acts .link').forEach((b) => { const r = b.getBoundingClientRect();
        if (r.left < box.left - 1 || r.right > box.right + 1 || b.scrollWidth > b.clientWidth + 1) bad.push(`${what}: “${b.textContent.trim()}” is cut`); });
      return bad;
    }, what);
    await page.locator('#list .card').first().locator('.open').click(); await page.waitForSelector('#sheet[open]');
    fits.push(...await sheetFits('own recipe')); await close(page);
    await page.click('[data-tab="recipes"]'); await page.locator('.card[data-id="starry-sky"]').click(); await page.waitForSelector('#sheet[open]');
    fits.push(...await sheetFits('built-in recipe')); await close(page);
    await page.click('[data-tab="settings"]');
    if (await page.evaluate(() => { const h = document.querySelector('#phone-why'); return !h?.textContent.trim() || h.scrollWidth > h.clientWidth + 1; })) fits.push('the My iPhone line is missing or cut');
    if (!glued) fits.push('a prefix or particle can end a line apart from the phone name');
    // Urdu is set in Nastaliq on iPhone, whose tall letters collide at ordinary line heights.
    if (code === 'ur' && await page.evaluate(() => { const cs = getComputedStyle(document.body); return parseFloat(cs.lineHeight) < 1.9 * parseFloat(cs.fontSize); })) fits.push('Urdu lines are too tight for Nastaliq');
    // The Work screen and Pay and hours in this language at the largest size: no missing string, nothing sideways, every
    // amount on one line, the four navigation labels at 10 px or more, every menu choice and weekday chip whole.
    await page.click('[data-tab="work"]'); await page.waitForTimeout(100);
    fits.push(...await page.evaluate(() => {
      const bad = [];
      if (/undefined|\{\w+\}/.test(document.querySelector('#work-body').textContent)) bad.push('the Work screen has a missing string');
      if (innerWidth !== 375 || document.documentElement.scrollWidth > innerWidth) bad.push('the Work screen widens the page');
      document.querySelectorAll('#work-body .fit').forEach((e) => { if (e.getClientRects().length > 1 || e.scrollWidth > e.clientWidth + 1) bad.push(`“${e.textContent}” is cut or wraps`); });
      document.querySelectorAll('.tabs span').forEach((x) => { if (parseFloat(getComputedStyle(x).fontSize) < 10) bad.push('a navigation label under 10 px'); });
      return bad;
    }));
    await page.click('#work-body .w-pick'); await page.waitForSelector('#wset[open]');
    fits.push(...await page.evaluate(() => {
      const bad = [], d = document.querySelector('#wset'), box = d.getBoundingClientRect();
      if (/undefined|\{\w+\}/.test(document.querySelector('#wform').textContent)) bad.push('Pay and hours has a missing string');
      if (d.scrollWidth > d.clientWidth + 1) bad.push('Pay and hours scrolls sideways');
      document.querySelectorAll('#wform .val').forEach((v) => { if (v.scrollWidth > v.clientWidth + 1) bad.push(`a menu choice is cut: ${v.textContent}`); });
      document.querySelectorAll('#wform [data-day]').forEach((b) => { const r = b.getBoundingClientRect(); if (r.right > box.right + 1 || r.left < box.left - 1 || b.scrollWidth > b.clientWidth + 1) bad.push(`a weekday chip is cut: ${b.textContent}`); });
      return bad;
    }));
    await page.click('#wset [data-close]'); await page.waitForSelector('#wset:not([open])', { state: 'attached' });
    ok(!fits.length && !errors.length, `${code}: everything fits at 375 pt` + (fits.length || errors.length ? ': ' + [...fits, ...errors].slice(0, 4).join(' | ') : ''));
    await ctx.close();
  }));
}

// Settings › Text Size, as on iPhone: Apple's seven sizes (more with Larger Accessibility Sizes), Bold Text; Destello
// starts one size above Apple's standard; every text style takes Apple's point size; the choice is remembered.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  const px = (sel) => page.$eval(sel, (e) => parseFloat(getComputedStyle(e).fontSize));
  ok((await px('body')) === 19 && (await px('.top h1')) === 36, 'starts at xLarge: Body 19 pt, Large Title 36 pt (one size above Apple’s standard)');
  await page.click('[data-tab="settings"]');
  ok((await page.inputValue('#size')) === '4' && (await page.getAttribute('#size', 'max')) === '6' && (await page.textContent('#size-out')) === '110%', 'slider at xLarge of seven sizes, shown as 110% (as the iPhone shows it)');
  await page.locator('#size').fill('3');
  ok((await px('body')) === 17 && (await page.textContent('#size-out')) === '100%', 'Large: Apple’s standard 17 pt, 100%');
  await page.$eval('#size', (e) => { e.value = '5'; e.dispatchEvent(new Event('input', { bubbles: true })); });
  ok((await px('body')) === 17 && (await page.textContent('#size-out')) === '120%', 'while the slider moves, only its readout changes (the page holds still)');
  await page.$eval('#size', (e) => e.dispatchEvent(new Event('change', { bubbles: true })));
  ok((await px('body')) === 21, 'the new size applies when the finger lifts');
  await page.click('#larger');
  ok((await page.getAttribute('#size', 'max')) === '11', 'Larger Accessibility Sizes adds five sizes');
  await page.locator('#size').fill('11');
  ok((await px('body')) === 53 && (await page.evaluate(() => document.documentElement.classList.contains('ax'))), 'the largest size: Body 53 pt');
  await page.click('[data-tab="recipes"]');
  ok((await page.getAttribute('#q', 'placeholder')) === 'Search', 'back on Recipes, the search box still has a hint that fits (“Search” at the largest size)');
  await page.click('[data-tab="settings"]');
  await page.click('#larger');
  ok((await page.inputValue('#size')) === '6' && (await px('body')) === 23, 'turning it off returns to the largest standard size');
  // Following an accessibility size never switched on here (the iPhone's own, say), then dragging into the standard sizes.
  await page.evaluate(() => { localStorage.setItem('sr.size', '9'); localStorage.removeItem('sr.ax'); });
  await page.reload(); await page.click('[data-tab="settings"]');
  await page.locator('#size').fill('6');
  ok((await page.getAttribute('#size', 'max')) === '11' && (await page.isChecked('#larger')) && (await page.textContent('#size-out')) === '135%', 'dragging down from an accessibility size keeps the twelve-step scale and the switch on (as on iPhone)');
  await page.click('#larger');
  await page.click('#bold');
  ok(await page.$eval('.card h2, .ask', (e) => getComputedStyle(e).fontWeight >= '700'), 'Bold Text makes text heavier');
  await page.reload();
  await page.click('[data-tab="settings"]');
  ok((await px('body')) === 23 && (await page.isChecked('#bold')), 'size and Bold Text are remembered');
  await ctx.close();
}
{
  // The phone's own Text Size wins when it is larger (Safari's Dynamic Type font, simulated here).
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => {
    const css = Object.getOwnPropertyDescriptor(CSSStyleDeclaration.prototype, 'cssText');
    Object.defineProperty(CSSStyleDeclaration.prototype, 'cssText', { set(v) { css.set.call(this, v.replace(/font-size:17px;font:-apple-system-body/, 'font-size:28px')); }, get() { return css.get.call(this); } });
  });
  await page.goto(url);
  ok((await page.$eval('body', (e) => getComputedStyle(e).fontSize)) === '28px', 'with the iPhone at a larger size (AX1) Destello follows it');
  await ctx.close();
}

// Every text size at 375 pt: no screen scrolls sideways and the navigation bar stays tappable.
await Promise.all(Array.from({ length: 12 }, (_, size) => size).map(async (size) => {
  const ctx = await phone(375, 667, { reducedMotion: 'reduce' }), page = await ctx.newPage(), bad = [];
  await page.addInitScript(([z, w]) => { localStorage.setItem('sr.size', String(z)); localStorage.setItem('sr.work', JSON.stringify(w)); }, [size, WORK_EXAMPLE]);
  await page.goto(url);
  const check = async (where) => {
    const r = await page.evaluate(() => {
      const d = document.querySelector('dialog[open]') || document.documentElement;
      return { over: d.scrollWidth > d.clientWidth + 1, vw: innerWidth };
    });
    if (r.over || r.vw !== 375) bad.push(where + (r.vw !== 375 ? ' widens the page' : ' scrolls sideways'));
  };
  await check('list');
  // Choices stay pills, card titles keep their room, navigation labels stay on one line.
  const look = await page.evaluate(() => {
    const out = [], list = document.querySelector('#filters').getBoundingClientRect().width;
    const kids = document.querySelector('.chip[data-k="kids"]').getBoundingClientRect();
    if (kids.width > list * 0.9) out.push('choices became full-width rows');
    document.querySelectorAll('.card').forEach((c, i) => { if (i < 30 && c.querySelector('.ch h2').getBoundingClientRect().width < c.getBoundingClientRect().width * 0.45) out.push('a card title is squeezed'); });
    // Up to xxxLarge a tag stays on its title's first line (iOS keeps accessories inline at standard sizes).
    if (!document.documentElement.classList.contains('ax')) document.querySelectorAll('.card .meta').forEach((m) => { const h = m.previousElementSibling; if (m.getBoundingClientRect().top >= h.getBoundingClientRect().top + parseFloat(getComputedStyle(h).fontSize)) out.push('a card tag drops below its title'); });
    document.querySelectorAll('.tabs span').forEach((x) => { if (x.getBoundingClientRect().height > parseFloat(getComputedStyle(x).lineHeight) * 1.5) out.push('a navigation label wraps'); });
    return [...new Set(out)];
  });
  bad.push(...look);
  const tab = await page.evaluate(() => { const b = document.querySelector('[data-tab="saved"]').getBoundingClientRect(); return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.closest('[data-tab]')?.dataset.tab; });
  if (tab !== 'saved') bad.push('navigation bar covered');
  // The large title is never smaller than the questions under it (Apple's Large Title) and keeps its words whole.
  if (!await page.evaluate(() => { const h = document.querySelector('.top h1'), fs = (x) => parseFloat(getComputedStyle(x).fontSize); return fs(h) >= fs(document.querySelector('.ask')) && h.scrollWidth <= h.clientWidth; })) bad.push('the large title is smaller than the text under it');
  // After a choice, the count and the first result's title line show above the navigation bar.
  await page.evaluate(() => document.querySelector('.chip[data-k="night"]').click());
  const seen = await page.evaluate(() => { const n = document.querySelector('.tabs').getBoundingClientRect().top, h = document.querySelector('#list .card h2'); return document.querySelector('.bar').getBoundingClientRect().top >= 0 && h.getBoundingClientRect().top + parseFloat(getComputedStyle(h).lineHeight) <= n; });
  if (!seen) bad.push('after a choice the first result hides under the navigation bar');
  await page.evaluate(() => { document.querySelector('.chip[data-k="night"]').click(); scrollTo(0, 0); });
  await page.evaluate(() => (location.hash = 'night-street')); await page.waitForSelector('#sheet[open]'); await check('recipe');
  // A long sheet keeps its close button in reach while scrolled; ticked steps show a check mark.
  const ticked = await page.evaluate(() => { const box = document.querySelector('#sheet .check input'); box.click(); return getComputedStyle(box).backgroundImage.includes('svg'); });
  await page.evaluate(() => (document.querySelector('#sheet').scrollTop = 600));
  await page.waitForFunction(() => document.querySelector('#sheet').classList.contains('scrolled'), null, { timeout: 5000 }).catch(() => {});
  const sheetOk = { ticked, ...await page.evaluate(() => {
    const d = document.querySelector('#sheet'), x = d.querySelector('.xbar .x').getBoundingClientRect(), top = d.getBoundingClientRect().top;
    return { reach: x.top >= top - 1 && x.top < top + 60, glass: d.classList.contains('scrolled') };
  }) };
  if (!sheetOk.ticked) bad.push('ticked step shows no check mark');
  // Numbers and bullets have room beside the text, or start the line at accessibility sizes.
  if (!await page.evaluate(() => [...document.querySelectorAll('#sheet ol:not(.check), #sheet ul')].every((l) => { const cs = getComputedStyle(l); return cs.listStylePosition === 'inside' || parseFloat(cs.paddingInlineStart) >= parseFloat(cs.fontSize); }))) bad.push('list numbers or bullets hang outside the text');
  if (!sheetOk.reach || !sheetOk.glass) bad.push('close button scrolls away');
  // A row scrolled back into view comes to rest below the bar, where it can be tapped.
  await page.evaluate(() => { const d = document.querySelector('#sheet'); d.scrollTop = d.scrollHeight; });
  if (!await page.locator('#sheet .why summary').first().click({ timeout: 3000 }).then(() => true, () => false)) bad.push('a row scrolled back into view hides under the bar');
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]'); await check('editor');
  await page.evaluate(() => (document.querySelector('#edit').scrollTop = 600));
  await page.waitForFunction(() => document.querySelector('#edit').classList.contains('scrolled'), null, { timeout: 5000 }).catch(() => {});
  if (!await page.evaluate(() => { const d = document.querySelector('#edit'), x = d.querySelector('.xbar .x').getBoundingClientRect(), top = d.getBoundingClientRect().top; return x.top >= top - 1 && x.top < top + 60; })) bad.push('editor close button scrolls away');
  await closeAll(page);
  await page.evaluate(() => document.querySelector('[data-tab="settings"]').click()); await check('settings');
  const set = await page.evaluate(() => ({
    seg: [...document.querySelectorAll('.seg button')].every((b) => b.scrollWidth <= b.clientWidth + 1),
    pick: !document.querySelector('#settings .pick svg') && parseFloat(getComputedStyle(document.querySelector('#settings .pick'), '::after').width) <= parseFloat(getComputedStyle(document.body).fontSize),
    // Switches stay beside their labels up to xxxLarge; at accessibility sizes they move under them, as on iPhone.
    sw: document.documentElement.classList.contains('ax') || [...document.querySelectorAll('.sw')].every((l) => l.querySelector('input').getBoundingClientRect().top < l.querySelector('span').getBoundingClientRect().bottom),
  }));
  if (!set.seg) bad.push('Appearance choices do not fit');
  if (!set.pick) bad.push('My iPhone row is oversized');
  if (!set.sw) bad.push('a Text Size switch drops below its label');
  // The Work screen: nothing sideways, every amount on one line; Pay and hours: nothing sideways, every field 16 px or more.
  await page.evaluate(() => document.querySelector('[data-tab="work"]').click()); await check('work');
  if (!await page.evaluate(() => [...document.querySelectorAll('#work-body .fit')].every((e) => e.getClientRects().length === 1 && e.scrollWidth <= e.clientWidth + 1))) bad.push('an amount on the Work screen wraps or is cut');
  await page.evaluate(() => document.querySelector('#work-body .w-pick').click()); await page.waitForSelector('#wset[open]'); await check('pay and hours');
  if (!await page.evaluate(() => [...document.querySelectorAll('#wform input, #wform .val')].every((e) => parseFloat(getComputedStyle(e).fontSize) >= 16))) bad.push('a Pay and hours field is under 16 px');
  await page.evaluate(() => document.querySelector('#wset').close());
  await page.evaluate(() => document.querySelector('[data-tab="settings"]').click());
  await page.evaluate(() => document.querySelector('#settings [data-phone]').click()); await check('phone list');
  ok(!bad.length, `text size ${size}: every screen fits at 375 pt` + (bad.length ? ': ' + bad.join(', ') : ''));
  await ctx.close();
}));

// VoiceOver and keyboard: a sheet opens on its title, and closing it returns to where the person was.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  await page.locator('.card[data-id="golden-portrait"]').click();
  ok(await page.evaluate(() => document.activeElement?.id === 'sheet-title'), 'a recipe opens with VoiceOver on its title, not the whole sheet');
  await close(page);
  ok(await page.evaluate(() => document.activeElement?.closest('.card')?.dataset.id === 'golden-portrait'), 'closing it returns focus to the recipe’s card');
  await page.locator('.card[data-id="golden-portrait"]').click(); await page.click('[data-act="copy"]');
  ok(await page.evaluate(() => document.activeElement?.id === 'edit-title'), 'the editor opens on its title');
  await page.evaluate(() => document.querySelector('#edit').close()); await page.waitForSelector('#sheet[open]');
  ok(await page.evaluate(() => document.activeElement?.id === 'sheet-title') && (await page.textContent('#sheet h2')) === 'Golden Portrait', 'closing the editor goes back to the recipe, on its title');
  await close(page);
  await page.click('[data-tab="settings"]'); await page.click('#settings [data-phone]');
  ok(await page.evaluate(() => document.activeElement?.id === 'phones-title'), 'the phone list opens on its question');
  await page.click('#phones [data-close]');
  ok(await page.evaluate(() => document.activeElement?.matches('#settings [data-phone]')), 'closing it returns to the My iPhone row');
  await ctx.close();
}

// Valid HTML: the built file, and the live page with a recipe, the editor and the phone list open.
{
  const fmt = (r) => r.results.flatMap((x) => x.messages).slice(0, 3).map((m) => `${m.ruleId}: ${m.message}`).join('; ');
  const fileReport = await new HtmlValidate(htmlRules).validateString(await readFile(join(dist, 'index.html'), 'utf8'));
  ok(fileReport.valid, 'index.html is valid HTML' + (fileReport.valid ? '' : ': ' + fmt(fileReport)));
  // The DOM serializer writes boolean attributes as checked="", so that style rule is off for live pages.
  const live = new HtmlValidate({ ...htmlRules, rules: { ...htmlRules.rules, 'attribute-boolean-style': 'off' } });
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((w) => localStorage.setItem('sr.work', JSON.stringify(w)), WORK_EXAMPLE);
  await page.goto(url);
  const check = async (state) => {
    const r = await live.validateString('<!DOCTYPE html>' + await page.evaluate(() => document.documentElement.outerHTML));
    ok(r.valid, `live page valid HTML (${state})` + (r.valid ? '' : ': ' + fmt(r)));
  };
  await check('list');
  await page.locator('.card[data-id="golden-portrait"]').click(); await check('recipe');
  await page.click('[data-act="copy"]'); await check('editor');
  await page.keyboard.press('Escape'); await page.waitForSelector('#sheet[open]'); await close(page); await page.click('.lede [data-phone]'); await check('phone list');
  await page.keyboard.press('Escape'); await page.click('[data-tab="work"]'); await check('Work');
  await page.click('#work-body .w-pick'); await page.waitForSelector('#wset[open]'); await check('Pay and hours');
  await ctx.close();
}

// The editor: the name field takes the longest suggested name, tips are kept as they are saved, the Lens menu lists
// what the chosen mode has, and on the iPhone 16e a copy of a pet portrait starts as a photo at 2x.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('sr.lang', '"de"'));
  await page.goto(url + '#pink-peaks-at-sunset'); await page.waitForSelector('#sheet[open]');
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
  const nm = await page.$eval('#form [name="name"]', (x) => [x.value.length, x.maxLength]);
  ok(nm[0] > 40 && nm[0] < nm[1], `the suggested name fits the name field with room to type (${nm.join(' of ')})`);
  const lens = async (mode) => { await page.selectOption('#form [name="mode"]', mode); return page.$$eval('#form [name="zoom"] option', (os) => os.map((o) => o.value)); };
  const [inPortrait, inVideo, inPhoto] = [await lens('Portrait'), await lens('Video'), await lens('Photo')];
  ok(!inPortrait.includes('0.5') && !inPortrait.includes('1.5') && inVideo.includes('0.5') && !inVideo.includes('1.2') && inPhoto.includes('1.2') && inPhoto.includes('1.5'),
    `the Lens menu lists what the mode has: Portrait ${inPortrait.join(' ')} · Video ${inVideo.join(' ')} · Photo ${inPhoto.join(' ')}`);
  // Tips past the limits (20, of 300 characters each) are not cut on Save: it says so under the field, which gets the focus.
  const refused = async (tips) => { await page.fill('#form [name="tips"]', tips); await page.click('#edit [type="submit"]'); return page.evaluate(() => document.querySelector('#edit').open && document.activeElement.name === 'tips' && document.querySelector('#tips-err').textContent); };
  const [tooMany, tooLong] = [await refused(Array.from({ length: 22 }, (_, i) => 'Tip ' + (i + 1)).join('\n')), await refused('Tip 1\n' + 'x'.repeat(301))];
  ok(tooMany && tooLong, `22 tips, or a tip of 301 characters, are not saved cut: it says why (${tooMany})`);
  await page.fill('#form [name="tips"]', Array.from({ length: 20 }, (_, i) => 'Tip ' + (i + 1)).join('\n'));
  ok(!(await page.textContent('#tips-err')), 'the message goes once the tips are changed');
  await page.click('#edit [type="submit"]'); await page.waitForSelector('#sheet[open]');
  const tipsNow = await page.locator('#sheet li', { hasText: /^Tip \d+$/ }).count();
  await page.reload(); await page.waitForSelector('#sheet[open]');
  const tipsLater = await page.locator('#sheet li', { hasText: /^Tip \d+$/ }).count();
  ok(tipsNow === 20 && tipsLater === 20, `20 tips are kept as they are saved: ${tipsNow} after Save, ${tipsLater} after a reload`);
  await page.evaluate(() => localStorage.setItem('sr.dev', '"16e"')); await page.goto(url + '#cat-by-the-window'); await page.reload(); await page.waitForSelector('#sheet[open]');
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
  const m = await page.$eval('#form [name="mode"]', (s) => [s.value, [...s.options].map((o) => o.value)]);
  ok(m[0] === 'Photo' && !m[1].includes('Portrait') && (await page.inputValue('#form [name="zoom"]')) === '2', 'iPhone 16e: a copy of a pet portrait starts as a photo at 2x, and Portrait is not offered for it');
  // Looking at another Mode and coming back keeps the lens (0.5x for the coast, which Portrait lacks).
  await page.evaluate(() => localStorage.setItem('sr.dev', '"17p"')); await page.goto(url + '#coastline-blue'); await page.reload(); await page.waitForSelector('#sheet[open]');
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
  const lens0 = await page.inputValue('#form [name="zoom"]');
  await page.selectOption('#form [name="mode"]', 'Portrait'); const inP = await page.inputValue('#form [name="zoom"]');
  await page.selectOption('#form [name="mode"]', 'Photo');
  ok(lens0 === '0.5' && inP === '1' && (await page.inputValue('#form [name="zoom"]')) === '0.5', `switching Mode and back keeps the lens (${lens0} → ${inP} → ${await page.inputValue('#form [name="zoom"]')})`);
  await ctx.close();
}

// Closed without saving, the editor goes back to where it was opened from: the recipe, reopened with its ticks, the
// card's Edit, or New recipe.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url + '#golden-portrait'); await page.waitForSelector('#sheet[open]');
  await page.locator('.check input').first().check();
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
  await page.click('#edit [data-close]'); await page.waitForSelector('#sheet[open]');
  ok((await page.textContent('#sheet h2')) === 'Golden Portrait' && (await page.locator('.check input:checked').count()) === 1, 'cancelling Make my version goes back to the recipe, ticks and all');
  await close(page); await page.click('[data-tab="saved"]');
  await page.click('[data-new]'); await page.waitForSelector('#edit[open]');
  await page.click('#edit [data-close]'); await page.waitForSelector('#edit:not([open])', { state: 'attached' });
  ok(await page.waitForFunction(() => document.activeElement === document.querySelector('[data-new]'), null, { timeout: 3000 }).then(() => true, () => false), 'cancelling New recipe puts the focus back on New recipe');
  await page.click('[data-new]'); await page.waitForSelector('#edit[open]'); await page.fill('#form [name="name"]', 'Mine to edit'); await page.click('#edit [type="submit"]');
  await page.waitForSelector('#sheet[open]'); await close(page);
  await page.click('.card [data-edit]'); await page.waitForSelector('#edit[open]');
  await page.click('#edit [data-close]'); await page.waitForSelector('#edit:not([open])', { state: 'attached' });
  ok(await page.waitForFunction(() => document.activeElement?.matches('.card [data-edit]'), null, { timeout: 3000 }).then(() => true, () => false), 'cancelling Edit on a card puts the focus back on that Edit');
  await ctx.close();
}

// Sharing your own recipe: the link carries it, and opening the link adds it to Saved. Hostile or broken links do no harm.
{
  const ctx = await phone(402, 874, { permissions: ['clipboard-read', 'clipboard-write'] }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.addInitScript(() => { delete Navigator.prototype.share; });
  await page.goto(url + '#starry-sky');
  ok((await page.locator('#sheet[open] h2').textContent()) === 'Starry Sky', 'link with #recipe opens it');
  await page.click('[data-act="share"]');
  await page.waitForSelector('#toast:not(:empty)');
  ok((await page.evaluate(() => navigator.clipboard.readText())).endsWith('/#starry-sky'), 'Share copies the recipe link');
  await page.click('[data-act="copy"]');
  await page.fill('#form [name="name"]', 'Stars for Ana');
  await page.click('#edit [type="submit"]');
  await page.evaluate(() => document.querySelector('#toast').replaceChildren()); // the toast returns once the link is copied
  await page.click('[data-act="share"]');
  await page.waitForSelector('#toast:not(:empty)');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  ok(/#r=[\w-]+$/.test(link), 'my own recipe shares as a link that carries it');
  const ctx2 = await phone(402, 874), friend = await ctx2.newPage();
  await friend.goto(link);
  await friend.waitForSelector('#sheet[open]'); await friend.waitForSelector('#toast:not(:empty)');
  ok((await friend.textContent('#sheet h2')) === 'Stars for Ana' && (await friend.textContent('#toast')).includes('Added “Stars for Ana” to Saved') && (await friend.evaluate(() => /^#[\w-]+$/.test(location.hash) && !location.hash.startsWith('#r='))), 'opening the link adds it to Saved and opens it (the address keeps its id, not the carried recipe)');
  await friend.reload(); await friend.waitForSelector('#sheet[open]');
  ok((await friend.textContent('#sheet h2')) === 'Stars for Ana', 'a reload reopens the received recipe from its address');
  await close(friend);
  await friend.click('[data-tab="saved"]');
  ok((await count(friend)) === 1, 'opened once, kept once');
  // A received recipe gets an id of its own, kept after a reload: it opens again from Saved, edits and deletes.
  const got = await friend.locator('#list .card').first().getAttribute('data-id');
  await friend.locator('#list .card .open').first().click(); await friend.waitForSelector('#sheet[open]');
  ok(/^u\w+$/.test(got) && (await friend.textContent('#sheet h2')) === 'Stars for Ana' && (await friend.evaluate(() => location.hash)) === '#' + got, 'after a reload the received recipe opens from Saved, with an id of its own: ' + got);
  await friend.reload(); await friend.waitForSelector('#sheet[open]');
  ok((await friend.textContent('#sheet h2')) === 'Stars for Ana', 'and keeps that id: a reload reopens it');
  await friend.click('[data-act="edit"]'); await friend.waitForSelector('#edit[open]');
  ok((await friend.inputValue('#form [name="name"]')) === 'Stars for Ana', 'Edit opens it in the editor');
  await friend.click('#edit [data-close]'); await friend.waitForSelector('#sheet[open]'); // back in the recipe, before the next link
  const ben = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(link.split('#r=')[1], 'base64url').toString()), name: 'Stars for Ben' })).toString('base64url');
  await friend.goto(url + '#r=' + ben); await friend.waitForSelector('#sheet[open]'); await close(friend);
  const both = await friend.locator('#list .card').evaluateAll((els) => els.map((e) => e.dataset.id));
  ok(both.length === 2 && new Set(both).size === 2 && both.every((x) => /^u\w+$/.test(x)), 'two received recipes keep two ids: ' + both.join(' '));
  await friend.locator(`.card[data-id="${both[0]}"] .open`).click(); await friend.waitForSelector('#sheet[open]');
  await friend.click('[data-act="del"]');
  ok((await count(friend)) === 1, 'and either one can be deleted');
  // One stored without an id by an earlier version gets one, kept from then on.
  await friend.evaluate(() => { const m = JSON.parse(localStorage.getItem('sr.mine')); delete m[0].id; localStorage.setItem('sr.mine', JSON.stringify(m)); });
  await friend.reload();
  const fixed = await friend.evaluate(() => JSON.parse(localStorage.getItem('sr.mine'))[0].id);
  await friend.reload();
  ok(/^u\w+$/.test(fixed) && (await friend.evaluate(() => JSON.parse(localStorage.getItem('sr.mine'))[0].id)) === fixed, 'a recipe stored without an id gets one, and keeps it');
  const evil = { id: 'starry-sky', name: '<img src=x onerror=alert(1)>Evil', note: { a: 1 }, time: ['night"><img src=x>'],
    s: { mode: 'Video', video: 'bad', zoom: '"><img src=x>', style: ['Amber', '1);}</style><img src=x>', 0, 900] }, tips: [{ a: 1 }, 'ok'] };
  const enc = Buffer.from(JSON.stringify(evil)).toString('base64url');
  await friend.goto(url + '#r=' + enc);
  await friend.waitForSelector('#sheet[open]');
  ok((await friend.locator('img').count()) === 0 && (await friend.locator('[onmouseover]').count()) === 0, 'a hostile link injects no markup');
  await close(friend);
  ok((await friend.locator('.card[data-id="starry-sky"] .tag').count()) === 0, 'a shared recipe cannot replace a built-in one');
  await friend.goto(url + '#r=%%%broken');
  ok((await friend.locator('#sheet[open]').count()) === 0, 'a broken link is ignored');
  ok(!errors.length, 'no errors while sharing' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await page.goto(url + 'app.html#starry-sky');
  ok((await page.locator('[data-act="share"]').count()) === 0, 'embedded preview has no Share button');
  await ctx2.close();
  await ctx.close();
}

// Install: manifest parses and every icon it names exists.
{
  const m = JSON.parse(await readFile(join(dist, 'manifest.webmanifest'), 'utf8'));
  const icons = await Promise.all(m.icons.map((i) => readFile(join(dist, i.src)).then(() => true, () => false)));
  ok(m.display === 'standalone' && icons.every(Boolean) && m.icons.some((i) => i.purpose === 'maskable'), 'manifest and icons are complete');
}

// Offline: the service worker caches the app and every language at install.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  ok(await page.evaluate(() => navigator.serviceWorker.ready.then((r) => !!r.active)), 'service worker active');
  await page.reload();
  await ctx.setOffline(true);
  await page.evaluate(() => localStorage.setItem('sr.lang', '"ja"'));
  await page.reload();
  await page.waitForFunction(() => document.documentElement.lang === 'ja');
  ok((await count(page)) === shown('17p'), 'works offline, in a language never opened before');
  await ctx.close();
}

// Embedded fragment build renders without errors.
{
  const ctx = await phone(402, 874), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + 'app.html');
  ok((await count(page)) === shown('17p') && !errors.length, 'app.html renders' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// Inside claude.ai: Saved and your own recipes merge with, and write to, the viewer's private db document.
{
  const ctx = await phone(402, 874), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.addInitScript(() => {
    const docs = (window.__docs = { 'data/users/u_me/state': { saved: ['starry-sky'], mine: [] } });
    const ref = (path) => ({
      get: async () => ({ exists: path in docs, data: () => docs[path] }),
      set: async (d) => { docs[path] = JSON.parse(JSON.stringify(d)); },
    });
    window.claude = { use: async (n) => (n === 'db' ? { doc: ref } : n === 'user' ? { id: async () => 'u_me' } : null) };
  });
  // This device still has a recipe that was deleted elsewhere (not in the cloud copy).
  await ctx.addInitScript(() => localStorage.setItem('sr.mine', JSON.stringify([{ id: 'u-old', name: 'Deleted elsewhere', s: {} }])));
  await page.goto(url + 'app.html');
  await page.click('[data-tab="saved"]');
  await page.waitForSelector('.card[data-id="starry-sky"]');
  ok((await page.locator('.card[data-id="u-old"]').count()) === 0, 'cloud Saved appears on load; a recipe deleted on another device stays deleted');
  await page.click('[data-tab="recipes"]');
  await page.locator('.card[data-id="golden-glow"]').click();
  await page.click('[data-act="save"]');
  await close(page);
  await page.waitForFunction(() => window.__docs['data/users/u_me/state'].saved.length === 2);
  ok(true, 'saving writes to the cloud copy');
  ok(!errors.length, 'no errors with claude.ai storage' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await ctx.close();
}

// Light chosen in the app overrides a dark phone setting, and stays accessible.
{
  const ctx = await phone(402, 874, { colorScheme: 'dark', bypassCSP: true }), page = await ctx.newPage(); // CSP would block the injected scanner
  await ctx.addInitScript(() => localStorage.setItem('sr.look', '"light"'));
  await page.goto(url);
  ok((await page.evaluate(() => getComputedStyle(document.body).backgroundColor)) === 'rgb(242, 243, 245)', 'Light overrides a dark phone setting');
  await page.addScriptTag({ path: new URL('../node_modules/axe-core/axe.min.js', import.meta.url).pathname });
  const v = (await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] }))).violations;
  ok(!v.length, 'axe forced light: ' + (v.map((x) => x.id).join(', ') || 'no violations'));
  await ctx.close();
}

// Accessibility: no axe violations in the list, Settings, a recipe, the editor, the phone list, Saved with a recipe of
// your own, and a search that comes close; light and dark.
const axePath = new URL('../node_modules/axe-core/axe.min.js', import.meta.url).pathname;
for (const colorScheme of ['light', 'dark']) {
  const ctx = await phone(402, 874, { colorScheme, reducedMotion: 'reduce' }), page = await ctx.newPage();
  await page.addInitScript((w) => localStorage.setItem('sr.work', JSON.stringify(w)), WORK_EXAMPLE);
  await page.goto(url + 'app.html');
  for (const view of ['list', 'settings', 'recipe', 'editor', 'phones', 'saved', 'near', 'work', 'pay and hours']) {
    if (view === 'settings') await page.click('[data-tab="settings"]');
    if (view === 'recipe') { await page.click('[data-tab="recipes"]'); await page.locator('.card[data-id="blue-hour-skyline"]').click(); }
    if (view === 'editor') await page.click('[data-act="copy"]');
    if (view === 'phones') { await page.keyboard.press('Escape'); await page.waitForSelector('#sheet[open]'); await close(page); await page.click('.lede [data-phone]'); }
    if (view === 'saved') {
      await page.keyboard.press('Escape'); await page.click('[data-tab="saved"]'); await page.click('[data-new]'); await page.waitForSelector('#edit[open]');
      await page.click('#edit [type="submit"]'); await page.waitForSelector('#sheet[open]'); await close(page);
    }
    if (view === 'near') { await page.click('[data-tab="recipes"]'); await page.fill('#q', 'birtday'); await page.waitForSelector('#list .near'); }
    if (view === 'work') await page.click('[data-tab="work"]');
    if (view === 'pay and hours') { await page.click('#work-body .w-pick'); await page.waitForSelector('#wset[open]'); }
    await page.addScriptTag({ path: axePath });
    const v = (await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }))).violations;
    ok(!v.length, `axe ${colorScheme} ${view}: ${v.map((x) => `${x.id} (${x.nodes.length}) ${x.nodes[0].target}`).join('; ') || 'no violations'}`);
  }
  await ctx.close();
}

// Layout at iPhone sizes, light + dark.
// Typing a letter that finds the same recipes leaves the list as it is (the cards are not rebuilt, so focus and
// layout stay), and a letter that changes the results rebuilds it.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  await page.fill('#q', 'dog'); await page.waitForTimeout(150);
  await page.evaluate(() => { document.querySelector('#list .card').dataset.mark = '1'; });
  await page.fill('#q', 'dog r'); await page.waitForTimeout(150); // starting the next word changes nothing yet
  const kept = await page.evaluate(() => document.querySelector('#list .card')?.dataset.mark === '1');
  await page.fill('#q', 'cat'); await page.waitForTimeout(150);
  ok(kept && await page.evaluate(() => !document.querySelector('#list .card')?.dataset.mark && document.querySelector('#list .card').dataset.id === 'cat-by-the-window'), 'search: the list is rebuilt only when the results change');
  await ctx.close();
}

// The keyboard's Search key closes the keyboard and keeps what was found.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  await page.click('#q'); await page.keyboard.type('dog'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.activeElement?.id !== 'q') && (await page.inputValue('#q')) === 'dog' && (await page.locator('#list .card').count()) > 0, 'search: the Search key closes the keyboard and keeps the results');
  await ctx.close();
}

// Nothing found: the message shows on its own (no “0 recipes” above it), while VoiceOver still hears the count.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  await page.fill('#q', 'xyzzy'); await page.waitForTimeout(150);
  ok((await page.locator('#list .empty').isVisible()) && (await page.evaluate(() => { const c = document.querySelector('#count'); return c.textContent === '0 recipes' && c.getBoundingClientRect().width <= 1; })), 'no match: only the message shows, the count is for VoiceOver');
  await page.fill('#q', 'dog'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.querySelector('#count').getBoundingClientRect().width > 20), 'with results the count shows again');
  await ctx.close();
}

// Family words find people: “grandma” brings Two Generations first, in English, Spanish and German alike.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  const firstFor = async (q) => { await page.fill('#q', q); await page.waitForTimeout(150); return page.locator('#list .card').first().getAttribute('data-id'); };
  ok((await firstFor('grandma')) === 'two-generations', 'search: grandma finds Two Generations first');
  ok((await page.locator('#list .card').count()) > 3, 'and other people recipes after it');
  ok(await firstFor('photos of mum and dad') !== null, 'search: mum and dad find people recipes');
  await ctx.close();
  for (const [code, q] of [['es', 'abuela'], ['de', 'Oma']]) {
    const c = await phone(402, 874), p = await c.newPage();
    await p.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), code);
    await p.goto(url); await p.waitForFunction((x) => document.documentElement.lang === x, code);
    await p.fill('#q', q); await p.waitForTimeout(150);
    ok((await p.locator('#list .card[data-id="two-generations"]').count()) === 1, `search (${code}): “${q}” finds Two Generations`);
    await c.close();
  }
}

// A slip of the finger still finds the recipe, with a line saying these come close; nonsense still finds nothing.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  const look = async (q) => { await page.fill('#q', q); await page.waitForTimeout(150); return { first: await page.locator('#list .card').first().getAttribute('data-id').catch(() => null), near: await page.locator('#list .near').count(), n: await page.locator('#list .card').count() }; };
  const b = await look('birtday'), p = await look('potrait'), s = await look('sunest');
  ok(b.first === 'birthday-candles' && b.near === 1, 'search: “birtday” finds Birthday Candles, with a line saying these come close');
  ok(p.n > 3 && p.near === 1 && s.n > 0, 'search: “potrait” finds portraits and “sunest” sunsets');
  ok((await look('xyzzy')).n === 0 && (await look('portrait')).near === 0, 'search: nonsense finds nothing, and a right word shows no such line');
  await look('birtday');
  ok(await page.evaluate(() => { const s = document.querySelector('#count .sr'); return !!s && s.textContent.includes('These come close') && s.getBoundingClientRect().width <= 1; }), 'VoiceOver hears with the count that these only come close');
  await look('portrait');
  ok(!(await page.locator('#count .sr').count()), 'and not when the search matched');
  ok((await look('mouse')).n === 0, 'search: a short word is not turned into another (“mouse” is not “house”)');
  await ctx.close();
  const c = await phone(402, 874), a = await c.newPage();
  await a.addInitScript(() => localStorage.setItem('sr.lang', '"ar"'));
  await a.goto(url); await a.waitForFunction(() => document.documentElement.lang === 'ar');
  const count = async (q) => { await a.fill('#q', q); await a.waitForTimeout(150); return a.locator('#list .card').count(); };
  const [the, bare, at] = [await count('الشاطئ'), await count('شاطئ'), await count('بالشاطئ')];
  ok(the > 0 && the === bare && at === bare, 'search (ar): a word with the article, or with “at the” in front, finds what the bare word finds');
  const [grandpa, mother] = [await count('الجد'), await count('أم')];
  ok(grandpa > 0 && grandpa < 40 && mother > 0 && mother < 40, 'search (ar): two-letter words count (الجد, grandfather; أم, mother)');
  await c.close();
  const h = await phone(402, 874), he = await h.newPage();
  await he.addInitScript(() => localStorage.setItem('sr.lang', '"he"'));
  await he.goto(url); await he.waitForFunction(() => document.documentElement.lang === 'he');
  const heCount = async (q) => { await he.fill('#q', q); await he.waitForTimeout(150); return he.locator('#list .card').count(); };
  const [dog, theDog, park, inThePark] = [await heCount('כלב'), await heCount('הכלב'), await heCount('פארק'), await heCount('בפארק')];
  ok(dog > 0 && theDog === dog && park > 0 && inThePark === park, 'search (he): “the dog” and “in the park” find what “dog” and “park” find');
  const sea = await heCount('ים');
  ok(sea > 0 && sea < 40, 'search (he): a two-letter word counts (ים, sea), it does not show everything');
  await h.close();
}

// English words work in the languages not written in Latin letters, and Hindi, Urdu and Bengali take their everyday
// Latin spelling; in Spanish, “mar” (sea) still finds the sea, not the market.
for (const [code, words] of [['hi', 'dog sunset kutta shaadi'], ['ja', 'dog sunset'], ['ar', 'birthday'], ['ur', 'kutta shadi'], ['bn', 'biye kukur']]) {
  const c = await phone(402, 874), p = await c.newPage();
  await p.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), code);
  await p.goto(url); await p.waitForFunction((x) => document.documentElement.lang === x, code);
  const empty = [];
  for (const q of words.split(' ')) { await p.fill('#q', q); await p.waitForTimeout(120); if (!(await p.locator('#list .card').count()) || await p.locator('#list .near').count()) empty.push(q); }
  ok(!empty.length, `search (${code}): ${words.split(' ').join(', ')} each find recipes` + (empty.length ? `; not ${empty.join(', ')}` : ''));
  await c.close();
}
{
  const c = await phone(402, 874), p = await c.newPage();
  await p.addInitScript(() => localStorage.setItem('sr.lang', '"es"'));
  await p.goto(url); await p.waitForFunction(() => document.documentElement.lang === 'es');
  await p.fill('#q', 'mar'); await p.waitForTimeout(150);
  const firstId = await p.locator('#list .card').first().getAttribute('data-id'), first = RECIPES.find((r) => r.id === firstId);
  ok(first?.place.includes('coast') && !(await p.locator('#list .card[data-id="listing-photo"]').count()), 'search (es): “mar” finds the sea first, and not the shop');
  await c.close();
}

// Letters typed plainly find the same recipes: Vietnamese “dong” as “đông”, Polish “tlum” as “tłum”, Turkish “kis”
// as “kış”, and full-width “ｄｏｇ” as “dog”.
for (const [code, plain, proper] of [['vi', 'dong', 'đông'], ['pl', 'tlum', 'tłum'], ['tr', 'kis', 'kış'], ['en', 'ｄｏｇ', 'dog'], ['ja', 'ｶﾒﾗ', 'カメラ']]) {
  const c = await phone(402, 874), p = await c.newPage();
  await p.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), code);
  await p.goto(url); await p.waitForFunction((x) => document.documentElement.lang === x, code);
  const ids = async (q) => { await p.fill('#q', q); await p.waitForTimeout(150); return (await p.locator('#list .card').evaluateAll((cs) => cs.map((x) => x.dataset.id))).join(); };
  const [a, b] = [await ids(plain), await ids(proper)];
  // In Vietnamese the marks tell words apart (đông winter, dòng line), so the plain word finds more, and all of these.
  ok(b && (code === 'vi' ? b.split(',').every((id) => a.split(',').includes(id)) : a === b), `search (${code}): “${plain}” finds what “${proper}” finds`);
  await c.close();
}

// A word typed with or without an invisible joiner is the same word (Telugu బర్త్‌డే, birthday).
{
  const c = await phone(402, 874), p = await c.newPage();
  await p.addInitScript(() => localStorage.setItem('sr.lang', '"te"'));
  await p.goto(url); await p.waitForFunction(() => document.documentElement.lang === 'te');
  const ids = async (q) => { await p.fill('#q', q); await p.waitForTimeout(150); return (await p.locator('#list .card').evaluateAll((cs) => cs.map((x) => x.dataset.id))).join(); };
  const [joined, plain] = [await ids('బర్త్\u200cడే'), await ids('బర్త్డే')];
  ok(joined.split(',').includes('birthday-candles') && joined === plain, 'search (te): “birthday” finds Birthday Candles, typed with or without the joiner');
  await c.close();
}
// A word found whole ranks above longer words it only starts: Turkish “kış” (winter) brings a snow recipe first,
// not “kişi” (person); English “sea” a coast recipe, not “season”.
for (const [code, q, tag] of [['tr', 'kış', (r) => r.weather.includes('snow')], ['en', 'sea', (r) => r.place.includes('coast')], ['de', 'Schnee', (r) => r.weather.includes('snow')]]) {
  const c = await phone(402, 874), p = await c.newPage();
  await p.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), code);
  await p.goto(url); await p.waitForFunction((x) => document.documentElement.lang === x, code);
  await p.fill('#q', q); await p.waitForTimeout(150);
  const firstId = await p.locator('#list .card').first().getAttribute('data-id'), first = RECIPES.find((r) => r.id === firstId);
  ok(first && tag(first), `search (${code}): “${q}” brings ${first?.id} first, a recipe for it`);
  await c.close();
}

// Words run together are read by the word they start with: German “Hundefoto” (dog photo) finds the pet recipes,
// Dutch “verjaardagsfeest” (birthday party) Birthday Candles, Swedish “hundbild” the pets; nonsense still finds nothing.
for (const [code, q, want] of [['de', 'Hundefoto', (r) => r.subject.includes('pets')], ['nl', 'verjaardagsfeest', (r) => r.id === 'birthday-candles'], ['sv', 'hundbild', (r) => r.subject.includes('pets')], ['en', 'birthdayparty', (r) => r.id === 'birthday-candles']]) {
  const c = await phone(402, 874), p = await c.newPage();
  await p.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), code);
  await p.goto(url); await p.waitForFunction((x) => document.documentElement.lang === x, code);
  await p.fill('#q', q); await p.waitForTimeout(150);
  const firstId = await p.locator('#list .card').first().getAttribute('data-id').catch(() => null), first = RECIPES.find((r) => r.id === firstId);
  ok(first && want(first) && (await p.locator('#list .near').count()) === 1, `search (${code}): “${q}” finds ${firstId} first, with the line saying these come close`);
  if (code === 'en') { await p.fill('#q', 'hummingbird'); await p.waitForTimeout(150); ok(!(await p.locator('#list .card').count()), 'search: a long word with nothing in it still finds nothing'); }
  await c.close();
}

// Camera terms find recipes: the lens as this iPhone uses it, the formats as typed, astrophotography, aperture.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  const first = async (q) => { await page.fill('#q', q); await page.waitForTimeout(150); const id = await page.locator('#list .card').first().getAttribute('data-id').catch(() => null); return RECIPES.find((r) => r.id === id); };
  const tele = await first('telephoto'), wide = await first('ultra wide'), fps = await first('120fps'), mp = await first('48mp'), astro = await first('astrophotography'), ap = await first('aperture');
  ok(tele?.s.zoom >= 2 && wide?.s.zoom === 0.5 && /120/.test(fps?.s.video || fps?.s.slo || '') && /48/.test(mp?.s.fmt || '') && astro?.subject.includes('sky') && ap, `search: camera terms find their recipes (${[tele, wide, fps, mp, astro, ap].map((r) => r?.id).join(', ')})`);
  await ctx.close();
  for (const [code, q] of [['de', 'Teleobjektiv'], ['ja', '超広角']]) {
    const c = await phone(402, 874), p = await c.newPage();
    await p.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), code);
    await p.goto(url); await p.waitForFunction((x) => document.documentElement.lang === x, code);
    await p.fill('#q', q); await p.waitForTimeout(150);
    ok((await p.locator('#list .card').count()) > 0 && !(await p.locator('#list .near').count()), `search (${code}): “${q}” finds the recipes for that lens`);
    await c.close();
  }
}

// Everyday words that used to find nothing now find their recipes, in several languages.
for (const [code, words] of [['en', 'autumn pizza christmas newborn butterfly team swimming rainbow'], ['es', 'otoño pizza mariposa navidad'], ['de', 'Herbst Weihnachten Schmetterling'], ['ja', '紅葉 クリスマス 桜'], ['hi', 'तितली क्रिसमस']]) {
  const c = await phone(402, 874), p = await c.newPage();
  await p.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), code);
  await p.goto(url); await p.waitForFunction((x) => document.documentElement.lang === x, code);
  const empty = [];
  for (const q of words.split(' ')) { await p.fill('#q', q); await p.waitForTimeout(120); if (!(await p.locator('#list .card').count())) empty.push(q); }
  ok(!empty.length, `search (${code}): ${words.split(' ').join(', ')} each find recipes` + (empty.length ? `; nothing for ${empty.join(', ')}` : ''));
  await c.close();
}
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  const first = async (q) => { await page.fill('#q', q); await page.waitForTimeout(150); const id = await page.locator('#list .card').first().getAttribute('data-id'); return RECIPES.find((r) => r.id === id); };
  ok((await first('winter'))?.weather.includes('snow'), 'search: winter brings a snow recipe first');
  ok((await first('ocean'))?.place.includes('coast'), 'search: ocean brings a coast recipe first');
  await ctx.close();
}

// The Autumn Leaves recipe: its name finds it first, in English and in es.
for (const [c, q] of [['en', "autumn leaves"], ["es", "Hojas de oto\u00f1o"]]) {
  const x = await phone(402, 874), p = await x.newPage();
  await p.addInitScript((l) => localStorage.setItem('sr.lang', JSON.stringify(l)), c);
  await p.goto(url); await p.waitForFunction((l) => document.documentElement.lang === l, c);
  await p.fill('#q', q); await p.waitForTimeout(150);
  ok((await p.locator('#list .card').first().getAttribute('data-id')) === "autumn-leaves", `search (${c}): “${q}” finds autumn-leaves first`);
  await x.close();
}

// The Festive Lights recipe: its name finds it first, in English and in de.
for (const [c, q] of [['en', "festive lights"], ["de", "Festliche Lichter"]]) {
  const x = await phone(402, 874), p = await x.newPage();
  await p.addInitScript((l) => localStorage.setItem('sr.lang', JSON.stringify(l)), c);
  await p.goto(url); await p.waitForFunction((l) => document.documentElement.lang === l, c);
  await p.fill('#q', q); await p.waitForTimeout(150);
  ok((await p.locator('#list .card').first().getAttribute('data-id')) === "festive-lights", `search (${c}): “${q}” finds festive-lights first`);
  await x.close();
}

// The Aquarium recipe: its name finds it first, in English and in ja.
for (const [c, q] of [['en', "aquarium"], ["ja", "\u6c34\u65cf\u9928"]]) {
  const x = await phone(402, 874), p = await x.newPage();
  await p.addInitScript((l) => localStorage.setItem('sr.lang', JSON.stringify(l)), c);
  await p.goto(url); await p.waitForFunction((l) => document.documentElement.lang === l, c);
  await p.fill('#q', q); await p.waitForTimeout(150);
  ok((await p.locator('#list .card').first().getAttribute('data-id')) === "aquarium", `search (${c}): “${q}” finds aquarium first`);
  await x.close();
}

// The list opens with the everyday recipes (a portrait, the pet, a birthday), not in the order they were written.
{
  const ctx = await phone(402, 874, { timezoneId: 'Europe/London' }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-07-01T12:00:00Z')); // out of season
  await page.goto(url);
  const first = await page.locator('#list .card').evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.id));
  ok(first.join() === 'golden-portrait,pet-portrait,birthday-candles', 'the list opens with the everyday recipes: ' + first.join());
  await ctx.close();
}

// In season, the recipes for the time of year open the list: autumn leaves by hemisphere (none in the tropics),
// festive lights from mid-October to early January everywhere.
for (const [tz, day, want, not] of [['Europe/London', '2026-10-21', 'autumn-leaves,festive-lights', ''], ['Australia/Sydney', '2026-10-21', 'festive-lights', 'autumn-leaves'],
  ['Australia/Sydney', '2026-04-20', 'autumn-leaves', 'festive-lights'], ['Asia/Singapore', '2026-11-02', 'festive-lights', 'autumn-leaves'], ['America/New_York', '2026-09-20', 'autumn-leaves', 'festive-lights'],
  ['Asia/Riyadh', '2026-11-02', 'festive-lights', 'autumn-leaves'], ['Africa/Cairo', '2026-10-21', 'festive-lights', 'autumn-leaves'], ['Asia/Shanghai', '2026-10-21', 'autumn-leaves,festive-lights', '']]) {
  const ctx = await phone(402, 874, { timezoneId: tz }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(day + 'T12:00:00Z'));
  await page.goto(url);
  const ids = await page.locator('#list .card').evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.id));
  ok(ids.slice(0, want.split(',').length).join() === want && (!not || !ids.includes(not)), `in season (${tz}, ${day}): the list opens with ${want}` + (not ? `, not ${not}` : '') + ` (${ids.join(', ')})`);
  await ctx.close();
}

// Search ties go to the recipe the word is most about, not to the season's order: in October, شاطئ (beach, a Coast word
// as well as a Landscape one) lists a coast recipe first, and Strand does not start with Herbstlaub.
for (const [l, q, want, why] of [['ar', 'شاطئ', (r) => r.place.includes('coast'), 'a coast recipe'], ['de', 'Strand', (r) => r.id !== 'autumn-leaves', 'not the autumn recipe']]) {
  const ctx = await phone(402, 874, { timezoneId: 'Europe/London' }), page = await ctx.newPage();
  await page.clock.setFixedTime(new Date('2026-10-21T12:00:00Z'));
  await page.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), l);
  await page.goto(url); await page.waitForFunction((x) => document.documentElement.lang === x, l);
  await page.fill('#q', q); await page.waitForTimeout(150);
  const id = await page.locator('#list .card').first().getAttribute('data-id');
  ok(want(byId(id)), `search (${l}) in season: “${q}” lists ${why} first (${id})`);
  await ctx.close();
}

// Search reads what to photograph: the words for taking a photo are skipped when something else is typed, a phrase
// typed without spaces is read word by word (and pieces split too far are put back: 誕生 + 日), words written apart that
// the recipes have as one are read together (new year, año nuevo, albero di natale), two-letter words count in
// Vietnamese and the Indian scripts (bể cá, घर home) but not numbers (दो, two), a Japanese word in hiragana that no
// recipe has is left out (たのしい, fun; かわいい, cute), and hiragana is read as people write it (ほし, star).
for (const [l, q, id] of [['en', 'how to photograph the moon', 'moon-up-close'], ['en', 'shoot fireworks', 'fireworks'], ['de', 'Mond fotografieren', 'moon-up-close'],
  ['de', 'Feuerwerk fotografieren', 'fireworks'], ['pt', 'fotografar fogos', 'fireworks'], ['ar', 'تصوير القمر', 'moon-up-close'], ['ja', '月の写真', 'moon-up-close'],
  ['zh-Hans', '拍月亮', 'moon-up-close'], ['th', 'ถ่ายรูปดวงจันทร์', 'moon-up-close'], ['vi', 'bể cá', 'aquarium'], ['ja', 'たのしい誕生日', 'birthday-candles'],
  ['ja', 'かわいいねこ', 'cat-by-the-window'], ['hi', 'घर पर कुत्ता', 'napping-pet'], ['bn', 'ঘরে বিড়াল', 'cat-by-the-window'],
  ['en', 'new year', 'fireworks'], ['en', 'new year’s eve', 'fireworks'], ['es', 'año nuevo', 'fireworks'], ['pt', 'ano novo', 'fireworks'], ['fr', 'nouvel an', 'fireworks'],
  ['vi', 'năm mới', 'fireworks'], ['ja', '新年', 'fireworks'], ['en', 'christmas tree', 'festive-lights'], ['it', 'albero di natale', 'festive-lights'],
  ['pt', 'árvore de natal', 'festive-lights'], ['ja', 'ほし', 'starry-sky'], ['ja', 'つき', 'moon-up-close'], ['en', 'two dogs', 'dog-run'], ['hi', 'दो कुत्ते', 'dog-run'],
  ['hi', 'नए साल', 'fireworks'], ['tr', 'yeni yıl', 'fireworks'], ['fr', 'bonne année', 'fireworks'], ['it', 'buon anno', 'fireworks'], ['sv', 'gott nytt år', 'fireworks'],
  ['hi', 'सब की फोटो', 'everyone-at-the-table'], ['sv', 'porträtt av en katt', 'cat-by-the-window'], ['en', 'sun set', 'sunset-silhouette'], ['en', 'fire works', 'fireworks'],
  ['en', 'christmas trees', 'festive-lights'], ['en', 'snow flakes', 'snowflake-macro'], ['ru', 'как сфотографировать луну', 'moon-up-close'], ['ru', 'как снимать еду', 'restaurant-plate'],
  ['tr', 'gün batımı nasıl çekilir', 'sunset-silhouette'], ['ko', '달 찍는 법', 'moon-up-close'], ['fr', 'nourriture', 'restaurant-plate'], ['fr', 'feu d’artifice', 'fireworks'],
  ['pt', 'fogo de artifício', 'fireworks'], ['de', 'wie fotografiere ich Blumen', 'garden-flowers'], ['tr', 'ay', 'moon-up-close'], ['tr', 'ay nasıl çekilir', 'moon-up-close']]) {
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), l);
  await page.goto(url); await page.waitForFunction((x) => document.documentElement.lang === x, l);
  await page.fill('#q', q); await page.waitForTimeout(150);
  const top = await page.locator('#list .card').evaluateAll((els) => els.slice(0, 2).map((e) => e.dataset.id));
  ok(top.includes(id), `search (${l}): “${q}” finds ${id} at the top (${top.join(', ')})`);
  await ctx.close();
}
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  await page.fill('#q', 'photo'); await page.waitForTimeout(150);
  ok((await count(page)) > 0, 'a word for taking a photo, typed alone, still searches');
  await page.fill('#q', 'birthday party at home'); await page.waitForTimeout(150);
  const seq = await page.locator('#list > *').evaluateAll((els) => els.map((e) => (e.classList.contains('near') ? '|' + e.textContent : e.dataset.id)));
  const at = seq.findIndex((x) => x === '|These come close:');
  ok(at > 0 && seq.includes('birthday-candles') && (await text(page, '#count')).startsWith(`${at} recipes`), 'three words: the recipes with all of them (the count), then those missing one under “These come close”: ' + seq.slice(0, 6).join(' '));
  // Those that come close have the word that says most what to photograph: dog, not only beach or sunset.
  await page.fill('#q', 'dog at the beach at sunset'); await page.waitForTimeout(150);
  const dog = await page.locator('#list > *').evaluateAll((els) => els.map((e) => (e.classList.contains('near') ? '|' : e.dataset.id)));
  const cut = dog.indexOf('|');
  ok(cut > 0 && dog.length > cut + 1 && dog.slice(cut + 1).every((id) => byId(id).subject.includes('pets')) && (await text(page, '#count')).startsWith(`${cut} recipe`), 'those that come close all have the dog, not only the beach or the sunset: ' + dog.join(' '));
  // Only phrases marked in a recipe's own words are read together: everyday words are not glued into others.
  for (const [l, q, want, why] of [['es', 'foto de mi niño', (r) => r.subject.includes('kids'), 'a kids recipe (not minino, kitty)'], ['en', 'a long exposure', (r) => r.id === 'starry-sky' || r.id === 'silky-water' || r.id === 'light-trails', 'a long-exposure recipe (not along)'],
    ['nl', 'zee en strand', (r) => r.place.includes('coast'), 'a coast recipe (not zeeën)'], ['fr', 'la mer le soir', (r) => r.place.includes('coast'), 'a coast recipe (not merle)'], ['sv', 'tips för middag', (r) => r.subject.includes('food'), 'a food recipe (not förmiddag)'],
    ['ko', '개', (r) => r.subject.includes('pets'), 'a dog recipe (개 stands whole there; not 안개, fog)'], ['zh-Hant', '小孩', (r) => r.subject.includes('kids'), 'a kids recipe (not 毛小孩, fur kids)']]) {
    await page.evaluate((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), l); await page.reload(); await page.waitForFunction((x) => document.documentElement.lang === x, l);
    await page.fill('#q', q); await page.waitForTimeout(150);
    const first = await page.locator('#list .card').first().getAttribute('data-id');
    ok(!!first && want(byId(first)), `search (${l}): “${q}” lists ${why} first (${first})`);
  }
  await page.evaluate(() => localStorage.setItem('sr.lang', '"en"')); await page.reload(); await page.waitForFunction(() => document.documentElement.lang === 'en');
  await page.fill('#q', 'old film look'); await page.waitForTimeout(150);
  const film = await page.locator('#list .card').evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.id));
  ok(film.length === 3 && film.every((id) => byId(id).look.includes('retro')), '“old film look” lists the film-look recipes: ' + film.join(' '));
  await page.fill('#q', 'family dinner'); await page.waitForTimeout(150);
  ok((await page.locator('#list .near').count()) === 1 && (await page.locator('#list .card').count()) > 0, 'when no recipe has every word, the list says these come close');
  await page.evaluate(() => localStorage.setItem('sr.lang', '"hi"')); await page.reload(); await page.waitForFunction(() => document.documentElement.lang === 'hi');
  await page.fill('#q', 'घर'); await page.waitForTimeout(150);
  ok(byId(await page.locator('#list .card').first().getAttribute('data-id')).place.includes('indoor') && (await page.locator('#list .card').count()) < 60, 'search (hi): घर (home) lists the recipes at home, not every recipe');
  await ctx.close();
}
// Spellings people type both ways find the same recipes: Arabic with or without hamza and vowel marks, Hindi with
// chandrabindu or anusvara and with or without nukta, Vietnamese with or without its marks (which still tell bé, baby,
// from bè, friends); and where English shows too, a recipe's English name finds it.
for (const [l, x, y] of [['ar', 'شاطئ', 'شاطي'], ['ar', 'القَمَر', 'القمر'], ['ar', 'أضواء', 'اضواء'], ['hi', 'चाँद', 'चांद'], ['hi', 'फ़ोटो चाँद', 'फोटो चांद'], ['vi', 'bể cá', 'be ca']]) {
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((v) => localStorage.setItem('sr.lang', JSON.stringify(v)), l);
  await page.goto(url); await page.waitForFunction((v) => document.documentElement.lang === v, l);
  const ids = [];
  for (const q of [x, y]) { await page.fill('#q', q); await page.waitForTimeout(120); ids.push(await page.locator('#list .card').evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.id).join())); }
  ok(ids[0] && ids[0].split(',')[0] === ids[1].split(',')[0], `search (${l}): “${x}” and “${y}” find the same recipe first (${ids[0]} / ${ids[1]})`);
  await ctx.close();
}
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('sr.lang', '"vi"'));
  await page.goto(url); await page.waitForFunction(() => document.documentElement.lang === 'vi');
  await page.fill('#q', 'bè'); await page.waitForTimeout(120);
  const friends = await page.locator('#list .card').evaluateAll((els) => els.map((e) => e.dataset.id));
  await page.fill('#q', 'bé'); await page.waitForTimeout(120);
  const baby = await page.locator('#list .card').evaluateAll((els) => els.map((e) => e.dataset.id));
  await page.fill('#q', 'hoa'); await page.waitForTimeout(120);
  const hoa = await page.locator('#list .card').evaluateAll((els) => els.slice(0, 3).map((e) => e.dataset.id));
  ok(hoa.includes('garden-flowers') && !hoa.includes('70s-sunset'), `search (vi): hoa (flower) finds the flowers among the first three, and is not read as the start of hoàng (sunset): ${hoa}`);
  ok(friends.includes('friend-at-the-landmark') && !friends.includes('tiny-hands-and-toes') && baby.includes('tiny-hands-and-toes') && !baby.includes('friend-at-the-landmark'), `search (vi): bè (friends) and bé (baby) find different recipes (${friends.slice(0, 2)} / ${baby.slice(0, 2)})`);
  await ctx.close();
}
for (const [l, q, id] of [['ja', 'starry sky', 'starry-sky'], ['hi', 'aquarium', 'aquarium'], ['ar', 'Festive Lights', 'festive-lights']]) {
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((v) => localStorage.setItem('sr.lang', JSON.stringify(v)), l);
  await page.goto(url); await page.waitForFunction((v) => document.documentElement.lang === v, l);
  await page.fill('#q', q); await page.waitForTimeout(120);
  ok((await page.locator('#list .card').first().getAttribute('data-id')) === id, `search (${l}): the English name “${q}” finds ${id} first`);
  await ctx.close();
}
// The editor follows the chosen iPhone: on the 17e no ProRAW, macro or Action mode, and its five earlier styles by
// the names its steps use, with the recipe's own style chosen.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('sr.dev', '"17e"'));
  await page.goto(url);
  for (const id of ['golden-glow', 'faraway-hills']) {
    await page.evaluate((x) => (location.hash = x), id); await page.waitForSelector('#sheet[open]');
    await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
    const fmts = await page.$$eval('#form [name="fmt"] option', (os) => os.map((o) => o.value));
    const styles = await page.$$eval('#form [name="st"] option', (os) => os.map((o) => o.textContent));
    const chosen = await page.$eval('#form [name="st"]', (s) => s.selectedOptions[0].textContent);
    const hidden = await page.$$eval('#form [name="macro"], #form [name="act"], #form [name="color"]', (els) => els.every((el) => el.closest('label').hidden));
    ok(!fmts.some((x) => x.startsWith('raw')) && styles.join() === 'Standard,Rich Contrast,Vibrant,Warm,Cool' && chosen === OLD_STYLES[byId(id).s.style[0]] && hidden,
      `17e editor (${id}): no ProRAW, macro, Action mode or Color; the five earlier styles, ${chosen} chosen (${fmts} / ${styles})`);
    await page.click('#edit [data-close]'); await page.waitForSelector('#sheet[open]'); // back in the recipe
  }
  await ctx.close();
}

// Right to left, every number with a Latin unit is kept together and in order (24 MP, not MP 24); Arabic seconds.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => { localStorage.setItem('sr.lang', '"ar"'); localStorage.setItem('sr.dev', '"air"'); });
  await page.goto(url); await page.waitForFunction(() => document.documentElement.lang === 'ar');
  let loose = [], n = 0;
  for (const id of ['cinematic-portrait', 'storm-clouds-raw', 'golden-portrait', 'night-street', 'listing-photo']) {
    if (!(await page.evaluate((x) => { location.hash = x; return true; }, id))) continue;
    await page.waitForSelector('#sheet[open]');
    const body = await page.textContent('#sheet-body');
    n += (body.match(/\d\u00a0(?:MP|fps|mm|s)(?![\p{L}])/gu) || []).length;
    loose = loose.concat(body.match(/\d\u00a0(?:MP|fps|mm|s)(?![\p{L}\u2069])/gu) || []);
    await close(page);
  }
  ok(n > 0 && !loose.length, `Arabic: each of ${n} numbers with a Latin unit is kept with it, left to right` + (loose.length ? ': ' + loose.join(', ') : ''));
  await page.evaluate(() => (location.hash = 'golden-portrait')); await page.waitForSelector('#sheet[open]');
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
  ok((await page.$$eval('#form [name="timer"] option', (os) => os.map((o) => o.textContent.replace(/[\u2066-\u2069]/g, '')))).slice(1).join() === '3 ث,5 ث,10 ث', 'Arabic: the timer reads in Arabic seconds');
  await ctx.close();
}

// The iPhone 15 and 16 models: their lenses, styles and formats as Apple lists them.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  const sheetOn = async (dev, id) => { await page.evaluate(([d, x]) => { localStorage.setItem('sr.dev', JSON.stringify(d)); location.hash = ''; location.hash = x; }, [dev, id]); await page.reload(); await page.waitForSelector('#sheet[open]'); return { steps: await steps(page), notes: await page.locator('#sheet .notes').count() ? await text(page, '#sheet .notes') : '' }; };
  let x = await sheetOn('15', 'forest-macro');
  ok(x.notes.includes('can’t focus up close') && x.steps.some((s) => s.includes('Tap 2x.')), 'iPhone 15: macro moves to 2x, and the note says its Ultra Wide cannot focus close (it has one)');
  x = await sheetOn('16', 'forest-macro');
  ok(!x.notes.includes('macro') && x.steps.some((s) => s.includes('flower icon')), 'iPhone 16: macro, as Apple lists it');
  x = await sheetOn('15p', 'storm-clouds-raw');
  ok(x.notes.includes('0.5x saves 12 MP photos') && !x.steps.some((s) => s.includes('48 MP')), 'iPhone 15 Pro: the Ultra Wide saves 12 MP, so the ProRAW step does not ask for 48 MP');
  x = await sheetOn('15p', 'faded-film-35');
  ok((await page.textContent('#sheet-body')).includes('Settings › Camera › Main Camera › Additional Lenses') && !x.notes.includes('crop the photo') && x.steps.some((s) => s.includes('1.5x')), 'iPhone 15 Pro: 35 mm from Additional Lenses, under Main Camera as its Settings call it');
  ok(canOn(byId('friend-at-the-landmark'), '15p') && canOn(byId('friend-at-the-landmark'), '15pm'), 'the 15 Pro models list Friend at the Landmark (35 mm)');
  x = await sheetOn('16p', 'faded-film-35');
  ok((await page.textContent('#sheet-body')).includes('Fusion Camera') && x.steps.some((s) => s.includes('1.5x')), 'iPhone 16 Pro: 35 mm from Additional Lenses');
  x = await sheetOn('16e', 'golden-glow');
  ok(x.steps.some((s) => s.includes('choose Warm')) && !x.steps.some((s) => s.includes('Amber')), 'iPhone 16e: the earlier Photographic Styles (Warm for Amber)');
  ok(!canOn(byId('pet-portrait'), '16e') && canOn(byId('pet-portrait'), '16'), 'iPhone 16e: Portrait mode works with people only, so the pet portraits are not listed');
  x = await sheetOn('16e', 'cat-by-the-window');
  ok(x.notes.includes('works with people only') && x.steps[0] === 'Open Camera and choose Photo.' && x.steps.includes('Tap 2x.') && !x.steps.some((s) => s.includes('Depth')), 'iPhone 16e: a pet portrait opened from Saved or a link is a photo at 2x, and the note says why');
  x = await sheetOn('16e', 'window-portrait');
  ok(!x.notes.includes('people only') && x.steps[0] === 'Open Camera and choose Portrait.', 'iPhone 16e: a portrait of a person keeps Portrait mode');
  ok(DEVICES.find((d) => d.id === 'air').cine === undefined && DEVICES.find((d) => d.id === '17e').cine === undefined, 'the iPhone Air and 17e have no Cinematic mode');
  // Notes name the phone, never "Pro models only" on a Pro; Texture is not something a phone sets by itself; the line
  // after the steps puts back only what the recipe changed.
  x = await sheetOn('15p', 'graduation-cap-toss');
  ok(x.notes.includes('iPhone 15 Pro records 4K at up to 60 fps') && !x.notes.includes('Pro models only'), 'iPhone 15 Pro: the 120 fps note names the phone, not “Pro models only”');
  x = await sheetOn('15p', 'crashing-waves-slo-mo');
  ok(x.notes.includes('iPhone 15 Pro has no 4K Slo-mo') && !x.notes.includes('Pro models only'), 'iPhone 15 Pro: so does the 4K Slo-mo note');
  x = await sheetOn('16', 'studio-headshot');
  ok(x.notes.includes('Texture is only on iPhone 18 Pro and iPhone Duo, so photos on iPhone 16 come out without it') && !x.notes.includes('automatically'), 'iPhone 16: Texture is not something the phone sets by itself');
  x = await sheetOn('16', 'fairy-light-portrait');
  ok(x.notes.includes('Portrait mode on iPhone 16 has no Night mode'), 'iPhone 16: the night portrait note names the phone');
  x = await sheetOn('16p', 'fairy-light-portrait');
  ok(!x.notes.includes('has no Night mode'), 'iPhone 16 Pro: Night mode portraits, so no such note');
  x = await sheetOn('18p', 'fairy-light-portrait');
  ok(x.notes.includes('Portrait mode on iPhone 18 Pro has no Night mode'), 'iPhone 18 Pro: no Night mode portraits (not on Apple\'s list either)');
  await sheetOn('18p', 'studio-headshot');
  const afterLine = await text(page, '#sheet .after');
  ok(afterLine.includes('Styles and Texture back to Standard') && !afterLine.includes('White Balance'), 'iPhone 18 Pro: the line after the steps puts back only what the recipe changed, Texture to Standard as the Camera calls it: ' + afterLine);
  ok(canOn(byId('school-play-from-your-seat'), '16p') && canOn(byId('school-play-from-your-seat'), '15pm') && !canOn(byId('school-play-from-your-seat'), '16'), 'School Play from Your Seat lists on the 5x phones too, and not on a phone without a telephoto');
  // Tips about something a phone lacks are left out there, as its steps are.
  const tipsIn = async (dev, id) => { await sheetOn(dev, id); return page.locator('#sheet section:has(h3:text-is("Tips")) li').allTextContents(); };
  const [skiE, skiP, cineF, cineS] = [await tipsIn('16e', 'ski-action'), await tipsIn('17p', 'ski-action'), await tipsIn('15', 'cinematic-portrait'), await tipsIn('16', 'cinematic-portrait')];
  ok(!skiE.some((x) => x.includes('Action mode')) && skiE.length === 1 && skiP.some((x) => x.includes('Action mode')), 'iPhone 16e: no tip about Action mode, which it lacks; the 17 Pro keeps it');
  ok(!cineF.some((x) => x.includes('Audio Mix')) && cineS.some((x) => x.includes('Audio Mix')), 'iPhone 15: no tip about Audio Mix, which came with the iPhone 16');
  await ctx.close();
}

// Un-saving a recipe opened from Saved takes its card off the list behind it: closing the sheet then puts the focus
// on the list's first card (or New recipe), not on the page.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => { if (!sessionStorage.getItem('set')) { localStorage.setItem('sr.saved', JSON.stringify(['dog-run', 'starry-sky'])); sessionStorage.setItem('set', '1'); } });
  await page.goto(url); await page.click('[data-tab="saved"]');
  await page.click('#list .card[data-id="starry-sky"] .open'); await page.waitForSelector('#sheet[open]');
  await page.click('#sheet [data-act="save"]'); await close(page);
  ok(await page.waitForFunction(() => document.activeElement?.matches('#list .card[data-id="dog-run"] .open'), null, { timeout: 3000 }).then(() => true, () => false), 'un-saved in Saved: closing puts the focus on the card left in the list');
  await page.click('#list .card[data-id="dog-run"] .open'); await page.waitForSelector('#sheet[open]');
  await page.click('#sheet [data-act="save"]'); await close(page);
  ok(await page.waitForFunction(() => document.activeElement === document.querySelector('[data-new]'), null, { timeout: 3000 }).then(() => true, () => false), 'and with Saved now empty, on New recipe');
  await ctx.close();
}

// At the accessibility sizes on a 375-point screen (Display Zoom), the longest navigation labels (Greek and Russian
// Saved) still fit on their line, smaller, without an ellipsis.
for (const l of ['el', 'ru']) for (const z of [7, 11]) {
  const ctx = await phone(375, 812), page = await ctx.newPage();
  await page.addInitScript(([x, s]) => { localStorage.setItem('sr.lang', JSON.stringify(x)); localStorage.setItem('sr.size', String(s)); }, [l, z]);
  await page.goto(url); await page.waitForFunction((x) => document.documentElement.lang === x, l); await page.waitForTimeout(100);
  const cut = await page.$$eval('.tabs span', (els) => els.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent));
  ok(!cut.length, `${l} at size ${z}, 375 points wide: every navigation label fits` + (cut.length ? ' (cut: ' + cut.join(', ') + ')' : ''));
  await ctx.close();
}

// Two tabs of the app share Saved and your own recipes: what one adds is still there after the other saves.
{
  const ctx = await phone(402, 874), a = await ctx.newPage();
  await a.goto(url); await a.waitForSelector('#list .card');
  const b = await ctx.newPage();
  await b.goto(url + '#starry-sky'); await b.waitForSelector('#sheet[open]'); await b.click('#sheet [data-act="save"]');
  await b.click('#sheet [data-act="copy"]'); await b.waitForSelector('#edit[open]'); await b.click('#edit [type="submit"]'); await b.waitForSelector('#sheet[open]');
  await a.bringToFront(); await a.waitForTimeout(200);
  await a.evaluate(() => (location.hash = 'dog-run')); await a.waitForSelector('#sheet[open]'); await a.click('#sheet [data-act="save"]');
  await a.goto(url); await a.click('[data-tab="saved"]');
  const ids = await a.locator('#list .card').evaluateAll((els) => els.map((e) => e.dataset.id));
  ok(ids.includes('starry-sky') && ids.includes('dog-run') && ids.some((x) => x.startsWith('u')), 'two tabs: a recipe saved and one made in the other tab are still there after this one saves (' + ids.join(' ') + ')');
  await ctx.close();
}

// With storage blocked (Block All Cookies), Text Size, Bold Text and Language still work for the visit; a link cut
// short mid-letter opens nothing and stops nothing.
{
  const ctx = await phone(402, 874), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => { for (const k of ['getItem', 'setItem', 'removeItem']) Storage.prototype[k] = () => { throw new DOMException('blocked', 'SecurityError'); }; });
  await page.goto(url); await page.click('#phones [data-dev="17p"]'); // nothing stored, so the phone is asked for first
  await page.click('[data-tab="settings"]');
  await page.locator('#size').fill('6'); await page.locator('#size').dispatchEvent('input'); await page.locator('#size').dispatchEvent('change');
  await page.click('#bold'); await page.selectOption('#lang', 'fr'); await page.waitForFunction(() => document.documentElement.lang === 'fr', null, { timeout: 5000 }).catch(() => {});
  const st = await page.evaluate(() => ({ size: document.querySelector('#size').value, bold: document.querySelector('#bold').checked || document.querySelector('#bold').getAttribute('aria-checked') === 'true', lang: document.documentElement.lang }));
  ok(st.size === '6' && st.bold && st.lang === 'fr' && !errors.length, 'storage blocked: Text Size, Bold Text and Language still take effect for the visit ' + JSON.stringify(st) + (errors.length ? ' ' + errors[0] : ''));
  await ctx.close();
}
for (const h of ['%', '%E0%A4%A']) {
  const ctx = await phone(402, 874), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url + '#' + h); await page.waitForSelector('#list .card');
  ok(!errors.length && !(await page.locator('#sheet[open]').count()), `a link cut short mid-letter (#${h}) opens nothing and throws nothing` + (errors.length ? ': ' + errors[0] : ''));
  await ctx.close();
}

// Macro at 48 MP where the Ultra Wide is 48 MP (Apple's spec pages: 16 Pro, 17, 17 Pro, 18 Pro); the 16's is 12 MP.
for (const [dev, at48] of [['17p', true], ['17', true], ['18p', true], ['16p', true], ['16', false]]) {
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((d) => { localStorage.setItem('sr.dev', JSON.stringify(d)); localStorage.setItem('sr.mine', JSON.stringify([{ id: 'umacro', mine: 1, name: 'Macro 48', note: '', s: { mode: 'Photo', zoom: 0.5, macro: 1, fmt: 'heif48' }, tips: [] }])); }, dev);
  await page.goto(url + '#umacro'); await page.waitForSelector('#sheet[open]');
  const st = await steps(page), notes = (await page.locator('#sheet .notes').count()) ? await text(page, '#sheet .notes') : '';
  ok(at48 ? st.some((x) => x.includes('HEIF Max')) && !notes.includes('not available with macro') : !st.some((x) => x.includes('HEIF Max')),
    `${dev}: macro at 48 MP ${at48 ? 'is offered' : 'is not offered (12 MP Ultra Wide)'}` + (at48 ? '' : ': ' + notes));
  await ctx.close();
}

// RAW and 48 MP are chosen from the format shown at the top of the Camera (HEIC or JPEG) on iOS 26 and 27.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url + '#storm-clouds-raw'); await page.waitForSelector('#sheet[open]');
  ok((await steps(page)).some((x) => x.startsWith('At the top of the screen, tap HEIC (or JPEG), then tap RAW.')), 'RAW is chosen from the format at the top (HEIC or JPEG)');
  await ctx.close();
}

// The iPhone Duo, the foldable: 0.5x, 1x and a 2x crop of the Main camera, no telephoto, ProRAW or Pro controls; 48 MP
// macro, 4K 120 fps, 4K Slo-mo, Dual Capture, Center Stage and Texture. The App Store app knows it as iPhone19,4.
{
  const duo = DEVICES.find((d) => d.id === 'duo');
  ok(duo && MODELS['iPhone19,4'] === 'duo' && duo.zoom.join() === '0.5,1,1.2,1.5,2' && duo.lab[1.5] === '1.4x' && duo.cine === '4K60' && !duo.x35 && !duo.raw && !duo.man && !duo.ap && duo.macro48 && duo.v120 && duo.slo4k && duo.tex,
    'the iPhone Duo is a phone the app knows, with its own lenses and features');
  ok(['graduation-cap-toss', 'crashing-waves-slo-mo', 'snowflake-macro', 'travel-dual-capture'].every((id) => canOn(byId(id), 'duo')) && !['moon-up-close', 'storm-clouds-raw', 'school-play-from-your-seat'].some((id) => canOn(byId(id), 'duo')),
    'iPhone Duo lists the recipes for 4K 120 fps, 4K Slo-mo, macro and Dual Capture, and not those for 8x, ProRAW or a 4x telephoto');
  const tipsFor = (id, d) => { const r = byId(id); return r.tips.filter((_, i) => !r.tipNeed[i] || NEED[r.tipNeed[i]](d)); };
  ok(['starry-sky', 'northern-lights', 'moonlit-snow', 'waterfall-time-lapse', 'everyone-at-the-table', 'group-selfie'].every((id) => tipsFor(id, duo).some((x) => x.includes('iPhone Duo')) && DEVICES.every((d) => d === duo || !tipsFor(id, d).some((x) => x.includes('iPhone Duo')))),
    'iPhone Duo: six recipes say how to stand it half-folded or take the selfie with the back cameras, and no other iPhone shows those tips');
  ok(canOn(byId('back-camera-selfie'), 'duo') && DEVICES.every((d) => d === duo || !canOn(byId('back-camera-selfie'), d.id)), 'Back Camera Selfie is listed on the iPhone Duo alone');
  ok([['group-selfie', 'Smart Take'], ['golden-portrait', 'Duo Preview'], ['pet-portrait', 'Kid Cue']].every(([id, f]) => tipsFor(id, duo).some((x) => x.includes(f)) && DEVICES.every((d) => d === duo || !tipsFor(id, d).some((x) => x.includes(f)))), 'iPhone Duo: Smart Take, Duo Preview and Kid Cue tips on the Duo alone');
  const e16 = DEVICES.find((d) => d.id === '16e'), i17 = DEVICES.find((d) => d.id === '17');
  ok(!tipsFor('film-portrait', e16).some((x) => /Tone/.test(x)) && tipsFor('film-portrait', i17).some((x) => x.startsWith('Tone +30')), 'the Tone tip is left out where the steps set no Tone (iPhone 16e), and shown where they do');
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('sr.dev', '"duo"'));
  await page.goto(url + '#faraway-hills'); await page.waitForSelector('#sheet[open]');
  ok((await text(page, '#sheet .notes')).includes('iPhone Duo has no 4x lens') && (await steps(page)).includes('Tap 2x.'), 'iPhone Duo: a 4x recipe uses 2x and says why');
  await page.evaluate(() => (location.hash = 'studio-headshot')); await page.waitForFunction(() => document.querySelector('#sheet h2')?.textContent.includes('Headshot'));
  ok((await steps(page)).some((x) => x.includes('Texture')), 'iPhone Duo: Texture, which it has, is a step');
  await page.evaluate(() => (location.hash = 'faded-film-35')); await page.waitForFunction(() => document.querySelector('#sheet h2')?.textContent.includes('Faded Film'));
  ok((await steps(page)).includes('Tap 1x until it shows 1.4x.') && (await text(page, '#sheet')).includes('Additional Lenses: turn on 28 mm and 35 mm') && !(await text(page, '#sheet')).includes('crop the photo'), 'iPhone Duo: 35 mm is its 1.4x, with the lenses turned on in Settings, as on the Air');
  ok((await steps(page)).includes('Tap the six dots to open Camera Controls.'), 'iPhone Duo: the step that opens Camera Controls names no corner (they move with the way it is held)');
  await page.evaluate(() => (location.hash = 'back-camera-selfie')); await page.waitForFunction(() => document.querySelector('#sheet h2')?.textContent.includes('Back Camera Selfie'));
  ok((await steps(page)).includes('Tap 0.5x.') && (await text(page, '#sheet')).includes('outer display'), 'iPhone Duo: Back Camera Selfie opens, at 0.5x, framed on the outer display');
  await ctx.close();
}

// The settings audit of all 17 models (October 2026): a tip about a control the phone lacks is gated, the Duo's selfies
// start closed (its Center Stage camera is on the outer display), and the back-camera selfie explains itself elsewhere.
{
  const tipsFor = (id, d) => { const r = byId(id); return r.tips.filter((_, i) => !r.tipNeed[i] || NEED[r.tipNeed[i]](d)); };
  const dev = (id) => DEVICES.find((d) => d.id === id), duo = dev('duo');
  const noCs = DEVICES.filter((d) => !d.cs), withCs = DEVICES.filter((d) => d.cs);
  ok(noCs.length >= 9 && noCs.every((d) => !tipsFor('selfie-with-a-view', d).some((x) => /rotate icon/.test(x)) && tipsFor('selfie-with-a-view', d).some((x) => x.startsWith('On your own, hold the phone sideways')))
    && withCs.every((d) => tipsFor('selfie-with-a-view', d).some((x) => /rotate icon/.test(x)) && !tipsFor('selfie-with-a-view', d).some((x) => /sideways/.test(x)))
    && DEVICES.every((d) => tipsFor('selfie-with-a-view', d).includes('Step aside so your head does not hide the landmark.')),
    'Selfie with a View: the rotate icon is named only where the front camera has Center Stage; the others hold the phone sideways');
  ok(DEVICES.filter((d) => !d.dual).every((d) => !tipsFor('gift-opening-reactions', d).some((x) => /small window|both cameras/.test(x)) && tipsFor('gift-opening-reactions', d).length === 3)
    && tipsFor('gift-opening-reactions', dev('17p')).some((x) => x.includes('small window')), 'Gift Opening Reactions: the small window of Dual Capture is a tip only where the phone has it');
  ok(DEVICES.every((d) => !tipsFor('cinematic-chase', d).some((x) => /60 fps/.test(x)) && tipsFor('cinematic-chase', d).some((x) => x.startsWith('Film outside in daylight; Cinematic mode needs plenty of light'))),
    'Cinematic Chase: the daylight tip holds at 30 fps as well as at 60');
  ok(['group-selfie', 'everyone-at-the-table', 'two-generations'].every((id) => tipsFor(id, duo).some((x) => /tap Smart Take \(if the button is not showing, open Camera Controls and tap it there\).*tap the button again to stop\.$/.test(x)))
    && !RECIPES.some((r) => r.tips.some((x) => x.includes('add it in Camera Controls'))), 'iPhone Duo: Smart Take is tapped in Camera Controls, not added, and tapped again to stop');
  ok(tipsFor('back-camera-selfie', duo)[0] === 'The outer display shows you the frame and the shutter.' && tipsFor('group-selfie', duo).some((x) => x.includes('tap Outer Display Options and move the camera view to the outer display')),
    'iPhone Duo: Group Selfie names the control that puts the camera view on the outer display; Back Camera Selfie has it as a step');
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('sr.dev', '"duo"'));
  await page.goto(url + '#group-selfie'); await page.waitForSelector('#sheet[open]');
  let st = await steps(page);
  const whys = await page.$$eval('#sheet .check li', (els) => els.map((li) => li.querySelector('.why p')?.textContent || ''));
  ok(st[0] === 'Close your iPhone Duo and, on the outer display, open Camera, choose Photo and switch to the front camera.' && nb(whys[0]).startsWith('Closed, the front camera is the 12 MP Center Stage camera on the outer display.') && st[1].startsWith('In the front camera view, tap the Center Stage button'),
    'iPhone Duo: a selfie starts with the phone closed, one action, with the camera explained under Why?, then Center Stage');
  await page.evaluate(() => (location.hash = 'back-camera-selfie')); await page.waitForFunction(() => document.querySelector('#sheet h2')?.textContent.includes('Back Camera Selfie'));
  ok(!(await page.evaluate(() => document.querySelector('#sheet .notes')?.textContent || '')).includes('no outer display') && (await steps(page))[1] === 'Open your iPhone Duo and turn it around so the back cameras face you, then tap Outer Display Options and move the camera view to the outer display.',
    'iPhone Duo: Back Camera Selfie needs no note, and turning the phone around is its second step');
  await ctx.close();
  const ctx2 = await phone(402, 874), page2 = await ctx2.newPage(); // the iPhone 17 Pro, the default
  await page2.goto(url + '#back-camera-selfie'); await page2.waitForSelector('#sheet[open]');
  ok((await text(page2, '#sheet .notes')).includes('iPhone 17 Pro has no outer display, so it can’t show you the frame while the back cameras face you. Follow the steps, rest the phone on something, choose 10 s instead of 3 s in the Timer step') && (await steps(page2)).includes('Tap 0.5x.') && !(await steps(page2)).some((x) => x.includes('Outer Display Options')),
    'Back Camera Selfie opened on another iPhone says it has no outer display and what to do with the list, and has no step about turning it around');
  await page2.evaluate(() => (location.hash = 'group-selfie')); await page2.waitForFunction(() => document.querySelector('#sheet h2')?.textContent.includes('Group Selfie'));
  st = await steps(page2);
  ok(st[0] === 'Open Camera in Photo and switch to the front camera.' && !(await text(page2, '#sheet')).includes('outer display'), 'iPhone 17 Pro: a selfie starts as before, and nothing about the Duo shows');
  await ctx2.close();
}

// Apple's iOS 26 and 27 Camera names the aspect-ratio button Aspect, so the step names it too (the wording round of
// November 2026; the other 122 step, setup and note texts were found right).
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url + '#instant-square'); await page.waitForSelector('#sheet[open]');
  ok((await steps(page)).includes('Tap Aspect and choose 1:1.'), 'the aspect ratio step names the Aspect button, as the Camera does');
  await ctx.close();
}

// Round 8: a message with a button at the largest text size keeps its button on screen, under the text; the Duo's column
// never cuts a label, in any language, at any size, whichever tab is current, and never goes under 10 px; a dimmed choice
// says which choice has nothing; the Settings button says it opens a dialog; a long message stays long enough to read.
{
  const preset = (c, v) => c.addInitScript((x) => { if (!sessionStorage.getItem('preset')) { for (const [k, val] of Object.entries(x)) localStorage.setItem('sr.' + k, JSON.stringify(val)); sessionStorage.setItem('preset', '1'); } }, v);
  const MINE = [{ id: 'u1', mine: 1, name: 'Own 1', note: '', s: { mode: 'Photo' }, tips: [] }];
  const box = (page) => page.evaluate(() => { const t = document.querySelector('#toast'), b = t.querySelector('button')?.getBoundingClientRect(), r = t.getBoundingClientRect();
    return { lines: Math.round(r.height / parseFloat(getComputedStyle(t).fontSize)), top: Math.round(r.top), bottom: Math.round(r.bottom), bTop: b && Math.round(b.top), bBottom: b && Math.round(b.bottom), h: innerHeight, w: innerWidth, right: Math.round(r.right), font: getComputedStyle(t).fontSize }; });
  for (const lang of ['de', 'hu', 'ta']) {
    const ctx = await phone(402, 874, { fresh: true }), page = await ctx.newPage();
    await preset(ctx, { size: 11, ax: true, lang });
    await page.goto(url); await page.waitForSelector('#phones[open]'); await page.click('#phones [data-close]'); await page.waitForSelector('#toast:not(:empty)');
    const r = await box(page);
    ok(r.bTop >= 0 && r.bBottom <= r.h && r.top >= 0 && r.right <= r.w && r.bottom - r.top <= r.h * 0.45, `${lang}, largest size: the "until you choose" message and its Choose button are on screen, under half of it (${JSON.stringify(r)})`);
    await ctx.close();
  }
  for (const [w, h, dev, lang] of [[402, 874, '17p', 'de'], [402, 874, '17p', 'hu'], [466, 678, 'duo', 'de'], [466, 678, 'duo', 'hu']]) {
    const ctx = await phone(w, h, { fresh: true }), page = await ctx.newPage();
    await preset(ctx, { size: 11, ax: true, lang, mine: MINE, dev, auto: false });
    await page.goto(url + '#u1'); await page.waitForSelector('#sheet[open]'); await page.click('#sheet [data-act="del"]'); await page.waitForSelector('#toast:not(:empty)');
    const r = await box(page);
    ok(r.bTop >= 0 && r.bBottom <= r.h && r.top >= 0 && r.right <= r.w, `${dev} ${lang}, largest size: the Deleted message and Undo are on screen (${JSON.stringify(r)})`);
    await ctx.close();
  }
  // The Duo's column: no label cut, none under 10 px, with each tab current in turn, at the default and the largest size.
  const cut = [];
  for (const lang of ['de', 'tr', 'ro', 'pl', 'fr', 'hu', 'es', 'el', 'ru', 'te', 'ta']) for (const size of [4, 11]) {
    const ctx = await phone(466, 678, { fresh: true }), page = await ctx.newPage();
    await preset(ctx, { lang, dev: 'duo', auto: false, size, ...(size > 6 ? { ax: true } : {}) });
    await page.goto(url); await page.waitForFunction(() => document.documentElement.classList.contains('rail'));
    for (const tab of ['saved', 'work', 'settings', 'recipes']) {
      await page.click(`[data-tab="${tab}"]`); await page.waitForTimeout(50);
      const m = await page.evaluate(() => [...document.querySelectorAll('.tabs span')].map((x) => { const r = document.createRange(); r.selectNodeContents(x); return [x.textContent, Math.round(r.getBoundingClientRect().width * 10) / 10, Math.round(x.getBoundingClientRect().width * 10) / 10, parseFloat(getComputedStyle(x).fontSize), getComputedStyle(x).letterSpacing + ' ' + x.closest('.tabs').className]; }));
      for (const [label, text, boxW, px, how] of m) if (text > boxW + 0.01 || px < 10) cut.push(`${lang} ${size} ${tab}: ${label} ${text} > ${boxW} at ${px} px (${how})`);
    }
    await ctx.close();
  }
  ok(!cut.length, `iPhone Duo's column: no label cut and none under 10 px in eleven languages at two sizes, whichever of the four tabs is current${cut.length ? ': ' + cut.slice(0, 6).join('; ') : ''}`);
  {
    const ctx = await phone(466, 678, { fresh: true }), page = await ctx.newPage();
    await preset(ctx, { dev: 'duo', auto: false });
    await page.goto(url); await page.click('[data-k="pets"]'); await page.waitForSelector('[data-special].z');
    await page.click('[data-special]', { force: true }); await page.waitForSelector('#toast:not(:empty)');
    ok((await text(page, '#toast')) === 'None of the recipes made for your iPhone fits this choice.', 'a dimmed "Made for my iPhone" says that none of those recipes fits this choice (not that no recipe matches)');
    ok((await page.getAttribute('#settings [data-phone]', 'aria-haspopup')) === 'dialog', 'Settings › My iPhone says it opens a dialog, like the header button');
    await ctx.close();
  }
  {
    const ctx = await phone(402, 874), page = await ctx.newPage();
    await page.goto(url); await page.click('[data-k="pets"]'); await page.click('[data-k="people"]');
    const shown = await page.evaluate(async () => { const t = document.querySelector('#toast'); if (!t.textContent) return null; const msg = t.textContent; await new Promise((r) => setTimeout(r, 3500)); return [msg, t.textContent === msg]; });
    ok(!shown || shown[1], `a message without a button stays at least 4 s (${shown && shown[0]})`);
    await ctx.close();
  }
}

// iPhone Duo: on the outer display (466 × 678 points) and on the inner display held wide (951 × 669), the navigation is
// a column at the right edge, in the status bar's side column, and the page keeps clear of it; open and tall (669 × 951)
// it stays at the bottom. Elsewhere it sits at the bottom, centred between the safe areas (simulated here: a status
// column on the right, or the Dynamic Island at one side when a phone is turned sideways).
for (const [w, h, dev, sar, sal, rail] of [[466, 678, 'duo', 84, 0, true], [951, 669, 'duo', 84, 0, true], [475, 669, 'duo', 84, 0, true], [669, 951, 'duo', 0, 0, false], [874, 402, '17p', 62, 62, false], [466, 678, '17p', 62, 0, false]]) {
  const ctx = await phone(w, h), page = await ctx.newPage();
  await page.addInitScript((d) => localStorage.setItem('sr.dev', JSON.stringify(d)), dev);
  await page.goto(url); await page.addStyleTag({ content: `:root{--sar:${sar}px!important;--sal:${sal}px!important}` });
  await page.evaluate(() => dispatchEvent(new Event('resize'))); await page.waitForTimeout(100);
  const m = await page.evaluate(() => { const t = document.querySelector('.tabs').getBoundingClientRect(), cards = [...document.querySelectorAll('#list .card')].map((c) => c.getBoundingClientRect());
    return { rail: document.documentElement.classList.contains('rail'), l: t.left, r: t.right, wd: t.width, ht: t.height, cards: Math.max(...cards.map((c) => c.right)), sw: document.documentElement.scrollWidth }; });
  const placed = rail ? m.rail && m.ht > m.wd && m.r <= w && m.cards <= m.l : !m.rail && m.wd > m.ht && m.l >= sal && m.r <= w - sar && Math.abs((m.l + m.r) / 2 - (sal + (w - sal - sar) / 2)) < 2;
  ok(placed && m.sw <= w, `${dev} at ${w} × ${h}: the navigation is ${rail ? 'a column at the right edge, clear of the page' : 'at the bottom, centred between the safe areas'} (${JSON.stringify(m)})`);
  await ctx.close();
}

// Search reads the tips a phone is shown: an iPhone 15 has no Audio Mix, so no recipe matches it by a tip it hides.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('sr.dev', '"15"'));
  await page.goto(url); await page.fill('#q', 'audio mix'); await page.waitForTimeout(150);
  const full = await page.locator('#list > *').evaluateAll((els) => { const ids = els.map((e) => (e.classList.contains('near') ? '|' : e.dataset.id)); return ids.slice(0, ids.indexOf('|') < 0 ? ids.length : ids.indexOf('|')); });
  ok(!full.includes('cinematic-portrait'), `iPhone 15: “audio mix” matches no recipe by a tip it hides (${full.join(' ') || 'none'})`);
  await ctx.close();
}

// Depth, Action mode and Dual Capture are set in Camera Controls (iOS 26 and 27): the step that opens it comes first.
for (const [dev, id, k] of [['17p', 'window-portrait', 'Tap Depth'], ['17p', 'cinematic-portrait', 'Tap Depth'], ['17p', 'first-bike-ride', 'Tap Action'], ['17', 'travel-dual-capture', 'Tap Dual Capture']]) {
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((x) => localStorage.setItem('sr.dev', JSON.stringify(x)), dev);
  await page.goto(url + '#' + id); await page.waitForSelector('#sheet[open]');
  const st = await steps(page), open = st.findIndex((x) => x.startsWith('Tap the six dots')), at = st.findIndex((x) => x.startsWith(k));
  ok(open >= 0 && at > open && st.filter((x) => x.startsWith('Tap the six dots')).length === 1, `${dev} ${id}: “${k}” comes after opening Camera Controls (steps ${open + 1} and ${at + 1})`);
  await ctx.close();
}

// No recipe asks for RAW and a Photographic Style together (a style is not kept in a RAW file), nor for a switch that is
// already on (Enhanced Stabilization); Slo-mo's 1080p reads HD, as the Camera shows it.
ok(!RECIPES.some((r) => /raw/.test(r.s.fmt || '') && r.s.style[0] !== 'Standard') && !RECIPES.some((r) => r.s.stab), 'no recipe asks for RAW with a style, or for Enhanced Stabilization, which is on by default');
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url + '#skate-slow-mo'); await page.waitForSelector('#sheet[open]');
  ok((await steps(page)).includes('At the top of the screen, tap the numbers until they read HD · 240 fps.'), 'Slo-mo at 1080p says HD · 240 fps, as the Camera shows it');
  await ctx.close();
}

// Everyday words find their recipe first, in every language: a recipe's own words (fish, もみじ, दीया), Indoor's words
// (home, casa), beach and sea as Coast words, holidays and family words.
for (const [l, q, want] of [['en', 'fish', 'aquarium'], ['en', 'foliage', 'autumn-leaves'], ['en', 'birthday party at home', 'birthday-candles'], ['en', 'beach', 'coast'],
  ['es', 'pez', 'aquarium'], ['es', 'playa', 'coast'], ['de', 'Laub', 'autumn-leaves'], ['de', 'Goldfisch', 'aquarium'], ['de', 'Silvester', 'fireworks'], ['pt', 'Réveillon', 'fireworks'],
  ['ar', 'سمك', 'aquarium'], ['ar', 'كيكة', 'birthday-candles'], ['hi', 'दीया', 'festive-lights'], ['hi', 'मछली', 'aquarium'],
  ['ja', 'もみじ', 'autumn-leaves'], ['ja', 'すいぞくかん', 'aquarium'], ['ja', 'はなび', 'fireworks']]) {
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((v) => localStorage.setItem('sr.lang', JSON.stringify(v)), l);
  await page.goto(url); await page.waitForFunction((v) => document.documentElement.lang === v, l);
  await page.fill('#q', q); await page.waitForTimeout(120);
  const id = await page.locator('#list .card').first().getAttribute('data-id');
  ok(want === 'coast' ? byId(id)?.place.includes('coast') : id === want, `search (${l}): “${q}” finds ${want === 'coast' ? 'a coast recipe' : want} first (${id})`);
  await ctx.close();
}

// Fixes from the review of this round.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript(() => { if (!sessionStorage.getItem('set')) { localStorage.setItem('sr.dev', '"16p"'); sessionStorage.setItem('set', '1'); } });
  await page.goto(url);
  // Own recipes keep the 5x lens of the 16 Pro after a reload.
  await page.click('[data-tab="saved"]'); await page.click('[data-new]'); await page.waitForSelector('#edit[open]');
  await page.selectOption('#form [name="zoom"]', '5'); await page.click('#edit [type="submit"]'); await page.waitForSelector('#sheet[open]');
  await page.reload(); await page.waitForSelector('#sheet[open]');
  ok((await steps(page)).includes('Tap 5x.'), 'an own recipe keeps the 16 Pro’s 5x lens after a reload');
  await close(page);
  // The editor: no Cinematic mode on the Air (a Cinematic recipe starts as Video), no Audio Mix on the iPhone 15.
  await page.evaluate(() => { localStorage.setItem('sr.dev', '"air"'); location.hash = 'cinematic-portrait'; }); await page.reload(); await page.waitForSelector('#sheet[open]');
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
  const modes = await page.$$eval('#form [name="mode"] option', (os) => os.map((o) => o.value));
  ok(!modes.includes('Cinematic') && (await page.inputValue('#form [name="mode"]')) === 'Video', 'iPhone Air editor: no Cinematic mode; a Cinematic recipe starts as Video');
  await page.click('#edit [data-close]');
  await page.evaluate(() => { localStorage.setItem('sr.dev', '"15"'); location.hash = 'cinematic-walk'; }); await page.reload(); await page.waitForSelector('#sheet[open]');
  await page.click('[data-act="copy"]'); await page.waitForSelector('#edit[open]');
  ok(await page.$eval('#form [name="mix"]', (el) => el.closest('label').hidden), 'iPhone 15 editor: no Audio Mix');
  // An edited form's question has the focus on Discard.
  await page.fill('#form [name="name"]', 'x'); await page.click('#edit [data-close]'); await page.waitForSelector('#edit #toast button');
  ok(await page.evaluate(() => document.activeElement === document.querySelector('#edit #toast button')), 'Discard has the focus');
  // Moving on from Discard with the keyboard (keeping the changes) takes the question away, as a tap elsewhere does.
  await page.keyboard.press('Shift+Tab');
  ok(await page.evaluate(() => !document.querySelector('#edit #toast').textContent && document.querySelector('#edit').open), 'the question goes once the focus moves on from Discard, and the form stays');
  await page.click('#edit [data-close]'); await page.waitForSelector('#edit #toast button');
  await page.click('#toast button');
  // Ticks come back only to the same steps: not after the phone changes.
  await page.evaluate(() => { localStorage.setItem('sr.dev', '"17p"'); location.hash = 'starry-sky'; }); await page.reload(); await page.waitForSelector('#sheet[open]');
  await page.locator('.check input').nth(1).check(); await close(page);
  await page.evaluate(() => { localStorage.setItem('sr.dev', '"16e"'); location.hash = 'starry-sky'; }); await page.reload(); await page.waitForSelector('#sheet[open]');
  ok(!(await page.locator('.check input:checked').count()), 'ticks are not put back on other steps (another iPhone)');
  await close(page);
  // Without ProRAW, a 12 MP lens says 12 MP.
  await page.evaluate(() => { localStorage.setItem('sr.dev', '"16"'); location.hash = 'storm-clouds-raw'; }); await page.reload(); await page.waitForSelector('#sheet[open]');
  const n16 = await text(page, '#sheet .notes');
  ok(n16.includes('normal 12 MP photo') && !n16.includes('HEIF Max (48 MP)'), 'iPhone 16: no ProRAW at the 12 MP Ultra Wide says 12 MP, not 48: ' + n16);
  await close(page);
  await ctx.close();
}
for (const [l, q, ok1, why] of [['en', 'kids at sunset', (ids) => !ids.includes('birthday-candles'), 'not the indoor birthday (made by day and by night, which counts when choosing a light, not in search)'],
  ['zh-Hans', '生日派对', (ids) => ids.slice(0, 3).includes('birthday-candles'), 'the birthday recipe (生日 + 派对)'], ['ja', 'うちの犬', (ids) => ids.length > 1 && ids.every((id) => byId(id).subject.includes('pets') || byId(id).subject.includes('kids')), 'the dog recipes'],
  ['en', 'portrait mode', (ids) => ids.includes('golden-portrait'), 'the portraits ("mode" is skipped)']]) {
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.addInitScript((v) => localStorage.setItem('sr.lang', JSON.stringify(v)), l);
  await page.goto(url); await page.waitForFunction((v) => document.documentElement.lang === v, l);
  await page.fill('#q', q); await page.waitForTimeout(150);
  const ids = await page.locator('#list .card').evaluateAll((els) => els.map((e) => e.dataset.id));
  ok(ok1(ids), `search (${l}): “${q}” finds ${why} (${ids.slice(0, 4)})`);
  await ctx.close();
}

// Every recipe's own name finds it among the first three, in every language: no skipped word, cut phrase or close
// match may hide the recipe you name.
{
  const codes = ['en', ...Object.keys(PACK)];
  for (let i = 0; i < codes.length; i += 8) await Promise.all(codes.slice(i, i + 8).map(async (l) => {
    const ctx = await phone(402, 874), page = await ctx.newPage();
    await page.addInitScript((x) => localStorage.setItem('sr.lang', JSON.stringify(x)), l);
    await page.goto(url); await page.waitForFunction((x) => document.documentElement.lang === x, l);
    const names = RECIPES.map((r) => [r.id, l === 'en' ? r.name : PACK[l].recipes[r.id][0]]);
    const bad = await page.evaluate((names) => {
      const q = document.querySelector('#q'), pool = new Set([...document.querySelectorAll('#list .card')].map((c) => c.dataset.id)), out = [];
      for (const [id, name] of names) {
        if (!pool.has(id)) continue;
        q.value = name; q.dispatchEvent(new Event('input', { bubbles: true }));
        if (![...document.querySelectorAll('#list .card')].slice(0, 3).some((c) => c.dataset.id === id)) out.push(`${id} (“${name}”)`);
      }
      return out;
    }, names);
    ok(!bad.length, `search (${l}): every recipe's own name finds it among the first three` + (bad.length ? ': ' + bad.join(', ') : ''));
    await ctx.close();
  }));
}

// Saved lists the most recently saved first; saving a recipe again moves it back to the top.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await page.goto(url);
  const save = async (id) => { await page.locator(`.card[data-id="${id}"]`).click(); await page.click('#sheet [data-act="save"]'); await close(page); };
  for (const id of ['starry-sky', 'golden-glow', 'pet-portrait']) await save(id);
  await page.click('[data-tab="saved"]');
  const ids = () => page.locator('#list .card').evaluateAll((els) => els.map((e) => e.dataset.id).join());
  ok((await ids()) === 'pet-portrait,golden-glow,starry-sky', 'Saved shows the latest saved first');
  await page.reload(); await page.click('[data-tab="saved"]');
  ok((await ids()) === 'pet-portrait,golden-glow,starry-sky', 'and keeps that order after a reload');
  await ctx.close();
}

// Saved: a recipe of your own from scratch, and Edit right on the card.
{
  const ctx = await phone(402, 874), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.click('[data-tab="saved"]');
  ok(await page.locator('#saved-bar [data-new]').isVisible() && (await text(page, '#list .empty')).includes('New recipe'), 'Saved offers New recipe, also in its empty message');
  await page.click('[data-new]');
  await page.waitForSelector('#edit[open]');
  ok((await text(page, '#edit-title')) === 'New recipe' && (await page.inputValue('#form [name="name"]')) === 'My recipe', 'the editor opens a blank recipe named My recipe');
  ok((await text(page, '#form-body .hint')).startsWith('The Camera app’s own controls, as on your iPhone 17 Pro.'), 'the editor explains itself and names the phone');
  ok(await page.evaluate(() => { const a = document.querySelector('#edit-title').getBoundingClientRect(), b = document.querySelector('#edit [type="submit"]').getBoundingClientRect();
    return a.height > 0 && (a.top >= b.bottom - 1 || a.right <= b.left + 1 || a.left >= b.right - 1); }), 'the editor title shows, not hidden under Save');
  await page.click('#edit [type="submit"]');
  await page.waitForSelector('#sheet[open]');
  ok((await text(page, '#sheet h2')) === 'My recipe' && (await steps(page)).length >= 1, 'saving it opens the new recipe with its steps');
  await page.click('#sheet [data-close]');
  const card = page.locator('#list .card').first();
  ok((await card.locator('h2').textContent()) === 'My recipe' && (await card.locator('[data-edit]').count()) === 1, 'the new recipe is first in Saved, with an Edit control');
  await card.locator('[data-edit]').click();
  await page.waitForSelector('#edit[open]');
  ok(!(await page.locator('#sheet[open]').count()) && (await text(page, '#edit-title')) === 'Edit recipe', 'Edit on the card opens the editor, not the recipe');
  await page.fill('#form [name="name"]', 'Garden birds at dawn');
  await page.selectOption('#form [name="mode"]', 'Portrait');
  await page.click('#edit [type="submit"]');
  await page.waitForTimeout(300);
  ok(!(await page.locator('#sheet[open]').count()) && (await page.locator('#list .card').first().locator('h2').textContent()) === 'Garden birds at dawn', 'saving from the card updates the card and stays in the list');
  ok(await page.evaluate(() => document.activeElement?.closest('.card')?.querySelector('h2')?.textContent === 'Garden birds at dawn'), 'focus returns to that card');
  await page.click('[data-new]'); await page.waitForSelector('#edit[open]');
  ok((await page.inputValue('#form [name="name"]')) === 'My recipe', 'a second new recipe is also My recipe while that name is free');
  await page.click('#edit [type="submit"]'); await page.waitForSelector('#sheet[open]'); await page.click('#sheet [data-close]');
  await page.click('[data-new]'); await page.waitForSelector('#edit[open]');
  ok((await page.inputValue('#form [name="name"]')) === 'My recipe 2', 'the next one is numbered');
  await page.keyboard.press('Escape');
  const es = await page.evaluate(() => JSON.parse(localStorage.getItem('sr.mine')).map((m) => [m.name, m.s.mode]));
  ok(es.length === 2 && es[0][0] === 'My recipe' && es[1][1] === 'Portrait', 'both recipes are kept on the phone');
  await page.click('[data-tab="recipes"]');
  ok((await page.locator('#list .card[data-id^="u"]').count()) === 2 && (await page.locator('#list .card[data-id^="u"] [data-edit]').count()) === 2, 'own recipes list on Recipes too, with Edit');
  await page.click('[data-tab="settings"]');
  ok((await page.getAttribute('#help', 'href')).endsWith('/support.html') && (await text(page, '#help')) === 'Help and contact' && (await page.getAttribute('#privacy', 'href')).endsWith('/privacy.html')
    && (await page.getAttribute('#sources', 'href')).endsWith('/destello/sources.html') && (await text(page, '#sources')) === 'Where the settings come from', 'About links to help, the privacy policy and where the settings come from');
  ok((await text(page, '#phone-why')) === 'Every recipe adjusts to this iPhone.' && (await page.getAttribute('[data-phone].pick', 'aria-describedby')).includes('phone-why'), 'Settings says recipes follow the chosen iPhone');
  ok(!errors.length, 'own recipes: no page errors ' + errors.join(' | '));
  await ctx.close();
}

// The App Store app follows Reduce Transparency: solid tab bar and sheets instead of glass, at once when it changes.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await ctx.addInitScript(() => { window.destello = { native: true, model: 'iPhone18,1', version: '0.1', solid: true }; });
  await page.goto(url);
  const glass = () => page.evaluate(() => getComputedStyle(document.querySelector('.tabs')).backdropFilter);
  ok((await glass()) === 'none', 'Reduce Transparency on in the iPhone: a solid tab bar in the App Store app');
  await page.evaluate(() => { window.destello.solid = false; dispatchEvent(new Event('destellodisplay')); });
  ok((await glass()) !== 'none', 'and glass again when it is turned off while the app is open');
  await ctx.close();
}

// The App Store app follows Button Shapes (text buttons underlined) and On/Off Labels (switches marked), as iOS does.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await ctx.addInitScript(() => { window.destello = { native: true, model: 'iPhone18,1', version: '0.1', shapes: true, labels: true }; });
  await page.goto(url);
  await page.click('[data-tab="settings"]');
  const marks = () => page.evaluate(() => [getComputedStyle(document.querySelector('#bold'), '::before').content, getComputedStyle(document.querySelector('#lede .phone')).textDecorationLine]);
  const [mark, line] = await marks();
  ok(mark !== 'none' && line.includes('underline'), 'Button Shapes and On/Off Labels on in the iPhone: underlined text buttons, marked switches');
  await page.evaluate(() => { Object.assign(window.destello, { shapes: false, labels: false }); dispatchEvent(new Event('destellodisplay')); });
  const [mark2, line2] = await marks();
  ok(mark2 === 'none' && !line2.includes('underline'), 'and plain again when they are turned off');
  await ctx.close();
}

// The App Store app starts bold when Bold Text is on in the iPhone's Settings and follows a change while it is open;
// once the app's own Bold Text switch is set, that choice wins.
{
  const ctx = await phone(402, 874), page = await ctx.newPage();
  await ctx.addInitScript(() => { window.destello = { native: true, model: 'iPhone18,1', version: '0.1', bold: true }; });
  await page.goto(url);
  const bold = () => page.evaluate(() => document.documentElement.classList.contains('bold'));
  ok(await bold(), 'Bold Text on in the iPhone: the App Store app starts bold');
  await page.evaluate(() => { window.destello.bold = false; dispatchEvent(new Event('destellodisplay')); });
  ok(!(await bold()), 'and follows Bold Text being turned off while it is open');
  await page.evaluate(() => { window.destello.bold = true; dispatchEvent(new Event('destellodisplay')); });
  await page.click('[data-tab="settings"]'); await page.click('#bold');
  ok(!(await bold()) && !(await page.isChecked('#bold')), 'the app’s own Bold Text switch wins once set');
  await ctx.close();
}

// The App Store app: a native shell names the phone, shows the share sheet, gets a tap per tick and hears the appearance.
{
  const ctx = await phone(402, 874, { fresh: true }), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.addInitScript(() => {
    window.destello = { native: true, model: 'iPhone18,2', version: '0.1' };
    window.__msgs = [];
    window.webkit = { messageHandlers: Object.fromEntries(['share', 'look', 'haptic'].map((n) => [n, { postMessage: (m) => window.__msgs.push([n, m]) }])) };
  });
  await page.goto(url);
  ok(!(await page.locator('#phones[open]').count()), 'shell names the phone: no first question');
  ok((await text(page, '#phone-name')) === 'Automatic · iPhone 17 Pro Max' && (await page.evaluate(() => localStorage.getItem('sr.auto'))) === '"iPhone18,2"', 'model iPhone18,2 is the iPhone 17 Pro Max, recognised (Automatic)');
  await page.locator('.card[data-id="starry-sky"]').click();
  await page.locator('#sheet .check input').first().click();
  await page.click('[data-act="share"]');
  const msgs = await page.evaluate(() => window.__msgs), share = msgs.find(([n]) => n === 'share')?.[1];
  ok(share?.title === 'Starry Sky' && /\n1\. /.test(share?.text || '') && !/https?:/.test(share?.text || ''), 'Share hands the recipe to the shell as text');
  ok(share?.text.includes('On iPhone 17 Pro Max') && share.text.includes('\nTips\n• '), 'the shared text names the iPhone it is for and keeps the tips');
  ok(msgs.some(([n, m]) => n === 'haptic' && m === 'tick'), 'a ticked step asks the shell for a tap');
  for (const b of await page.locator('#sheet .check input').all()) if (!(await b.isChecked())) await b.check();
  ok((await page.evaluate(() => window.__msgs.filter(([n]) => n === 'haptic').at(-1)[1])) === 'done', 'the last step asks the shell for the success tap');
  ok(msgs.some(([n, m]) => n === 'look' && m === 'system'), 'the shell hears the appearance at start');
  await page.click('#sheet [data-close]'); await page.click('[data-tab="settings"]'); await page.click('[data-look="dark"]');
  ok((await page.evaluate(() => window.__msgs.at(-1))).join(':') === 'look:dark', 'and every change of it');
  ok((await page.evaluate(() => navigator.serviceWorker.getRegistrations().then((r) => r.length))) === 0, 'no service worker inside the shell');
  ok(!errors.length, 'shell: no page errors ' + errors.join(' | '));
  await ctx.close();
  const ctx2 = await phone(402, 874, { fresh: true }), page2 = await ctx2.newPage();
  await ctx2.addInitScript(() => { window.destello = { native: true, model: 'iPhone99,9' }; });
  await page2.goto(url);
  ok(await page2.locator('#phones[open]').count(), 'an unknown model is still asked which iPhone');
  ok((await page2.textContent('#phones')).includes('Not in the list? Choose iPhone 16e if yours has one camera on the back'), 'and told which one to choose when it is not in the list');
  ok(await page2.evaluate(() => !!(document.querySelector('#phone-list').compareDocumentPosition(document.querySelector('[data-t="phone.other"]')) & Node.DOCUMENT_POSITION_FOLLOWING)), 'that hint comes after the list it is about');
  await ctx2.close();
}

// Recognising the iPhone. A screen only one model has (the Air, the Duo) is that model, Automatic, with no question; a
// shared one asks with only its models and Show all models; Display Zoom, Private Browsing, page zoom, iPads, Android
// and computers are asked as before. A model chosen by hand always wins; the App Store app follows a new iPhone.
{
  const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
  const iphone = (w, h, s = 3, o = {}) => phone(w, h, { fresh: true, userAgent: SAFARI, screen: { width: w, height: h }, deviceScaleFactor: s, ...o });
  const listed = async (p) => (await p.$$eval('#phone-list .opt', (e) => e.map((x) => x.textContent))).map(nb);
  const ls = (p, k) => p.evaluate((x) => localStorage.getItem('sr.' + x), k);
  const pressed = (p, id) => p.getAttribute(`#phones [data-dev="${id}"]`, 'aria-pressed');
  const lede = (p) => p.textContent('.lede .phone');
  const myPhone = async (p) => { await p.click('[data-tab="settings"]'); await p.click('#settings [data-phone]'); await p.waitForSelector('#phones[open]'); };
  const preset = (c, v) => c.addInitScript((x) => { if (!sessionStorage.getItem('preset')) { for (const [k, val] of Object.entries(x)) localStorage.setItem('sr.' + k, JSON.stringify(val)); sessionStorage.setItem('preset', '1'); } }, v);
  for (const [w, h, name] of [[420, 912, 'iPhone Air'], [466, 678, 'iPhone Duo'], [669, 951, 'iPhone Duo'], [951, 669, 'iPhone Duo']]) {
    const ctx = await iphone(w, h), page = await ctx.newPage(), id = name === 'iPhone Air' ? 'air' : 'duo';
    await page.goto(url + '#starry-sky'); await page.waitForSelector('#sheet[open]');
    const st = { q: await page.locator('#phones[open]').count(), lede: await lede(page), name: await text(page, '#phone-name'), why: await text(page, '#phone-why'), dev: await ls(page, 'dev'), auto: await ls(page, 'auto'), rail: await page.evaluate(() => document.documentElement.classList.contains('rail')) };
    ok(!st.q && st.lede === name && st.name === `Automatic · ${name}` && st.why === 'Every recipe adjusts to this iPhone.' && st.dev === `"${id}"` && st.auto === `"${Math.min(w, h)}x${Math.max(w, h)}@3"` && st.rail === (id === 'duo' && (w > h || (w >= 400 && w < 560))),
      `${w} × ${h}: the ${name}, recognised (Automatic) with no question, and a linked recipe opens ` + JSON.stringify(st));
    await ctx.close();
  }
  const OLD = ['iPhone 15', 'iPhone 15 Pro', 'iPhone 16e'];
  for (const [w, h, s, models] of [[402, 874, 3, ['iPhone 16 Pro', 'iPhone 17', 'iPhone 17 Pro', 'iPhone 18 Pro']], [440, 956, 3, ['iPhone 16 Pro Max', 'iPhone 17 Pro Max', 'iPhone 18 Pro Max']], [393, 852, 3, ['iPhone 15', 'iPhone 15 Pro', 'iPhone 16']],
    [430, 932, 3, ['iPhone 15 Plus', 'iPhone 15 Pro Max', 'iPhone 16 Plus']], [390, 844, 3, [...OLD, 'iPhone 17e']], [375, 667, 2, OLD], [414, 896, 2, OLD], [428, 926, 3, OLD]]) {
    const ctx = await iphone(w, h, s), page = await ctx.newPage();
    await page.goto(url); await page.waitForSelector('#phones[open]');
    const other = OLD.every((m) => models.includes(m)); // the "Not in the list?" hint only where the three models it names are listed
    const order = await page.evaluate((other) => { const l = document.querySelector('#phone-list'), a = document.querySelector('[data-all]'), h = document.querySelector('[data-t="phone.hint"]'), o = document.querySelector('#phone-other'); return !a.hidden && !!(l.compareDocumentPosition(a) & 4) && !h.hidden && !!(a.compareDocumentPosition(h) & 4) && o.hidden === !other; }, other);
    ok((await listed(page)).join() === models.join() && !(await page.locator('#phones [aria-pressed="true"]').count()) && order, `${w} × ${h} @${s}: the question lists only ${models.join(', ')}, nothing chosen, then Show all models and the hint${other ? 's' : ' (not the one naming models that are not listed)'}`);
    await ctx.close();
  }
  const ANDROID = 'Mozilla/5.0 (Linux; Android 16; Pixel 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36';
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
  const IPAD = 'Mozilla/5.0 (iPad; CPU OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
  for (const [w, h, s, o, what] of [[414, 896, 3, {}, 'the size every wider iPhone reports in Private Browsing'], [375, 812, 3, {}, 'Display Zoom'], [320, 693, 3, {}, 'Display Zoom'], [402, 874, 3.45, {}, 'page zoom'],
    [744, 1133, 2, {}, 'an iPad'], [420, 912, 3, { userAgent: undefined }, 'a computer'], [420, 912, 3, { userAgent: MAC }, 'an iPad, or an iPhone asking for the desktop site'], [375, 667, 2, { userAgent: IPAD }, 'an iPad in a window an older iPhone\'s size'], [393, 852, 3, { userAgent: ANDROID }, 'Android']]) {
    const ctx = await iphone(w, h, s, o), page = await ctx.newPage();
    await page.goto(url); await page.waitForSelector('#phones[open]');
    const full = (await page.locator('#phone-list .opt').count()) === DEVICES.length && await page.locator('[data-all]').isHidden() && !(await page.locator('#phones [data-dev="auto"]').count()) && await page.locator('#phone-other').isVisible();
    await page.click('#phones [data-close]'); await page.waitForSelector('#toast:not(:empty)');
    ok(full && (await text(page, '#toast')).includes('Steps are for iPhone 17 Pro until you choose your iPhone.'), `${what} (${w} × ${h} @${s}): asked with every model, as before; unanswered, iPhone 17 Pro`);
    await ctx.close();
  }
  // Show all models, a choice from it, and the short list again next time.
  {
    const ctx = await iphone(402, 874), page = await ctx.newPage();
    await page.goto(url); await page.waitForSelector('#phones[open]');
    await page.click('[data-all]');
    ok((await page.locator('#phone-list .opt').count()) === DEVICES.length && await page.locator('[data-all]').isHidden() && (await page.evaluate(() => document.activeElement.textContent)) === 'iPhone 15', 'Show all models lists every model, the focus on the first one not shown before');
    await page.click('#phones [data-dev="17"]');
    ok((await lede(page)) === 'iPhone 17' && (await ls(page, 'dev')) === '"17"' && (await ls(page, 'auto')) === 'false', 'a model chosen from it is a choice by hand');
    await page.reload();
    ok(!(await page.locator('#phones[open]').count()), 'and not asked again');
    await myPhone(page);
    ok((await listed(page)).join() === 'iPhone 16 Pro,iPhone 17,iPhone 17 Pro,iPhone 18 Pro' && (await pressed(page, '17')) === 'true' && await page.locator('[data-all]').isVisible(), 'reopened, the list is short again, with the choice pressed');
    await page.click('[data-all]'); await page.click('#phones [data-dev="15"]'); await page.click('#settings [data-phone]');
    ok((await listed(page)).join() === 'iPhone 15,iPhone 16 Pro,iPhone 17,iPhone 17 Pro,iPhone 18 Pro' && (await pressed(page, '15')) === 'true' && (await text(page, '#phone-why')) === 'Steps are for iPhone 15, not this iPhone.', 'a choice from all models joins the short list, and Settings say the steps are for it, not this iPhone');
    await page.click('[data-all]'); await page.selectOption('#lang', 'de'); await page.waitForFunction(() => document.documentElement.lang === 'de');
    ok((await page.locator('#phones[open] #phone-list .opt').count()) === DEVICES.length && await page.locator('[data-all]').isHidden() && (await text(page, '#phones-title')) === PACK.de.ui['phone.title'], 'switching the language with every model shown keeps them shown, in the new language');
    await ctx.close();
  }
  for (const [w, h, dev] of [[390, 844, 'iPhone 15'], [440, 956, 'iPhone 17 Pro Max'], [402, 874, 'iPhone 17 Pro']]) {
    const ctx = await iphone(w, h), page = await ctx.newPage();
    await page.goto(url); await page.waitForSelector('#phones[open]'); await page.click('#phones [data-close]'); await page.waitForSelector('#toast:not(:empty)');
    const msg = await text(page, '#toast');
    await page.reload();
    ok(msg.includes(`Steps are for ${dev} until you choose your iPhone.`) && (await page.locator('#phones[open]').count()) === 1, `${w} × ${h}, closed unanswered: this visit uses ${dev} and says so; the next asks again`);
    await ctx.close();
  }
  // Automatic and a choice by hand, on an iPhone Air.
  {
    const ctx = await iphone(420, 912), page = await ctx.newPage();
    await page.goto(url); await myPhone(page);
    ok((await listed(page)).join() === 'Automatic · iPhone Air' && (await pressed(page, 'auto')) === 'true' && await page.locator('[data-all]').isVisible() && await page.locator('#phone-other').isHidden(), 'iPhone Air: the list is Automatic · iPhone Air, chosen, and Show all models');
    await page.click('[data-all]');
    ok((await page.locator('#phone-list .opt').count()) === DEVICES.length && !(await listed(page)).includes('iPhone Air') && await page.locator('#phone-other').isVisible(), 'all models: each once, the Air as Automatic');
    await page.click('#phones [data-dev="17p"]');
    ok((await lede(page)) === 'iPhone 17 Pro' && (await text(page, '#phone-name')) === 'iPhone 17 Pro' && (await text(page, '#phone-why')) === 'Steps are for iPhone 17 Pro, not this iPhone.', 'another model chosen by hand: Settings says the steps are for it, not this iPhone');
    await page.reload(); await page.reload();
    ok((await lede(page)) === 'iPhone 17 Pro', 'a model chosen by hand is never replaced by the recognised one');
    await myPhone(page);
    ok((await listed(page)).join() === 'Automatic · iPhone Air,iPhone 17 Pro' && (await pressed(page, 'auto')) === 'false' && (await pressed(page, '17p')) === 'true', 'the list: Automatic, and the model chosen, pressed');
    await page.click('#phones [data-dev="auto"]');
    ok((await lede(page)) === 'iPhone Air' && (await text(page, '#phone-name')) === 'Automatic · iPhone Air' && (await text(page, '#phone-why')) === 'Every recipe adjusts to this iPhone.' && (await ls(page, 'dev')) === '"air"' && (await ls(page, 'auto')) === '"420x912@3"', 'Automatic: back to the recognised iPhone');
    await ctx.close();
  }
  for (const [w, h, s] of [[375, 812, 3], [420, 912, 3.45]]) { // recognised before, not now: nothing changes
    const ctx = await iphone(w, h, s), page = await ctx.newPage();
    await preset(ctx, { dev: 'air', auto: '420x912@3' });
    await page.goto(url);
    ok(!(await page.locator('#phones[open]').count()) && (await lede(page)) === 'iPhone Air' && (await ls(page, 'dev')) === '"air"' && (await ls(page, 'auto')) === '"420x912@3"', `not recognised now (${w} × ${h} @${s}): the Air recognised before stays, and nothing is asked`);
    await ctx.close();
  }
  for (const [dev, name, auto, why] of [['air', 'iPhone Air', '"420x912@3"', 'Every recipe adjusts to this iPhone.'], ['15', 'iPhone 15', null, 'Steps are for iPhone 15, not this iPhone.']]) { // chosen before this version
    const ctx = await iphone(420, 912), page = await ctx.newPage();
    await preset(ctx, { dev });
    await page.goto(url);
    ok((await lede(page)) === name && (await text(page, '#phone-why')) === why && (await ls(page, 'auto')) === auto, `chosen before recognition: ${name} on an iPhone Air ${auto ? 'becomes Automatic' : 'stays, with the "not this iPhone" line'}`);
    await ctx.close();
  }
  // The Duo's column at the side follows the iPhone in hand, not a model chosen for someone else.
  for (const [w, h, dev, rail] of [[402, 874, 'duo', false], [466, 678, '17p', true]]) {
    const ctx = await iphone(w, h), page = await ctx.newPage();
    await preset(ctx, { dev, auto: false });
    await page.goto(url);
    ok((await page.evaluate(() => document.documentElement.classList.contains('rail'))) === rail, `${dev === 'duo' ? 'the iPhone Duo chosen on another iPhone: the bar stays at the bottom' : 'on an iPhone Duo with another model chosen: the column is at the side'}`);
    await ctx.close();
  }
  // The App Store app: a choice by hand stays; Automatic follows a new listed iPhone; an unlisted one asks again; an
  // older iPhone is offered the three models the hint names; an unlisted identifier on the Duo's screen is the Duo.
  const shellAt = async (model, before, o = {}) => {
    const c = await phone(o.w || 402, o.h || 874, { fresh: true, userAgent: o.ua || SAFARI, screen: { width: o.w || 402, height: o.h || 874 }, deviceScaleFactor: 3 }), p = await c.newPage(); // as in WKWebView: an iPhone user agent and screen
    await c.addInitScript((m) => { window.destello = { native: true, model: m }; }, model);
    await preset(c, before); await p.goto(url); return [c, p];
  };
  {
    const [c, p] = await shellAt('iPhone18,2', { dev: '16e', auto: false });
    await p.reload(); await p.reload();
    const why = await text(p, '#phone-why');
    await myPhone(p);
    ok((await lede(p)) === 'iPhone 16e' && why === 'Steps are for iPhone 16e, not this iPhone.' && (await listed(p)).join() === 'Automatic · iPhone 17 Pro Max,iPhone 16e' && (await pressed(p, 'auto')) === 'false' && (await pressed(p, '16e')) === 'true', 'App Store app: a model chosen by hand stays, said to be not this iPhone, with Automatic on offer');
    await c.close();
  }
  {
    const [c, p] = await shellAt('iPhone19,2', { dev: '17pm', auto: 'iPhone18,2' });
    ok((await lede(p)) === 'iPhone 18 Pro' && (await text(p, '#phone-name')) === 'Automatic · iPhone 18 Pro' && (await ls(p, 'auto')) === '"iPhone19,2"', 'App Store app on a new iPhone (a backup restored): Automatic follows it');
    await c.close();
  }
  {
    const [c, p] = await shellAt('iPhone20,1', { dev: '17p', auto: 'iPhone18,1' });
    ok((await p.locator('#phones[open]').count()) === 1 && (await listed(p)).join() === 'iPhone 16 Pro,iPhone 17,iPhone 17 Pro,iPhone 18 Pro' && await p.locator('[data-all]').isVisible() && !(await p.locator('#phones [aria-pressed="true"]').count()) && (await ls(p, 'dev')) === null, 'App Store app on a new iPhone it does not list: the old Automatic model is forgotten and the question asks, with the models its screen allows');
    await c.close();
  }
  {
    const [c, p] = await shellAt('iPhone14,7', {});
    ok((await listed(p)).join() === OLD.join() && await p.locator('#phone-other').isVisible(), 'App Store app on an iPhone 14: the question offers iPhone 15, 15 Pro and 16e, with the hint');
    await p.click('#phones [data-dev="15"]'); await p.reload();
    ok((await lede(p)) === 'iPhone 15' && !(await p.locator('#phones[open]').count()) && (await ls(p, 'auto')) === 'false', 'and the answer is kept');
    await c.close();
  }
  {
    const [c, p] = await shellAt('iPhone19,9', {}, { w: 466, h: 678, ua: SAFARI });
    ok((await lede(p)) === 'iPhone Duo' && (await text(p, '#phone-name')) === 'Automatic · iPhone Duo' && await p.evaluate(() => document.documentElement.classList.contains('rail')), 'App Store app with an identifier it does not know, on the Duo\'s screen: the iPhone Duo');
    await c.close();
  }
  // On the web too, an Automatic model carried to a screen it cannot have (an Air's choice on 402 × 874) is forgotten and
  // the question asks, as on a first visit; a model the screen allows is kept.
  for (const [dev, auto, asks] of [['air', '420x912@3', true], ['17p', '402x874@3', false]]) {
    const ctx = await iphone(402, 874); await preset(ctx, { dev, auto }); const page = await ctx.newPage();
    await page.goto(url); if (asks) await page.waitForSelector('#phones[open]');
    ok(asks ? (await listed(page)).join() === 'iPhone 16 Pro,iPhone 17,iPhone 17 Pro,iPhone 18 Pro' && (await ls(page, 'dev')) === null && await page.locator('[data-all]').isVisible()
      : !(await page.locator('#phones[open]').count()) && (await lede(page)) === 'iPhone 17 Pro' && (await ls(page, 'dev')) === '"17p"',
      asks ? 'Automatic iPhone Air carried to a 402 × 874 screen: forgotten, and the question asks with the models that screen allows' : 'Automatic iPhone 17 Pro carried to a 402 × 874 screen, which it allows: kept');
    await ctx.close();
  }
  // Two tabs: the phone chosen in one is followed by the other, which does not write its older choice back.
  {
    const ctx = await iphone(420, 912), a = await ctx.newPage(), b = await ctx.newPage();
    await a.goto(url); await b.goto(url);
    await myPhone(a); await a.click('[data-all]'); await a.click('#phones [data-dev="17p"]');
    await b.waitForFunction(() => document.querySelector('#phone-name')?.textContent === 'iPhone 17 Pro', null, { timeout: 5000 }).catch(() => {});
    ok((await text(b, '#phone-name')) === 'iPhone 17 Pro' && (await text(b, '#phone-why')) === 'Steps are for iPhone 17 Pro, not this iPhone.' && (await lede(b)) === 'iPhone 17 Pro', 'two tabs: the other tab follows the phone chosen here, without a reload');
    await myPhone(b);
    ok((await pressed(b, '17p')) === 'true' && (await ls(b, 'dev')) === '"17p"', 'and its list shows that choice pressed, so Automatic there would be a choice, not an accident');
    await ctx.close();
  }
  // Storage blocked: recognised all the same; a choice by hand and Automatic work for the visit.
  {
    const ctx = await iphone(420, 912), page = await ctx.newPage();
    await page.addInitScript(() => { for (const k of ['getItem', 'setItem', 'removeItem']) Storage.prototype[k] = () => { throw new DOMException('blocked', 'SecurityError'); }; });
    await page.goto(url);
    const first = !(await page.locator('#phones[open]').count()) && (await text(page, '#phone-name')) === 'Automatic · iPhone Air';
    await myPhone(page); await page.click('[data-all]'); await page.click('#phones [data-dev="17p"]');
    const hand = await text(page, '#phone-name');
    await page.click('#settings [data-phone]'); await page.click('#phones [data-dev="auto"]');
    ok(first && hand === 'iPhone 17 Pro' && (await text(page, '#phone-name')) === 'Automatic · iPhone Air', 'storage blocked: the Air is still recognised, and a choice by hand and Automatic work for the visit');
    await ctx.close();
  }
  // In German, the words come from its pack; no screen of the list scrolls sideways at the largest text size.
  {
    const ctx = await iphone(420, 912), page = await ctx.newPage();
    await preset(ctx, { lang: 'de' });
    await page.goto(url); await page.waitForFunction(() => document.documentElement.lang === 'de');
    await myPhone(page);
    ok((await text(page, '#phone-name')) === PACK.de.ui['phone.auto'].replace('{phone}', 'iPhone Air') && (await text(page, '[data-all]')) === PACK.de.ui['phone.all'], 'German: Automatic and Show all models in its own words');
    await ctx.close();
  }
  // The longest words (Hungarian, Tamil, Telugu, Greek) at the two largest sizes, on the narrowest screens that show the
  // button: the short list for an older iPhone, then every model; and the Automatic row in the App Store app.
  const over = (p, w) => p.evaluate((vw) => { const d = document.querySelector('#phones'); return { page: document.documentElement.scrollWidth > vw, dlg: d.scrollWidth - d.clientWidth > 1, rows: [...d.querySelectorAll('.opt, [data-all]')].filter((x) => x.offsetParent && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent) }; }, w);
  const bad = [];
  for (const code of ['en', 'de', 'el', 'hu', 'ta', 'te']) {
    for (const [w, h, size] of [[375, 667, 11], [320, 568, 10]]) {
      const ctx = await iphone(w, h, 2), page = await ctx.newPage();
      await preset(ctx, { size, ax: true, ...(code === 'en' ? {} : { lang: code }) });
      await page.goto(url); await page.waitForSelector('#phones[open]');
      const a = await over(page, w); await page.click('[data-all]'); const b = await over(page, w);
      for (const [k, r] of [['short', a], ['all', b]]) if (r.page || r.dlg || r.rows.length) bad.push(`${code} ${w} size ${size} ${k}: ${JSON.stringify(r)}`);
      await ctx.close();
    }
    const [c, p] = await shellAt('iPhone18,2', { size: 11, ax: true, ...(code === 'en' ? {} : { lang: code }) }, { w: 375, h: 667 });
    await myPhone(p); const r = await over(p, 375);
    if (r.page || r.dlg || r.rows.length) bad.push(`${code} App Store app: ${JSON.stringify(r)}`);
    await c.close();
  }
  ok(!bad.length, 'largest text, longest words: the short list, Show all models, every model and the Automatic row stay on screen ' + bad.join(' | '));
  // Accessibility of the short list and of the Automatic list, light and dark.
  for (const colorScheme of ['light', 'dark']) {
    for (const [w, h, view] of [[402, 874, 'short list'], [420, 912, 'Automatic']]) {
      const ctx = await iphone(w, h, 3, { colorScheme, reducedMotion: 'reduce' }), page = await ctx.newPage();
      await page.goto(url + 'app.html'); // without the page's script policy, so axe can run
      if (view === 'Automatic') await myPhone(page); else await page.waitForSelector('#phones[open]');
      await page.addScriptTag({ path: axePath });
      const v = (await page.evaluate(() => axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'best-practice'] }))).violations;
      ok(!v.length, `axe ${colorScheme} phones (${view}): ${v.map((x) => `${x.id} (${x.nodes.length}) ${x.nodes[0].target}`).join('; ') || 'no violations'}`);
      await ctx.close();
    }
  }
}

// Round 7: another tab's deletion closes what showed that recipe; the Duo's column never cuts a label; a message inside
// a sheet stays centred on the Duo; messages that ask for an answer read at the chosen text size; the editor's sliders
// tell VoiceOver the value shown; Tab from Undo goes on to the list.
{
  const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1';
  const duo = (o = {}) => phone(466, 678, { fresh: true, userAgent: SAFARI, screen: { width: 466, height: 678 }, deviceScaleFactor: 3, ...o });
  const MINE = [1, 2, 3].map((n) => ({ id: 'u' + n, mine: 1, name: 'Own ' + n, note: '', s: { mode: 'Photo' }, tips: [] }));
  const preset = (c, v) => c.addInitScript((x) => { if (!sessionStorage.getItem('preset')) { for (const [k, val] of Object.entries(x)) localStorage.setItem('sr.' + k, JSON.stringify(val)); sessionStorage.setItem('preset', '1'); } }, v);
  for (const editing of [false, true]) {
    const ctx = await phone(402, 874), errors = [];
    await preset(ctx, { mine: MINE });
    const A = await ctx.newPage(), B = await ctx.newPage();
    B.on('pageerror', (e) => errors.push(e.message));
    await B.goto(url + '#u1'); await B.waitForSelector('#sheet[open]');
    if (editing) { await B.click('#sheet [data-act="edit"]'); await B.waitForSelector('#edit[open]'); await B.fill('#form [name="name"]', 'Own 1 changed'); }
    await A.goto(url + '#u1'); await A.waitForSelector('#sheet[open]'); await A.click('#sheet [data-act="del"]');
    await B.waitForFunction(() => !document.querySelector('#sheet').open && !document.querySelector('#edit').open, null, { timeout: 3000 }).catch(() => {});
    const st = await B.evaluate(() => ({ sheet: document.querySelector('#sheet').open, edit: document.querySelector('#edit').open, toast: document.querySelector('#toast').textContent, mine: JSON.parse(localStorage.getItem('sr.mine')).map((r) => r.name) }));
    ok(!st.sheet && !st.edit && !st.toast && st.mine.join() === 'Own 2,Own 3' && !errors.length, `a recipe deleted in another tab: ${editing ? 'the editor' : 'its sheet'} here closes, with no question and nothing else lost ` + JSON.stringify(st) + errors.join(' | '));
    await ctx.close();
  }
  {
    const bad = [];
    for (const lang of ['de', 'el', 'ru', 'te']) for (const [size, ax] of [[4, false], [7, true], [11, true]]) {
      const ctx = await duo(), page = await ctx.newPage();
      await preset(ctx, { lang, size, ax });
      await page.goto(url); await page.waitForFunction((l) => document.documentElement.lang === l, lang);
      const r = await page.evaluate(() => ({ rail: document.documentElement.classList.contains('rail'), cut: [...document.querySelectorAll('.tabs span')].filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent), px: Math.min(...[...document.querySelectorAll('.tabs span')].map((x) => parseFloat(getComputedStyle(x).fontSize))) }));
      if (!r.rail || r.cut.length || r.px < 9) bad.push(`${lang} ${size}: ${JSON.stringify(r)}`);
      await ctx.close();
    }
    ok(!bad.length, 'iPhone Duo, its column: German, Greek, Russian and Telugu labels are never cut, at the default and the accessibility sizes ' + bad.join(' | '));
  }
  {
    const ctx = await duo(), page = await ctx.newPage();
    await page.goto(url + '#golden-portrait'); await page.waitForSelector('#sheet[open]');
    for (const b of await page.locator('#sheet .check input').all()) await b.check();
    await page.waitForFunction(() => document.querySelector('#toast').textContent.includes('All set'));
    const off = await page.evaluate(() => { const t = document.querySelector('#toast').getBoundingClientRect(), s = document.querySelector('#sheet').getBoundingClientRect(); return Math.round((t.left + t.right) / 2 - (s.left + s.right) / 2); });
    ok(Math.abs(off) <= 4, `iPhone Duo: the "All set" message inside the recipe is centred in it (${off} px off)`);
    await ctx.close();
  }
  {
    const ctx = await phone(375, 667), page = await ctx.newPage();
    await preset(ctx, { mine: MINE.slice(0, 1), size: 11, ax: true });
    await page.goto(url + '#u1'); await page.waitForSelector('#sheet[open]'); await page.click('#sheet [data-act="del"]'); await page.waitForSelector('#toast:not(:empty)');
    const r = await page.evaluate(() => { const t = document.querySelector('#toast'), b = t.getBoundingClientRect(); return { font: getComputedStyle(t).fontSize, sh: getComputedStyle(document.documentElement).getPropertyValue('--t-sh').trim(), left: Math.round(b.left), right: Math.round(b.right), undo: t.querySelector('button').getBoundingClientRect().height }; });
    ok(parseFloat(r.font) === Math.min(parseFloat(r.sh), 28) && r.left >= 0 && r.right <= 375 && r.undo >= 44, 'at the largest text size the Deleted message and its Undo read at the Subheadline size, capped at 28 px, and stay on screen ' + JSON.stringify(r));
    await ctx.close();
  }
  {
    const ctx = await phone(402, 874), page = await ctx.newPage();
    await page.goto(url + '#golden-portrait'); await page.waitForSelector('#sheet[open]'); await page.click('#sheet [data-act="copy"]'); await page.waitForSelector('#edit[open]');
    const before = await page.evaluate(() => { const i = document.querySelector('#form [name="ev"]'); return [i.getAttribute('aria-valuetext'), i.closest('label').querySelector('.out').textContent]; });
    await page.locator('#form [name="ev"]').fill('0.7'); await page.locator('#form [name="ev"]').dispatchEvent('input');
    const after = await page.evaluate(() => { const i = document.querySelector('#form [name="ev"]'); return [i.getAttribute('aria-valuetext'), i.closest('label').querySelector('.out').textContent]; });
    ok(before[0] && before[0] === before[1] && after[0] === after[1] && after[0] === '+0.7', 'the editor\'s Exposure slider tells VoiceOver the value shown, as it changes ' + JSON.stringify([before, after]));
    await ctx.close();
  }
  {
    const ctx = await phone(402, 874), page = await ctx.newPage();
    await preset(ctx, { mine: MINE.slice(0, 2) });
    await page.goto(url); await page.click('[data-tab="saved"]'); await page.click('.card[data-id="u1"] .open'); await page.waitForSelector('#sheet[open]'); await page.click('#sheet [data-act="del"]'); await page.waitForSelector('#toast:not(:empty)');
    const focused = await page.evaluate(() => document.activeElement.textContent);
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => ({ toast: document.querySelector('#toast').textContent, active: document.activeElement.className + ':' + document.activeElement.textContent.trim().slice(0, 20), mine: JSON.parse(localStorage.getItem('sr.mine')).length }));
    ok(focused === 'Undo' && !r.toast && /open/.test(r.active) && r.mine === 1, 'Tab from Undo lets the message go and moves on to the list, not off the page ' + JSON.stringify(r));
    await ctx.close();
  }
}

await Promise.all([['17', 402, 874], ['17e', 390, 844], ['air', 420, 912], ['promax', 440, 956], ['narrow', 375, 667], ['17 sideways', 874, 402], ['promax sideways', 956, 440]].map(async ([n, w, h]) => {
  for (const colorScheme of ['light', 'dark']) {
    const ctx = await phone(w, h, { colorScheme, reducedMotion: 'reduce' }), page = await ctx.newPage();
    await page.goto(url);
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    ok(sw <= w, `${n} ${colorScheme}: no horizontal scroll (${sw}/${w})`);
    if (n.endsWith('sideways') && colorScheme === 'light') { // the App Store app and the web app turn with the phone
      const bar = await page.locator('.tabs').boundingBox();
      await page.locator('.card .open').first().click(); await page.waitForSelector('#sheet[open]');
      const sh = await page.locator('#sheet').boundingBox(), x = await page.locator('#sheet [data-close]').boundingBox();
      ok(bar.y + bar.height <= h && sh.y >= 0 && sh.y + sh.height <= h && x.y >= sh.y && x.y + x.height <= h, `${n}: the navigation bar, a recipe and its close button fit the screen`);
      await page.screenshot({ path: `${shots}/${n.replace(' ', '-')}-sheet.png` });
    }
    if (n === '17' || n === 'narrow') {
      await page.screenshot({ path: `${shots}/${n}-${colorScheme}-list.png` });
      await page.locator('.card[data-id="blue-hour-skyline"]').click();
      await page.screenshot({ path: `${shots}/${n}-${colorScheme}-sheet.png` });
      await page.click('[data-act="copy"]');
      await page.screenshot({ path: `${shots}/${n}-${colorScheme}-editor.png` });
    }
    await ctx.close();
  }
}));
await browser.close();
server.close();
console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
process.exitCode = fails ? 1 : 0;
