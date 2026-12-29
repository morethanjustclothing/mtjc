import { CONFIG, isRequestOnly, keyOf, fmtDur, fmtRange, fmtDate, fmtCode, ALL_SLOTS, blocksFor } from "./config.mjs";
import { initDrop, jacketName } from "./drop.mjs";
import { PIECES } from "./racks-data.mjs";
import { makeCalendar, today } from "./calendar.mjs";

const $ = id => document.getElementById(id);
const KEY = "mtjc-owner";
const local = {
  get() { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY); } catch { return null; } },
  set(v, remember) { try { (remember ? localStorage : sessionStorage).setItem(KEY, v); } catch {} },
  clear() { try { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); } catch {} }
};

const state = { key: local.get(), requests: [], blocked: {}, taken: {}, filter: "pending", busy: false, reviews: [], invites: [], revFilter: "pending" };
const reviewUrl = code => `${location.origin}/review?code=${fmtCode(code)}`;

async function api(path, body) {
  const r = await fetch("/api/owner/" + path, {
    method: body ? "POST" : "GET", cache: "no-store",
    headers: { "x-owner-key": state.key || "", ...(body ? { "content-type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401) { signOut("Your password changed or expired. Please sign in again."); throw new Error(d.error); }
  if (!r.ok) { const e = new Error(d.error || "Something went wrong."); e.status = r.status; e.data = d; throw e; }
  return d;
}

function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 3500);
}

/* ---------- sign in ---------- */
function showLogin(msg) {
  $("loginView").hidden = false; $("dropMount").hidden = true; $("newLook").hidden = true; $("dash").hidden = true; $("revDash").hidden = true; $("statsDash").hidden = true; $("signOut").hidden = true;
  $("loginErr").textContent = msg || ""; $("f-pass").focus();
}
function signOut(msg) { local.clear(); state.key = null; showLogin(msg); }
$("signOut").onclick = () => signOut();

$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const pass = $("f-pass").value;
  if (!pass) return $("loginErr").textContent = "Enter your password.";
  state.key = pass; $("loginBtn").disabled = true;
  try {
    const r = await fetch("/api/owner/check", { headers: { "x-owner-key": pass }, cache: "no-store" });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { state.key = null; $("loginErr").textContent = d.error || "Couldn't sign in."; return; }
    local.set(pass, $("f-remember").checked);
    $("f-pass").value = "";
    start();
  } catch { $("loginErr").textContent = "Couldn't reach the site. Check your connection and try again."; }
  finally { $("loginBtn").disabled = false; }
});

/* ---------- calendar ---------- */
const cal = makeCalendar({
  els: { days: $("days"), month: $("monthLabel"), prev: $("prev"), next: $("next"), dows: $("dows") },
  mode: "owner",
  getAvail: () => ({ blocked: state.blocked, taken: state.taken }),
  countFor: k => state.requests.filter(r => r.status === "approved" && r.date === k).length,
  onPick: async k => {
    const closed = !state.blocked[k];
    if (closed) state.blocked[k] = true; else delete state.blocked[k];
    cal.render();
    try {
      const d = await api("block", { date: k, closed });
      state.blocked = d.blocked; cal.render();
      toast(`${fmtDate(k)} ${closed ? "closed" : "reopened"}.`);
    } catch (e) { toast(e.message); load(); }
  }
});

/* ---------- requests ---------- */
async function load() {
  try {
    const d = await api("requests");
    state.requests = d.requests; state.blocked = d.blocked; state.taken = d.taken;
    $("updated").textContent = `Updated ${new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}. Refreshes on its own every 30 seconds.`;
    render(); fillTimes();
  } catch (e) { if (e.status) $("updated").textContent = e.message; }
}

const isPast = r => r.date < keyOf(today());
function render() {
  cal.render();
  const up = state.requests.filter(r => !isPast(r));
  const n = s => up.filter(r => r.status === s).length;
  $("counts").innerHTML = "";
  for (const [label, v] of [["Pending", n("pending")], ["Upcoming visits", n("approved")]]) {
    const d = document.createElement("div"); d.innerHTML = `<b></b><div class="muted"></div>`;
    d.querySelector("b").textContent = v; d.querySelector("div").textContent = label; $("counts").append(d);
  }
  const f = state.filter;
  let list = f === "past" ? state.requests.filter(isPast) : up.filter(r => r.status === f);
  list.sort((a, b) => f === "past" ? (b.date + b.time).localeCompare(a.date + a.time) : (a.date + a.time).localeCompare(b.date + b.time));
  if (!list.length) {
    const p = document.createElement("p"); p.className = "muted";
    p.textContent = { pending: "No pending requests. New ones show up here as soon as they come in.", approved: "No upcoming approved visits.", declined: "No declined requests.", past: "No past visits yet." }[f];
    $("list").replaceChildren(p); return;
  }
  $("list").replaceChildren(...list.map(card));
}
document.querySelectorAll("#tabs button").forEach(b => b.onclick = () => {
  state.filter = b.dataset.f;
  document.querySelectorAll("#tabs button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  render();
});

function messageFor(r, status, note) {
  const when = `${fmtDate(r.date)}, ${fmtRange(r.time, r.duration)}`;
  const first = r.name.split(" ")[0];
  if (status === "approved") return `Hi ${first}, your visit to ${CONFIG.name} on ${when} is confirmed.${note ? " " + note : ""} I'll send the address and arrival details shortly. Your request code is ${fmtCode(r.code)}.`;
  if (status === "declined") return `Hi ${first}, thanks for your request for ${when}. Unfortunately that time doesn't work.${note ? " " + note : ""} Feel free to request another time on the website.`;
  return `Hi ${first}, this is ${CONFIG.name} about your visit request for ${when}.`;
}

function card(r) {
  const c = document.createElement("div"); c.className = "req";
  const top = document.createElement("div"); top.className = "top2";
  const w = document.createElement("span"); w.className = "when"; w.textContent = `${fmtDate(r.date)} · ${fmtRange(r.time, r.duration)}`;
  const p = document.createElement("span"); p.className = "pill " + r.status; p.textContent = r.status;
  top.append(w, p); c.append(top);

  const who = document.createElement("div");
  const nm = document.createElement("strong"); nm.textContent = r.name;
  const meta = document.createElement("span"); meta.className = "muted";
  meta.textContent = ` · ${fmtDur(r.duration)} · ${r.size} ${r.size === "1" ? "person" : "people"} · prefers ${r.contact.toLowerCase()}${isRequestOnly(r.date) ? " · weekend request" : ""}${r.source === "manual" ? " · added by you" : ""}`;
  const contact = document.createElement("div"); contact.className = "muted contact-line"; contact.textContent = `${r.phone} · ${r.email}`;
  const sent = document.createElement("div"); sent.className = "muted";
  sent.textContent = `Code ${fmtCode(r.code)} · sent ${new Date(r.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`;
  who.append(nm, meta, contact, sent); c.append(who);
  if (r.notes) { const n = document.createElement("p"); n.className = "muted"; n.textContent = `“${r.notes}”`; c.append(n); }

  const a = document.createElement("div"); a.className = "actions";
  const ta = document.createElement("textarea"); ta.rows = 1; ta.id = "note-" + r.code; ta.value = r.ownerNote || "";
  ta.placeholder = "Note they'll see (optional), e.g. “Can you do 2 PM instead?”";
  const btn = (label, fn, disabled) => { const b = document.createElement("button"); b.type = "button"; b.className = "btn2 small"; b.textContent = label; b.disabled = !!disabled; b.onclick = fn; return b; };
  a.append(ta,
    btn(r.status === "approved" ? "Approved" : "Approve", () => decide(r, "approved", ta.value), r.status === "approved"),
    btn(r.status === "declined" ? "Declined" : "Decline", () => decide(r, "declined", ta.value), r.status === "declined"));
  if (r.status !== "pending") a.append(btn("Back to pending", () => decide(r, "pending", ta.value)));
  c.append(a);

  // reach out
  const reach = document.createElement("div"); reach.className = "actions";
  const msg = messageFor(r, r.status, r.ownerNote);
  const digits = r.phone.replace(/[^\d+]/g, "");
  const link = (label, href) => { const l = document.createElement("a"); l.className = "btn2 small"; l.style.textDecoration = "none"; l.style.color = "inherit"; l.textContent = label; l.href = href; return l; };
  reach.append(
    link("Text", `sms:${digits}?&body=${encodeURIComponent(msg)}`),
    link("Call", `tel:${digits}`),
    link("Email", `mailto:${r.email}?subject=${encodeURIComponent(`Your visit to ${CONFIG.name}`)}&body=${encodeURIComponent(msg)}`),
    btn("Copy message", async ev => {
      try { await navigator.clipboard.writeText(msg); toast("Message copied."); } catch { toast(msg); }
    })
  );
  if (r.status === "approved") {
    const rmsg = `Hi ${r.name.split(" ")[0]}, thanks for visiting ${CONFIG.name}! If you have a minute, I'd love a review: ${reviewUrl(r.code)}`;
    reach.append(
      link("Text review link", `sms:${digits}?&body=${encodeURIComponent(rmsg)}`),
      btn("Copy review link", async () => { try { await navigator.clipboard.writeText(rmsg); toast("Review message copied."); } catch { toast(reviewUrl(r.code)); } })
    );
  }
  const del = btn("Delete", () => {
    if (del.dataset.confirm) return remove(r);
    del.dataset.confirm = "1"; del.textContent = "Tap again to delete"; del.classList.add("err");
    setTimeout(() => { del.dataset.confirm = ""; del.textContent = "Delete"; del.classList.remove("err"); }, 4000);
  });
  del.style.marginLeft = "auto";
  reach.append(del);
  c.append(reach);
  return c;
}

async function decide(r, status, note, force) {
  try {
    await api("decide", { code: r.code, status, note, force });
    toast(status === "approved" ? `Approved ${r.name}. Use Text or Email to let them know.` : status === "declined" ? `Declined ${r.name}.` : "Moved back to pending.");
    await load();
  } catch (e) {
    if (e.data?.conflict) {
      toast(e.message + " Decline the other one first, or tap Approve again to double-book.");
      if (decide.pending === r.code) { decide.pending = null; return decide(r, status, note, true); }
      decide.pending = r.code; setTimeout(() => { decide.pending = null; }, 6000);
    } else toast(e.message);
  }
}
async function remove(r) {
  try { await api("delete", { code: r.code }); toast("Request deleted."); load(); } catch (e) { toast(e.message); }
}

/* ---------- start ---------- */
let timer;
function start() {
  try { localStorage.setItem("mtjc-notrack", "1"); } catch {} // this device is yours: never count its visits, even after signing out
  $("loginView").hidden = true; $("dash").hidden = false; $("revDash").hidden = false; $("statsDash").hidden = false; $("newLook").hidden = !dropReady; $("signOut").hidden = false;
  load(); loadReviews(); loadDrop(); loadStats(); clearInterval(timer);
  timer = setInterval(() => { if (!document.hidden && state.key) { load(); loadReviews(); loadStats(); } }, 30000);
}
if (state.key) {
  fetch("/api/owner/check", { headers: { "x-owner-key": state.key }, cache: "no-store" })
    .then(r => r.ok ? start() : r.status === 401 ? signOut("Please sign in again.") : r.json().then(d => showLogin(d.error)))
    .catch(() => showLogin("Couldn't reach the site. Check your connection."));
} else showLogin();

/* ---------- reviews ---------- */
async function loadReviews() {
  try {
    const d = await api("reviews");
    state.reviews = d.reviews; state.invites = d.invites;
    renderReviews();
  } catch (e) { if (e.status) $("revList").textContent = e.message; }
}
document.querySelectorAll("#revTabs button").forEach(b => b.onclick = () => {
  state.revFilter = b.dataset.f;
  document.querySelectorAll("#revTabs button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  renderReviews();
});
function stars(n) {
  const s = document.createElement("span"); s.className = "starline"; s.setAttribute("aria-label", `${n} out of 5 stars`);
  s.innerHTML = "★".repeat(n) + `<span class="dim">${"★".repeat(5 - n)}</span>`; return s;
}
function renderReviews() {
  const pending = state.reviews.filter(r => r.status === "pending").length;
  $("revTabs").querySelector('[data-f="pending"]').textContent = pending ? `Waiting for you (${pending})` : "Waiting for you";
  const f = state.revFilter;
  if (f === "links") {
    const list = [...state.invites].sort((a, b) => b.createdAt - a.createdAt);
    if (!list.length) { $("revList").innerHTML = '<p class="muted">No unused links. Links disappear from here once someone uses them.</p>'; return; }
    $("revList").replaceChildren(...list.map(inv => {
      const c = document.createElement("div"); c.className = "req";
      const t = document.createElement("strong"); t.textContent = inv.label || "Review link";
      const m = document.createElement("span"); m.className = "muted";
      m.textContent = `Created ${new Date(inv.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
      c.append(t, m, linkBox(inv.code));
      const a = document.createElement("div"); a.className = "actions";
      const del = document.createElement("button"); del.className = "btn2 small"; del.textContent = "Cancel link";
      del.onclick = async () => { try { await api("invite-delete", { code: inv.code }); toast("Link cancelled."); loadReviews(); } catch (e) { toast(e.message); } };
      a.append(del); c.append(a);
      return c;
    }));
    return;
  }
  const list = state.reviews.filter(r => r.status === f).sort((a, b) => b.createdAt - a.createdAt);
  if (!list.length) {
    $("revList").innerHTML = `<p class="muted">${{ pending: "No new reviews. They show up here when a shopper uses a review link.", published: "No published reviews yet. Published reviews appear at the bottom of the website.", hidden: "No hidden reviews." }[f]}</p>`;
    return;
  }
  $("revList").replaceChildren(...list.map(r => {
    const c = document.createElement("div"); c.className = "req";
    const top = document.createElement("div"); top.className = "top2";
    const who = document.createElement("strong"); who.textContent = r.name;
    top.append(stars(r.rating), who);
    const t = document.createElement("p"); t.textContent = r.text;
    const m = document.createElement("span"); m.className = "muted";
    m.textContent = `Sent ${new Date(r.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` +
      (r.visitDate ? ` · visit on ${fmtDate(r.visitDate)}` : " · walk-in link");
    const a = document.createElement("div"); a.className = "actions";
    const b = (label, fn) => { const x = document.createElement("button"); x.type = "button"; x.className = "btn2 small"; x.textContent = label; x.onclick = fn; return x; };
    const set = status => async () => { try { await api("review", { code: r.code, status }); toast(status === "published" ? "Published. It's now on the website." : status === "hidden" ? "Hidden from the website." : "Moved back to waiting."); loadReviews(); } catch (e) { toast(e.message); } };
    if (r.status !== "published") a.append(b("Publish", set("published")));
    if (r.status !== "hidden") a.append(b("Hide", set("hidden")));
    const del = b("Delete", () => {
      if (del.dataset.confirm) return api("review-delete", { code: r.code }).then(() => { toast("Review deleted."); loadReviews(); }).catch(e => toast(e.message));
      del.dataset.confirm = "1"; del.textContent = "Tap again to delete"; del.classList.add("err");
      setTimeout(() => { del.dataset.confirm = ""; del.textContent = "Delete"; del.classList.remove("err"); }, 4000);
    });
    del.style.marginLeft = "auto"; a.append(del);
    c.append(top, t, m, a);
    return c;
  }));
}
function linkBox(code) {
  const url = reviewUrl(code);
  const box = document.createElement("div"); box.className = "linkbox";
  const inp = document.createElement("input"); inp.readOnly = true; inp.value = url; inp.setAttribute("aria-label", "Review link"); inp.onclick = () => inp.select();
  const msg = `Thanks for shopping at ${CONFIG.name}! If you have a minute, I'd love a review: ${url}`;
  const copy = document.createElement("button"); copy.type = "button"; copy.className = "btn2 small"; copy.textContent = "Copy link";
  copy.onclick = async () => { try { await navigator.clipboard.writeText(url); toast("Link copied."); } catch { inp.select(); toast("Selected. Press copy on your device."); } };
  const text = document.createElement("a"); text.className = "btn2 small"; text.style.cssText = "text-decoration:none;color:inherit"; text.textContent = "Text it"; text.href = `sms:?&body=${encodeURIComponent(msg)}`;
  const mail = document.createElement("a"); mail.className = "btn2 small"; mail.style.cssText = "text-decoration:none;color:inherit"; mail.textContent = "Email it";
  mail.href = `mailto:?subject=${encodeURIComponent("Thanks for visiting " + CONFIG.name)}&body=${encodeURIComponent(msg)}`;
  box.append(inp, copy, text, mail);
  return box;
}
$("inviteForm").addEventListener("submit", async e => {
  e.preventDefault();
  try {
    const d = await api("invite", { label: $("f-label").value.trim() });
    $("f-label").value = "";
    const out = $("inviteOut"); out.replaceChildren();
    const p = document.createElement("p"); p.className = "muted"; p.style.marginTop = "12px"; p.textContent = "Here's your link. Send it to the shopper:";
    out.append(p, linkBox(d.code));
    loadReviews();
  } catch (err) { toast(err.message); }
});

/* ---------- Carhartt Drop (owner view, with the switch that shows it to visitors) ---------- */
let dropReady = false;
async function loadDrop() {
  if (dropReady) return;
  try {
    const d = await fetch("/api/drop", { cache: "no-store" }).then(r => r.json());
    dropReady = true;
    newLookSwitch(d.racks);
    $("dropMount").hidden = false;
    initDrop($("dropMount"), {
      owner: true, sold: d.sold, isPublic: d.public,
      saveSold: (sold, mark) => api("drop", { mark }),
      savePublic: on => api("drop", { public: on })
    });
  } catch { toast("Couldn't load the Carhartt Drop. Refresh to try again."); }
}

/* ---------- the new look: racks, cart and sliding Carhartt rows, hidden from visitors until switched on ---------- */
function newLookSwitch(on) {
  const btn = $("nlBtn"), msg = $("nlMsg");
  const paint = () => {
    btn.setAttribute("aria-checked", String(on));
    $("nlTitle").textContent = on ? "Live for visitors" : "Hidden from visitors";
    $("nlNote").textContent = on ? "Everyone visiting your site sees the new look. Flip the switch to go back to the old one." : "Only you can see the new look. Flip the switch to put it on your public site.";
  };
  paint(); $("newLook").hidden = false;
  btn.onclick = async () => {
    btn.disabled = true; msg.textContent = "Saving…";
    try { const d = await api("drop", { racks: !on }); on = d.racks; paint(); msg.textContent = on ? "The new look is now live on your site." : "The new look is hidden from visitors."; }
    catch (e) { msg.textContent = e.message || "Couldn't save. Try again."; }
    btn.disabled = false;
  };
}

/* ---------- add an appointment by hand (phone, text or in person) ---------- */
const dateIn = $("m-date"), timeSel = $("m-time"), durSel = $("m-dur"), manMsg = $("manMsg");
[30, 60, 90, 120, 150, 180].forEach(d => { const o = document.createElement("option"); o.value = d; o.textContent = fmtDur(d); durSel.append(o); });
durSel.value = "60";
const ownerFits = (k, t, dur) => { const taken = state.taken[k] || []; return blocksFor(t, dur).every(b => ALL_SLOTS.includes(b) && !taken.includes(b)); };
function fillTimes() {
  const k = dateIn.value, dur = Number(durSel.value), prev = timeSel.value;
  timeSel.replaceChildren();
  const add = (v, t, dis) => { const o = document.createElement("option"); o.value = v; o.textContent = t; o.disabled = !!dis; timeSel.append(o); };
  if (!k) { add("", "Pick a day first", true); return; }
  const ok = ALL_SLOTS.filter(t => ownerFits(k, t, dur));
  if (!ok.length) { add("", "No open time that long on this day", true); return; }
  ok.forEach(t => add(t, fmtRange(t, dur)));
  if (ok.includes(prev)) timeSel.value = prev;
}
dateIn.min = keyOf(today());
dateIn.value = keyOf(today());
dateIn.onchange = () => { manMsg.textContent = state.blocked[dateIn.value] ? "This day is closed to visitors. You can still add your own appointment." : ""; fillTimes(); };
durSel.onchange = fillTimes;
fillTimes();
$("manForm").addEventListener("submit", async e => {
  e.preventDefault();
  const k = dateIn.value, t = timeSel.value, dur = Number(durSel.value), name = $("m-name").value.trim();
  if (!k) return manMsg.textContent = "Pick a day.";
  if (k < keyOf(today())) return manMsg.textContent = "That day has already passed.";
  if (!t) return manMsg.textContent = "Pick a time.";
  if (!name) { $("m-name").focus(); return manMsg.textContent = "Add a name so you know who's coming."; }
  $("manBtn").disabled = true; manMsg.textContent = "Saving…";
  try {
    await api("add", { date: k, time: t, duration: dur, name, phone: $("m-phone").value.trim(), email: $("m-email").value.trim(), notes: $("m-notes").value.trim() });
    manMsg.textContent = `Added: ${fmtDate(k)}, ${fmtRange(t, dur)} for ${name}. Those times are now blocked for visitors.`;
    ["m-name", "m-phone", "m-email", "m-notes"].forEach(id => $(id).value = "");
    await load();
  } catch (err) { manMsg.textContent = err.message || "Couldn't save. Try again."; }
  finally { $("manBtn").disabled = false; }
});

/* ---------- visitors and clicks ---------- */
const stat = { days: 1, data: null, all: false };
const nf = n => Number(n || 0).toLocaleString("en-US");
const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : "—";
const dayLabel = (k, opts) => new Date(k + "T12:00:00").toLocaleDateString("en-US", opts);
const hourLabel = h => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;

async function loadStats() {
  try {
    stat.data = await api(`stats?days=${stat.days}`);
    renderStats();
  } catch (e) { if (e.status) $("stUpdated").textContent = e.message; }
}
document.querySelectorAll("#statTabs button").forEach(b => b.onclick = () => {
  stat.days = Number(b.dataset.d);
  document.querySelectorAll("#statTabs button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
  loadStats();
});

function renderStats() {
  const d = stat.data, t = d.totals;
  const span = d.days === 1 ? "today" : `in the last ${d.days} days`;
  $("stTiles").replaceChildren(...[
    [t.visitors, "Visitors", `different people ${span}`],
    [t.views, "Page views", `pages loaded ${span}`],
    [t.opened, "Jacket views", "jackets opened to see photos"],
    [t.checkout, "Checkout clicks", "taps on “I want this jacket”"],
    [t.requests, "Visit requests", "appointment requests sent"]
  ].map(([v, name, sub]) => {
    const el = document.createElement("div"); el.className = "st-tile";
    const b = document.createElement("b"); b.textContent = nf(v);
    const h = document.createElement("span"); h.style.cssText = "color:var(--ink);font-weight:600"; h.textContent = name;
    const p = document.createElement("span"); p.textContent = sub;
    el.append(b, h, p); return el;
  }));

  $("stChartTitle").textContent = d.days === 1 ? "Page views by hour, today" : `Page views by day, last ${d.days} days`;
  const pts = d.days === 1
    ? d.series.map(x => ({ v: x.views, tick: x.h % 6 === 0 ? hourLabel(x.h) : "", tip: `${hourLabel(x.h)}–${hourLabel((x.h + 1) % 24)} · ${nf(x.views)} page view${x.views === 1 ? "" : "s"}` }))
    : d.series.map((x, i) => ({
        v: x.views,
        tick: d.days === 7 ? dayLabel(x.d, { weekday: "short" }) : (i % 5 === 0 || i === d.series.length - 1) ? dayLabel(x.d, { month: "short", day: "numeric" }) : "",
        tip: `${dayLabel(x.d, { weekday: "short", month: "short", day: "numeric" })} · ${nf(x.views)} page view${x.views === 1 ? "" : "s"} · ${nf(x.visitors)} visitor${x.visitors === 1 ? "" : "s"}`
      }));
  barChart($("stChart"), pts, d.days === 1 ? "Page views by hour" : "Page views by day");

  const list = (el, rows, total, empty) => {
    if (!rows.length) { el.innerHTML = `<p class="muted st-list">${empty}</p>`; return; }
    const box = document.createElement("div"); box.className = "st-list";
    for (const r of rows) {
      const row = document.createElement("div"); row.className = "st-row";
      const name = document.createElement("span"); name.textContent = r.name;
      const n = document.createElement("span"); n.className = "n"; n.textContent = nf(r.count);
      if (total) { const sm = document.createElement("small"); sm.textContent = pct(r.count, total); n.append(sm); }
      const bar = document.createElement("div"); bar.className = "st-bar";
      const i = document.createElement("i"); i.style.width = `${total ? Math.max(2, r.count / total * 100) : 0}%`; bar.append(i);
      row.append(name, n, bar); box.append(row);
    }
    el.replaceChildren(box);
  };
  list($("stSources"), d.sources, t.visits, "No visits yet.");
  const devName = { phone: "Phone", computer: "Computer", tablet: "Tablet" };
  list($("stDevices"), d.devices.map(x => ({ ...x, name: devName[x.name] || x.name })), t.visitors, "No visitors yet.");
  const btnRows = [["availability", "See availability"], ["visit", "Request a visit (drop)"], ["maps", "Open in Google Maps"]]
    .map(([k, name]) => ({ name, count: d.buttons[k] || 0 })).concat([{ name: "Visit requests sent", count: t.requests }]);
  const btnMax = Math.max(1, ...btnRows.map(r => r.count));
  list($("stButtons"), btnRows, 0, "");
  $("stButtons").querySelectorAll(".st-bar i").forEach((i, k) => i.style.width = `${btnRows[k].count ? Math.max(2, btnRows[k].count / btnMax * 100) : 0}%`);

  const jk = d.jackets, show = stat.all ? jk : jk.slice(0, 10);
  const tb = $("stJackets"); tb.replaceChildren();
  if (!jk.length) {
    tb.innerHTML = `<tbody><tr><td class="muted" style="text-align:left">No jacket activity ${span}. Jackets show up here once visitors scroll the drop.</td></tr></tbody>`;
  } else {
    const head = document.createElement("thead"); head.innerHTML = "<tr><th>No.</th><th>Jacket</th><th>Seen</th><th>Opened</th><th>Checkout</th><th>Opened / seen</th></tr>";
    const body = document.createElement("tbody");
    for (const j of show) {
      const tr = document.createElement("tr");
      [String(j.n).padStart(3, "0"), jacketName(j.n) || (PIECES.find(p => p.n === j.n) || {}).name || "—", nf(j.seen), nf(j.opened), nf(j.checkout), pct(Math.min(j.opened, j.seen), j.seen)]
        .forEach(v => { const td = document.createElement("td"); td.textContent = v; tr.append(td); });
      body.append(tr);
    }
    tb.append(head, body);
  }
  $("stMore").hidden = jk.length <= 10;
  $("stMore").textContent = stat.all ? "Show top 10" : `Show all ${jk.length} jackets`;
  $("stUpdated").textContent = `Updated ${new Date(d.updatedAt).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })} (Eastern time). Refreshes every 30 seconds.`;
}
$("stMore").onclick = () => { stat.all = !stat.all; renderStats(); };
$("stReset").onclick = async () => {
  const b = $("stReset");
  if (!b.dataset.confirm) {
    b.dataset.confirm = "1"; b.textContent = "Tap again to clear everything"; b.classList.add("err");
    setTimeout(() => { b.dataset.confirm = ""; b.textContent = "Clear all visitor data"; b.classList.remove("err"); }, 4000);
    return;
  }
  b.dataset.confirm = ""; b.textContent = "Clear all visitor data"; b.classList.remove("err");
  try { await api("stats-reset", {}); toast("Visitor data cleared."); loadStats(); } catch (e) { toast(e.message); }
};

/* single-series bar chart: one bar per hour or day, value on hover or focus */
function barChart(el, pts, name) {
  const W = Math.max(280, el.clientWidth || 600), H = 200, L = 36, R = 6, T = 10, B = 26;
  const max = Math.max(0, ...pts.map(p => p.v));
  const step = (() => { if (max <= 4) return 1; const raw = max / 4, p = 10 ** Math.floor(Math.log10(raw)), f = raw / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; })();
  const top = Math.max(step, Math.ceil(max / step) * step);
  const y = v => T + (H - T - B) * (1 - v / top);
  const slot = (W - L - R) / pts.length, bw = Math.max(2, Math.min(28, slot - 2));
  const NS = "http://www.w3.org/2000/svg";
  const mk = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (text != null) e.textContent = text; return e; };
  const svg = mk("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": `${name}. Highest: ${max}.` });
  for (let v = 0; v <= top; v += step) {
    svg.append(mk("line", { class: "grid", x1: L, x2: W - R, y1: y(v), y2: y(v) }));
    svg.append(mk("text", { class: "axis", x: L - 8, y: y(v) + 4, "text-anchor": "end" }, nf(v)));
  }
  const tip = document.createElement("div"); tip.className = "st-tipbox"; tip.hidden = true;
  pts.forEach((p, i) => {
    const cx = L + slot * i + slot / 2, x = cx - bw / 2, y0 = y(0);
    let bar = null;
    if (p.v > 0) {
      const yt = y(p.v), r = Math.min(4, bw / 2, y0 - yt);
      bar = mk("path", { class: "bar", d: `M${x},${y0}V${yt + r}Q${x},${yt} ${x + r},${yt}H${x + bw - r}Q${x + bw},${yt} ${x + bw},${yt + r}V${y0}Z` });
      svg.append(bar);
    }
    if (p.tick) svg.append(mk("text", { class: "axis", x: cx, y: H - 8, "text-anchor": "middle" }, p.tick));
    const hit = mk("rect", { class: "hit", x: L + slot * i, y: T, width: slot, height: H - T - B, tabindex: "0", "aria-label": p.tip });
    const on = () => { bar?.classList.add("on"); tip.textContent = p.tip; tip.hidden = false; tip.style.left = `${Math.min(Math.max(cx, 90), W - 90)}px`; tip.style.top = `${p.v > 0 ? y(p.v) : y0}px`; };
    const off = () => { bar?.classList.remove("on"); tip.hidden = true; };
    hit.addEventListener("mouseenter", on); hit.addEventListener("mouseleave", off);
    hit.addEventListener("focus", on); hit.addEventListener("blur", off);
    hit.addEventListener("touchstart", on, { passive: true });
    svg.append(hit);
  });
  svg.append(mk("line", { x1: L, x2: W - R, y1: y(0), y2: y(0), stroke: "var(--ink)", "stroke-width": 1 }));
  const parts = [svg, tip];
  if (max === 0) { const z = document.createElement("p"); z.className = "muted"; z.style.cssText = "position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);margin:0"; z.textContent = "No visits yet in this period."; parts.push(z); }
  el.replaceChildren(...parts);
}
let stResize;
window.addEventListener("resize", () => { clearTimeout(stResize); stResize = setTimeout(() => { if (stat.data && !$("statsDash").hidden) renderStats(); }, 150); });
