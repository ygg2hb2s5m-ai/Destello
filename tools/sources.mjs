// Writes docs/SOURCES.md and site/sources.html from tools/sources.json: a source for every capability flag of every
// iPhone profile in src/data.js, and for every notable feature a model lacks (Apple's pages first, a named review where
// Apple is silent). The HTML page goes with the support site, so anyone can read where the settings come from.
//   node tools/sources.mjs          writes both files
//   node tools/sources.mjs --check  exits 1 if either is out of date
// tools/test.mjs checks that every profile field and every absent key feature has an entry, and that the file is current.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { DEVICES } from '../src/data.js';

export const SOURCES = JSON.parse(readFileSync(new URL('./sources.json', import.meta.url), 'utf8'));
// The features whose absence is recorded too (the app hides recipes by them).
export const KEY_ABSENT = ['raw', 'macro', 'macro48', 'cine', 'act', 'cs', 'dual', 'v120', 'slo4k', 'np', 'tex', 'ap', 'man'];
const WORDS = {
  zoom: 'Lens buttons', lab: 'Lens labels (1.1x, 1.4x)', main: '1x focal length', x35: 'No 28/35 mm options', '28/35 mm': '28/35 mm options',
  oldStyles: 'Earlier Photographic Styles', cine: 'Cinematic mode', act: 'Action mode', mp12: 'Lens buttons that save 12 MP', nomix: 'No Audio Mix',
  mcam: 'Settings say Main Camera', raw: 'ProRAW', macro: 'Ultra Wide macro', macro48: '48 MP macro', np: 'Night mode in Portrait mode',
  ppl: 'Portrait mode with people only', v120: '4K 120 fps video', slo4k: '4K Slo-mo', dual: 'Dual Capture', cs: 'Center Stage front camera',
  ap: 'Aperture stops', man: 'Pro controls (shutter, white balance)', tex: 'Texture', fold: 'Foldable',
};
const word = (f) => (f.startsWith('no ') ? 'No ' + (WORDS[f.slice(3)] || f.slice(3)).replace(/^No /, '').replace(/^Lens buttons that save 12 MP$/, 'lens button saving 12 MP (besides 2x and 8x)') : WORDS[f] || f);
const cell = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();
const val = (d, f) => (f.startsWith('no ') ? 'absent' : f === '28/35 mm' ? '1.2x and 1.5x in zoom' : JSON.stringify(d[f]));

export function render() {
  const out = [`# Where the settings come from`, '',
    `Every capability flag of the ${DEVICES.length} iPhone profiles in \`src/data.js\` (the features a model has, and the notable ones it lacks) has a source here: Apple's own pages first, a named review where Apple's page is silent. "Inferred" marks a fact Apple states only indirectly, with the reasoning. Last gathered and re-checked: ${SOURCES.updated}. \`node tools/sources.mjs\` writes this file from \`tools/sources.json\`, and the test suite keeps it complete and current.`, ''];
  let n = 0, inferred = 0;
  for (const d of DEVICES) {
    const rows = SOURCES.models[d.id] || [];
    out.push(`## ${d.name}`, '', '| Setting | In the app | Source | What it says |', '| --- | --- | --- | --- |');
    for (const r of rows) {
      n++; if (r.verdict === 'inferred') inferred++;
      const note = r.note ? ` ${cell(r.note)}` : '';
      out.push(`| ${word(r.field)} | ${cell(val(d, r.field))} | [${cell(r.title)}](${r.url})${r.verdict === 'inferred' ? ' (inferred)' : ''} | ${cell(r.quote)}${note} |`);
    }
    out.push('');
  }
  out.push(`${n} entries, ${n - inferred} with a source that states the fact and ${inferred} inferred.`, '');
  return out.join('\n');
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function renderHtml() {
  const rows = (d) => (SOURCES.models[d.id] || []).map((r) => `<tr><td>${esc(word(r.field))}</td><td>${esc(val(d, r.field))}</td><td><a href="${esc(r.url)}" rel="noopener">${esc(r.title)}</a>${r.verdict === 'inferred' ? ' (inferred)' : ''}</td><td>${esc(r.quote)}${r.note ? ' ' + esc(r.note) : ''}</td></tr>`).join('\n');
  const n = Object.values(SOURCES.models).reduce((a, r) => a + r.length, 0), inferred = Object.values(SOURCES.models).flat().filter((r) => r.verdict === 'inferred').length;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Destello – Where the settings come from</title>
<style>
  body { font: 17px/1.5 -apple-system, system-ui, sans-serif; max-width: 60rem; margin: 2rem auto; padding: 0 1rem; color: #15181c; background: #fff; }
  h1 { font-size: 1.6rem; } h2 { font-size: 1.15rem; margin-top: 1.6rem; }
  table { border-collapse: collapse; width: 100%; font-size: 15px; } th, td { text-align: left; vertical-align: top; padding: 6px 8px; border-top: 1px solid #d5d9df; } th { border-top: 0; }
  @media (prefers-color-scheme: dark) { body { color: #eceef1; background: #0b0c0f; } a { color: #9db2ff; } th, td { border-color: #2a2f36; } }
</style>
</head>
<body>
<h1>Destello – Where the settings come from</h1>
<p>Every capability flag of the ${DEVICES.length} iPhone profiles in Destello (the features a model has, and the notable ones it lacks) has a source: Apple's own pages first, a named review where Apple's page is silent. "Inferred" marks a fact Apple states only indirectly, with the reasoning. Last gathered and re-checked: ${esc(SOURCES.updated)}.</p>
${DEVICES.map((d) => `<h2>${esc(d.name)}</h2>
<table>
<thead><tr><th scope="col">Setting</th><th scope="col">In the app</th><th scope="col">Source</th><th scope="col">What it says</th></tr></thead>
<tbody>
${rows(d)}
</tbody>
</table>`).join('\n')}
<p>${n} entries, ${n - inferred} with a source that states the fact and ${inferred} inferred.</p>
<p><a href="support.html">Support</a> · <a href="privacy.html">Privacy Policy</a></p>
</body>
</html>
`;
}

export function gaps() {
  const bad = [];
  for (const d of DEVICES) {
    const rows = SOURCES.models[d.id];
    if (!rows) { bad.push(`${d.id}: no sources`); continue; }
    const have = new Set(rows.map((r) => r.field));
    for (const k of Object.keys(d)) if (!['id', 'name'].includes(k) && !have.has(k)) bad.push(`${d.id}: ${k} has no source`);
    for (const k of KEY_ABSENT) if (!(k in d) && !have.has('no ' + k)) bad.push(`${d.id}: no ${k} has no source`);
    for (const r of rows) {
      if (!['confirmed', 'inferred'].includes(r.verdict)) bad.push(`${d.id}: ${r.field} is ${r.verdict}`);
      if (!/^https:\/\//.test(r.url || '') || !(r.quote || '').trim() || !(r.title || '').trim()) bad.push(`${d.id}: ${r.field} lacks a url, title or quote`);
      if (!r.field.startsWith('no ') && r.field !== '28/35 mm' && !(r.field in d)) bad.push(`${d.id}: ${r.field} is not in the profile`);
      if (r.field.startsWith('no ') && r.field.slice(3) in d) bad.push(`${d.id}: ${r.field}, but the profile has it`);
    }
  }
  return bad;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = new URL('../docs/SOURCES.md', import.meta.url), page = new URL('../site/sources.html', import.meta.url), md = render(), html = renderHtml(), g = gaps();
  if (g.length) { console.log(g.join('\n')); process.exitCode = 1; }
  if (process.argv.includes('--check')) { const same = readFileSync(file, 'utf8') === md && readFileSync(page, 'utf8') === html; console.log(same ? 'docs/SOURCES.md and site/sources.html are current' : 'out of date: run node tools/sources.mjs'); process.exitCode = same && !g.length ? 0 : 1; }
  else { writeFileSync(file, md); writeFileSync(page, html); console.log(`wrote docs/SOURCES.md (${md.split('\n').length} lines) and site/sources.html`); }
}
