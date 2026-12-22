// The orders themselves: one row per order, plus "meta" for settings. rev goes up with every change, so a device can ask "what's new since…".
export const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS tries (at INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS docs (id TEXT PRIMARY KEY, body TEXT NOT NULL, rev INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS docs_rev ON docs (rev)",
  "CREATE TABLE IF NOT EXISTS sales (order_id TEXT NOT NULL, variant_id TEXT NOT NULL, qty INTEGER NOT NULL, day TEXT NOT NULL, PRIMARY KEY (order_id, variant_id))",
  "CREATE TABLE IF NOT EXISTS designs (id TEXT PRIMARY KEY, name TEXT NOT NULL, body TEXT NOT NULL, at INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS library (id TEXT PRIMARY KEY, name TEXT NOT NULL, file TEXT NOT NULL, size INTEGER NOT NULL, info TEXT NOT NULL, at INTEGER NOT NULL, gone INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS facts (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];
export const okId = id => /^(meta|o_[A-Za-z0-9_\-.~:@+]{1,120})$/.test(id);
const NEXT = "(SELECT COALESCE(MAX(rev), 0) + 1 FROM docs)";

export async function since(env, rev) {
  const { results } = await env.DB.prepare(`SELECT id, body, rev, gone FROM docs WHERE rev > ?${rev ? "" : " AND gone = 0"} ORDER BY rev`).bind(rev).all();
  // Bodies are stored as JSON already: joined as text, which saves unpacking and repacking them
  return `{"rev":${results.length ? results[results.length - 1].rev : rev},"docs":[${results.map(r => `{"id":${JSON.stringify(r.id)},"rev":${r.rev},"gone":${r.gone},"body":${r.gone ? "null" : r.body}}`).join(",")}]}`;
}
export async function put(env, id, body, now = Date.now()) {
  const r = await env.DB.prepare(`INSERT INTO docs (id, body, rev, gone, at) VALUES (?1, ?2, ${NEXT}, 0, ?3) ON CONFLICT (id) DO UPDATE SET body = excluded.body, rev = excluded.rev, gone = 0, at = excluded.at RETURNING rev`).bind(id, body, now).first();
  return r.rev;
}
// A deleted order is marked, not wiped, so other devices hear about it and it could be recovered
export async function remove(env, id, now = Date.now()) {
  const r = await env.DB.prepare(`UPDATE docs SET gone = 1, rev = ${NEXT}, at = ?2 WHERE id = ?1 RETURNING rev`).bind(id, now).first();
  return r?.rev ?? 0;
}
