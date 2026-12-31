import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { SCHEMA } from "../src/docs.js";
import { makeCookie } from "../src/auth.js";
const d1 = schema => { const db = new DatabaseSync(":memory:"); schema.forEach(q => db.exec(q));
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { prepare: q => st(q), batch: async l => { for (const s of l) await s.run(); } }; };
const O = "https://lw.test";
const start = async () => { const e = { DB: d1(SCHEMA), FILES: d1([]), APP_PASSCODE: "a long test passcode", SHOPIFY_CLIENT_ID: "i", SHOPIFY_CLIENT_SECRET: "s" }, cookie = (await makeCookie(e)).split(";")[0];
  return { e, go: async (p, method = "GET", body) => { const r = await worker.fetch(new Request(O + p, { method, headers: { cookie, origin: O }, body: body && JSON.stringify(body) }), e); return { status: r.status, j: await r.json() }; } }; };
const src = readFileSync(new URL("../public/templates.js", import.meta.url), "utf8"), A = new Function(src.split("/*CORE*/")[1].split("/*END*/")[0] + ";return{BASE,PRESETS,CATS,build,flatPts,inside,sheetSVG,view}")();

test("templates save, list, change and delete, and never mix with orders", async () => { const { go } = await start(), s = { preset: "bifold", ks: [3, 3] };
  assert.deepEqual((await go("/api/designs")).j.designs, []);
  assert.equal((await go("/api/designs/tabc1234", "PUT", { name: ' Dad\'s "£20" 🔥 ', s })).status, 200); await go("/api/docs/o_a", "PUT", { body: { id: "a" } });
  let l = (await go("/api/designs")).j.designs; assert.equal(l.length, 1); assert.equal(l[0].name, 'Dad\'s "£20" 🔥'); assert.deepEqual(l[0].s, s);
  assert.deepEqual((await go("/api/docs?since=0")).j.docs.map(d => d.id), ["o_a"]);
  await go("/api/designs/tabc1234", "DELETE"); assert.deepEqual((await go("/api/designs")).j.designs, []); });
test("only real templates are kept, and only when signed in", async () => { const { e, go } = await start(), s = { preset: "bifold" };
  for (const [id, b] of [["o_a", { name: "x", s }], ["tabc1234", { name: "", s }], ["tabc1234", { name: "x".repeat(61), s }], ["tabc1234", { name: "x", s: [1] }], ["tabc1234", { name: "x" }], ["tabc1234", { name: "x", s: { a: "y".repeat(9000) } }]]) assert.equal((await go("/api/designs/" + id, "PUT", b)).status, 400);
  assert.equal((await worker.fetch(new Request(O + "/api/designs"), e)).status, 401); });
test("backups hold the templates too", async () => { const { go } = await start(); await go("/api/docs/o_a", "PUT", { body: { id: "a" } }); await go("/api/designs/tabc1234", "PUT", { name: "Belt pouch", s: { preset: "tknife" } });
  const id = (await go("/api/backups", "POST")).j.id, b = (await go("/api/backups/" + id)).j; assert.deepEqual(b.orders, [{ id: "a" }]); assert.equal(b.designs[0].name, "Belt pouch"); assert.deepEqual(b.designs[0].s, { preset: "tknife" }); });
test("every design draws cleanly, with its holes on the leather and its sheets on the bed", () => {
  assert.equal(A.PRESETS.length, 50);
  for (const [id, , o] of A.PRESETS) { const s = { ...A.BASE, ...o }, m = A.build(s); assert.deepEqual(m.checks.filter(c => !c[0]), [], id); assert.ok(m.sheets.length && !m.sheets.bad.length, id);
    for (const q of m.uniq) { const p = A.flatPts(q.c); for (const h of q.holes) assert.ok(A.inside(p, h.x, h.y), `${id} ${q.label}`); }
    const svg = m.sheets.map(x => A.sheetSVG(x, s, false)).join(""); assert.match(svg, /width="300mm" height="400mm"/); assert.doesNotMatch(svg + A.view(m, s, "in"), /NaN|undefined/); } });
test("the slanted passport cover's pockets line up with the outer, whatever the stitching", () => {
  const base = { ...A.BASE, ...A.PRESETS.find(p => p[0] === "passslant")[2] };
  for (const pitch of [3, 3.38, 3.85, 4, 5, 6]) for (const off of [2.5, 3, 4, 5]) for (const r of [0, 5, 8]) for (const itemW of [88, 100]) {
    const m = A.build({ ...base, pitch, off, r, itemW }), [out, front, back] = m.pieces, at = `${pitch}/${off}/${r}/${itemW}`;
    // seen from inside: the front pocket is on the left, the back pocket on the right, and the outer turned over
    const O = out.holes.map(h => [m.TW - h.x, h.y]), on = [[front, h => [h.x, h.y + front.places[0][1]]], [back, h => [h.x + back.places[0][0], h.y]]].flatMap(([q, f]) => q.holes.map(f));
    assert.equal(O.length, on.length, at); for (const a of on) assert.ok(O.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < .03), at);
    for (const q of [front, back]) { const p = A.flatPts(q.c); for (const h of q.holes) { assert.ok(A.inside(p, h.x, h.y), at); assert.ok(p.every((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.abs((b[0] - a[0]) * (a[1] - h.y) - (a[0] - h.x) * (b[1] - a[1])) / l > .8 || Math.min(Math.hypot(a[0] - h.x, a[1] - h.y), Math.hypot(b[0] - h.x, b[1] - h.y)) > l; }), at); } }
  }
  const m = A.build(base); assert.deepEqual(m.pieces.map(q => [q.w, q.h, q.holes.length]), [[196, 135, 94], [78, 121.5, 47], [36, 135, 47]]);
});
