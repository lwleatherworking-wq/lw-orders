// Sign-in: one passcode, kept as a Cloudflare secret. A correct one gives this browser a signed cookie.
const enc = new TextEncoder();
const DAYS = 90, MAX_TRIES = 8, WINDOW = 15 * 60 * 1000;
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
const hmac = async (key, text) => hex(await crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), enc.encode(text)));
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

export async function makeCookie(env, now = Date.now()) {
  const until = now + DAYS * 864e5;
  return `lw=${until}.${await hmac(env.APP_PASSCODE, "session:" + until)}; Path=/; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Strict`;
}
export async function signedIn(req, env, now = Date.now()) {
  const m = /(?:^|;\s*)lw=(\d+)\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get("cookie") || "");
  return !!(env.APP_PASSCODE && m && +m[1] > now && same(m[2], await hmac(env.APP_PASSCODE, "session:" + m[1])));
}
// Using the app keeps you signed in: the 90 days start again once a month has gone
export const stale = (req, now = Date.now()) => { const m = /(?:^|;\s*)lw=(\d+)\./.exec(req.headers.get("cookie") || ""); return !!m && +m[1] < now + (DAYS - 30) * 864e5; };
export async function tooMany(env, now = Date.now()) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM tries WHERE at > ?").bind(now - WINDOW).first();
  return r.n >= MAX_TRIES;
}
export async function checkPasscode(env, given, now = Date.now()) {
  const ok = same(await hmac("compare", String(given || "")), await hmac("compare", env.APP_PASSCODE));
  if (ok) await env.DB.prepare("DELETE FROM tries").run();
  else await env.DB.batch([env.DB.prepare("DELETE FROM tries WHERE at <= ?").bind(now - WINDOW), env.DB.prepare("INSERT INTO tries (at) VALUES (?)").bind(now)]);
  return ok;
}
