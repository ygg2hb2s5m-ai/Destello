// The Work screen's arithmetic: a day's pay counted by the second from the hours and pay set in Pay and hours.
// Pure functions of the settings and a Date (local time), so tools/test.mjs checks them in Node; app.js renders the
// result. Nothing here reads the clock or the page.

// The currency that follows the language (Settings › Language) until one is chosen by hand: the currency of the
// country where most of that language's iPhones are.
export const CUR_FOR = {
  en: 'USD', es: 'EUR', fr: 'EUR', de: 'EUR', it: 'EUR', pt: 'BRL', nl: 'EUR', sv: 'SEK', pl: 'PLN', cs: 'CZK', hu: 'HUF',
  ro: 'RON', el: 'EUR', tr: 'TRY', ru: 'RUB', uk: 'UAH', id: 'IDR', ms: 'MYR', vi: 'VND', th: 'THB', hi: 'INR', mr: 'INR',
  gu: 'INR', bn: 'BDT', te: 'INR', ta: 'INR', ar: 'SAR', he: 'ILS', ur: 'PKR', 'zh-Hans': 'CNY', 'zh-Hant': 'TWD', ja: 'JPY', ko: 'KRW',
};
// The currencies offered (the language's own first; the menu names them in the app language).
export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CNY', 'JPY', 'KRW', 'INR', 'TWD', 'HKD', 'SGD', 'AUD', 'CAD', 'NZD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK',
  'HUF', 'RON', 'TRY', 'RUB', 'UAH', 'IDR', 'MYR', 'VND', 'THB', 'PHP', 'BRL', 'MXN', 'ARS', 'CLP', 'COP', 'PEN', 'SAR', 'AED', 'ILS', 'PKR', 'BDT', 'EGP', 'ZAR', 'NGN', 'KES'];
export const BREAKS = [0, 15, 30, 45, 60, 90, 120]; // minutes of unpaid break the menu offers
export const PERS = ['hour', 'day', 'month']; // what the pay is per
export const DEFAULTS = { pay: null, per: 'month', cur: '', start: '09:00', end: '18:00', brk: '12:00', brkMin: 60, days: [1, 2, 3, 4, 5], off: 0 };

const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
// Bring stored settings (from an earlier version, or edited by hand) back to known values; pay stays unset until a
// number is given, which keeps the screen on its first-use message.
export function safeWork(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const pay = r.pay !== '' && r.pay != null && Number.isFinite(+r.pay) && +r.pay > 0 && +r.pay <= 1e9 ? +r.pay : null; // 0 is nothing to count
  const days = [...new Set([].concat(r.days ?? DEFAULTS.days).map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
  return {
    pay, per: PERS.includes(r.per) ? r.per : DEFAULTS.per, cur: CURRENCIES.includes(r.cur) ? r.cur : '',
    start: HM.test(r.start) ? r.start : DEFAULTS.start, end: HM.test(r.end) ? r.end : DEFAULTS.end, brk: HM.test(r.brk) ? r.brk : DEFAULTS.brk,
    brkMin: BREAKS.includes(+r.brkMin) ? +r.brkMin : DEFAULTS.brkMin, days: Array.isArray(r.days) ? days : [...DEFAULTS.days],
    off: Number.isFinite(+r.off) && +r.off > 0 ? +r.off : 0, // when the counter was stopped (ms), 0 while it runs
  };
}

const atTime = (date, hm) => { const [h, m] = hm.split(':').map(Number); const d = new Date(date); d.setHours(h, m, 0, 0); return d; };
const dayOf = (date) => { const d = new Date(date); d.setHours(0, 0, 0, 0); return d; };
const addDays = (date, n) => { const d = new Date(date); d.setDate(d.getDate() + n); return d; };
export const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
export const isWorkday = (cfg, date) => cfg.days.includes(date.getDay());

// The shift that begins on the calendar day `date`: when it starts and ends (the next day when it ends at or before it
// starts), the part of the unpaid break that falls inside it, and the paid seconds in that day (real seconds: a night
// the clocks change is an hour longer or shorter).
export function shift(cfg, date) {
  const start = atTime(date, cfg.start);
  let end = atTime(date, cfg.end);
  if (end <= start) end = atTime(addDays(date, 1), cfg.end);
  let brk = null;
  if (cfg.brkMin > 0) {
    let a = atTime(date, cfg.brk);
    if (a < start) a = atTime(addDays(date, 1), cfg.brk); // a night shift's break after midnight
    const b = new Date(Math.min(+a + cfg.brkMin * 6e4, +end));
    if (a < b) brk = [a, b];
  }
  return { start, end, brk, paid: (end - start - (brk ? brk[1] - brk[0] : 0)) / 1e3, work: isWorkday(cfg, date) };
}
// The paid seconds of a day by the clock (the same every day of the year), for the hourly rate.
const mins = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const paidNominal = (cfg) => {
  const len = (mins(cfg.end) - mins(cfg.start) + 1440) % 1440 || 1440, b = (mins(cfg.brk) - mins(cfg.start) + 1440) % 1440;
  return (len - Math.max(0, Math.min(b + cfg.brkMin, len) - b)) * 60;
};
// Paid seconds between the start of the shift and `at`, the break left out.
const workedBy = (sh, at) => {
  let s = Math.max(0, Math.min(at, sh.end) - sh.start);
  if (sh.brk) s -= Math.max(0, Math.min(at, sh.brk[1]) - sh.brk[0]);
  return Math.max(0, s / 1e3);
};
// The shift that counts at `at`: one begun yesterday that is still running (a night shift), else today's.
const current = (cfg, at) => {
  const y = addDays(dayOf(at), -1), ys = shift(cfg, y);
  if (ys.work && ys.start <= at && at < ys.end) return { sh: ys, date: y };
  return { sh: shift(cfg, dayOf(at)), date: dayOf(at) };
};
// Workdays in the calendar month of `date`: all of them, and those before `date`.
export const workdaysIn = (cfg, date, before = false) => {
  let n = 0;
  for (let d = new Date(date.getFullYear(), date.getMonth(), 1); d.getMonth() === date.getMonth() && (!before || d < dayOf(date)); d.setDate(d.getDate() + 1)) if (isWorkday(cfg, d)) n++;
  return n;
};
// The hourly rate on the day `date`, from the pay and what it is per: a day is the paid hours of a shift, a month the
// workdays of that calendar month.
export function hourly(cfg, date) {
  const h = paidNominal(cfg) / 3600;
  if (!(cfg.pay > 0) || !h) return 0;
  if (cfg.per === 'hour') return cfg.pay;
  if (cfg.per === 'day') return cfg.pay / h;
  const n = workdaysIn(cfg, date);
  return n ? cfg.pay / (n * h) : 0;
}

// Everything the Work screen shows at `now`. With the counter stopped today (cfg.off), the moment it was stopped.
export function status(cfg, now = new Date()) {
  const frozen = cfg.off && sameDay(new Date(cfg.off), now) ? new Date(cfg.off) : null, at = frozen || now;
  const { sh, date } = current(cfg, at);
  const rate = hourly(cfg, date), perSecond = rate / 3600, dayPay = perSecond * sh.paid;
  let state, worked = 0, left = 0;
  if (!sh.work) state = 'off'; // not a workday
  else if (at < sh.start) state = 'before';
  else if (at >= sh.end) { state = 'done'; worked = sh.paid; }
  else { worked = workedBy(sh, at); state = sh.brk && at >= sh.brk[0] && at < sh.brk[1] ? 'lunch' : 'working'; left = (sh.end - at) / 1e3; }
  const earned = perSecond * worked;
  // The next workday's start, for a day off and once the day's work is done.
  let next = null;
  if (state === 'off' || state === 'done') for (let i = 1; i <= 7 && !next; i++) { const d = addDays(date, i); if (isWorkday(cfg, d)) next = shift(cfg, d).start; }
  return {
    state, at, frozen: !!frozen, sh, worked, paid: sh.paid, left, untilStart: state === 'before' ? (sh.start - at) / 1e3 : 0, lunchEnd: state === 'lunch' ? sh.brk[1] : null,
    hourly: rate, perSecond, earned, dayPay, pct: sh.paid ? Math.min(100, (worked / sh.paid) * 100) : 0,
    // The month so far counts every workday gone by as a full day, and today as it stands; only what is earned.
    monthSoFar: dayPay * workdaysIn(cfg, date, true) + earned, monthFull: dayPay * workdaysIn(cfg, date), next,
  };
}
// Wall-clock seconds from `st.at` until `need` more paid seconds are worked today: the wait for the start, and the break
// if it comes first, are added in.
const wallTime = (st, need) => {
  const { sh } = st;
  let t = 0, pos = +st.at;
  if (pos < sh.start) { t += sh.start - pos; pos = +sh.start; }
  if (sh.brk) {
    if (pos >= sh.brk[0] && pos < sh.brk[1]) { t += sh.brk[1] - pos; pos = +sh.brk[1]; }
    else if (pos < sh.brk[0] && pos + need * 1e3 > sh.brk[0]) t += sh.brk[1] - sh.brk[0];
  }
  return (t + need * 1e3) / 1e3;
};
// The line about the next round amount today's pay reaches, in the person's own currency (nothing is priced, so
// nothing goes stale): the round amounts (1, 2, 5, 10, 20, 50 …) from a fortieth of a day's pay up to the whole day,
// the first one not yet reached and how long until it is, then the full day itself; once the day is done, that it is
// in. Nothing on a day off or without pay.
export function milestone(st) {
  if (!(st.dayPay > 0) || st.state === 'off') return null;
  const steps = [];
  for (let k = -2; k <= 9; k++) for (const m of [1, 2, 5]) { const v = +(m * 10 ** k).toPrecision(12); if (v >= st.dayPay / 40 && v <= st.dayPay) steps.push(v); }
  const next = steps.find((v) => v > st.earned + 1e-9) ?? (st.earned < st.dayPay - 1e-9 ? st.dayPay : null);
  if (next) return { amount: next, seconds: Math.ceil(wallTime(st, (next - st.earned) / st.perSecond)) };
  return { amount: st.dayPay, done: true };
}
