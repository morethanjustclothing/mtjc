/* ===== Business settings: shared by the website and the server =====
   Change these and redeploy to update hours, contact info, etc. */
export const CONFIG = {
  name: "More Than Just Clothing",
  phone: "(484) 587-7467",
  email: "morethanjustclothingbusiness@gmail.com",
  openFrom: "10:00",          // first start time
  openUntil: "22:00",         // closing time (visits must end by this)
  stepMinutes: 30,            // start times every 30 minutes
  minDuration: 30,            // shortest visit, in minutes
  maxDuration: 180,           // longest visit, in minutes
  regularDays: [1, 2, 3, 4, 5],   // Mon–Fri (0 = Sunday)
  requestOnlyDays: [0, 6],        // Sat & Sun: can be requested, at the owner's discretion
  monthsAhead: 2,             // how far ahead people can request
  minNoticeDays: 0,           // 0 = same-day requests allowed, for start times later than right now
  timeZone: "America/New_York", // the shop's clock, used to hide start times that have already passed today

  // Away periods: nobody can request these days (dates included, written YYYY-MM-DD).
  // Booking reopens on its own the day after "to". Delete or change a line to adjust.
  awayRanges: [
    { from: "2026-10-24", to: "2026-11-24",
      message: "I'm away from October 24 to November 24. Booking reopens for visits starting November 25." }
  ]
};

export const pad = n => String(n).padStart(2, "0");
export const toMin = t => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };
export const fromMin = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromKey = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };

export const ALL_SLOTS = (() => {
  const out = [];
  for (let m = toMin(CONFIG.openFrom); m < toMin(CONFIG.openUntil); m += CONFIG.stepMinutes) out.push(fromMin(m));
  return out;
})();
export const DURATIONS = (() => {
  const out = [];
  for (let d = CONFIG.minDuration; d <= CONFIG.maxDuration; d += CONFIG.stepMinutes) out.push(d);
  return out;
})();

export const isRequestOnly = k => CONFIG.requestOnlyDays.includes(fromKey(k).getDay());
export const awayFor = k => (CONFIG.awayRanges || []).find(r => k >= r.from && k <= r.to) || null;
export const upcomingAway = todayKey => (CONFIG.awayRanges || []).filter(r => r.to >= todayKey);
export const isOpenDay = k => {
  if (awayFor(k)) return false;
  const dow = fromKey(k).getDay();
  return CONFIG.regularDays.includes(dow) || CONFIG.requestOnlyDays.includes(dow);
};
export function blocksFor(t, dur) {
  const out = [];
  for (let m = toMin(t); m < toMin(t) + (Number(dur) || CONFIG.minDuration); m += CONFIG.stepMinutes) out.push(fromMin(m));
  return out;
}
/* The shop's current date key and minute of the day (in CONFIG.timeZone, wherever the code runs). */
export function shopNow(now = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
    timeZone: CONFIG.timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
  }).formatToParts(now).map(x => [x.type, x.value]));
  return { key: `${p.year}-${p.month}-${p.day}`, min: Number(p.hour) * 60 + Number(p.minute) };
}
/* Has start time t on day k already passed? Same-day starts must be later than right now. */
export function startPassed(k, t, now = new Date()) {
  const n = shopNow(now);
  return k < n.key || (k === n.key && toMin(t) <= n.min);
}
/* Does a visit starting at t for dur minutes fit on day k, given closed days and booked blocks? */
export function fits(k, t, dur, avail) {
  if (!isOpenDay(k) || avail.blocked?.[k] || startPassed(k, t)) return false;
  const taken = avail.taken?.[k] || [];
  return blocksFor(t, dur).every(b => ALL_SLOTS.includes(b) && !taken.includes(b));
}
export const validDateKey = k => /^\d{4}-\d{2}-\d{2}$/.test(k) && keyOf(fromKey(k)) === k;

export function fmtTime(t) { const [h, m] = t.split(":").map(Number); return `${((h + 11) % 12) + 1}:${pad(m)} ${h < 12 ? "AM" : "PM"}`; }
export function fmtDur(d) { d = Number(d) || 30; const h = Math.floor(d / 60), m = d % 60; return [h ? `${h} hr${h > 1 ? "s" : ""}` : "", m ? `${m} min` : ""].filter(Boolean).join(" "); }
export const fmtRange = (t, d) => `${fmtTime(t)} – ${fmtTime(fromMin(toMin(t) + (Number(d) || 30)))}`;
export const fmtDate = k => fromKey(k).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
export const fmtCode = c => c ? `${c.slice(0, 4)}-${c.slice(4)}` : "";
