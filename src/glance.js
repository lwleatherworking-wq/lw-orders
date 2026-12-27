// What the phone's widget and alerts show: open orders in your running order, including any that arrived since the app was last open.
import { gql } from "./shopify.js";
import { firstPhotos } from "./keep.js";
const CLOSED = "('completed','cancelled')", tail = id => String(id || "").split("/").pop();
const addDays = (day, n) => new Date(Date.parse(day + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const list = v => (Array.isArray(v) ? v : []);
const srcOf = o => list(o.tags).includes("etsy-sync") || /etsy/i.test(o.app?.name || "") ? "etsy" : { web: "web", pos: "pos", shopify_draft_order: "draft" }[o.sourceName] || "other";

const OPEN = `query($q:String){ orders(first:100, query:$q, sortKey:CREATED_AT, reverse:true){ nodes{ id name createdAt cancelledAt sourceName tags app{ name } displayFulfillmentStatus totalPriceSet{ shopMoney{ amount } } customer{ displayName } shippingAddress{ name } lineItems(first:10){ nodes{ title variantTitle quantity image{ url } } } } pageInfo{ hasNextPage } } }`;

const CHECK = `query($ids:[ID!]!){ nodes(ids:$ids){ ... on Order{ id cancelledAt displayFulfillmentStatus } } }`;

const shopPic = u => typeof u === "string" && /^https:\/\/cdn\.shopify\.com\/[^\s"'<>]+$/.test(u);

export async function glance(env) {
  const [mine, known, metaRow] = await Promise.all([
    env.DB.prepare(`SELECT json_extract(body,'$.id') AS id, json_extract(body,'$.num') AS num, json_extract(body,'$.status') AS status, json_extract(body,'$.due') AS due, json_extract(body,'$.item') AS item, json_extract(body,'$.qty') AS qty,
      json_extract(body,'$.customer.name') AS who, json_extract(body,'$.shopify.id') AS shop, json_extract(body,'$.shopify.items') AS items, json_extract(body,'$.shopify.total') AS total, json_extract(body,'$.shopify.fulfilledSeen') AS sent, json_array_length(body,'$.extras') AS extras
      FROM docs WHERE gone = 0 AND id <> 'meta' AND json_extract(body,'$.status') NOT IN ${CLOSED}`).all(),
    env.DB.prepare("SELECT json_extract(body,'$.shopify.id') AS shop FROM docs WHERE gone = 0 AND id <> 'meta' AND json_extract(body,'$.shopify.id') IS NOT NULL").all(),
    env.DB.prepare("SELECT json_extract(body,'$.sync') AS sync, json_extract(body,'$.settings.running') AS running, json_extract(body,'$.settings.restock.snap') AS snap FROM docs WHERE id = 'meta'").first()]);
  const sync = JSON.parse(metaRow?.sync || "{}"), run = JSON.parse(metaRow?.running || "{}");
  let open = null, live = true;
  try { const r = await gql(env, OPEN, { q: "fulfillment_status:unfulfilled OR fulfillment_status:partial" }); open = r.data?.orders?.nodes ?? null; } catch (e) { console.error(e); }
  if (!open) { live = false; open = []; }
  const openIds = new Set(open.filter(o => !o.cancelledAt).map(o => tail(o.id)));
  // Not in Shopify's open list isn't proof: it may be on hold, or too old for us to see. Only hide what Shopify says was sent or cancelled
  const gone = new Set(), ask = live ? mine.results.filter(o => !o.sent && /^gid:\/\/shopify\/Order\/\d+$/.test(o.shop || "") && !openIds.has(tail(o.shop))).map(o => o.shop).slice(0, 100) : [];
  if (ask.length) try { for (const o of list((await gql(env, CHECK, { ids: ask })).data?.nodes)) if (o?.id && (o.cancelledAt || o.displayFulfillmentStatus === "FULFILLED")) gone.add(tail(o.id)); } catch (e) { console.error(e); }
  const row = (o, items) => ({ ...o, what: items[0]?.title || o.item || "Untitled order", size: items[0]?.variant || "", qty: items.length ? items[0].qty || 1 : o.qty || 1, more: Math.max(0, items.length - 1) + (o.extras || 0), pic: items.find(i => shopPic(i.img))?.img || "" });
  const rows = mine.results
    .filter(o => !(o.shop && gone.has(tail(o.shop))))   // sent or cancelled in Shopify since the app was last open
    .map(o => row({ id: o.id, key: o.shop ? tail(o.shop) : "", num: o.num, status: o.status, due: o.due || "", who: (o.who || "").trim(), item: o.item, qty: o.qty, extras: o.extras, total: o.total ?? null }, JSON.parse(o.items || "[]")));
  const have = new Set(known.results.map(k => tail(k.shop))), skip = new Set(list(sync.dismissed).map(tail)), from = { etsy: true, web: true, ...(sync.sources || {}) };
  for (const o of open) {
    const id = tail(o.id), day = o.createdAt.slice(0, 10);
    if (o.cancelledAt || have.has(id) || skip.has(id) || !from[srcOf(o)] || (sync.since && day < sync.since)) continue;
    rows.push(row({ id, key: id, num: o.name, status: "new", due: addDays(day, Number(sync.leadDays ?? 7) || 0), who: (o.customer?.displayName || o.shippingAddress?.name || "").trim(), item: "", qty: 1, extras: 0, total: Number(o.totalPriceSet?.shopMoney?.amount) || null },
      o.lineItems.nodes.map(l => ({ title: l.title, variant: l.variantTitle === "Default Title" ? "" : l.variantTitle || "", qty: l.quantity, img: l.image?.url }))));
  }
  const show = [...new Set([...(list(run.st).length ? run.st : ["new", "deposit", "making", "ready"]), "enquiry"])],   // enquiries always show on the widget
    pos = new Map(list(run.order).map((id, i) => [id, i])), at = o => pos.get(o.id) ?? 1e9, n = o => +String(o.num).replace(/\D/g, "") || 0;
  const orders = rows.filter(o => show.includes(o.status)).sort((a, b) => at(a) - at(b) || (a.due || "9999").localeCompare(b.due || "9999") || n(a) - n(b));
  // No shop picture: the first photo you added. The widget manages without if that can't be read
  const bare = orders.filter(o => !o.pic).map(o => o.id);
  if (bare.length) try { const p = await firstPhotos(env, bare); for (const o of orders) if (!o.pic && p.has(o.id)) o.pic = "photo:" + p.get(o.id); } catch (e) { console.error(e); }
  // Still nothing: the outline of the template you added to its costing
  const plain = orders.filter(o => !o.pic).map(o => o.id), okPrev = p => p && p.w > 0 && p.h > 0 && typeof p.d === "string" && p.d.length <= 14000 && /^[MLZ\d .-]+$/.test(p.d);
  if (plain.length) try {
    const { results } = await env.DB.prepare("SELECT json_extract(body,'$.id') AS id, json_extract(body,'$.costing.prev') AS prev, json_extract(body,'$.costing.libs[0]') AS lib, json_extract(body,'$.costing.prevs') AS prevs, json_extract(body,'$.extras') AS extras FROM docs WHERE gone = 0 AND id <> 'meta' AND json_extract(body,'$.id') IN (SELECT value FROM json_each(?))").bind(JSON.stringify(plain)).all();
    const libs = [...new Set(results.filter(r => !r.prev && r.lib).map(r => r.lib))], fromLib = new Map();
    if (libs.length) for (const l of (await env.DB.prepare("SELECT id, json_extract(info,'$.prev') AS prev FROM library WHERE gone = 0 AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(libs)).all()).results) fromLib.set(l.id, l.prev);
    const by = new Map(results.map(r => [r.id, r]));
    for (const o of orders) { const r = !o.pic && by.get(o.id); if (!r) continue; let p = null;
      try { const had = c => [c?.prev, ...list(c?.prevs).map(x => x?.prev).reverse()];
        p = [...had({ prev: JSON.parse(r.prev || "null"), prevs: JSON.parse(r.prevs || "[]") }), JSON.parse(fromLib.get(r.lib) || "null"), ...list(JSON.parse(r.extras || "[]")).flatMap(x => had(x?.costing))].find(okPrev); } catch {}
      if (p) o.outline = { w: p.w, h: p.h, d: p.d }; }
  } catch (e) { console.error(e); }
  // The job you're clocked on to, for the widget's ticking clock
  let clock = null;
  try {
    const c = await env.DB.prepare("SELECT json_extract(body,'$.id') AS id, json_extract(body,'$.num') AS num, json_extract(body,'$.item') AS item, json_extract(body,'$.clock') AS clock FROM docs WHERE gone = 0 AND id <> 'meta' AND json_extract(body,'$.clock.run') IS NOT NULL LIMIT 1").first();
    if (c) { const k = JSON.parse(c.clock || "{}"); clock = { id: c.id, num: c.num || "", what: c.item || "", since: Number(k.run) || 0, before: list(k.s).reduce((a, x) => a + Math.max(0, (Number(x.b) || 0) - (Number(x.a) || 0)), 0) }; if (!clock.since) clock = null; }
  } catch (e) { console.error(e); }
  // Quotes sent a week or more ago with no answer
  let chase = [];
  try {
    const now = new Date().toISOString().slice(0, 10), weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
    const { results } = await env.DB.prepare(`SELECT json_extract(body,'$.id') AS id, json_extract(body,'$.num') AS num, json_extract(body,'$.item') AS item, json_extract(body,'$.customer.name') AS who,
      json_extract(body,'$.quoteIssued') AS sent, json_extract(body,'$.chasedAt') AS chased, json_extract(body,'$.quoteValidUntil') AS valid
      FROM docs WHERE gone = 0 AND id <> 'meta' AND json_extract(body,'$.status') IN ('enquiry','quoted') AND json_extract(body,'$.quoteIssued') IS NOT NULL AND json_extract(body,'$.example') IS NOT 1`).all();
    chase = results.map(q => ({ ...q, from: [q.sent, q.chased].filter(Boolean).sort().pop() })).filter(q => q.from && q.from <= weekAgo && !(q.valid && q.valid < now))
      .map(q => ({ id: q.id, num: "Q-" + String(q.num || "").replace(/^#/, ""), who: (q.who || "").trim(), what: q.item || "", days: Math.round((Date.parse(now) - Date.parse(q.from)) / 864e5) }))
      .sort((a, b) => b.days - a.days).slice(0, 20);
  } catch (e) { console.error(e); }
  // The To restock list, in the order you set in the app, as of its last stock check
  let restock = null;
  try {
    const s = JSON.parse(metaRow?.snap || "null"), str = (x, m) => String(x ?? "").slice(0, m);
    if (s && Array.isArray(s.items)) restock = { at: str(s.at, 40), items: s.items.slice(0, 40).map(x => ({ id: str(x.id, 40), name: str(x.p, 120), size: str(x.t, 80), make: Math.max(0, Math.round(+x.n || 0)), stock: Math.round(+x.on || 0), need: Math.max(0, Math.round(+x.com || 0)), pic: /^https:\/\/cdn\.shopify\.com\//.test(x.img || "") ? str(x.img, 400) : "" })) };
  } catch (e) { console.error(e); }
  return { live, clock, chase, restock, orders: orders.map(({ item, extras, ...o }) => o) };
}
