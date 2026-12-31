import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker, { allowed } from "../src/index.js";
import { SCHEMA } from "../src/docs.js";
import { sales } from "../src/sales.js";
import { makeCookie } from "../src/auth.js";
import { stale } from "../src/auth.js";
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
  assert.equal(muts.length, 4); muts.forEach(m => { assert.ok(allowed(m, true), m); assert.ok(!allowed(m, false)); });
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
test("the page and the check agree on the version, and it changes with any of the app's files", async () => { const files = {}, e = { ...env(), ASSETS: { fetch: async r => { const p = new URL(r.url).pathname; return new Response(r.method === "HEAD" ? null : '<!doctype html><html lang="en-GB">', { headers: { etag: files[p] || '"a"' } }); } } };
  const at = async () => (await (await worker.fetch(new Request(O + "/health"), e)).json()).v, a = await at(), page = await (await (await as(e))("/")).text(); assert.match(a, /^[0-9a-f]{16}$/); assert.ok(page.includes(`<html data-v="${a}" lang`));
  files["/app.js"] = 'W/"a"'; assert.equal(await at(), a); files["/library.js"] = '"b"'; assert.notEqual(await at(), a); });
test("the widget's list: running order, new arrivals in, sent and dismissed ones out", async () => { forget(); const g = n => "gid://shopify/Order/" + n, e = env(), go = await as(e);
  const doc = (id, n, o = {}) => put(go, "o_" + id, { id, num: "#" + n, status: "new", due: "2026-12-20", qty: 1, customer: { name: " Al " }, shopify: { id: g(n), total: 35.5, fulfilledSeen: false, items: [{ title: "Belt", variant: "Small", qty: 2 }, { title: "Wallet", variant: "", qty: 1, img: "https://cdn.shopify.com/w.webp?v=1" }] }, ...o });
  await doc("a", 1); await doc("b", 2, { due: "2026-12-18" }); await doc("sent", 3); await doc("hold", 11, { due: "2026-12-21" }); await doc("old", 12, { due: "2026-12-21" }); await doc("done", 4, { status: "completed" }); await doc("enq", 5, { status: "enquiry" });
  await put(go, "o_hand", { id: "hand", num: "#9", status: "making", due: "", item: "Case Protector", qty: 32, customer: { name: "Sam" }, extras: [{ desc: "Strap" }] });
  await put(go, "meta", { settings: { running: { order: ["hand"] } }, sync: { sources: { etsy: true, web: true, draft: false }, dismissed: [g(7)], since: "2026-11-01", leadDays: 7 } });
  const s = (n, o = {}) => ({ id: g(n), name: "#" + n, createdAt: "2026-12-15T08:00:00Z", cancelledAt: null, sourceName: "web", tags: [], app: null, customer: { displayName: "New Person" }, totalPriceSet: { shopMoney: { amount: "42.00" } }, lineItems: { nodes: [{ title: "Case", variantTitle: "Default Title", quantity: 1, image: { url: "https://cdn.shopify.com/c.webp" } }] }, ...o });
  let nodes = [s(1), s(2), s(4), s(5), s(6), s(7), s(8, { sourceName: "shopify_draft_order" }), s(10, { createdAt: "2026-10-01T08:00:00Z" })], down = false;
  globalThis.fetch = async (u, i) => String(u).endsWith("access_token") ? Response.json({ access_token: "t", scope: "", expires_in: 86399 }) : String(i?.body).includes("nodes(ids") ? Response.json({ data: { nodes: [{ id: g(3), cancelledAt: null, displayFulfillmentStatus: "FULFILLED" }, { id: g(11), cancelledAt: null, displayFulfillmentStatus: "ON_HOLD" }, null] } }) : down ? new Response("no", { status: 503 }) : Response.json({ data: { orders: { nodes, pageInfo: { hasNextPage: false } } } });
  const look = async () => (await go("/api/glance")).json(); let r = await look();
  assert.deepEqual(r.orders.map(o => o.id), ["hand", "b", "a", "enq", "hold", "old", "6"]); assert.equal(r.live, true);
  assert.deepEqual(r.orders[0], { id: "hand", key: "", num: "#9", status: "making", due: "", who: "Sam", qty: 32, what: "Case Protector", size: "", more: 1, total: null, pic: "" });
  assert.deepEqual(r.orders[2], { id: "a", key: "1", num: "#1", status: "new", due: "2026-12-20", who: "Al", qty: 2, what: "Belt", size: "Small", more: 1, total: 35.5, pic: "https://cdn.shopify.com/w.webp?v=1" }); assert.equal(r.orders[6].due, "2026-12-22"); assert.equal(r.orders[6].total, 42); assert.equal(r.orders[6].pic, "https://cdn.shopify.com/c.webp");
  down = true; r = await look(); assert.equal(r.live, false); assert.deepEqual(r.orders.map(o => o.id), ["hand", "b", "a", "sent", "enq", "hold", "old"]); });
test("using the app renews the sign-in", async () => { const c = async days => new Request(O, { headers: { cookie: (await makeCookie(env(), Date.now() - days * 864e5)).split(";")[0] } }); assert.equal(stale(await c(5)), false); assert.equal(stale(await c(40)), true); });

test("every script on the page is served, and fetched afresh with each version", async () => {
  const page = readFileSync(new URL("../public/app.html", import.meta.url), "utf8"), names = [...page.matchAll(/<script src="\/(\w+)\.js"/g)].map(m => m[1]), src = readFileSync(new URL("../src/index.js", import.meta.url), "utf8");
  assert.ok(names.includes("marks")); const parts = /PARTS = (\[.*?\])/.exec(src)[1], list = /"\\\/\((.*?)\)\\\.js"/.exec(src)?.[1] ?? /\(src\|href\)="\\\/\(([\w|]+)\)/.exec(src)[1];
  for (const n of names) { assert.ok(parts.includes(`"${n}.js"`), n); assert.ok(list.split("|").includes(n), n); assert.ok(src.includes(`${n}\\.js`), n); } });
