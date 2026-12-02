// Cloudflare entry point. Pages and photos never reach this file: Cloudflare serves them
// straight from the static files. Only /api/* requests come here.
import api from "./netlify/functions/api.mjs";
import { EmailMessage } from "cloudflare:email";

// Where new appointment requests are emailed. Must match "destination_address" in wrangler.jsonc.
const ALERT_TO = "morethanjustclothingbusiness@gmail.com";
const ALERT_FROM = "alerts@morethanjustclothing.com";
const SITE = "https://morethanjustclothing.com";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
      const isNewRequest = request.method === "POST" && url.pathname.replace(/\/$/, "") === "/api/request";
      const sent = isNewRequest ? await request.clone().text().catch(() => "") : "";
      const res = await api(request, { ip: request.headers.get("cf-connecting-ip") || "" });
      if (isNewRequest && res.ok && env.EMAIL) {
        const data = await res.clone().json().catch(() => null);
        if (data && data.code) {
          ctx.waitUntil(emailAlert(env, sent, data.code).catch(err => console.error("Alert email failed:", err)));
        }
      }
      return res;
    }
    return env.ASSETS.fetch(request);
  }
};

// ---------- new-request email alert ----------
const oneLine = v => String(v ?? "").replace(/[\r\n]+/g, " ").trim();
const clip = (v, n) => oneLine(v).slice(0, n);
const fmtCode = c => `${c.slice(0, 4)}-${c.slice(4)}`;
function fmtDate(key) {
  const [y, m, d] = String(key).split("-").map(Number);
  if (!y || !m || !d) return String(key);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
}
function fmtTime(hhmm, addMin = 0) {
  const [h, m] = String(hhmm).split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return String(hhmm);
  const t = h * 60 + m + addMin, hh = Math.floor(t / 60) % 24, mm = t % 60;
  return `${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
}
const fmtDur = n => (n >= 60 ? `${n / 60} hour${n === 60 ? "" : "s"}` : `${n} minutes`);
const encodeHeader = s => /^[\x20-\x7e]*$/.test(s)
  ? s
  : `=?UTF-8?B?${btoa(String.fromCharCode(...new TextEncoder().encode(s)))}?=`;

async function emailAlert(env, raw, code) {
  let b = {};
  try { b = JSON.parse(raw || "{}"); } catch {}
  const dur = Number(b.duration) || 0;
  const name = clip(b.name, 80) || "Someone";
  const email = clip(b.email, 120);
  const when = `${fmtDate(clip(b.date, 10))}, ${fmtTime(clip(b.time, 5))}${dur ? `–${fmtTime(clip(b.time, 5), dur)}` : ""}`;
  const text = [
    `New appointment request from ${name}.`,
    "",
    `When:     ${when}${dur ? ` (${fmtDur(dur)})` : ""}`,
    `People:   ${clip(b.size, 4) || "1"}`,
    `Phone:    ${clip(b.phone, 30)}`,
    `Email:    ${email}`,
    `Contact:  ${clip(b.contact, 10) || "Text"}`,
    `Code:     ${fmtCode(code)}`,
    "",
    "Notes:",
    String(b.notes ?? "").trim().slice(0, 1000) || "(none)",
    "",
    `Approve or decline it on your owner page: ${SITE}/owner`,
    "Reply to this email to answer the customer directly."
  ].join("\r\n");
  const headers = [
    `From: More Than Just Clothing <${ALERT_FROM}>`,
    `To: <${ALERT_TO}>`,
    ...(/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email) ? [`Reply-To: <${email}>`] : []),
    `Subject: ${encodeHeader(`New appointment request: ${name}, ${when}`)}`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${crypto.randomUUID()}@morethanjustclothing.com>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit"
  ];
  const message = headers.join("\r\n") + "\r\n\r\n" + text + "\r\n";
  await env.EMAIL.send(new EmailMessage(ALERT_FROM, ALERT_TO, message));
}
