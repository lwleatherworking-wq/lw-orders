// What sold, counted from the orders. Shopify shares the last 60 days; these rows build that up to 90.
import { gql, ShopifyError } from "./shopify.js";
const DAY = 864e5, iso = t => new Date(t).toISOString().slice(0, 10);

export async function sales(env, now = Date.now()) {
  const fact = async k => (await env.DB.prepare("SELECT v FROM facts WHERE k = ?").bind(k).first())?.v;
  const from = (await fact("sales_from")) || iso(now - 59 * DAY), last = await fact("sales_read");
  const start = last ? new Date(+last - 2 * DAY).toISOString() : from + "T00:00:00Z";
  const rows = []; let after = null, pages = 0, more = false;
  do {
    const r = await gql(env, `query($q:String,$after:String){ orders(first:100, after:$after, query:$q, sortKey:UPDATED_AT){ nodes{ id createdAt cancelledAt lineItems(first:30){ nodes{ currentQuantity variant{ id } } } } pageInfo{ hasNextPage endCursor } } }`, { q: `updated_at:>='${start}'`, after });
    const o = r.data?.orders; if (!o) throw new ShopifyError(r.errors?.map(e => e.message).join("; ") || "Shopify's answer didn't include any orders.");
    for (const x of o.nodes) {
      const id = x.id.split("/").pop(), by = new Map();
      for (const l of x.lineItems.nodes) { const v = l.variant ? l.variant.id.split("/").pop() : ""; by.set(v, (by.get(v) || 0) + (x.cancelledAt ? 0 : l.currentQuantity)); }
      for (const [v, q] of by) rows.push([id, v, q, x.createdAt.slice(0, 10)]);
    }
    more = o.pageInfo.hasNextPage; after = o.pageInfo.endCursor;
  } while (more && ++pages < 15);
  const todo = [env.DB.prepare("INSERT INTO sales (order_id, variant_id, qty, day) SELECT value ->> 0, value ->> 1, value ->> 2, value ->> 3 FROM json_each(?) WHERE true ON CONFLICT (order_id, variant_id) DO UPDATE SET qty = excluded.qty").bind(JSON.stringify(rows)),
    env.DB.prepare("INSERT INTO facts (k, v) VALUES ('sales_from', ?) ON CONFLICT (k) DO NOTHING").bind(from)];
  if (!more) todo.push(env.DB.prepare("INSERT INTO facts (k, v) VALUES ('sales_read', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(String(now)));
  await env.DB.batch(todo);
  const days = Math.min(90, Math.round((Date.parse(iso(now)) - Date.parse(from)) / DAY) + 1), first = iso(now - (days - 1) * DAY);
  const { results } = await env.DB.prepare("SELECT variant_id AS v, SUM(qty) AS n FROM sales WHERE day >= ? GROUP BY variant_id HAVING SUM(qty) > 0").bind(first).all();
  return { days, loose: results.find(r => r.v === "")?.n || 0, sold: results.filter(r => r.v !== "").map(r => [r.v, r.n]) };
}
