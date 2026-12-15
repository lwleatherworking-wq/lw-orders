import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker, { allowed } from "../src/index.js";
import { SCHEMA } from "../src/docs.js";
import { sales } from "../src/sales.js";
import { makeCookie } from "../src/auth.js";
import { forget } from "../src/shopify.js";

// A real SQLite database behind D1's calls
const d1 = () => { const db = new DatabaseSync(":memory:"); SCHEMA.forEach(q => db.exec(q));
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { prepare: q => st(q), batch: async l => { for (const s of l) await s.run(); } }; };
const env = () => ({ DB: d1(), SHOP: "x.myshopify.com", API_VERSION: "2026-10", APP_PASSCODE: "a long test passcode", SHOPIFY_CLIENT_ID: "id", SHOPIFY_CLIENT_SECRET: "sec" });
const O = "https://lw.test";
const as = async e => { const cookie = (await makeCookie(e)).split(";")[0]; return (p, o = {}) => worker.fetch(new Request(O + p, { ...o, headers: { cookie, origin: O, ...o.headers } }), e); };
const put = (go, id, body) => go("/api/docs/" + id, { method: "PUT", body: JSON.stringify({ body }) });

test("orders save, and another device hears only what's new", async () => { const go = await as(env());
  assert.equal((await (await put(go, "o_a", { id: "a", item: "Belt £5 “x”" })).json()).rev, 1); await put(go, "o_b", { id: "b" });
  const all = await (await go("/api/docs?since=0")).json(); assert.deepEqual(all.docs.map(d => d.id), ["o_a", "o_b"]); assert.equal(all.docs[0].body.item, "Belt £5 “x”");
  await put(go, "o_a", { id: "a", item: "Wallet" }); await go("/api/docs/o_b", { method: "DELETE" });
  const more = await (await go("/api/docs?since=" + all.rev)).json(); assert.deepEqual(more.docs.map(d => [d.id, d.gone]), [["o_a", 0], ["o_b", 1]]);
  assert.deepEqual((await (await go("/api/docs?since=0")).json()).docs.map(d => d.id), ["o_a"]); });
test("nothing saves without signing in, from elsewhere, or under an odd name", async () => { const e = env(), go = await as(e);
  assert.equal((await worker.fetch(new Request(O + "/api/docs/o_a", { method: "PUT", headers: { origin: O }, body: "{}" }), e)).status, 401);
  assert.equal((await go("/api/docs/o_a", { method: "PUT", body: "{}", headers: { origin: "https://evil.test" } })).status, 403);
  assert.equal((await put(go, "x_y", {})).status, 400); assert.equal((await put(go, "o_a", [1])).status, 400); assert.equal((await go("/api/docs/meta", { method: "DELETE" })).status, 400); });
test("every request the app really makes is allowed, and other changes aren't", () => {
  const src = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const muts = [...src.matchAll(/`(mutation\(.*?)`/gs)].map(m => m[1].replace(/\$\{key\}/g, "k-1").replace(/\$\{ORDER_F\}/g, "id lineItems(first: 3) { nodes { title } }"));
  assert.equal(muts.length, 3); muts.forEach(m => { assert.ok(allowed(m, true), m); assert.ok(!allowed(m, false)); });
  const qs = [...src.matchAll(/`(query\(.*?)`/gs)].map(m => m[1]); assert.ok(qs.length >= 3); qs.forEach(q => assert.ok(allowed(q, false), q));
  for (const bad of ["mutation{ productDelete(input:{id:1}){ deletedProductId } }", "mutation($i:X!){ draftOrderCreate(input:$i){ x } orderDelete(id:1){ y } }", "mutation{ a: orderDelete(id:1){ y } }", "mutation A{ draftOrderCreate(input:1){x} } mutation B{ orderDelete(id:1){x} }", "query{a} mutation{ orderDelete(id:1){x} }", "mutation{ inventorySetQuantities(input:1) @idempotent(key:\"k\"){ x } themeDelete(id:1){ y } }"])
    assert.ok(!allowed(bad, true) && !(allowed(bad, false) && /mutation/.test(bad)), bad); });
test("sales are counted from orders, cancelled ones aside, and never twice", async () => { forget(); const now = Date.parse("2026-12-15T10:00:00Z"), V = n => ({ id: "gid://shopify/ProductVariant/" + n });
  const orders = [{ id: "g/1", createdAt: "2026-12-01T09:00:00Z", cancelledAt: null, lineItems: { nodes: [{ currentQuantity: 2, variant: V(7) }, { currentQuantity: 1, variant: V(7) }, { currentQuantity: 1, variant: null }] } },
    { id: "g/2", createdAt: "2026-12-02T09:00:00Z", cancelledAt: "2026-12-03T09:00:00Z", lineItems: { nodes: [{ currentQuantity: 5, variant: V(7) }] } }];
  globalThis.fetch = async u => String(u).endsWith("access_token") ? Response.json({ access_token: "t", scope: "", expires_in: 86399 }) : Response.json({ data: { orders: { nodes: orders, pageInfo: { hasNextPage: false } } } });
  const e = env(); assert.deepEqual(await sales(e, now), { days: 60, loose: 1, sold: [["7", 3]] }); assert.deepEqual(await sales(e, now + 10 * 864e5), { days: 70, loose: 1, sold: [["7", 3]] });
  assert.equal((await sales(e, now + 60 * 864e5)).days, 90); });
test("the page only runs its own scripts", async () => { const e = { ...env(), ASSETS: { fetch: async () => new Response("<p>app") } }, r = await (await as(e))("/");
  const c = r.headers.get("content-security-policy"); assert.match(c, /script-src 'self';/); const page = readFileSync(new URL("../public/app.html", import.meta.url), "utf8"); assert.doesNotMatch(page, /<script>|\son\w+=/); });
