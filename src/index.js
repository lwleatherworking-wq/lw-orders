import { signedIn, stale, makeCookie, checkPasscode, tooMany } from "./auth.js";
import { getPass, forget, gql, missing, ShopifyError } from "./shopify.js";
import { SCHEMA, okId, since, put, remove } from "./docs.js";
import { glance } from "./glance.js";
import { sales } from "./sales.js";
import { backUp, listBackups, readBackup, deleted, nightly, listPhotos, addPhoto, readPhoto, readThumb, setPhoto, okOrder, okPhoto } from "./keep.js";
import { listDesigns, saveDesign, dropDesign, okDesign } from "./designs.js";
import { listLib, addLib, setLib, readLib, markLib, clearLib, okLib } from "./library.js";
import { page, loginPage, statusPage } from "./pages.js";
import { mailIn, listMail, readThread, setThreads, newScript, turnOff, clearMail, okThread } from "./mail.js";
import { hasKeys, start as driveStart, finish as driveFinish, toDrive, driveStatus, disconnect } from "./drive.js";

const HEAD = { "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "same-origin", "x-frame-options": "DENY",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };
const html = (body, status = 200, more = {}) => new Response(body, { status, headers: { ...HEAD, "content-type": "text/html; charset=utf-8", ...more } });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...HEAD, "content-type": "application/json" } });
const go = (to, more = {}) => new Response(null, { status: 303, headers: { ...HEAD, location: to, ...more } });

let ready = null;
const setUp = env => (ready ??= env.DB.batch(SCHEMA.map(q => env.DB.prepare(q))).catch(e => { ready = null; throw e; }));

// The app's page: its own scripts only, so text from an order or a customer can never run as code
const APP = { ...HEAD, "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob: https://cdn.shopify.com; connect-src 'self'; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" };
const FILES = /^\/(app\.js|mail\.js|store\.js|templates\.js|library\.js|viewer\.js|marks\.js|manifest\.webmanifest|icon-(180|192|512|mask)\.png|logo-\d+\.(jpg|png))$/;
// Which version of the app's own files is live. Changes when any of them does, so an open app knows to refresh
const PARTS = ["app.html", "store.js", "templates.js", "viewer.js", "library.js", "marks.js", "mail.js", "app.js"];
export async function version(env, origin) {
  try {
    const tags = await Promise.all(PARTS.map(async p => (await env.ASSETS.fetch(new Request(origin + "/" + p, { method: "HEAD" }))).headers.get("etag")));
    if (!tags.every(Boolean)) return "";
    const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tags.map(t => t.replace(/^W\/|"/g, "")).join()));
    return [...new Uint8Array(h)].slice(0, 8).map(b => b.toString(16).padStart(2, "0")).join("");
  } catch { return ""; }
}
const raw = text => new Response(text, { headers: { ...HEAD, "content-type": "application/json" } });
const MAX = 900_000, CHANGES = ["draftOrderCreate", "draftOrderComplete", "inventorySetQuantities"];
// The app may read anything its key allows, but change only these three things
export const allowed = (query, change) => {
  const q = String(query).replace(/"(?:[^"\\\n]|\\.)*"/g, '""').replace(/#.*/g, ""), m = /^\s*(query|mutation|\{)/.exec(q);
  if (!m || /\bsubscription\b/.test(q)) return false;
  if (!change) return m[1] !== "mutation" && !/\bmutation\b/.test(q);
  const inside = /^\s*mutation\s*(?:\w+\s*)?(?:\([^)]*\)\s*)?\{\s*(\w+)/.exec(q);
  return !!inside && CHANGES.includes(inside[1]) && (q.match(/\b(mutation|query)\b/g) || []).length === 1 && topFields(q) === 1;
};
// How many fields the operation asks for at its top level
const topFields = q => { let depth = 0, round = 0, n = 0, word = false, seenField = false;
  for (const c of q.slice(q.indexOf("{", q.indexOf(")") > 0 && /^\s*mutation[^{]*\(/.test(q) ? q.indexOf(")") : 0))) {
    if (c === "(") round++; else if (c === ")") round--;
    else if (!round && c === "{") { depth++; word = false; } else if (!round && c === "}") { depth--; word = false; }
    else if (!round && depth === 1 && /[\w]/.test(c)) { if (!word && !seenField) n++; word = true; seenField = false; }
    else { if (c === "@") seenField = true; word = false; } }
  return n; };
async function api(req, env, url) {
  const path = url.pathname, m = req.method;
  if (path === "/api/status") return json(await status(env));
  if (path === "/api/glance") return json(await glance(env));
  if (path === "/api/sales") return json(await sales(env));
  if (path === "/api/docs" && m === "GET") return raw(await since(env, Math.max(0, parseInt(url.searchParams.get("since"), 10) || 0)));
  if (path.startsWith("/api/docs/")) {
    const id = decodeURIComponent(path.slice(10)); if (!okId(id)) return json({ error: "That isn't an order" }, 400);
    if (m === "DELETE") return id === "meta" ? json({ error: "Settings can't be deleted" }, 400) : json({ rev: await remove(env, id) });
    if (m === "PUT") {
      const text = await req.text(); if (text.length > MAX) return json({ error: "That order is too large to save", code: "quota_exceeded" }, 413);
      let body; try { body = JSON.parse(text).body; } catch {}
      if (!body || typeof body !== "object" || Array.isArray(body)) return json({ error: "Nothing to save" }, 400);
      return json({ rev: await put(env, id, JSON.stringify(body)) });
    }
  }
  if (path === "/api/backups") return json(m === "POST" ? { id: await backUp(env, url.searchParams.get("why") === "restore" ? "restore" : "now") } : await listBackups(env));
  if (path.startsWith("/api/backups/") && m === "GET") { const t = await readBackup(env, decodeURIComponent(path.slice(13))); return t ? raw(t) : json({ error: "That backup isn't there any more" }, 404); }
  if (path === "/api/google" && m === "GET") return json(await driveStatus(env));
  if (path === "/api/google/backup" && m === "POST") return json((await toDrive(env, true)) || { ok: false, error: "Google Drive isn't connected" });
  if (path === "/api/google/off" && m === "POST") { await disconnect(env); return json({ ok: true }); }
  if (path === "/api/mail" && m === "GET") return json(await listMail(env, Math.max(0, parseInt(url.searchParams.get("since"), 10) || 0)));
  if (path === "/api/mail/threads" && m === "POST") { let d; try { d = await req.json(); } catch {} const r = await setThreads(env, d?.threads); return json(r, r.status || 200); }
  if (path === "/api/mail/script" && m === "POST") return json(await newScript(env, url.origin));
  if (path === "/api/mail/off" && m === "POST") return json(await turnOff(env));
  if (path.startsWith("/api/mail/thread/") && m === "GET") { const id = path.slice(17); return okThread(id) ? json(await readThread(env, id)) : json({ error: "That isn't a conversation" }, 400); }
  if (path === "/api/deleted") return raw(await deleted(env));
  if (path === "/api/photos" && m === "GET") { const ids = url.searchParams.getAll("order"); return ids.length && ids.length <= 200 && ids.every(okOrder) ? json(await listPhotos(env, ids)) : json({ error: "Which order?" }, 400); }
  if (path === "/api/photos" && m === "POST") { let p; try { p = await req.json(); } catch {} const r = await addPhoto(env, p); return json(r, r.status || 200); }
  if (path.startsWith("/api/photos/")) {
    const id = path.slice(12); if (!okPhoto(id)) return json({ error: "That isn't a photo" }, 400);
    if (m === "DELETE") return json(await setPhoto(env, id, Date.now()));
    if (m === "PUT") return json(await setPhoto(env, id, null));   // put back
    const t = await (url.searchParams.has("small") ? readThumb : readPhoto)(env, id); return t ? raw(`{"jpeg":"${t}"}`) : json({ error: "That photo isn't there any more" }, 404);
  }
  if (path === "/api/library" && m === "GET") return raw(await listLib(env));
  if (path.startsWith("/api/library/")) {
    const id = path.slice(13); if (!okLib(id)) return json({ error: "That isn't a template" }, 400);
    if (m === "GET") { const t = await readLib(env, id); return t ? raw(`{"gz":"${t}"}`) : json({ error: "That template's file isn't there any more" }, 404); }
    if (m === "DELETE") return json(await markLib(env, id, Date.now()));
    if (m === "POST" && url.searchParams.has("back")) return json(await markLib(env, id, 0));
    if (m === "POST" || m === "PUT") { let d; try { d = await req.json(); } catch {} const r = await (m === "POST" ? addLib : setLib)(env, id, d); return json(r, r.status || 200); }
  }
  if (path === "/api/designs" && m === "GET") return raw(await listDesigns(env));
  if (path.startsWith("/api/designs/")) {
    const id = path.slice(13); if (!okDesign(id)) return json({ error: "That isn't a template" }, 400);
    if (m === "DELETE") return json(await dropDesign(env, id));
    if (m === "PUT") { let d; try { d = await req.json(); } catch {} const r = await saveDesign(env, id, d); return json(r, r.status || 200); }
  }
  if (path === "/api/shopify" && m === "POST") {
    const { query, variables, change } = await req.json();
    if (!allowed(query, change)) return json({ error: "The app isn't allowed to do that in Shopify", code: "not_in_manifest" }, 403);
    const r = await gql(env, query, variables); return json({ data: r.data, errors: r.errors });
  }
  return json({ error: "Not found" }, 404);
}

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
  async scheduled(event, env) { await setUp(env); await nightly(env, event.scheduledTime); await toDrive(env).catch(e => console.error(e)); await clearLib(env, event.scheduledTime); await clearMail(env, event.scheduledTime).catch(e => console.error(e)); },
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname, post = req.method === "POST";
    if (path === "/health") return json({ ok: true, v: await version(env, url.origin) });
    // A script named by its version never changes, so the phone keeps it rather than asking again each time
    if (FILES.test(path)) { const r = await env.ASSETS.fetch(req); const h = new Headers(r.headers); h.set("x-content-type-options", "nosniff"); h.set("cache-control", path.startsWith("/logo-") || (/\.js$/.test(path) && url.searchParams.get("v")) ? "public, max-age=31536000, immutable" : "no-cache"); return new Response(r.body, { status: r.status, headers: h }); }
    const lacks = ["APP_PASSCODE", "SHOPIFY_CLIENT_ID", "SHOPIFY_CLIENT_SECRET"].filter(k => !env[k]);
    if (lacks.length) return html(page("Setup", `<h1>Not set up yet</h1><p>These are missing from GitHub: ${lacks.join(", ")}.</p>`), 503);
    // The owner's Gmail script. It isn't a browser, so it has its own key instead of the app's sign-in
    if (path === "/mail/in") {
      if (!post) return json({ error: "Not found" }, 404);
      try { await setUp(env); const r = await mailIn(req, env); return json(r, r.status || 200); }
      catch (e) { console.error(e); return json({ error: "The online service had a problem. It'll try again in 10 minutes." }, 500); }
    }
    if (req.method !== "GET" && req.method !== "HEAD" && req.headers.get("origin") !== url.origin) return json({ error: "Wrong origin" }, 403);
    try {
      await setUp(env);
      if (path === "/login" && post) {
        if (await tooMany(env)) return html(loginPage("Too many wrong tries. Wait 15 minutes, then try again."), 429);
        const form = await req.formData();
        return await checkPasscode(env, form.get("passcode")) ? go("/", { "set-cookie": await makeCookie(env) }) : html(loginPage("That passcode isn't right."), 401);
      }
      // Public: Google's sign-in screen links to this, so it can't need the app's sign-in
      if (path === "/privacy" && req.method === "GET") return html(page("Privacy", `<h1>LW Orders privacy</h1>
<p>LW Orders is the private order book of LW Leatherworking, used only by its owner. It isn't open to the public.</p>
<h2>Google Drive</h2><p>If the owner connects Google Drive, LW Orders saves a nightly backup of the business's orders to a folder it creates in the owner's own Drive, and deletes its own older backups so the last 7 are kept. It uses Google's "drive.file" permission, so it can only see and change the files it made itself, never anything else in that Drive. It also reads the Google account's email address, only to show which account is connected.</p>
<h2>Customer emails</h2><p>If the owner sets it up, a script in their own Gmail sends LW Orders the emails they have labelled "Live Enquiries" and emails to or from customers with a recent or open quote or order, so they can be shown beside that work. LW Orders has no access to the mailbox itself. Copies are deleted after two years.</p>
<p>Nothing from Google is shared with anyone, sold, or used for anything else. Disconnecting in the app's Settings revokes the permission straight away. Backups already in Drive stay there for the owner to keep or delete.</p>
<h2>Contact</h2><p>lwleatherworking@gmail.com</p>`));
      // Google sends you back here, often in your phone's browser rather than the app, so it can't rely on the app's sign-in: the one-time state proves the request came from the app
      if (path === "/google/back" && req.method === "GET") {
        if (!hasKeys(env)) return html(page("Google Drive", "<h1>Google Drive isn't set up</h1>"), 404);
        const err = url.searchParams.get("error");
        if (err) return html(page("Google Drive", `<h1>Not connected</h1><p>${err === "access_denied" ? "You chose not to allow it, so nothing was connected." : "Google didn't connect it."} You can close this and try again from the app's Settings.</p><p><a class="btn" href="/#page-settings">Back to LW Orders</a></p>`));
        try {
          const email = await driveFinish(env, url.origin, url.searchParams.get("code") || "", url.searchParams.get("state") || "");
          await toDrive(env, true);
          return html(page("Google Drive", `<h1>Google Drive connected</h1><p>Backups will go to the <b>LW Orders backups</b> folder in ${email ? "the Google Drive of " + email.replace(/[<>&"]/g, "") : "your Google Drive"} every night. The first one has just been sent.</p><p>If this opened in your phone's browser, you can close it and go back to the app.</p><p><a class="btn" href="/#page-settings">Back to LW Orders</a></p>`));
        } catch (e) {
          if (!e.gone && !/expired|permission|ticked/.test(e.message)) console.error(e);
          return html(page("Google Drive", `<h1>Not connected</h1><p>${String(e.message).replace(/[<>&"]/g, "")}</p><p><a class="btn" href="/#page-settings">Back to LW Orders</a></p>`), 400);
        }
      }
      if (path === "/logout" && post) return go("/", { "set-cookie": "lw=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict" });
      if (!await signedIn(req, env)) return path.startsWith("/api/") ? json({ error: "Sign in first" }, 401) : html(loginPage(), path === "/" ? 200 : 401);
      if (path === "/") { const [v, r] = await Promise.all([version(env, url.origin), env.ASSETS.fetch(new Request(url.origin + "/app.html"))]); return new Response((await r.text()).replace("<html ", `<html data-v="${v}" `).replace(/(src|href)="\/(store|templates|viewer|library|marks|mail|app)\.js"/g, (m, a, n) => v ? `${a}="/${n}.js?v=${v}"` : m), { status: r.status, headers: { ...APP, "content-type": "text/html; charset=utf-8", ...(stale(req) ? { "set-cookie": await makeCookie(env) } : {}) } }); }
      if (path === "/check") return html(statusPage(await status(env)));
      if (path === "/google/start") return hasKeys(env) ? go(await driveStart(env, url.origin)) : html(page("Google Drive", "<h1>Google Drive isn't set up yet</h1><p>It needs a one-off setup first.</p>"), 404);
      if (path.startsWith("/api/")) {
        try { return await api(req, env, url); }
        catch (e) { if (e instanceof ShopifyError) return json({ error: e.message, code: "tool_error" }, 502); throw e; }
      }
      return html(page("Not found", "<h1>Page not found</h1>"), 404);
    } catch (e) {
      console.error(e);
      if (path.startsWith("/api/")) return json({ error: "The online service had a problem. Try again in a minute.", code: "server_unavailable" }, 500);
      return html(page("Problem", "<h1>Something went wrong</h1><p>Try again in a minute.</p>"), 500);
    }
  },
};
