import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { forget, missing } from "../src/shopify.js";

const fakeDb = () => { let tries = []; const st = (sql, a = []) => ({ bind: (...b) => st(sql, b),
  run: async () => { if (/^INSERT/.test(sql)) tries.push(a[0]); if (sql === "DELETE FROM tries") tries = []; return {}; }, first: async () => ({ n: tries.length }) });
  return { prepare: st, batch: async l => { for (const s of l) await s.run(); } }; };
const env = () => ({ DB: fakeDb(), SHOP: "x.myshopify.com", API_VERSION: "2026-10", APP_PASSCODE: "a long test passcode", SHOPIFY_CLIENT_ID: "id", SHOPIFY_CLIENT_SECRET: "sec" });
const ALL = "read_orders,read_customers,write_draft_orders,read_products,write_inventory,read_locations";
const shop = ({ scope = ALL, ok = true, stale = 0 } = {}) => { const seen = { tokens: 0 }; globalThis.fetch = async (u, o) => {
  if (String(u).endsWith("/access_token")) { seen.tokens++; seen.body = String(o.body); return ok ? Response.json({ access_token: "tok", scope, expires_in: 86399 }) : new Response("<html><head><title>x</title></head><body>Oauth error invalid_request</body></html>", { status: 400 }); }
  if (stale-- > 0) return new Response("{}", { status: 401 });
  return Response.json({ data: { orders: { nodes: [{ name: "#1" }] } } }); }; return seen; };
const O = "https://lw.test", req = (p, o = {}) => new Request(O + p, o);
const login = (e, code, origin = O) => worker.fetch(req("/login", { method: "POST", headers: { origin }, body: new URLSearchParams({ passcode: code }) }), e);

test("nothing is shown without signing in", async () => { shop(); const e = env();
  assert.equal((await worker.fetch(req("/api/status"), e)).status, 401);
  assert.match(await (await worker.fetch(req("/"), e)).text(), /Passcode/);
  assert.equal((await worker.fetch(req("/api/status", { headers: { cookie: "lw=9999999999999." + "0".repeat(64) } }), e)).status, 401); });
test("the right passcode signs in, and the check passes", async () => { forget(); const seen = shop(), e = env(), r = await login(e, e.APP_PASSCODE);
  assert.equal(r.status, 303); const c = r.headers.get("set-cookie"); assert.match(c, /HttpOnly; Secure; SameSite=Strict/);
  const s = await (await worker.fetch(req("/api/status", { headers: { cookie: c.split(";")[0] } }), e)).json();
  assert.ok(s.every(x => x.ok), JSON.stringify(s)); assert.equal(seen.tokens, 1); assert.match(seen.body, /grant_type=client_credentials/); });
test("wrong passcodes lock it, even for the right one", async () => { const e = env(); for (let i = 0; i < 8; i++) assert.equal((await login(e, "nope")).status, 401); assert.equal((await login(e, e.APP_PASSCODE)).status, 429); });
test("another site can't post to it", async () => { const e = env(); assert.equal((await login(e, e.APP_PASSCODE, "https://evil.test")).status, 403); });
test("a Shopify refusal is explained", async () => { forget(); shop({ ok: false }); const e = env(), c = (await login(e, e.APP_PASSCODE)).headers.get("set-cookie").split(";")[0];
  const t = await (await worker.fetch(req("/check", { headers: { cookie: c } }), e)).text(); assert.match(t, /Oauth error invalid_request/); assert.doesNotMatch(t, /<title>x/); });
test("a withdrawn pass is renewed once", async () => { forget(); const seen = shop({ stale: 1 }), e = env(), c = (await login(e, e.APP_PASSCODE)).headers.get("set-cookie").split(";")[0];
  const s = await (await worker.fetch(req("/api/status", { headers: { cookie: c } }), e)).json(); assert.ok(s.every(x => x.ok)); assert.equal(seen.tokens, 2); });
test("missing permissions are named", () => { assert.deepEqual(missing(["write_orders", "read_products"]).map(x => x[0]), ["read_customers", "write_draft_orders", "write_inventory", "read_locations"]); });
test("the page lets the browser say where its own form came from", async () => { const r = await worker.fetch(req("/"), env()); assert.equal(r.headers.get("referrer-policy"), "same-origin"); });
test("the check sees permissions approved since the last look", async () => { forget(); shop({ scope: "read_orders" }); const e = env(), c = (await login(e, e.APP_PASSCODE)).headers.get("set-cookie").split(";")[0];
  const look = async () => (await (await worker.fetch(req("/api/status", { headers: { cookie: c } }), e)).json()).find(x => x.name === "Permissions").ok;
  assert.equal(await look(), false); shop(); assert.equal(await look(), true); });
