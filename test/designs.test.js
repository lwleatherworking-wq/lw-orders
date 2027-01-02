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
const src = readFileSync(new URL("../public/templates.js", import.meta.url), "utf8"), A = new Function(src.split("/*CORE*/")[1].split("/*END*/")[0] + ";return{BASE,PRESETS,CATS,build,flatPts,segD,inside,sheetSVG,view}")();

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
  assert.equal(A.PRESETS.length, 69);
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
test("the stepped bifold's layers line up, whatever the stitching", () => {
  const base = { ...A.BASE, ...A.PRESETS.find(p => p[0] === "stepped")[2] }, near = (a, L, t = .03) => L.some(b => Math.hypot(a[0] - b[0], a[1] - b[1]) < t);
  for (const pitch of [3, 3.38, 3.85, 4, 5, 6]) for (const off of [2.5, 3, 4, 5]) for (const k of [1, 2, 3, 4]) for (const hid of [true, false]) {
    const m = A.build({ ...base, pitch, off, ks: [k, k], hid }), at = `${pitch}/${off}/${k}/${hid}`, by = n => m.pieces.filter(q => q.name === n), on = q => q.holes.map(h => [h.x + q.places[0][0], h.y + q.places[0][1]]);
    const [out] = by("Outer"), [lin] = by("Lining"), back = by("Backing piece"), pk = [...by("Front pocket"), ...by("T pocket")], L = on(lin), B = back.flatMap(on), K = pk.flatMap(on), d = m.TW - m.LW;
    assert.deepEqual(m.uniq.map(q => [q.name, q.qty, q.flip]), [["Outer", 1, 0], ["Lining", 1, 0], ["Backing piece", 2, 1], ...(k > 1 ? [["T pocket", 2 * (k - 1), k - 1]] : []), ["Front pocket", 2, 1]].sort((a, b) => m.uniq.findIndex(q => q.name === a[0]) - m.uniq.findIndex(q => q.name === b[0])), at);
    for (const a of K) assert.ok(near(a, B), at); for (const a of L) assert.ok(near(a, B), at); const wx = back[0].w - off; // above the pockets, the row by the fold is only in the backing piece
    for (const a of B) assert.ok(near(a, L) || near(a, K) || Math.abs(a[0] - wx) < .02 || Math.abs(m.LW - a[0] - wx) < .02, at); assert.deepEqual(m.checks.filter(c => !c[0]), [], at);
    for (const h of out.holes) assert.ok(near([h.x > m.TW / 2 ? h.x - d : h.x, h.y], L), at);
    for (const q of m.pieces) { const p = A.flatPts(q.c); for (const h of q.holes) { assert.ok(A.inside(p, h.x, h.y), at + q.name); assert.ok(p.every((a, i) => { const b = p[(i + 1) % p.length], vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((h.x - a[0]) * vx + (h.y - a[1]) * vy) / (vx * vx + vy * vy))); return Math.hypot(h.x - a[0] - t * vx, h.y - a[1] - t * vy) > 1.45; }), at + q.name); } }
  }
  const m = A.build(base); assert.deepEqual(m.uniq.map(q => [q.name, q.w, q.h, q.holes.length]), [["Outer", 227.74, 93.73, 76], ["Lining", 224.74, 93.73, 114], ["Backing piece", 102.37, 93.73, 89], ["T pocket", 102.37, 47.37, 15], ["Front pocket", 102.37, 47.37, 34]]);
});
test("the laced bag's holes pair up round the curve, and nothing is lost when the side strip is split", () => {
  const base = { ...A.BASE, ...A.PRESETS.find(p => p[0] === "laced")[2] };
  for (const bw of [200, 230, 280]) for (const bh of [170, 185, 220]) for (const lace of [4, 5, 6]) for (const bd of [60, 80]) {
    const m = A.build({ ...base, bw, bh, bd, lace }), at = `${bw}/${bh}/${lace}/${bd}`, q = n => m.pieces.find(x => x.name === n), lc = n => q(n).holes.filter(h => h.d === "lace"), f = lc("Front"), b = lc("Back and flap"), g = lc("Side and base strip"), top = g.filter(h => h.y < bd / 2).map(h => h.x);
    assert.equal(f.length, b.length, at); assert.equal(g.length, 2 * f.length, at); const dy = b[0].y - f[0].y;
    f.forEach((h, i) => { assert.ok(Math.abs(b[i].x - h.x) < .02 && Math.abs(b[i].y - dy - h.y) < .02, at); const o = f[f.length - 1 - i]; assert.ok(Math.abs(o.x + h.x - bw) < .03 && Math.abs(o.y - h.y) < .03, at); if (i) assert.ok(Math.abs(Math.hypot(h.x - f[i - 1].x, h.y - f[i - 1].y) - (top[i] - top[i - 1])) < .8, at); });
    for (const x of m.pieces) { const P = A.flatPts(x.c); for (const h of x.holes) assert.ok(A.inside(P, h.x, h.y), at + x.name); for (const c of x.cuts || []) for (const [X, Y] of A.flatPts(c)) { assert.ok(A.inside(P, X, Y), at + x.name); for (const h of x.holes) assert.ok(Math.hypot(h.x - X, h.y - Y) > lace / 2 + 1.5, at + x.name); } }
    const parts = m.sheets.flatMap(z => z.items).map(t => t.q).filter(t => /^Side/.test(t.label)); assert.equal(parts.reduce((n, t) => n + t.holes.length, 0), g.length, at); assert.equal(parts.reduce((n, t) => n + t.cuts.length, 0), 4, at); assert.ok(!m.sheets.bad.length, at);
  }
  assert.deepEqual(A.build(base).uniq.map(q => [q.name, q.w, q.h, q.holes.length]), [["Front", 230, 185, 40], ["Back and flap", 230, 360, 36], ["Side and base strip", 478.33, 60, 72], ["Ring tab", 28, 100, 8], ["Strap end", 25, 150, 4]]);
});
test("zip lengths, the trifold's closed width and stepped cards", () => {
  const B = (id, o) => A.build({ ...A.BASE, ...A.PRESETS.find(p => p[0] === id)[2], ...o }), says = (m, r) => m.checks.some(c => c[0] && r.test(c[1]));
  for (const [id, zip, sewn] of [["ziparound", 360, 260], ["zlong", 450, 350], ["ziptravel", 480, 380]]) assert.ok(says(B(id), new RegExp(`zip about ${zip} mm long.*sewn for ${sewn} mm`)), id);
  const t = B("trifold"), lin = t.pieces.find(q => q.name === "Lining"); assert.equal(t.closed[0], 83); assert.deepEqual(t.pieces.filter(q => q.name === "Front pocket").map(q => q.w), [64, 66, 66]); assert.equal(B("bifold").closed[0], 103);
  for (const q of t.pieces.filter(q => /^(Front|T) pocket$/.test(q.name))) for (const [x, y] of q.places) for (const h of q.holes) assert.ok(lin.holes.some(k => Math.hypot(k.x + lin.places[0][0] - h.x - x, k.y + lin.places[0][1] - h.y - y) < .03), q.name);
  for (const [id, name, base, n] of [["zipcard", "Card slot", "Front", 3], ["bcard", "Card pocket", "Back", 2]]) { const m = B(id), b = m.pieces.find(q => q.name === base), L = m.pieces.filter(q => q.name === name); assert.equal(L.length, n); assert.ok(says(m, /Each card sits 10 mm above/));
    L.forEach((q, i) => { const y0 = b.h - (n - 1 - i) * 10 - q.h; for (const h of q.holes) assert.ok(b.holes.some(k => Math.hypot(k.x - h.x, k.y - h.y - y0) < .03), id + i); }); }
  assert.ok(says(B("zipcard", { bh: 75 }), /All the cards sit at the same height. Make it 88 mm/));
});
test("small goods draw cleanly at every size, and the key wrap's poppers meet", () => {
  const G = (id, o) => A.build({ ...A.BASE, ...A.PRESETS.find(p => p[0] === id)[2], ...o }), all = [];
  for (const mkL of [90, 150, 250]) for (const mkW of [20, 35, 70]) for (const endS of ["point", "round", "square"]) for (const tas of [0, 5, 8]) all.push(["bmark", { mkL, mkW, endS, tas }]);
  for (const tieL of [70, 100, 250]) for (const tieW of [12, 25, 60]) for (const tieF of ["stud", "pop"]) if (tieL > 70 || tieW < 60) all.push(["cable", { tieL, tieW, tieF }]);
  for (const keyL of [45, 65, 100]) for (const keyW of [35, 45, 80]) for (const keyT of [6, 14, 30]) all.push(["keywrap", { keyL, keyW, keyT }]);
  for (const [id, o] of all) { const m = G(id, o), at = id + JSON.stringify(o); assert.deepEqual(m.checks.filter(c => !c[0]), [], at); assert.ok(!m.sheets.bad.length, at);
    for (const q of m.pieces) { const P = A.flatPts(q.c); for (const [x, y] of P) assert.ok(x > -.05 && y > -.05 && x < q.w + .05 && y < q.h + .05, at); for (const h of q.holes) assert.ok(A.inside(P, h.x, h.y), at); for (const c of q.cuts || []) for (const [x, y] of A.flatPts(c)) assert.ok(A.inside(P, x, y), at); } }
  const k = G("keywrap"), w = k.pieces[0], p = w.holes.filter(h => h.d === "pop"); assert.deepEqual(p.slice(0, 2).map(h => h.x), p.slice(2).map(h => h.x));
  assert.equal(25 - p[0].y, Math.round((w.h - p[2].y) * 100) / 100); assert.deepEqual([w.w, w.h], [88, 146.6]);
});
test("squeeze coin purse: the tab's holes land on the panel's, both panels match, and it suits other frames", () => {
  const G = o => A.build({ ...A.BASE, ...A.PRESETS.find(p => p[0] === "squeeze")[2], ...o }), near = (L, x, y) => L.some(k => Math.hypot(k.x - x, k.y - y) < .03);
  for (const sqL of [50, 75, 85, 100, 150, 200]) for (const sqW of [6, 10, 14, 25]) for (const sqH of [65, 90, 200]) for (const pitch of [3, 3.38, 3.85, 4, 5]) for (const off of [2.5, 3, 4]) {
    const m = G({ sqL, sqW, sqH, pitch, off }), at = [sqL, sqW, sqH, pitch, off].join(), q = m.pieces[0], P = A.flatPts(q.c), F = sqW + 3 + off; assert.deepEqual(m.checks.filter(c => !c[0]), [], at); assert.ok(!m.sheets.bad.length, at);
    assert.deepEqual(m.uniq.map(u => [u.name, u.qty]), [["Panel", 2]], at); assert.ok(m.closed[0] >= sqL - 1.01, at);
    if (sqH > 65) assert.ok(Math.abs(m.closed[1] - sqH) <= pitch / 2 + .02, at);
    q.holes.forEach((h, i) => { assert.ok(A.inside(P, h.x, h.y), at); assert.ok(near(q.holes, q.w - h.x, h.y), at); if (h.y < F) assert.ok(near(q.holes, h.x, 2 * F - h.y), at);
      assert.ok(Math.min(...P.map((a, j) => A.segD(h.x, h.y, a, P[(j + 1) % P.length]))) > off - .05, at); for (const k of q.holes.slice(0, i)) assert.ok(Math.hypot(h.x - k.x, h.y - k.y) > pitch * .97, at); });
  }
  const m = G(), q = m.pieces[0]; assert.deepEqual([q.w, q.h, q.holes.length], [89.28, 87.64, 78]);
});
test("watch straps: layers and folds line up at every size", () => {
  const G = (id, o) => A.build({ ...A.BASE, ...A.PRESETS.find(p => p[0] === id)[2], ...o }), near = (A, x, y) => A.some(k => Math.hypot(k.x - x, k.y - y) < .03);
  for (const id of ["wclassic", "wstraight", "wrally", "wplain", "wpass", "wbund"]) for (const lugW of [16, 18, 20, 22, 24, 26]) for (const wsz of ["XS", "M", "XXL"]) for (const endS of ["point", "round", "square"]) for (const wtap of [0, 2, 4]) for (const pitch of [2.7, 3, 3.38]) {
    const m = G(id, { lugW, wsz, endS, pitch, wtap, wl2l: 48 }), at = [id, lugW, wsz, endS, wtap, pitch].join(), q = n => m.pieces.find(x => x.name === n), st = x => x.holes.filter(h => h.d === "h"); assert.deepEqual(m.checks.filter(c => !c[0]), [], at); assert.ok(!m.sheets.bad.length, at);
    for (const x of m.pieces) { const P = A.flatPts(x.c); for (const [a, b] of P) assert.ok(a > -.05 && b > -.05 && a < x.w + .05 && b < x.h + .05, at + x.name);
      x.holes.forEach((h, i) => { assert.ok(A.inside(P, h.x, h.y), at + x.name); const r = (h.dia || .8) / 2, d = Math.min(...P.map((a, j) => A.segD(h.x, h.y, a, P[(j + 1) % P.length]))); assert.ok(d - r > 1.2, at + x.name + " edge " + d); for (const k of x.holes.slice(0, i)) assert.ok(Math.hypot(h.x - k.x, h.y - k.y) > r + (k.dia || .8) / 2 + .6, at + x.name + " holes touch"); }); }
    for (const [a, b] of [["Long side", "Long lining"], ["Buckle side", "Buckle lining"]]) if (q(b)) { const dx = q(a).marks[0][0] * 2 - 13 + 2.5; for (const h of q(b).holes) assert.ok(near(q(a).holes, h.x + dx, h.y), at + b); }
    for (const n of ["Long side", "Buckle side", "Strap"]) if (q(n)) for (const k of q(n).marks) { const end = k[0] < 20 ? 13 : 26, f = k[0], out = f < q(n).w / 2 ? -1 : 1; for (const h of st(q(n))) if (out * (h.x - f) > 0) assert.ok(near(st(q(n)), 2 * f - h.x, h.y), at + n + " fold"); }
  }
  // within 4 mm of a published 20/18 strap: 132.6 and 127.1 mm cut, keepers 56.9 and 59.9
  const m = G("wclassic"), w = n => m.pieces.find(x => x.name === n).w; for (const [n, v] of [["Long side", 132.6], ["Buckle side", 127.1], ["Fixed keeper", 56.9], ["Free keeper", 59.9]]) assert.ok(Math.abs(w(n) - v) < 4, n + w(n));
});
test("every picture is finished, and its parts only refer to themselves", () => {
  for (const p of A.PRESETS) for (const side of ["in", "out", "beh"]) for (const big of [0, 1]) { const s = { ...A.BASE, ...p[2] }, v = A.view(A.build(s), s, side, big), ids = [...v.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
    assert.doesNotMatch(v, /NaN|undefined|Infinity/, p[0]); assert.equal(new Set(ids).size, ids.length, p[0]); for (const m of v.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(m[1]), p[0] + m[1]); assert.equal((v.match(/<g[ >]/g) || []).length, (v.match(/<\/g>/g) || []).length, p[0]); }
});
test("the measurements on a picture are the real ones, and follow the sizes you set", () => {
  const said = (id, o = {}) => { const s = { ...A.BASE, ...A.PRESETS.find(p => p[0] === id)[2], ...o }, m = A.build(s); return [m, [...A.view(m, s, "in").matchAll(/<text[^>]*>([^<]*)</g)].map(x => x[1])]; }, mm = v => Math.round(v * 2) / 2 + " mm";
  for (const o of [{}, { ease: 14 }]) { const [m, t] = said("bifold", o); for (const v of [m.TW, m.H, m.closed[0]]) assert.ok(t.includes(mm(v)), mm(v)); }
  for (const o of [{}, { bw: 300, bd: 70 }]) { const [m, t] = said("satchel", o); for (const v of [...m.closed, m.bag.F]) assert.ok(t.includes(mm(v)), mm(v)); }
  const [, w] = said("wclassic", { wsz: "L" }); for (const v of ["120 mm", "80 mm", "20 mm"]) assert.ok(w.includes(v), v);
  for (const p of A.PRESETS) assert.ok(said(p[0])[1].some(t => / mm/.test(t)), p[0]);
});
