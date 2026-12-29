import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { SCHEMA } from "../src/docs.js";
import { makeCookie } from "../src/auth.js";
const d1 = schema => { const db = new DatabaseSync(":memory:"); schema.forEach(q => db.exec(q));
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { prepare: q => st(q), batch: async l => { for (const s of l) await s.run(); } }; };
const O = "https://lw.test";
// A pretend Google: tokens, a Drive folder, uploads and deletes
function google() {
  const g = { files: [], folders: 0, revoked: 0, fail: null, calls: [] };
  g.fetch = async (u, init = {}) => { const url = String(u); g.calls.push(init.method + " " + url.split("?")[0]);
    const body = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : init.body;
    const J = (j, s = 200, h = {}) => new Response(JSON.stringify(j), { status: s, headers: { "content-type": "application/json", ...h } });
    if (url === "https://oauth2.googleapis.com/token") {
      if (body.grant_type === "authorization_code") return body.code === "good" ? J({ refresh_token: "r1", access_token: "a", scope: "openid https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email", id_token: "x." + btoa(JSON.stringify({ email: "luke@example.com" })) + ".y" }) : J({ error: "invalid_grant" }, 400);
      return g.fail === "token" ? J({ error: "invalid_grant" }, 400) : J({ access_token: "a" }); }
    if (url === "https://oauth2.googleapis.com/revoke") { g.revoked++; return J({}); }
    if (url.startsWith("https://www.googleapis.com/drive/v3/files?fields=id") && init.method === "POST") { g.folders++; return J({ id: "folder" + g.folders }); }
    if (url.startsWith("https://www.googleapis.com/drive/v3/files/folder")) return J({ id: "folder1", trashed: false });
    if (url.startsWith("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable")) { g.pending = JSON.parse(init.body); return new Response(null, { status: 200, headers: { location: "https://www.googleapis.com/upload/session/1" } }); }
    if (url === "https://www.googleapis.com/upload/session/1") { g.files.unshift({ id: "f" + (g.files.length + 1), name: g.pending.name, parents: g.pending.parents, text: init.body }); return J({ id: "f" }); }
    if (url.startsWith("https://www.googleapis.com/drive/v3/files?") && (!init.method || init.method === "GET")) return J({ files: g.files.map(f => ({ id: f.id })) });
    if (init.method === "DELETE") { const id = decodeURIComponent(url.split("/").pop()); g.files = g.files.filter(f => f.id !== id); return new Response(null, { status: 204 }); }
    return J({ error: "?" }, 500); };
  return g; }
const start = async (keys = true) => {
  const e = { DB: d1(SCHEMA), FILES: d1([]), APP_PASSCODE: "a long test passcode", SHOPIFY_CLIENT_ID: "i", SHOPIFY_CLIENT_SECRET: "s", ...(keys ? { GOOGLE_CLIENT_ID: "1.apps.googleusercontent.com", GOOGLE_CLIENT_SECRET: "gs" } : {}) };
  const cookie = (await makeCookie(e)).split(";")[0], g = google(); globalThis.fetch = g.fetch;
  const go = async (p, method = "GET", body, signed = true) => { const r = await worker.fetch(new Request(O + p, { method, redirect: "manual", headers: { ...(signed ? { cookie } : {}), origin: O }, body: body && JSON.stringify(body) }), e); return r; };
  return { e, g, go }; };

test("without Google keys there's nothing to connect", async () => { const { go } = await start(false);
  assert.deepEqual(await (await go("/api/google")).json(), { keys: false });
  assert.equal((await go("/google/start")).status, 404); });

test("connect, send a copy, keep the last 30, disconnect", async () => { const { go, g, e } = await start();
  await go("/api/docs/o_1", "PUT", { body: { id: "1", item: "Belt" } });
  assert.deepEqual(await (await go("/api/google")).json(), { keys: true, on: false, email: "", last: null });
  assert.equal((await go("/google/start", "GET", null, false)).status, 401, "the start needs the app sign-in");
  const s = await go("/google/start"); assert.equal(s.status, 303);
  const to = new URL(s.headers.get("location")); assert.equal(to.host, "accounts.google.com");
  assert.equal(to.searchParams.get("redirect_uri"), O + "/google/back"); assert.match(to.searchParams.get("scope"), /drive\.file/); assert.equal(to.searchParams.get("access_type"), "offline");
  const state = to.searchParams.get("state");
  // A made-up state, or a bad code, connects nothing
  assert.equal((await go("/google/back?code=good&state=" + "a".repeat(48), "GET", null, false)).status, 400);
  // Google sends you back, in a browser that isn't signed in to the app
  const b = await go(`/google/back?code=good&state=${state}`, "GET", null, false); assert.equal(b.status, 200); assert.match(await b.text(), /Google Drive connected/);
  assert.equal((await go(`/google/back?code=good&state=${state}`, "GET", null, false)).status, 400, "a state works once");
  let st = await (await go("/api/google")).json(); assert.equal(st.on, true); assert.equal(st.email, "luke@example.com"); assert.equal(st.last.ok, true);
  assert.equal(g.files.length, 1); assert.equal(g.files[0].parents[0], "folder1"); assert.ok(JSON.parse(g.files[0].text).orders.some(o => o.item === "Belt"));
  // Nightly, then 35 more sends: only 30 stay
  await worker.scheduled({ scheduledTime: Date.now() }, e);
  for (let i = 0; i < 35; i++) await go("/api/google/backup", "POST");
  assert.equal(g.files.length, 30); assert.equal(g.folders, 1, "one folder, made once");
  // Google withdraws permission: say so, plainly
  g.fail = "token"; const r = await (await go("/api/google/backup", "POST")).json(); assert.equal(r.ok, false); assert.match(r.error, /Connect Google Drive/);
  await go("/api/google/off", "POST"); assert.equal(g.revoked, 1); assert.equal((await (await go("/api/google")).json()).on, false);
  assert.ok(!g.calls.some(c => /accounts\.google\.com/.test(c)), "never fetches the sign-in page itself"); });

test("saying no on Google's page connects nothing", async () => { const { go } = await start();
  const r = await go("/google/back?error=access_denied&state=x", "GET", null, false); assert.equal(r.status, 200); assert.match(await r.text(), /chose not to allow/); });

test("the privacy page is public", async () => { const { go } = await start();
  const r = await go("/privacy", "GET", null, false); assert.equal(r.status, 200); assert.match(await r.text(), /drive\.file/); });
