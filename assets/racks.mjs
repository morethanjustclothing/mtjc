/* ===== The new look =====
   Fresh Pickups racks (each with its own shoppable photo), the shopping cart, the two big buttons up top
   and the sliding Carhartt rows. app.mjs starts this only when the owner has switched the new look on,
   or when the owner opens the private preview (/?preview=new).
   Pages inside the site use the address after the #:  #rack-pants  #piece-225  #cart */
import { CONFIG } from "./config.mjs";
import { PIECES, RACKS, BRANDS, OUTLINES, MODEL, SOON, NOT_WORN, isTall, isWorn } from "./racks-data.mjs";
import { DROP, SOLD, closeViewer } from "./drop.mjs";

const SHIP = 9.99;
const $ = id => document.getElementById(id);
const root = document.documentElement;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const usd = v => `$${v.toFixed(2)}`;
const priceText = p => SOLD.has(p.n) ? "Sold" : SOON.includes(p.n) ? "Coming soon" : typeof p.price === "number" ? usd(p.price) : "Price coming";
const img = (p, k, small) => `/img/racks/${p.n}-${k}${small ? "-s" : ""}.webp`;
const sub = p => p.type + (p.size ? ` · ${p.size}` : "");
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const emit = ev => { try { window.dispatchEvent(new CustomEvent("mtjc:track", { detail: ev })); } catch {} };
const pieceBy = n => PIECES.find(p => p.n === n);
/* Denim shows its cut-out back tab on cards and in the cart; everything else shows its first photo. */
const isTab = n => !!(rackOf(n) || {}).tabs;
const cardImg = p => isTab(p.n) ? `/img/racks/${p.n}-t.webp` : img(p, 1, true);
const rackOf = n => RACKS.find(r => r.pieces.some(p => p.n === n));
const wantText = type => ({ Pants: "I want these", Jeans: "I want these", Shorts: "I want these", Shirt: "I want this shirt", Tee: "I want this tee", Vest: "I want this vest" }[type] || "I want this jacket");

let OPT = { owner: false, markSold: null };

/* ---------- cart (kept on this device) ---------- */
const CART = "mtjc-cart";
const lookup = n => {
  const p = pieceBy(n);
  if (p) return { n, name: p.name, sub: sub(p), price: p.price, payLink: p.payLink, src: cardImg(p), tab: isTab(n), href: `#piece-${n}` };
  const d = DROP.find(x => x.n === n);
  return d ? { n, name: d.name, sub: (d.kind === "vest" ? "Vest" : "Jacket") + (d.size ? ` · ${d.size}` : ""), price: d.price, payLink: d.payLink, src: d.photos[0] } : null;
};
let items = [];
try { items = (JSON.parse(localStorage.getItem(CART)) || []).map(Number).filter(n => !SOON.includes(n) && lookup(n)); } catch {}
const paints = new Set(); // add buttons on the page, repainted whenever the cart changes
function changed() {
  try { localStorage.setItem(CART, JSON.stringify(items)); } catch {}
  $("rkCount").textContent = items.length;
  const show = items.length > 0 && location.hash !== "#cart";
  $("rkBar").hidden = !show; root.classList.toggle("rk-hascart", show);
  $("rkBarText").textContent = `${items.length} ${items.length === 1 ? "piece" : "pieces"} in your cart`;
  paints.forEach(f => f());
}
export const cart = {
  has: n => items.includes(n),
  add(n) { if (!items.includes(n)) { items = [...items, n]; changed(); } },
  remove(n) { items = items.filter(x => x !== n); changed(); },
  open() { closeViewer(); location.hash = "#cart"; },
  /* An "I want this" button that turns into "In your cart. View cart" once tapped. */
  button(n, text, cls) {
    const b = document.createElement("button"); b.type = "button"; b.className = cls;
    const paint = () => {
      if (b.isConnected === false && b.dataset.seen) { paints.delete(paint); return; }
      if (b.isConnected) b.dataset.seen = "1";
      const on = cart.has(n); b.classList.toggle("rk-in", on); b.textContent = on ? "In your cart. View cart" : text;
    };
    b.onclick = () => cart.has(n) ? cart.open() : cart.add(n);
    paints.add(paint); paint(); return b;
  }
};

const rackName = r => esc(r.name).replace("&amp; ", "&amp;&nbsp;");

/* ---------- homepage pieces ---------- */
function buildHome() {
  root.classList.add("new-look");
  const nav = document.querySelector(".nav");
  const c = document.createElement("a"); c.href = "#cart"; c.className = "rk-cartlink"; c.innerHTML = `Cart (<span id="rkCount">0</span>)`; nav.append(c);

  const jump = document.createElement("div"); jump.className = "wrap rk-jump";
  jump.innerHTML = `<a href="#fresh">Fresh Pickups</a><a href="#drop" id="rkToDrop">Carhartt Drop</a>`;
  document.querySelector(".banner").before(jump);
  if (!OPT.drop) { $("rkToDrop").remove(); jump.style.gridTemplateColumns = "1fr"; }

  const home = document.createElement("div"); home.id = "rkHome";
  home.innerHTML = `<section id="fresh"><div class="wrap"><h2>Shop the racks</h2>
    <p class="rk-lede">Pick a rack, tap a piece. Everything is one of one.</p>
    <div class="rk-feats">${RACKS.map(r => `<a class="rk-feat" href="#rack-${r.id}"><img src="/img/racks/${r.id}-s.webp" srcset="/img/racks/${r.id}-s.webp 900w, /img/racks/${r.id}.webp 1800w" sizes="(max-width:600px) 100vw, 350px" alt="${esc(r.alt)}"><span class="t"><span class="eyebrow">${r.date} · ${r.pieces.length} ${r.unit}</span><span class="n">${rackName(r)}</span><span class="cta rk-w">Shop this rack</span></span></a>`).join("")}</div>
  </div></section>`;
  $("dropMount").before(home);

  const view = document.createElement("div"); view.id = "rkView"; view.className = "wrap"; view.hidden = true;
  $("foot").before(view);
  const bar = document.createElement("div"); bar.id = "rkBar"; bar.className = "rk-cartbar"; bar.hidden = true;
  bar.innerHTML = `<div class="wrap"><span id="rkBarText" aria-live="polite"></span><a href="#cart">View cart</a></div>`;
  document.body.append(bar);

  // tapping a link to the section you're already on should still take you there
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a && a.getAttribute("href") === location.hash && !root.classList.contains("rk-open")) { const el = $(location.hash.slice(1)); if (el) { e.preventDefault(); land(el); } }
  });
}
const land = el => el.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "start" });

/* ---------- moving between the homepage, racks, pieces and cart ---------- */
let here = { type: "home", hash: "" };
const spots = {};
let mode = "slide", brand = "", photo = 1;
function parse() {
  const h = location.hash, m = h.match(/^#(rack|piece)-([\w]+)$/);
  if (h === "#cart") return { type: "cart", hash: h };
  if (m && m[1] === "rack") { const r = RACKS.find(x => x.id === m[2]); if (r) return { type: "rack", hash: h, r }; }
  if (m && m[1] === "piece") { const p = pieceBy(Number(m[2])); if (p) return { type: "piece", hash: h, p, r: rackOf(p.n) }; }
  return { type: "home", hash: h };
}
function route(first) {
  const from = here; here = parse();
  const open = here.type !== "home";
  if (cleanView) { cleanView(); cleanView = null; }
  if (open) closeViewer();
  root.classList.toggle("rk-open", open); $("rkView").hidden = !open;
  if (here.type === "rack") { if (from.type === "home" && !first) { mode = "slide"; brand = ""; } renderRack(here.r); }
  else if (here.type === "piece") { photo = 1; renderPiece(here.p, here.r); }
  else if (here.type === "cart") { renderCart(); refreshSold(); }
  else $("rkView").replaceChildren();
  changed();
  if (open) {
    const back = here.type === "rack" && (from.type === "piece" || from.type === "cart");
    window.scrollTo(0, back ? spots[here.hash] || 0 : 0);
  } else if (first ? here.hash.length > 1 : from.type !== "home") {
    const el = here.hash.length > 1 && $(here.hash.slice(1));
    if (el) el.scrollIntoView({ block: "start" }); else if (!first) window.scrollTo(0, spots.home || 0);
  }
}
const swapTo = p => { history.replaceState(null, "", `#piece-${p.n}`); route(); };

/* ---------- a rack ---------- */
function cardHtml(p, hide) {
  return `<a class="jk${SOLD.has(p.n) ? " sold" : ""}" href="#piece-${p.n}" data-n="${p.n}"${hide ? " hidden" : ""}><span class="ph${isTab(p.n) ? " rk-tab" : ""}" style="display:block">${SOLD.has(p.n) ? '<span class="tag-sold">Sold</span>' : ""}<img src="${cardImg(p)}" alt="${esc(p.name)}, ${isTab(p.n) ? "back tab" : "front"}" loading="lazy" decoding="async"></span><span class="meta"><span class="nm">${esc(p.name)}</span><span class="sub"><span>${esc(sub(p))}</span><b>${priceText(p)}</b></span></span></a>`;
}
function renderRack(r) {
  const v = $("rkView"), B = r.brands && BRANDS.find(b => b.id === brand);
  v.innerHTML = `<a class="rk-back" href="#fresh">‹ All racks</a>
  <div class="rk-shop"><div class="rk-photo" id="rkPhoto"><img src="/img/racks/${r.id}.webp" alt="${esc(r.alt)}" draggable="false">
    <div class="rk-dim"></div><div class="rk-lit" id="rkLit"><img src="/img/racks/${r.id}.webp" alt="" draggable="false"></div>
    <span class="rk-hint"><span class="rk-desk">Move your cursor over a piece</span><span class="rk-phone">Tap a piece or slide across the rack</span></span>
    <a class="rk-pv" id="rkPv" tabindex="-1" hidden></a></div>
  <div class="rk-side"><span class="eyebrow">${r.date} · ${r.pieces.length} ${r.unit}</span><h1>${rackName(r)}</h1>
    ${r.brands ? `<div class="rk-brands" id="rkBrands" role="group" aria-label="Filter by brand">${BRANDS.map(b => `<button type="button" data-b="${b.id}" aria-label="Show ${b.name} pairs"><img src="/img/racks/tag-${b.id}.png" alt=""></button>`).join("")}</div>`
      : r.tabs ? `<p class="muted">${r.text}</p>` : `<p>${r.text} Browse the photo like you’re standing in front of it, then open any piece for more photos.</p>`}</div></div>
  <div class="rk-bar2" id="rkSlide"><h2>On this rack</h2><div class="tabs"><button type="button" data-m="slide">Slide</button><button type="button" data-m="all"></button></div></div>
  <div class="rk-note" id="rkNote" hidden><span aria-live="polite" id="rkNoteText"></span><button type="button" class="rk-text" id="rkClear">Show all pairs</button></div>
  <div class="rk-rail"></div><div class="rk-cards" id="rkCards"></div>`;
  const paint = () => {
    const b = r.brands && BRANDS.find(x => x.id === brand), list = b ? b.ids.length : r.pieces.length;
    $("rkCards").className = "rk-cards " + mode;
    $("rkCards").innerHTML = r.pieces.map(p => cardHtml(p, b && !b.ids.includes(p.n))).join("") + `<div class="rk-visit"><h3>Want to try it on?</h3><a class="cta rk-w" href="#book">Request a visit</a></div>`;
    v.querySelectorAll("[data-m]").forEach(x => { x.setAttribute("aria-pressed", String(x.dataset.m === mode)); if (x.dataset.m === "all") x.textContent = `See all${list ? " " + list : ""}`; });
    $("rkNote").hidden = !b;
    if (b) $("rkNoteText").textContent = b.ids.length ? `${b.ids.length} ${b.name} ${b.ids.length === 1 ? "pair" : "pairs"}` : `No ${b.name} pairs added yet`;
    if (r.brands) { $("rkBrands").classList.toggle("picked", !!b); $("rkBrands").querySelectorAll("button").forEach(x => x.setAttribute("aria-pressed", String(x.dataset.b === brand))); }
  };
  v.querySelectorAll("[data-m]").forEach(x => x.onclick = () => { mode = x.dataset.m; paint(); });
  $("rkClear").onclick = () => { brand = ""; paint(); };
  v.querySelectorAll("[data-b]").forEach(x => x.onclick = () => { brand = brand === x.dataset.b ? "" : x.dataset.b; paint(); $("rkCards").scrollLeft = 0; if (brand) land($("rkSlide")); });
  paint(); wirePhoto(r);
}

/* Shoppable photo: the piece under the cursor lights up and its preview pops out.
   Phone: tap or slide to light a piece up; tap the preview (or the piece again) to open it. */
function wirePhoto(r) {
  const box = $("rkPhoto"), lit = $("rkLit"), pv = $("rkPv");
  let peek = 0, was = 0, slid = false, x0 = 0;
  const hit = e => {
    const b = box.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * 100, y = (e.clientY - b.top) / b.height * 100;
    for (const p of r.pieces) {
      const o = OUTLINES[p.n]; if (!o) continue;
      let inside = false;
      for (let i = 0, k = o.length - 1; i < o.length; k = i++)
        if ((o[i][1] > y) !== (o[k][1] > y) && x < (o[k][0] - o[i][0]) * (y - o[i][1]) / (o[k][1] - o[i][1]) + o[i][0]) inside = !inside;
      if (inside) return p.n;
    }
    return 0;
  };
  const show = n => {
    if (n === peek) return; peek = n;
    box.classList.toggle("hot", !!n); pv.hidden = !n; if (!n) return;
    const p = pieceBy(n), o = OUTLINES[n], xs = o.map(q => q[0]), lo = Math.min(...xs), hi = Math.max(...xs), right = (lo + hi) / 2 < 50;
    lit.style.clipPath = `polygon(${o.map(q => `${q[0]}% ${q[1]}%`).join(",")})`;
    pv.style.left = right ? Math.min(hi + 1.5, 63) + "%" : "auto"; pv.style.right = right ? "auto" : Math.min(101.5 - lo, 63) + "%";
    pv.href = `#piece-${n}`;
    const tab = isTab(n), fit = tab && isWorn(n);
    pv.className = "rk-pv" + (tab ? ` rk-pvtab${fit ? " both" : ""}` : isTall(n) ? " tall" : ""); box.classList.toggle("tabs", tab);
    pv.innerHTML = `<span class="rk-pvpic">${fit ? `<img class="fit" src="/img/racks/${n}-f.webp" alt="">` : ""}<img class="tab" src="${cardImg(p)}" alt=""></span><span class="rk-pvt"><span class="rk-nm">${esc(p.name)}</span><span class="rk-sub"><span>${esc(sub(p))}</span><b>${priceText(p)}</b></span><span class="rk-go"><span class="rk-desk">Click to view</span><span class="rk-phone">View piece ›</span></span></span>`;
  };
  const onCard = e => e.target.closest && e.target.closest(".rk-pv"), touch = e => e.pointerType === "touch";
  box.addEventListener("pointerdown", e => { if (onCard(e)) return; was = peek; slid = false; x0 = e.clientX; if (touch(e)) { const n = hit(e); if (n) show(n); } });
  box.addEventListener("pointermove", e => {
    if (onCard(e)) return;
    if (!touch(e)) return show(hit(e));
    if (Math.abs(e.clientX - x0) > 8) slid = true;
    const n = hit(e); if (n) show(n);
  });
  box.addEventListener("pointerleave", e => { if (!touch(e)) show(0); });
  box.addEventListener("click", e => {
    if (onCard(e)) return;
    const n = hit(e); if (!n) return show(0);
    if (touch(e) && (slid || was !== n)) return;
    location.hash = `#piece-${n}`;
  });
}

/* ---------- one piece: swipe, pinch, double-tap and drag on the photo ----------
   turn(1) goes to the next photo, turn(-1) to the previous one. */
let cleanView = null;
const pageKeys = e => {
  if (here.type !== "piece" || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector(".lightbox.open,[role=dialog]:not([hidden])")) return;
  const b = { ArrowLeft: "rkPrev", ArrowRight: "rkNext" }[e.key];
  if (b && $(b)) { e.preventDefault(); $(b).click(); }
};
function photoViewer(m, im, resetBtn, n, turn) {
  let z = { s: 1, x: 0, y: 0 }, flinging = false, start = null, pinch = null, moved = false, lastTap = 0, touched = 0, dead = false;
  const frame = () => { const b = m.getBoundingClientRect(); return { l: b.left, t: b.top, w: m.clientWidth || 300, h: m.clientHeight || 300 }; };
  const setZoom = (s, x, y, smooth) => {
    const f = frame();
    if (s <= 1.01) { s = 1; x = 0; y = 0; }
    x = Math.min(0, Math.max(f.w - f.w * s, x)); y = Math.min(0, Math.max(f.h - f.h * s, y));
    z = { s, x, y };
    im.style.transition = smooth ? "" : "none"; im.style.transformOrigin = ""; im.style.opacity = "";
    im.style.transform = s === 1 ? "" : `translate(${x}px,${y}px) scale(${s})`;
    m.style.touchAction = s > 1 ? "none" : ""; m.classList.toggle("zoomed", s > 1); resetBtn.hidden = s === 1;
  };
  const zoomAt = (s, cx, cy, smooth) => {
    const f = frame(), x = cx - f.l, y = cy - f.t; s = Math.min(4, Math.max(1, s));
    setZoom(s, x - (x - z.x) / z.s * s, y - (y - z.y) / z.s * s, smooth);
  };
  const drag = dx => {
    im.style.transition = "none"; im.style.transformOrigin = "50% 100%";
    im.style.transform = `translateX(${dx}px) rotate(${Math.max(-14, Math.min(14, dx / 18))}deg)`;
    im.style.opacity = String(Math.max(.55, 1 - Math.abs(dx) / (frame().w * 1.6)));
  };
  const settle = () => {
    im.style.transition = "transform .22s ease, opacity .22s ease"; im.style.transform = "translateX(0) rotate(0deg)"; im.style.opacity = "1";
    setTimeout(() => { if (!dead && !flinging && z.s === 1) setZoom(1, 0, 0, true); }, 230);
  };
  const fling = k => {
    if (n < 2) return settle();
    if (calm()) { turn(k); return; }
    flinging = true; const w = frame().w;
    im.style.transition = "transform .2s ease-in, opacity .2s ease-in"; im.style.transform = `translateX(${k > 0 ? -1.25 * w : 1.25 * w}px) rotate(${k > 0 ? -18 : 18}deg)`; im.style.opacity = "0";
    setTimeout(() => {
      if (dead) return; turn(k);
      im.style.transition = "none"; im.style.transformOrigin = ""; im.style.transform = `translateX(${k > 0 ? 36 : -36}px) scale(.96)`; im.style.opacity = "0"; void im.offsetWidth;
      im.style.transition = "transform .22s ease-out, opacity .22s ease-out"; im.style.transform = "translateX(0) scale(1)"; im.style.opacity = "1";
      setTimeout(() => { flinging = false; if (!dead) setZoom(1, 0, 0, true); }, 240);
    }, 200);
  };
  const onBtn = e => !!(e.target.closest && e.target.closest("button"));
  const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), mid = (a, b) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });
  const begin = t => ({ x: t.clientX, y: t.clientY, tx: z.x, ty: z.y, time: Date.now() });
  m.addEventListener("touchstart", e => {
    touched = Date.now(); if (onBtn(e)) return; moved = false;
    if (e.touches.length === 2) { if (start && start.lock === "x") settle(); pinch = { d: dist(e.touches[0], e.touches[1]), s: z.s, m: mid(e.touches[0], e.touches[1]), x: z.x, y: z.y }; start = null; }
    else if (e.touches.length === 1) start = begin(e.touches[0]);
  }, { passive: true });
  m.addEventListener("touchmove", e => {
    if (pinch && e.touches.length === 2) {
      e.preventDefault(); moved = true;
      const c = mid(e.touches[0], e.touches[1]), f = frame(), s = Math.min(4, Math.max(1, pinch.s * dist(e.touches[0], e.touches[1]) / pinch.d));
      const px = (pinch.m.x - f.l - pinch.x) / pinch.s, py = (pinch.m.y - f.t - pinch.y) / pinch.s;
      setZoom(s, c.x - f.l - px * s, c.y - f.t - py * s, false);
    } else if (start && e.touches.length === 1) {
      const dx = e.touches[0].clientX - start.x, dy = e.touches[0].clientY - start.y;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
      if (z.s > 1) { e.preventDefault(); setZoom(z.s, start.tx + dx, start.ty + dy, false); }
      else if (!flinging) {
        if (!start.lock && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) start.lock = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
        if (start.lock === "x") { e.preventDefault(); drag(dx); }
      }
    }
  }, { passive: false });
  m.addEventListener("touchend", e => {
    touched = Date.now();
    if (pinch) { if (e.touches.length < 2) { pinch = null; setZoom(z.s, z.x, z.y, true); if (e.touches.length === 1) start = begin(e.touches[0]); } return; }
    if (!start) return;
    const t = e.changedTouches[0], was = start; start = null;
    if (!moved) {
      const now = Date.now();
      if (now - lastTap < 300) { lastTap = 0; if (z.s > 1) setZoom(1, 0, 0, true); else zoomAt(2.5, t.clientX, t.clientY, true); } else lastTap = now;
    } else if (z.s === 1 && was.lock === "x") {
      const dx = t.clientX - was.x, w = frame().w, v = Math.abs(dx) / Math.max(1, Date.now() - was.time);
      if (Math.abs(dx) > w * .22 || (Math.abs(dx) > 40 && v > .45)) fling(dx < 0 ? 1 : -1); else settle();
    }
  });
  m.addEventListener("touchcancel", () => { pinch = null; if (start && start.lock === "x") settle(); start = null; });
  m.addEventListener("dblclick", e => { if (onBtn(e) || Date.now() - touched < 800) return; if (z.s > 1) setZoom(1, 0, 0, true); else zoomAt(2.5, e.clientX, e.clientY, true); });
  m.addEventListener("mousedown", e => {
    if (onBtn(e) || e.button !== 0 || Date.now() - touched < 800 || z.s === 1) return;
    e.preventDefault(); const d = begin(e);
    const go = v => setZoom(z.s, d.tx + v.clientX - d.x, d.ty + v.clientY - d.y, false);
    const up = () => { removeEventListener("mousemove", go); removeEventListener("mouseup", up); };
    addEventListener("mousemove", go); addEventListener("mouseup", up);
  });
  m.addEventListener("wheel", e => { if (!e.ctrlKey && z.s === 1) return; e.preventDefault(); zoomAt(z.s * Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002)), e.clientX, e.clientY, false); }, { passive: false });
  resetBtn.onclick = () => setZoom(1, 0, 0, true);
  return { reset: () => { if (!flinging) setZoom(1, 0, 0, false); else { z = { s: 1, x: 0, y: 0 }; } }, off: () => { dead = true; } };
}

/* ---------- one piece page ---------- */
function measures(p) {
  if (!/^(Pants|Shorts|Jeans)$/.test(p.type) || !p.size) return "";
  const [w, i] = p.size.replace(/″/g, "").split(" × ");
  if (!/^[\d.½¼¾]+$/.test(w)) return "";
  return `<div class="dv-meas"${i ? "" : ' style="grid-template-columns:1fr"'}><div><span>Waist</span><b>${w}″</b></div>${i ? `<div><span>Inseam</span><b>${i}″</b></div>` : ""}</div>`;
}
function renderPiece(p, r) {
  const v = $("rkView"), list = r.pieces, at = list.indexOf(p), n = p.photos, sold = SOLD.has(p.n), soon = SOON.includes(p.n);
  const step = k => () => swapTo(list[(at + k + list.length) % list.length]);
  v.innerHTML = `<div class="rk-head"><a class="rk-back" href="#rack-${r.id}">‹ ${esc(r.name)}</a><span class="eyebrow">${at + 1} of ${list.length}</span></div>
  <div class="rk-body"><div class="rk-gal"><div class="rk-main${isTall(p.n) ? " tall" : ""}" id="rkMain"><img id="rkImg" alt="" draggable="false">
    <button type="button" class="dv-arrow l" id="rkPrev" aria-label="Previous piece">‹</button><button type="button" class="dv-arrow r" id="rkNext" aria-label="Next piece">›</button>
    <button type="button" class="dv-parrow l" id="rkPhPrev" aria-label="Previous photo of this piece">‹</button><button type="button" class="dv-parrow r" id="rkPhNext" aria-label="Next photo of this piece">›</button>
    <span class="dv-count" id="rkPhCount" aria-live="polite"></span>
    <span class="rk-zhint"><span class="rk-desk">Double-click to zoom</span><span class="rk-phone">${n > 1 ? "Swipe for more photos · pinch to zoom" : "Pinch or double-tap to zoom"}</span></span>
    <button type="button" class="rk-zreset" id="rkReset" hidden>Reset zoom</button></div>
    <div class="rk-thumbs" id="rkThumbs">${n > 1 ? Array.from({ length: n }, (_, k) => `<button type="button" data-k="${k + 1}" aria-label="Photo ${k + 1}"><img src="${img(p, k + 1, true)}" alt="" loading="lazy"></button>`).join("") : ""}</div></div>
  <div class="rk-info"><span class="pill ${sold ? "sold" : "available"}">${sold ? "Sold" : soon ? "Photos coming soon" : "Available"}</span><h1>${esc(p.name)}</h1>
    <div class="dv-price">${typeof p.price === "number" ? usd(p.price) : "Price coming"}</div>
    <p class="muted" style="margin-top:-8px">+ $9.99 flat-rate shipping per item, US only</p>
    <div class="dv-ask" id="rkAsk"></div>
    ${p.size ? `<div class="dv-size"><span class="muted">Size</span><span class="sz">${esc(p.size)}</span></div>` : ""}
    <div class="dv-desc"><h3>Description</h3>${isWorn(p.n) ? `<p class="rk-model">${MODEL}</p>` : ""}<p>${esc(p.text)}</p>${measures(p)}</div>
    <div class="dv-owner" id="rkOwner" hidden><span class="eyebrow">Only you can see this · No. ${p.n}</span><div class="actions"><button type="button" class="btn2 small" id="rkSoldBtn">${sold ? "Mark available again" : "Mark sold"}</button><span class="muted" id="rkSoldMsg" role="status"></span></div></div>
    <div class="dv-nav"><button type="button" class="btn2" id="rkPrev2">‹ Previous</button><button type="button" class="btn2" id="rkNext2">Next ›</button></div></div></div>`;
  const ask = $("rkAsk");
  if (sold) { const m = document.createElement("p"); m.className = "muted"; m.textContent = "This one has sold. Keep clicking through, there's more."; ask.append(m); }
  else if (soon) { const m = document.createElement("p"); m.className = "muted"; m.textContent = `More photos and measurements are on the way. Text ${CONFIG.phone} if you want first dibs.`; ask.append(m); }
  else ask.append(cart.button(p.n, wantText(p.type), "cta"));
  let view = null;
  const shot = k => {
    photo = (k - 1 + n) % n + 1; $("rkImg").src = img(p, photo); $("rkImg").alt = `${p.name}, photo ${photo}`;
    $("rkPhCount").textContent = `Photo ${photo} of ${n}`;
    $("rkPhPrev").hidden = $("rkPhNext").hidden = $("rkPhCount").hidden = n < 2;
    $("rkThumbs").querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.k) === photo)));
    if (n > 1) for (const q of [photo % n + 1, (photo + n - 2) % n + 1]) new Image().src = img(p, q);
    if (view) view.reset();
  };
  $("rkPrev").onclick = $("rkPrev2").onclick = step(-1); $("rkNext").onclick = $("rkNext2").onclick = step(1);
  $("rkPhPrev").onclick = () => shot(photo - 1); $("rkPhNext").onclick = () => shot(photo + 1);
  $("rkThumbs").onclick = e => { const b = e.target.closest("button"); if (b) shot(Number(b.dataset.k)); };
  view = photoViewer($("rkMain"), $("rkImg"), $("rkReset"), n, k => shot(photo + k));
  cleanView = view.off; shot(photo);
  if (OPT.owner) {
    $("rkOwner").hidden = false;
    $("rkSoldBtn").onclick = async () => {
      $("rkSoldBtn").disabled = true; $("rkSoldMsg").textContent = "Saving…";
      try { await OPT.markSold(p.n, !sold); sold ? SOLD.delete(p.n) : SOLD.add(p.n); renderPiece(p, r); $("rkSoldMsg").textContent = sold ? "Back on sale for everyone." : "Marked sold for everyone."; }
      catch (e) { $("rkSoldBtn").disabled = false; $("rkSoldMsg").textContent = e.message || "Couldn't save. Try again."; }
    };
  } else emit({ e: "open", n: p.n });
}

/* ---------- cart page ----------
   Every piece has its own Square checkout link, so each one is paid for on its own. Shipping is a flat rate per item,
   so the total comes out the same either way. */
async function refreshSold() {
  try {
    const d = await fetch("/api/drop", { cache: "no-store" }).then(r => r.json());
    const next = new Set(d.sold.map(Number)); if (items.some(n => next.has(n) !== SOLD.has(n))) { SOLD.clear(); next.forEach(n => SOLD.add(n)); if (here.type === "cart") renderCart(); }
  } catch {}
}
function renderCart() {
  const v = $("rkView");
  const list = items.map(lookup), live = list.filter(x => !SOLD.has(x.n)), ready = live.filter(x => typeof x.price === "number" && x.payLink), soon = live.length - ready.length;
  const top = `<a class="rk-back" href="#fresh">‹ Keep browsing</a><h1 style="margin:8px 0 24px;font-size:45px;text-transform:uppercase">Your cart</h1>`;
  if (!list.length) { v.innerHTML = `${top}<p style="margin-bottom:16px">Your cart is empty.</p><a class="cta" href="#fresh">Shop the racks</a>`; return; }
  const sum = ready.reduce((t, x) => t + x.price, 0), ship = ready.length * SHIP;
  const pay = (x, text, cls) => `<a class="cta ${cls}" href="${esc(x.payLink)}" target="_blank" rel="noopener" data-pay="${x.n}">${text}</a>`;
  const line = x => {
    const gone = SOLD.has(x.n), ok = ready.includes(x);
    return `<div class="rk-line"><img${x.tab ? ' class="rk-tab"' : ""} src="${x.src}" alt=""><div class="rk-linet"><span class="rk-nm">${x.href ? `<a href="${x.href}" style="color:inherit;text-decoration:none">${esc(x.name)}</a>` : esc(x.name)}</span><span class="muted">${esc(x.sub)}</span>
      ${gone ? '<span class="err">Sold to someone else</span>' : ok ? (ready.length > 1 ? pay(x, "Pay for this one", "rk-pay") : "") : `<span class="muted">Checkout opens soon. Text ${CONFIG.phone} if you want first dibs on this one.</span>`}
      <button type="button" class="rk-text" data-rm="${x.n}" aria-label="Remove ${esc(x.name)}">Remove</button></div><b>${gone ? "Sold" : ok ? usd(x.price) : "Price coming"}</b></div>`;
  };
  v.innerHTML = `${top}<div class="rk-cartgrid"><div>${list.map(line).join("")}</div>
    <div class="rk-sum"><div class="rk-row"><span>${ready.length} ${ready.length === 1 ? "piece" : "pieces"} ready to check out</span><b>${usd(sum)}</b></div><div class="rk-row"><span>Shipping, $9.99 each, US only</span><b>${usd(ship)}</b></div><div class="rk-row rk-tot"><span>Total</span><b>${usd(sum + ship)}</b></div>
    ${soon ? `<p class="muted">${soon === 1 ? "1 piece isn't" : `${soon} pieces aren't`} priced yet, so ${soon === 1 ? "it isn't" : "they aren't"} in this total.</p>` : ""}
    ${ready.length === 1 ? pay(ready[0], "Checkout", "") + '<p class="muted">Checkout opens in a new tab. Pay with Apple Pay or card through Square. $9.99 shipping is added at checkout.</p>'
      : ready.length ? '<p class="muted">Each piece has its own Square checkout. Tap “Pay for this one” on each piece you want. $9.99 shipping is added to each one.</p>' : ""}</div></div>`;
  v.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { cart.remove(Number(b.dataset.rm)); renderCart(); });
  v.querySelectorAll("[data-pay]").forEach(a => a.addEventListener("click", () => { if (!OPT.owner) emit({ e: "buy", n: Number(a.dataset.pay) }); }));
}

/* ---------- start ---------- */
function loadCss() {
  return new Promise(done => { const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "/assets/racks.css"; l.onload = l.onerror = done; document.head.append(l); });
}
export async function initNewLook(opts) {
  OPT = { ...OPT, ...opts };
  (opts.sold || []).forEach(n => SOLD.add(Number(n)));
  await loadCss();
  buildHome(); changed();
}
/* Called once the Carhartt section is on the page too, so links straight to a section land in the right place. */
export function startNewLook() {
  addEventListener("scroll", () => { spots[here.type === "home" ? "home" : here.hash] = window.scrollY; }, { passive: true });
  addEventListener("hashchange", () => route());
  addEventListener("keydown", pageKeys);
  route(true);
}
