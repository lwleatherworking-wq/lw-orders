// Saved leather templates: the name and the sizes chosen, never the drawing itself. The app draws it again from these.
export const okDesign = s => typeof s === "string" && /^t[a-z0-9]{6,40}$/.test(s);
export const MAX_DESIGNS = 500;
export async function listDesigns(env) {
  const { results } = await env.DB.prepare("SELECT id, name, body, at FROM designs WHERE gone = 0 ORDER BY at DESC, id").all();
  return `{"designs":[${results.map(r => `{"id":"${r.id}","name":${JSON.stringify(r.name)},"at":${r.at},"s":${r.body}}`).join(",")}]}`;
}
export async function saveDesign(env, id, d, now = Date.now()) {
  const name = typeof d?.name === "string" ? d.name.trim() : "", s = d?.s, body = s && typeof s === "object" && !Array.isArray(s) ? JSON.stringify(s) : "";
  if (!name || name.length > 60 || !body || body.length > 8000) return { status: 400, error: "That isn't a template this can keep" };
  const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM designs WHERE gone = 0 AND id <> ?").bind(id).first();
  if (n.n >= MAX_DESIGNS) return { status: 409, code: "too_many", error: `You can keep up to ${MAX_DESIGNS} templates. Delete one first.` };
  await env.DB.prepare("INSERT INTO designs (id, name, body, at, gone) VALUES (?1, ?2, ?3, ?4, 0) ON CONFLICT (id) DO UPDATE SET name = excluded.name, body = excluded.body, at = excluded.at, gone = 0").bind(id, name, body, Number.isSafeInteger(d.at) && d.at > 0 && d.at <= now ? d.at : now).run();
  return { ok: true };
}
// Marked, not wiped, like orders
export async function dropDesign(env, id) { await env.DB.prepare("UPDATE designs SET gone = 1 WHERE id = ?").bind(id).run(); return { ok: true }; }
