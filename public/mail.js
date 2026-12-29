"use strict";
/* ---------- Customer emails: each conversation sits with the quote or order it's about ----------
   Loaded before app.js and shares its helpers. The emails come from a small script in your own Gmail (see Settings).
   Matching is worked out here, from the orders themselves, so adding someone's address to a quote brings their emails in with it. */
const lwMail=(()=>{
  const M={by:new Map(),link:new Map(),body:new Map(),rev:0,status:null,err:"",at:0,busy:null,script:"",draft:null,more:new Set(),arm:""};
  const DAY=864e5,LATE=2*36e5,plural=(k,w)=>`${k} ${w}${k===1?"":"s"}`,low=s=>String(s||"").trim().toLowerCase(),dayOf=t=>new Date(t).toISOString().slice(0,10);
  const TF=new Intl.DateTimeFormat("en-GB",{hour:"2-digit",minute:"2-digit"}),when=t=>dayOf(t)===today()?TF.format(new Date(t)):fmtShort(dayOf(t)),whenFull=t=>`${fmtShort(dayOf(t))}, ${TF.format(new Date(t))}`;
  const bare=s=>String(s||"").replace(/^(\s*(re|fwd?|aw)\s*:\s*)+/i,"").trim()||"No subject";

  /* ---- conversations ---- */
  // Website contact forms arrive under the shop's own name, with the customer's inside the message
  const shopName=/^lw leatherworking( \(shopify\))?$/i;
  function nameOf(l){const f=l.map(m=>m.mine?null:/contact form\..*?\bName:\s*(.{1,80}?)\s+(?:Email|Phone(?: Number)?|Comment):/i.exec(m.snip)).find(Boolean);if(f)return f[1];
    const t=l.filter(m=>!m.mine&&m.name&&!shopName.test(m.name)).pop();return t?t.name:l[l.length-1].who}
  function conv(id){
    const l=M.by.get(id);if(!l||!l.length)return null;const last=l[l.length-1],k=M.link.get(id)||{};
    return{id,msgs:l,last,who:last.who,name:nameOf(l),subject:bare(l[0].subject),hidden:k.hidden===1,dismissed:k.hidden===3,filed:k.hidden===2&&(k.ord==="-"||kept(k.ord).length>0),unread:k.hidden!==1&&!last.mine&&last.at>(k.seen||0)}}
  const all=()=>[...M.by.keys()].map(conv).filter(Boolean).sort((a,b)=>b.last.at-a.last.at);

  /* ---- which quote or order? ---- */
  // Orders for this address: it's on the order, or you've put their emails with that order before
  function owned(who){
    const by=new Set();M.link.forEach((k,id)=>{const l=M.by.get(id);if(k.ord&&k.ord!=="-"&&k.hidden!==1&&l&&l[l.length-1].who===who)k.ord.split(",").forEach(x=>by.add(x))});
    return db.orders.filter(o=>!o.example&&(low(o.customer.email)===who||by.has(o.id)))}
  const recent=(o,at)=>isActive(o)||(!!o.completed&&o.completed>=dayOf(at-30*DAY));
  // {o}: sure of it. {ask}: more than one it could be. Neither: a new enquiry
  function guess(c){
    const mine=owned(c.who),nums=new Set(c.msgs.flatMap(m=>[...m.subject.matchAll(/(?:\bQ-?|#)(\d{3,6})\b/gi)].map(x=>+x[1])));
    const named=nums.size?db.orders.filter(o=>!o.example&&nums.has(numOf(o.num))):[],sure=named.filter(o=>mine.includes(o));
    if(sure.length===1)return{o:sure[0]};
    const live=mine.filter(o=>recent(o,c.last.at));
    // Someone writing afresh after their order was finished may want something new, so that's asked rather than assumed
    if(live.length===1&&(isActive(live[0])||dayOf(c.msgs[0].at)<=live[0].completed))return{o:live[0]};
    const ask=[...new Set([...live,...named.filter(o=>recent(o,c.last.at))])];   // a number from someone with a different address is only a suggestion
    return{ask,past:mine.length}}
  // A conversation can be about several: os is all of them, o the first
  function kept(k){return !k||k==="-"?[]:k.split(",").map(id=>db.orders.find(x=>x.id===id)).filter(Boolean)}
  function where(c){
    const k=(M.link.get(c.id)||{}).ord||"";if(k==="-")return{none:true,os:[]};
    const os=kept(k);if(os.length)return{o:os[0],os};
    const g=guess(c);return{...g,os:g.o?[g.o]:[]}}
  // A sure match is kept, so the conversation stays with that order whatever comes later
  let settling=false;
  async function settle(){
    if(settling||!db||P.mode!=="online"||!M.by.size)return;
    const todo=[];
    for(const c of all()){if(c.hidden)continue;const was=(M.link.get(c.id)||{}).ord||"";if(was==="-"||kept(was).length)continue;
      const g=guess(c);if(g.o)todo.push({thread:c.id,ord:g.o.id,was,many:1,...(was||c.dismissed?{hidden:0}:{})});if(todo.length===40)break}
    if(!todo.length)return;settling=true;todo.forEach(x=>local(x.thread,{ord:x.ord,...("hidden" in x?{hidden:0}:{})}));
    try{await lwMailbox.set(todo)}catch(_){todo.forEach(x=>local(x.thread,{ord:x.was}))}finally{setTimeout(()=>{settling=false},3000)}
    draw()}
  const local=(id,p)=>M.link.set(id,{ord:"",hidden:0,seen:0,...(M.link.get(id)||{}),...p});
  async function change(id,p){const was={...(M.link.get(id)||{ord:"",hidden:0,seen:0})};local(id,p);
    try{await lwMailbox.set([{thread:id,...p}]);return true}catch(e){M.link.set(id,was);toast(e&&e.message||"That didn't save. Try again shortly.");draw();return false}}
  const forOrder=o=>o===DRAFT?all().filter(c=>c.id===M.draft):all().filter(c=>!c.hidden&&where(c).os.includes(o));
  const unread=()=>all().filter(c=>c.unread);

  /* ---- fetching ---- */
  function load(force){
    if(!db||P.mode!=="online"||(!force&&Date.now()-M.at<55000))return M.busy||Promise.resolve();
    return M.busy??=(async()=>{M.at=Date.now();
      try{const r=await lwMailbox.list(M.rev),first=!M.status,was=JSON.stringify([M.status&&[M.status.on,!!M.status.last,M.status.error],late(M.status),M.err]);
        for(const m of r.messages){const l=M.by.get(m.thread)||[];if(!l.some(x=>x.id===m.id)){l.push(m);l.sort((a,b)=>a.at-b.at)}M.by.set(m.thread,l)}
        for(const t of r.threads)M.link.set(t.thread,{ord:t.ord,hidden:t.hidden,seen:Math.max(t.seen,(M.link.get(t.thread)||{}).seen||0)});
        M.rev=r.rev;M.status=r.status;M.err="";
        if(first||r.messages.length||r.threads.length||JSON.stringify([[r.status.on,!!r.status.last,r.status.error],late(r.status),""])!==was)draw();settle()}
      catch(e){const had=M.err;M.err=e&&e.message||"Couldn't check your emails.";if(!M.status&&!had)draw()}
    })().finally(()=>{M.busy=null})}
  const late=s=>!!(s&&s.on&&s.last&&Date.now()-s.last>LATE);
  async function bodies(id){
    const l=M.by.get(id)||[],b=M.body.get(id);if(b&&(b.busy||l.every(m=>m.id in b.t)))return;
    if(b&&b.err&&Date.now()-b.at<8000)return;
    M.body.set(id,{t:b?b.t:{},busy:true,at:Date.now()});
    try{const r=await lwMailbox.read(id);M.body.set(id,{t:Object.assign(Object.fromEntries(l.map(m=>[m.id,m.snip])),r.bodies),at:Date.now()})}
    catch(e){M.body.set(id,{t:b?b.t:{},err:true,at:Date.now()})}
    boxes()}
  // Reading a reply on a dismissed one brings it back for good
  const backTo=c=>kept((M.link.get(c.id)||{}).ord).length?2:0;
  function seen(c){if(!c.unread)return;change(c.id,{seen:c.last.at,...(c.dismissed?{hidden:backTo(c)}:{})}).then(ok=>{if(ok)renderNav()})}

  /* ---- drawing ---- */
  // On an order only the email boxes are redrawn, so nothing being typed is disturbed
  function draw(){if(!db)return;if(view.page==="order"){boxes();foldSync();renderNav()}else if(["emails","active","settings"].includes(view.page))safeRender();else renderNav()}
  function boxes(){document.querySelectorAll("[data-mailbox]").forEach(el=>{const o=db.orders.find(x=>x.id===el.dataset.mailbox)||(DRAFT&&DRAFT.id===el.dataset.mailbox?DRAFT:null);if(o&&!el.contains(document.activeElement?.closest?.("select")))el.innerHTML=box(o)});
    const t=document.getElementById("mlThread"),c=t&&conv(t.dataset.id);if(c&&!t.contains(document.activeElement?.closest?.("select")))t.innerHTML=thread(c);look()}
  // Fetch what's on screen, and count it as read once it's there to be read
  function look(){
    const ids=[];document.querySelectorAll("[data-conv]").forEach(e=>{const d=e.closest("details[data-fold]");if(!d||d.open)ids.push(e.dataset.conv)});
    ids.forEach(id=>{const c=conv(id);if(!c)return;bodies(id);const b=M.body.get(id);if(b&&!b.busy&&!b.err&&document.visibilityState==="visible")seen(c)})}
  // The new part of an email, and the earlier ones quoted under it
  function split(t){
    t=String(t||"").replace(/\r\n?/g,"\n").trim();const L=t.split("\n");let cut=L.length;
    for(let i=0;i<L.length;i++){const two=L[i]+" "+(L[i+1]||"");
      if(/^\s*On .{6,300}\bwrote:\s*$/.test(L[i])||(/^\s*On .{6,}/.test(L[i])&&!/\bwrote:/.test(L[i])&&/^\s*On .{6,300}\bwrote:\s*$/.test(two))||/^\s*-{2,}\s*(original|forwarded) message/i.test(L[i])||/^_{10,}\s*$/.test(L[i])||(/^\s*>/.test(L[i])&&L.slice(i).every(x=>!x.trim()||/^\s*>/.test(x)))){cut=i;break}}
    const a=L.slice(0,cut).join("\n").trim();return a?[a.replace(/\n{3,}/g,"\n\n"),L.slice(cut).join("\n").trim()]:[t,""]}
  function message(c,m,open){
    const b=M.body.get(c.id),t=b&&b.t[m.id],[main,rest]=split(t??m.snip);
    return `<details class="ml-m${m.mine?" mine":""}" ${open?"open":""} data-mlm="${esc(m.id)}"><summary><b>${m.mine?"You":esc(c.name)}</b><span class="s">${esc(m.snip)}</span><time>${esc(whenFull(m.at))}</time></summary>
      <div class="ml-t">${esc(main)}${t==null?(b&&b.err?"\n\nCouldn't open the rest. Check your connection.":"…"):""}</div>
      ${rest?`<details class="ml-q"><summary>Earlier emails</summary><div class="ml-t">${esc(rest)}</div></details>`:""}
      ${m.files.length?`<p class="ml-f"><b>Attached:</b> ${m.files.map(esc).join(", ")}. Open it in Gmail to see ${m.files.length===1?"it":"them"}.</p>`:""}</details>`}
  const label=o=>`${isQuote(o)&&["enquiry","quoted"].includes(o.status)?qnum(o):o.num} · ${o.item||"No item yet"}${o.customer.name?` · ${o.customer.name}`:""}`;
  const short=o=>`${["enquiry","quoted"].includes(o.status)?qnum(o):esc(o.num)}`;
  const brief=o=>label(o).split(" · ").slice(0,2).join(" · ");
  function picker(c,W){
    const used=new Set(W.os.map(o=>o.id)),G=(t,l)=>{l=l.filter(o=>!used.has(o.id));l.forEach(o=>used.add(o.id));return l.length?`<optgroup label="${t}">${l.map(o=>`<option value="${esc(o.id)}">${esc(label(o).slice(0,90))}</option>`).join("")}</optgroup>`:""};
    const L=db.orders.filter(o=>!o.example).sort((a,b)=>numOf(b.num)-numOf(a.num)),q=o=>["enquiry","quoted"].includes(o.status),mine=owned(c.who);
    return `<select data-mlto="${esc(c.id)}" aria-label="Add a quote or order to this conversation"><option value="" selected disabled>${W.os.length?"Add another quote or order…":"Choose a quote or order…"}</option>
      ${G("This customer",L.filter(o=>mine.includes(o)))}${G("Open quotes",L.filter(q))}${G("Open orders",L.filter(o=>isActive(o)&&!q(o)))}${G("Finished",L.filter(o=>!isActive(o)).slice(0,150))}
      ${W.none?"":`<option value="-">Not about a quote or order</option>`}</select>`}
  const isQ=o=>["enquiry","quoted"].includes(o.status);
  // The quotes and orders a conversation is with: open one, take one off, or add more
  function linked(c,W,here){
    const more=owned(c.who).filter(o=>!W.os.includes(o)).sort((a,b)=>numOf(b.num)-numOf(a.num)).slice(0,5);
    return `<div class="ml-os">${W.os.map(o=>`<div class="ml-o"><span><b>${esc(brief(o))}</b><small>${o===here?"This one · ":""}${esc(STATUS[o.status])}${o.due&&isActive(o)?` · due ${fmtShort(o.due)}`:""}</small></span><span class="ml-ob">${o===here?"":`<button class="btn small" data-act="open" data-id="${esc(o.id)}" data-tab="${isQ(o)?"quote":"info"}" data-from="emails">Open</button>`}<button class="x" data-act="mlOff1" data-id="${esc(c.id)}" data-o="${esc(o.id)}" aria-label="Take ${esc(o.num)} off this conversation">×</button></span></div>`).join("")}</div>
      ${more.length?`<p class="hint" style="margin:12px 0 6px">Also about another of theirs? Tap to add it.</p><div class="ml-ask">${more.map(o=>`<button class="btn ghost small" data-act="mlPick" data-id="${esc(c.id)}" data-o="${esc(o.id)}">+ ${esc(brief(o))}</button>`).join("")}</div>`:""}
      <div style="margin-top:12px">${picker(c,W)}</div>`}
  const links=c=>`<a class="btn" href="mailto:${encodeURIComponent(c.who).replace(/%40/g,"@")}?subject=${encodeURIComponent("Re: "+c.subject)}">Reply</a>
    <a class="btn ghost" href="https://mail.google.com/mail/?authuser=${encodeURIComponent(M.status&&M.status.account||"")}#all/${esc(c.id)}" target="_blank" rel="noopener">Open in Gmail</a>`;
  function messages(c){
    const l=c.msgs,few=M.more.has(c.id)?l:l.slice(-4),firstNew=l.length-1;
    return `${few.length<l.length?`<button class="lnk" data-act="mlMore" data-id="${esc(c.id)}">Show ${plural(l.length-few.length,"earlier email")}</button>`:""}${few.map(m=>message(c,m,l.indexOf(m)===firstNew)).join("")}`}
  // On a quote or order
  function box(o){
    const L=forOrder(o);
    if(!L.length)return `<p class="hint" style="margin:0">${low(o.customer.email)?`No emails from ${esc(o.customer.email.trim())} yet. New ones appear here by themselves, usually within 10 minutes.`:"Add the customer's email address and their emails will appear here."}</p>`;
    return L.map(c=>`<div class="ml-c" data-conv="${esc(c.id)}"><h3>${esc(c.subject)}</h3>${messages(c)}
      <div class="ml-a">${links(c)}</div>${o===DRAFT?"":`${where(c).os.length>1?`<p class="hint" style="margin:10px 0 0">Also with ${where(c).os.filter(x=>x!==o).map(x=>`<button class="lnk" data-act="open" data-id="${esc(x.id)}">${esc(brief(x))}</button>`).join(", ")}</p>`:""}<details class="more"><summary>Add or change orders</summary>${linked(c,where(c),o)}</details>`}</div>`).join("")}
  const shows=o=>!!(M.status&&M.status.on)&&(forOrder(o).length>0||(isActive(o)&&!!low(o.customer.email)));
  function digest(o){const L=forOrder(o),u=L.filter(c=>c.unread).length,k=L.reduce((a,c)=>a+c.msgs.length,0);return[u?`${plural(u,"new email")}`:k?plural(k,"email"):"None yet",k>0&&isActive(o)]}
  const card=o=>forOrder(o).length?`<section class="card"><h2>Emails</h2><div data-mailbox="${esc(o.id)}">${box(o)}</div></section>`:"";

  // The Emails page
  function chip(c){const W=where(c);return W.os.length>1?`<span class="pill st-${W.o.status}">${W.os.slice(0,3).map(short).join(", ")}${W.os.length>3?` +${W.os.length-3}`:""}</span>`:W.o?`<span class="pill st-${W.o.status}">${short(W.o)} · ${STATUS[W.o.status]}</span>`:W.none?`<span class="pill ml-n">No order</span>`:W.ask.length?`<span class="pill ml-w">Which one?</span>`:`<span class="pill ml-w">${W.past?"Past customer":"New enquiry"}</span>`}
  function trouble(){const s=M.status;if(!s||!s.on)return "";
    return s.error?`<div class="banner"><span><b>The last Gmail check had a problem.</b> ${esc(s.error)}</span></div>`
      :late(s)?`<div class="banner"><span><b>Gmail hasn't checked in since ${esc(whenFull(s.last))}.</b> New emails may be missing here. They're still safe in Gmail.</span><button class="btn small ghost" data-act="mlSetup">Fix it</button></div>`:""}
  // Newest or oldest first, remembered on this device
  const KEY_SORT="lwOrders.mailsort.v1";let oldest=false;try{oldest=localStorage.getItem(KEY_SORT)==="old"}catch(_){}
  function page(){
    const s=M.status;if(view.mail&&conv(view.mail))return pageThread(conv(view.mail));view.mail=null;
    const head=`<div class="pagehead"><h1>Emails</h1></div>`;
    if(!s)return head+`<p class="muted">${esc(M.err||"Checking your emails…")}</p>`;
    if(!s.on&&!M.by.size)return head+`<div class="empty"><b>Customer emails, next to the work they're about</b>Connect Gmail once, and emails match themselves to your quotes and orders.<div style="margin-top:12px"><button class="btn" data-act="mlSetup">Set it up</button></div></div>`;
    const A=all().map(c=>({c,W:where(c)})),gone=c=>c.hidden||(c.dismissed&&!c.unread),pick=t=>A.filter(x=>!gone(x.c)&&t(x)).map(x=>x.c),un=x=>!x.W.o&&!x.W.none,with1=t=>x=>x.W.os.some(o=>isActive(o)&&t(o));
    // What's here: enquiries not matched yet, quotes and orders still on the go, and anything unread. The rest is on its order
    const isLive=x=>x.c.unread||un(x)||with1(()=>true)(x)||(x.W.none&&!x.c.filed),open=pick(isLive),filed=pick(x=>!isLive(x)),conf=pick(x=>!x.c.filed&&x.W.o),hid=A.filter(x=>x.c.hidden).map(x=>x.c),dis=A.filter(x=>x.c.dismissed&&!x.c.unread).map(x=>x.c);
    const F=[["all","Live",open],["new","Unread",pick(x=>x.c.unread)],["sort","To match",pick(un)],["quo","Quotes",pick(with1(isQ))],["ord","Orders",pick(with1(o=>!isQ(o)))],["conf","To confirm",conf],["done","Finished",filed],["dis","Dismissed",dis],["hid","Hidden",hid]],f=F.find(x=>x[0]===view.mf)||F[0],L=(oldest?[...f[2]].reverse():f[2]).slice(0,view.mn||60);
    const sort=`<div class="pagehead"><h1>Emails</h1>${f[2].length>1?`<button class="btn ghost small" data-act="mlSort" aria-label="Sorted by date, ${oldest?"oldest":"newest"} first. Tap to change">${oldest?"↑ Oldest first":"↓ Newest first"}</button>`:""}</div>`;
    return `${sort}${trouble()}<div class="chips" role="group" aria-label="Show">${F.filter(x=>f===x||(!["hid","done","dis"].includes(x[0])&&(x[0]!=="conf"||x[2].length))).map(([k,l,c])=>`<button class="chip" data-act="mlFilter" data-f="${k}" aria-pressed="${f[0]===k}">${l} <span>${c.length}</span></button>`).join("")}</div>
      ${L.length?`<div class="ml-list">${L.map(c=>`<div class="ml-row${c.unread?" new":""}"><button class="ml-go" data-act="mlOpen" data-id="${esc(c.id)}"><span class="top"><b>${esc(c.name)}</b><time>${esc(when(c.last.at))}</time></span><span class="sub">${esc(c.subject)}</span><span class="snip">${c.last.mine?"You: ":""}${esc(c.last.snip)}</span></button><span class="ml-rb">${chip(c)}${!c.filed&&!c.hidden&&where(c).o?`<button class="btn small" data-act="mlOk" data-id="${esc(c.id)}">Confirm</button>`:c.dismissed&&!c.unread?`<button class="btn small ghost" data-act="mlBackIn" data-id="${esc(c.id)}">Put back</button>`:!c.hidden&&!where(c).o&&!where(c).none?`<span class="ml-do"><button class="btn small ghost" data-act="mlDis" data-id="${esc(c.id)}">Dismiss</button>${where(c).ask.length?"":`<button class="btn small flame" data-act="mlQuote" data-id="${esc(c.id)}">Make a quote</button>`}</span>`:""}</span></div>`).join("")}</div>${f[2].length>L.length?`<button class="btn ghost" style="margin-top:12px" data-act="mlMoreRows">Show more</button>`:""}`
        :`<div class="empty"><b>${open.length?"Nothing here":A.length?"Nothing live":"No emails yet"}</b>${open.length?"Pick another filter.":A.length?"Emails for finished orders are on the orders themselves. New replies show here until you've read them.":s.last?`Give an enquiry the <strong>Live Enquiries</strong> label in Gmail and it appears here within 10 minutes.`:"Waiting for the first check from Gmail."}</div>`}
      ${filed.length||hid.length||dis.length?`<p class="ml-more">${[["done",filed.length,"for finished work"],["dis",dis.length,"dismissed"],["hid",hid.length,"hidden"]].filter(x=>x[1]&&f[0]!==x[0]).map(x=>`<button class="lnk" data-act="mlFilter" data-f="${x[0]}">Show ${x[1]} ${x[2]}</button>`).join("")}</p>`:""}`}
  function pageThread(c){return `<button class="back" data-act="mlBack">← Emails</button><div class="ml-page" id="mlThread" data-id="${esc(c.id)}">${thread(c)}</div>`}
  function thread(c){
    const W=where(c),first=(c.name.includes("@")?"":c.name.split(/\s+/)[0]);
    const pick=t=>`<div style="margin-top:12px"><label>${t}</label>${picker(c,W)}</div>`,quote=(cls="")=>`<button class="btn ${cls}" data-act="mlQuote" data-id="${esc(c.id)}">Make a quote</button>`;
    const match=c.hidden?`<p style="margin:0 0 10px">You hid this as not from a customer.</p><button class="btn ghost" data-act="mlShow" data-id="${esc(c.id)}">Put it back</button>`
      :c.dismissed?`<div class="ml-yes" style="margin:0;padding:0;border:0"><span><b>Dismissed.</b> It came to nothing. If they write again, it comes back by itself.</span><button class="btn" data-act="mlBackIn" data-id="${esc(c.id)}">Put it back</button></div>`
      :W.o?`${c.filed?"":`<div class="ml-yes"><span><b>Is this right?</b> ${W.os.some(isActive)?"It stays on this page until the work's finished.":"This order's finished, so it's kept there and not on this page."}</span><button class="btn" data-act="mlOk" data-id="${esc(c.id)}">Confirm</button></div>`}${linked(c,W)}<details class="more"><summary>Something new?</summary>${quote("ghost")}</details>`
      :W.none?`<p style="margin:0">Kept, but not about a quote or order.</p>${pick("Change to")}`
      :W.ask.length?`<p style="margin:0 0 10px"><b>Which is this about?</b> You can add more than one.</p><div class="ml-ask">${W.ask.length>1&&W.ask.length<=6?`<button class="btn" data-act="mlAll" data-id="${esc(c.id)}">${W.ask.length===2?"Both of these":`All ${W.ask.length} of these`}</button>`:""}${W.ask.slice(0,6).map(o=>`<button class="btn ghost" data-act="mlPick" data-id="${esc(c.id)}" data-o="${esc(o.id)}">${esc(label(o))}</button>`).join("")}</div><details class="more"><summary>None of these</summary>${picker(c,W)}<div style="margin-top:10px">${quote("ghost")}</div></details>`
      :`<p style="margin:0 0 10px"><b>${W.past?`${first?esc(first):"They"} ${first?"has":"have"} ordered before`:"New enquiry"}.</b> ${W.past?"Nothing is open for them now.":"This address isn't on a quote or order yet."}</p>${quote()}${pick("Or add it to one you've made")}`;
    return `<h1>${esc(c.subject)}</h1><p class="muted" style="margin:4px 0 14px;overflow-wrap:anywhere">${c.name!==c.who?esc(c.name)+" · ":""}${esc(c.who)}</p>
      <section class="card">${match}</section>
      <section class="card" data-conv="${esc(c.id)}">${messages(c)}<div class="ml-a">${links(c)}${c.hidden||c.dismissed||W.os.some(o=>isActive(o)&&!isQ(o))?"":`<button class="btn ghost" data-act="mlDis" data-id="${esc(c.id)}">Dismiss</button>`}${c.hidden?"":`<button class="btn ghost" data-act="mlHide" data-id="${esc(c.id)}">Not a customer</button>`}</div>${M.asks===c.id&&!c.dismissed?askDrop(c,W):""}</section>`}
  // Dismissing one with an open quote: the quote can go at the same time
  const openQ=c=>where(c).os.filter(o=>isActive(o)&&isQ(o));
  function askDrop(c,W){const Q=openQ(c),t=Q.map(qnum).join(" and ");return `<div class="draftbar" style="margin:14px 0 0;scroll-margin-bottom:90px" id="mlAsk"><span><strong>${esc(t)} ${Q.length===1?"is":"are"} still open.</strong> Close ${Q.length===1?"it":"them"} too?</span><span class="draftbtns"><button class="btn flame" data-act="mlDisQ" data-id="${esc(c.id)}">Dismiss, and ${Q.length===1?"quote":"quotes"} didn't go ahead</button><button class="btn ghost" data-act="mlDisE" data-id="${esc(c.id)}">Just the email</button></span></div>`}
  // On the Orders page
  function banner(){const k=unread().length;return k?`<div class="banner"><span><b>${plural(k,"new customer email")}</b></span><button class="btn small" data-act="mlUnread">Read</button></div>`:""}

  /* ---- Settings ---- */
  const setDigest=()=>{const s=M.status;return !s?"…":!s.on?"Not set up":!s.last?"Waiting for Gmail":s.error?"Had a problem":late(s)?"Stopped checking":`Checked ${ago(new Date(s.last).toISOString())}`};
  const setBad=()=>{const s=M.status;return !!(s&&s.on&&(s.error||late(s)))};
  const shopMail=()=>low({...DEFAULT_QUOTE,...(db.settings.quote||{})}.email);
  function steps(){return `<ol class="ml-steps"><li><button class="btn small" data-act="mlCopy">Copy the script</button></li>
      <li>Open <a class="extlink" style="margin:0" href="https://script.google.com/create?authuser=${encodeURIComponent(shopMail())}" target="_blank" rel="noopener">a new Google script ↗</a> . The account at the top right must be the Gmail your customers write to${shopMail()?`: <b style="overflow-wrap:anywhere">${esc(shopMail())}</b>`:""}. Switch if it isn't.</li>
      <li>Click in the big box and press <b>Ctrl + A</b>, then <b>Delete</b>, so it's completely empty. Paste yours in and press the <b>Save</b> icon. If you can still see <b>function myFunction</b>, empty it and paste again.</li>
      <li>Choose <b>setUp</b> in the list next to Debug, then press <b>Run</b>.</li>
      <li>Google asks for permission. Because it's your own script, it says it isn't verified: press <b>Advanced</b>, then <b>Go to Untitled project</b>, then allow it.</li></ol>
    <p class="hint" style="margin:0 0 10px">Google's page lists everything a Gmail script could do, including sending and deleting. This one only reads, and you can see all of it below.</p>
    <details class="more"><summary>See the script</summary><textarea readonly id="mlScript" style="min-height:220px;font-family:monospace;font-size:.76rem;white-space:pre;overflow:auto">${esc(M.script)}</textarea></details>
    <p class="syncline"><span class="dot"></span><span>Waiting for Gmail. This page changes by itself when it connects.</span></p>`}
  function settings(){
    const s=M.status;if(!s)return `<p class="muted" style="font-size:.9rem">${esc(M.err||"Checking…")}</p>`;
    const off=`<button class="btn ghost" data-act="mlOff">${M.arm==="off"?"Tap again to turn off":"Turn off"}</button>`,fresh=t=>`<button class="btn ${s.on?"ghost":""}" data-act="mlNew">${M.arm==="new"?"Tap again: the old script will stop":t}</button>`;
    if(M.script&&!s.last)return `<p class="hint" style="margin:0 0 12px">About 5 minutes, and easiest on your PC.</p>${steps()}${off}`;
    if(!s.on)return `<p class="hint" style="margin:0 0 12px">Shows customers' emails on their quotes and orders. A small script in your own Gmail sends over anything you label <b>Live Enquiries</b>, plus emails to and from people with an open or recently finished quote or order. Everything else in your inbox stays private. Do this on your PC if you can.</p>${fresh("Set up customer emails")}`;
    return `${s.last?`<div class="syncline"><span class="dot ${setBad()?"bad":"ok"}"></span><span>${s.account?`Connected to <strong>${esc(s.account)}</strong> · `:""}last checked ${ago(new Date(s.last).toISOString())}</span></div>`:`<div class="syncline"><span class="dot"></span><span>Waiting for Gmail to connect. If you've closed the script, make a new one.</span></div>`}
      ${s.last&&s.account&&shopMail()&&s.account!==shopMail()?`<p style="color:var(--warn);font-size:.9rem;margin:0 0 12px">That isn't your business address, ${esc(shopMail())}. If customers write to that one, make a new script and run it from that account.</p>`:""}
      ${s.error?`<p style="color:var(--warn);font-size:.9rem;margin:0 0 12px">${esc(s.error)}</p>`:""}
      ${setBad()?`<p class="hint" style="margin:0 0 12px">Open <a class="extlink" style="margin:0" href="https://script.google.com/home" target="_blank" rel="noopener">your Google scripts ↗</a>, choose the LW Orders one, and run <b>setUp</b> again. Google may ask you to allow it. If that doesn't work, make a new script.</p>`:`<p class="hint" style="margin:0 0 12px">New emails arrive within about 10 minutes. For a new enquiry, add the <b>Live Enquiries</b> label in Gmail. Once their address is on a quote or order, there's no need.</p>`}
      <div style="display:flex;gap:8px;flex-wrap:wrap">${fresh("Make a new script")}${off}</div>`}
  setInterval(()=>{if(M.status&&M.status.on&&!M.status.last&&view.page==="settings"&&document.visibilityState==="visible")load(true)},5000);

  /* ---- taps ---- */
  // Their first message, for the notes on a new quote. A website form has a phone number in it too
  async function asked(c){
    const m=c.msgs.find(x=>!x.mine);if(!m)return{phone:"",text:""};
    try{await Promise.race([bodies(c.id),new Promise(r=>setTimeout(r,4000))])}catch(_){}
    const b=M.body.get(c.id),t=split(b&&b.t[m.id]||m.snip)[0],form=/contact form/i.test(t),get=k=>(new RegExp("(?:^|\\n)\\s*"+k+":\\s*([\\s\\S]*?)(?=\\n\\s*(?:Country Code|Name|Email|Phone Number|Phone|Comment|Body):|$)","i").exec(t)||[])[1]?.trim()||"";
    const text=form&&(get("Comment")||get("Body"))||t;
    return{phone:form?(get("Phone Number")||get("Phone")).slice(0,30):"",text:`From their email on ${fmtShort(dayOf(m.at))}${form?"":`, "${bare(m.subject)}"`}:\n${text.slice(0,2000)}`}}
  const arm=k=>{if(M.arm===k){M.arm="";return true}M.arm=k;render();setTimeout(()=>{if(M.arm===k){M.arm="";if(view.page==="settings")safeRender()}},5000);return false};
  // Choosing for yourself confirms it. Taking the last order off puts it back on the Emails page
  const save1=(id,os,hidden=2,more={})=>change(id,{...more,ord:os.length?[...new Set(os.map(o=>o.id))].slice(0,20).join(","):"-",hidden});
  const names=os=>os.map(o=>isQ(o)?qnum(o):o.num).join(" and ");
  async function confirm1(id){const c=conv(id);if(!c)return;const os=where(c).os;if(!os.length)return;if(await save1(id,os,2,{seen:c.last.at})){toast(`Confirmed. It's with ${names(os)}`);if(view.mail===id)return go({page:"emails",mail:null})}draw()}
  async function drop1(id){const c=conv(id);if(!c||!await change(id,{hidden:3,seen:c.last.at}))return false;M.asks="";toast("Dismissed. It comes back if they reply.");if(view.mail===id)go({page:"emails",mail:null});else draw();return true}
  async function off1(id,ord){const c=conv(id);if(!c)return;const o=db.orders.find(x=>x.id===ord);const left=where(c).os.filter(x=>x.id!==ord);if(await save1(id,left,left.length?2:0))toast(`Taken off ${o?(isQ(o)?qnum(o):o.num):"that order"}`);draw()}
  async function put(id,ord){
    const c=conv(id),L=ord.split(",").map(x=>db.orders.find(y=>y.id===x)).filter(Boolean),o=L[0];if(!c||(!o&&ord!=="-"))return;
    if(o){const was=where(c).os;for(const o of L)if(!low(o.customer.email)){o.customer.email=c.who;addLog(o,"Email address added from their email");save()}   // so their next email finds it too
      if(await save1(id,[...was,...L]))toast(`${was.length?"Also":"Now"} with ${names(L)}`)}
    else if(await save1(id,[]))toast("Kept without an order");
    draw()}
  async function act(a,b){
    const id=b.dataset.id;
    switch(a){
      case "mlOpen":M.asks="";go({page:"emails",mail:id});break;
      case "mlBack":M.asks="";go({page:"emails",mail:null});break;
      case "mlUnread":{const u=unread();go({page:"emails",mail:u.length===1?u[0].id:null,mf:"new"});break}
      case "mlFilter":view.mf=b.dataset.f;view.mn=60;render();break;
      case "mlSort":oldest=!oldest;try{localStorage.setItem(KEY_SORT,oldest?"old":"new")}catch(_){}view.mn=60;render();break;
      case "mlMoreRows":view.mn=(view.mn||60)+60;render();break;
      case "mlMore":M.more.add(id);boxes();break;
      case "mlPick":put(id,b.dataset.o);break;
      case "mlAll":{const c=conv(id);if(c)put(id,(where(c).ask||[]).map(o=>o.id).join(","));break}
      case "mlOk":confirm1(id);break;
      case "mlOff1":off1(id,b.dataset.o);break;
      case "mlDis":{const c=conv(id);if(!c)break;if(openQ(c).length){M.asks=id;if(view.page!=="emails"||view.mail!==id)go({page:"emails",mail:id});else boxes();document.getElementById("mlAsk")?.scrollIntoView({block:"nearest"});break}drop1(id);break}
      case "mlDisE":drop1(id);break;
      case "mlDisQ":{const c=conv(id);if(!c)break;const Q=openQ(c);if(await drop1(id)){Q.forEach(o=>{o.status="cancelled";if(!o.completed)o.completed=today();addLog(o,"Status: "+STATUS.cancelled+". No answer to the emails")});save();draw();toast(`Dismissed, and ${Q.map(qnum).join(" and ")} marked as didn't go ahead`)}break}
      case "mlBackIn":{const c=conv(id);if(c&&await change(id,{hidden:backTo(c)})){toast("Back on the list");settle();draw()}break}
      case "mlHide":if(await change(id,{hidden:1})){toast("Hidden. It's still in Gmail.");go({page:"emails",mail:null})}break;
      case "mlShow":if(await change(id,{hidden:0})){toast("Back in your emails");settle();draw()}break;
      case "mlSetup":SET_OPEN.add("mail");go({page:"settings",from:""});document.querySelector('[data-set="mail"]')?.scrollIntoView({block:"start"});break;
      case "mlQuote":{const c=conv(id);if(!c)break;
        if(DRAFT){toast("Finish or discard the quote you've started first");go({page:"order",id:DRAFT.id,tab:"info",from:"quotes",ci:-1});break}
        const past=owned(c.who).sort((x,y)=>(y.created||"").localeCompare(x.created||""))[0];
        const F=await asked(c);if(DRAFT)break;
        DRAFT=newOrder();DRAFT.status="enquiry";Object.assign(DRAFT.customer,{name:past&&past.customer.name||(c.name.includes("@")?"":c.name),email:c.who,phone:past&&past.customer.phone||"",address:past&&past.customer.address||"",source:past?"Repeat customer":"Email"});
        if(!DRAFT.customer.phone)DRAFT.customer.phone=F.phone;DRAFT.notes=F.text;
        M.draft=id;go({page:"order",id:DRAFT.id,tab:"info",from:"quotes",ci:-1});break}
      case "mlNew":if(M.status&&M.status.on&&!arm("new"))break;
        try{M.script=await lwMailbox.script();M.status={...M.status,on:true,last:0,error:""}}catch(e){toast(e&&e.message||"Couldn't make the script. Try again shortly.")}render();break;
      case "mlOff":if(!arm("off"))break;
        try{await lwMailbox.off();M.script="";M.status={...M.status,on:false,last:0,error:""};toast("Customer emails are off. You can delete the script at script.google.com.")}catch(e){toast(e&&e.message||"Couldn't turn it off. Try again shortly.")}render();break;
      case "mlCopy":{const back=()=>{const t=document.getElementById("mlScript");t.closest("details").open=true;t.select();toast("Copy the highlighted script")};
        try{navigator.clipboard.writeText(M.script).then(()=>toast("Script copied"),back)}catch(_){back()}break}
    }}
  document.addEventListener("change",e=>{const id=e.target.dataset&&e.target.dataset.mlto;if(id){const v=e.target.value;e.target.blur();put(id,v)}else if(e.target.id==="f-customer.email")settle().then(()=>{boxes();foldSync()})});
  document.addEventListener("toggle",e=>{if(e.target.dataset&&e.target.dataset.fold==="emails"&&e.target.open)look()},true);
  setInterval(()=>{if(document.visibilityState==="visible")load()},60000);
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){load();if(db)look()}});

  return{load,look,settle,page,box,card,shows,digest,banner,settings,setDigest,setBad,act,unread:()=>unread().length,
    back:()=>{if(view.page==="emails"&&view.mail){go({page:"emails",mail:null});return true}return false},
    made:o=>{const id=M.draft;M.draft=null;const c=id&&conv(id);if(c)save1(id,[...where(c).os.filter(x=>x!==o),o]).then(draw)},dropped:()=>{M.draft=null},
    _:{M,guess,where,conv,split,asked}}
})();
