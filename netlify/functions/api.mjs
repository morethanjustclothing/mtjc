// Appointment request API for More Than Just Clothing.
// Runs as a Netlify Function and stores everything in Netlify Blobs (free, built in).
//
// Public:  GET  /api/availability           -> closed days and booked times
//          POST /api/request                -> send a request, returns a status code
//          GET  /api/status?code=XXXX-XXXX  -> look up a request's status
// Owner (needs the OWNER_PASSWORD set in Netlify, sent as the x-owner-key header):
//          GET  /api/owner/check
//          GET  /api/owner/requests
//          POST /api/owner/decide   {code, status, note}
//          POST /api/owner/block    {date, closed}
//          POST /api/owner/delete   {code}
// Reviews: GET  /api/reviews                 -> published reviews (public)
//          GET  /api/review-check?code=X     -> is this review link valid?
//          POST /api/review                  -> submit a review with a private link code
//          GET  /api/owner/reviews           -> every review (owner)
//          POST /api/owner/review   {code, status}  published | hidden | pending
//          POST /api/owner/review-delete {code}
//          POST /api/owner/invite   {label}  -> new one-time review link for a walk-in shopper
// Drop:    GET  /api/drop                    -> {public, racks, sold}; visitors see the drop only when public is true,
//                                               and the new look (racks and cart) only when racks is true
//          POST /api/owner/drop     {public?, racks?, sold?, mark?: {n, sold}}  (owner; mark changes one piece only)
//          POST /api/owner/add      {date,time,duration,name,phone,email,notes} -> add an approved appointment by hand
// Visits:  POST /api/track                   -> anonymous page views and clicks from the public pages
//          GET  /api/owner/stats?days=1|7|30 -> visitor and click totals for the owner page
//          POST /api/owner/stats-reset       -> clear all visitor data

import { getStore } from "@netlify/blobs";
import { createHash, timingSafeEqual, randomInt } from "node:crypto";
import {
  CONFIG, ALL_SLOTS, DURATIONS, blocksFor, fits, validDateKey, keyOf, fromKey, isOpenDay
} from "../../assets/config.mjs";

export const config = { path: "/api/*" };

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const STATUSES = ["pending", "approved", "declined"];

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" }
  });
const fail = (status, message, extra = {}) => json({ error: message, ...extra }, status);

const store = () => getStore({ name: "appointments", consistency: "strong" });

function newCode() {
  let c = "";
  for (let i = 0; i < 8; i++) c += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return c;
}
const cleanCode = c => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
const clip = (v, n) => String(v ?? "").trim().slice(0, n);

function ownerOk(req) {
  const expected = process.env.OWNER_PASSWORD || globalThis.Netlify?.env?.get?.("OWNER_PASSWORD");
  if (!expected) return "unset";
  const given = req.headers.get("x-owner-key") || "";
  const a = createHash("sha256").update(given).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b) ? "ok" : "bad";
}

async function allRequests(s) {
  const { blobs } = await s.list({ prefix: "requests/" });
  const items = await Promise.all(blobs.map(b => s.get(b.key, { type: "json" })));
  return items.filter(Boolean);
}
async function listJSON(s, prefix) {
  const { blobs } = await s.list({ prefix });
  return (await Promise.all(blobs.map(b => s.get(b.key, { type: "json" })))).filter(Boolean);
}
// A review link is valid if it belongs to an approved visit or an unused invite, and has no review yet.
async function reviewLink(s, code) {
  if (code.length !== 8) return { error: "This review link isn't complete. Please use the full link you were sent." };
  if (await s.get(`reviews/${code}`)) return { error: "A review was already sent with this link. Thank you!", used: true };
  const r = await s.get(`requests/${code}`, { type: "json" });
  if (r && r.status === "approved") return { name: r.name.split(" ")[0], date: r.date, source: "visit" };
  const inv = await s.get(`invites/${code}`, { type: "json" });
  if (inv) return { name: "", date: "", source: "invite" };
  return { error: "This review link isn't valid. Ask for a new one." };
}
const publicReview = r => ({ name: r.name, rating: r.rating, text: r.text, createdAt: r.createdAt });

async function getDrop(s) {
  const d = (await s.get("settings/drop", { type: "json" })) || {};
  return { public: !!d.public, racks: !!d.racks, sold: Array.isArray(d.sold) ? d.sold : [] };
}

async function getBlocked(s) {
  return (await s.get("settings/blocked", { type: "json" })) || {};
}
// Booked half-hour blocks per day, from approved requests.
function takenFrom(requests, exceptCode) {
  const taken = {};
  for (const r of requests) {
    if (r.status !== "approved" || r.code === exceptCode) continue;
    (taken[r.date] ||= []).push(...blocksFor(r.time, r.duration));
  }
  for (const k in taken) taken[k] = [...new Set(taken[k])].sort();
  return taken;
}
async function availability(s) {
  const [blocked, requests] = await Promise.all([getBlocked(s), allRequests(s)]);
  return { blocked, taken: takenFrom(requests) };
}

function dateInRange(k) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const lo = new Date(today); lo.setDate(lo.getDate() - 1); // a day of slack for time zones
  const hi = new Date(today); hi.setMonth(hi.getMonth() + CONFIG.monthsAhead + 1, 2);
  const d = fromKey(k);
  return d >= lo && d <= hi;
}

async function readBody(req) {
  try {
    const text = await req.text();
    if (text.length > 10000) return null;
    return JSON.parse(text || "{}");
  } catch { return null; }
}

async function rateLimited(s, ip) {
  if (!ip) return false;
  const hour = new Date().toISOString().slice(0, 13);
  const key = `ratelimit/${hour}/${ip.replace(/[^0-9a-fA-F:.]/g, "")}`;
  const n = ((await s.get(key, { type: "json" })) || 0) + 1;
  await s.setJSON(key, n);
  return n > 8;
}

/* ---------- visits and clicks ----------
   Anonymous: each device gets a random id, and no names, emails or IP addresses are stored.
   Every batch of events is saved as its own small record under stats/ev/<day>/ (no two visitors write the same record).
   When the owner opens the stats, finished days are added up into stats/day/<day> and their raw records removed. */
const TZ = "America/New_York";
const dayKey = t => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t));
const hourOf = t => Number(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(new Date(t))) % 24;
const daysBack = (key, n) => { const d = new Date(key + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
const EVENTS = ["view", "imp", "open", "buy", "cta", "book"];
const CTAS = ["availability", "visit", "maps"];
const DEVICES = ["phone", "tablet", "computer"];
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|facebookexternalhit|embedly|preview|curl|wget|python|monitor/i;
const anonId = v => String(v || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
const JK_SLOT = { imp: 0, open: 1, buy: 2 };

function cleanHit(b, now) {
  if (!b || typeof b !== "object") return null;
  const v = anonId(b.v), sid = anonId(b.s);
  if (v.length < 6 || sid.length < 6) return null;
  const ev = (Array.isArray(b.ev) ? b.ev : []).slice(0, 200).map(x => {
    if (!x || !EVENTS.includes(x.e)) return null;
    if (x.e in JK_SLOT) { const n = Number(x.n); return Number.isInteger(n) && n > 0 && n < 1000 ? { e: x.e, n } : null; }
    if (x.e === "cta") return CTAS.includes(x.k) ? { e: "cta", k: x.k } : null;
    return { e: x.e };
  }).filter(Boolean);
  if (!ev.length) return null;
  const src = clip(b.src, 30).replace(/[^\w .&'-]/g, "") || "Direct";
  return { t: now, v, s: sid, p: b.p === "review" ? "review" : "home", src, dev: DEVICES.includes(b.dev) ? b.dev : "computer", ev };
}
const emptyDay = () => ({ views: 0, vis: {}, ses: {}, jk: {}, cta: {}, book: 0, hours: Array(24).fill(0) });
function addHit(d, h) {
  if (!(h.v in d.vis)) d.vis[h.v] = h.dev;
  if (!(h.s in d.ses)) d.ses[h.s] = h.src;
  for (const x of h.ev) {
    if (x.e === "view") { d.views++; d.hours[hourOf(h.t)]++; }
    else if (x.e === "book") d.book++;
    else if (x.e === "cta") d.cta[x.k] = (d.cta[x.k] || 0) + 1;
    else (d.jk[x.n] ||= [0, 0, 0])[JK_SLOT[x.e]]++;
  }
}
async function statsFor(s, days) {
  const today = dayKey(Date.now());
  const keys = Array.from({ length: days }, (_, i) => daysBack(today, days - 1 - i));
  const { blobs } = await s.list({ prefix: "stats/ev/" });
  const rawByDay = {};
  for (const b of blobs) (rawByDay[b.key.split("/")[2]] ||= []).push(b.key);
  // add up finished days that still have raw records (including late ones from just before midnight)
  for (const k of Object.keys(rawByDay)) {
    if (k >= today) continue;
    const day = (await s.get(`stats/day/${k}`, { type: "json" })) || emptyDay();
    const hits = (await Promise.all(rawByDay[k].map(key => s.get(key, { type: "json" })))).filter(Boolean);
    hits.forEach(h => addHit(day, h));
    await s.setJSON(`stats/day/${k}`, day);
    await Promise.all(rawByDay[k].map(key => s.delete(key)));
  }
  const byDay = await Promise.all(keys.map(async k => {
    if (k !== today) return (await s.get(`stats/day/${k}`, { type: "json" })) || emptyDay();
    const d = emptyDay();
    const hits = (await Promise.all((rawByDay[k] || []).map(key => s.get(key, { type: "json" })))).filter(Boolean);
    hits.sort((a, b) => a.t - b.t).forEach(h => addHit(d, h));
    return d;
  }));
  const vis = {}, ses = {}, jk = {}, cta = {};
  let views = 0, book = 0;
  byDay.forEach(d => {
    views += d.views; book += d.book;
    for (const k in d.vis) if (!(k in vis)) vis[k] = d.vis[k];
    for (const k in d.ses) if (!(k in ses)) ses[k] = d.ses[k];
    for (const k in d.cta) cta[k] = (cta[k] || 0) + d.cta[k];
    for (const n in d.jk) { const t = (jk[n] ||= [0, 0, 0]); d.jk[n].forEach((v, i) => t[i] += v); }
  });
  const tally = obj => Object.entries(Object.values(obj).reduce((m, x) => (m[x] = (m[x] || 0) + 1, m), {}))
    .map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  const jackets = Object.entries(jk).map(([n, [seen, opened, checkout]]) => ({ n: Number(n), seen, opened, checkout }))
    .sort((a, b) => b.opened - a.opened || b.checkout - a.checkout || b.seen - a.seen || a.n - b.n);
  const sum = i => jackets.reduce((t, j) => t + [j.seen, j.opened, j.checkout][i], 0);
  return {
    days, today, from: keys[0], timeZone: TZ, updatedAt: Date.now(),
    totals: { visitors: Object.keys(vis).length, visits: Object.keys(ses).length, views, seen: sum(0), opened: sum(1), checkout: sum(2), requests: book },
    series: days === 1 ? byDay[0].hours.map((v, h) => ({ h, views: v }))
      : keys.map((k, i) => ({ d: k, views: byDay[i].views, visitors: Object.keys(byDay[i].vis).length })),
    sources: tally(ses), devices: tally(vis), buttons: cta, jackets
  };
}

export default async (req, context) => {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const method = req.method;
  const s = store();

  try {
    // ---------- public ----------
    if (path === "availability" && method === "GET") {
      return json(await availability(s));
    }

    if (path === "request" && method === "POST") {
      const b = await readBody(req);
      if (!b) return fail(400, "Something went wrong with the form. Please try again.");
      if (b.website) return json({ ok: true, code: "" }); // spam trap
      const item = {
        date: clip(b.date, 10), time: clip(b.time, 5), duration: Number(b.duration),
        name: clip(b.name, 80), phone: clip(b.phone, 30), email: clip(b.email, 120),
        contact: ["Text", "Call", "Email"].includes(b.contact) ? b.contact : "Text",
        size: ["1", "2", "3", "4+"].includes(String(b.size)) ? String(b.size) : "1",
        notes: clip(b.notes, 1000)
      };
      if (!validDateKey(item.date) || !dateInRange(item.date)) return fail(400, "Please pick a day from the calendar.");
      if (!ALL_SLOTS.includes(item.time)) return fail(400, "Please pick a start time.");
      if (!DURATIONS.includes(item.duration)) return fail(400, "Please pick how long your visit is.");
      if (!item.name) return fail(400, "Add your name so I know who's coming.");
      if (item.phone.replace(/\D/g, "").length < 10) return fail(400, "Add a phone number with area code so I can reach you.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item.email)) return fail(400, "Add a valid email address, like name@gmail.com.");
      if (!isOpenDay(item.date)) return fail(400, "That day isn't available. Please pick another.");
      if (await rateLimited(s, context?.ip)) return fail(429, "Too many requests from this connection. Please try again in an hour, or text me instead.");
      const avail = await availability(s);
      if (!fits(item.date, item.time, item.duration, avail))
        return fail(409, "That time was just booked or closed. Please pick another time.", { availability: avail });

      let code = newCode();
      while (await s.get(`requests/${code}`)) code = newCode();
      const now = Date.now();
      const record = { ...item, code, status: "pending", ownerNote: "", createdAt: now, updatedAt: now };
      await s.setJSON(`requests/${code}`, record);
      return json({ ok: true, code });
    }

    if (path === "drop" && method === "GET") {
      return json(await getDrop(s));
    }

    if (path === "reviews" && method === "GET") {
      const list = (await listJSON(s, "reviews/")).filter(r => r.status === "published")
        .sort((a, b) => b.createdAt - a.createdAt).map(publicReview);
      const avg = list.length ? list.reduce((t, r) => t + r.rating, 0) / list.length : 0;
      return json({ reviews: list, count: list.length, average: Math.round(avg * 10) / 10 });
    }

    if (path === "review-check" && method === "GET") {
      const link = await reviewLink(s, cleanCode(url.searchParams.get("code")));
      return link.error ? fail(link.used ? 409 : 404, link.error) : json({ ok: true, ...link });
    }

    if (path === "review" && method === "POST") {
      const b = await readBody(req);
      if (!b) return fail(400, "Something went wrong with the form. Please try again.");
      if (b.website) return json({ ok: true });
      const code = cleanCode(b.code);
      const link = await reviewLink(s, code);
      if (link.error) return fail(link.used ? 409 : 404, link.error);
      const rating = Number(b.rating);
      if (![1, 2, 3, 4, 5].includes(rating)) return fail(400, "Tap the stars to choose a rating.");
      const name = clip(b.name, 40);
      const text = clip(b.text, 1000);
      if (!name) return fail(400, "Add your first name.");
      if (text.length < 5) return fail(400, "Write a few words about your visit.");
      if (await rateLimited(s, context?.ip)) return fail(429, "Too many tries from this connection. Please try again in an hour.");
      const now = Date.now();
      await s.setJSON(`reviews/${code}`, { code, rating, name, text, source: link.source, visitDate: link.date, status: "pending", createdAt: now, updatedAt: now });
      if (link.source === "invite") await s.delete(`invites/${code}`);
      return json({ ok: true });
    }

    if (path === "status" && method === "GET") {
      const code = cleanCode(url.searchParams.get("code"));
      if (code.length !== 8) return fail(400, "Enter the 8-character code from your request.");
      const r = await s.get(`requests/${code}`, { type: "json" });
      if (!r) return fail(404, "No request found with that code. Check it and try again.");
      const { date, time, duration, size, status, ownerNote, createdAt, updatedAt } = r;
      return json({ code, date, time, duration, size, status, ownerNote, createdAt, updatedAt });
    }

    if (path === "track" && method === "POST") {
      const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
      if (BOT_UA.test(req.headers.get("user-agent") || "")) return done;
      const now = Date.now();
      const hit = cleanHit(await readBody(req), now);
      if (hit) await s.setJSON(`stats/ev/${dayKey(now)}/${now}-${newCode()}`, hit);
      return done;
    }

    // ---------- owner ----------
    if (path.startsWith("owner/")) {
      const auth = ownerOk(req);
      if (auth === "unset") return fail(503, "The owner password hasn't been set up yet. Add OWNER_PASSWORD in Netlify's environment variables, then redeploy.");
      if (auth !== "ok") return fail(401, "That password isn't right.");
      const action = path.slice(6);

      if (action === "check" && method === "GET") return json({ ok: true });

      if (action === "requests" && method === "GET") {
        const [requests, blocked] = await Promise.all([allRequests(s), getBlocked(s)]);
        return json({ requests, blocked, taken: takenFrom(requests) });
      }

      if (action === "decide" && method === "POST") {
        const b = await readBody(req);
        const code = cleanCode(b?.code);
        if (!STATUSES.includes(b?.status)) return fail(400, "Unknown status.");
        const r = await s.get(`requests/${code}`, { type: "json" });
        if (!r) return fail(404, "That request no longer exists.");
        if (b.status === "approved") {
          const requests = await allRequests(s);
          const taken = takenFrom(requests, code)[r.date] || [];
          const clash = blocksFor(r.time, r.duration).some(x => taken.includes(x));
          if (clash && !b.force) {
            const other = requests.find(o => o.status === "approved" && o.code !== code && o.date === r.date &&
              blocksFor(o.time, o.duration).some(x => blocksFor(r.time, r.duration).includes(x)));
            return fail(409, `This overlaps ${other ? other.name + "'s" : "another"} approved visit that day.`, { conflict: true });
          }
        }
        const updated = { ...r, status: b.status, ownerNote: clip(b.note, 1000), updatedAt: Date.now() };
        await s.setJSON(`requests/${code}`, updated);
        return json({ ok: true, request: updated });
      }

      if (action === "block" && method === "POST") {
        const b = await readBody(req);
        if (!validDateKey(b?.date)) return fail(400, "Bad date.");
        const blocked = await getBlocked(s);
        if (b.closed) blocked[b.date] = true; else delete blocked[b.date];
        // tidy past dates
        const cutoff = keyOf(new Date(Date.now() - 7 * 864e5));
        for (const k in blocked) if (k < cutoff) delete blocked[k];
        await s.setJSON("settings/blocked", blocked);
        return json({ ok: true, blocked });
      }

      if (action === "drop" && method === "POST") {
        const b = await readBody(req);
        if (!b) return fail(400, "Bad request.");
        const d = await getDrop(s);
        if (typeof b.public === "boolean") d.public = b.public;
        if (typeof b.racks === "boolean") d.racks = b.racks;
        if (b.mark && Number.isInteger(b.mark.n) && b.mark.n > 0 && b.mark.n < 1000)
          b.sold = b.mark.sold ? [...d.sold, b.mark.n] : d.sold.filter(n => n !== b.mark.n);
        if (Array.isArray(b.sold)) d.sold = [...new Set(b.sold.map(Number).filter(n => Number.isInteger(n) && n > 0 && n < 1000))].sort((x, y) => x - y);
        await s.setJSON("settings/drop", d);
        return json({ ok: true, ...d });
      }

      if (action === "add" && method === "POST") {
        const b = await readBody(req);
        if (!b) return fail(400, "Bad request.");
        const item = {
          date: clip(b.date, 10), time: clip(b.time, 5), duration: Number(b.duration),
          name: clip(b.name, 80), phone: clip(b.phone, 30), email: clip(b.email, 120),
          contact: "Text", size: "1", notes: clip(b.notes, 1000)
        };
        if (!validDateKey(item.date)) return fail(400, "Pick a day.");
        if (!ALL_SLOTS.includes(item.time)) return fail(400, "Pick a start time.");
        if (!DURATIONS.includes(item.duration)) return fail(400, "Pick how long the visit is.");
        if (!item.name) return fail(400, "Add a name so you know who's coming.");
        const requests = await allRequests(s);
        const taken = takenFrom(requests)[item.date] || [];
        if (blocksFor(item.time, item.duration).some(x => taken.includes(x) || !ALL_SLOTS.includes(x)))
          return fail(409, "That time overlaps another approved visit or runs past closing.");
        let code = newCode();
        while (await s.get(`requests/${code}`)) code = newCode();
        const now = Date.now();
        const record = { ...item, code, status: "approved", source: "manual", ownerNote: "", createdAt: now, updatedAt: now };
        await s.setJSON(`requests/${code}`, record);
        return json({ ok: true, request: record });
      }

      if (action === "reviews" && method === "GET") {
        const [reviews, invites] = await Promise.all([listJSON(s, "reviews/"), listJSON(s, "invites/")]);
        return json({ reviews, invites });
      }

      if (action === "review" && method === "POST") {
        const b = await readBody(req);
        const code = cleanCode(b?.code);
        if (!["published", "hidden", "pending"].includes(b?.status)) return fail(400, "Unknown status.");
        const r = await s.get(`reviews/${code}`, { type: "json" });
        if (!r) return fail(404, "That review no longer exists.");
        const updated = { ...r, status: b.status, updatedAt: Date.now() };
        await s.setJSON(`reviews/${code}`, updated);
        return json({ ok: true, review: updated });
      }

      if (action === "review-delete" && method === "POST") {
        const b = await readBody(req);
        await s.delete(`reviews/${cleanCode(b?.code)}`);
        return json({ ok: true });
      }

      if (action === "invite" && method === "POST") {
        const b = await readBody(req);
        let code = newCode();
        while (await s.get(`requests/${code}`) || await s.get(`invites/${code}`)) code = newCode();
        await s.setJSON(`invites/${code}`, { code, label: clip(b?.label, 60), createdAt: Date.now() });
        return json({ ok: true, code });
      }

      if (action === "invite-delete" && method === "POST") {
        const b = await readBody(req);
        await s.delete(`invites/${cleanCode(b?.code)}`);
        return json({ ok: true });
      }

      if (action === "stats" && method === "GET") {
        const days = [1, 7, 30].includes(Number(url.searchParams.get("days"))) ? Number(url.searchParams.get("days")) : 1;
        return json(await statsFor(s, days));
      }

      if (action === "stats-reset" && method === "POST") {
        const { blobs } = await s.list({ prefix: "stats/" });
        await Promise.all(blobs.map(b => s.delete(b.key)));
        return json({ ok: true, cleared: blobs.length });
      }

      if (action === "delete" && method === "POST") {
        const b = await readBody(req);
        await s.delete(`requests/${cleanCode(b?.code)}`);
        return json({ ok: true });
      }
    }

    return fail(404, "Not found.");
  } catch (e) {
    console.error(e);
    return fail(500, "Something went wrong on our end. Please try again, or text me instead.");
  }
};
