// Bundle src/ into dist/: an installable PWA (index.html) and an embeddable fragment (app.html).
// Usage: node tools/build.mjs
import { build, transform } from 'esbuild';
import { readFile, writeFile, mkdir, copyFile, readdir, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const src = new URL('src/', root), out = new URL('dist/', root);
const rd = (f) => readFile(new URL(f, src), 'utf8');
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });

const { version } = JSON.parse(await readFile(new URL('iterations.json', root), 'utf8'));
const js = async (pwa) => (await build({
  entryPoints: [new URL('app.js', src).pathname], bundle: true, minify: true, format: 'iife',
  target: 'safari16', write: false, legalComments: 'none', define: { PWA: String(pwa), VERSION: JSON.stringify(version) },
})).outputFiles[0].text.trim();
// esbuild keeps custom-property values verbatim, so trim their spaces here.
const css = (await transform(await rd('style.css'), { loader: 'css', minify: true, target: 'safari16' })).code.trim()
  .replace(/(--[\w-]+):\s+/g, '$1:').replace(/,\s+(?=[^;{}]*[;}])/g, ',');
// Collapse only whitespace that spans a line break, so deliberate spaces between inline elements stay.
const body = (await rd('index.html')).replace(/>\s*\n\s*</g, '><').trim();

const title = '<title>Destello</title>';
const desc = 'Destello: camera settings recipes for iPhone 15 and later, by subject, place, time, weather and look.';
const head = [
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">',
  `<meta name="description" content="${desc}">`,
  '<meta name="theme-color" content="#f2f3f5" media="(prefers-color-scheme: light)">',
  '<meta name="theme-color" content="#0b0c0f" media="(prefers-color-scheme: dark)">',
  '<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Destello">',
  '<link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="icon-180.png">',
].join('');

// Content Security Policy for the installed app: only this exact inline script may run.
const pwaJs = await js(true);
const sha = (t) => `'sha256-${createHash('sha256').update(t).digest('base64')}'`;
const csp = [`default-src 'self' destello:`, `script-src ${sha(pwaJs)}`, `style-src 'unsafe-inline'`, `img-src 'self' destello: data:`,
  `worker-src 'self'`, `object-src 'none'`, `base-uri 'none'`, `form-action 'none'`].join('; ');
const pwa = `${head}<meta http-equiv="Content-Security-Policy" content="${csp}">${title}<style>${css}</style></head><body>${body}<script>${pwaJs}</script></body></html>`;
const frag = `${title}<style>${css}</style>${body}<script>${await js(false)}</script>`;
await writeFile(new URL('index.html', out), pwa);
await writeFile(new URL('app.html', out), frag);

// Language packs: one minified JSON file per language.
await mkdir(new URL('lang/', out), { recursive: true });
const packs = (await readdir(new URL('lang/', src))).filter((f) => f.endsWith('.json')).sort();
const packText = await Promise.all(packs.map(async (f) => JSON.stringify(JSON.parse(await rd('lang/' + f)))));
await Promise.all(packs.map((f, i) => writeFile(new URL('lang/' + f, out), packText[i])));

// Service worker: the cache name tracks the app and every language pack, so each build replaces the old cache.
// It stores every language at install, so any language works offline from the first visit.
const hash = createHash('sha1').update(pwa + packText.join('')).digest('hex').slice(0, 8);
if (existsSync(new URL('sw.js', src))) {
  const sw = (await transform((await rd('sw.js')).replace("'sr-__HASH__'", `'sr-${hash}'`).replace("'__PACKS__'", packs.map((f) => `'lang/${f}'`).join(',')), { minify: true, target: 'safari16' })).code;
  await writeFile(new URL('sw.js', out), sw);
}
for (const f of await readdir(src)) if (/\.png$/.test(f)) await copyFile(new URL(f, src), new URL(f, out));
// The support page, the privacy policy and where the settings come from are published beside the app (site/).
for (const f of ['support.html', 'privacy.html', 'sources.html']) await copyFile(new URL('site/' + f, root), new URL(f, out));
// The install description is the page's own, so the two never drift apart.
const manifest = JSON.parse(await readFile(new URL('manifest.webmanifest', src), 'utf8'));
await writeFile(new URL('manifest.webmanifest', out), JSON.stringify({ ...manifest, description: desc }));

// The App Store app (ios/) carries the same files in its bundle; they are committed so Xcode needs no Node.
const ios = new URL('ios/Destello/Web/', root);
await rm(ios, { recursive: true, force: true });
await mkdir(new URL('lang/', ios), { recursive: true });
await writeFile(new URL('index.html', ios), pwa);
await Promise.all(packs.map((f, i) => writeFile(new URL('lang/' + f, ios), packText[i])));
for (const f of ['manifest.webmanifest', 'icon-180.png']) await copyFile(new URL(f, out), new URL(f, ios));

// Size report. Size is no longer a design constraint (FRAMEWORK.md §7): the whole app may use up to 100 MB.
const LIMIT = 100e6;
const rows = [];
for (const f of (await readdir(out)).sort()) {
  if (f === 'lang') continue;
  const b = await readFile(new URL(f, out));
  rows.push([f, b.length, gzipSync(b, { level: 9 }).length]);
}
const kb = (n) => (n / 1024).toFixed(1).padStart(6) + ' KB';
console.log(`build ${hash}\n${'file'.padEnd(22)}${'raw'.padStart(9)}${'gzip'.padStart(10)}`);
for (const [f, r, g] of rows) console.log(f.padEnd(22) + kb(r) + ' ' + kb(g));
const langRaw = packText.reduce((n, t) => n + Buffer.byteLength(t), 0), langGz = packText.reduce((n, t) => n + gzipSync(t, { level: 9 }).length, 0);
console.log(`lang/ (${packs.length} packs)`.padEnd(22) + kb(langRaw) + ' ' + kb(langGz));
const total = rows.reduce((n, [f, r]) => n + (f === 'app.html' ? 0 : r), 0) + langRaw;
console.log(`total ${(total / 1e6).toFixed(2)} MB of ${LIMIT / 1e6} MB`);
const over = total > LIMIT ? [`total ${total} > ${LIMIT}`] : [];
await writeFile(new URL('size.json', root), JSON.stringify({ hash, files: Object.fromEntries(rows.map(([f, r, g]) => [f, { raw: r, gzip: g }])) }, null, 1));
if (over.length) process.exitCode = 1;
