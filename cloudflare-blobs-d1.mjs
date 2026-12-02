// Stand-in for @netlify/blobs on Cloudflare: the same get / set / setJSON / delete / list
// calls the server code already uses, stored in one D1 (SQLite) table. D1 reads see every
// write right away, like the "strong" consistency the Netlify version asked for.
//
// Built for Cloudflare's free plan, where one request can make about 1,000 calls to D1:
// - list() fetches the keys and their values in one query, and the get() calls that usually
//   follow are answered from that result for a few seconds instead of one query each.
// - delete() calls made together (like clearing a day of visitor records) go out as one batch.
import { env } from "cloudflare:workers";

const FRESH_MS = 3000;          // how long a value fetched by list() answers get() calls
const cache = new Map();        // full key -> { v: string, t: time fetched }
let ready = null;
let pendingDeletes = [], deleteFlush = null;

const db = () => {
  if (!env.DB) throw new Error("The DB database binding is missing. Check wrangler.jsonc.");
  return env.DB;
};
function init() {
  ready ||= db()
    .prepare("CREATE TABLE IF NOT EXISTS blobs (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at INTEGER NOT NULL)")
    .run()
    .catch(err => { ready = null; throw err; });
  return ready;
}
async function put(key, value) {
  await init();
  await db()
    .prepare("INSERT INTO blobs (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(key, value, Date.now())
    .run();
  cache.set(key, { v: value, t: Date.now() });
}
function removeLater(key) {
  cache.delete(key);
  pendingDeletes.push(key);
  deleteFlush ||= new Promise((resolve, reject) => setTimeout(async () => {
    const keys = pendingDeletes;
    pendingDeletes = []; deleteFlush = null;
    try {
      await init();
      const stmts = [];
      for (let i = 0; i < keys.length; i += 90) {
        const part = keys.slice(i, i + 90);
        stmts.push(db().prepare(`DELETE FROM blobs WHERE key IN (${part.map(() => "?").join(",")})`).bind(...part));
      }
      await db().batch(stmts);
      resolve();
    } catch (err) { reject(err); }
  }, 0));
  return deleteFlush;
}
const parse = (raw, opts) => {
  if (opts.type !== "json") return raw;
  try { return JSON.parse(raw); } catch { return null; }
};

export function getStore(options) {
  const name = typeof options === "string" ? options : (options && options.name) || "default";
  const ns = `${name}/`;
  return {
    async get(key, opts = {}) {
      const full = ns + key;
      const hit = cache.get(full);
      if (hit && Date.now() - hit.t < FRESH_MS) return parse(hit.v, opts);
      await init();
      const row = await db().prepare("SELECT value FROM blobs WHERE key = ?").bind(full).first();
      if (!row) { cache.delete(full); return null; }
      return parse(row.value, opts);
    },
    async set(key, value) { await put(ns + key, String(value)); },
    async setJSON(key, value) { await put(ns + key, JSON.stringify(value)); },
    async delete(key) { await removeLater(ns + key); },
    async list({ prefix = "" } = {}) {
      await init();
      const p = ns + prefix, now = Date.now();
      const { results } = await db()
        .prepare("SELECT key, value FROM blobs WHERE substr(key, 1, ?) = ? ORDER BY key")
        .bind(p.length, p)
        .all();
      for (const [k, c] of cache) if (now - c.t >= FRESH_MS) cache.delete(k);
      for (const r of results) cache.set(r.key, { v: r.value, t: now });
      return { blobs: results.map(r => ({ key: r.key.slice(ns.length) })), directories: [] };
    }
  };
}
