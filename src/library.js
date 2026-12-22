// Templates you already have (LightBurn files and the like) with the SKUs they make.
// What each one is called and matches lives with the orders (DB); the file itself lives with the photos (FILES).
import { files } from "./keep.js";
export const okLib = s => typeof s === "string" && /^l[a-z0-9]{6,40}$/.test(s);
export const MAX_LIB = 400, MAX_FILE = 1_600_000, KINDS = /\.(lbrn2?|svg|dxf|pdf|ai)$/i;
const KEEP = 30 * 864e5, okSku = s => typeof s === "string" && /^[^\s"<>][^"<>\n]{0,59}$/.test(s);
const num = (v, max) => Number.isFinite(v) && v >= 0 && v <= max ? v : 0;

// Only the parts the app uses, checked, so nothing else can be stored
export function tidy(d) {
  const name = typeof d?.name === "string" ? d.name.trim() : "";
  if (!name || name.length > 60 || !Array.isArray(d.skus) || d.skus.length > 200 || !d.skus.every(okSku)) return null;
  const p = d.prev, prev = p && [p.w, p.h].every(v => num(v, 1e5) > 0) && typeof p.d === "string" && p.d.length <= 14000 && /^[MLZ\d .-]*$/.test(p.d) ? { w: p.w, h: p.h, d: p.d } : null;
  const dir = typeof d.dir === "string" ? d.dir.trim() : "";   // empty: the app files it by SKU
  if (dir.length > 40 || /["<>\n]/.test(dir)) return null;
  return { name, info: { dir, skus: [...new Set(d.skus.map(s => s.trim()))], ft: num(d.ft, 1e4), pcs: Math.round(num(d.pcs, 1e4)), prev } };
}
const okFile = d => typeof d?.file === "string" && d.file.length <= 160 && KINDS.test(d.file) && !/[\\/\n]/.test(d.file) && typeof d.gz === "string" && d.gz.length > 20 && !/[^A-Za-z0-9+/=]/.test(d.gz);
const bad = { status: 400, error: "That isn't a template this can keep" }, big = { status: 413, error: "That file is too large to keep. If it has pictures in it, take them out and try again." };

export async function listLib(env, now = Date.now()) {
  const { results } = await env.DB.prepare("SELECT id, name, file, size, info, at, gone FROM library WHERE gone = 0 OR gone > ? ORDER BY name COLLATE NOCASE, id").bind(now - KEEP).all();
  return `{"files":[${results.map(r => `{"id":"${r.id}","name":${JSON.stringify(r.name)},"file":${JSON.stringify(r.file)},"size":${r.size},"at":${r.at},"gone":${r.gone},"info":${r.info}}`).join(",")}]}`;
}
// A new template, or a newer file for one you have (its name and SKUs come along too)
export async function addLib(env, id, d, now = Date.now()) {
  const t = tidy(d); if (!t || !okFile(d)) return bad; if (d.gz.length > MAX_FILE) return big;
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM library WHERE gone = 0 AND id <> ?").bind(id).first();
  if (n.n >= MAX_LIB) return { status: 409, error: `You can keep up to ${MAX_LIB} templates. Delete one first.` };
  // The file first: a template is never listed without one
  await (await files(env)).prepare("INSERT INTO lib_data (id, body) VALUES (?, ?) ON CONFLICT (id) DO UPDATE SET body = excluded.body").bind(id, d.gz).run();
  await env.DB.prepare("INSERT INTO library (id, name, file, size, info, at, gone) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 0) ON CONFLICT (id) DO UPDATE SET name = excluded.name, file = excluded.file, size = excluded.size, info = excluded.info, at = excluded.at, gone = 0")
    .bind(id, t.name, d.file, Math.round(num(d.size, 1e8)), JSON.stringify(t.info), now).run();
  return { ok: true, at: now };
}
// Its name or SKUs only
export async function setLib(env, id, d) {
  const t = tidy(d); if (!t) return bad;
  const r = await env.DB.prepare("UPDATE library SET name = ?2, info = ?3 WHERE id = ?1 AND gone = 0 RETURNING id").bind(id, t.name, JSON.stringify(t.info)).first();
  return r ? { ok: true } : { status: 404, error: "That template isn't there any more" };
}
export async function readLib(env, id) { return (await (await files(env)).prepare("SELECT body FROM lib_data WHERE id = ?").bind(id).first())?.body ?? null; }
export async function markLib(env, id, gone) { await env.DB.prepare("UPDATE library SET gone = ? WHERE id = ?").bind(gone, id).run(); return { ok: true }; }
// Deleted ones go for good after 30 days
export async function clearLib(env, now = Date.now()) {
  const { results } = await env.DB.prepare("SELECT id FROM library WHERE gone > 0 AND gone < ?").bind(now - KEEP).all(); if (!results.length) return;
  const ids = JSON.stringify(results.map(r => r.id));
  await (await files(env)).prepare("DELETE FROM lib_data WHERE id IN (SELECT value FROM json_each(?))").bind(ids).run();
  await env.DB.prepare("DELETE FROM library WHERE id IN (SELECT value FROM json_each(?))").bind(ids).run();
}
