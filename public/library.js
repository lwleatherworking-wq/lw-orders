"use strict";
/* ---------- Your own templates: files you already have, each linked to the SKUs it makes ----------
   Loaded before app.js and shares its helpers. Orders are matched by SKU, so a template links to past and new orders alike. */
const lwLib=(()=>{
  let rows=null,err="",at=0,D=null;   // D: the window that's open
  const KIND=/\.(lbrn2?|svg|dxf|pdf|ai)$/i,LBF=/\.lbrn2?$/i,key=s=>String(s||"").trim().toUpperCase(),plural=(k,w)=>`${k} ${w}${k===1?"":"s"}`;
  const live=()=>(rows||[]).filter(t=>!t.gone),byId=id=>(rows||[]).find(t=>t.id===id);
  const forSku=s=>{const k=key(s);return k?live().filter(t=>t.info.skus.some(x=>key(x)===k)):[]};
  const mb=b=>b>=1e6?(b/1e6).toFixed(1)+" MB":Math.max(1,Math.round(b/1e3))+" KB";

  async function load(force){
    if(!force&&Date.now()-at<60000)return;at=Date.now();
    try{const l=await lwLibrary.list(),had=JSON.stringify(rows);rows=l;err="";sharpen();if(JSON.stringify(l)===had)return}
    catch(e){at=0;if(rows)return;err=e.code==="offline"?"No internet connection, so your templates can't be shown.":"Couldn't load your templates. Try again shortly."}
    panel();if(db&&["order","running","active"].includes(view.page))safeRender()}

  /* Templates saved on orders before the full drawing was kept have only an outline. Where the same LightBurn file is in your
     templates library, rebuild the full drawing from it. Runs once a session, in the background, a few files at a time */
  let sharpened=false;
  async function sharpen(){
    if(sharpened||!rows||typeof lwLibrary==="undefined")return;if(!db||P.mode==="loading"){setTimeout(sharpen,2000);return}sharpened=true;
    const stem=s=>key(String(s||"").replace(/\.[a-z0-9]+$/i,"")),libs=live().filter(t=>LBF.test(t.file)),find=n=>libs.find(t=>stem(t.name)===stem(n)||stem(t.file)===stem(n));
    const jobs=[];
    for(const o of db.orders)for(const c of[o.costing,...(o.extras||[]).map(x=>x.costing)]){if(!c)continue;
      if(c.prev&&c.prev.d&&!c.prev.hd&&c.lbFile){const t=find(c.lbFile);if(t)jobs.push([c.prev,t])}
      for(const x of c.prevs||[])if(x.prev&&x.prev.d&&!x.prev.hd){const t=find(x.file||x.name);if(t)jobs.push([x.prev,t])}}
    if(!jobs.length)return;
    const got=new Map();let n=0;
    const d0=db;for(const[p,t]of jobs.slice(0,40)){try{if(!got.has(t.id))got.set(t.id,detail(LB.read(await(await lwLibrary.file(t.id)).text())));const hd=got.get(t.id);if(hd){p.hd=hd;if(!p.mm)p.mm=[hd.w,hd.h];n++}}catch(e){console.warn("sharpen",t.name,e)}}
    if(db!==d0){sharpened=false;setTimeout(sharpen,1000);return}
    if(n){saveNow();if(["order","running","active"].includes(view.page))safeRender();toast(`Full drawings added to ${n} template${n===1?"":"s"} on your orders`)}}

  /* ---- reading a file ---- */
  const startOn=data=>{const on=new Set(data.layers.filter(l=>!/scan|image|tool/i.test(l.type)).map(l=>l.index));if(!on.size)data.layers.forEach(l=>on.add(l.index));return on};
  // Drops points that sit within tol of the line between their neighbours
  function thin(p,tol){
    if(!tol||p.length<4)return p;const keep=new Set([0,p.length-1]),todo=[[0,p.length-1]];
    while(todo.length){const[a,b]=todo.pop(),A=p[a],dx=p[b][0]-A[0],dy=p[b][1]-A[1],L=dx*dx+dy*dy;let far=tol,at=-1;
      for(let i=a+1;i<b;i++){const t=L?Math.max(0,Math.min(1,((p[i][0]-A[0])*dx+(p[i][1]-A[1])*dy)/L)):0,e=Math.hypot(p[i][0]-A[0]-t*dx,p[i][1]-A[1]-t*dy);if(e>far){far=e;at=i}}
      if(at>0){keep.add(at);todo.push([a,at],[at,b])}}
    return p.filter((_,i)=>keep.has(i))}
  // A small drawing to recognise it by: the pieces first, then stitching and the rest while there's room
  function look(data){
    const on=startOn(data),pieces=LB.pieces(data,on).pieces,ft=LB.rows(pieces,"rect").reduce((a,r)=>a+r.L*r.W*r.no,0)/SQCM,all=data.shapes.filter(s=>on.has(s.layer)&&s.pts.length>1);
    if(!all.length)return{ft:0,pcs:0,prev:null};
    const bb=LB.bbox(all.flatMap(s=>s.pts)),w=bb[2]-bb[0],h=bb[3]-bb[1];if(!(w>0&&h>0))return{ft,pcs:pieces.length,prev:null};
    const f=1000/Math.max(w,h),path=(p,z)=>{const q=[];thin(p.map(a=>[(a[0]-bb[0])*f,(bb[3]-a[1])*f]),tol).forEach(a=>{const s=Math.round(a[0])+" "+Math.round(a[1]);if(s!==q[q.length-1])q.push(s)});return q.length>1?"M"+q.join("L")+(z?"Z":""):""};
    // Very detailed outlines are drawn with fewer points, so every piece fits instead of being left out
    let tol=0;for(const t of[0,1,2,4,8,16]){tol=t;if(pieces.reduce((a,p)=>a+path(p.pts,1).length,0)<12000)break}
    let d="";for(const s of [...pieces.map(p=>path(p.pts,1)),...all.map(s=>path(s.pts,s.closed)).sort((a,b)=>b.length-a.length)])if(d.length+s.length<13500&&!d.includes(s))d+=s;
    return{ft,pcs:pieces.length,prev:{w:Math.ceil(w*f),h:Math.ceil(h*f),d,mm:[Math.round(w*10)/10,Math.round(h*10)/10]}}}
  // The full drawing in millimetres, layer by layer, for the detailed view. Kept with the order, so it's thinned to stay a sensible size
  function detail(data){
    const on=startOn(data),all=data.shapes.filter(s=>on.has(s.layer)&&s.pts.length>1);if(!all.length)return null;
    const bb=LB.bbox(all.flatMap(s=>s.pts)),w=bb[2]-bb[0],h=bb[3]-bb[1];if(!(w>0&&h>0))return null;
    const by=new Map();for(const s of all){if(!by.has(s.layer))by.set(s.layer,[]);by.get(s.layer).push(s)}
    const r=v=>Math.round(v*100)/100,mk=tol=>[...by].sort((a,b)=>a[0]-b[0]).map(([i,L])=>({i,n:((data.layers||[]).find(l=>l.index===i)||{}).name||"Layer "+i,d:L.map(s=>{const q=[];
      thin(s.pts.map(a=>[a[0]-bb[0],bb[3]-a[1]]),tol).forEach(a=>{const k=r(a[0])+" "+r(a[1]);if(k!==q[q.length-1])q.push(k)});return q.length>1?"M"+q.join("L")+(s.closed?"Z":""):""}).join("")}));
    for(const tol of[.01,.03,.06,.12,.25,.5]){const ls=mk(tol);if(ls.reduce((a,l)=>a+l.d.length,0)<200000)return{w:r(w),h:r(h),ls}}
    return null}
  // What the detailed view shows: the full drawing when there is one, else the small outline scaled to millimetres
  const sight=p=>p&&p.hd?p.hd:p&&p.d?{w:p.w,h:p.h,k:p.mm?p.mm[0]/p.w:0,rough:true,ls:[{i:0,n:"Outline",d:p.d}]}:null;
  const fromLib=id=>async()=>detail(LB.read(await(await lwLibrary.file(id)).text()));
  const libFor=c=>c&&c.lbFile&&(c.libs||[]).map(byId).find(t=>t&&t.name===c.lbFile&&LBF.test(t.file));
  // Any [data-tvo] button opens the detailed view: "own" an imported file on an order, "tp" one from your templates, "lib" a template in the library
  document.addEventListener("click",e=>{const b=e.target.closest("[data-tvo]");if(!b||typeof lwView==="undefined")return;e.preventDefault();e.stopPropagation();
    const k=b.dataset.tvo;if(k==="lib"){const t=byId(b.dataset.id);if(t)lwView.open({title:t.name,get:fromLib(t.id)});return}
    const o=db.orders.find(x=>x.id===b.dataset.ord)||cur(),w=b.dataset.w;if(!o)return;
    if(k==="own"){const t=ownAt(o,w)[+b.dataset.j];if(t)lwView.open({title:t.name,get:async()=>sight(t.info.prev)});return}
    const c=costOf(o,w),lib=libFor(c);if(!c)return;lwView.open({title:c.lbFile||"Template",get:lib&&!(c.prev&&c.prev.hd)?fromLib(lib.id):async()=>sight(c.prev)})},true);
  // The full drawing where there is one, in its LightBurn layer colours; else the old outline
  const HDC=["#2a2521","#1e4fa8","#a3260f","#0f7a3a"],drawHd=h=>{const m=Math.max(h.w,h.h)*.02;return `<svg viewBox="${-m} ${-m} ${h.w+2*m} ${h.h+2*m}" aria-hidden="true">${h.ls.map(l=>`<path class="hdl" style="stroke:${HDC[l.i]||"#5b3a63"}" d="${esc(l.d)}"/>`).join("")}</svg>`};
  const draw=t=>t.info.prev&&t.info.prev.hd?drawHd(t.info.prev.hd):t.info.prev&&t.info.prev.d?`<svg viewBox="-12 -12 ${t.info.prev.w+24} ${t.info.prev.h+24}" aria-hidden="true"><path d="${esc(t.info.prev.d)}"/></svg>`:`<b>${esc((t.file.split(".").pop()||"").toUpperCase())}</b>`;
  const about=t=>[t.info.ft?fmtFt(t.info.ft):"",t.info.pcs?plural(t.info.pcs,"piece"):""].filter(Boolean).join(" · ")||t.file;

  /* ---- SKUs you sell: from the shop's stock list, plus any seen on orders ---- */
  function catalog(){
    const by=new Map(),add=(sku,p,t)=>{const k=key(sku);if(k&&!/["<>\n]/.test(k)&&k.length<=60&&!by.has(k))by.set(k,{sku:String(sku).trim(),p:p||"",t:t||""})};
    if(STOCK)[...STOCK.v,...(STOCK.u||[])].forEach(x=>add(x.sku,x.p,x.t));
    db.orders.forEach(o=>((o.shopify&&o.shopify.items)||[]).forEach(i=>add(i.sku,i.title,i.variant)));
    return[...by.values()]}
  const nameOf=s=>{const x=catalog().find(c=>key(c.sku)===key(s));return x?[x.p,x.t].filter(Boolean).join(", "):""};
  // SKUs written in the file's name, e.g. "WAL-VEN v3.lbrn2" or "BRC-VIK.lbrn2" for every size
  function guess(file){
    const f="-"+file.replace(KIND,"").toUpperCase().replace(/[^A-Z0-9]+/g,"-")+"-",all=catalog(),norm=s=>key(s).replace(/[^A-Z0-9]+/g,"-");
    const hit=all.filter(x=>f.includes("-"+norm(x.sku)+"-"));if(hit.length)return hit.map(x=>x.sku);
    const m=f.match(/[A-Z]{3}(-[A-Z0-9]+)+/g)||[];for(const c of m){const p=c.split("-").filter(Boolean);while(p.length>1){const s=all.filter(x=>norm(x.sku).startsWith(p.join("-")+"-"));if(s.length)return s.map(x=>x.sku);p.pop();if(p.length<2)break}}
    return[]}
  // Everything on sale, by product, and whether its SKUs have a template
  function products(){
    const m=new Map(),have=new Set(live().flatMap(t=>t.info.skus.map(key)));
    if(STOCK)[...STOCK.v,...(STOCK.u||[])].forEach(x=>{const o=m.get(x.p)||{p:x.p,img:"",V:new Map()};o.img=o.img||picOk(x.img);if(key(x.sku))o.V.has(key(x.sku))||o.V.set(key(x.sku),{sku:x.sku.trim(),t:x.t});m.set(x.p,o)});
    const skip=(db.settings&&db.settings.tplSkip)||{};
    return[...m.values()].map(o=>{const V=[...o.V.values()],K=V.map(v=>key(v.sku)),said=[...K,o.p].map(k=>skip[k]).find(x=>x!=null);
      return{...o,V,left:V.filter(v=>!have.has(key(v.sku))),dir:autoDir(K,o.p),off:said==null?K.some(k=>/^MER-/.test(k)):said}})
      .map(o=>({...o,state:o.V.length&&!o.left.length?"done":o.off?"off":o.left.length<o.V.length?"part":"none"}))}
  function skipIt(p,v){const x=products().find(o=>o.p===p);if(!x)return;const s={...(db.settings.tplSkip||{})};[...x.V.map(o=>key(o.sku)),p].forEach(k=>delete s[k]);s[x.V.length?key(x.V[0].sku):p]=v;db.settings.tplSkip=s;saveNow();panel()}
  // The shop's product list, fetched if this device hasn't got a recent one
  let asked=0;
  function shop(then){if(STOCK&&STOCK.u&&Date.now()-new Date(STOCK.at)<12*36e5)return;if(Date.now()-asked<120000)return;
    if(!RS.busy){asked=Date.now();loadStock(false).then(()=>{panel();then&&then()})}}

  /* ---- folders, the same as the sections in the shop. Filed by SKU unless you choose one ---- */
  const DIRS=[["Wallets & Card Holders",/^WAL-/,/wallet|card ?holder|bifold|trifold|money ?clip|purse/],["Sunglasses Cases",/^SGC-/,/sunglass|glasses/],["Bags",/^BAG-/,/\bbag|tote|satchel|dopp/],["Belts",/^BLT-/,/\bbelt\b(?! (key|clip|loop))/],
    ["Bracelets",/^BRC-/,/bracelet|cuff|bangle/],["Key Chains",/^KEY-(?!CSH)/,/key ?(chain|ring|fob|clip)/],["Jewellery",/^(EAR|NEC)-/,/earring|necklace|pendant/],["Cases & Covers",/^(EDC-|CAS-(?!PAS))/,/holster|pouch|\bcase|cover|sheath/],
    ["Slate Coasters",/^COA-/,/coaster/],["Firefighter Essentials",/^(FFE-|DAC-|KEY-CSH)/,/alerter|fire/],["Home Essentials",/^HME-/,/valet|tray|sign/],["Office Essentials",/^(OFF-|LGT-|CAS-PAS)/,/\bpen\b|passport|\bid\b|lanyard|luggage/],["Pet Essentials",/^PET-/,/\bdog\b|collar|\blead\b/],["Leatherworking Tools",/^TLS-/,/$^/],["Merchandise",/^MER-/,/$^/]];
  const OFFICE=/passport|\bid\b|lanyard|luggage|\bpen\b/;
  function autoDir(skus,name){
    for(const s of skus){const d=DIRS.find(x=>x[1].test(key(s)));if(d)return d[0]}
    const w=String(name||"").toLowerCase().replace(/[_-]/g," ");if(!/sunglass/.test(w)&&OFFICE.test(w))return"Office Essentials";
    if(/alerter/.test(w))return"Firefighter Essentials";
    return(DIRS.find(x=>x[2].test(w))||["Other"])[0]}
  const dirOf=t=>t.info.dir||autoDir(t.info.skus,t.name);
  const dirNames=extra=>[...new Set([...DIRS.map(d=>d[0]),...live().map(dirOf).filter(x=>x!=="Other").sort(),...(extra||[]),"Other"])];
  const byDir=L=>{const m=new Map();L.forEach(t=>{const d=dirOf(t);m.has(d)?m.get(d).push(t):m.set(d,[t])});return dirNames().filter(d=>m.has(d)).map(d=>[d,m.get(d)])};
  let sel="";   // the folder that's open
  const dirOpts=d=>{const now=d.dir||autoDir(d.skus,d.name);return dirNames(D.list.map(x=>x.dir).filter(Boolean)).map(x=>`<option value="${esc(x)}" ${x===now?"selected":""}>${esc(x)}</option>`).join("")+`<option value="+">New folder…</option>`};
  const dirPaint=i=>{const p=part(i,"libdir"),d=D.list[i];if(p&&!d.newDir)p.innerHTML=dirOpts(d)};

  /* ---- list on the Templates page ---- */
  const el=document.createElement("div");el.slot="library";el.className="lib";
  let show="";   // "miss" or "done" while that list of products is open
  function counter(A){
    if(!STOCK)return`<p class="hint">${RS.err?esc(RS.err):"Counting your products…"}</p>`;
    const on=A.filter(x=>x.state!=="off"),done=on.filter(x=>x.state==="done").length,miss=on.length-done,sk=on.reduce((a,x)=>a+x.V.length,0),left=on.reduce((a,x)=>a+x.left.length,0),part=on.filter(x=>x.state==="part").length;
    if(!on.length)return"";
    return`<div class="libcount"><button data-lib2="done" aria-pressed="${show==="done"}"><b>${done}</b><span>${done===1?"product has":"products have"} a template</span></button><button data-lib2="miss" aria-pressed="${show==="miss"}"><b class="${miss?"owe":""}">${miss}</b><span>${miss===1?"product is":"products are"} missing one</span></button></div>
      <div class="libbar" role="img" aria-label="${done} of ${on.length} products have a template"><i style="width:${(done/on.length*100).toFixed(1)}%"></i></div>
      <p class="hint libsub">${sk-left} of ${plural(sk,"SKU")} linked${part?`. ${plural(part,"missing product")} ${part===1?"has":"have"} some sizes or colours linked but not all`:""}.</p>`}
  const thumb=x=>x.img?`<img class="libimg" alt="" loading="lazy" src="${esc(picAt(x.img,120))}">`:`<span class="libimg"></span>`;
  function listing(A){
    const want=show==="miss"?["part","none"]:["done"],R=A.filter(x=>want.includes(x.state)),off=show==="miss"?A.filter(x=>x.state==="off"):[],m=new Map();
    R.forEach(x=>m.has(x.dir)?m.get(x.dir).push(x):m.set(x.dir,[x]));
    const row=x=>{const T=[...new Map(x.V.flatMap(v=>forSku(v.sku)).map(t=>[t.id,t])).values()],k=x.state==="done"?x.V:x.left;
      return`<li>${thumb(x)}<span>${esc(x.p)}<small>${!x.V.length?"No SKU in Shopify. Add one there first.":(x.state==="part"?`Still missing ${x.left.length} of ${x.V.length}: `:"")+esc(k.slice(0,4).map(v=>v.sku).join(", "))+(k.length>4?` and ${k.length-4} more`:"")}</small></span><span class="libdo">${x.state==="off"?`<button class="btn ghost small" data-lib2="need" data-p="${esc(x.p)}">It does need one</button>`:x.state==="done"?T.slice(0,3).map(t=>`<button class="btn ghost small" data-act="libOpen" data-id="${t.id}">${T.length>1?esc(t.name):"See template"}</button>`).join(""):`${!x.V.length?"":x.state==="part"&&T.length===1?`<button class="btn small" data-lib2="rest" data-p="${esc(x.p)}" data-id="${T[0].id}">Link the rest</button>`:`<button class="btn small" data-lib2="add" data-p="${esc(x.p)}">Add template</button>`}<button class="btn ghost small" data-lib2="skip" data-p="${esc(x.p)}">Not needed</button>`}</span></li>`};
    return`<div class="libat"><button class="btn ghost small" data-lib2="up">← All folders</button><b>${show==="miss"?"Missing a template":"Has a template"}</b></div>
      ${R.length?dirNames().filter(d=>m.has(d)).map(d=>`<h4>${esc(d)} <small>${m.get(d).length}</small></h4><ul class="libprod">${m.get(d).map(row).join("")}</ul>`).join(""):`<p class="hint">${show==="miss"?"Nothing missing. Every product has a template.":"None yet."}</p>`}
      ${off.length?`<details class="libgone" ${offOpen?"open":""}><summary>Marked as not needing one (${off.length})</summary><ul class="libprod">${off.map(row).join("")}</ul></details>`:""}`}
  let offOpen=false;el.addEventListener("toggle",e=>{if(show==="miss"&&e.target.contains(e.target.querySelector("[data-lib2=need]")))offOpen=e.target.open},true);
  // The shop's photo of what a template makes. The template's own drawing sits behind it, for when there's no photo or it won't load
  function photos(){const m=new Map(),add=(s,u)=>{const k=key(s);if(k&&picOk(u)&&!m.has(k))m.set(k,u)};
    if(STOCK)[...STOCK.v,...(STOCK.u||[])].forEach(x=>add(x.sku,x.img));db.orders.forEach(o=>((o.shopify&&o.shopify.items)||[]).forEach(i=>add(i.sku,i.img)));return m}
  el.addEventListener("error",e=>{if(e.target.matches(".libpic>img"))e.target.remove()},true);
  // Its picture and name for the To make list. null: deleted. undefined: not loaded yet
  function face(id){if(!rows)return;const t=byId(id);if(!t||t.gone)return null;const M=db?photos():new Map(),s=t.info.skus.find(x=>M.has(key(x)));
    return{name:t.name,sub:[dirOf(t),t.info.skus[0]].filter(Boolean).join(" · "),pic:(s?`<img alt="" loading="lazy" src="${esc(picAt(M.get(key(s)),120))}">`:"")+draw(t)}}
  function panel(){
    lwMarks.paint();
    const M=db?photos():new Map(),shot=t=>{const s=t.info.skus.find(x=>M.has(key(x)));return s?`<img alt="" loading="lazy" src="${esc(picAt(M.get(key(s)),300))}">`:""};
    const L=live(),gone=(rows||[]).filter(t=>t.gone),q=(el.querySelector("#libQ")?.value||"").trim().toLowerCase(),focus=document.activeElement?.id==="libQ";
    const S=L.filter(t=>!q||[t.name,t.file,dirOf(t),...t.info.skus].join(" ").toLowerCase().includes(q));
    const A=products(),dirs=byDir(L),here=sel&&dirs.find(x=>x[0]===sel);if(!here&&rows)sel="";
    const cover=T=>{const s=T.find(shot),x=T.find(y=>y.info.prev);return(s?shot(s):"")+(x?draw(x):`<svg class="dirpic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.700l2 2.500h8.300A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18z"/></svg>`)};
    const grid=T=>`<div class="libgrid">${T.map(t=>`<button class="libtile libgo" data-act="libOpen" data-id="${t.id}"><span class="libpic">${shot(t)}${draw(t)}</span><b>${esc(t.name)}</b><small>${t.info.skus.length?esc(t.info.skus[0])+(t.info.skus.length>1?` +${t.info.skus.length-1}`:""):`<span class="owe">No SKU yet</span>`}</small></button>`).join("")}</div>`;
    el.innerHTML=`<div class="libtop"><button class="btn" data-act="libAdd">Upload templates</button>${L.length>7?`<input type="search" id="libQ" aria-label="Search your templates" placeholder="Search name or SKU" value="${esc(q)}">`:""}</div>
      ${rows&&!err&&!q?counter(A):""}
      ${err?`<p class="hint">${esc(err)}</p>`:!rows?`<p class="hint">Loading your templates…</p>`:show&&!q&&STOCK?listing(A):L.length?(S.length?q?grid(S):here?`<div class="libat"><button class="btn ghost small" data-lib2="up">← All folders</button><b>${esc(sel)}</b></div>${grid(here[1])}`:`<div class="libgrid">${dirs.map(([d,T])=>`<button class="libtile" data-lib2="dir" data-dir="${esc(d)}"><span class="libpic">${cover(T)}</span><b>${esc(d)}</b><small>${plural(T.length,"template")}</small></button>`).join("")}</div>`:`<p class="hint">Nothing matches that.</p>`):`<p class="hint">Upload the LightBurn files you already cut from and link each one to its SKU. When an order comes in with that SKU, the template shows on it. SVG, DXF, PDF and AI files can be kept too.</p>`}
      ${gone.length?`<details class="libgone"><summary>Deleted in the last 30 days (${gone.length})</summary><ul class="bk">${gone.map(t=>`<li><span>${esc(t.name)}<small>${esc(t.info.skus.join(", ")||t.file)}</small></span><button class="btn ghost small" data-act="libBack" data-id="${t.id}">Put back</button></li>`).join("")}</ul></details>`:""}`;
    if(focus){const i=el.querySelector("#libQ");i?.focus();i?.setSelectionRange(99,99)}
    window.lwTemplates?.libCount?.(rows?L.length:null,STOCK?A.filter(x=>x.state==="part"||x.state==="none").length:0)}
  const up=()=>{if(show){show="";panel();return true}if(!sel)return false;const was=sel;sel="";panel();[...el.querySelectorAll("[data-dir]")].find(b=>b.dataset.dir===was)?.focus({preventScroll:true});return true};
  el.addEventListener("click",e=>{const b=e.target.closest("[data-lib2]");if(!b)return;const k=b.dataset.lib2,x=b.dataset.p!=null&&products().find(o=>o.p===b.dataset.p);if(k==="up")return up();
    if(k==="miss"||k==="done"){show=show===k?"":k;sel="";return panel()}
    if(k==="skip"||k==="need")return skipIt(b.dataset.p,k==="skip");
    if(k==="add"&&x)return choose(0,x.left.map(v=>v.sku));
    if(k==="rest"&&x){edit(byId(b.dataset.id));const d=D.list[0];x.left.forEach(v=>d.skus.push(v.sku));D.dirty=true;return skuPaint(0)}
    sel=b.dataset.dir;panel();el.querySelector("[data-lib2=up]")?.focus({preventScroll:true});if(el.getBoundingClientRect().top<60)el.scrollIntoView({block:"start"})});
  el.addEventListener("input",e=>{if(e.target.id==="libQ")panel()});

  /* ---- the window: one template to look at, or files to name and link ---- */
  const pick=document.createElement("input");pick.type="file";pick.hidden=true;pick.id="libFile";document.body.append(pick);
  let preset=null;
  const choose=(swap,skus)=>{preset=skus||null;pick.multiple=!swap;pick.removeAttribute("accept");pick.dataset.swap=swap||"";pick.click()};
  // A LightBurn file whose name lost or changed its ending on the way (a download, a cloud drive, "(1)" added, .txt or .xml added): tell it by what's inside
  async function named(f){if(KIND.test(f.name)&&!/\.(txt|xml)$/i.test(f.name))return f;
    let head="";try{head=await f.slice(0,4096).text()}catch(_){}
    if(/<LightBurnProject/i.test(head)){const n=f.name.replace(/\.(txt|xml)$/i,"").replace(/\s*\(\d+\)$/,"").replace(/\.lbrn2?\s*\(\d+\)$/i,"").replace(/\.lbrn2?$/i,"")+".lbrn2";return new File([f],n,{type:"application/xml",lastModified:f.lastModified})}
    if(/^\s*<\?xml[\s\S]*<svg|^\s*<svg/i.test(head))return new File([f],f.name.replace(/\.(txt|xml)$/i,"")+".svg",{type:"image/svg+xml"});
    if(/^%PDF/.test(head))return new File([f],f.name+".pdf",{type:"application/pdf"});
    return f}
  async function readFile(f){
    if(!KIND.test(f.name))throw new Error(`${f.name} isn't a LightBurn, SVG, DXF, PDF or AI file. If it is a LightBurn file, open it in LightBurn and use File, Save As to save it again as .lbrn2.`);
    if(f.size>12e6)throw new Error(`${f.name} is too large to keep (${mb(f.size)}).`);
    if(!f.size)throw new Error(`${f.name} is empty.`);
    if(!LBF.test(f.name))return{ft:0,pcs:0,prev:null};
    try{return look(LB.read(await f.text()))}catch{throw new Error(`${f.name} couldn't be read as a LightBurn file. Open it in LightBurn, save it again and try once more.`)}}
  pick.addEventListener("change",async()=>{
    const F=await Promise.all([...pick.files].map(named)),swap=pick.dataset.swap;pick.value="";if(!F.length)return;
    if(swap){const d=D&&D.list&&D.list[+swap-1];if(!d)return;try{const i=await readFile(F[0]);d.up=F[0];d.file=F[0].name;d.info=i;D.dirty=true;paint()}catch(e){toast(e.message)}return}
    shop(()=>{if(D&&D.list){D.list.forEach((d,i)=>{if(!d.touched){d.skus=guess(d.file);d.auto=d.skus.length>0}skuPaint(i)})}});
    const list=[],bad=[],given=preset;preset=null;
    for(const f of F.slice(0,40)){try{const info=await readFile(f),skus=given?[...given]:guess(f.name);list.push({id:"l"+Date.now().toString(36)+Math.random().toString(36).slice(2,8),name:f.name.replace(KIND,"").replace(/_/g," ").trim().slice(0,60)||"Template",file:f.name,up:f,info,skus,dir:"",auto:!given&&skus.length>0,touched:!!given,q:""})}catch(e){bad.push(e.message)}}
    if(F.length>40)bad.push("Only the first 40 files were taken. Upload the rest after these.");
    D={list,bad,dirty:true,add:true};paint()});
  const edit=t=>{D={list:[{id:t.id,name:t.name,file:t.file,info:{...t.info},skus:[...t.info.skus],dir:t.info.dir||"",q:"",size:t.size}],bad:[],from:D&&D.view?D:null};paint();shop(()=>{if(D&&D.list)D.list.forEach((_,i)=>skuPaint(i))})};

  const chips=(d,i)=>`${d.skus.map((s,j)=>`<span class="skuc" title="${esc(nameOf(s))}">${esc(s)}<button data-lib="unsku" data-i="${i}" data-j="${j}" aria-label="Remove ${esc(s)}">×</button></span>`).join("")||`<span class="muted">None yet</span>`}`;
  const also=d=>{const m=new Map();d.skus.forEach(s=>forSku(s).filter(t=>t.id!==d.id).forEach(t=>m.set(t.id,[...(m.get(t.id)||[]),s])));return[...m].map(([id,s])=>`${esc(byId(id).name)} is also linked to ${s.length>3?s.length+" of these":esc(s.join(", "))}. Orders will show both.`).join("<br>")};
  // Every product in one list: likely ones first, then those still missing a template
  function menu(d){
    const q=d.q.trim().toLowerCase(),A=products(),seen=new Set(A.flatMap(x=>x.V.map(v=>key(v.sku)))),old=new Map();
    catalog().filter(x=>!seen.has(key(x.sku))).forEach(x=>{const k=x.p||x.sku;old.has(k)||old.set(k,{p:k,img:"",V:[],left:[],state:"old"});old.get(k).V.push(x)});
    const all=[...A.filter(x=>x.V.length),...old.values()].sort((a,b)=>a.p.localeCompare(b.p));
    if(q){const hit=all.filter(x=>q.split(/\s+/).every(w=>(x.p+" "+x.V.map(v=>v.sku+" "+v.t).join(" ")).toLowerCase().includes(w)));return hit.length?[["",hit]]:[]}
    const words=(d.name+" "+d.file).toLowerCase().replace(KIND,"").split(/[^a-z0-9]+/).filter(w=>w.length>3&&!/^(leather|template|holder|wallet|case|belt|final|copy|badalassi|pueblo)$/.test(w)),likely=words.length?all.filter(x=>words.some(w=>x.p.toLowerCase().includes(w))):[],G=(n,f)=>[n,all.filter(x=>!likely.includes(x)&&f(x))];
    return[["Likely, from the file name",likely],G("Missing a template",x=>x.state==="none"||x.state==="part"),G("Already have a template",x=>x.state==="done"),G("Not needing one",x=>x.state==="off"),G("From past orders",x=>x.state==="old")].filter(g=>g[1].length)}
  function results(d,i){
    const G=menu(d),has=new Set(d.skus.map(key)),q=d.q.trim(),typed=q&&/^[^\s"<>]{3,60}$/.test(q)&&!catalog().some(x=>key(x.sku)===key(q))&&!has.has(key(q)),few=q&&G.length&&G[0][1].length<4;
    const row=x=>{const c=x.V.filter(v=>has.has(key(v.sku))).length,many=x.V.length>1,open=many&&(few||d.exp===x.p);
      return`<div class="skup"><button class="skub" data-lib="prod" data-i="${i}" data-s="${esc(x.V.map(v=>v.sku).join("\n"))}" aria-pressed="${c===x.V.length?"true":c?"mixed":"false"}"><i></i>${thumb(x)}<span>${esc(x.p)}<small>${many?(c&&c<x.V.length?`${c} of ${x.V.length} SKUs picked`:`${x.V.length} SKUs`):esc(x.V[0].sku)}${q&&x.state==="done"?" · has a template":q&&x.state==="none"?" · missing a template":""}</small></span></button>${many&&!few?`<button class="lnk" data-lib="exp" data-i="${i}" data-p="${esc(x.p)}" aria-expanded="${open}">${open?"Hide":"Choose"}</button>`:""}
        ${open?`<div class="skuv">${x.V.map(v=>`<button data-lib="sku" data-i="${i}" data-s="${esc(v.sku)}" aria-pressed="${has.has(key(v.sku))}">${v.t?`${esc(v.t)} `:""}<small>${esc(v.sku)}</small></button>`).join("")}</div>`:""}</div>`};
    return`${G.map(([n,L])=>`${n?`<h4>${n} <small>${L.length}</small></h4>`:""}${L.map(row).join("")}`).join("")||(q?"":`<p class="hint">${RS.busy?"Loading your products…":"Your product list couldn't be loaded. You can still type a SKU."}</p>`)}
      ${typed&&(!G.length||/[-\d]/.test(q))?`<button class="btn ghost small" data-lib="sku" data-i="${i}" data-s="${esc(q)}">Link SKU “${esc(q)}”</button>`:q&&!G.length?`<p class="hint">Nothing matches that.${/\s/.test(q)?" A new SKU can't have spaces in it.":""}</p>`:""}`}
  const part=(i,k)=>document.querySelector(`#libModal [data-d="${i}"] .${k}`);
  const hits=i=>{const p=part(i,"skur"),d=D.list[i];if(!p)return;p.hidden=!d.menu;part(i,"skudd").setAttribute("aria-expanded",!!d.menu);if(!d.menu){p.innerHTML="";return}const y=p.scrollTop;p.innerHTML=results(d,i);p.scrollTop=y};
  const drop=i=>{if(!D||!D.list)return false;let was=false;D.list.forEach((d,j)=>{if(j===i?!d.menu:d.menu){was=was||j!==i;d.menu=j===i;hits(j)}});return was};
  function skuPaint(i){const d=D.list[i],c=part(i,"skus");if(!c)return;c.innerHTML=chips(d,i);part(i,"skua").innerHTML=(d.auto?"Matched from the file name. Check it's right.":"")+(d.auto&&also(d)?"<br>":"")+also(d);hits(i);dirPaint(i)}

  function paint(){
    let box=document.getElementById("libModal");if(!D){if(box)box.remove();return}
    if(!box){box=document.createElement("div");box.id="libModal";box.className="lb-wrap";document.body.append(box)}
    const y=box.firstElementChild?.scrollTop||0;box.innerHTML=D.own?ownView():D.view?viewer():editor();box.firstElementChild.scrollTop=y;if(D.list)D.list.forEach((_,i)=>skuPaint(i))}
  function viewer(){
    const t=byId(D.view),o=D.ord&&db.orders.find(x=>x.id===D.ord);if(!t)return"";
    return `<div class="lb-card push-card" role="dialog" aria-modal="true" aria-labelledby="libT"><div class="lb-head"><h2 id="libT">${esc(t.name)}</h2><button class="x" data-lib="close" aria-label="Close">×</button></div>
      ${LBF.test(t.file)?`<button class="lb-prev libbig libtap" data-tvo="lib" data-id="${t.id}" aria-label="View ${esc(t.name)} in detail">${draw(t)}</button>`:`<div class="lb-prev libbig">${draw(t)}</div>`}
      <div class="money-list"><div><span>Folder</span><span>${esc(dirOf(t))}</span></div><div><span>SKU${t.info.skus.length===1?"":"s"}</span><span>${esc(t.info.skus.join(", "))||"None yet"}</span></div>
        ${t.info.ft?`<div><span>Leather for one, before waste</span><span>${fmtFt(t.info.ft)}</span></div>`:""}<div><span>File</span><span>${esc(t.file)}, ${mb(t.size)}</span></div><div><span>Added</span><span>${fmtDate(new Date(t.at).toISOString().slice(0,10))}</span></div></div>
      <div class="lb-foot libfoot">${D.kill?`<span class="hint">Delete this template? You can put it back for 30 days.</span><button class="btn ghost" data-lib="keep">Keep</button><button class="btn danger-fill" data-lib="kill">Delete</button>`
        :`<button class="btn danger" data-lib="ask">Delete</button><button class="btn ghost" data-lib="edit">Edit</button><button class="btn ghost" data-lib="mark" aria-pressed="${lwMarks.has({k:"lib",ref:t.id})}">${lwMarks.has({k:"lib",ref:t.id})?"Bookmarked":"Bookmark"}</button>${LBF.test(t.file)?`<button class="btn ghost" data-tvo="lib" data-id="${t.id}">View in detail</button>`:""}<button class="btn ${o&&t.info.ft?"ghost":""}" data-lib="get">Download file</button>${o&&t.info.ft?`<button class="btn" data-act="libUse" data-id="${t.id}" data-ord="${esc(o.id)}">Use for costing</button>`:""}`}</div></div>`}
  function editor(){
    const L=D.list,many=L.length>1;
    return `<div class="lb-card libed" role="dialog" aria-modal="true" aria-labelledby="libT"><div class="lb-head"><h2 id="libT">${D.add?(L.length?many?`${L.length} templates to add`:"Add a template":"Nothing to add"):"Edit template"}</h2><button class="x" data-lib="close" aria-label="Close">×</button></div>
      ${D.bad.map(b=>`<p class="push-bad">${esc(b)}</p>`).join("")}
      ${L.map((d,i)=>`<section class="libd" data-d="${i}"><div class="libside"><span class="libpic big">${draw(d)}</span><small>${esc(d.file)}<br>${d.info.ft?`${fmtFt(d.info.ft)} · ${plural(d.info.pcs,"piece")}`:LBF.test(d.file)?"No closed outlines found, so it can't fill in the leather":"Kept to download. Only LightBurn files can fill in the leather."}</small><button class="lnk" data-lib="${D.add?"drop":"swap"}" data-i="${i}">${D.add?"Leave this one out":"Replace the file"}</button></div>
        <div class="libmain"><label for="libN${i}">Name</label><input type="text" id="libN${i}" data-libname="${i}" maxlength="60" value="${esc(d.name)}">
          <label>SKUs it makes</label><div class="skus"></div><p class="hint skua"></p>
          <div class="skubox"><div class="skuin"><input type="search" data-libq="${i}" autocomplete="off" aria-label="Find a product or SKU" placeholder="Choose a product, or type to search" value="${esc(d.q)}"><button class="skudd" data-lib="menu" data-i="${i}" aria-label="Show all products" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></div><div class="skur" hidden></div></div>
          <label for="libF${i}" style="margin-top:12px">Folder</label><select id="libF${i}" class="libdir" data-libdir="${i}" ${d.newDir?"hidden":""}>${dirOpts(d)}</select>${d.newDir?`<input type="text" data-libnew="${i}" maxlength="40" aria-label="New folder name" placeholder="Name the new folder" value="${esc(d.dir)}">`:""}</div></section>`).join("")}
      <div class="lb-foot">${D.err?`<p class="push-bad" style="flex:1;margin:0">${esc(D.err)}</p>`:""}<button class="btn ghost" data-lib="cancel">${L.length?"Cancel":"Close"}</button>${L.length?`<button class="btn" data-lib="save" ${D.busy?"disabled":""}>${D.busy?"Saving…":D.add&&many?`Save all ${L.length}`:"Save"}</button>`:""}</div></div>`}
  // Closing by accident shouldn't lose a batch of linking
  function close(sure){if(!D||D.busy)return;if(D.list&&D.list.length&&D.dirty&&!sure){D.dirty=false;toast("Not saved yet. Press again to close without saving.");return}D=D.from||null;if(D)D.dirty=false;paint()}
  async function save(){
    const none=D.list.find(d=>!d.name.trim());if(none){toast("Give each one a name first");return}
    const mine=D,left=[],into=new Set();let done=0,why="";D.busy=true;D.err="";paint();
    for(const d of D.list){const t={id:d.id,name:d.name.trim(),skus:d.skus,dir:d.dir.trim(),ft:+(+d.info.ft).toFixed(4),pcs:d.info.pcs,prev:d.info.prev};
      try{await(d.up?lwLibrary.add(t,d.up):lwLibrary.set(t));done++;into.add(t.dir||autoDir(t.skus,t.name))}catch(e){left.push(d);why=e.code==="offline"?"No internet connection.":e.message}}
    mine.busy=false;sel=into.size===1?[...into][0]:into.size?"":sel;await load(true);panel();
    if(left.length){mine.list=left;mine.bad=[];mine.err=`${done?plural(done,"template")+" saved. ":""}${left.length>1?`${left.length} didn't save`:`${left[0].name} didn't save`}: ${why}`;if(D===mine)paint();return}
    D=mine.from||null;paint();toast(done>1?`${done} templates saved`:"Template saved")}
  document.addEventListener("click",async e=>{const b=e.target.closest("[data-lib]");if(!b||!D||D.busy)return;const a=b.dataset.lib,i=+b.dataset.i,d=D.list&&D.list[i];
    if(a==="mark"){const t=byId(D.view);lwMarks.toggle({k:"lib",ref:t.id,name:t.name});paint();document.querySelector("#libModal [data-lib=mark]")?.focus();return}
    if(a==="close")close();else if(a==="ownadd"){const o=db.orders.find(x=>x.id===D.ord)||cur(),S=o&&D.own[0]!=="x"?bareLines(o):[];choose(0,S.length===1&&o.shopify.items[S[0]].sku?[o.shopify.items[S[0]].sku]:null)}else if(a==="cancel")close(true);else if(a==="save")save();
    else if(a==="menu")drop(d.menu?-1:i);else if(a==="exp"){d.exp=d.exp===b.dataset.p?"":b.dataset.p;hits(i)}
    else if(a==="prod"){const S=b.dataset.s.split("\n"),K=S.map(key);if(b.getAttribute("aria-pressed")==="true")d.skus=d.skus.filter(x=>!K.includes(key(x)));else S.forEach(s=>{if(d.skus.length<200&&!d.skus.some(x=>key(x)===key(s)))d.skus.push(s)});d.touched=D.dirty=true;d.auto=false;skuPaint(i)}
    else if(a==="sku"){b.dataset.s.split("\n").forEach(s=>{const j=d.skus.findIndex(x=>key(x)===key(s));if(j<0)d.skus.push(s);else if(a==="sku")d.skus.splice(j,1)});if(d.skus.length>200)d.skus.length=200;d.touched=D.dirty=true;d.auto=false;skuPaint(i)}
    else if(a==="unsku"){d.skus.splice(+b.dataset.j,1);d.touched=D.dirty=true;d.auto=false;skuPaint(i)}
    else if(a==="drop"){D.list.splice(i,1);D.list.length?paint():close(true)}
    else if(a==="swap")choose(i+1);else if(a==="edit")edit(byId(D.view));
    else if(a==="ask"||a==="keep"){D.kill=a==="ask";paint()}
    else if(a==="kill"){const id=D.view;b.disabled=true;try{await lwLibrary.remove(id);D=null;paint();await load(true);toast("Template deleted")}catch{b.disabled=false;toast("Couldn't delete it. Try again.")}}
    else if(a==="get"){const t=byId(D.view);b.disabled=true;try{const f=await lwLibrary.file(t.id);await(await claude.use("downloads")).save({filename:t.file,data:new Blob([f],{type:"application/octet-stream"})})}catch(x){if(x.code!=="declined")toast(x.message||"Couldn't download it. Try again.")}b.disabled=false}});
  document.addEventListener("input",e=>{const x=e.target.dataset;if(!D||!D.list||!x)return;if(x.libname!=null){D.list[+x.libname].name=e.target.value;D.dirty=true;dirPaint(+x.libname)}if(x.libnew!=null){D.list[+x.libnew].dir=e.target.value.replace(/["<>]/g,"");D.dirty=true}if(x.libq!=null){const d=D.list[+x.libq];d.q=e.target.value;if(d.menu)hits(+x.libq);else drop(+x.libq);part(+x.libq,"skur").scrollTop=0}});
  // The list opens when you go to the box, and closes when you tap anywhere else
  document.addEventListener("focusin",e=>{const i=e.target.dataset&&e.target.dataset.libq;if(D&&D.list&&i!=null)drop(+i)});
  document.addEventListener("pointerdown",e=>{if(D&&D.list&&!e.target.closest(".skubox"))drop(-1)});
  document.addEventListener("change",e=>{const i=e.target.dataset&&e.target.dataset.libdir;if(!D||!D.list||i==null)return;const d=D.list[+i],v=e.target.value;D.dirty=true;
    if(v==="+"){d.newDir=true;d.dir="";paint();document.querySelector(`[data-libnew="${i}"]`)?.focus()}else d.dir=v===autoDir(d.skus,d.name)?"":v});
  document.addEventListener("keydown",e=>{if(!D)return;if(e.key==="Escape"){if(drop(-1))e.preventDefault();else close()}
    else if(e.key==="Enter"&&e.target.dataset.libq!=null){const i=+e.target.dataset.libq,R=part(i,"skur"),P=[...R.querySelectorAll("[data-lib=prod]")],B=P.length?P:[...R.querySelectorAll(".btn[data-lib=sku]")];if(B.length===1&&B[0].getAttribute("aria-pressed")!=="true")B[0].click()}});

  /* ---- on orders ---- */
  // Each template an order needs, how many of it, and for which SKUs
  function forOrder(o){const m=new Map();((o.shopify&&o.shopify.items)||[]).forEach(i=>forSku(i.sku).forEach(t=>{const x=m.get(t.id)||{t,qty:0,skus:[]};x.qty+=Math.max(1,Math.round(n(i.qty)));if(!x.skus.includes(i.sku))x.skus.push(i.sku);m.set(t.id,x)}));return[...m.values()]}
  const chip=(sku,o)=>forSku(sku).map(t=>`<button class="tplc" data-act="libOpen" data-id="${t.id}" data-ord="${esc(o.id)}">Template: ${esc(t.name)}</button>`).join("");
  function banner(o,c){const L=forOrder(o);if(!L.length||!isActive(o))return"";
    return `<div class="libhit"><b>${L.length>1?"You have templates":"You have a template"} for this order</b>${L.map(x=>{const on=(c.libs||[]).includes(x.t.id);return `<div><button class="libpic" ${LBF.test(x.t.file)?`data-tvo="lib"`:`data-act="libOpen"`} data-id="${x.t.id}" data-ord="${esc(o.id)}" aria-label="See ${esc(x.t.name)}">${draw(x.t)}</button><span>${esc(x.t.name)}${x.qty>1?` × ${x.qty}`:""}<small>${esc(x.skus.join(", "))}${x.t.info.ft?` · ${fmtFt(x.t.info.ft)} each`:""}</small></span>${x.t.info.ft?`<button class="btn small ${on?"ghost":""}" data-act="libUse" data-id="${x.t.id}" data-ord="${esc(o.id)}">${on?"Use again":"Fill in the leather"}</button>`:""}</div>`}).join("")}</div>`}
  /* A LightBurn file imported on an order's costing stands in as its template wherever there's no uploaded one.
     where: "0", "1"… a line of the shop order; "rest" when it can't tell which of several lines; "main" the costing itself; "x0" an extra item */
  function ownOf(c){if(!c||!(c.leather||[]).some(r=>n(r[1])*n(r[2])>0))return[];
    return[...(c.prevs||[]),...(c.lbFile&&!c.lbTpl?[{file:c.lbFile,prev:c.prev}]:[])].map(x=>({name:x.file,file:x.file+".lbrn",info:{prev:x.prev||null}}))}
  const bareLines=o=>((o.shopify&&o.shopify.items)||[]).map((x,i)=>forSku(x.sku).length?-1:i).filter(i=>i>=0);
  function ownAt(o,where){
    if(where[0]==="x")return ownOf(((o.extras||[])[+where.slice(1)]||{}).costing);
    if(!rows&&!err)return[];   // wait for the uploaded ones: they come first
    const L=ownOf(o.costing);if(!L.length||!((o.shopify&&o.shopify.items)||[]).length)return where==="0"||where==="main"?L:[];
    const B=bareLines(o);return(where==="main"?B.length:where==="rest"?B.length>1:B.length===1&&B[0]===+where)?L:[]}
  // Files imported before drawings were kept: pick the file again and only its drawing is added, the leather isn't touched
  const drawIn=document.createElement("input");drawIn.type="file";drawIn.hidden=true;drawIn.id="libDraw";document.body.append(drawIn);let drawTo=null;
  const addDraw=(ord,w,j)=>{drawTo={ord,w,j};drawIn.click()};
  drawIn.addEventListener("change",async()=>{
    const f0=drawIn.files[0],T=drawTo;drawIn.value="";drawTo=null;if(!f0||!T)return;const f=await named(f0);
    try{if(!LBF.test(f.name))throw new Error("Choose the LightBurn file (.lbrn or .lbrn2).");
      await readFile(f);const data=LB.read(await f.text()),prev=look(data).prev;if(!prev||!prev.d)throw new Error("Couldn't find anything to draw in that file.");try{const hd=detail(data);if(hd)prev.hd=hd}catch(_){}
      const o=db.orders.find(x=>x.id===T.ord)||cur(),c=o&&(T.w[0]==="x"?((o.extras||[])[+T.w.slice(1)]||{}).costing:o.costing);if(!c)return;
      const k=(c.prevs||[]).length;if(T.j<k)c.prevs[T.j].prev=prev;else c.prev=prev;
      saveNow();render();if(D)paint();toast(prev.hd?"Full drawing added":"Drawing added")}catch(e){toast(e.message)}});
  const drawBtn=(t,o,w,j)=>t.info.prev&&t.info.prev.d?"":`<button class="btn small" data-act="libDraw" data-ord="${esc(o.id)}" data-w="${w}" data-j="${j}">Add drawing</button>`;
  // For an order with no photo: the drawing from its costing, the same one the phone's widget shows
  function pic(o){const ok=p=>p&&p.d,of=c=>{if(!c)return null;const t=(c.libs||[]).map(byId).find(t=>t&&ok(t.info.prev));return[c.prev,...(c.prevs||[]).map(x=>x.prev).reverse(),t&&t.info.prev].find(ok)};
    const p=[o.costing,...(o.extras||[]).map(x=>x.costing)].map(of).find(ok);return p?draw({info:{prev:p}}):""}
  const ownAttr=(o,w,j)=>`data-tvo="own" data-ord="${esc(o.id)}" data-w="${w}" data-j="${j}"`;
  const ownChip=(o,w)=>ownAt(o,w).map((t,j)=>`<button class="tplc" ${ownAttr(o,w,j)}>Template: ${esc(t.name)}</button>`).join("");
  const costOf=(o,w)=>o&&(w[0]==="x"?((o.extras||[])[+w.slice(1)]||{}).costing:o.costing);
  const tvBtn=(k,o,w,j)=>`<button class="btn small ghost" data-tvo="${k}" data-ord="${esc(o.id)}" data-w="${w}" data-j="${j}">View</button>`;
  const delBtn=(o,w,j,name)=>`<button class="btn small ghost" data-act="libOwnDel" data-ord="${esc(o.id)}" data-w="${w}" data-j="${j}" aria-label="Remove ${esc(name)} from this ${w[0]==="x"?"item":"order"}">Remove</button>`;
  function ownBox(o,w){const L=ownAt(o,w),c=costOf(o,w),k=((c&&c.prevs)||[]).length;
    // A template added from your templates (or designed in the app) is listed too, so a wrong one can be taken off
    const tp=c&&c.lbTpl&&c.lbFile?{name:c.lbFile,file:c.lbFile+".lbrn",info:{prev:c.prev||((c.libs||[]).map(byId).find(t=>t&&t.info.prev&&t.name===c.lbFile)||{info:{}}).info.prev||null}}:null;
    if(!L.length&&!tp)return"";const n=L.length+(tp?1:0);
    return `<div class="libhit"><b>${n>1?"Templates":"Template"} for this ${w[0]==="x"?"item":"order"}</b>${L.map((t,j)=>`<div><button class="libpic" ${ownAttr(o,w,j)} aria-label="See ${esc(t.name)}">${draw(t)}</button><span>${esc(t.name)}<small>From the LightBurn file you imported</small></span>${drawBtn(t,o,w,j)||(t.info.prev&&!t.info.prev.hd?`<button class="btn small ghost" data-act="libDraw" data-ord="${esc(o.id)}" data-w="${w}" data-j="${j}">Full drawing</button>`:"")||tvBtn("own",o,w,j)}${delBtn(o,w,j,t.name)}</div>`).join("")}${tp?`<div><button class="libpic" data-tvo="tp" data-ord="${esc(o.id)}" data-w="${w}" aria-label="View ${esc(tp.name)} in detail">${draw(tp)}</button><span>${esc(tp.name)}<small>From your templates</small></span>${tvBtn("tp",o,w,0)}${delBtn(o,w,k,tp.name)}</div>`:""}</div>`}
  // Taking a template off: its drawing goes, and so do the leather pieces it put on the costing
  function removeOwn(ord,w,j){const o=db.orders.find(x=>x.id===ord)||cur(),c=costOf(o,w);if(!c)return;
    const k=(c.prevs||[]).length,old=j>=0&&j<k,file=old?c.prevs[j].file:c.lbFile;if(!file)return;
    if(old){c.prevs.splice(j,1);if(!c.prevs.length)delete c.prevs}
    else{if(c.lbTpl&&c.libs){c.libs=c.libs.filter(id=>{const t=byId(id);return!t||t.name!==file});if(!c.libs.length)delete c.libs}delete c.lbFile;delete c.lbTpl;delete c.prev}
    const mine=r=>{const s=String(r[0]||"");return s===file||s.startsWith(file+" · ")||s.startsWith(file+" (shape area)")},gone=(c.leather||[]).filter(mine).length;
    c.leather=(c.leather||[]).filter(r=>!mine(r));if(typeof ensureLeather==="function")ensureLeather(c);
    addLog(o,`Template ${file} taken off${gone?` with its ${gone} leather piece${gone>1?"s":""}`:""}`);
    if(D&&D.own)close();saveNow();render();toast(`${file} removed`)}
  function ownView(){const o=db.orders.find(x=>x.id===D.ord)||cur(),t=o&&ownAt(o,D.own)[D.j];if(!t)return`<div class="lb-card push-card" role="dialog" aria-modal="true" aria-labelledby="libT"><div class="lb-head"><h2 id="libT">Template</h2><button class="x" data-lib="close" aria-label="Close">×</button></div><p class="hint">This import is no longer on the order.</p></div>`;
    return`<div class="lb-card push-card" role="dialog" aria-modal="true" aria-labelledby="libT"><div class="lb-head"><h2 id="libT">${esc(t.name)}</h2><button class="x" data-lib="close" aria-label="Close">×</button></div>
      <button class="lb-prev libbig libtap" data-tvo="own" data-ord="${esc(o.id)}" data-w="${D.own}" data-j="${D.j}" aria-label="View ${esc(t.name)} in detail">${draw(t)}</button>${t.info.prev&&t.info.prev.d&&!t.info.prev.hd?`<p class="hint">Saved as an outline only. Pick the LightBurn file again for the full drawing, with its holes and lines to scale. The leather on the costing won't change.</p><button class="btn small ghost" data-act="libDraw" data-ord="${esc(o.id)}" data-w="${D.own}" data-j="${D.j}">Pick the file again</button>`:""}${drawBtn(t,o,D.own,D.j)?`<p class="hint">This was imported before drawings were kept. Pick the file again to add its drawing. The leather on the costing won't change.</p>${drawBtn(t,o,D.own,D.j)}`:""}<p class="hint">Imported on ${esc(o.num)}. Only the drawing is kept with the order. To keep the file for future orders, add it to your templates.</p>
      <div class="lb-foot libfoot">${delBtn(o,D.own,D.j,t.name)}<button class="btn ghost" data-tvo="own" data-ord="${esc(o.id)}" data-w="${D.own}" data-j="${D.j}">View in detail</button><button class="btn ghost" data-lib="ownadd">Add to your templates</button><button class="btn" data-lib="close">Close</button></div></div>`}
  async function use(id,ord,b){
    const t=byId(id),o=db.orders.find(x=>x.id===ord);if(!t||!o)return;if(b)b.disabled=true;
    try{const data=LB.read(await(await lwLibrary.file(id)).text()),hit=forOrder(o).find(x=>x.t.id===id),pickd=TP&&TP.id===ord?TP.ci:-1;
      D=null;paint();TP=null;tplRender();
      if(view.page!=="order"||view.id!==ord||view.tab!=="costing")go({page:"order",id:ord,tab:"costing",ci:-1,from:view.from});
      view.ci=pickd;
      lbPending={file:t.name,data,on:startOn(data),mode:"rect",replace:null,lib:id,times:hit&&view.ci<0?Math.max(1,Math.round(hit.qty/Math.max(1,n(o.qty)))):1};lbRender()}
    catch(e){if(b)b.disabled=false;toast(e.message||"Couldn't open that template. Try again.")}}
  const pickList=()=>{const L=live().filter(t=>t.info.ft);return L.length?`<h3 class="libh">Lwleatherworking Products</h3><ul class="bk">${byDir(L).flatMap(x=>x[1]).map(t=>`<li><span>${esc(t.name)}<small>${esc([dirOf(t),t.info.skus.join(", ")].filter(Boolean).join(" · "))}</small></span><button class="btn ghost small" data-act="libUse" data-id="${t.id}" data-ord="${esc(TP.id)}">Use</button></li>`).join("")}</ul>`:""};
  async function back(id){try{await lwLibrary.back(id);await load(true);toast("Template put back")}catch{toast("Couldn't put it back. Try again.")}}
  return{named,detail,sharpen,face,pic,addDraw,removeOwn,ownAt,ownChip,ownBox,openOwn:(ord,own,j)=>{D={own,ord,j};paint()},look,el,load,panel,chip,banner,forSku,forOrder,use,pickList,put:back,add:()=>choose(),shop,open:(id,ord)=>{if(byId(id)){D={view:id,ord};paint()}},isOpen:()=>!!D,close:()=>{if(!drop(-1))close()},up};
})();
