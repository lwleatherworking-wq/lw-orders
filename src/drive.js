// Backups to your own Google Drive: a copy each night, in a folder the app makes, keeping the last 7.
// It can only see the files it made itself (Google's "drive.file" permission), never the rest of your Drive.
import { files, backUp, readBackup } from "./keep.js";

const SCOPE = "https://www.googleapis.com/auth/drive.file openid email";
const FOLDER = "LW Orders backups";
const KEEP = 7;   // a week of nightly copies
const API = "https://www.googleapis.com/drive/v3/files";

export const hasKeys = env => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const back = origin => origin + "/google/back";

async function table(env) {
  const db = await files(env);
  await db.prepare("CREATE TABLE IF NOT EXISTS google (k TEXT PRIMARY KEY, v TEXT NOT NULL)").run();
  return db;
}
const get = async (db, k) => (await db.prepare("SELECT v FROM google WHERE k = ?").bind(k).first())?.v ?? null;
const set = (db, k, v) => db.prepare("INSERT INTO google (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(k, v).run();
const drop = (db, k) => db.prepare("DELETE FROM google WHERE k = ?").bind(k).run();

class DriveError extends Error { constructor(m, gone = false) { super(m); this.gone = gone; } }

// The link to Google's "allow LW Orders to use Drive" page
export async function start(env, origin, now = Date.now()) {
  const db = await table(env), state = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join("");
  await db.prepare("DELETE FROM google WHERE k LIKE 'state:%' AND CAST(v AS INTEGER) < ?").bind(now).run();
  await set(db, "state:" + state, String(now + 15 * 60e3));
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: back(origin), response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent", state });
  return "https://accounts.google.com/o/oauth2/v2/auth?" + q;
}

// Google sends you back here. The state proves it's the same request the app started
export async function finish(env, origin, code, state, now = Date.now()) {
  const db = await table(env);
  if (!state || !/^[0-9a-f]{48}$/.test(state)) throw new DriveError("That link has expired. Go back to the app and press Connect Google Drive again.");
  const until = await get(db, "state:" + state);
  await drop(db, "state:" + state);
  if (!until || +until < now) throw new DriveError("That link has expired. Go back to the app and press Connect Google Drive again.");
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: back(origin), grant_type: "authorization_code" }) });
  const t = await r.json().catch(() => ({}));
  if (!r.ok || !t.refresh_token) throw new DriveError("Google didn't give permission. Go back to the app and try Connect Google Drive again.");
  if (!String(t.scope || "").includes("drive.file")) throw new DriveError("Google Drive wasn't ticked on Google's page. Try again and leave the Drive box ticked.");
  let email = "";
  try { email = JSON.parse(atob(t.id_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).email || ""; } catch {}
  await set(db, "refresh", t.refresh_token);
  await set(db, "email", email);
  await drop(db, "folder");
  await drop(db, "last");
  return email;
}

async function token(env, db) {
  const refresh = await get(db, "refresh");
  if (!refresh) throw new DriveError("Google Drive isn't connected", true);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ refresh_token: refresh, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, grant_type: "refresh_token" }) });
  const t = await r.json().catch(() => ({}));
  if (r.status === 400 || r.status === 401) throw new DriveError("Google has stopped the connection. Press Connect Google Drive to link it again.", true);
  if (!r.ok || !t.access_token) throw new DriveError("Couldn't reach Google. It'll try again tonight.");
  return t.access_token;
}

async function call(tok, url, init = {}) {
  const r = await fetch(url, { ...init, headers: { authorization: "Bearer " + tok, ...(init.headers || {}) } });
  if (r.status === 403 && /accessNotConfigured|SERVICE_DISABLED|has not been used/.test(await r.clone().text())) throw new DriveError("The Google Drive API is turned off in the LW Orders Google Cloud project. Turn it on there (APIs & Services, Google Drive API, Enable), then press Send to Drive now.");
  if (r.status === 401 || r.status === 403) throw new DriveError("Google Drive refused the backup. Press Connect Google Drive to link it again.", true);
  if (!r.ok && r.status !== 404) throw new DriveError("Google Drive had a problem. It'll try again tonight.");
  return r;
}

async function folder(db, tok) {
  const id = await get(db, "folder");
  if (id) {
    const r = await call(tok, `${API}/${encodeURIComponent(id)}?fields=id,trashed`);
    if (r.ok && !(await r.json()).trashed) return id;
  }
  const r = await call(tok, API + "?fields=id", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name: FOLDER, mimeType: "application/vnd.google-apps.folder" }) });
  const made = (await r.json()).id;
  await set(db, "folder", made);
  return made;
}

// Send the newest backup (or a fresh one) to Drive, then tidy the folder down to the last 30
export async function toDrive(env, fresh = false, now = Date.now()) {
  const db = await table(env);
  if (!hasKeys(env) || !await get(db, "refresh")) return null;
  let last;
  try {
    const tok = await token(env, db);
    const id = fresh ? await backUp(env, "now", now) : (await db.prepare("SELECT id FROM backups ORDER BY at DESC LIMIT 1").first())?.id;
    const text = id && await readBackup(env, id);
    if (!text) throw new DriveError("There was no backup to send.");
    const dir = await folder(db, tok);
    const day = new Date(now).toISOString().slice(0, 19).replace("T", " ").replace(/:/g, ".");   // to the second, so two sends a minute apart never share a name
    const name = `LW Orders backup ${day}.json`;
    const s = await call(tok, "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id", { method: "POST",
      headers: { "content-type": "application/json; charset=UTF-8", "x-upload-content-type": "application/json" }, body: JSON.stringify({ name, parents: [dir], mimeType: "application/json" }) });
    const at = s.headers.get("location");
    if (!at || !at.startsWith("https://www.googleapis.com/")) throw new DriveError("Google Drive had a problem. It'll try again tonight.");
    const up = await call(tok, at, { method: "PUT", headers: { "content-type": "application/json" }, body: text });
    if (!up.ok) throw new DriveError("Google Drive had a problem. It'll try again tonight.");
    // Keep the newest 7 copies
    const q = new URLSearchParams({ q: `'${dir}' in parents and trashed = false`, orderBy: "createdTime desc", pageSize: "100", fields: "files(id)" });
    const L = (await (await call(tok, `${API}?${q}`)).json()).files || [];
    for (const f of L.slice(KEEP)) await call(tok, `${API}/${encodeURIComponent(f.id)}`, { method: "DELETE" });
    last = { at: now, ok: true, name, kb: Math.round(text.length / 1024) };
  } catch (e) {
    if (!(e instanceof DriveError)) console.error(e);
    last = { at: now, ok: false, error: e instanceof DriveError ? e.message : "Something went wrong sending the backup to Google Drive. It'll try again tonight." };
  }
  await set(db, "last", JSON.stringify(last));
  return last;
}

export async function driveStatus(env) {
  if (!hasKeys(env)) return { keys: false };
  const db = await table(env), on = !!await get(db, "refresh");
  return { keys: true, on, email: on ? await get(db, "email") || "" : "", last: on ? JSON.parse(await get(db, "last") || "null") : null };
}

export async function disconnect(env) {
  const db = await table(env), refresh = await get(db, "refresh");
  if (refresh) await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: refresh }) }).catch(() => {});
  for (const k of ["refresh", "email", "folder", "last"]) await drop(db, k);
}
