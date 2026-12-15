import { signedIn, makeCookie, checkPasscode, tooMany } from "./auth.js";
import { getPass, forget, gql, missing, ShopifyError } from "./shopify.js";
import { page, loginPage, statusPage } from "./pages.js";

const HEAD = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin", "x-frame-options": "DENY",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };
const html = (body, status = 200, more = {}) => new Response(body, { status, headers: { ...HEAD, "content-type": "text/html; charset=utf-8", ...more } });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...HEAD, "content-type": "application/json" } });
const go = (to, more = {}) => new Response(null, { status: 303, headers: { ...HEAD, location: to, ...more } });

let ready = null;
const setUp = env => (ready ??= env.DB.prepare("CREATE TABLE IF NOT EXISTS tries (at INTEGER NOT NULL)").run().catch(e => { ready = null; throw e; }));

// Step 1: can this service do everything the app will need? Each check says what went wrong in plain words.
export async function status(env) {
  const out = [], check = async (name, fn) => { try { out.push({ name, ok: true, note: await fn() || "" }); } catch (e) { out.push({ name, ok: false, note: e instanceof ShopifyError ? e.message : "Something went wrong: " + e.message }); } };
  await check("Online storage", async () => { await env.DB.prepare("SELECT 1").first(); return "Ready"; });
  let pass = null;
  forget();   // a pass keeps the permissions it was given, so ask for a new one to see the latest
  await check("Shopify connection", async () => { pass = await getPass(env); return "Connected"; });
  if (!pass) return out;
  const gaps = missing(pass.scopes);
  out.push({ name: "Permissions", ok: !gaps.length, note: gaps.length ? "Still needed: " + gaps.map(g => g[0]).join(", ") : "All in place" });
  const read = async (q, pick) => { const r = await gql(env, q), v = pick(r.data || {}); if (r.errors?.length) throw new ShopifyError(r.errors.map(e => e.message).join("; ")); return v; };
  await check("Reading orders", () => read("{ orders(first:1, sortKey:CREATED_AT, reverse:true){ nodes{ name createdAt } } }", d => d.orders?.nodes?.[0] ? "Latest order is " + d.orders.nodes[0].name : "No orders came back"));
  await check("Reading customers and addresses", () => read("{ orders(first:1, sortKey:CREATED_AT, reverse:true){ nodes{ customer{ displayName defaultEmailAddress{ emailAddress } } shippingAddress{ name address1 city zip } } } }", () => "Allowed"));
  await check("Reading stock", () => read('{ productVariants(first:1){ nodes{ inventoryItem{ tracked inventoryLevels(first:1){ nodes{ location{ id } quantities(names:["on_hand"]){ quantity } } } } } } }', () => "Allowed"));
  // Restock counts sales from the orders themselves, so Shopify's reports (and their extra customer-data approval) aren't needed
  await check("Reading what was sold", () => read("{ orders(first:1, sortKey:CREATED_AT, reverse:true){ nodes{ lineItems(first:1){ nodes{ quantity variant{ id } } } } } }", () => "Allowed"));
  return out;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname, post = req.method === "POST";
    if (path === "/health") return json({ ok: true });
    const lacks = ["APP_PASSCODE", "SHOPIFY_CLIENT_ID", "SHOPIFY_CLIENT_SECRET"].filter(k => !env[k]);
    if (lacks.length) return html(page("Setup", `<h1>Not set up yet</h1><p>These are missing from GitHub: ${lacks.join(", ")}.</p>`), 503);
    if (post && req.headers.get("origin") !== url.origin) return json({ error: "Wrong origin" }, 403);
    try {
      await setUp(env);
      if (path === "/login" && post) {
        if (await tooMany(env)) return html(loginPage("Too many wrong tries. Wait 15 minutes, then try again."), 429);
        const form = await req.formData();
        return await checkPasscode(env, form.get("passcode")) ? go("/", { "set-cookie": await makeCookie(env) }) : html(loginPage("That passcode isn't right."), 401);
      }
      if (path === "/logout" && post) return go("/", { "set-cookie": "lw=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict" });
      if (!await signedIn(req, env)) return path.startsWith("/api/") ? json({ error: "Sign in first" }, 401) : html(loginPage(), path === "/" ? 200 : 401);
      if (path === "/") return html(statusPage(await status(env)));
      if (path === "/api/status") return json(await status(env));
      return html(page("Not found", "<h1>Page not found</h1>"), 404);
    } catch (e) {
      console.error(e);
      return html(page("Problem", "<h1>Something went wrong</h1><p>Try again in a minute.</p>"), 500);
    }
  },
};
