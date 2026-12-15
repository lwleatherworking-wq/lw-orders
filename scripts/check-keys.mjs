// Looks at the shape of each key before publishing. Says what's wrong, never what the key is: these logs are public.
export function problems(env) {
  const out = [], v = k => (env[k] ?? "").trim();
  for (const k of ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID", "APP_PASSCODE", "SHOPIFY_CLIENT_ID", "SHOPIFY_CLIENT_SECRET"]) {
    const t = v(k);
    if (!t) { out.push(`${k} is missing`); continue; }
    if (/[\r\n]/.test(t)) { out.push(`${k} has more than one line. Paste only the key itself`); continue; }
    if (k !== "APP_PASSCODE" && /\s/.test(t)) { out.push(`${k} has a space in it. Paste only the key itself`); continue; }
    if (k === "CLOUDFLARE_ACCOUNT_ID" && !/^[0-9a-f]{32}$/i.test(t)) out.push(`${k} should be 32 characters, numbers and a to f only`);
    if (k === "CLOUDFLARE_API_TOKEN" && !/^[\w-]{36,}$/.test(t)) out.push(`${k} doesn't look like a whole Cloudflare token`);
    if (k === "SHOPIFY_CLIENT_ID" && /^shp/.test(t)) out.push(`${k} looks like the client secret. It may be swapped with SHOPIFY_CLIENT_SECRET`);
    if (k === "APP_PASSCODE" && t.length < 12) out.push(`${k} needs at least 12 characters`);
  }
  if (v("SHOPIFY_CLIENT_ID") && v("SHOPIFY_CLIENT_ID") === v("SHOPIFY_CLIENT_SECRET")) out.push("SHOPIFY_CLIENT_ID and SHOPIFY_CLIENT_SECRET are the same. They should be different");
  return out;
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const p = problems(process.env);
  p.forEach(m => console.log(`::error::${m}`));
  if (p.length) process.exit(1);
  console.log("All five keys look right");
}
