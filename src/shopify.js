// Shopify: swaps the app's ID and secret for a day pass, and renews it before it runs out.
let pass = null;
export const NEEDS = [
  ["read_orders", "Read orders"], ["read_customers", "Read customer names and contact details"],
  ["write_draft_orders", "Create orders from quotes"], ["read_products", "Read products"],
  ["write_inventory", "Read and update stock"], ["read_locations", "Read stock locations"], ["read_reports", "Read sales figures for Restock"],
];
export class ShopifyError extends Error {}
const clean = t => t.replace(/<(style|script|head)[^>]*>[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300);

export async function getPass(env, now = Date.now()) {
  if (pass && pass.until > now + 5 * 60e3) return pass;
  const r = await fetch(`${base(env)}/admin/oauth/access_token`, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.SHOPIFY_CLIENT_ID.trim(), client_secret: env.SHOPIFY_CLIENT_SECRET.trim() }) });
  const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
  if (!r.ok || !j?.access_token) throw new ShopifyError(`Shopify refused the connection (${r.status}): ${j?.error_description || j?.error || clean(text) || "no reason given"}`);
  pass = { token: j.access_token, scopes: String(j.scope || "").split(/[,\s]+/).filter(Boolean), until: now + (j.expires_in || 86399) * 1000 };
  return pass;
}
export const forget = () => { pass = null; };
const base = env => env.SHOP_URL || `https://${env.SHOP}`;
export const missing = scopes => NEEDS.filter(([s]) => !scopes.includes(s) && !scopes.includes(s.replace(/^read_/, "write_")));

export async function gql(env, query, variables = {}) {
  for (let go = 0; ; go++) {
    const p = await getPass(env);
    const r = await fetch(`${base(env)}/admin/api/${env.API_VERSION}/graphql.json`, {
      method: "POST", headers: { "content-type": "application/json", "x-shopify-access-token": p.token }, body: JSON.stringify({ query, variables }) });
    if (r.status === 401 && !go) { forget(); continue; }   // the pass was withdrawn early, e.g. after permissions changed
    const text = await r.text(); let j = null; try { j = JSON.parse(text); } catch {}
    if (!r.ok || !j) throw new ShopifyError(`Shopify answered ${r.status}: ${clean(text)}`);
    if (j.errors?.length && !j.data) throw new ShopifyError(j.errors.map(e => e.message).join("; "));
    return j;
  }
}
