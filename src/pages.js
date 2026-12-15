export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const page = (title, body) => `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)} · LW Orders</title><style>
:root{color-scheme:light dark;--bg:light-dark(#fff,#121212);--panel:light-dark(#f3f3f3,#242833);--ink:light-dark(#121212,#f3f3f3);--soft:light-dark(#5f5f5f,#a9abb3);--good:light-dark(#2f6b45,#7cc391);--bad:light-dark(#b3261e,#f08a7e)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Segoe UI",system-ui,sans-serif}main{max-width:620px;margin:0 auto;padding:40px 18px}
h1{font:400 2.1rem/1.15 Georgia,serif;margin:0 0 14px}p{margin:0 0 14px}.soft{color:var(--soft)}.bad{color:var(--bad)}
ul{list-style:none;margin:0 0 20px;padding:0}li{background:var(--panel);padding:14px 16px;margin-bottom:6px;border-left:4px solid var(--good)}li.no{border-color:var(--bad)}li b{display:block}li span{color:var(--soft);overflow-wrap:anywhere}li.no span{color:var(--bad)}
label{display:block;margin-bottom:4px}input{font:inherit;width:100%;padding:12px;border:1px solid var(--soft);border-radius:6px;background:var(--bg);color:var(--ink);margin-bottom:12px}
button{font:inherit;padding:12px 20px;border:1px solid var(--ink);border-radius:6px;background:var(--ink);color:var(--bg);cursor:pointer}button.ghost{background:none;color:var(--ink)}
</style></head><body><main>${body}</main></body></html>`;
export const loginPage = (msg = "") => page("Sign in", `<h1>LW Orders</h1><form method="post" action="/login"><label for="p">Passcode</label><input id="p" name="passcode" type="password" autocomplete="current-password" required autofocus>${msg ? `<p class="bad" role="alert">${esc(msg)}</p>` : ""}<button>Sign in</button></form>`);
export const statusPage = list => { const bad = list.filter(x => !x.ok).length;
  return page("Connection check", `<h1>${bad ? "Nearly there" : "Everything's connected"}</h1><p class="soft">${bad ? `${bad} thing${bad === 1 ? "" : "s"} to fix. Send Claude a screenshot of this page.` : "The online service can do everything the app will need."}</p>
<ul>${list.map(x => `<li${x.ok ? "" : ' class="no"'}><b>${x.ok ? "✓" : "✗"} ${esc(x.name)}</b><span>${esc(x.note)}</span></li>`).join("")}</ul><form method="post" action="/logout"><button class="ghost">Sign out</button></form>`); };
