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
    try{const l=await lwLibrary.list(),had=JSON.stringify(rows);rows=l;err="";if(JSON.stringify(l)===had)return}
    catch(e){at=0;if(rows)return;err=e.code==="offline"?"No internet connection, so your templates can't be shown.":"Couldn't load your templates. Try again shortly."}
    panel();if(db&&["order","running","active"].includes(view.page))safeRender()}

  /* ---- reading a file ---- */
  const startOn=data=>{const on=new Set(data.layers.filter(l=>!/scan|image|tool/i.test(l.type)).map(l=>l.index));if(!on.size)data.layers.forEach(l=>on.add(l.index));return on};
  // A small drawing to recognise it by: the pieces first, then stitching and the rest while there's room
  function look(data){
    const on=startOn(data),pieces=LB.pieces(data,on).pieces,ft=LB.rows(pieces,"rect").reduce((a,r)=>a+r.L*r.W*r.no,0)/SQCM,all=data.shapes.filter(s=>on.has(s.layer)&&s.pts.length>1);
    if(!all.length)return{ft:0,pcs:0,prev:null};
    const bb=LB.bbox(all.flatMap(s=>s.pts)),w=bb[2]-bb[0],h=bb[3]-bb[1];if(!(w>0&&h>0))return{ft,pcs:pieces.length,prev:null};
    const f=1000/Math.max(w,h),path=(p,z)=>{const q=[];p.forEach(a=>{const s=Math.round((a[0]-bb[0])*f)+" "+Math.round((bb[3]-a[1])*f);if(s!==q[q.length-1])q.push(s)});return q.length>1?"M"+q.join("L")+(z?"Z":""):""};
    let d="";for(const s of [...pieces.map(p=>path(p.pts,1)),...all.map(s=>path(s.pts,s.closed)).sort((a,b)=>b.length-a.length)])if(d.length+s.length<13500&&!d.includes(s))d+=s;
    return{ft,pcs:pieces.length,prev:{w:Math.ceil(w*f),h:Math.ceil(h*f),d}}}
  const draw=t=>t.info.prev?`<svg viewBox="-12 -12 ${t.info.prev.w+24} ${t.info.prev.h+24}" aria-hidden="true"><path d="${esc(t.info.prev.d)}"/></svg>`:`<b>${esc((t.file.split(".").pop()||"").toUpperCase())}</b>`;
  const about=t=>[t.info.ft?fmtFt(t.info.ft):"",t.info.pcs?plural(t.info.pcs,"piece"):""].filter(Boolean).join(" · ")||t.file;

  /* ---- SKUs you sell: from the shop's stock list, plus any seen on orders ---- */
  function catalog(){
    const by=new Map(),add=(sku,p,t)=>{const k=key(sku);if(k&&!/["<>\n]/.test(k)&&k.length<=60&&!by.has(k))by.set(k,{sku:String(sku).trim(),p:p||"",t:t||""})};
    if(STOCK)STOCK.v.forEach(x=>add(x.sku,x.p,x.t));
    db.orders.forEach(o=>((o.shopify&&o.shopify.items)||[]).forEach(i=>add(i.sku,i.title,i.variant)));
    return[...by.values()]}
  const nameOf=s=>{const x=catalog().find(c=>key(c.sku)===key(s));return x?[x.p,x.t].filter(Boolean).join(", "):""};
  // SKUs written in the file's name, e.g. "WAL-VEN v3.lbrn2" or "BRC-VIK.lbrn2" for every size
  function guess(file){
    const f="-"+file.replace(KIND,"").toUpperCase().replace(/[^A-Z0-9]+/g,"-")+"-",all=catalog(),norm=s=>key(s).replace(/[^A-Z0-9]+/g,"-");
    const hit=all.filter(x=>f.includes("-"+norm(x.sku)+"-"));if(hit.length)return hit.map(x=>x.sku);
    const m=f.match(/[A-Z]{3}(-[A-Z0-9]+)+/g)||[];for(const c of m){const p=c.split("-").filter(Boolean);while(p.length>1){const s=all.filter(x=>norm(x.sku).startsWith(p.join("-")+"-"));if(s.length)return s.map(x=>x.sku);p.pop();if(p.length<2)break}}
    return[]}
  function find(d){
    const all=catalog(),q=d.q.trim().toLowerCase(),words=q?null:(d.name+" "+d.file).toLowerCase().replace(KIND,"").split(/[^a-z0-9]+/).filter(w=>w.length>3&&!/^(leather|template|holder|wallet|case|belt|final|copy|badalassi|pueblo)$/.test(w));
    const L=q?all.filter(x=>q.split(/\s+/).every(w=>(x.sku+" "+x.p+" "+x.t).toLowerCase().includes(w))):words.length?all.filter(x=>words.some(w=>x.p.toLowerCase().includes(w))):[];
    const by=new Map();L.forEach(x=>{const k=x.p||x.sku;by.has(k)?by.get(k).push(x):by.set(k,[x])});return[...by]}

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
  function panel(){
    const L=live(),gone=(rows||[]).filter(t=>t.gone),q=(el.querySelector("#libQ")?.value||"").trim().toLowerCase(),focus=document.activeElement?.id==="libQ";
    const S=L.filter(t=>!q||[t.name,t.file,dirOf(t),...t.info.skus].join(" ").toLowerCase().includes(q));
    const dirs=byDir(L),here=sel&&dirs.find(x=>x[0]===sel);if(!here&&rows)sel="";
    const cover=T=>{const x=T.find(y=>y.info.prev);return x?draw(x):`<svg class="dirpic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.700l2 2.500h8.300A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18z"/></svg>`};
    const grid=T=>`<div class="libgrid">${T.map(t=>`<button class="libtile libgo" data-act="libOpen" data-id="${t.id}"><span class="libpic">${draw(t)}</span><b>${esc(t.name)}</b><small>${t.info.skus.length?esc(t.info.skus[0])+(t.info.skus.length>1?` +${t.info.skus.length-1}`:""):`<span class="owe">No SKU yet</span>`}</small></button>`).join("")}</div>`;
    el.innerHTML=`<div class="libtop"><button class="btn" data-act="libAdd">Upload templates</button>${L.length>7?`<input type="search" id="libQ" aria-label="Search your templates" placeholder="Search name or SKU" value="${esc(q)}">`:""}</div>
      ${err?`<p class="hint">${esc(err)}</p>`:!rows?`<p class="hint">Loading your templates…</p>`:L.length?(S.length?q?grid(S):here?`<div class="libat"><button class="btn ghost small" data-lib2="up">← All folders</button><b>${esc(sel)}</b></div>${grid(here[1])}`:`<div class="libgrid">${dirs.map(([d,T])=>`<button class="libtile" data-lib2="dir" data-dir="${esc(d)}"><span class="libpic">${cover(T)}</span><b>${esc(d)}</b><small>${plural(T.length,"template")}</small></button>`).join("")}</div>`:`<p class="hint">Nothing matches that.</p>`):`<p class="hint">Upload the LightBurn files you already cut from and link each one to its SKU. When an order comes in with that SKU, the template shows on it. SVG, DXF, PDF and AI files can be kept too.</p>`}
      ${gone.length?`<details class="libgone"><summary>Deleted in the last 30 days (${gone.length})</summary><ul class="bk">${gone.map(t=>`<li><span>${esc(t.name)}<small>${esc(t.info.skus.join(", ")||t.file)}</small></span><button class="btn ghost small" data-act="libBack" data-id="${t.id}">Put back</button></li>`).join("")}</ul></details>`:""}`;
    if(focus){const i=el.querySelector("#libQ");i?.focus();i?.setSelectionRange(99,99)}
    window.lwTemplates?.libCount?.(rows?L.length:null)}
  const up=()=>{if(!sel)return false;const was=sel;sel="";panel();[...el.querySelectorAll("[data-dir]")].find(b=>b.dataset.dir===was)?.focus({preventScroll:true});return true};
  el.addEventListener("click",e=>{const b=e.target.closest("[data-lib2]");if(!b)return;if(b.dataset.lib2==="up")return up();sel=b.dataset.dir;panel();el.querySelector("[data-lib2=up]")?.focus({preventScroll:true});if(el.getBoundingClientRect().top<60)el.scrollIntoView({block:"start"})});
  el.addEventListener("input",e=>{if(e.target.id==="libQ")panel()});

  /* ---- the window: one template to look at, or files to name and link ---- */
  const pick=document.createElement("input");pick.type="file";pick.hidden=true;pick.id="libFile";document.body.append(pick);
  const choose=swap=>{pick.multiple=!swap;pick.accept=".lbrn,.lbrn2,.svg,.dxf,.pdf,.ai";pick.dataset.swap=swap||"";pick.click()};
  async function readFile(f){
    if(!KIND.test(f.name))throw new Error(`${f.name} isn't a LightBurn, SVG, DXF, PDF or AI file.`);
    if(f.size>12e6)throw new Error(`${f.name} is too large to keep (${mb(f.size)}).`);
    if(!f.size)throw new Error(`${f.name} is empty.`);
    if(!LBF.test(f.name))return{ft:0,pcs:0,prev:null};
    try{return look(LB.read(await f.text()))}catch{throw new Error(`${f.name} couldn't be read as a LightBurn file. Open it in LightBurn, save it again and try once more.`)}}
  pick.addEventListener("change",async()=>{
    const F=[...pick.files],swap=pick.dataset.swap;pick.value="";if(!F.length)return;
    if(swap){const d=D&&D.list&&D.list[+swap-1];if(!d)return;try{const i=await readFile(F[0]);d.up=F[0];d.file=F[0].name;d.info=i;D.dirty=true;paint()}catch(e){toast(e.message)}return}
    if(!STOCK&&!RS.busy)loadStock(false).then(()=>{if(D&&D.list){D.list.forEach((d,i)=>{if(!d.touched){d.skus=guess(d.file);d.auto=d.skus.length>0}skuPaint(i)})}});
    const list=[],bad=[];
    for(const f of F.slice(0,40)){try{const info=await readFile(f),skus=guess(f.name);list.push({id:"l"+Date.now().toString(36)+Math.random().toString(36).slice(2,8),name:f.name.replace(KIND,"").replace(/_/g," ").trim().slice(0,60)||"Template",file:f.name,up:f,info,skus,dir:"",auto:skus.length>0,q:""})}catch(e){bad.push(e.message)}}
    if(F.length>40)bad.push("Only the first 40 files were taken. Upload the rest after these.");
    D={list,bad,dirty:true,add:true};paint()});
  const edit=t=>{D={list:[{id:t.id,name:t.name,file:t.file,info:{...t.info},skus:[...t.info.skus],dir:t.info.dir||"",q:"",size:t.size}],bad:[],from:D&&D.view?D:null};paint();if(!STOCK&&!RS.busy)loadStock(false).then(()=>{if(D&&D.list)D.list.forEach((_,i)=>skuPaint(i))})};

  const chips=(d,i)=>`${d.skus.map((s,j)=>`<span class="skuc" title="${esc(nameOf(s))}">${esc(s)}<button data-lib="unsku" data-i="${i}" data-j="${j}" aria-label="Remove ${esc(s)}">×</button></span>`).join("")||`<span class="muted">None yet</span>`}`;
  const also=d=>{const m=new Map();d.skus.forEach(s=>forSku(s).filter(t=>t.id!==d.id).forEach(t=>m.set(t.id,[...(m.get(t.id)||[]),s])));return[...m].map(([id,s])=>`${esc(byId(id).name)} is also linked to ${s.length>3?s.length+" of these":esc(s.join(", "))}. Orders will show both.`).join("<br>")};
  function results(d,i){
    const G=find(d),has=new Set(d.skus.map(key)),q=d.q.trim(),typed=q&&/^[^\s"<>]{3,60}$/.test(q)&&!catalog().some(x=>key(x.sku)===key(q))&&!has.has(key(q));
    return `${G.slice(0,12).map(([p,V])=>{const left=V.filter(v=>!has.has(key(v.sku)));return `<div class="skup"><div><b>${esc(p)}</b>${left.length>1?`<button class="lnk" data-lib="all" data-i="${i}" data-s="${esc(left.map(v=>v.sku).join("\n"))}">Add all ${left.length}</button>`:""}</div><div class="skuv">${V.map(v=>`<button data-lib="sku" data-i="${i}" data-s="${esc(v.sku)}" aria-pressed="${has.has(key(v.sku))}">${v.t?`${esc(v.t)} `:""}<small>${esc(v.sku)}</small></button>`).join("")}</div></div>`}).join("")}
      ${G.length>12?`<p class="hint">${G.length-12} more. Type a bit more to narrow it down.</p>`:""}
      ${typed?`<button class="btn ghost small" data-lib="sku" data-i="${i}" data-s="${esc(q)}">Link SKU “${esc(q)}”</button>`:q&&!G.length?`<p class="hint">Nothing matches that.${/\s/.test(q)?" A new SKU can't have spaces in it.":""}</p>`:""}`}
  const part=(i,k)=>document.querySelector(`#libModal [data-d="${i}"] .${k}`);
  const hits=i=>{const p=part(i,"skur");if(p)p.innerHTML=results(D.list[i],i)};
  function skuPaint(i){const d=D.list[i],c=part(i,"skus");if(!c)return;c.innerHTML=chips(d,i);part(i,"skua").innerHTML=(d.auto?"Matched from the file name. Check it's right.":"")+(d.auto&&also(d)?"<br>":"")+also(d);hits(i);dirPaint(i)}

  function paint(){
    let box=document.getElementById("libModal");if(!D){if(box)box.remove();return}
    if(!box){box=document.createElement("div");box.id="libModal";box.className="lb-wrap";document.body.append(box)}
    const y=box.firstElementChild?.scrollTop||0;box.innerHTML=D.view?viewer():editor();box.firstElementChild.scrollTop=y;if(D.list)D.list.forEach((_,i)=>skuPaint(i))}
  function viewer(){
    const t=byId(D.view),o=D.ord&&db.orders.find(x=>x.id===D.ord);if(!t)return"";
    return `<div class="lb-card push-card" role="dialog" aria-modal="true" aria-labelledby="libT"><div class="lb-head"><h2 id="libT">${esc(t.name)}</h2><button class="x" data-lib="close" aria-label="Close">×</button></div>
      <div class="lb-prev libbig">${draw(t)}</div>
      <div class="money-list"><div><span>Folder</span><span>${esc(dirOf(t))}</span></div><div><span>SKU${t.info.skus.length===1?"":"s"}</span><span>${esc(t.info.skus.join(", "))||"None yet"}</span></div>
        ${t.info.ft?`<div><span>Leather for one, before waste</span><span>${fmtFt(t.info.ft)}</span></div>`:""}<div><span>File</span><span>${esc(t.file)}, ${mb(t.size)}</span></div><div><span>Added</span><span>${fmtDate(new Date(t.at).toISOString().slice(0,10))}</span></div></div>
      <div class="lb-foot libfoot">${D.kill?`<span class="hint">Delete this template? You can put it back for 30 days.</span><button class="btn ghost" data-lib="keep">Keep</button><button class="btn danger-fill" data-lib="kill">Delete</button>`
        :`<button class="btn danger" data-lib="ask">Delete</button><button class="btn ghost" data-lib="edit">Edit</button><button class="btn ${o&&t.info.ft?"ghost":""}" data-lib="get">Download file</button>${o&&t.info.ft?`<button class="btn" data-act="libUse" data-id="${t.id}" data-ord="${esc(o.id)}">Use for costing</button>`:""}`}</div></div>`}
  function editor(){
    const L=D.list,many=L.length>1;
    return `<div class="lb-card libed" role="dialog" aria-modal="true" aria-labelledby="libT"><div class="lb-head"><h2 id="libT">${D.add?(L.length?many?`${L.length} templates to add`:"Add a template":"Nothing to add"):"Edit template"}</h2><button class="x" data-lib="close" aria-label="Close">×</button></div>
      ${D.bad.map(b=>`<p class="push-bad">${esc(b)}</p>`).join("")}
      ${L.map((d,i)=>`<section class="libd" data-d="${i}"><div class="libside"><span class="libpic big">${draw(d)}</span><small>${esc(d.file)}<br>${d.info.ft?`${fmtFt(d.info.ft)} · ${plural(d.info.pcs,"piece")}`:LBF.test(d.file)?"No closed outlines found, so it can't fill in the leather":"Kept to download. Only LightBurn files can fill in the leather."}</small><button class="lnk" data-lib="${D.add?"drop":"swap"}" data-i="${i}">${D.add?"Leave this one out":"Replace the file"}</button></div>
        <div class="libmain"><label for="libN${i}">Name</label><input type="text" id="libN${i}" data-libname="${i}" maxlength="60" value="${esc(d.name)}">
          <label>SKUs it makes</label><div class="skus"></div><p class="hint skua"></p>
          <input type="search" data-libq="${i}" aria-label="Find a product or SKU" placeholder="Find a product, or type a SKU" value="${esc(d.q)}"><div class="skur"></div>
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
    if(a==="close")close();else if(a==="cancel")close(true);else if(a==="save")save();
    else if(a==="sku"||a==="all"){b.dataset.s.split("\n").forEach(s=>{const j=d.skus.findIndex(x=>key(x)===key(s));if(j<0)d.skus.push(s);else if(a==="sku")d.skus.splice(j,1)});if(d.skus.length>200)d.skus.length=200;d.touched=D.dirty=true;d.auto=false;skuPaint(i)}
    else if(a==="unsku"){d.skus.splice(+b.dataset.j,1);d.touched=D.dirty=true;d.auto=false;skuPaint(i)}
    else if(a==="drop"){D.list.splice(i,1);D.list.length?paint():close(true)}
    else if(a==="swap")choose(i+1);else if(a==="edit")edit(byId(D.view));
    else if(a==="ask"||a==="keep"){D.kill=a==="ask";paint()}
    else if(a==="kill"){const id=D.view;b.disabled=true;try{await lwLibrary.remove(id);D=null;paint();await load(true);toast("Template deleted")}catch{b.disabled=false;toast("Couldn't delete it. Try again.")}}
    else if(a==="get"){const t=byId(D.view);b.disabled=true;try{const f=await lwLibrary.file(t.id);await(await claude.use("downloads")).save({filename:t.file,data:new Blob([f],{type:"application/octet-stream"})})}catch(x){if(x.code!=="declined")toast(x.message||"Couldn't download it. Try again.")}b.disabled=false}});
  document.addEventListener("input",e=>{const x=e.target.dataset;if(!D||!D.list||!x)return;if(x.libname!=null){D.list[+x.libname].name=e.target.value;D.dirty=true;dirPaint(+x.libname)}if(x.libnew!=null){D.list[+x.libnew].dir=e.target.value.replace(/["<>]/g,"");D.dirty=true}if(x.libq!=null){D.list[+x.libq].q=e.target.value;hits(+x.libq)}});
  document.addEventListener("change",e=>{const i=e.target.dataset&&e.target.dataset.libdir;if(!D||!D.list||i==null)return;const d=D.list[+i],v=e.target.value;D.dirty=true;
    if(v==="+"){d.newDir=true;d.dir="";paint();document.querySelector(`[data-libnew="${i}"]`)?.focus()}else d.dir=v===autoDir(d.skus,d.name)?"":v});
  document.addEventListener("keydown",e=>{if(!D)return;if(e.key==="Escape")close();
    else if(e.key==="Enter"&&e.target.dataset.libq!=null){const i=+e.target.dataset.libq,B=[...part(i,"skur").querySelectorAll('[data-lib=sku][aria-pressed=false],.btn[data-lib=sku]')];if(B.length===1)B[0].click()}});

  /* ---- on orders ---- */
  // Each template an order needs, how many of it, and for which SKUs
  function forOrder(o){const m=new Map();((o.shopify&&o.shopify.items)||[]).forEach(i=>forSku(i.sku).forEach(t=>{const x=m.get(t.id)||{t,qty:0,skus:[]};x.qty+=Math.max(1,Math.round(n(i.qty)));if(!x.skus.includes(i.sku))x.skus.push(i.sku);m.set(t.id,x)}));return[...m.values()]}
  const chip=(sku,o)=>forSku(sku).map(t=>`<button class="tplc" data-act="libOpen" data-id="${t.id}" data-ord="${esc(o.id)}">Template: ${esc(t.name)}</button>`).join("");
  function banner(o,c){const L=forOrder(o);if(!L.length||!isActive(o))return"";
    return `<div class="libhit"><b>${L.length>1?"You have templates":"You have a template"} for this order</b>${L.map(x=>{const on=(c.libs||[]).includes(x.t.id);return `<div><button class="libpic" data-act="libOpen" data-id="${x.t.id}" data-ord="${esc(o.id)}" aria-label="See ${esc(x.t.name)}">${draw(x.t)}</button><span>${esc(x.t.name)}${x.qty>1?` × ${x.qty}`:""}<small>${esc(x.skus.join(", "))}${x.t.info.ft?` · ${fmtFt(x.t.info.ft)} each`:""}</small></span>${x.t.info.ft?`<button class="btn small ${on?"ghost":""}" data-act="libUse" data-id="${x.t.id}" data-ord="${esc(o.id)}">${on?"Use again":"Fill in the leather"}</button>`:""}</div>`}).join("")}</div>`}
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
  return{el,load,panel,chip,banner,forSku,forOrder,use,pickList,put:back,add:()=>choose(),open:(id,ord)=>{if(byId(id)){D={view:id,ord};paint()}},isOpen:()=>!!D,close,up};
})();
