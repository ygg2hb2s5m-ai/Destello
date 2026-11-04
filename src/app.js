import { GROUPS, VIDEO_MODES, DEVICES, MODELS, SCREENS, OLDER, EVERYDAY, RECIPES, STYLES, OLD_STYLES, DEF, FOR, NEED, WORDS, norm } from './data.js';
import { t, tr, setLang, detectLang, loadLang, lang, LANGS, EN } from './i18n.js';
import { TZ } from './tz.js';
import { CUR_FOR, CURRENCIES, BREAKS, PERS, safeWork, status, milestone, sameDay } from './pay.js';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// What storage refuses (blocked, as with Block All Cookies, or full) is kept in memory for the visit, so Text Size, Bold
// Text and Language still take effect: the app works fully, it only forgets on the next visit.
const mem = new Map();
const store = {
  get(k, d) { if (mem.has(k)) return mem.get(k); try { const v = localStorage.getItem('sr.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('sr.' + k, JSON.stringify(v)); mem.delete(k); } catch { mem.set(k, v); } },
  del(k) { mem.delete(k); try { localStorage.removeItem('sr.' + k); } catch { /* storage blocked */ } },
};
// For this visit only (Safari reloads a tab after a trip to the Camera app): the choices. Ticked steps are kept for
// three hours in localStorage instead (TICKS), so they also outlast iOS closing the app.
const session = {
  get(k, d) { try { const v = sessionStorage.getItem('sr.' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { if (v == null) sessionStorage.removeItem('sr.' + k); else sessionStorage.setItem('sr.' + k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};

// Short status message at the bottom; an optional action button (e.g. Undo).
let toastTimer, toastOff;
// A message at the bottom of the screen: one status line that stays in the page, empty when there is nothing to say
// (not hidden), so VoiceOver hears each new message. Moved into an open sheet, it is written a moment later, once
// VoiceOver knows it there. A message with a button (Undo) can take the focus.
let toastWaits = false;
function toast(msg, action, fn, focus, quiet) {
  const el = $('#toast'), dock = el.parentNode, host = document.querySelector('dialog[open]') || document.body, moved = dock.parentNode !== host;
  if (moved) host.append(dock); // in the open sheet, if any: the page behind it is covered and takes no taps
  const hide = () => el.replaceChildren();
  clearTimeout(toastTimer);
  if (toastOff) { document.removeEventListener('click', toastOff, true); toastOff = null; }
  hide();
  const show = () => {
    toastWaits = false;
    el.innerHTML = `<span${quiet ? ' aria-hidden="true"' : ''}>${esc(msg)}</span>${action ? `<button type="button" class="link">${esc(action)}</button>` : ''}`; // quiet: for sight, already said
    if (fn) el.querySelector('button').onclick = () => { hide(); fn(); };
    if (action) { // a message with Undo waits for the person: it goes on the next tap elsewhere, not on a timer, or
      // when the focus moves on from its button to something else (the keyboard, VoiceOver)
      const b = el.querySelector('button'), off = () => { hide(); document.removeEventListener('click', toastOff, true); toastOff = null; };
      toastOff = (e) => { if (!el.contains(e.target)) off(); };
      b.addEventListener('focusout', (e) => { if (e.relatedTarget && !el.contains(e.relatedTarget)) off(); });
      if (host === document.body) b.addEventListener('keydown', (e) => { // Tab from the page's last control: on to the list, not off the page
        if (e.key !== 'Tab' || e.shiftKey) return;
        e.preventDefault(); off();
        (document.querySelector('#list .card .open') || document.querySelector('[data-new]') || $('#q'))?.focus({ preventScroll: true });
      });
      setTimeout(() => toastOff && document.addEventListener('click', toastOff, true));
      if (focus) b.focus({ preventScroll: true });
    } else toastTimer = setTimeout(hide, Math.min(7000, Math.max(4000, 55 * msg.length))); // time to read it: longer for a longer message
  };
  if (moved) { toastWaits = true; toastTimer = setTimeout(show, 100); } else show();
}
const chipLabel = (k) => t('c.' + k);
const icon = (n) => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;

// Home asks two questions. What: everyday subjects, the most common first. When: Now, then the light of the day.
// The other tags (place, light, weather, type, look) still count in search.
const WHAT = ['people', 'kids', 'pets', 'food', 'landscape', 'sky', 'events', 'action', 'detail', 'street', 'architecture'];
const WHEN = ['day', 'golden', 'blue', 'night'];

// ---- formatting --------------------------------------------------------
const ev = (v = 0) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toFixed(1);
const sign = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v);
const fstop = (v) => 'f/' + v;
const styleName = (n) => t('s.' + n);
const modeName = (m) => t('m.' + m);

// Editor fields: [key, options | ['range', min, max, step] | 'check', modes]; labels come from t().
const ALL_MODES = 'Photo Portrait Video Cinematic Slo-mo Time-lapse Pano Selfie';
const isVideo = (m) => VIDEO_MODES.includes(m);
const FIELDS = [
  ['mode', ALL_MODES.split(' ')],
  ['zoom', [0.5, 1, 1.2, 1.5, 2, 3, 4, 5, 8]], // every lens any phone here has
  ['st', STYLES],
  ['tone', ['range', -100, 100, 5]], ['color', ['range', -100, 100, 5]], ['palette', ['range', 0, 100, 5]],
  ['ev', ['range', -2, 2, 0.1]],
  ['timer', [0, 3, 5, 10]],
  ['flash', ['off', 'on', 'auto']],
  ['night', ['auto', 'max', 'off']],
  ['fmt', ['heif24', 'heif48', 'raw12', 'raw48']],
  ['ratio', ['4:3', '16:9', '1:1']],
  ['depth', [1.4, 2, 2.8, 4, 5.6, 8, 16]],
  ['light', ['Natural', 'Studio', 'Contour', 'Stage', 'Stage Mono', 'High-Key Mono']],
  ['video', ['4K24', '4K30', '4K60', '4K120']],
  ['cine', ['1080p30', '4K24', '4K30', '4K60']],
  ['slo', ['1080p120', '1080p240', '4K120']],
  ['mix', ['standard', 'inframe', 'studio', 'cinematic']],
  ['ap', ['', 1.48, 1.8, 2.8, 4]],
  ['sh', ['', '1/1000', '1/500', '1/250', '1/125', '1/60', '1/30', '1/15', '1/8', '1/4', '1/2', '1']],
  ['wb', ['auto', 'tungsten', 'fluorescent', 'daylight', 'cloudy', 'shade']],
  ['tex', ['none', 'soft', 'glow', 'film']],
  ['live', 'check'], ['grid', 'check'], ['macro', 'check'], ['act', 'check'], ['stab', 'check'], ['dual', 'check'],
  ['lock', 'check'], ['burst', 'check'],
].map(([k, o]) => [k, o, FOR[k] || ALL_MODES]);
// The editor shows these first; everything else waits under "More settings".
const MAIN = new Set(['mode', 'zoom', 'st', 'ev', 'timer', 'flash', 'night', 'depth', 'light', 'video', 'cine', 'slo']);
const isRange = (o) => Array.isArray(o) && o[0] === 'range';
const optLabel = (k, v) => k === 'mode' ? modeName(v) : k === 'st' ? styleName(device().oldStyles ? OLD_STYLES[v] || v : v) : k === 'light' ? t('pl.' + v)
  : k === 'timer' ? (v ? t('o.s', { n: v }) : t('v.off')) : k === 'flash' || k === 'night' ? t('v.' + v) : k === 'fmt' ? t('o.' + v)
  : k === 'ap' ? (v === '' ? t('v.auto') : fstop(v)) : k === 'sh' ? (v === '' ? t('v.auto') : v + ' s') : k === 'depth' ? fstop(v) : k === 'zoom' ? zl(v, device())
  : k === 'mix' || k === 'wb' || k === 'tex' ? t(k + '.' + v) : String(v);
const NUM = new Set(['zoom', 'tone', 'color', 'palette', 'ev', 'timer', 'depth', 'ap']);
const fmtOut = (k, v) => (k === 'ev' ? ev(+v) : k === 'palette' ? v : sign(+v));
// Bring stored or shared settings back to known values: every option must be one the
// editor offers, numbers are clamped, and anything else falls back to the default.
const num = (x, lo, hi, d) => (x !== '' && x != null && Number.isFinite(+x) ? Math.min(hi, Math.max(lo, +x)) : d);
function safeSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, v = {};
  for (const [k, o] of FIELDS) {
    if (r[k] == null || ['st', 'tone', 'color', 'palette'].includes(k)) continue;
    if (o === 'check') v[k] = r[k] ? 1 : 0;
    else if (isRange(o)) v[k] = num(r[k], o[1], o[2], 0);
    else { const hit = o.find((e) => String(e) === String(r[k])); if (hit !== undefined) v[k] = hit; }
  }
  if (r.video === '2.8K60') v.video = '2.8K60';
  const [n, tn, c, p] = [].concat(r.style ?? 'Standard');
  v.style = STYLES.includes(n) ? [n, num(tn, -100, 100, 0), num(c, -100, 100, 0), num(p, 0, 100, 100)] : 'Standard';
  return norm(v);
}
// Keep only usable user recipes: known tags, safe settings, bounded text, an id of its own that cannot collide with a
// built-in recipe or another of yours. A recipe received by link carries no id and gets one here.
const str = (x, n) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').slice(0, n);
const TIPS = 20; // tips kept per recipe, 300 characters each
const clean = (list) => {
  const taken = new Set(), fresh = () => 'u' + Math.random().toString(36).slice(2, 10);
  const idOf = (x) => { let id = typeof x === 'string' && /^[\w-]{1,64}$/.test(x) && !RECIPES.some((b) => b.id === x) ? x : fresh(); while (taken.has(id)) id = fresh(); taken.add(id); return id; };
  return (Array.isArray(list) ? list : []).filter((r) => r && typeof r === 'object' && str(r.name, 60).trim()).map((r) => ({
    id: idOf(r.id), mine: 1, name: str(r.name, 60).trim(), note: str(r.note, 140),
    ...Object.fromEntries(GROUPS.map(([g, c]) => [g, [].concat(r[g] || []).filter((k) => c.includes(k))])),
    s: safeSettings(r.s), tips: [].concat(r.tips || []).map((x) => str(x, 300)).filter(Boolean).slice(0, TIPS),
  })).map((r) => ({ ...r, type: [isVideo(r.s.mode) ? 'video' : 'photo'] }));
};
// An id given just now (a recipe stored without one, received by link before this was fixed) is kept from now on.
const sameIds = (raw, list) => JSON.stringify([].concat(raw || []).map((r) => r?.id)) === JSON.stringify(list.map((r) => r.id));

// Inside the App Store app a native shell runs this page. Before any script runs it sets
// window.destello = { native: true, model: 'iPhone18,1' }; messages to it go through window.webkit.
const NATIVE = window.destello?.native ? window.destello : null;
const shell = (name, body) => { try { window.webkit.messageHandlers[name].postMessage(body ?? ''); } catch { /* no shell listening */ } };
const SEEN = seen(); // the iPhone this is, as far as the page can tell (which iPhone, below)
// sr.dev stays the model the steps are for; sr.auto is what it was recognised from while it follows the iPhone
// (Automatic), false once a model is chosen by hand. A model chosen by hand is never changed, and nothing changes while
// the phone is not recognised (Display Zoom, Private Browsing). An Automatic model carried to an iPhone that rules it
// out (a backup restored: the App Store app does not list it, or on the web the screen is one that model cannot have,
// an Air's choice on a 402 × 874 screen) is forgotten, so the question asks again, as on a first visit there.
{
  const d = store.get('dev'), a = store.get('auto');
  if (SEEN.id && (d == null || d === SEEN.id || a)) { store.set('dev', SEEN.id); store.set('auto', SEEN.key); }
  else if (!SEEN.id && a && (NATIVE ? a !== NATIVE.model : SEEN.ids.length > 0 && !SEEN.ids.includes(d))) { store.del('dev'); store.del('auto'); }
}
// Until the question is answered: iPhone 17 Pro (or 17 Pro Max) when this screen could be one, else the first model it
// could be.
const standIn = () => ['17p', '17pm', ...SEEN.ids].find((id) => SEEN.ids.includes(id)) || '17p';
// Recipe ids renamed since an earlier version: saved ids and old links move to the new id.
const RENAMED = { 'jewellery-macro': 'jewelry-macro', 'tele-layers': 'faraway-hills', 'neon-close': 'neon-signs', 'overcast-soft': 'cloudy-day', 'daylight-clean': 'plain-daylight', 'fog-minimal': 'in-the-fog', 'sodium-night': 'streetlight-glow', 'alpenglow': 'pink-peaks-at-sunset', 'hard-sun-street': 'midday-shadows', 'flat-lay': 'things-on-a-table' };
const ids = (l) => new Set([].concat(l || []).filter((x) => typeof x === 'string').map((x) => RENAMED[x] || x));
const noFilter = () => Object.fromEntries(GROUPS.map(([g]) => [g, []]));
// Every visit starts fresh on Recipes with nothing chosen; the phone, Saved and your own recipes are remembered.
const S = {
  dev: store.get('dev', standIn()),
  tab: 'recipes',
  f: noFilter(),
  saved: ids(store.get('saved', [])),
  mine: clean(store.get('mine', [])),
  now: 0,
  special: 0, // "Made for my iPhone"
  open: '',
  q: '',
};
// After a reload, the same choices; Now stays Now and reads the light again (start, below).
{ const c = session.get('choice'); if (c) { S.f = { ...noFilter(), ...c.f }; S.special = c.special ? 1 : 0; if (c.now) { S.now = 1; S.f.time = []; } } }
if (!sameIds(store.get('mine', []), S.mine)) store.set('mine', S.mine);
// Saved + your own recipes: localStorage for instant use, plus a private copy in the viewer's
// claude.ai storage when the page runs there, so Safari clearing site data loses nothing.
let cloud = null, writing = Promise.resolve();
function persist() {
  store.set('saved', [...S.saved]);
  store.set('mine', S.mine);
  const ref = cloud;
  if (ref) writing = writing.then(() => ref.set({ saved: [...S.saved], mine: S.mine })).catch(() => {});
}
// Another tab of the app (a friend's link opened beside it) saves and edits too, and may choose the phone: this one
// takes its Saved and own recipes as they change, so it never writes an older list over them, and follows its phone.
addEventListener('storage', (e) => {
  if (e.key === 'sr.dev' || e.key === 'sr.auto') {
    S.dev = store.get('dev', standIn());
    if (phones.open) listPhones(); // the question or Settings' list, open here: the other tab's choice pressed
    if (sheet.open && S.open) open(S.open); // the recipe on screen, for that phone
    render(); return;
  }
  if (e.key !== 'sr.saved' && e.key !== 'sr.mine') return;
  S.saved = ids(store.get('saved', []));
  S.mine = clean(store.get('mine', []));
  if (S.open && !find(S.open)) { // the recipe on screen was deleted there: nothing left to show, edit or delete
    if (editDlg.open) { dirty = false; editBack = null; editDlg.close(); }
    if (sheet.open) sheet.close();
  }
  render();
});
async function connect() {
  const c = window.claude;
  if (!c?.use) return;
  const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
  const id = user && (await user.id());
  if (!db || !id) return;
  const ref = db.doc(`data/users/${id}/state`), snap = await ref.get().catch(() => null);
  if (!snap) return;
  cloud = ref;
  if (!snap.exists) return persist(); // first use: upload what this device has
  // The claude.ai copy is the record and this device only caches it, so a recipe
  // deleted on another device stays deleted here.
  const d = snap.data();
  S.saved = ids(d.saved);
  S.mine = clean(d.mine);
  store.set('saved', [...S.saved]);
  store.set('mine', S.mine);
  if (!sameIds(d.mine, S.mine)) persist(); // the record keeps the ids given now
  render();
}
const device = () => DEVICES.find((d) => d.id === S.dev) || DEVICES.find((d) => d.id === '17p');
const all = () => [...S.mine, ...RECIPES];
const find = (id) => all().find((r) => r.id === id);

// ---- lenses + device adaptation -----------------------------------------
const MM = { 0.5: 13, 1.2: 28, 1.5: 35, 3: 77, 4: 100, 8: 200 }; // 3x: the iPhone 15 Pro
const mm = (z, d) => MM[z] || d.main * z;
const zl = (z, d) => d?.lab?.[z] || z + 'x';
const crop = (z) => z === 1.2 || z === 1.5;
const nearest = (z, d) => d.zoom.reduce((a, b) => (Math.abs(Math.log(b / z)) < Math.abs(Math.log(a / z)) ? b : a));
// Portrait has no 0.5x, and the 28 and 35 mm crops (1.2x, 1.5x) are in Photo only (Apple; PetaPixel, September 2023).
const lensFor = (z, mode) => !(mode === 'Portrait' && z === 0.5) && !(crop(z) && mode !== 'Photo');

function adapt(r, d) {
  const s = { ...r.s }, notes = [], dev = d.name;
  // No macro: move to 2x where it exists, before the lens check, so one note explains it.
  if (s.macro && !d.macro) { s.macro = 0; if (d.zoom.includes(2)) s.zoom = 2; notes.push(t(d.zoom.includes(0.5) ? 'n.noMacroAF' : 'n.noMacro', { dev })); } // an Ultra Wide that cannot focus close (iPhone 15)
  // Portrait mode that works with people only (iPhone 16e): a pet, opened from Saved or a link, is a photo at 2x.
  // Your own recipes made from scratch have no subject, so they keep Portrait.
  if (d.ppl && s.mode === 'Portrait' && r.subject.length && !r.subject.some((k) => k === 'people' || k === 'kids')) {
    s.mode = 'Photo'; s.zoom = d.zoom.includes(2) ? 2 : 1; s.night = 'auto'; notes.push(t('n.ppl', { dev }));
  }
  if (s.zoom && !lensFor(s.zoom, s.mode)) s.zoom = 1; // your own recipe from an earlier version: a lens this mode has
  if (r.need?.includes('fold') && !d.fold) notes.push(t('n.noFold', { dev })); // Back Camera Selfie, opened from a link or Saved
  if (s.mode === 'Selfie') {
    if (!d.cs) notes.push(t('n.noCenterStage', { dev }));
  } else if (s.zoom) {
    const want = s.zoom;
    if (!d.zoom.includes(want)) {
      s.zoom = crop(want) ? 1 : nearest(want, d);
      notes.push(crop(want) && d.x35
        ? t('n.crop35', { mm: mm(want, d) })
        : t('n.noLens', { dev, want: zl(want), lens: zl(s.zoom, d), how: t(s.zoom < want ? 'n.closer' : 'n.back') }));
    }
    s.lens = zl(s.zoom, d);
  }
  // Without ProRAW: HEIF Max, except on the 2x and 8x crops, which save 12 MP anyway.
  const at12 = s.zoom === 2 || s.zoom === 8 || !!d.mp12?.includes(s.zoom); // a crop or a lens that saves 12 MP
  if (s.fmt === 'raw48' && !d.raw) { s.fmt = at12 ? 'heif24' : 'heif48'; notes.push(t(at12 ? 'n.noRawAt12' : 'n.noRaw')); }
  if (s.fmt === 'raw12' && !d.raw) { s.fmt = 'heif24'; notes.push(t(at12 ? 'n.noRawAt12' : 'n.noRaw12')); }
  if (s.act && !d.act) { s.act = 0; s.video = '4K60'; notes.push(t('n.noAction', { dev })); }
  if (s.video === '4K120' && !d.v120) { s.video = '4K60'; notes.push(t('n.no120', { dev })); }
  if (s.mode === 'Cinematic') {
    if (!d.cine) { s.mode = 'Video'; s.video = s.cine === '1080p30' ? '4K30' : s.cine; notes.push(t('n.noCine', { dev, v: s.video.replace(/(K)(\d+)/, '$1 · $2 fps') })); }
    else if (s.cine === '4K60' && d.cine !== '4K60') { s.cine = '4K30'; notes.push(t('n.cineMax', { dev, v: '4K · 30 fps' })); }
    if (d.cineUnsure) notes.push(t('n.cineIf'));
  }
  if (s.mode === 'Slo-mo' && s.slo === '4K120' && !d.slo4k) { s.slo = '1080p240'; notes.push(t('n.noSlo4k', { dev })); }
  if (s.mode === 'Slo-mo' && s.slo === '1080p240' && d.slo240Unsure) notes.push(t('n.slo120', { dev }));
  if (s.dual && s.video) s.video = s.video.replace(/(60|120)$/, '30'); // Dual Capture records 24 or 30 fps only
  if (s.dual && !d.dual) { s.dual = 0; notes.push(t('n.noDual', { dev })); }
  // The iPhone 18 Pro's own controls: other phones set the shutter speed and white balance by themselves and have no
  // Texture; the notes name only those the recipe uses.
  const pro = [s.sh && t('f.sh'), s.wb && s.wb !== 'auto' && t('f.wb')].filter(Boolean);
  if (pro.length && !d.man) { s.sh = ''; s.wb = 'auto'; notes.push(t('n.noPro1', { what: pro.join(t('n.and')), dev })); }
  if (s.tex && s.tex !== 'none' && !d.tex) { s.tex = 'none'; notes.push(t('n.noTex', { dev })); }
  if (d.oldStyles && s.style[0] !== 'Standard') {
    // The earlier styles have no Tone, Color and Palette: use the closest one.
    const [want] = s.style, near = OLD_STYLES[want] || 'Standard';
    s.style = [near];
    if (/B&W/.test(want)) notes.push(t('n.bw'));
    else if (near === 'Standard') notes.push(t('n.oldStyle', { dev }));
  }
  if (s.ap && !d.ap) delete s.ap;
  // A lens that saves 12 MP on this phone (the Ultra Wide of the iPhone 15 and 16, the 15 Pro's telephoto) has no 48 MP.
  if (/48/.test(s.fmt) && d.mp12?.includes(s.zoom)) { s.fmt = s.fmt === 'raw48' ? 'raw12' : 'heif24'; notes.push(t('n.lens12', { dev, lens: zl(s.zoom, d) })); }
  if (/48/.test(s.fmt)) {
    const why = [s.night === 'max' && t('n.nightMode'), s.flash === 'on' && t('n.flash'), s.macro && !d.macro48 && t('n.macro')].filter(Boolean).join(t('n.and'));
    if (why) notes.push(t('n.12mp', { why }));
    else if (s.zoom === 2 || s.zoom === 8) notes.push(t('n.crop12'));
    else if (s.live) notes.push(t('n.live24'));
  }
  if (s.mode === 'Portrait' && r.time.includes('night') && !d.np) notes.push(t('n.nightPortrait', { dev }));
  return { s, notes };
}

// ---- how-to steps -------------------------------------------------------
// The steps say only what to change from the Camera app's normal state, one action each, in the order you do them.
// Settings-app switches you set once go to a separate "before you start" list. Each step may carry a "Why?" key.
function plan(r, s, d) {
  const setup = [], o = [], add = (k, v, why) => o.push([t(k, v), why]);
  // In dim light the Camera turns on flash (Auto) and Night mode by itself; recipes that want them off say so only then.
  const dim = r.time.some((k) => k === 'night' || k === 'blue') || r.light.some((k) => ['lowlight', 'artificial', 'neon'].includes(k));
  if (s.fmt === 'raw48') setup.push(t('su.raw48'));
  if (s.fmt === 'raw12') setup.push(t('su.raw12'));
  // 48 MP is not available with flash, macro, Night mode Max or the 2x and 8x crops; the camera then picks the size itself.
  const max48 = s.fmt === 'heif48' && !(s.flash === 'on' || (s.macro && !d.macro48) || s.night === 'max' || s.zoom === 2 || s.zoom === 8);
  if (max48) setup.push(t(d.raw ? 'su.heifPro' : 'su.heif'));
  if (crop(s.zoom)) setup.push(t(d.mcam ? 'st.lensesMain' : 'st.lenses'));
  if (s.grid) setup.push(t('st.grid'));
  if (s.stab) setup.push(t('st.stab'));

  add(s.mode === 'Selfie' ? (d.fold ? 'st.openSelfieDuo' : 'st.openSelfie') : 'st.open', { mode: modeName(s.mode) }, s.mode === 'Selfie' && d.fold ? 'selfieDuo' : null); // closed, the Duo's Center Stage camera is on the outer display
  if (r.need?.includes('fold') && d.fold) add('st.flip'); // the back-camera selfie: what makes it one is a step, not a tip
  if (s.mode === 'Selfie') { if (d.cs) add('st.centerStage'); } else if (s.zoom !== 1) add(crop(s.zoom) ? 'st.tapCycle2' : 'st.tap2', { lens: s.lens }, crop(s.zoom) ? null : s.zoom < 1 ? 'wide' : 'tele');
  // The Camera shows 1080p as HD (HD · 240).
  if (s.mode === 'Slo-mo') add('st.video', { v: s.slo.replace(/^1080p(\d+)$/, 'HD · $1 fps').replace(/(K)(\d+)$/, '$1 · $2 fps') });
  if (s.macro) add('st.macro', null, 'macro');
  if (/raw/.test(s.fmt)) add('st.rawOn', null, 'raw');
  if (max48) add('st.heifOn', null, 'max');
  if (s.mode === 'Portrait' && s.light !== 'Natural') add('st.light', { light: t('pl.' + s.light) });
  if (s.mode === 'Cinematic') add('st.video', { v: s.cine.replace(/^1080p(\d+)$/, 'HD · $1 fps').replace(/(K)(\d+)$/, '$1 · $2 fps') });
  if (s.mode === 'Time-lapse') add('st.tl');
  if (s.mode === 'Video' && !s.act) add('st.video', { v: s.video.replace(/(K)(\d+)/, '$1 · $2 fps') });
  // Camera Controls: open once, then one step per control that changes. The depth of Portrait and Cinematic, Action
  // mode and Dual Capture are in there too (iOS 26 and 27), first.
  const [st, tn, c, p] = s.style, photo = !isVideo(s.mode);
  const ctl = [];
  if (s.mode === 'Portrait' || s.mode === 'Cinematic') ctl.push(['st.depth', { f: fstop(s.depth) }, 'depth']);
  if (s.mode === 'Video' && s.act) ctl.push(['st.action', null, 'act']);
  if (s.dual) ctl.push(['st.dual']);
  if (photo && st !== 'Standard') {
    ctl.push(['st.styleIn', { style: styleName(st) }, 'style']);
    // Fine-tuning names only what moves: the pad (Tone and Color together) and Palette.
    if (tn && c) ctl.push(['st.pad', { t: sign(tn), c: sign(c) }]); else if (tn) ctl.push(['st.padTone', { t: sign(tn) }]); else if (c) ctl.push(['st.padColor', { c: sign(c) }]);
    if (p != null && p !== 100) ctl.push(['st.palette', { p }]);
  }
  if (s.tex && s.tex !== 'none') ctl.push(['st.tex', { v: t('tex.' + s.tex) }]);
  if (s.ev) ctl.push(['st.evSet', { v: ev(s.ev) }, s.ev > 0 ? 'evUp' : 'ev']);
  if (s.timer) ctl.push(['st.timerSet', { v: t('o.s', { n: s.timer }) }, 'timer']);
  if (s.flash === 'on') ctl.push(['st.flashOn', null, 'flashOn']);
  if (s.flash === 'off' && dim) ctl.push(['st.flashOff', null, 'flashOff']);
  if (s.live === 1) ctl.push(['st.liveOn', null, 'live']);
  if (s.live === 0 && max48) ctl.push(['st.liveOff', null, 'liveOff']); // RAW turns Live off by itself
  if (s.ratio && s.ratio !== '4:3') ctl.push(['st.ratio', { v: s.ratio }]);
  // iPhone 18 Pro controls. Only the Main camera (1x and its 1.2x, 1.5x and 2x crops) has an adjustable aperture.
  if (s.ap && [1, 1.2, 1.5, 2].includes(s.zoom)) ctl.push(['st.apIn', { f: fstop(s.ap) }]);
  if (s.sh) ctl.push(['st.shIn', { v: s.sh + ' s' }]);
  if (s.wb && s.wb !== 'auto') ctl.push(['st.wbIn', { v: t('wb.' + s.wb) }]);
  if (ctl.length) { add(d.fold ? 'st.ctlOpenDuo' : 'st.ctlOpen'); ctl.forEach((x) => add(...x)); } // the Duo's controls move as it is held
  if (s.night === 'max') add('st.nightMax', null, 'night');
  // Night mode never runs with the flash on, so there is nothing to turn off then.
  if (s.night === 'off' && dim && s.mode !== 'Time-lapse' && s.flash !== 'on') add('st.nightOff');
  if (s.lock) add('st.lock', null, 'lock');
  if (s.burst) add('st.burst', null, 'burst');
  if (s.mode === 'Cinematic') add('st.cineFocus');
  if (s.mode === 'Pano') add('st.pano');
  if (s.mode === 'Slo-mo') add('st.sloTrim');
  if (s.mix && s.mix !== 'standard' && isVideo(s.mode) && !d.nomix) add('st.mix', { v: t('mix.' + s.mix) }); // Audio Mix: iPhone 16 and later
  // A style stays on for the next photos: a plain line after the steps (not a step to tick) says to put it back.
  const tex = s.tex && s.tex !== 'none', wb = s.wb && s.wb !== 'auto'; // Texture and White Balance stay on too
  return { setup, steps: o, after: photo && (st !== 'Standard' || tex || wb) ? t(tex && wb ? 'st.afterPro' : tex ? 'st.afterTex' : wb ? 'st.afterWb' : 'st.after') : '' };
}

// ---- recipe sheet -------------------------------------------------------
const sheet = $('#sheet');
const list = (a, tag = 'ul', c = '') => `<${tag}${c}>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</${tag}>`;
const closeBtn = () => `<button type="button" class="x" data-close aria-label="${esc(t('close'))}">${icon('x')}</button>`;
// Long sheets keep their close button in view: it rides at the top while the sheet scrolls.
const closeBar = () => `<div class="xbar">${closeBtn()}</div>`;
const saveBtn = (on) => `<button type="button" class="btn${on ? ' on' : ''}" data-act="save" aria-pressed="${on}">${icon('star')}<span>${esc(t(on ? 'saved' : 'save'))}</span></button>`;

function open(id) {
  const r0 = find(id), d = device();
  if (!r0) return;
  S.open = id;
  if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id); // a reload reopens it
  store.set('open', { id, at: Date.now() }); // and so does the next launch, if iOS closes the app meanwhile (resume)
  const r = tr(r0), { s, notes } = adapt(r, d), { setup, steps, after } = plan(r, s, d);
  const why = (k) => (k ? `<details class="why"><summary><span>${esc(t('why'))}</span></summary><p>${esc(t('why.' + k))}</p></details>` : '');
  const top = (r.mine ? '' : saveBtn(S.saved.has(id))) + (PWA ? `<button type="button" class="btn" data-act="share">${icon('share')}<span>${esc(t('share'))}</span></button>` : '');
  $('#sheet-body').innerHTML = `${closeBar()}<div class="sb">
<div class="sh"><div><h2 id="sheet-title" tabindex="-1">${esc(r.name)}</h2>${r.note ? `<p>${esc(r.note)}</p>` : ''}</div></div>
${top ? `<div class="acts">${top}</div>` : ''}
${setup.length ? `<details class="setup"><summary><span>${esc(t('setup', { n: setup.length }))}</span></summary>${list(setup, 'ol')}</details>` : ''}
<section><h3>${esc(t('sheet.how'))}</h3><p id="done" aria-live="polite">${esc(done(0, steps.length))}</p><ol class="check">${steps.map(([x, w]) => `<li><label><input type="checkbox"><span>${esc(x)}</span></label>${why(w)}</li>`).join('')}</ol>${after ? `<p class="after">${esc(after)}</p>` : ''}</section>
${notes.length ? `<section class="notes"><h3>${esc(t('sheet.on', { dev: d.name }))}</h3>${list(notes)}</section>` : ''}
${tipsOn(r, d).length ? `<section><h3>${esc(t('sheet.tips'))}</h3>${list(tipsOn(r, d))}</section>` : ''}
<div class="acts">${r.mine ? `<button type="button" class="btn" data-act="edit">${esc(t('edit'))}</button>` : `<button type="button" class="btn" data-act="copy">${esc(t('copy'))}</button>`}</div>
${r.mine ? `<div class="acts"><button type="button" class="link del" data-act="del">${esc(t('delete'))}</button></div>` : ''}
</div>`;
  if (!sheet.open) sheet.showModal();
  fitTitles();
  S.ticksig = sigOf(d.id + '\n' + steps.map(([x]) => x).join('\n')); // ticks come back only to these same steps
  const kept = ticksFor(id, S.ticksig); // ticked earlier, before a reload, or before the recipe was closed
  if (kept) { const boxes = [...sheet.querySelectorAll('.check input')]; kept.forEach((i) => { if (boxes[i]) boxes[i].checked = true; }); $('#done').textContent = done(kept.filter((i) => boxes[i]).length, boxes.length); }
  sheet.scrollTop = 0;
  $('#sheet-title').focus({ preventScroll: true }); // VoiceOver reads the title, then the person swipes on
}

// The open recipe as plain text for the share sheet: name, note, then the numbered steps as this phone shows them.
// A recipe as plain text for the share sheet: everything the sheet shows, for the iPhone it was written for (the steps
// can refer to "Before you start", and some exist only on that phone).
// The tips for this phone: one about something it lacks (Action mode, Audio Mix, the Ultra Wide) is left out, as its steps are.
const tipsOn = (r, d) => r.tips.filter((_, i) => !r.tipNeed?.[i] || NEED[r.tipNeed[i]](d));
const sheetText = (x) => {
  const d = device(), { s, notes } = adapt(x, d), { setup, steps, after } = plan(x, s, d), dot = (l) => '• ' + l, tips = tipsOn(x, d);
  return [x.name, x.note, '', t('sheet.on', { dev: d.name }), ...notes.map(dot), ...(setup.length ? ['', t('setup', { n: setup.length }), ...setup.map(dot)] : []),
    '', t('sheet.how'), ...steps.map(([st], i) => `${i + 1}. ${st}`), ...(after ? ['', after] : []), ...(tips.length ? ['', t('sheet.tips'), ...tips.map(dot)] : [])]
    .filter((l) => l != null).join('\n');
};
// The line under "How to set it": how the checklist works until a step has ever been checked, then the count, and
// "All set" once every step is done (the count string starts with a separator for an inline use).
const done = (n, total) => (n && n === total ? t('sheet.ready') : !n && !store.get('ticked', false) ? t('sheet.start') : t('sheet.done', { n, total }).replace(/^\s*·\s*/, ''));
// Tick steps off while setting up the camera.
// Ticked steps are kept for each recipe for three hours, so closing it by accident, looking at another recipe or coming
// back from the Camera app loses nothing; after that the recipe starts fresh for the next time out.
const TICKS = 3 * 3600e3;
const allTicks = () => { const all = store.get('ticks', {}), now = Date.now(); return Object.fromEntries(Object.entries(all && typeof all === 'object' && !('id' in all) ? all : {}).filter(([, v]) => now - v.at < TICKS)); };
const sigOf = (x) => { let h = 5381; for (const c of x) h = (h * 33 + c.codePointAt(0)) >>> 0; return h.toString(36); };
const ticksFor = (id, sig) => { const v = allTicks()[id]; return v && v.sig === sig ? v.on : null; };
const keepTicks = (id, on) => { const all = allTicks(); if (on.length) all[id] = { at: Date.now(), on, sig: S.ticksig }; else delete all[id]; store.set('ticks', all); };
sheet.addEventListener('change', (e) => {
  if (!e.target.closest('.check')) return;
  const boxes = [...sheet.querySelectorAll('.check input')], n = boxes.filter((b) => b.checked).length;
  if (e.target.checked) store.set('ticked', true); // the how-to line has done its job
  $('#done').textContent = done(n, boxes.length);
  if (NATIVE && e.target.checked) shell('haptic', n === boxes.length ? 'done' : 'tick');
  if (e.target.checked && n === boxes.length) toast(t('sheet.ready'), null, null, false, true); // seen wherever the recipe is scrolled to; #done says it
  keepTicks(S.open, boxes.map((b, i) => (b.checked ? i : -1)).filter((i) => i >= 0));
});
// Closing a recipe takes it out of the address; its ticks stay (above).
sheet.addEventListener('close', () => { if (sheet.open) return; store.set('open', null); if (location.hash.slice(1) === S.open) history.replaceState(null, '', location.href.split('#')[0]); backToCard(); });
// After a sheet closes, keyboard and VoiceOver focus return to the recipe's card (or the My iPhone row), not the page top.
// Back to the card it was opened from; if that card has left the list (un-saved in Saved), to the first card, or to
// New recipe when Saved is empty, never to the page itself; but not away from where the focus was put meanwhile
// (Undo, after Delete).
const backToCard = () => {
  if (document.querySelector('dialog[open]')) return;
  const card = $(`#list .card[data-id="${CSS.escape(S.open || '')}"] .open`), at = document.activeElement;
  if (card) return card.focus({ preventScroll: true });
  if (at && at !== document.body && !sheet.contains(at)) return;
  ($('#list .card .open') || (S.tab === 'saved' ? $('[data-new]') : null))?.focus({ preventScroll: true });
};
// A link carries a recipe of your own: base64url of its JSON (Unicode-safe).
const pack = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = (x) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
sheet.addEventListener('click', (e) => {
  if (e.target === sheet || e.target.closest('[data-close]')) return sheet.close();
  const b = e.target.closest('[data-act]'), id = S.open;
  if (!b) return;
  const act = b.dataset.act;
  if (act === 'save') {
    // Update the button in place so ticked steps stay ticked.
    const on = !S.saved.has(id);
    on ? S.saved.add(id) : S.saved.delete(id);
    persist();
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    b.querySelector('span').textContent = t(on ? 'saved' : 'save');
    render();
  } else if (act === 'share') {
    const r = find(id), { id: _, mine, ...rest } = r;
    const url = location.href.split('#')[0] + '#' + (mine ? 'r=' + pack(rest) : id), x = tr(r);
    if (NATIVE) shell('share', { title: x.name, text: sheetText(x) });
    else if (navigator.share) navigator.share({ title: x.name, text: x.note, url }).catch(() => {});
    else navigator.clipboard.writeText(url).then(() => toast(t('share.copied')), () => toast(url));
  } else if (act === 'copy' || act === 'edit') {
    sheet.close(); edit(find(id), act === 'copy', '', () => open(id));
  } else if (act === 'del') {
    const i = S.mine.findIndex((r) => r.id === id), r = S.mine[i], wasSaved = S.saved.delete(id);
    if (i < 0) return sheet.close(); // already gone (deleted in another tab)
    S.mine.splice(i, 1);
    persist(); sheet.close(); render();
    toast(t('deleted', { name: r.name }), t('undo'), () => {
      S.mine.splice(i, 0, r);
      if (wasSaved) S.saved.add(id);
      persist(); render();
      $(`#list .card[data-id="${CSS.escape(id)}"] .open`)?.focus({ preventScroll: true }); // the focus goes with it
    }, true); // Undo has the focus, so it is one tap or key away
  }
});

// Text boxes grow with what is in them, so nothing hides at large text sizes.
const grow = (el) => { el.style.height = 'auto'; el.style.height = el.scrollHeight + 2 + 'px'; };
// A menu shows its whole value, wrapping at large text sizes: the real menu sits invisibly over a label showing its choice.
const mirror = (sel) => { const v = sel.parentElement.querySelector('.val'); if (v) v.textContent = sel.selectedOptions[0]?.textContent || ''; };

// ---- which iPhone -------------------------------------------------------
// What the page can tell by itself. The App Store app names the model; a web page knows only its screen, in points and
// in portrait whatever the rotation, fixed by WebKit for the page's life. A screen only one model has is that model
// (SEEN.id); a shared one narrows the question to its models (SEEN.ids). Display Zoom, Safari's fingerprinting sizes,
// page zoom, iPads and iPhones asking for the desktop site (both send a Mac user agent) and computers are not known,
// and are asked as before. Nothing read here leaves the phone.
function seen() {
  const pick = (l) => DEVICES.map((d) => d.id).filter((id) => l.includes(id) || (l.includes('old') && OLDER.includes(id)));
  try {
    const id = NATIVE && MODELS[NATIVE.model], gen = +(/^iPhone(\d+),/.exec(NATIVE?.model || '')?.[1] || 0);
    if (id) return { key: NATIVE.model, id, ids: [id] };
    if (gen && gen <= 15) return { key: NATIVE.model, ids: pick(['old']) }; // an iPhone 14 or earlier
    const r = devicePixelRatio, [w, h] = [screen.width, screen.height].sort((x, y) => x - y);
    const fit = (/\biP(hone|od)\b/.test(navigator.userAgent) && Number.isInteger(r) && SCREENS[`${w}x${h}@${r}`]) || [];
    const ids = pick(fit), key = NATIVE?.model || `${w}x${h}@${r}`;
    return fit.length === 1 && fit[0] !== 'old' ? { key, id: ids[0], ids } : { key, ids };
  } catch { return { ids: [] }; }
}
// Asked once on the first visit (only the models this screen could be, when it narrows them), and from the phone name
// at the top or Settings › My iPhone. A recognised iPhone is the Automatic row, like Language's; a model chosen by hand
// always wins.
const phones = $('#phones');
let every = false; // Show all models was tapped while the list is open
function listPhones() {
  const known = store.get('dev') != null, auto = !!SEEN.id; // on the first visit nothing is chosen yet
  const ids = DEVICES.map((d) => d.id).filter((id) => (every || !SEEN.ids.length || (!auto && SEEN.ids.includes(id)) || (known && id === S.dev)) && !(auto && id === SEEN.id));
  const row = (id, label, on) => `<button type="button" class="opt" data-dev="${id}" aria-pressed="${on}">${esc(label)}</button>`;
  $('#phone-list').innerHTML = (auto ? row('auto', t('phone.auto', { phone: DEVICES.find((d) => d.id === SEEN.id).name }), S.dev === SEEN.id) : '')
    + ids.map((id) => row(id, DEVICES.find((d) => d.id === id).name, known && id === S.dev)).join('');
  $('[data-all]').hidden = every || !SEEN.ids.length;
  $('#phone-other').hidden = (auto && !every) || (!every && SEEN.ids.length > 0 && !OLDER.every((id) => ids.includes(id))); // this iPhone is in the list, or the three it names are not
}
function choosePhone() {
  if (!phones.open) every = false; // short again each time it opens
  listPhones();
  if (!phones.open) phones.showModal();
  fitTitles();
  $('#phones-title').focus({ preventScroll: true });
  phones.scrollTop = 0;
}
phones.addEventListener('click', (e) => {
  if (e.target === phones || e.target.closest('[data-close]')) return phones.close();
  if (e.target.closest('[data-all]')) { // every model in place; the focus goes to the first one not shown before
    const was = new Set([...$('#phone-list').children].map((x) => x.dataset.dev));
    every = true; listPhones();
    return [...$('#phone-list').children].find((x) => !was.has(x.dataset.dev))?.focus();
  }
  const b = e.target.closest('[data-dev]');
  if (!b) return;
  S.dev = b.dataset.dev === 'auto' ? SEEN.id : b.dataset.dev;
  store.set('dev', S.dev);
  store.set('auto', S.dev === SEEN.id && SEEN.key); // the recognised model, even tapped by name, follows the iPhone
  phones.close();
  render();
  if (sheet.open) open(S.open);
});
// Closed without a choice: this visit uses iPhone 17 Pro, and says so, with a way back to the question; the next
// visit asks again.
// (After a linked recipe opens, so it shows in the recipe.)
phones.addEventListener('close', () => { if (store.get('dev') == null) setTimeout(() => { if (!toastWaits && !$('#toast').childElementCount) toast(t('phone.assumed', { dev: device().name }), t('phone.pick'), choosePhone); }); });
document.addEventListener('click', (e) => { if (e.target.closest('[data-phone]')) choosePhone(); });

// ---- editor ("Make my version") -----------------------------------------
const form = $('#form'), editDlg = $('#edit'), fe = (n) => form.elements.namedItem(n);
let editTags = noFilter(); // a version keeps the tags of the recipe it came from
let editFrom = ''; // 'card' when the editor was opened from a card in Saved: saving goes back to the list, not into the recipe
// Closed without saving, the editor goes back to where it was opened: the recipe (reopened as it was, ticks and all),
// the card's Edit, or New recipe.
let editBack = null, editSaved = false;
let wantLens = 1; // the lens the recipe has, or the one picked last: kept while another Mode lacks it

// A recipe of your own from scratch: a plain photo with the camera's defaults, named "My recipe" (numbered when there is one already).
function blank() {
  const base = t('ed.newName'), taken = new Set(S.mine.map((m) => m.name));
  let name = base, n = 2;
  while (taken.has(name)) name = `${base} ${n++}`;
  return { id: '', mine: 1, name, note: '', ...noFilter(), type: ['photo'], s: { ...DEF, style: ['Standard', 0, 0, 100] }, tips: [] };
}

function edit(src, copy, from = '', back = null) {
  editFrom = from; editBack = back; editSaved = false;
  // A copy of a built-in recipe starts from its text in the current language.
  const base = copy ? { ...tr(src), name: t('ed.myName', { name: tr(src).name }), tips: tipsOn(tr(src), device()) } : src; // "My Night Street": two cards never read the same
  const r = copy ? { ...base, id: '' } : base;
  editTags = Object.fromEntries(GROUPS.map(([g]) => [g, [...(r[g] || [])]]));
  const [st, tone = 0, color = 0, palette = 100] = r.s.style, d = device();
  const v = { ...DEF, ...r.s, st, tone, color, palette };
  // Lenses: only the buttons this phone has; a lens it lacks starts at the one the recipe uses instead.
  if (!d.zoom.includes(v.zoom)) v.zoom = crop(v.zoom) ? 1 : nearest(v.zoom, d);
  // What else this phone lacks starts as its steps make it (adapt): no ProRAW, macro, Action mode or Dual Capture, and
  // 4K at 120 fps as 4K at 60.
  if (!d.raw && /^raw/.test(v.fmt)) v.fmt = v.fmt === 'raw48' && v.zoom !== 2 && v.zoom !== 8 ? 'heif48' : 'heif24';
  for (const k of ['macro', 'act', 'dual']) if (!d[k]) v[k] = 0;
  if (v.video === '4K120' && !d.v120) v.video = '4K60';
  if (v.slo === '4K120' && !d.slo4k) v.slo = '1080p240';
  if (v.cine === '4K60' && d.cine !== '4K60') v.cine = '4K30';
  if (v.mode === 'Cinematic' && !d.cine) { v.mode = 'Video'; v.video = v.cine === '1080p30' ? '4K30' : v.cine; }
  if (d.nomix) v.mix = 'standard';
  // Portrait mode that works with people only (iPhone 16e): a pet or a thing starts as a photo at 2x, as its steps do.
  const people = !d.ppl || !editTags.subject.length || editTags.subject.some((k) => k === 'people' || k === 'kids');
  if (!people && v.mode === 'Portrait') { v.mode = 'Photo'; v.zoom = d.zoom.includes(2) ? 2 : 1; }
  if (!lensFor(v.zoom, v.mode)) v.zoom = 1;
  wantLens = v.zoom;
  dirty = false;
  const field = ([k, opt, modes]) => {
    if (k === 'zoom') opt = d.zoom;
    // The earlier styles (iPhone 17e): its five, by the names its steps use; each keeps the recipe's own style when that
    // is the one it stands for (Gold stays Gold under Warm).
    if (k === 'st' && d.oldStyles) opt = Object.keys(OLD_PICK).map((o) => (OLD_STYLES[v.st] === o ? v.st : OLD_PICK[o]));
    if (k === 'fmt' && !d.raw) opt = opt.filter((x) => !x.startsWith('raw'));
    if ((k === 'video' && !d.v120) || (k === 'slo' && !d.slo4k)) opt = opt.filter((x) => x !== '4K120');
    if (k === 'cine' && d.cine !== '4K60') opt = opt.filter((x) => x !== '4K60');
    if (k === 'mode' && !d.cine) opt = opt.filter((x) => x !== 'Cinematic');
    if (k === 'mode' && !people) opt = opt.filter((x) => x !== 'Portrait');
    let input;
    if (opt === 'check') input = `<input type="checkbox" name="${k}"${v[k] ? ' checked' : ''}>`;
    else if (isRange(opt)) input = `<input type="range" name="${k}" min="${opt[1]}" max="${opt[2]}" step="${opt[3]}" value="${esc(v[k] ?? 0)}" aria-valuetext="${esc(fmtOut(k, v[k] ?? 0))}">`;
    else input = `<span class="sel"><span class="val" aria-hidden="true"></span><select name="${k}">${opt.map((val) => `<option value="${esc(val)}"${String(v[k] ?? '') === String(val) ? ' selected' : ''}>${esc(optLabel(k, val))}</option>`).join('')}</select></span>`;
    const out = isRange(opt) ? ` <span class="out" aria-hidden="true">${fmtOut(k, v[k] ?? 0)}</span>` : '';
    return `<label class="fld${opt === 'check' ? ' chk' : ''}" data-m="${modes}">${opt === 'check' ? input : ''}<span>${esc(t('f.' + k))}${out}</span>${opt === 'check' ? '' : input}</label>`;
  };
  form.dataset.id = r.id || '';
  $('#form-body').innerHTML = `<div class="sh"><h2 id="edit-title" tabindex="-1">${esc(t(r.id ? 'ed.edit' : copy ? 'ed.copy' : 'new'))}</h2></div>
<p class="hint">${esc(t('ed.about', { phone: d.name }))}</p>
<label class="fld"><span>${esc(t('ed.name'))}</span><textarea name="name" rows="1" required maxlength="60" autocomplete="off" aria-describedby="name-err">${esc(r.name)}</textarea></label><p class="err" id="name-err" role="alert"></p>
<label class="fld"><span>${esc(t('ed.note'))}</span><textarea name="note" rows="1" maxlength="90" autocomplete="off">${esc(r.note || '')}</textarea></label>
<div class="grid">${FIELDS.filter(([k]) => MAIN.has(k)).map(field).join('')}</div>
<label class="fld"><span>${esc(t('ed.tips'))}</span><textarea name="tips" rows="3" aria-describedby="tips-err">${esc(r.tips.join('\n'))}</textarea></label><p class="err" id="tips-err" role="alert"></p>
<details class="more"><summary><span>${esc(t('ed.more'))}</span></summary><div class="grid">${FIELDS.filter(([k]) => !MAIN.has(k)).map(field).join('')}</div></details>`;
  modes();
  form.querySelectorAll('select').forEach(mirror);
  editDlg.showModal();
  fitTitles();
  form.querySelectorAll('textarea').forEach(grow);
  editDlg.scrollTop = 0;
  $('#edit-title').focus({ preventScroll: true });
}

// Show only the fields that apply to the chosen mode and exist on the chosen phone: macro, Action mode, Dual Capture and
// the iPhone 18 Pro's own controls only where they are (a field a phone lacks starts off, above, so no hidden value is
// kept), and no Tone, Color or Palette with the earlier styles.
const OLD_PICK = { Standard: 'Standard', 'Rich Contrast': 'Dramatic', Vibrant: 'Vibrant', Warm: 'Amber', Cool: 'Cool Rose' };
const NEEDS = { ap: 'ap', sh: 'man', wb: 'man', tex: 'tex', macro: 'macro', act: 'act', dual: 'dual', mix: 'mix', tone: 'new', color: 'new', palette: 'new' };
const phoneHas = (d, n) => (n === 'new' ? !d.oldStyles : n === 'mix' ? !d.nomix : !!d[n]);
const modes = () => { const d = device(); form.querySelectorAll('[data-m]').forEach((l) => { const k = l.querySelector('[name]').name; l.hidden = !l.dataset.m.split(' ').includes(fe('mode').value) || (NEEDS[k] && !phoneHas(d, NEEDS[k])); }); lenses(d); };
// The Lens menu lists what the chosen mode has on this phone: the lens wanted (wantLens) where the mode has it, 1x where
// it does not, and the wanted one again when a mode that has it comes back.
const lenses = (d) => {
  const sel = fe('zoom'), opts = d.zoom.filter((z) => lensFor(z, fe('mode').value)), pick = opts.includes(wantLens) ? wantLens : opts.includes(1) ? 1 : opts[0];
  sel.innerHTML = opts.map((z) => `<option value="${z}"${z === pick ? ' selected' : ''}>${esc(zl(z, d))}</option>`).join('');
  sel.value = String(pick);
  mirror(sel);
};

form.addEventListener('input', (e) => {
  const el = e.target;
  dirty = true;
  if (el.hasAttribute('aria-invalid')) { el.removeAttribute('aria-invalid'); $(`#${el.name}-err`).textContent = ''; }
  if (el.tagName === 'SELECT') mirror(el);
  if (el.tagName === 'TEXTAREA') grow(el);
  if (el.type === 'range') { el.closest('label').querySelector('.out').textContent = fmtOut(el.name, el.value); el.setAttribute('aria-valuetext', fmtOut(el.name, el.value)); }
  if (el.name === 'mode') modes();
  if (el.name === 'zoom') wantLens = +el.value;
});
// Name and note are one line of text that wraps: Return does not start a new line.
form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && ['name', 'note'].includes(e.target.name)) e.preventDefault(); });
// Forms close only from their header, never from a tap beside them; an edited one asks first (the X, Escape, or a
// pull down from its header), and Discard in the message closes it.
let dirty = false;
const leave = () => (dirty ? toast(t('ed.discard'), t('ed.discardBtn'), () => { dirty = false; editDlg.close(); }, true) : editDlg.close());
editDlg.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) leave(); });
editDlg.addEventListener('cancel', (e) => { if (dirty) { e.preventDefault(); leave(); } });

// The recipe as the form currently describes it.
function readForm() {
  const fd = new FormData(form), v = {};
  for (const [k, opt] of FIELDS) v[k] = opt === 'check' ? +fd.has(k) : NUM.has(k) && fd.get(k) ? +fd.get(k) : fd.get(k);
  const s = norm({ ...v, style: [v.st, v.tone, v.color, v.palette] });
  if (s.act) s.video = '2.8K60';
  return {
    id: form.dataset.id || 'u' + Date.now().toString(36), mine: 1, name: fd.get('name').replace(/\s+/g, ' ').trim(), note: fd.get('note').replace(/\s+/g, ' ').trim(),
    ...editTags, type: [isVideo(s.mode) ? 'video' : 'photo'],
    s, tips: fd.get('tips').split('\n').map((x) => x.trim().slice(0, 300)).filter(Boolean).slice(0, TIPS), // as clean() keeps them
  };
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const r = readForm(), tips = fe('tips').value.split('\n').map((x) => x.trim()).filter(Boolean);
  // No name, or tips past the limits: said under the field, which gets the focus, until something is typed there
  // (nothing is cut without a word).
  const bad = (k, msg) => { const n = fe(k); $(`#${k}-err`).textContent = t(msg); n.setAttribute('aria-invalid', 'true'); n.focus({ preventScroll: true }); $(`#${k}-err`).scrollIntoView({ block: 'nearest' }); };
  if (!r.name) return bad('name', 'ed.needName');
  if (tips.length > TIPS || tips.some((x) => x.length > 300)) return bad('tips', 'ed.tipsLong');
  const i = S.mine.findIndex((x) => x.id === r.id);
  i < 0 ? S.mine.unshift(r) : (S.mine[i] = r);
  persist();
  editSaved = true;
  editDlg.close();
  S.tab = 'saved';
  S.open = r.id;
  render();
  if (editFrom !== 'card') open(r.id); // edited from its card: the card itself shows the change
});

// ---- "Now": time of day from the sun's elevation ------------------------
// Low-precision solar position (about 1° accuracy), enough to tell golden from blue hour.
function sunElevation(lat, lon, date = new Date()) {
  const rad = Math.PI / 180, n = date / 864e5 - 10957.5;
  const g = (357.529 + 0.98560028 * n) * rad;
  const L = (280.459 + 0.98564736 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  const e = (23.439 - 4e-7 * n) * rad;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const ha = (280.46061837 + 360.98564737 * n + lon) * rad - ra;
  return Math.asin(Math.sin(lat * rad) * Math.sin(dec) + Math.cos(lat * rad) * Math.cos(dec) * Math.cos(ha)) / rad;
}
const phase = (el) => (el > 6 ? 'day' : el > -4 ? 'golden' : el > -6 ? 'blue' : 'night');
// The next window of each light phase within 24 hours, in 2-minute steps (the current phase starts now).
function windows(lat, lon, from = new Date()) {
  const out = {};
  let prev = null, start = null;
  for (let m = 0; m <= 1440; m += 2) {
    const at = new Date(+from + m * 6e4), k = phase(sunElevation(lat, lon, at));
    if (k !== prev) { if (prev && !out[prev]) out[prev] = [start, at]; start = at; prev = k; }
  }
  return out;
}
// Clock times in the app language, but 12/24-hour as the phone is set, and Latin digits like every setting.
const H = new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hourCycle;
const hm = (at) => at.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit', hourCycle: H, numberingSystem: 'latn' }).replace(/\s/g, '\u00a0');

let sun = null; // last Now result, so a language change can re-render it
// The light across a time zone, from where most of its people live (the first point) and its edge cities, moving one
// way only: in the evening, sunset light begins with the first place to reach it and lasts while the middle has it,
// then dusk lasts until the last place's has gone; mornings mirror it (dawn from the first place, sunrise light until
// the last place's has gone). Each sentence's time is when that light begins or ends for the zone.
function zoneLight(points, at = new Date()) {
  const rising = sunElevation(...points[0], new Date(+at + 6e5)) > sunElevation(...points[0], at);
  const order = rising ? ['night', 'blue', 'golden', 'day'] : ['day', 'golden', 'blue', 'night'];
  const rank = points.map((p) => order.indexOf(phase(sunElevation(...p, at)))), W = points.map((p) => windows(...p, at));
  const k = order[Math.max(...rank) === 0 ? 0 : rank[0] < 2 ? 1 : Math.min(...rank) < 3 ? 2 : 3];
  const all = points.map((_, i) => i), left = all.filter((i) => rank[i] < 3); // the places the light has not finished with
  const when = (g, end, f, of) => { const v = of.map((i) => W[i][g]?.[end]).filter(Boolean).map(Number); return v.length ? new Date(f(...v)) : null; };
  const w = { golden: [when('golden', 0, Math.min, all), when('golden', 1, Math.max, rising ? left : [0])],
    blue: [when('blue', 0, Math.min, all), when('blue', 1, Math.max, rising ? [0] : left)] };
  return { k, w };
}
async function now() {
  // Where the phone is, near enough for "about": the time zone's main city, or in a wide zone where most of its people
  // live (central India, not Kolkata) and its edge cities, or failing that the clock's offset at a middle latitude.
  // No location request, so no permission alert.
  const [lat, lon, edges = []] = TZ[Intl.DateTimeFormat().resolvedOptions().timeZone] || [35, -new Date().getTimezoneOffset() / 4];
  sun = { ...zoneLight([[lat, lon], ...edges]), est: true };
  S.f.time = [sun.k];
  S.now = 1;
  render();
}
// Back on screen after a while: Now looks at the sun again, so its sentence never goes stale.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && S.now) now(); });
// One plain sentence: what the light is now and when it changes ("about" when the place is a guess).
const sunText = () => {
  if (!sun) return '';
  const { k, w, est } = sun, [g, edge] = { day: ['golden', 0], golden: ['golden', 1], blue: ['blue', 1], night: ['blue', 0] }[k], win = w[g];
  const am = new Date().getHours() < 12, key = k === 'golden' ? (am ? 'now.sunrise' : 'now.sunset') : k === 'blue' ? (am ? 'now.dawn' : 'now.dusk') : 'now.' + k;
  return win?.[edge] ? t(key, { t: est ? t('now.about', { t: hm(win[edge]) }) : hm(win[edge]) }) : '';
};

// ---- sheets: pull down from the top to close ----------------------------
// A recipe or the phone list closes from anywhere at its top; the editor only from its header, so
// scrolling back up through it can never discard it.
document.querySelectorAll('.sheet').forEach((d) => {
  let y0 = null, x0 = 0, dy = 0;
  const zone = d.id === 'edit' ? 72 : Infinity;
  const reset = () => { d.style.transform = d.style.transition = ''; y0 = null; };
  d.addEventListener('touchstart', (e) => {
    const p = e.touches[0];
    y0 = d.scrollTop <= 0 && p.clientY - d.getBoundingClientRect().top < zone && !e.target.closest('input, select, textarea') ? p.clientY : null;
    x0 = p.clientX; dy = 0;
  }, { passive: true });
  d.addEventListener('touchmove', (e) => {
    if (y0 == null) return;
    const p = e.touches[0];
    dy = p.clientY - y0;
    if (dy < 0 || Math.abs(p.clientX - x0) > dy) return reset();
    d.style.transition = 'none';
    d.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  d.addEventListener('touchend', () => { if (y0 != null && dy > 90) (d.id === 'edit' ? leave() : d.close()); reset(); });
  d.addEventListener('close', reset);
  d.addEventListener('scroll', () => d.classList.toggle('scrolled', d.scrollTop > 4), { passive: true });
});

// ---- search -------------------------------------------------------------
// Words match from their start ("pet" finds pets, not "appetizing"), without case or accents. Scripts written
// without spaces (Chinese, Japanese, Korean, Thai) match anywhere. A recipe's text includes its tag names.
// NFD strips accents; NFC then puts Korean syllables back together, so they still count as written without spaces.
// NFKD also reads full-width and half-width letters as the usual ones (ｄｏｇ, ｶﾒﾗ), and the letters people often type
// plainly become plain (đ, ł, ı, ß, œ, æ, ø: "dong", "tlum", "kis", "strasse"). Invisible joining marks go, so they
// do not split a word: Telugu "బర్త్‌డే" (birthday) is one word with or without the joiner its keyboard may add.
const PLAIN = { 'đ': 'd', 'ł': 'l', 'ı': 'i', 'ß': 'ss', 'œ': 'oe', 'æ': 'ae', 'ø': 'o', 'ٱ': 'ا', 'ى': 'ي', 'ة': 'ه' };
// Arabic loses its vowel marks and hamza seats too, with one form of alef, yeh and teh marbuta (أفضل is typed افضل,
// شاطئ شاطي), and Devanagari its nukta, with anusvara for chandrabindu (फ़ोटो फोटो, चाँद चांद). Vietnamese keeps its
// marks, which tell its words apart (bé baby, bè friends, bể tank); see unmarked below.
// The Arabic article goes too, alone or after "and", "with", "for" (الشاطئ, بالشاطئ, والقمر), so they match شاطئ, قمر.
const MARKS = /[\u0300-\u036f\u064b-\u065f\u0670\u093c]/g, MARKS_VI = /[\u064b-\u065f\u0670\u093c]/g;
const fold = (x) => {
  const s = ' ' + x.toLowerCase().replace(/[\u00ad\u200b-\u200d\u2060\ufeff\u0640]/g, '').normalize('NFKD').replace(lang === 'vi' ? MARKS_VI : MARKS, '')
  .replace(/[đłıßœæø\u0671\u0649\u0629]/g, (c) => (c === 'đ' && lang === 'vi' ? c : PLAIN[c])).replace(/\u0901/g, '\u0902').normalize('NFC').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ');
  return lang === 'ur' ? s : s.replace(/(^| )ال(?=\p{L}{2})/gu, '$1').replace(/(^| )(?:[وف][بك]?ال|[بك]ال|[وف]?لل)(?=\p{L}{3})/gu, '$1'); // Urdu has no article (الاؤ, campfire)
};
const NOSPACE = /[฀-๿぀-ヿ㐀-鿿가-힯]/;
// Hebrew and Arabic script leave most vowels out, so two letters there are often a whole word (ים sea, أم mother), as
// they are in Vietnamese (bé baby, cá fish) and the Indian scripts, which write a vowel as a sign (घर home, ঘর room):
// such a word matches only as itself, not as the start of a longer one (أمواج, waves).
const ABJAD = /[\u0590-\u06ff\u0904-\u0dff]/; // from the first Indian letter (U+0904), not a mark
// In Vietnamese a word typed with its marks matches them; one typed without any matches the text without them, as
// people often type (be ca finds bể cá).
const unmarkedCache = new Map();
const unmarked = (h) => { let v = unmarkedCache.get(h); if (v === undefined) unmarkedCache.set(h, (v = h.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').normalize('NFC'))); return v; };
const view = (h, w) => (lang === 'vi' && unmarked(w) === w ? unmarked(h) : h);
// Vietnamese writes each syllable as a word, so there a typed one matches only whole ones (hoa, flower, is not the
// start of hoàng).
const hit = (h, w) => { const hay = view(h, w); return ((w.length < 3 || lang === 'vi') && !NOSPACE.test(w) ? (hay + ' ').includes(` ${w} `) : hay.includes(' ' + w)) || (NOSPACE.test(w) && hay.includes(w)); };
// Everyday words for a tag ("grandson" for Kids, "dinner" for Food), where the language has them.
const kw = (k) => { const v = t('kw.' + k); return v === 'kw.' + k ? '' : v; };
// In the languages not written in Latin letters, the English names and words count too ("dog", "sunset"): people
// there often type them, and they cannot be mistaken for the language's own words (as Spanish "mar" for "market").
const ENGLISH_TOO = new Set(['ar', 'bn', 'el', 'gu', 'he', 'hi', 'ja', 'ko', 'mr', 'ru', 'ta', 'te', 'th', 'uk', 'ur', 'zh-Hans', 'zh-Hant']);
const en = (...keys) => (ENGLISH_TOO.has(lang) ? keys.map((k) => EN[k] ?? '') : []);
// What search looks through: the name, the note, and the rest (tips, the steps as this phone shows them, mode, style,
// the choice words and their everyday words; not "Modern", which is on nearly every recipe).
const partsCache = new Map();
const parts = (r0) => {
  const d = device(), key = r0.mine ? '' : `${lang}|${d.id}|${r0.id}`;
  if (key && partsCache.has(key)) return partsCache.get(key);
  const r = tr(r0), { s } = adapt(r, d), { steps, setup } = plan(r, s, d);
  // The lens as this iPhone uses it (telephoto from 2x, ultra wide at 0.5x) and the formats as typed (4k60, 120fps, 48mp).
  const lens = s.zoom >= 2 ? 'tele' : s.zoom === 0.5 ? 'wide' : '', formats = [s.video, s.cine, s.slo].filter(Boolean).flatMap((v) => [v, v.replace(/^.*?(\d+)$/, '$1fps')]);
  if (/48/.test(s.fmt || '')) formats.push('48mp');
  // The name with its English one where English shows too (Starry Sky finds 星空); the note with the recipe's own
  // search words (fish for the aquarium), which count like it.
  const own = r0.mine ? '' : lang === 'en' ? WORDS[r0.id] : r.words, both = ENGLISH_TOO.has(lang) && !r0.mine;
  const out = [fold(both ? r.name + ' ' + r0.name : r.name), fold([r.note, own, both && WORDS[r0.id]].filter(Boolean).join(' ')), fold([...tipsOn(r, d), ...steps.map(([x]) => x), ...setup, styleName(r.s.style[0]), modeName(r.s.mode), kw('m.' + r.s.mode), ...en('m.' + r.s.mode, 'kw.m.' + r.s.mode),
    ...(lens ? [kw(lens), ...en('kw.' + lens)] : []), ...formats,
    ...GROUPS.flatMap(([g]) => r[g].filter((k) => k !== 'modern').flatMap((k) => [chipLabel(k), kw(k), ...en('c.' + k, 'kw.' + k)]))].join(' '))];
  if (key) partsCache.set(key, out);
  return out;
};
// The typed words that count: filler words of one or two letters ("my", "of", "de") are skipped; a plural matches
// its singular ("fotos", "kids") and a longer word also its other endings ("nieta" finds "nietos"), since a typed
// word matches the start of a word in the recipe. In Hebrew and Arabic script, the Indian scripts, Vietnamese and
// Turkish two letters can be a word (above; ay, the moon), so there only the fillers are skipped.
const stem = (w) => { if (NOSPACE.test(w) || lang === 'vi') return w; if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1); return w.length > 4 ? w.slice(0, -1) : w; };
const FILLER = new Set(('של עם על או זה לא גם כל אל מה אם في من مع عن او لا ما هو هي ال کا کی کے سے کو نے ہے یہ وہ và có để va co de'
  + ' का की के को से पर और या है ने भी तो ही यह वह इस उस जो एक कि हो था थी थे दो आज कल अब जब तब हम' // Hindi
  + ' चा ची चे ला हा ही हे ती ते जे पण मी तू' // Marathi
  + ' નો ની ને કે છે તો પર એ આજ બે এর কি না যে সে আর বা তো আজ ఒక నా' // Gujarati, Bengali, Telugu
  + ' ve de da bu şu ki mi mı mu mü ne en ya').split(' ')); // Turkish
const wordsOf = (x) => x.trim().split(' ').filter((w) => w.length > 2 || NOSPACE.test(w) || ((ABJAD.test(w) || lang === 'vi' || lang === 'tr') && w.length > 1 && !FILLER.has(w)));
// Words for taking a photo ("photo", "how", fotografieren, تصوير, 写真: kw.skip) say what to do, not what to photograph,
// so they are skipped when something else was typed. A phrase written without spaces that no recipe has (月の写真,
// 拍月亮, ถ่ายรูปดวงจันทร์) is read word by word first.
const skipped = new Map(), cutters = new Map(), phrased = new Map();
const phrases = () => {
  if (!phrased.has(lang)) {
    const own = RECIPES.flatMap((r) => [lang === 'en' ? WORDS[r.id] : tr(r).words, ENGLISH_TOO.has(lang) && WORDS[r.id]]).filter(Boolean).join(' ');
    const s = new Set(own.split(/\s+/).filter((w) => w.startsWith('+')).map((w) => fold(w.slice(1)).trim()));
    if (lang === 'vi') for (const w of [...s]) s.add(unmarked(w)); // nam moi as năm mới
    phrased.set(lang, s);
  }
  return phrased.get(lang);
};
const skips = () => {
  if (!skipped.has(lang)) { const s = new Set(fold([kw('skip'), ...en('kw.skip')].join(' ')).trim().split(' ')); if (lang === 'vi') for (const w of [...s]) s.add(unmarked(w)); skipped.set(lang, s); }
  return skipped.get(lang);
};
const cut = (w) => {
  if (!cutters.has(lang)) { let s = null; try { s = new Intl.Segmenter(lang, { granularity: 'word' }); } catch { /* no word breaks here */ } cutters.set(lang, s); }
  const s = cutters.get(lang);
  return s ? [...s.segment(w)].filter((x) => x.isWordLike && !/^[\u3041-\u309f]$/.test(x.segment)).map((x) => x.segment) : [w]; // not a lone hiragana: a particle, or the end of a verb (撮り)
};
// A run the word breaker keeps whole and no recipe has (生日派对) is read as the longest pieces they do have, two
// characters or more (生日 + 派对); pieces it splits too far are put back together where the recipes have them whole
// (たのしい誕生日: 誕生 + 日 is 誕生日, birthday).
const pieces = (w, has) => { const out = []; for (let i = 0; i < w.length;) { let n = w.length - i; while (n >= 2 && !has(w.slice(i, i + n))) n--; if (n < 2) return [w]; out.push(w.slice(i, i + n)); i += n; } return out; };
const typed = (list) => {
  const has = (x) => list.some((r) => parts(r).some((h) => hit(h, x)));
  // Words people write apart that a recipe's own search words have as one phrase (marked +: +newyear, +añonuevo) are
  // read together, two or three at a time, before the short ones go: new year, año nuevo, nouvel an, albero di natale,
  // sun set, and christmas trees as the plural of +christmastree. Only those: everyday words must not run into others
  // (mi niño is not minino, a long is not along).
  const joined = (ys) => { const j = ys.join(''); return phrases().has(j) ? j : phrases().has(j.replace(/s$/, '')) ? j.replace(/s$/, '') : ''; };
  const together = (xs) => {
    const out = [];
    for (let i = 0; i < xs.length;) {
      let n = Math.min(3, xs.length - i);
      while (n > 1 && !joined(xs.slice(i, i + n))) n--;
      out.push(n > 1 ? joined(xs.slice(i, i + n)) : xs[i]); i += n;
    }
    return out;
  };
  const glue = (xs) => xs.reduce((out, x) => { const i = out.length - 1; if (i >= 0 && has(out[i] + x)) out[i] += x; else out.push(x); return out; }, []);
  // A Japanese word in hiragana that no recipe has (かわいい, cute; たのしい, fun) describes or links: it is left out
  // too, whole, not read as pieces other words share (たの, しい).
  const kana = (x) => /^[\u3041-\u309f]+$/.test(x) && !has(x);
  const split = (w) => { const xs = glue(cut(w)); return xs.length ? xs : [w]; }; // cut to nothing (ほし: ほ, し): read whole
  const ws = wordsOf(together(fold(S.q).trim().split(' ').filter(Boolean)).join(' '))
    .flatMap((w) => (NOSPACE.test(w) && !has(w) ? split(w).flatMap((x) => (NOSPACE.test(x) && !has(x) && !kana(x) ? pieces(x, has) : [x])) : [w]));
  const keep = ws.filter((w) => !skips().has(w) && !kana(w));
  return keep.length ? keep : ws;
};
// How many typed words each recipe has, and how well: a word in the name counts 3, in the note 2, elsewhere 1, and
// 3 more where it stands whole, not only as the start of a longer word ("kış", winter, before "kişi", person); a rare
// word ("nieta") counts for more than one found nearly everywhere ("foto"). raw holds the words as typed, unstemmed.
// Ties go to the recipe a word is most about: the more of its choices have the word, and the fewer others share their
// group, the more it is about it (شاطئ, beach, is a Coast word and a Landscape one: Blue Coast, on the coast and of a
// landscape only, before a recipe for the city, the coast and the mountains); then the everyday order, not the season's.
const tagWords = new Map();
const tagText = (k) => { const key = lang + '|' + k; if (!tagWords.has(key)) tagWords.set(key, fold([chipLabel(k), kw(k), ...en('c.' + k, 'kw.' + k)].join(' '))); return tagWords.get(key); };
const about = (r, w) => GROUPS.reduce((n, [g]) => n + (r[g] || []).filter((k) => k !== 'modern' && hit(tagText(k), w)).length / ((r[g] || []).length || 1), 0);
const scores = (list, ws, raw = ws) => {
  const P = new Map(list.map((r) => [r, parts(r)]));
  const df = ws.map((w) => list.filter((r) => P.get(r).some((h) => hit(h, w))).length || 1);
  // Korean and Chinese words count as whole too where the recipes' word lists have them between spaces (개, dog, before
  // 안개, fog; 小孩, kids, before 毛小孩, fur kids); Japanese and Thai, which never space words, do not.
  const whole = (hs, i) => (!NOSPACE.test(ws[i]) || /^[가-힯㐀-鿿]+$/.test(ws[i])) && hs.some((h) => (view(h, ws[i]) + ' ').includes(` ${ws[i]} `) || (view(h, raw[i]) + ' ').includes(` ${raw[i]} `));
  return list.map((r) => { const hs = P.get(r), [name, note, rest] = hs; let n = 0, score = 0, most = 0; ws.forEach((w, i) => { const v = hit(name, w) ? 3 : hit(note, w) ? 2 : hit(rest, w) ? 1 : 0; if (v) { n++; score += (v + (whole(hs, i) ? 3 : 0)) / df[i]; most += about(r, w); } }); return [r, n, score, most]; });
};

// Hebrew writes "the", "and", "in", "to", "from" as a letter in front of a word (הכלב, בגינה), as Arabic does "and",
// "with", "for" without the article (وكلب). A typed word no recipe has is tried without it.
const bares = (w) => {
  const out = /^[הובלמשכ]/u.test(w) ? [w.slice(1), ...(/^[הובלמשכ]{2}/u.test(w) ? [w.slice(2)] : [])] : /^[وبلفك]/u.test(w) ? [w.slice(1)] : [];
  return out.filter((x) => x.length > 2);
};
const particles = (list, ws) => ws.map((w) => {
  const has = (x) => list.some((r) => parts(r).some((h) => hit(h, x)));
  return has(w) ? w : bares(w).find(has) ?? w;
});
// A long word no recipe has may be two run together, as German, Dutch and Swedish write them ("Hundefoto",
// "verjaardagsfeest", or "birthdayparty" typed fast): it is read by its longest start the recipes do have, at least
// five letters ("hunde"), or four when they make a whole word (Swedish "hundbild": "hund").
const compound = (list, ws) => ws.map((w) => {
  const has = (x) => list.some((r) => parts(r).some((h) => hit(h, x))), word = (x) => list.some((r) => parts(r).some((h) => (h + ' ').includes(` ${x} `)));
  if (w.length < 7 || NOSPACE.test(w) || has(w)) return w; // seven letters once shortened (stem), eight as typed
  for (let n = w.length - 1; n >= 4; n--) if (n > 4 ? has(w.slice(0, n)) : word(w.slice(0, n))) return w.slice(0, n);
  return w;
});
// When nothing has any typed word, each is read as the nearest word the recipes do have: one letter wrong, missing,
// extra or swapped ("potrait", "birtday"), two in long words. Short words are left alone ("mouse" is not "house").
const slip = (a, b, k) => { // edit distance with swaps, or k + 1 once it is over k
  if (Math.abs(a.length - b.length) > k) return k + 1;
  let p2 = [], p = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) {
      c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1);
    }
    if (Math.min(...c) > k) return k + 1;
    p2 = p; p = c;
  }
  return p[b.length];
};
const respell = (list, ws) => {
  const vocab = [...new Set(list.flatMap((r) => parts(r).join(' ').split(' ')))].filter((v) => v.length > 4 && !NOSPACE.test(v));
  return ws.map((w) => {
    if (w.length < 5 || NOSPACE.test(w)) return w;
    const k = w.length > 7 ? 2 : 1;
    let best = w, bd = k + 1;
    for (const v of vocab) for (const n of [w.length - 1, w.length, w.length + 1]) { if (v.length >= n) { const x = slip(w, v.slice(0, n), k); if (x < bd) { bd = x; best = v; } } }
    return best;
  });
};

// ---- list, filters, tabs ------------------------------------------------
const matches = (r, f) => GROUPS.every(([g]) => !f[g].length || !r[g].length || (g === 'time' && r.anyLight) || r[g].some((k) => f[g].includes(k)));
// Best match first: a recipe tagged for a chosen chip beats one that works for any value,
// and a recipe with fewer tags in that group is the more specific match.
const score = (r, f) => GROUPS.reduce((n, [g]) => n + (r[g].some((k) => f[g].includes(k)) ? 10 - Math.min(r[g].length, 9) : 0), 0);
// A built-in recipe this phone cannot make at all (macro, Dual Capture, a Center Stage selfie) stays out of its list.
// A recipe made around a phone's own hardware lists only on phones that have it (its need flags), and so does one
// that is pointless without macro, Dual Capture or a Center Stage selfie.
// Portrait mode for pets on a phone whose Portrait mode works with people only (iPhone 16e) is left out too.
const can = (r, d) => (r.need || []).every((n) => NEED[n]?.(d)) && !(r.s.macro && !d.macro) && !(r.s.dual && !d.dual) && !(r.s.mode === 'Selfie' && !d.cs)
  && !(d.ppl && r.s.mode === 'Portrait' && !r.subject.some((k) => k === 'people' || k === 'kids'));
const special = (r) => !!r.need?.length; // "Made for my iPhone"
// Saved: your own recipes, then the starred ones. No filters there.
// In season, the recipes made for the time of year come first: autumn leaves from mid-September to November in the
// north and mid-March to May in the south (from about 31° north or south: not in the tropics or the deserts of Arabia
// and Egypt, where leaves do not turn), festive lights from mid-October to early January everywhere (Diwali,
// Christmas, Hanukkah, New Year). The time zone tells the hemisphere.
const SEASONS = { 'autumn-leaves': (md, lat) => Math.abs(lat) >= 31 && (lat > 0 ? md >= 915 && md <= 1130 : md >= 315 && md <= 531), 'festive-lights': (md) => md >= 1015 || md <= 110 };
const SEASON = (() => { const d = new Date(), md = (d.getMonth() + 1) * 100 + d.getDate(), [lat] = TZ[Intl.DateTimeFormat().resolvedOptions().timeZone] || [35]; return Object.keys(SEASONS).filter((id) => SEASONS[id](md, lat)); })();
// The list starts with those, then the everyday recipes, then the rest as written; choices and search re-sort from there.
const everyday = (r) => (r.mine ? 0 : EVERYDAY.indexOf(r.id) + 1 || 1e3 + RECIPES.indexOf(r));
const rank = (r) => SEASON.indexOf(r.id) + 1 || SEASON.length + everyday(r);
const ORDERED = [...RECIPES].sort((a, b) => rank(a) - rank(b));
// Saved: your own recipes (newest first), then the saved ones, the most recently saved first.
const savedFirst = () => [...S.saved].reverse().map((id) => RECIPES.find((r) => r.id === id)).filter(Boolean);
const pool = () => (S.tab === 'saved' ? [...S.mine, ...savedFirst()] : [...S.mine, ...ORDERED.filter((r) => can(r, device()))]);

function card(r0, d) {
  const r = tr(r0), { s } = adapt(r, d);
  const tag = r.mine ? t('mine.tag') : s.mode !== 'Photo' ? modeName(s.mode) : '';
  return `<article class="card" data-id="${esc(r.id)}">
<div class="ch"><h2><button type="button" class="open">${esc(r.name)}</button></h2>${S.saved.has(r.id) || tag ? `<span class="meta">${S.saved.has(r.id) ? `<span class="star" role="img" aria-label="${esc(t('saved.aria'))}">${icon('star')}</span>` : ''}${tag ? `<span class="tag">${esc(tag)}</span>` : ''}${r.mine ? `<button type="button" class="link edit" data-edit aria-label="${esc(t('edit'))}: ${esc(r.name)}">${esc(t('edit'))}</button>` : ''}</span>` : ''}</div>
${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
</article>`;
}

function filters(base) {
  const chip = (g, k) => {
    // Under Now only Now is pressed (one tap, one choice); the light it found is ringed, and tapping it makes it the choice.
    const lit = g === 'time' && !!S.now && S.f.time.includes(k), on = S.f[g].includes(k) && !lit;
    const zero = !on && !lit && !base.some((r) => matches(r, { ...S.f, [g]: [k] }) && (!S.special || special(r)));
    return `<button type="button" class="chip${zero ? ' z' : ''}${lit ? ' lit' : ''}" data-g="${g}" data-k="${k}" aria-pressed="${on}"${zero ? ' aria-disabled="true"' : ''}>${esc(chipLabel(k))}</button>`;
  };
  // First choice: the recipes made around this phone's own hardware (shown only when it has some).
  const mine = base.filter(special), zero = !S.special && !mine.some((r) => matches(r, S.f));
  const sp = mine.length >= 3 ? `<button type="button" class="chip special${zero ? ' z' : ''}" data-special aria-pressed="${!!S.special}"${zero ? ' aria-disabled="true"' : ''}>${icon('phone')}${esc(t('c.special'))}</button>` : '';
  return `<h2 class="ask" id="ask-what">${esc(t('q.what'))}</h2><div class="chips" role="group" aria-labelledby="ask-what">${WHAT.map((k) => chip('subject', k)).join('')}${sp}</div>
<h2 class="ask" id="ask-when">${esc(t('q.when'))}</h2><div class="chips" role="group" aria-labelledby="ask-when"><button type="button" class="chip now" data-now aria-pressed="${!!S.now}">${icon('now')}${esc(t('now'))}</button>${WHEN.map((k) => chip('time', k)).join('')}</div>
`;
}

let shown = ''; // the list as last rendered
function render() {
  fitRail(); // the phone may have changed
  const d = device(), home = S.tab === 'recipes', base = pool();
  document.body.dataset.view = S.tab; // Saved hides the questions; Settings swaps the list for the settings page
  // The questions are rebuilt on every change; keep keyboard focus on the chip that was used.
  const fl = $('#filters'), was = document.activeElement?.closest?.('#filters .chip');
  const key = was && (was.dataset.now != null ? '[data-now]' : was.dataset.special != null ? '[data-special]' : `[data-k="${was.dataset.k}"]`);
  fl.innerHTML = home && !S.q ? filters(base) : '';
  const sunNow = home && !S.q && S.now ? sunText() : ''; // a live line that stays in the page, so VoiceOver hears it change
  if ($('#sun').textContent !== sunNow) $('#sun').textContent = sunNow;
  if (key) fl.querySelector(key)?.focus({ preventScroll: true });
  const any = home && (GROUPS.some(([g]) => S.f[g].length) || S.now || S.special);
  let hits = home ? base.filter((r) => matches(r, S.f) && (!S.special || special(r))) : S.tab === 'work' ? [] : base;
  if (home && GROUPS.some(([g]) => S.f[g].length)) hits.sort((a, b) => score(b, S.f) - score(a, S.f));
  // Searching: recipes with every typed word, or when none has them all ("kids playing"), those with any of the
  // words; the most words matched first, then matches in the name before the note before the rest.
  let near = false, close = [];
  if (home && S.q) {
    const raw = typed(hits);
    const typedWs = particles(hits, raw.map(stem));
    let ws = compound(hits, typedWs), scored = scores(hits, ws, raw).filter(([, c]) => c > 0 || !ws.length);
    near = ws.some((w, i) => w !== typedWs[i]) && scored.length > 0; // a word read as part of itself
    if (!scored.length && ws.length) { ws = respell(hits, ws); scored = scores(hits, ws).filter(([, c]) => c > 0); near = scored.length > 0; }
    const full = scored.filter(([, c]) => c === ws.length), by = (a, b) => b[1] - a[1] || b[2] - a[2] || b[3] - a[3] || everyday(a[0]) - everyday(b[0]);
    if (!full.length && scored.length) near = true; // none has every word ("family dinner"): the line says these come close
    // With three or more words, the recipes missing just one follow under "These come close" ("birthday party at
    // home": the birthday recipe has no "home"), if they have the rarest of the words, which says most what to
    // photograph; when none has every word, those with the most of them.
    if (full.length && ws.length > 2) {
      const has = (r, w) => parts(r).some((h) => hit(h, w)), df = ws.map((w) => hits.filter((r) => has(r, w)).length), rare = Math.min(...df);
      close = scored.filter(([r, c]) => c === ws.length - 1 && ws.every((w, i) => df[i] > rare || has(r, w))).sort(by).map(([r]) => r);
    }
    hits = (full.length ? full : scored).sort(by).map(([r]) => r);
  }
  $('#count').textContent = home ? t('count', { n: hits.length }) : ''; // the recipes with every word; those that come close follow their line
  if (near) $('#count').insertAdjacentHTML('beforeend', `<span class="sr"> ${esc(t('search.near'))}</span>`); // VoiceOver hears the line too
  $('#count').classList.toggle('none', !hits.length); // the message below says it; VoiceOver still hears the count
  session.set('choice', GROUPS.some(([g]) => S.f[g].length) || S.special || S.now ? { f: S.f, special: S.special, now: S.now } : null);
  $('#clear').hidden = !any;
  // The list is rebuilt only when what it shows changes: while typing, "sunse" and "sunset" find the same recipes.
  // One "These come close" line: none for the near matches when the whole list already is.
  const html = (near ? `<p class="near">${esc(t('search.near'))}</p>` : '') + hits.map((r) => card(r, d)).join('')
    + (close.length ? (near ? '' : `<p class="near">${esc(t('search.close'))}</p>`) + close.map((r) => card(r, d)).join('') : '') || (S.tab === 'work' ? '' : `<p class="empty">${esc(t(!home ? 'empty.saved' : S.q ? 'empty.all' : 'empty.choice'))}</p>`);
  if (html !== shown) { $('#list').innerHTML = shown = html; fitCards(); }
  document.querySelectorAll('.tabs [data-tab]').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === S.tab ? 'page' : 'false'));
  renderWork();
  // The phone named in the header line and in Settings.
  const [a, b = ''] = t('lede', { phone: '\u0001' }).split('\u0001');
  // A particle written against the name (Korean 에, Japanese 向けの) stays on its line.
  $('#lede').innerHTML = `${esc(a)}<button type="button" class="phone" data-phone aria-haspopup="dialog">${esc(d.name)}${icon('down')}</button>${/^\S/.test(b) ? '\u2060' : ''}${esc(b)}`;
  $('#phone-name').textContent = SEEN.id && S.dev === SEEN.id ? t('phone.auto', { phone: d.name }) : d.name;
  $('#phone-why').textContent = t(SEEN.ids.length && !SEEN.ids.includes(S.dev) ? 'phone.not' : 'phone.why', { dev: d.name }); // a model this screen cannot be
}

$('#filters').addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  if (b.classList.contains('z')) return toast(t(b.dataset.special != null ? 'empty.special' : 'empty.choiceOne', { what: b.textContent.trim() })); // a dimmed choice would show no recipe: say which
  if (b.dataset.special != null) { S.special = S.special ? 0 : 1; unsearch(); render(); return showResults(); }
  if (b.dataset.now != null) {
    unsearch();
    if (!S.now) return now().then(showResults);
    S.now = 0; S.f.time = []; // Now again turns it off
    return render();
  }
  // One choice per group: a new chip replaces the old one; the same chip again clears the group.
  const { g, k } = b.dataset;
  S.f[g] = S.f[g][0] === k && !b.classList.contains('lit') ? [] : [k]; // the light Now found becomes the choice
  if (g === 'time') S.now = 0;
  unsearch();
  render();
  showResults();
});
// Skip to the recipes: from the keyboard's first stop to the first recipe, brought to the middle of the screen, clear
// of the navigation bar (the search field when no recipe is listed).
$('#skip').addEventListener('click', () => {
  const b = $('#list .card .open') || $('#q');
  b.focus({ preventScroll: true }); b.closest('.card')?.scrollIntoView({ block: 'center' });
});
// The last action wins: typing searches every recipe, so it clears the choices; a choice clears the search.
const unsearch = () => { if (S.q) { S.q = ''; $('#q').value = ''; } };
$('#q').addEventListener('input', (e) => {
  const was = S.q;
  S.q = e.target.value.trim();
  if (S.q) { S.f = noFilter(); S.now = 0; S.special = 0; }
  render();
  if (S.q && !was && e.target.getBoundingClientRect().top > 60) e.target.scrollIntoView({ block: 'start' });
});
// The keyboard's Search key closes the keyboard, so the recipes it found are not hidden behind it (not while a
// Japanese or Chinese keyboard is still composing the word, where Enter confirms it).
$('#q').addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.target.blur(); } });
// After a choice, bring the count into view when it sits below the screen (large text, small phone).
const showResults = () => {
  const el = $('#list').firstElementChild, bar = $('.bar').getBoundingClientRect(), first = el?.getBoundingClientRect(), n = $('.tabs').getBoundingClientRect();
  const limit = (n.height && !RAIL() ? n.top : innerHeight) - 12; // 12 pt above the floating capsule (at the bottom unless it is the Duo's column)
  const h = el?.querySelector('h2'), line = h ? h.getBoundingClientRect().top + parseFloat(getComputedStyle(h).lineHeight) + 8 : 0;
  const want = !first ? bar.bottom : el.classList.contains('empty') ? first.bottom - parseFloat(getComputedStyle(el).paddingBottom)
    : Math.min(first.bottom, Math.max(first.top + 72, line)); // the whole "no match" message, or the first result's first lines
  const by = Math.min(want - limit, bar.top - 8); // never scroll the count off the top
  if (by > 0) scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};
$('#clear').addEventListener('click', () => { S.f = noFilter(); S.now = 0; S.special = 0; render(); $('#filters .chip')?.focus({ preventScroll: true }); }); // Clear itself goes
$('#list').addEventListener('click', (e) => {
  const c = e.target.closest('.card[data-id]');
  if (!c) return;
  if (e.target.closest('[data-edit]')) { S.open = c.dataset.id; edit(find(c.dataset.id), false, 'card', () => c.isConnected && c.querySelector('[data-edit]').focus({ preventScroll: true })); } else open(c.dataset.id);
});
// Saved: a new recipe of your own, from scratch.
$('#saved-bar').addEventListener('click', (e) => { if (e.target.closest('[data-new]')) edit(blank(), false, '', () => $('[data-new]').focus({ preventScroll: true })); });
$('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) { S.tab = b.dataset.tab; render(); scrollTo(0, 0); fitSearch(); fitBars(); }
});

// ---- static text, language, appearance ----------------------------------
// Elements marked data-t (text), data-t-ph (placeholder) and data-t-aria (label) take their words from the string table.
function applyStatic() {
  document.querySelectorAll('[data-t]').forEach((el) => (el.textContent = t(el.dataset.t)));
  document.querySelectorAll('[data-t-ph]').forEach((el) => (el.placeholder = t(el.dataset.tPh)));
  document.querySelectorAll('[data-t-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.tAria)));
  $('#ver').textContent = t('version', { v: VERSION });
  pick.innerHTML = langOptions();
  mirror(pick);
  fitSearch(); fitBars();
}
// Language: Automatic follows the phone (Settings › General › Language & Region); a choice in Settings overrides it.
const pick = $('#lang');
const chosen = () => { const v = store.get('lang', 'auto'); return LANGS[v] ? v : detectLang(); };
// The Language menu, in Settings and in Pay and hours: Automatic (showing what it resolves to), then every language by its own name.
const langOptions = () => {
  const mode = store.get('lang', 'auto'), cur = LANGS[mode] ? mode : 'auto';
  return `<option value="auto"${cur === 'auto' ? ' selected' : ''}>${esc(t('lang.auto'))} · ${esc(LANGS[detectLang()])}</option>`
    + Object.entries(LANGS).sort(([, x], [, y]) => x.localeCompare(y, 'en')).map(([c, n]) => `<option value="${c}" lang="${c}"${c === cur ? ' selected' : ''}>${esc(n)}</option>`).join('');
};
const chooseLang = (v) => { store.set('lang', v); useLang(chosen()); };
async function useLang(l) {
  if (!(await loadLang(l))) l = 'en'; // offline before the pack was ever loaded: English
  setLang(l); applyStatic(); render();
  if (sheet.open) open(S.open);
  if (phones.open) choosePhone();
  if (wset.open) openWorkSet(null, 'lang'); // its own language menu keeps the focus
}
pick.addEventListener('change', () => { mirror(pick); chooseLang(pick.value); });
// The search hint gives example words while they fit; otherwise "Search recipes", or just "Search", which at the
// very largest sizes ends in "…" as on iPhone (never a cut letter).
function fitSearch() {
  const q = $('#q');
  if (!q.offsetParent) return; // measured when Recipes shows
  const cs = getComputedStyle(q), c = document.createElement('canvas').getContext('2d');
  c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const room = q.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const fits = (x) => c.measureText(x).width + parseFloat(cs.fontSize) / 4 <= room; // a little slack for rounding
  let hint = ['search.ph', 'search', 'search.short'].map((k) => t(k)).find(fits);
  if (!hint) {
    const g = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t('search.short'))].map((x) => x.segment);
    while (g.length > 1 && !fits(g.join('').trimEnd() + '…')) g.pop();
    hint = g.join('').trimEnd() + '…';
  }
  q.placeholder = hint;
}
addEventListener('resize', fitSearch);
addEventListener('languagechange', () => useLang(chosen()));

// ---- Settings › Text Size: Apple's Dynamic Type --------------------------
// Point sizes per size category (xSmall, Small, Medium, Large = Apple's standard, xLarge, xxLarge, xxxLarge, then the
// five Larger Accessibility Sizes) for the text styles Destello uses: Large Title, Title 1, Title 2, Title 3, Headline,
// Body, Callout, Subheadline, Footnote, Caption 1, Caption 2 (Apple Human Interface Guidelines, Dynamic Type sizes).
const TYPE = [
  [31, 25, 19, 17, 14, 14, 13, 12, 12, 11, 11], [32, 26, 20, 18, 15, 15, 14, 13, 12, 11, 11], [33, 27, 21, 19, 16, 16, 15, 14, 12, 11, 11],
  [34, 28, 22, 20, 17, 17, 16, 15, 13, 12, 11], [36, 30, 24, 22, 19, 19, 18, 17, 15, 14, 13], [38, 32, 26, 24, 21, 21, 20, 19, 17, 16, 15],
  [40, 34, 28, 26, 23, 23, 22, 21, 19, 18, 17], [44, 38, 34, 31, 28, 28, 26, 25, 23, 22, 20], [48, 43, 39, 37, 33, 33, 32, 30, 27, 26, 24],
  [52, 48, 44, 43, 40, 40, 38, 36, 33, 32, 29], [56, 53, 50, 49, 47, 47, 44, 42, 38, 37, 34], [60, 58, 56, 55, 53, 53, 51, 49, 44, 43, 40],
];
const STYLE_VARS = ['lt', 't1', 't2', 't3', 'hl', 'body', 'co', 'sh', 'fn', 'c1', 'c2'];
// What the iPhone's own Text Size control shows for each size, against Apple's standard (Large).
const PCT = [80, 85, 90, 100, 110, 120, 135, 160, 190, 235, 275, 310];
const START = 4; // Destello starts one size above Apple's standard (xLarge)
// The iPhone's own Text Size, read from Safari's Dynamic Type body font (no such font elsewhere: 17 pt, Apple's standard).
function phoneSize() {
  const el = document.createElement('i');
  el.style.cssText = 'position:absolute;visibility:hidden;font-size:17px;font:-apple-system-body';
  document.body.append(el);
  const px = parseFloat(getComputedStyle(el).fontSize);
  el.remove();
  return TYPE.reduce((best, row, i) => (Math.abs(row[5] - px) < Math.abs(TYPE[best][5] - px) ? i : best), 0);
}
// Until a size is chosen here, Destello follows the iPhone's Text Size, but never smaller than xLarge.
const sizeNow = () => { const v = store.get('size'); return Number.isInteger(v) && TYPE[v] ? v : Math.max(START, phoneSize()); };
const sizeIn = $('#size'), largerIn = $('#larger'), boldIn = $('#bold');
function applySize() {
  const i = sizeNow(), row = TYPE[i], root = document.documentElement, ax = i > 6 || !!store.get('ax', false);
  STYLE_VARS.forEach((v, k) => root.style.setProperty('--t-' + v, row[k] + 'px'));
  root.classList.toggle('ax', i > 6);
  root.classList.toggle('bold', !!store.get('bold', !!NATIVE?.bold)); // the App Store app starts bold when the iPhone's Bold Text is on
  // The slider shows Apple's seven sizes, or all twelve with Larger Accessibility Sizes on; the readout is the size
  // against Apple's standard, as the iPhone's own Text Size control shows it.
  largerIn.checked = ax; sizeIn.max = ax ? 11 : 6; sizeIn.value = i;
  const pct = PCT[i] + '%';
  $('#size-out').textContent = pct;
  sizeIn.setAttribute('aria-valuetext', pct);
  boldIn.checked = root.classList.contains('bold');
  fitSearch(); fitBars();
}
// Large titles take Apple's Large Title size but never split a word: a word too long for the line shrinks the title
// until it fits, as iOS does with large titles.
function fitTitles() {
  const c = document.createElement('canvas').getContext('2d');
  document.querySelectorAll('.top h1, .page, .sh h2').forEach((h) => {
    h.style.fontSize = '';
    if (!h.offsetParent) return; // measured when its screen shows
    const cs = getComputedStyle(h), px = parseFloat(cs.fontSize);
    c.font = `${cs.fontWeight} ${px}px ${cs.fontFamily}`;
    const words = h.textContent.trim().split(/[\s\u00a0]+|(?<=-)/).filter((w) => !/[\u0e00-\u0e7f\u3040-\u30ff\u3400-\u9fff]/.test(w));
    const widest = Math.max(0, ...words.map((w) => c.measureText(w).width));
    if (widest > h.clientWidth) h.style.fontSize = Math.floor((px * h.clientWidth) / widest) + 'px';
  });
}
// A tag stays beside its card's title only while the title's longest word still fits next to it; otherwise it goes
// under the title, so no word is split (long Greek or German words at the larger sizes).
function fitCards() {
  const cards = [...document.querySelectorAll('#list .ch')].filter((ch) => ch.querySelector('.meta'));
  if (!cards.length || !cards[0].offsetParent) return;
  // Every card is measured before any changes, so the page is laid out once, not once per card.
  const c = document.createElement('canvas').getContext('2d'), cs = getComputedStyle(cards[0].querySelector('h2 button'));
  c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const gap = parseFloat(getComputedStyle(cards[0]).columnGap);
  const wide = cards.map((ch) => Math.max(...ch.querySelector('h2').textContent.trim().split(/[\s\u00a0]+|(?<=-)/).map((w) => c.measureText(w).width)) > ch.clientWidth - ch.querySelector('.meta').offsetWidth - gap);
  cards.forEach((ch, i) => ch.classList.toggle('stack', wide[i]));
}
// iPhone Duo: on the outer display and on the inner display held wide (or half of it, beside another app), the
// navigation is a column at the right edge, as in the Duo's own apps; open and tall, it stays at the bottom.
function RAIL() { return document.documentElement.classList.contains('rail'); }
// The column follows the iPhone when it is known, so a Duo chosen for a friend keeps this iPhone's bar at the bottom.
function fitRail() { document.documentElement.classList.toggle('rail', (SEEN.ids.length ? SEEN.id === 'duo' : S.dev === 'duo') && (innerWidth > innerHeight || (innerWidth >= 400 && innerWidth < 560))); }
// Navigation labels stay on one line: smaller type when one would not fit (at the accessibility sizes, smaller again if
// it still does not: Greek and Russian Saved on a 375-point screen); Appearance stacks when a choice would not fit.
function fitBars() {
  fitRail(); fitTitles(); fitCards();
  // A label is cut as soon as its text is a fraction of a pixel wider than its box, so the text is measured as a range,
  // not in whole pixels, and every label is measured bold, like the current one, so the size holds from tab to tab.
  const tabs = $('.tabs'), seg = $('.seg'), spans = () => [...tabs.querySelectorAll('span')];
  const wide = (x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect().width; };
  const over = () => spans().some((x) => wide(x) > x.getBoundingClientRect().width + 0.01);
  tabs.classList.remove('tight', 'tighter', 'squeeze'); tabs.classList.add('measure');
  spans().forEach((x) => (x.style.fontSize = ''));
  if (over()) tabs.classList.add('tight');
  if (over() && document.documentElement.classList.contains('ax')) tabs.classList.add('tighter');
  // Four labels at 375 points, or the Duo's narrow column: the longest label (Einstellungen, Αποθηκευμένα) sets the
  // size, measured again after each step, since a fallback font (Telugu, Tamil) does not always shrink evenly; never
  // under 10 px (the size of an iOS tab bar's labels), with the letters drawn a little closer if it must.
  for (let i = 0; i < 5 && over(); i++) {
    const k = Math.min(...spans().map((x) => x.getBoundingClientRect().width / wide(x)));
    const px = Math.max(10, Math.floor(parseFloat(getComputedStyle(spans()[0]).fontSize) * Math.min(k, 0.97) * 10) / 10);
    spans().forEach((x) => (x.style.fontSize = px + 'px'));
  }
  if (over()) tabs.classList.add('squeeze');
  tabs.classList.remove('measure');
  if (!seg.offsetParent) return; // measured when Settings shows
  seg.classList.remove('stack');
  if ([...seg.children].some((b) => b.scrollWidth > b.clientWidth + 1)) seg.classList.add('stack');
}
addEventListener('resize', fitBars);
sizeIn.addEventListener('input', () => {
  const pct = PCT[+sizeIn.value] + '%';
  $('#size-out').textContent = pct;
  sizeIn.setAttribute('aria-valuetext', pct);
});
sizeIn.addEventListener('change', () => {
  const y = sizeIn.getBoundingClientRect().top;
  if (+sizeIn.max === 11) store.set('ax', true); // the twelve-step scale stays while the switch shows on, as on iPhone
  store.set('size', +sizeIn.value); applySize();
  scrollBy(0, sizeIn.getBoundingClientRect().top - y); // keep the slider where it was
});
largerIn.addEventListener('change', () => {
  store.set('ax', largerIn.checked);
  if (!largerIn.checked && sizeNow() > 6) store.set('size', 6); // back to the largest standard size
  applySize();
});
boldIn.addEventListener('change', () => { store.set('bold', boldIn.checked); applySize(); });
// The App Store app also follows the iPhone's Reduce Transparency (solid bars and sheets), Button Shapes (text buttons
// underlined) and On/Off Labels (switches marked | and O), which WebKit does not report to the page.
const display = () => ['solid', 'shapes', 'labels'].forEach((k) => document.documentElement.classList.toggle(k, !!NATIVE?.[k]));
display();
addEventListener('destellodisplay', () => { applySize(); display(); }); // one of them changed in the iPhone's Settings
// The iPhone's Text Size may change while Destello is in the background.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && store.get('size') == null) applySize(); });
applySize();

// Appearance (Settings): System follows the phone; Light or Dark override it. Remembered on this device.
const LOOKS = ['system', 'light', 'dark'];
function setLook(v) {
  if (!LOOKS.includes(v)) v = 'system';
  const root = document.documentElement;
  if (v === 'system') root.removeAttribute('data-appearance'); else root.setAttribute('data-appearance', v);
  document.querySelectorAll('[data-look]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.look === v));
  store.set('look', v);
  if (NATIVE) shell('look', v);
  // The installed app's status bar follows the choice.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.content = v === 'dark' || (v === 'system' && m.media.includes('dark')) ? '#0b0c0f' : '#f2f3f5';
  });
}
$('.seg').addEventListener('click', (e) => { const b = e.target.closest('[data-look]'); if (b) setLook(b.dataset.look); });
setLook(store.get('look', 'system'));

// ---- Work: the day's pay, counted by the second --------------------------
// What the person earns as the workday goes by, from the pay and hours set in Pay and hours (src/pay.js does the
// arithmetic): the day's state, a countdown to the end, the amount so far to two decimals more than the currency
// has, the rate per second, when the day's pay reaches its next round amount, the hours' progress and the month so far.
// The screen is built once per change of what it is built from; each second only the numbers change, written in place,
// so the focus, VoiceOver's place and the layout stay put.
const WORK = { cfg: safeWork(store.get('work')), timer: 0, key: '', sig: '', pct: -1 };
const saveWork = () => { store.set('work', WORK.cfg); };
// The currency: chosen by hand, or the one that goes with the language.
const curOf = () => WORK.cfg.cur || CUR_FOR[lang] || 'USD';
const fmts = new Map();
const fmt = (key, make) => { const k = lang + '|' + key; if (!fmts.has(k)) fmts.set(k, make()); return fmts.get(k); };
// Money in the app language with Latin digits and the currency's short sign (¥, $, ₹), to its own decimals, plus
// `extra` for the ticking amounts. A currency this browser does not know is shown as a plain number.
const moneyFmt = (extra) => fmt(`money|${curOf()}|${extra}`, () => {
  try {
    const base = { style: 'currency', currency: curOf(), currencyDisplay: 'narrowSymbol', numberingSystem: 'latn' }, d = new Intl.NumberFormat(lang, base).resolvedOptions().maximumFractionDigits + extra;
    return new Intl.NumberFormat(lang, { ...base, minimumFractionDigits: d, maximumFractionDigits: d });
  } catch { return new Intl.NumberFormat(lang, { numberingSystem: 'latn', minimumFractionDigits: 2 + extra, maximumFractionDigits: 2 + extra }); }
});
const money = (v, extra = 0) => moneyFmt(extra).format(v);
// A round amount (¥100, ₹5,000) without decimals it does not need.
const moneyRound = (v) => (Number.isInteger(v) ? fmt('money0|' + curOf(), () => { try { return new Intl.NumberFormat(lang, { style: 'currency', currency: curOf(), currencyDisplay: 'narrowSymbol', numberingSystem: 'latn', minimumFractionDigits: 0 }); } catch { return new Intl.NumberFormat(lang, { numberingSystem: 'latn' }); } }).format(v) : money(v));
const moneySign = () => { try { return moneyFmt(0).formatToParts(0).find((p) => p.type === 'currency')?.value || curOf(); } catch { return curOf(); } };
// Hours, minutes and seconds in the language's own short units (2 hr 54 min 24 sec; 2 Std. 54 Min. 24 Sek.; 2小时54分钟24秒),
// each number kept with its unit; a long duration wraps between them.
const unit = (n, u, o = {}) => fmt(`unit|${u}|${JSON.stringify(o)}`, () => new Intl.NumberFormat(lang, { style: 'unit', unit: u, unitDisplay: 'short', numberingSystem: 'latn', maximumFractionDigits: 0, ...o })).format(n).replace(/\s/g, ' ');
const dur = (s, secs = true) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return [h && unit(h, 'hour'), (h || m) && unit(m, 'minute'), (secs || (!h && !m)) && unit(s % 60, 'second')].filter(Boolean).join(' '); };
const hrs = (h) => unit(h, 'hour', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateLine = (at) => fmt('date', () => new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', numberingSystem: 'latn' })).format(at);
const whenNext = (d) => d.toLocaleString(lang, { weekday: 'long', hour: 'numeric', minute: '2-digit', hourCycle: H, numberingSystem: 'latn' }).replace(/\s/g, ' ');
const weekday = (d, w = 'short') => fmt('weekday|' + w, () => new Intl.DateTimeFormat(lang, { weekday: w })).format(new Date(2026, 10, 1 + d)); // 1 November 2026 is a Sunday
// The week starts on the day it starts in the language's country (Sunday in the US, Saturday in Arabic, else Monday).
const firstDay = () => { try { const L = new Intl.Locale(lang), w = L.getWeekInfo?.() ?? L.weekInfo; return w ? w.firstDay % 7 : 1; } catch { return 1; } };
// The line about the next round amount the day's pay reaches.
const fun = (st) => { const m = milestone(st); return !m ? '' : m.done ? t('w.full', { v: money(m.amount) }) : t('w.in', { t: dur(m.seconds, false), v: moneyRound(m.amount) }); };
// A number is one line that never breaks inside: too wide for its card at a large text size, it shrinks (never under
// six tenths of the Body size), measured only when its length or its room changes, so a ticking amount costs nothing.
// Its box is clipped (.fit), so a wide number can never widen the page, as it would on a phone.
const fitLine = (el) => {
  const room = el.clientWidth;
  if (el.dataset.len === String(el.textContent.length) && el.dataset.w === String(room)) return;
  el.dataset.len = el.textContent.length; el.dataset.w = room;
  el.style.fontSize = '';
  const px = parseFloat(getComputedStyle(el).fontSize), floor = Math.max(17, parseFloat(getComputedStyle(document.body).fontSize) * 0.6);
  if (el.scrollWidth > el.clientWidth + 1) el.style.fontSize = Math.max(floor, Math.floor(((px * el.clientWidth) / el.scrollWidth) * 10) / 10) + 'px';
};
const fitAmounts = () => document.querySelectorAll('#work-body .fit').forEach((el) => { delete el.dataset.w; fitLine(el); });
addEventListener('resize', fitAmounts);
const stopTick = () => { clearInterval(WORK.timer); clearTimeout(WORK.timer); WORK.timer = 0; };
// Once a second, on the second, while the Work screen is on the screen.
const startTick = () => { stopTick(); WORK.timer = setTimeout(() => { tickWork(); WORK.timer = setInterval(tickWork, 1000); }, 1000 - (Date.now() % 1000)); };
const timeAt = (hmStr) => { const [h, m] = hmStr.split(':').map(Number); return new Date(2026, 0, 1, h, m); };
function renderWork() {
  const body = $('#work-body'), c = WORK.cfg;
  if (c.off && !sameDay(new Date(c.off), new Date())) { c.off = 0; saveWork(); } // stopped on an earlier day: counting again
  // What is set, in a line: the Pay and hours row in Settings and at the foot of the Work screen.
  const sum = c.pay == null ? t('w.none') : `${t('w.per.' + c.per)} ${money(c.pay)} · ${hm(timeAt(c.start))}–${hm(timeAt(c.end))}`;
  document.querySelectorAll('.work-sum').forEach((el) => { el.textContent = sum; });
  if (S.tab !== 'work') return stopTick();
  // Built again only when what it is built from changed (the language, the pay or the hours), so the focus and
  // VoiceOver's place stay through every other render; otherwise just brought up to the second.
  const sig = [lang, c.pay, c.per, c.cur, c.start, c.end, c.brk, c.brkMin, c.days.join('')].join('|');
  if (sig === WORK.sig && body.firstElementChild) { if (c.pay != null) { tickWork(); startTick(); } return; }
  WORK.sig = sig;
  if (c.pay == null) { // first use
    stopTick();
    body.innerHTML = `<div class="w-start card"><h3>${esc(t('w.title'))}</h3><p>${esc(t('w.about'))}</p><div class="acts"><button type="button" class="btn pri" data-work-set aria-haspopup="dialog">${esc(t('w.setup'))}</button></div></div>`;
    return;
  }
  body.innerHTML = `<section class="w-hero card" aria-labelledby="w-today"><p class="w-date"></p><p class="w-state" aria-live="polite"></p><p class="w-left"></p>
<h3 id="w-today" class="w-label">${esc(t('w.today'))}</h3><p class="w-amount fit"></p><p class="w-rate"></p><p class="w-fun"></p>
<div class="acts"><button type="button" id="w-toggle" class="btn"></button></div></section>
<section class="w-card card" aria-labelledby="w-hours-h"><div class="w-ch"><h3 id="w-hours-h">${esc(t('w.hours'))}</h3><span class="w-pct fit" aria-hidden="true"></span></div><progress class="w-bar" max="100" value="0" aria-labelledby="w-hours-h"></progress><p class="w-worked"></p></section>
<section class="w-card card" aria-labelledby="w-month-h"><div class="w-ch"><h3 id="w-month-h">${esc(t('w.month'))}</h3><span class="w-sum fit"></span></div><p class="hint">${esc(t('w.monthNote'))}</p>
<dl class="w-rows"><div><dt>${esc(t('w.hourly'))}</dt><dd class="w-hourly fit"></dd></div><div><dt>${esc(t('w.dayPay'))}</dt><dd class="w-day fit"></dd></div><div><dt>${esc(t('w.monthPay'))}</dt><dd class="w-monthfull fit"></dd></div></dl></section>
<button type="button" class="pick w-pick" data-work-set aria-haspopup="dialog"><span><span class="w-pick-h">${esc(t('w.settings'))}</span><span class="work-sum w-pick-v">${esc(sum)}</span></span></button>`;
  WORK.key = ''; WORK.pct = -1; // the new bar starts empty
  tickWork();
  startTick();
}
function tickWork() {
  const body = $('#work-body'), hero = body.querySelector('.w-hero');
  if (!hero || document.visibilityState === 'hidden') return;
  const c = WORK.cfg;
  if (c.off && !sameDay(new Date(c.off), new Date())) { c.off = 0; saveWork(); } // midnight passed with the screen open
  const st = status(c);
  const set = (sel, v) => { const el = body.querySelector(sel); if (el.textContent === v) return; el.textContent = v; if (el.classList.contains('fit')) fitLine(el); };
  const key = [st.state, st.frozen, st.at.getDate(), lang, c.cur].join();
  if (key !== WORK.key) { // the day's state changed (or the screen was just built): the lines that depend on it
    WORK.key = key;
    hero.classList.toggle('off', st.frozen);
    set('.w-date', dateLine(st.at));
    set('.w-state', st.frozen ? t('w.paused') : t('w.' + st.state));
    const b = $('#w-toggle'); b.textContent = t(st.frozen ? 'w.start' : 'w.stop'); b.classList.toggle('pri', st.frozen); // Start is the one dark button
    set('.w-hourly', money(st.hourly)); set('.w-day', money(st.dayPay)); set('.w-monthfull', money(st.monthFull));
  }
  set('.w-left', st.frozen ? t('w.stoppedAt', { t: hm(st.at) }) : st.state === 'working' ? t('w.untilEnd', { t: dur(st.left) }) : st.state === 'lunch' ? t('w.backAt', { t: hm(st.lunchEnd) })
    : st.state === 'before' ? t('w.untilStart', { t: dur(st.untilStart) }) : st.next ? t('w.next', { d: whenNext(st.next) }) : '');
  set('.w-amount', money(st.earned, 2));
  set('.w-rate', t('w.rate', { v: money(st.perSecond, 2) }));
  set('.w-fun', fun(st));
  // The bar moves a tenth of a percent at a time, so VoiceOver resting on it is not told every second.
  const pct = Math.round(st.pct * 10) / 10;
  set('.w-pct', fmt('pct', () => new Intl.NumberFormat(lang, { style: 'percent', numberingSystem: 'latn', minimumFractionDigits: 1, maximumFractionDigits: 1 })).format(pct / 100));
  if (pct !== WORK.pct) { WORK.pct = pct; body.querySelector('.w-bar').value = pct; }
  set('.w-worked', t('w.worked', { a: hrs(st.worked / 3600), b: hrs(st.paid / 3600) }));
  set('.w-sum', money(st.monthSoFar));
}
$('#work-body').addEventListener('click', (e) => {
  if (!e.target.closest('#w-toggle')) return;
  WORK.cfg.off = WORK.cfg.off ? 0 : Date.now(); // stopped: today's numbers stay as they are until Start, or the next day
  saveWork(); tickWork();
  if (NATIVE) shell('haptic', 'tick');
});
document.addEventListener('visibilitychange', () => { if (S.tab !== 'work') return; document.visibilityState === 'visible' ? renderWork() : stopTick(); });
// Another tab of the app changed the pay or hours: this one follows.
addEventListener('storage', (e) => { if (e.key === 'sr.work') { WORK.cfg = safeWork(store.get('work')); if (wset.open) openWorkSet(null); renderWork(); } });

// Pay and hours: a sheet, from the Work screen's row or its first-use button, or from Settings. Every change takes
// effect at once and is kept; the X closes it.
const wset = $('#wset'), wform = $('#wform');
let wsetBack = null; // where it was opened from, for the focus when it closes
const fieldsOf = () => Object.fromEntries([...wform.querySelectorAll('[name]')].map((el) => [el.name, el.value]));
function openWorkSet(from, focusName) {
  wsetBack = from || wsetBack;
  const c = WORK.cfg, auto = CUR_FOR[lang] || 'USD';
  const opt = (v, label, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(label)}</option>`;
  const names = (() => { try { return new Intl.DisplayNames(lang, { type: 'currency' }); } catch { return null; } })();
  const curName = (code) => { let n = ''; try { n = names?.of(code) || ''; } catch { /* unknown to this browser */ } return n && n !== code ? `${n} (${code})` : code; };
  const sel = (name, options) => `<span class="sel"><span class="val" aria-hidden="true"></span><select name="${name}">${options}</select></span>`;
  const day = (d) => `<button type="button" class="chip" data-day="${d}" aria-pressed="${c.days.includes(d)}" aria-label="${esc(weekday(d, 'long'))}">${esc(weekday(d))}</button>`; // VoiceOver hears the whole name
  const first = firstDay();
  wform.innerHTML = `<div class="sh"><h2 id="wset-title" tabindex="-1">${esc(t('w.settings'))}</h2></div><p class="hint">${esc(t('w.kept'))}</p>
<section><h3>${esc(t('w.g.lang'))}</h3><div class="grid">
<label class="fld"><span>${esc(t('set.lang'))}</span>${sel('lang', langOptions())}</label>
<label class="fld"><span>${esc(t('w.f.cur'))}</span>${sel('cur', opt('', `${t('lang.auto')} · ${curName(auto)}`, !c.cur) + CURRENCIES.map((k) => opt(k, curName(k), c.cur === k)).join(''))}</label>
</div></section>
<section><h3>${esc(t('w.g.pay'))}</h3><div class="grid">
<label class="fld"><span>${esc(t('w.f.per'))}</span>${sel('per', PERS.map((p) => opt(p, t('w.per.' + p), c.per === p)).join(''))}</label>
<label class="fld"><span>${esc(t('w.f.pay'))}</span><span class="money"><b aria-hidden="true">${esc(moneySign())}</b><input type="number" name="pay" inputmode="decimal" min="0" step="any" value="${c.pay ?? ''}" placeholder="0" autocomplete="off"></span></label>
</div></section>
<section><h3>${esc(t('w.g.hours'))}</h3><div class="grid">
<label class="fld"><span>${esc(t('w.f.start'))}</span><input type="time" name="start" value="${c.start}" required></label>
<label class="fld"><span>${esc(t('w.f.end'))}</span><input type="time" name="end" value="${c.end}" required></label>
<label class="fld"><span>${esc(t('w.f.brk'))}</span><input type="time" name="brk" value="${c.brk}" required></label>
<label class="fld"><span>${esc(t('w.f.brkMin'))}</span>${sel('brkMin', BREAKS.map((m) => opt(m, m ? unit(m, 'minute') : t('w.noBreak'), c.brkMin === m)).join(''))}</label>
</div>
<div class="fld" role="group" aria-labelledby="w-days-h"><span id="w-days-h">${esc(t('w.f.days'))}</span><div class="chips days">${Array.from({ length: 7 }, (_, i) => day((first + i) % 7)).join('')}</div></div></section>`;
  wform.querySelectorAll('select').forEach(mirror);
  if (!wset.open) wset.showModal();
  fitTitles();
  wset.scrollTop = 0;
  (focusName ? wform.querySelector(`[name="${focusName}"]`) : $('#wset-title')).focus({ preventScroll: true });
}
// Every field takes effect as it changes; the days as they are tapped. The sheet itself stays as it is (a time
// picker in use is not dismissed); only the screen behind it follows.
const applyWork = () => {
  WORK.cfg = safeWork({ ...WORK.cfg, ...fieldsOf(), days: [...wform.querySelectorAll('[data-day][aria-pressed="true"]')].map((b) => +b.dataset.day) });
  saveWork(); renderWork();
  const sign = wform.querySelector('.money b'); if (sign && sign.textContent !== moneySign()) sign.textContent = moneySign(); // the currency changed
};
wform.addEventListener('input', (e) => {
  const el = e.target;
  if (el.tagName === 'SELECT') mirror(el);
  if (el.name === 'lang') return chooseLang(el.value); // the whole app, this sheet included (useLang builds it again)
  applyWork();
});
wform.addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (b) { b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); applyWork(); } });
wform.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.target.blur(); } });
wset.addEventListener('click', (e) => { if (e.target === wset || e.target.closest('[data-close]')) wset.close(); });
// Back to the row or button it was opened from, or to the row that is on the screen (Set up has gone once pay is set).
wset.addEventListener('close', () => { const b = wsetBack?.offsetParent ? wsetBack : [...document.querySelectorAll('[data-work-set]')].find((x) => x.offsetParent); b?.focus({ preventScroll: true }); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-work-set]'); if (b) openWorkSet(b); });

// A link ending in #recipe-id opens that recipe; #r=… carries someone's own recipe, which is added to Saved.
function fromHash() {
  const h = location.hash.slice(1);
  if (h.startsWith('r=')) {
    history.replaceState(null, '', location.href.split('#')[0]);
    let got;
    try { [got] = clean([unpack(h.slice(2))]); } catch { /* a cut-off link: nothing to add */ }
    if (!got) return;
    const same = S.mine.find((m) => m.name === got.name && JSON.stringify(m.s) === JSON.stringify(got.s));
    if (!same) { S.mine.unshift(got); persist(); }
    S.tab = 'saved'; render(); open((same || got).id);
    if (!same) toast(t('added', { name: got.name })); // in the recipe it opens, not behind it
    return;
  }
  let id0 = h;
  try { id0 = decodeURIComponent(h); } catch { return; } // a link cut short mid-letter (#%E0%A4): nothing to open
  const id = RENAMED[id0] || id0;
  if (find(id)) open(id);
}
editDlg.addEventListener('close', () => setTimeout(() => (editSaved || !editBack ? backToCard() : editBack())));
phones.addEventListener('close', () => [...document.querySelectorAll('[data-phone]')].find((b) => b.offsetParent)?.focus({ preventScroll: true }));
addEventListener('hashchange', fromHash);

setLang('en'); // the page's lang and dir, even while English is all there is
applyStatic();
render();
// First visit: ask which iPhone, then open a linked recipe if there is one.
// Search reads each recipe's text, built on first use; it is built ahead in small slices once the app has started, so
// the first letter typed answers as quickly as the rest.
const warm = (i = 0) => { const list = pool(); list.slice(i, i + 8).forEach(parts); if (i + 8 < list.length) setTimeout(() => warm(i + 8), 30); };
// The App Store app or the Home Screen web app, closed by iOS while the Camera app was in use, starts again at its first
// page: the recipe that was open comes back with its ticks, for the same three hours. One closed on purpose does not.
const INSTALLED = !!NATIVE || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const resume = () => { const o = store.get('open'); if (INSTALLED && !location.hash && o && typeof o.id === 'string' && Date.now() - o.at < TICKS && find(o.id)) open(o.id); };
const start = () => {
  setTimeout(warm, 1200);
  if (S.now) now();
  if (store.get('dev') != null) { resume(); return fromHash(); }
  phones.addEventListener('close', fromHash, { once: true });
  choosePhone();
};
// A language other than English loads its file first; the page stays hidden for that moment (at most 2.5 s).
if (chosen() !== 'en') {
  const root = document.documentElement, show = () => (root.style.visibility = '');
  root.style.visibility = 'hidden';
  useLang(chosen()).finally(() => { show(); start(); });
  setTimeout(show, 2500);
} else start();
// claude.ai storage exists only in the embedded preview; the installed app keeps data on the phone.
if (!PWA) connect().catch(() => {});

// Installed web app: offline cache, a check for updates whenever the app comes back to the screen,
// and a prompt to reload once a new version is ready.
if (PWA && !NATIVE && 'serviceWorker' in navigator) {
  const updating = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w?.addEventListener('statechange', () => { if (w.state === 'activated' && updating) toast(t('update'), t('reload'), () => location.reload()); });
    });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {});
}
