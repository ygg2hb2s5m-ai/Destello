// Checks a language pack against the English source: every key and recipe, placeholders, plural forms
// (per Intl.PluralRules), and length limits for the short labels that sit in chips, cells and the bar.
// Used by tools/test.mjs for every pack in src/lang, and from the command line:
//   node tools/i18n-check.mjs src/lang/fr.json fr
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { RECIPES } from '../src/data.js';
import { EN } from '../src/i18n.js';

// English keys changed or added since the packs were last translated: a pack may lack them or still hold the old text
// (the app shows English or the old wording until then). tools/i18n-pending.json lists them; translating empties it.
export const PENDING = new Set(JSON.parse(readFileSync(new URL('./i18n-pending.json', import.meta.url), 'utf8')));

const en = { ui: EN, recipes: Object.fromEntries(RECIPES.map((r) => [r.id, [r.name, r.note, r.tips]])) };

export function checkPack(p, code, skip = PENDING) {
  const errs = [];
  // Display width: CJK, kana and Hangul count 2, combining marks 0, everything else 1.
  const width = (s) => [...s].reduce((n, c) => n + (/\p{M}/u.test(c) ? 0 : /[ᄀ-ᅟ⺀-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦]/.test(c) ? 2 : 1), 0);
  const LIMITS = [[/^tab\./, 14], [/^c\./, 22], [/^m\./, 14], [/^s\./, 22], [/^(now|clear)$/, 18], [/^look\./, 10], [/^o\.s$/, 6]];
  const ph = (s) => [...new Set([...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(",");
  for (const k of ['name', 'plural', 'ui', 'recipes']) if (!(k in p)) errs.push(`missing top-level "${k}"`);
  if (p.ui) {
    for (const k of Object.keys(en.ui)) {
      if (skip.has(k)) continue;
      const v = p.ui[k];
      if (typeof v !== 'string' || !v.trim()) { errs.push(`ui "${k}": missing or empty`); continue; }
      if (ph(v) !== ph(en.ui[k])) errs.push(`ui "${k}": placeholders {${ph(v)}} must be {${ph(en.ui[k])}}`);
      const lim = LIMITS.find(([re]) => re.test(k));
      const text = v.replace(/\{\w+\}/g, '');
      if (lim && width(text) > lim[1]) errs.push(`ui "${k}": "${v}" is too long (${width(text)} > ${lim[1]} display units; abbreviate)`);
      if (v.includes('|') && !en.ui[k].includes('|')) errs.push(`ui "${k}": "|" is only allowed in plural strings`);
    }
    for (const k of Object.keys(p.ui)) if (!(k in en.ui)) errs.push(`ui "${k}": not an English key, remove it`);
    // Plural strings: one part per declared category, in the declared order.
    const cats = String(p.plural || '').split(' ').filter(Boolean);
    const pr = new Intl.PluralRules(code);
    const needed = new Set(Array.from({ length: 301 }, (_, n) => pr.select(n)));
    for (const c of needed) if (!cats.includes(c)) errs.push(`plural "${p.plural}" must include "${c}" (Intl.PluralRules("${code}") uses it for whole numbers)`);
    for (const k of Object.keys(en.ui).filter((k) => en.ui[k].includes('|') && !skip.has(k))) {
      const v = p.ui[k]; if (typeof v !== 'string') continue;
      const parts = v.split('|');
      if (parts.length !== cats.length) errs.push(`ui "${k}": needs ${cats.length} part(s) separated by "|" (${cats.join(', ')}), has ${parts.length}`);
      if (parts.some((x) => !x.includes('{n}'))) errs.push(`ui "${k}": every plural part must contain {n}`);
    }
  }
  if (p.recipes) {
    for (const [id, [, , tips]] of Object.entries(en.recipes)) {
      if (skip.has('recipe:' + id)) continue;
      const r = p.recipes[id];
      if (!Array.isArray(r) || r.length < 3 || r.length > 4) { errs.push(`recipe "${id}": must be [name, note, [tips]] or [name, note, [tips], 'search words']`); continue; }
      if (r.length === 4 && (typeof r[3] !== 'string' || !r[3].trim())) errs.push(`recipe "${id}": its search words must be a non-empty string`);
      if (typeof r[0] !== 'string' || !r[0].trim() || typeof r[1] !== 'string' || !r[1].trim()) errs.push(`recipe "${id}": empty name or note`);
      if (!Array.isArray(r[2]) || r[2].length !== tips.length || r[2].some((x) => typeof x !== 'string' || !x.trim())) errs.push(`recipe "${id}": needs exactly ${tips.length} non-empty tips, in the English order`);
      if (typeof r[0] === 'string' && width(r[0]) > 40) errs.push(`recipe "${id}": name too long (${width(r[0])} > 40)`);
    }
    for (const id of Object.keys(p.recipes)) if (!(id in en.recipes)) errs.push(`recipe "${id}": not an English recipe id, remove it`);
  }
  // Untranslated leftovers: long English strings copied verbatim.
  if (p.ui && code !== 'en') {
    const same = Object.keys(en.ui).filter((k) => p.ui[k] === en.ui[k] && en.ui[k].length > 24);
    if (same.length > 3) errs.push(`${same.length} long strings are identical to English (untranslated?): ${same.slice(0, 6).join(', ')}`);
  }
  return errs;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [file, code] = process.argv.slice(2);
  const errs = checkPack(JSON.parse(readFileSync(file, 'utf8')), code);
  console.log(errs.length ? errs.length + ' problem(s):\n- ' + errs.join('\n- ') : `OK ${code}`);
  process.exitCode = errs.length ? 1 : 0;
}
