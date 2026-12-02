// Stand-in for @netlify/blobs on Cloudflare: the same get / set / setJSON / delete / list
// calls the server code already uses, stored in one D1 (SQLite) table. D1 reads see every
// write right away, like the "strong" consistency the Netlify version asked for.
import { env } from "cloudflare:workers";

let ready = null;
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
}

export function getStore(options) {
  const name = typeof options === "string" ? options : (options && options.name) || "default";
  const ns = `${name}/`;
  return {
    async get(key, opts = {}) {
      await init();
      const row = await db().prepare("SELECT value FROM blobs WHERE key = ?").bind(ns + key).first();
      if (!row) return null;
      if (opts.type === "json") {
        try { return JSON.parse(row.value); } catch { return null; }
      }
      return row.value;
    },
    async set(key, value) { await put(ns + key, String(value)); },
    async setJSON(key, value) { await put(ns + key, JSON.stringify(value)); },
    async delete(key) {
      await init();
      await db().prepare("DELETE FROM blobs WHERE key = ?").bind(ns + key).run();
    },
    async list({ prefix = "" } = {}) {
      await init();
      const p = ns + prefix;
      const { results } = await db()
        .prepare("SELECT key FROM blobs WHERE substr(key, 1, ?) = ? ORDER BY key")
        .bind(p.length, p)
        .all();
      return { blobs: results.map(r => ({ key: r.key.slice(ns.length) })), directories: [] };
    }
  };
}
