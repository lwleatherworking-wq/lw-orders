// The fonts load alongside the page rather than holding it up
try{document.getElementById("fonts").media="all"}catch(_){}
"use strict";
/* Connects the app to its own online service: orders, Shopify, sales and file saving.
   Loaded before app.js, which asks for each part through claude.use(...). */
(() => {
  const POLL = 20000, WAITING = "lwOrders.waiting.v1";
  const docs = new Map();            // id -> { body, rev }
  let rev = 0, started = false, pulling = null; const listeners = new Set();
  const read = () => { try { return JSON.parse(localStorage.getItem(WAITING) || "{}"); } catch { return {}; } };
  const write = w => { try { localStorage.setItem(WAITING, JSON.stringify(w)); } catch {} };
  const fail = (code, message) => Object.assign(new Error(message), { code });
  const sleep = ms => new Promise(r => setTimeout(r, ms));

  window.lwSending = 0;   // changes on their way out: the app never refreshes itself during one
  async function call(path, opt = {}) { const out = (opt.method || "GET") !== "GET"; if (out) window.lwSending++; try { return await ask(path, opt); } finally { if (out) window.lwSending--; } }
  async function ask(path, opt) {
    let r; try { r = await fetch(path, { credentials: "same-origin", ...opt }); } catch { throw fail("offline", "No internet connection."); }
    if (r.status === 401) { location.replace("/"); await new Promise(() => {}); }   // signed out: back to the passcode page
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw fail(j?.code || "server_unavailable", j?.error || "The online service didn't answer. Try again shortly.");
    return j;
  }
  const send = (method, body) => ({ method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  // Bring in what other devices have changed
  const pull = () => pulling ??= (async () => {
    const r = await call("/api/docs?since=" + rev), changes = [];
    for (const d of r.docs) {
      if (d.rev <= (docs.get(d.id)?.rev ?? 0)) continue;
      const had = docs.has(d.id);
      if (d.gone) { docs.delete(d.id); if (had) changes.push({ type: "removed", doc: snap(d.id, null) }); }
      else { docs.set(d.id, { body: d.body, rev: d.rev }); changes.push({ type: had ? "modified" : "added", doc: snap(d.id, d.body) }); }
    }
    rev = Math.max(rev, r.rev);
    if (started && changes.length) listeners.forEach(f => f({ docChanges: () => changes }));
  })().finally(() => { pulling = null; });
  const snap = (id, body) => ({ id, data: () => body && structuredClone(body) });

  // Changes are noted on this device first, so one made as the connection drops isn't lost
  async function put(id, body) {
    const w = read(); w[id] = { body, base: docs.get(id)?.rev ?? 0 }; write(w);
    const r = await call("/api/docs/" + encodeURIComponent(id), { ...(body ? send("PUT", { body }) : { method: "DELETE" }), keepalive: JSON.stringify(body || "").length < 50000 });
    if (body) docs.set(id, { body, rev: r.rev }); else docs.delete(id);
    const after = read(); if (JSON.stringify(after[id]?.body) === JSON.stringify(body)) { delete after[id]; write(after); }
  }
  async function sendWaiting() {
    for (const [id, x] of Object.entries(read())) {
      const now = docs.get(id)?.rev ?? 0;
      if (now === x.base) await put(id, x.body);          // nobody changed it since: send it
      else { const w = read(); delete w[id]; write(w); }  // a newer version exists: keep that
    }
  }
  const say = t => { const e = document.querySelector("#splash span"); if (e) e.textContent = t; };
  const col = {
    async get() {
      for (;;) {   // the app opens once it has the real orders, never with an old copy that could overwrite them
        try { await pull(); await sendWaiting(); break; }
        catch (e) { say(e.code === "offline" ? "No internet connection. Trying again…" : "The online service isn't answering. Trying again…"); await sleep(4000); }
      }
      started = true; say("Loading your orders…");
      return { docs: [...docs].map(([id, d]) => snap(id, d.body)) };
    },
    doc: id => ({ set: body => put(id, body), delete: () => put(id, null) }),
    onSnapshot(f) { listeners.add(f); return () => listeners.delete(f); },
  };
  const refresh = () => { if (started && document.visibilityState === "visible") pull().catch(() => {}); };
  setInterval(refresh, POLL); document.addEventListener("visibilitychange", refresh); window.addEventListener("online", refresh);

  const mcp = { async callTool(_, tool, input) {
    await pull();   // never work on Shopify's answer with orders another device has since changed
    const { query, variables = {}, ...rest } = input, v = { ...variables };
    for (const k of ["first", "after"]) if (rest[k] != null && query.includes("$" + k)) v[k] = rest[k];
    return { payload: await call("/api/shopify", send("POST", { query, variables: v, change: tool === "graphql_mutation" })) };
  } };
  let saved = null; window.lwSaved = ok => { saved?.(ok); saved = null; };
  const downloads = { async save({ filename, data }) {
    window.lwHold?.(30);
    const blob = data instanceof Blob ? data : new Blob([data], { type: "application/json" });
    if (window.AndroidBridge) {   // in the Android app: its own save screen
      const text = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
      const done = new Promise(r => { saved?.(false); saved = r; });
      AndroidBridge.saveFile(text.slice(text.indexOf(",") + 1), filename, blob.type || "application/octet-stream");
      if (!await done) throw fail("declined", "Not saved"); return;
    }
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  } };
  const parts = { db: { collection: () => col }, user: { id: async () => "me" }, mcp, downloads, permissions: { state: async () => "granted", manage: async () => { location.href = "/check"; } } };
  window.claude = { use: async name => parts[name] ?? null };
  window.lwKeep = {
    backups: () => call("/api/backups"), backUp: why => call("/api/backups" + (why ? "?why=" + why : ""), { method: "POST" }), backup: id => call("/api/backups/" + encodeURIComponent(id)), deleted: () => call("/api/deleted"),
    photos: ids => call("/api/photos?" + ids.map(i => "order=" + encodeURIComponent(i)).join("&")), addPhoto: p => call("/api/photos", send("POST", p)),
    photo: id => call("/api/photos/" + id), dropPhoto: id => call("/api/photos/" + id, { method: "DELETE" }), backPhoto: id => call("/api/photos/" + id, { method: "PUT" }),
  };
  window.lwDesigns = {   // saved leather templates
    list: async () => (await call("/api/designs")).designs, save: d => call("/api/designs/" + d.id, send("PUT", { name: d.name, s: d.s, at: d.at })), remove: id => call("/api/designs/" + id, { method: "DELETE" }),
  };
  // Template files are squashed before they're sent, and come back exactly as they were
  const text64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(",") + 1)); r.onerror = no; r.readAsDataURL(b); });
  const through = (blob, s) => new Response(blob.stream().pipeThrough(s)).blob();
  window.lwLibrary = {
    list: async () => (await call("/api/library")).files,
    add: async (t, file) => call("/api/library/" + t.id, send("POST", { ...t, file: file.name, size: file.size, gz: await text64(await through(file, new CompressionStream("gzip"))) })),
    set: t => call("/api/library/" + t.id, send("PUT", t)), remove: id => call("/api/library/" + id, { method: "DELETE" }), back: id => call("/api/library/" + id + "?back=1", { method: "POST" }),
    file: async id => { const s = atob((await call("/api/library/" + id)).gz), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return through(new Blob([u]), new DecompressionStream("gzip")); },
  };
  window.lwMailbox = {   // customer emails
    list: since => call("/api/mail?since=" + since), read: id => call("/api/mail/thread/" + id), set: threads => call("/api/mail/threads", send("POST", { threads })),
    script: async () => (await call("/api/mail/script", { method: "POST" })).script, off: () => call("/api/mail/off", { method: "POST" }),
  };
  window.lwSales = () => call("/api/sales");
})();
