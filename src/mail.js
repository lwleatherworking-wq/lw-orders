// Customer emails. A small script in the owner's own Gmail sends them here; this service never holds a key to the mailbox.
// They're kept in the FILES database, apart from the orders. The app works out which quote or order each conversation belongs to.
import { files } from "./keep.js";
import { gmailScript } from "./gmail-script.js";

const DAY = 864e5, MAX_BODY = 20_000, MAX_BATCH = 20, RECENT = 30;
const MAIL_SCHEMA = [
  "CREATE TABLE IF NOT EXISTS mail (id TEXT PRIMARY KEY, thread TEXT NOT NULL, who TEXT NOT NULL, name TEXT NOT NULL, mine INTEGER NOT NULL, subject TEXT NOT NULL, snip TEXT NOT NULL, body TEXT NOT NULL, files TEXT NOT NULL, at INTEGER NOT NULL, rev INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS mail_rev ON mail (rev)",
  "CREATE INDEX IF NOT EXISTS mail_thread ON mail (thread)",
  // ord: the quotes and orders it's matched to, with commas between. '' = not matched yet, '-' = you said it doesn't belong to one
  // hidden: 1 = not from a customer, 2 = confirmed, so it lives with its order, 3 = dismissed: it came to nothing, unless they write again
  "CREATE TABLE IF NOT EXISTS mail_threads (thread TEXT PRIMARY KEY, ord TEXT NOT NULL DEFAULT '', hidden INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0, rev INTEGER NOT NULL)",
  "CREATE INDEX IF NOT EXISTS mail_threads_rev ON mail_threads (rev)",
  "CREATE TABLE IF NOT EXISTS mail_facts (k TEXT PRIMARY KEY, v TEXT NOT NULL)",
];
const ready = new WeakSet();
async function box(env) { const db = await files(env); if (!ready.has(db)) { await db.batch(MAIL_SCHEMA.map(q => db.prepare(q))); ready.add(db); } return db; }
const NEXT = "(SELECT MAX(COALESCE((SELECT MAX(rev) FROM mail), 0), COALESCE((SELECT MAX(rev) FROM mail_threads), 0)) + 1)";
const get = async (db, k) => (await db.prepare("SELECT v FROM mail_facts WHERE k = ?").bind(k).first())?.v ?? null;
const set = (db, k, v) => db.prepare("INSERT INTO mail_facts (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(k, v).run();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const hash = async t => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
const text = (v, max) => { let s = typeof v === "string" ? v.replace(/\u0000/g, "").slice(0, max) : ""; if (/[\uD800-\uDBFF]$/.test(s)) s = s.slice(0, -1); return s; };
const line = (v, max) => text(v, max * 4).replace(/\s+/g, " ").trim().slice(0, max);
export const okThread = s => typeof s === "string" && /^[0-9a-f]{8,24}$/.test(s);
const okAddress = s => /^[^\s@<>"',;(){}]+@[^\s@<>"',;(){}]+\.[^\s@<>"',;(){}]+$/.test(s) && s.length <= 200;

// A fresh script, with its own key inside. Only a fingerprint of the key is kept, and an older script stops working
export async function newScript(env, origin) {
  const db = await box(env), key = hex(crypto.getRandomValues(new Uint8Array(32)));
  await set(db, "key", await hash(key));
  await db.prepare("DELETE FROM mail_facts WHERE k IN ('last', 'error')").run();
  return { script: gmailScript(origin + "/mail/in", key) };
}
export async function turnOff(env) { const db = await box(env); await db.prepare("DELETE FROM mail_facts WHERE k IN ('key', 'last', 'error')").run(); return { ok: true }; }
export async function mailStatus(env) {
  const { results } = await (await box(env)).prepare("SELECT k, v FROM mail_facts").all(), f = Object.fromEntries(results.map(r => [r.k, r.v]));
  return { on: !!f.key, last: +f.last || 0, account: f.account || "", error: f.error || "" };
}

// Who has a quote or order on the go, or one finished in the last month: the script looks for these addresses too
async function customers(env, db, now) {
  const { results } = await env.DB.prepare("SELECT json_extract(body,'$.id') AS id, LOWER(TRIM(COALESCE(json_extract(body,'$.customer.email'), ''))) AS email FROM docs WHERE gone = 0 AND id <> 'meta' AND json_extract(body,'$.example') IS NOT 1 AND (json_extract(body,'$.status') NOT IN ('completed','cancelled') OR json_extract(body,'$.completed') >= ?) ORDER BY at DESC")
    .bind(new Date(now - RECENT * DAY).toISOString().slice(0, 10)).all();
  // …and any other address you've matched to one of them by hand
  const { results: also } = await db.prepare("SELECT DISTINCT m.who AS email FROM mail_threads t JOIN mail m ON m.thread = t.thread WHERE t.hidden <> 1 AND EXISTS (SELECT 1 FROM json_each(?) j WHERE instr(',' || t.ord || ',', ',' || j.value || ',') > 0)").bind(JSON.stringify(results.map(r => r.id))).all();
  return [...new Set([...results, ...also].map(r => r.email).filter(okAddress))].slice(0, 200);
}

// The Gmail script's own door: it has a key of its own, which can add emails but not read any
export async function mailIn(req, env, now = Date.now()) {
  const db = await box(env), given = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get("authorization") || "")?.[1], want = await get(db, "key");
  if (!given || !want || await hash(given) !== want) return { status: 401, error: "This script's key isn't in use any more. Make a new script in LW Orders: Settings, Customer emails." };
  const raw = await req.text(); if (raw.length > 1_500_000) return { status: 413, error: "Too much at once" };
  let d; try { d = JSON.parse(raw); } catch {}
  if (!d || typeof d !== "object") return { status: 400, error: "Nothing to read" };
  await db.batch([
    db.prepare("INSERT INTO mail_facts (k, v) VALUES ('last', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(String(now)),
    db.prepare("INSERT INTO mail_facts (k, v) VALUES ('error', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(line(d.error, 300)),
    ...(okAddress(String(d.account || "")) ? [db.prepare("INSERT INTO mail_facts (k, v) VALUES ('account', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(d.account.toLowerCase())] : [])]);
  const list = (Array.isArray(d.messages) ? d.messages : []).slice(0, MAX_BATCH).map(m => ({ id: m?.id, thread: m?.thread, who: line(m?.who, 200).toLowerCase(), name: line(m?.name, 120), mine: m?.mine ? 1 : 0, subject: line(m?.subject, 300), snip: line(m?.body, 180), body: text(m?.body, MAX_BODY),
    files: JSON.stringify((Array.isArray(m?.files) ? m.files : []).slice(0, 20).map(f => line(f, 120)).filter(Boolean)), at: Math.round(+m?.at) }))
    .filter(m => okThread(m.id) && okThread(m.thread) && okAddress(m.who) && m.at > 0 && m.at < now + DAY);
  let added = 0;
  if (list.length) {   // sending the same one twice keeps one
    const f = k => `json_extract(value,'$.${k}')`;
    const { results } = await db.prepare(`INSERT INTO mail (id, thread, who, name, mine, subject, snip, body, files, at, rev) SELECT ${["id", "thread", "who", "name", "mine", "subject", "snip", "body", "files", "at"].map(f).join(", ")}, ${NEXT} FROM json_each(?) WHERE 1 ON CONFLICT (id) DO NOTHING RETURNING id`).bind(JSON.stringify(list)).all();
    added = results.length;
  }
  return { ok: true, added, ...(d.ask ? { customers: await customers(env, db, now) } : {}) };
}

// What the app lists: everything new since last time, without the full wording
export async function listMail(env, rev) {
  const db = await box(env);
  const [m, t, status] = await Promise.all([
    db.prepare("SELECT id, thread, who, name, mine, subject, snip, files, at, rev FROM mail WHERE rev > ? ORDER BY rev").bind(rev).all(),
    db.prepare("SELECT thread, ord, hidden, seen, rev FROM mail_threads WHERE rev > ?").bind(rev).all(), mailStatus(env)]);
  return { rev: Math.max(rev, ...[...m.results, ...t.results].map(r => r.rev)), messages: m.results.map(({ rev, ...x }) => ({ ...x, files: JSON.parse(x.files) })), threads: t.results.map(({ rev, ...x }) => x), status };
}
export async function readThread(env, thread) {
  const { results } = await (await box(env)).prepare("SELECT id, body FROM mail WHERE thread = ? ORDER BY at, id").bind(thread).all();
  return { bodies: Object.fromEntries(results.map(r => [r.id, r.body])) };
}
const okOrd = s => s === "" || s === "-" || (typeof s === "string" && s.length <= 2500 && /^[A-Za-z0-9_\-.~:@+]{1,120}(,[A-Za-z0-9_\-.~:@+]{1,120}){0,19}$/.test(s));
// Changes to conversations: which order, read, hidden. "was" makes an automatic match give way to anything decided since
export async function setThreads(env, list) {
  const L = (Array.isArray(list) ? list : []).slice(0, 40), db = await box(env);
  if (!L.length || !L.every(x => okThread(x?.thread) && (x.ord === undefined || okOrd(x.ord)) && (x.was === undefined || okOrd(x.was)))) return { status: 400, error: "That isn't a conversation" };
  // An app that hasn't refreshed yet doesn't know about several orders at once, so it can't undo them
  const keep = L.filter(x => !(x.was?.includes(",") && !x.many)); if (!keep.length) return { ok: true };
  await db.batch(keep.map(x => {
    const has = { ord: x.ord !== undefined, hidden: x.hidden !== undefined, seen: Number.isSafeInteger(x.seen) };
    return db.prepare(`INSERT INTO mail_threads (thread, ord, hidden, seen, rev) VALUES (?1, ?2, ?3, ?4, ${NEXT}) ON CONFLICT (thread) DO UPDATE SET rev = excluded.rev${has.ord ? ", ord = excluded.ord" : ""}${has.hidden ? ", hidden = excluded.hidden" : ""}${has.seen ? ", seen = MAX(seen, excluded.seen)" : ""}${x.was === undefined ? "" : " WHERE mail_threads.ord = ?5"}`)
      .bind(x.thread, has.ord ? x.ord : "", [2, 3].includes(x.hidden) ? x.hidden : x.hidden ? 1 : 0, has.seen ? x.seen : 0, ...(x.was === undefined ? [] : [x.was]));
  }));
  return { ok: true };
}
// Nightly: ones you said weren't from a customer go after 40 days (once Gmail would no longer send them again), everything else after two years. The originals stay in Gmail
export async function clearMail(env, now = Date.now()) {
  await (await box(env)).prepare("DELETE FROM mail WHERE at < ?1 OR (at < ?2 AND thread IN (SELECT thread FROM mail_threads WHERE hidden = 1))").bind(now - 730 * DAY, now - 40 * DAY).run();
}
