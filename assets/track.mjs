/* Visit and click counting for the owner's "Visitors and clicks" panel.
   Anonymous: this device gets a random id (no name, email or IP address), and nothing is counted
   from a device the owner has signed in on (see NOTRACK below). Events go to /api/track in small batches. */

const local = s => ({
  get(k) { try { return s.getItem(k); } catch { return null; } },
  set(k, v) { try { s.setItem(k, v); } catch {} }
});
const ls = local(window.localStorage), ss = local(window.sessionStorage);

/* Your own visits are never counted on a device where you have ever signed in to the owner page.
   For a phone or app where you don't sign in (like Instagram's built-in browser), open the site once
   with ?notrack at the end (morethanjustclothing.com/?notrack). ?notrack=off counts that device again. */
const NOTRACK = "mtjc-notrack";
try {
  const q = new URLSearchParams(location.search);
  if (q.has("notrack")) {
    if (q.get("notrack") === "off") window.localStorage.removeItem(NOTRACK);
    else window.localStorage.setItem(NOTRACK, "1");
  }
} catch {}
const isOwner = !!(ls.get("mtjc-owner") || ss.get("mtjc-owner") || ls.get(NOTRACK)) && !window.MTJC_PREVIEW; // the Claude draft counts everyone, so it can be tested
const isBot = /bot|crawl|spider|slurp|headless|lighthouse/i.test(navigator.userAgent);
const OFF = isOwner || isBot;

const ALPHA = "abcdefghijkmnpqrstuvwxyz23456789";
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), b => ALPHA[b % 32]).join("");
function id(store, key) { let v = store.get(key); if (!v) { v = rid(); store.set(key, v); } return v; }

/* Where the visit came from: a ?ref= tag on your link wins (e.g. ?ref=instagram), then the referring site. */
const NAMES = [
  [/instagram|^ig$|^insta/, "Instagram"], [/depop/, "Depop"], [/tiktok|^tt$/, "TikTok"], [/facebook|^fb$|fb\.com|messenger/, "Facebook"],
  [/google/, "Google"], [/bing/, "Bing"], [/duckduckgo|yahoo|ecosia|brave/, "Other search"], [/^t\.co$|twitter|^x\.com$|^x$/, "X"],
  [/square/, "Square"], [/^sms$|^text|imessage/, "Text message"], [/^qr/, "QR code"], [/mail|^email$/, "Email"],
  [/pinterest/, "Pinterest"], [/snapchat|^snap$/, "Snapchat"], [/youtube/, "YouTube"], [/reddit/, "Reddit"]
];
const label = x => { for (const [re, n] of NAMES) if (re.test(x)) return n; return x.slice(0, 30); };
function source() {
  const q = new URLSearchParams(location.search);
  const tag = (q.get("ref") || q.get("utm_source") || "").toLowerCase().trim();
  if (tag) return label(tag);
  let host = "";
  try { host = new URL(document.referrer).hostname.replace(/^(www|m|l|lm|mobile)\./, ""); } catch {}
  if (!host || host === location.hostname) return "Direct";
  return label(host);
}
function device() {
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return "tablet";
  if (/Mobi|iPhone|iPod|Android/i.test(ua) || navigator.userAgentData?.mobile) return "phone";
  return "computer";
}

const HIT = {
  v: id(ls, "mtjc-vid"), s: id(ss, "mtjc-sid"),
  p: /review/.test(location.pathname) ? "review" : "home",
  src: ss.get("mtjc-src") || (() => { const s = source(); ss.set("mtjc-src", s); return s; })(),
  dev: device()
};

const queue = [];
let timer = null, due = 0;
function flush() {
  clearTimeout(timer); timer = null;
  if (OFF || !queue.length) return;
  const body = JSON.stringify({ ...HIT, ev: queue.splice(0, queue.length) });
  try { fetch("/api/track", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {}); } catch {}
}
function schedule(ms) {
  const at = Date.now() + ms;
  if (timer && at >= due) return;
  clearTimeout(timer); due = at; timer = setTimeout(flush, ms);
}

/** Count one event: {e:"view"|"imp"|"open"|"buy"|"cta"|"book", n?: jacket number, k?: button}. */
export function track(ev) {
  if (OFF) return;
  queue.push(ev);
  schedule(ev.e === "imp" ? 5000 : 1000);
}

if (!OFF) {
  track({ e: "view" });
  addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  // jacket viewer and checkout clicks come from drop.mjs
  addEventListener("mtjc:track", e => e.detail && track(e.detail));

  // buttons
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a");
    if (!a) return;
    const h = a.getAttribute("href") || "";
    if (a.classList.contains("drop-visit")) track({ e: "cta", k: "visit" });
    else if (a.classList.contains("cta") && /#book$/.test(h)) track({ e: "cta", k: "availability" });
    else if (/google\.[a-z.]+\/maps|maps\.google|maps\.apple/.test(h)) track({ e: "cta", k: "maps" });
  }, true);

  // a jacket counts as "seen" once it is at least half on screen (once per page load)
  if ("IntersectionObserver" in window) {
    const seen = new Set();
    const io = new IntersectionObserver(entries => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        const n = Number(en.target.dataset.n);
        io.unobserve(en.target);
        if (n && !seen.has(n)) { seen.add(n); track({ e: "imp", n }); }
      }
    }, { threshold: 0.5 });
    const watch = () => document.querySelectorAll(".jk[data-n]").forEach(el => { if (!el.dataset.watched) { el.dataset.watched = "1"; io.observe(el); } });
    let pending = false;
    new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; watch(); }); } })
      .observe(document.body, { childList: true, subtree: true });
    watch();
  }
}
