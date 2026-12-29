import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { SCHEMA } from "../src/docs.js";
import { makeCookie } from "../src/auth.js";
import { clearMail } from "../src/mail.js";
const d1 = schema => { const db = new DatabaseSync(":memory:"); schema.forEach(q => db.exec(q));
  const st = (sql, a = []) => ({ bind: (...b) => st(sql, b), first: async () => db.prepare(sql).get(...a) ?? null, all: async () => ({ results: db.prepare(sql).all(...a) }), run: async () => db.prepare(sql).run(...a) });
  return { prepare: q => st(q), batch: async l => { for (const s of l) await s.run(); } }; };
const O = "https://lw.test", DAY = 864e5, ME = "shop@example.com";
const start = async () => { const e = { DB: d1(SCHEMA), FILES: d1([]), APP_PASSCODE: "a long test passcode", SHOPIFY_CLIENT_ID: "i", SHOPIFY_CLIENT_SECRET: "s" }, cookie = (await makeCookie(e)).split(";")[0];
  const go = async (p, method = "GET", body, c = cookie) => { const r = await worker.fetch(new Request(O + p, { method, headers: { cookie: c, origin: O }, body: body && JSON.stringify(body) }), e); return { status: r.status, j: await r.json() }; };
  const post = async (body, key) => { const r = await worker.fetch(new Request(O + "/mail/in", { method: "POST", headers: key ? { authorization: "Bearer " + key } : {}, body: JSON.stringify(body) }), e); return { status: r.status, j: await r.json() }; };
  return { e, go, post, put: (id, b) => go("/api/docs/o_" + id, "PUT", { body: { id, ...b } }), key: async () => /KEY = "([0-9a-f]{64})"/.exec((await go("/api/mail/script", "POST")).j.script)[1] }; };
const T = "18c0000000000001", msg = (n, o = {}) => ({ id: "18c00000000000a" + n, thread: T, who: "Jo@Example.org", name: "Jo", mine: false, subject: "A belt", body: "Hello\n£20 “ok” 🔥", at: Date.now() - DAY, files: [], ...o });

test("only a script with the current key can add emails, and it can't read any", async () => { const { go, post, key, e } = await start(), k = await key();
  assert.equal((await post({ messages: [msg(1)] })).status, 401); assert.equal((await post({ messages: [msg(1)] }, "0".repeat(64))).status, 401);
  const r = await post({ account: ME, messages: [msg(1)] }, k); assert.deepEqual(r.j, { ok: true, added: 1 });
  assert.equal((await go("/api/mail", "GET", null, "x=1")).status, 401); assert.equal((await go("/api/mail/script", "POST", null, "x=1")).status, 401);
  assert.equal((await worker.fetch(new Request(O + "/api/mail", { headers: { authorization: "Bearer " + k } }), e)).status, 401);
  const k2 = await key(); assert.equal((await post({}, k)).status, 401); assert.equal((await post({}, k2)).status, 200); await go("/api/mail/off", "POST"); assert.equal((await post({}, k2)).status, 401); });
test("emails arrive once, junk is left out, and another device hears only what's new", async () => { const { go, post, key } = await start(), k = await key();
  await post({ account: ME, messages: [msg(1), msg(1), msg(2, { mine: true }), { id: "x" }, msg(3, { who: "not an address" }), msg(4, { at: "soon" }), null] }, k);
  const a = (await go("/api/mail?since=0")).j; assert.deepEqual(a.messages.map(m => m.id.slice(-1)), ["1", "2"]); assert.equal(a.messages[0].who, "jo@example.org"); assert.equal(a.messages[0].snip, "Hello £20 “ok” 🔥"); assert.equal(a.messages[0].body, undefined);
  assert.equal(a.status.account, ME); assert.ok(a.status.last > 0); assert.equal((await go("/api/mail/thread/" + T)).j.bodies[msg(1).id], "Hello\n£20 “ok” 🔥");
  assert.equal((await post({ messages: [msg(1), msg(5)] }, k)).j.added, 1); const b = (await go("/api/mail?since=" + a.rev)).j; assert.deepEqual(b.messages.map(m => m.id.slice(-1)), ["5"]); assert.equal((await go("/api/mail?since=" + b.rev)).j.rev, b.rev); });
test("a match you've made isn't undone by an automatic one, and reading never goes backwards", async () => { const { go } = await start(), set = t => go("/api/mail/threads", "POST", { threads: [{ thread: T, ...t }] }), now = async () => (await go("/api/mail")).j.threads[0];
  await set({ ord: "a", was: "" }); await set({ ord: "b" }); await set({ ord: "c", was: "a" }); assert.equal((await now()).ord, "b");
  await set({ seen: 9 }); await set({ seen: 5 }); await set({ hidden: 1 }); const t = await now(); assert.deepEqual([t.ord, t.seen, t.hidden], ["b", 9, 1]);
  assert.equal((await set({ ord: "a b" })).status, 400); assert.equal((await go("/api/mail/threads", "POST", { threads: [{ thread: "x" }] })).status, 400); });
test("the script is told who has work on the go, not old customers", async () => { const { post, put, key, go } = await start(), k = await key(), day = n => new Date(Date.now() - n * DAY).toISOString().slice(0, 10), c = email => ({ customer: { email } });
  await put("a", { status: "enquiry", ...c(" Jo@Example.org ") }); await put("b", { status: "completed", completed: day(5), ...c("new@x.co") }); await put("c", { status: "completed", completed: day(90), ...c("old@x.co") }); await put("d", { status: "making", ...c("{bad} OR a@x") }); await put("e", { status: "making", customer: {} });
  await post({ messages: [msg(1, { who: "other@x.co" })] }, k); await go("/api/mail/threads", "POST", { threads: [{ thread: T, ord: "e" }] });
  assert.deepEqual((await post({ ask: true }, k)).j.customers.sort(), ["jo@example.org", "new@x.co", "other@x.co"]); });
test("old copies are cleared", async () => { const { e, go, post, key } = await start(), k = await key(), now = Date.now(), T2 = "18c0000000000002";
  await post({ messages: [msg(1, { at: now - 50 * DAY }), msg(2, { thread: T2, at: now - 50 * DAY }), msg(3, { at: now - 800 * DAY })] }, k); await go("/api/mail/threads", "POST", { threads: [{ thread: T2, hidden: 1 }] });
  await clearMail(e, now); assert.deepEqual((await go("/api/mail")).j.messages.map(m => m.id.slice(-1)), ["1"]); });

// The real script, run against a pretend Gmail and the real service
test("the Gmail script: labelled enquiries, open customers, contact forms, and nothing twice", async () => {
  const { e, go, put } = await start(), script = (await go("/api/mail/script", "POST")).j.script, props = {}, triggers = [], calls = [], searches = []; let label = null;
  await put("a", { status: "quoted", customer: { email: "sam@x.co" } });
  let n = 0; const mail = (from, to, subject, body, more = {}) => ({ id: "18d00000000000" + String(++n).padStart(2, "0"), at: Date.now() - (50 - n) * 6e4, from, to, subject, body, reply: from, files: [], draft: false, ...more });
  const wrap = m => ({ getId: () => m.id, getFrom: () => m.from, getTo: () => m.to, getReplyTo: () => m.reply, getSubject: () => m.subject, getPlainBody: () => m.body, getDate: () => new Date(m.at), isDraft: () => m.draft, isInTrash: () => false, getAttachments: () => m.files.map(f => ({ getName: () => f })) });
  const me = `LW <${ME}>`, FORM = '"Ann Lee (Shopify)" <mailer@shopify.com>';
  const threads = [{ id: "18d0000000000101", label: true, l: [mail('"Jo Smith" <Jo@X.co>', me, "Bag?", "Hi, can you make a bag"), mail(me, '"Jo Smith" <jo@x.co>', "Re: Bag?", "Yes"), mail(me, "jo@x.co", "draft", "not sent", { draft: true })] },
    { id: "18d0000000000102", l: [mail("sam@x.co", me, "My quote", "Looks good", { files: ["dog.jpg"] })] },
    { id: "18d0000000000103", label: true, l: [mail(FORM, me, "New message", "A", { reply: "ann@x.co" }), mail(FORM, me, "New message", "B", { reply: '"Bob" <bob@x.co>' }), mail(me, "bob@x.co", "Re: New message", "Hi Bob")] },
    { id: "18d0000000000104", l: [mail("bank@x.co", me, "Statement", "private")] }];
  const box = t => ({ getId: () => t.id, getLastMessageDate: () => new Date(t.l.at(-1).at), getMessages: () => t.l.map(wrap) });
  const queue = []; const ctx = vm.createContext({ console: { log() {} },
    GmailApp: { getUserLabelByName: () => label, createLabel: l => { label = l; }, getAliases: () => [], search: q => { searches.push(q); return threads.filter(t => q === "label:live-enquiries" ? t.label : t.l.some(m => q.includes("from:" + m.from) || q.includes("to:" + m.to + " "))).map(box); } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { assert.ok(v.length < 9000); props[k] = v; }, deleteProperty: k => { delete props[k]; } }) },
    ScriptApp: { getProjectTriggers: () => triggers, deleteTrigger: t => triggers.splice(triggers.indexOf(t), 1), newTrigger: f => ({ timeBased: () => ({ everyMinutes: m => ({ create: () => triggers.push([f, m]) }) }) }) },
    Session: { getEffectiveUser: () => ({ getEmail: () => ME }) }, LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    UrlFetchApp: { fetch: (url, o) => { calls.push(JSON.parse(o.payload)); const a = queue.shift(); return { getResponseCode: () => a.status, getContentText: () => a.text }; } } });
  // Apps Script waits for each answer. Here each call's answer is worked out first, by replaying until none are missing
  const real = async (fn) => { const saved = JSON.stringify(props), had = triggers.slice(), answers = [];
    for (;;) { for (const k in props) delete props[k]; Object.assign(props, JSON.parse(saved)); triggers.splice(0, 9, ...had); queue.splice(0, 99, ...answers); calls.length = 0; searches.length = 0; let short = false;
      const f = ctx.UrlFetchApp.fetch; ctx.UrlFetchApp.fetch = (u, o) => { if (!queue.length || short) { short ||= { u, o }; throw new Error("wait"); } return f(u, o); };
      try { vm.runInContext(fn, ctx); } catch (x) { if (!short) throw x; } finally { ctx.UrlFetchApp.fetch = f; }
      if (!short) return; const first = short, r = await worker.fetch(new Request(first.u, { method: "POST", headers: { authorization: first.o.headers.Authorization }, body: first.o.payload }), e); answers.push({ status: r.status, text: await r.text() }); } };
  vm.runInContext(script, ctx); await real("setUp()");
  assert.equal(label, "Live Enquiries"); assert.deepEqual(triggers.map(t => [...t]), [["checkMail", 10]]); assert.equal(searches[1], "{from:sam@x.co to:sam@x.co} newer_than:30d");
  const m = (await go("/api/mail")).j.messages, by = Object.groupBy(m, x => x.who); assert.deepEqual(Object.keys(by).sort(), ["ann@x.co", "bob@x.co", "jo@x.co", "sam@x.co"]);
  assert.deepEqual(by["jo@x.co"].map(x => [x.name, x.mine, x.snip]), [["Jo Smith", 0, "Hi, can you make a bag"], ["Jo Smith", 1, "Yes"]]); assert.deepEqual(by["sam@x.co"][0].files, ["dog.jpg"]);
  assert.equal(new Set(by["bob@x.co"].map(x => x.thread)).size, 1); assert.deepEqual(by["bob@x.co"].map(x => x.snip), ["B", "Hi Bob"]); assert.notEqual(by["bob@x.co"][0].thread, by["ann@x.co"][0].thread); assert.equal(by["ann@x.co"][0].name, "Ann Lee");
  await real("checkMail()"); assert.deepEqual(calls.map(c => c.messages?.length || 0), [0]);   // nothing new: just checks in
  threads[1].l.push(mail("sam@x.co", me, "Re: My quote", "Go ahead")); await real("checkMail()"); assert.equal((await go("/api/mail")).j.messages.length, m.length + 1); });

// How the app decides which quote or order an email is about
const app = (orders, messages, threads = []) => { const sent = [], day = d => new Date(Date.now() + d * DAY).toISOString().slice(0, 10), el = () => ({ addEventListener() {} });
  const ctx = vm.createContext({ console, setTimeout: () => 0, setInterval: () => 0, Intl, document: { ...el(), querySelectorAll: () => [], getElementById: () => null, visibilityState: "visible" }, sent });
  vm.runInContext(`let db={orders:${JSON.stringify(orders.map(o => ({ status: "quoted", customer: {}, completed: "", ...o, ...(o.done != null ? { status: "completed", completed: day(-o.done) } : {}) })))}},view={page:"active"},DRAFT=null;const P={mode:"online"},SET_OPEN=new Set();
    const isActive=o=>!["completed","cancelled"].includes(o.status),numOf=n=>{const m=/^#(\\d+)$/.exec(n||"");return m?+m[1]:0},today=()=>new Date().toISOString().slice(0,10),esc=s=>String(s),fmtShort=s=>s,safeRender=()=>{},renderNav=()=>{},toast=()=>{},STATUS={},isQuote=()=>true,qnum=o=>o.num;
    const lwMailbox={list:async()=>(${JSON.stringify({ rev: 1, status: { on: true, last: Date.now() }, threads, messages })}),set:async l=>{sent.push(...l)}};` + readFileSync(new URL("../public/mail.js", import.meta.url), "utf8") + ";globalThis.lw=lwMail;globalThis.D=db;globalThis.V=view", ctx);
  return { lw: ctx.lw, sent, db: ctx.D, view: ctx.V, look: async () => { await ctx.lw.load(true); await new Promise(r => setImmediate(r)); return JSON.parse(JSON.stringify(sent)); } }; };
const em = (o = {}) => ({ ...msg(1), who: "jo@x.co", snip: "", mine: 0, ...o }), jo = { email: " Jo@X.co " };
const verdict = async (...a) => { const x = app(...a), s = await x.look(), W = x.lw._.where(x.lw._.conv(T)); return s.length ? s[0].ord : W.none ? "none" : W.ask.length ? "ask " + W.ask.map(o => o.id) : W.past ? "past" : "new"; };
test("matching: by address, by number, or it asks", async () => {
  assert.equal(await verdict([], [em()]), "new");
  assert.equal(await verdict([{ id: "a", num: "#1001", customer: jo }, { id: "b", num: "#1002", customer: { email: "x@x.co" } }], [em()]), "a");
  assert.equal(await verdict([{ id: "a", num: "#1001", customer: jo }, { id: "b", num: "#1002", customer: jo, status: "making" }], [em()]), "ask a,b");
  assert.equal(await verdict([{ id: "a", num: "#1001", customer: jo }, { id: "b", num: "#1002", customer: jo }], [em({ subject: "Re: Quote Q-1002" })]), "b");
  assert.equal(await verdict([{ id: "a", num: "#1001", customer: { email: "else@x.co" } }], [em({ subject: "Quote Q-1001" })]), "ask a");   // right number, wrong person: never sure
  assert.equal(await verdict([{ id: "a", num: "#1001", customer: jo, done: 0 }], [em()]), "a"); assert.equal(await verdict([{ id: "a", num: "#1001", customer: jo, done: 10 }], [em()]), "ask a"); assert.equal(await verdict([{ id: "a", num: "#1001", customer: jo, done: 100 }], [em()]), "past");
  assert.equal(await verdict([{ id: "a", num: "#1001", customer: jo, example: true }], [em()]), "new"); });
test("matching: stays put, follows your choices, and lets go of deleted orders", async () => {
  const two = [{ id: "a", num: "#1001", customer: jo, done: 90 }, { id: "b", num: "#1002", customer: jo }];
  assert.deepEqual(await app(two, [em()], [{ thread: T, ord: "a", hidden: 0, seen: 0 }]).look(), []); assert.equal(await verdict(two, [em()], [{ thread: T, ord: "-", hidden: 0, seen: 0 }]), "none");
  assert.deepEqual(await app(two, [em()], [{ thread: T, ord: "gone", hidden: 0, seen: 0 }]).look(), [{ thread: T, ord: "b", was: "gone", many: 1, hidden: 0 }]);
  // A second address you've put with an order counts as theirs next time
  const T2 = "18c0000000000002", x = app([{ id: "a", num: "#1001", customer: { email: "work@x.co" } }], [em(), em({ id: "18c00000000000b1", thread: T2 })], [{ thread: T, ord: "a", hidden: 0, seen: 0 }]); assert.deepEqual(await x.look(), [{ thread: T2, ord: "a", was: "", many: 1 }]); });
test("a contact form shows the customer's name, not the shop's", async () => { const form = em({ name: "Lw Leatherworking", snip: "You received a new message from your online store's contact form. Country Code: GB Name: Peter Mills Email: p@x.co Phone Number: 07" });
  const name = async l => { const x = app([], l); await x.look(); return x.lw._.conv(T).name; };
  assert.equal(await name([form, em({ id: "18c00000000000b2", name: "Lw Leatherworking", snip: "Thanks" })]), "Peter Mills"); assert.equal(await name([em({ name: "Lw Leatherworking" })]), "jo@x.co"); assert.equal(await name([em()]), "Jo"); });
test("one conversation, several orders", async () => {
  const three = [{ id: "a", num: "#1001", customer: jo, done: 90 }, { id: "b", num: "#1002", customer: jo, done: 90 }, { id: "c", num: "#1003", customer: { email: "" } }], x = app(three, [em()], [{ thread: T, ord: "a,c", hidden: 0, seen: 0 }]);
  assert.deepEqual(await x.look(), []); const W = x.lw._.where(x.lw._.conv(T)); assert.deepEqual([...W.os].map(o => o.id), ["a", "c"]);
  assert.deepEqual([x.lw.digest(x.db.orders[0])[0], x.lw.digest(x.db.orders[1])[0], x.lw.digest(x.db.orders[2])[0]], ["1 new email", "None yet", "1 new email"]);
  assert.deepEqual(await app([three[0]], [em()], [{ thread: T, ord: "gone,a", hidden: 0, seen: 0 }]).look(), []);   // one deleted: the other stays
  const { go, post, put, key } = await start(), k = await key(), set = t => go("/api/mail/threads", "POST", { threads: [{ thread: T, ...t }] }), now = async () => (await go("/api/mail")).j.threads[0].ord;
  await put("c", { status: "making", customer: {} }); await post({ messages: [msg(1)] }, k); assert.equal((await set({ ord: "a,c" })).status, 200); assert.deepEqual((await post({ ask: true }, k)).j.customers, ["jo@example.org"]);
  await set({ ord: "b", was: "a,c" }); assert.equal(await now(), "a,c"); await set({ ord: "b", was: "a,c", many: 1 }); assert.equal(await now(), "b"); assert.equal((await set({ ord: "a,,c" })).status, 400); });
test("confirmed emails leave the page, and a new reply brings them back until it's read", async () => {
  const o = [{ id: "a", num: "#1001", item: "Belt", customer: jo }], L = h => ({ thread: T, ord: "a", hidden: h, seen: Date.now() }), c = async (...a) => { const x = app(...a); await x.look(); return x.lw._.conv(T); };
  const f = await c(o, [em()], [L(2)]); assert.deepEqual([f.filed, f.unread, f.hidden], [true, false, false]);
  const again = await c(o, [em()], [{ ...L(2), seen: 5 }]); assert.deepEqual([again.filed, again.unread], [true, true]); assert.equal((await c(o, [em()], [L(0)])).filed, false);
  const x = app(o, [em()], [{ ...L(2), ord: "gone" }]); assert.deepEqual(await x.look(), [{ thread: T, ord: "a", was: "gone", many: 1, hidden: 0 }]); assert.equal(x.lw._.conv(T).filed, false);   // its order was deleted: ask again
  const { go } = await start(), set = t => go("/api/mail/threads", "POST", { threads: [{ thread: T, ...t }] }); await set({ ord: "a", hidden: 2 }); await set({ seen: 9 }); assert.equal((await go("/api/mail")).j.threads[0].hidden, 2); });
test("the page shows live work, and finished work only while there's something unread", async () => {
  const o = [{ id: "q", num: "#1001", item: "Quote", customer: {} }, { id: "m", num: "#1002", item: "Making", status: "making", customer: {} }, { id: "f", num: "#1003", item: "Done", customer: {}, done: 5 }], id = n => "18c000000000001" + n, row = (n, ord, hidden, seen = Date.now()) => ({ thread: id(n), ord, hidden, seen });
  const mails = [1, 2, 3, 4, 5, 6, 7, 8].map(n => em({ id: "18c00000000001a" + n, thread: id(n), who: `p${n}@x.co`, name: "P" + n }));
  const x = app(o, mails, [row(1, "", 0), row(2, "q", 2), row(3, "m", 2), row(4, "f", 2), row(5, "f", 0), row(6, "f", 2, 5), row(7, "f,m", 2), row(8, "-", 2)]); await x.look();
  const shown = f => { x.view.mf = f; return [...x.lw.page().matchAll(/data-act="mlOpen" data-id="[0-9a-f]*(\d)"/g)].map(m => +m[1]).sort(); };
  assert.deepEqual(shown("all"), [1, 2, 3, 6, 7]); assert.deepEqual(shown("sort"), [1]); assert.deepEqual(shown("quo"), [2]); assert.deepEqual(shown("ord"), [3, 7]); assert.deepEqual(shown("conf"), [5]); assert.deepEqual(shown("done"), [4, 5, 8]); });
test("a dismissed enquiry goes, and comes back if they write again or an order is made for them", async () => {
  const shown = (x, f) => { x.view.mf = f; return (x.lw.page().match(/data-act="mlOpen"/g) || []).length; }, D = { thread: T, ord: "", hidden: 3, seen: Date.now() };
  let x = app([], [em()], [D]); await x.look(); assert.deepEqual([shown(x, "all"), shown(x, "sort"), shown(x, "dis")], [0, 0, 1]);
  x = app([], [em()], [{ ...D, seen: 5 }]); await x.look(); assert.deepEqual([shown(x, "all"), shown(x, "dis")], [1, 0]);
  x = app([{ id: "a", num: "#1001", customer: jo }], [em()], [D]); assert.deepEqual(await x.look(), [{ thread: T, ord: "a", was: "", many: 1, hidden: 0 }]); assert.equal(shown(x, "all"), 1);
  const { go } = await start(); await go("/api/mail/threads", "POST", { threads: [{ thread: T, hidden: 3 }] }); assert.equal((await go("/api/mail")).j.threads[0].hidden, 3); });
test("a new enquiry can be made into a quote from the list, with what they asked for", async () => {
  const x = app([], [em({ snip: "You received a new message from your online store's contact form. Country Code: GB Name: Peter Mills Email: p@x.co Phone" })]); await x.look(); assert.match(x.lw.page(), /data-act="mlQuote"/);
  x.lw._.M.body.set(T, { t: { [msg(1).id]: "You received a new message from your online store's contact form.\r\n\r\nCountry Code:\r\nGB\r\n\r\nName:\r\nPeter Mills\r\n\r\nEmail:\r\np@x.co\r\n\r\nPhone Number:\r\n07766 000000\r\n\r\nComment:\r\nHi Luke,\r\nA clasp please\r\n" } });
  const f = await x.lw._.asked(x.lw._.conv(T)); assert.equal(f.phone, "07766 000000"); assert.match(f.text, /:\nHi Luke,\nA clasp please$/);
  const y = app([], [em()]); await y.look(); y.lw._.M.body.set(T, { t: { [msg(1).id]: "A cushion, 31 inch" } }); assert.match((await y.lw._.asked(y.lw._.conv(T))).text, /"A belt":\nA cushion, 31 inch$/); });
test("an email's new part is split from what it quotes", () => { const { split } = app([], []).lw._;
  assert.deepEqual([...split("Yes please\n\nOn Mon, 28 Dec 2026 at 10:00, LW <a@b.co> wrote:\n> Hi")], ["Yes please", "On Mon, 28 Dec 2026 at 10:00, LW <a@b.co> wrote:\n> Hi"]);
  assert.equal(split("Ok\nOn Mon, 28 Dec 2026 at 10:00, Leather Working\n<a@b.co> wrote:\n> Hi")[0], "Ok"); assert.equal(split("On Friday I'd like it\nin tan")[1], ""); assert.equal(split("> all quoted")[0], "> all quoted"); });
