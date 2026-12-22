import { listDesigns } from "./designs.js";
// Nightly backups and order photos. They live in their own database (FILES), apart from the orders.
export const FILES_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS backups (id TEXT NOT NULL, part INTEGER NOT NULL, body TEXT NOT NULL, orders INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (id, part))",
  "CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, ord TEXT NOT NULL, w INTEGER NOT NULL, h INTEGER NOT NULL, thumb TEXT NOT NULL, at INTEGER NOT NULL, gone INTEGER)",
  "CREATE INDEX IF NOT EXISTS photos_ord ON photos (ord)",
  "CREATE TABLE IF NOT EXISTS lib_data (id TEXT PRIMARY KEY, body TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS photo_data (id TEXT PRIMARY KEY, body TEXT NOT NULL)",
];
let ready = new WeakSet();
export async function files(env) { if (!ready.has(env.FILES)) { await env.FILES.batch(FILES_SCHEMA.map(q => env.FILES.prepare(q))); ready.add(env.FILES); } return env.FILES; }

const DAY = 864e5, NIGHTS = 30, MONTHS = 12, PART = 600_000, KEEP = 30 * DAY;
const day = t => new Date(t).toISOString().slice(0, 10);

/* ---- backups: the same format as the app's own backup file ---- */
export async function backUp(env, kind = "night", now = Date.now()) {
  const db = await files(env);
  // Joined as text: unpacking every order would cost more time than the free plan allows
  const { results } = await env.DB.prepare("SELECT id, body FROM docs WHERE gone = 0 AND id <> 'meta' ORDER BY id").all();
  const meta = await env.DB.prepare("SELECT json_extract(body,'$.settings') AS settings, json_extract(body,'$.sync') AS sync, json_extract(body,'$.lastBackup') AS last FROM docs WHERE id = 'meta' AND gone = 0").first();
  if (!meta && !results.length) return null;   // nothing here yet: never keep an empty copy
  const text = `{"settings":${meta?.settings || "{}"},"sync":${meta?.sync || "{}"},"lastBackup":${JSON.stringify(meta?.last ?? null)},"exportedAt":"${new Date(now).toISOString()}","orders":[${results.map(r => r.body).join(",")}],${(await listDesigns(env)).slice(1)}`;
  const id = kind === "night" ? day(now) : new Date(now).toISOString().slice(0, 19).replace(/:/g, "") + "-" + kind, parts = [];
  for (let i = 0, end; i < text.length; i = end) { end = Math.min(text.length, i + PART); if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--; parts.push(text.slice(i, end)); }   // never cut an emoji in half
  await db.batch([db.prepare("DELETE FROM backups WHERE id = ?").bind(id), ...parts.map((p, i) => db.prepare("INSERT INTO backups (id, part, body, orders, at) VALUES (?, ?, ?, ?, ?)").bind(id, i, p, results.length, now))]);
  return id;
}
export async function listBackups(env) {
  const db = await files(env), q = () => db.prepare("SELECT id, orders, at FROM backups WHERE part = 0 ORDER BY at DESC").all();
  let { results } = await q();
  if (!results.length && await backUp(env, "first")) ({ results } = await q());   // don't wait for tonight
  const size = await db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(LENGTH(d.body)), 0) AS chars FROM photos p JOIN photo_data d ON d.id = p.id").first();
  return { backups: results, photos: size.n, photoMB: Math.round(size.chars / 1e5) / 10 };
}
export async function readBackup(env, id) {
  const { results } = await (await files(env)).prepare("SELECT body FROM backups WHERE id = ? ORDER BY part").bind(id).all();
  return results.length ? results.map(r => r.body).join("") : null;
}
// Orders deleted in the last 30 days, newest first
export async function deleted(env, now = Date.now()) {
  const { results } = await env.DB.prepare("SELECT body, at FROM docs WHERE gone = 1 AND at > ? ORDER BY at DESC LIMIT 50").bind(now - KEEP).all();
  return `{"orders":[${results.map(r => `{"at":${r.at},"order":${r.body}}`).join(",")}]}`;
}
export async function nightly(env, now = Date.now()) {
  await backUp(env, "night", now);
  const db = await files(env);
  // Keep every copy for 30 days, then the first nightly one of each month for a year
  const { results } = await db.prepare("SELECT id, at FROM backups WHERE part = 0 ORDER BY at").all(), months = new Set(), drop = [];
  for (const b of results) {
    const night = /^\d{4}-\d\d-\d\d$/.test(b.id), first = night && !months.has(b.id.slice(0, 7)); if (night) months.add(b.id.slice(0, 7));
    if (b.at < now - NIGHTS * DAY && !(first && b.at > now - MONTHS * 30.5 * DAY)) drop.push(b.id);
  }
  if (drop.length) await db.prepare("DELETE FROM backups WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(drop)).run();
  // Photos go for good 30 days after they, or their order, were deleted
  const { results: old } = await env.DB.prepare("SELECT json_extract(body,'$.id') AS id FROM docs WHERE gone = 1 AND at < ?").bind(now - KEEP).all();
  const which = "SELECT id FROM photos WHERE (gone IS NOT NULL AND gone < ?1) OR ord IN (SELECT value FROM json_each(?2))", ids = JSON.stringify(old.map(o => o.id));
  await db.batch([db.prepare(`DELETE FROM photo_data WHERE id IN (${which})`).bind(now - KEEP, ids), db.prepare(`DELETE FROM photos WHERE id IN (${which})`).bind(now - KEEP, ids)]);
}

/* ---- photos: already shrunk by the app, kept as base64 text so this service never has to unpack them ---- */
export const MAX_PHOTOS = 40, okOrder = s => typeof s === "string" && /^[A-Za-z0-9_\-.~:@+]{1,120}$/.test(s), okPhoto = s => typeof s === "string" && /^[A-Za-z0-9-]{8,60}$/.test(s);
const jpeg = (s, max) => typeof s === "string" && s.length > 100 && s.length <= max && s.startsWith("/9j/") && !/[^A-Za-z0-9+/=]/.test(s);
export async function listPhotos(env, orders) {
  const { results } = await (await files(env)).prepare("SELECT id, ord, w, h, thumb, at FROM photos WHERE gone IS NULL AND ord IN (SELECT value FROM json_each(?)) ORDER BY at, id").bind(JSON.stringify(orders)).all();
  return { photos: results };
}
export async function addPhoto(env, p, now = Date.now()) {
  if (!okPhoto(p?.id) || !okOrder(p.order) || !jpeg(p.thumb, 60_000) || !jpeg(p.full, 1_200_000) || !(p.w > 0 && p.w < 9999 && p.h > 0 && p.h < 9999)) return { status: 400, error: "That isn't a photo this can keep" };
  const db = await files(env), n = await db.prepare("SELECT COUNT(*) AS n FROM photos WHERE ord = ? AND gone IS NULL AND id <> ?").bind(p.order, p.id).first();
  if (n.n >= MAX_PHOTOS) return { status: 409, error: `An order can have up to ${MAX_PHOTOS} photos. Delete one first.` };
  // Sending the same photo twice (after a dropped connection) keeps one
  await db.batch([db.prepare("INSERT INTO photo_data (id, body) VALUES (?, ?) ON CONFLICT (id) DO NOTHING").bind(p.id, p.full),
    db.prepare("INSERT INTO photos (id, ord, w, h, thumb, at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING").bind(p.id, p.order, Math.round(p.w), Math.round(p.h), p.thumb, now)]);
  return { id: p.id, at: now };
}
export async function readPhoto(env, id) { return (await (await files(env)).prepare("SELECT d.body FROM photo_data d JOIN photos p ON p.id = d.id WHERE d.id = ? AND p.gone IS NULL").bind(id).first())?.body ?? null; }
// The first photo on each of these orders, for the widget
export async function firstPhotos(env, orders) {
  const { results } = await (await files(env)).prepare("SELECT id, ord FROM photos WHERE gone IS NULL AND ord IN (SELECT value FROM json_each(?)) ORDER BY at DESC, id DESC").bind(JSON.stringify(orders)).all();
  return new Map(results.map(p => [p.ord, p.id]));
}
export async function readThumb(env, id) { return (await (await files(env)).prepare("SELECT thumb FROM photos WHERE id = ? AND gone IS NULL").bind(id).first())?.thumb ?? null; }
export async function setPhoto(env, id, gone) { await (await files(env)).prepare("UPDATE photos SET gone = ? WHERE id = ?").bind(gone, id).run(); return { ok: true }; }
