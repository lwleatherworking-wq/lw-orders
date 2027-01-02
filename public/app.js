"use strict";
const KEY="lwOrders.v1", SQCM=929.0304;
const ACTIVE=[["new","New"],["enquiry","Enquiry"],["quoted","Quoted"],["deposit","Deposit paid"],["making","In progress"],["ready","Ready"]];
const CLOSED=[["completed","Completed"],["cancelled","Cancelled"]];
const STATUS=Object.fromEntries([...ACTIVE,...CLOSED]);
const SOURCES=["Farmers market","At home","Etsy","Shopify / website","Phone or message","Email","Repeat customer","Other"];
const CHANNELS={market:{label:"Market / in person",pct:1.69,fix:0},etsy:{label:"Etsy",pct:10.5,fix:0.36},shopify:{label:"Shopify",pct:2,fix:0.25},cash:{label:"Cash / bank transfer",pct:0,fix:0}};

const n=v=>{const x=parseFloat(v);return isFinite(x)?x:0};
const gbp=v=>"£"+(isFinite(v)?v:0).toFixed(2);
const gbp0=v=>{v=isFinite(v)?v:0;return "£"+(Math.abs(v%1)<.005?v.toFixed(0):v.toFixed(2))};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const today=()=>new Date().toISOString().slice(0,10);
const addDays=d=>{const t=new Date();t.setDate(t.getDate()+d);return t.toISOString().slice(0,10)};
// Date formats are made once: making one each time was the slowest part of the History tab
const DF_LONG=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short",year:"numeric"}),DF_SHORT=new Intl.DateTimeFormat("en-GB",{day:"numeric",month:"short"});
const fmtDate=s=>{if(!s)return "—";const d=new Date(s+"T12:00");return isNaN(d)?"Invalid Date":DF_LONG.format(d)};
const fmtShort=s=>{if(!s)return "—";const d=new Date(s+"T12:00");return isNaN(d)?"Invalid Date":DF_SHORT.format(d)};
const daysUntil=s=>s?Math.round((new Date(s+"T12:00")-new Date(today()+"T12:00"))/864e5):null;

/* ---------- data ---------- */
const DEFAULT_SETTINGS={rate:18,waste:25,hidePrice:120,hideSize:12,overHr:2,overFlat:0.5,margin:30,rounding:"5",vat:"0",channel:"market",
  stages:["Pattern & cutting","Edges: bevel, burnish","Dye & finish","Saddle stitching","Personalisation"],
  materials:[["Waxed thread",1,0.6],["Dye & edge finish",1,0.8],["Packaging",1,1.5]]};

let db=null,freshStart=false;
const KEY_LOCAL="lwOrders.online.v1";
function emptyDb(){return {settings:structuredClone(DEFAULT_SETTINGS),orders:[],seq:1,lastBackup:null}}
function normalise(){
  db.settings={...structuredClone(DEFAULT_SETTINGS),...db.settings};
  db.sync={sources:{etsy:true,web:true,pos:false,draft:false,other:false},since:null,leadDays:7,importHistory:true,dismissed:[],last:null,initialDays:30,...(db.sync||{})};
  if(!Array.isArray(db.sync.dismissed))db.sync.dismissed=[];
  relabelShopify();
  // Hand-added orders use Shopify-style numbers too
  db.orders.filter(o=>!o.shopify&&!/^#\d+$/.test(o.num)).sort((a,b)=>(a.created||"").localeCompare(b.created||"")).forEach(o=>{
    const old=o.num;o.num=nextNum();if(old&&!o.example)addLog(o,`Renumbered from ${old} to match Shopify`)});
}
function numOf(n){const m=/^#(\d+)$/.exec(n||"");return m?+m[1]:0}
function nextNum(){return "#"+(Math.max((db.sync&&db.sync.maxShopify)||0,0,...db.orders.map(o=>numOf(o.num)))+1)}
/* Orders are kept in this page's private online store (only you can see it, on any device you're signed in on).
   One document per order plus one for settings. A copy also stays in this browser as a safety net. */
const FR={v:document.documentElement.dataset.v||"",next:"",show:false,at:Date.now(),seen:0,touch:Date.now(),hold:0,going:false};   // new versions of the app
const P={store:null,col:null,uid:null,written:new Map(),timer:null,busy:false,again:false,mode:"loading",err:null};
const docKey=o=>"o_"+String(o.id).replace(/[^A-Za-z0-9_\-.~:@+]/g,"");
const metaBody=()=>({settings:db.settings,sync:db.sync,lastBackup:db.lastBackup||null,app:"lw-orders",v:1});
function localSave(){try{localStorage.setItem(KEY_LOCAL,JSON.stringify(db))}catch(_){}}
function save(){if(!db||P.mode==="loading")return;localSave();clearTimeout(P.timer);P.timer=setTimeout(flush,700)}
function saveNow(){if(!db||P.mode==="loading")return;localSave();clearTimeout(P.timer);flush()}
async function flush(){
  if(!P.col||!db)return;
  if(P.busy){P.again=true;return}
  P.busy=true;
  try{
    const want=new Map([["meta",metaBody()]]);db.orders.forEach(o=>want.set(docKey(o),o));
    for(const [k,v] of want){const j=JSON.stringify(v);if(P.written.get(k)!==j){await P.col.doc(k).set(JSON.parse(JSON.stringify(v)));P.written.set(k,j)}}
    for(const k of [...P.written.keys()])if(!want.has(k)){await P.col.doc(k).delete();P.written.delete(k)}
    if(P.err){P.err=null;renderNav()}
  }catch(e){
    P.err=e&&e.code||"error";
    toast(e&&e.code==="quota_exceeded"?"Online storage is full. Export a backup and delete old orders.":"Couldn't save online just now. Your changes are kept on this device and will retry.");
    setTimeout(flush,10000);
  }finally{P.busy=false;if(P.again){P.again=false;setTimeout(flush,300)}}
}
function fromDocs(docs){
  const d=emptyDb();let meta=null;
  docs.forEach(x=>{const b=x.data();if(!b)return;if(x.id==="meta")meta=b;else if(x.id.startsWith("o_")&&b.id)d.orders.push(structuredClone(b))});
  if(meta){d.settings=structuredClone(meta.settings||{});d.sync=structuredClone(meta.sync||{});d.lastBackup=meta.lastBackup||null}
  return {d,hasData:!!meta||d.orders.length>0};
}
for(const t of ["click","input","change","submit","keydown"])document.addEventListener(t,e=>{if(P.mode!=="loading"||!db||e.target.closest?.("#toast"))return;
  e.preventDefault();e.stopImmediatePropagation();if(t==="click")toast("Just a moment, getting your latest orders…")},true);
async function startStore(){
  const dbCap=await claude.use("db"),user=await claude.use("user");
  const uid=user?await user.id():null;
  if(!dbCap||!uid){
    // Not signed in here (or no connection): work from this browser only
    P.mode="local";
    try{db=JSON.parse(localStorage.getItem(KEY_LOCAL)||"null")}catch(_){db=null}
    if(!db||!Array.isArray(db.orders))db=emptyDb();
    normalise();render();openLink(true);return;
  }
  P.store=dbCap;P.uid=uid;P.col=dbCap.collection("data/users/"+uid);
  // Show this device's copy straight away while the online one comes in; taps wait for that (a second or so)
  if(!linkId&&!linkPage){let early=null;try{early=JSON.parse(localStorage.getItem(KEY_LOCAL)||"null")}catch(_){}
    if(early&&Array.isArray(early.orders)&&early.orders.length){db=early;try{normalise();render()}catch(e){console.error(e)}}}
  let snap;
  try{snap=await P.col.get()}catch(e){P.mode="local";P.err=e&&e.code;try{db=JSON.parse(localStorage.getItem(KEY_LOCAL)||"null")}catch(_){}if(!db||!Array.isArray(db.orders))db=emptyDb();normalise();render();openLink(true);return}
  const {d,hasData}=fromDocs(snap.docs);
  snap.docs.forEach(x=>P.written.set(x.id,JSON.stringify(x.data())));
  if(hasData){db=d}
  else{
    // First time online: start from this browser's copy if there is one, otherwise empty
    let local=null;try{local=JSON.parse(localStorage.getItem(KEY_LOCAL)||"null")}catch(_){}
    db=local&&Array.isArray(local.orders)?local:emptyDb();freshStart=!(local&&local.orders&&local.orders.length);
  }
  P.mode="online";normalise();freshBack();render();saveNow();openLink(false);
  // Live updates from your other devices
  P.col.onSnapshot(qs=>{
    let changed=false;
    qs.docChanges().forEach(ch=>{
      const id=ch.doc.id;
      if(ch.type==="removed"){
        if(!P.written.has(id))return;
        P.written.delete(id);
        if(id.startsWith("o_")){const before=db.orders.length;db.orders=db.orders.filter(o=>docKey(o)!==id);changed=changed||db.orders.length!==before}
        return;
      }
      const body=ch.doc.data();if(!body)return;
      const j=JSON.stringify(body);
      if(P.written.get(id)===j)return;                       // our own write coming back
      const local=id==="meta"?metaBody():db.orders.find(o=>docKey(o)===id);
      if(local&&P.written.has(id)&&JSON.stringify(local)!==P.written.get(id))return; // unsaved local edit wins; it is about to be written
      P.written.set(id,j);changed=true;
      if(id==="meta"){db.settings={...structuredClone(DEFAULT_SETTINGS),...structuredClone(body.settings||{})};db.sync={...db.sync,...structuredClone(body.sync||{})};db.lastBackup=body.lastBackup||null}
      else if(id.startsWith("o_")&&body.id){const i=db.orders.findIndex(o=>o.id===body.id);if(i>=0)db.orders[i]=structuredClone(body);else db.orders.push(structuredClone(body))}
    });
    if(changed){localSave();safeRender()}
  },e=>{P.err=e&&e.code;renderNav()});
  syncShopify(false).then(()=>openLink(true));
}
/* A link ending #order-<id> opens that order, and #page-<section> that section: the phone widget uses these.
   last: the sync has finished, so an order that still isn't here won't turn up */
let linkId=null,linkPage=null;
function readLink(){const m=/^#(order|page)-([A-Za-z0-9-]{1,80})$/.exec(location.hash||"");if(!m)return false;if(m[1]==="page")linkPage=m[2];else linkId=m[2];
  try{history.replaceState(history.state,"",location.pathname+location.search)}catch(_){}   // so the same link works again later
  return true}
function openLink(last){
  if(linkPage&&db){
    const want=linkPage,g=GROUPS.find(x=>x[0]===want||x[1].toLowerCase()===want||x[2].includes(want));linkPage=null;
    if(g&&document.querySelector('[role="dialog"]'))toast("Finish or close this window first");   // never lose what's in it
    else if(g){if(tplFor)tplAim(null);view.job=null;go({page:g[2].includes(want)?want:lastIn[g[0]]||g[0],from:""})}}
  if(!linkId||!db)return;
  const o=db.orders.find(x=>x.id===linkId||x.shopify&&String(x.shopify.id).split("/").pop()===linkId);
  if(o){linkId=null;view.missing=null;go({page:"order",id:o.id,tab:"info",from:"",ci:-1});return}
  if(last){view.missing=linkId;linkId=null;go({page:"active"})}else toast("Finding that order…");
}
readLink();
window.addEventListener("hashchange",()=>{if(!readLink()||!db)return;openLink(false);if(linkId)syncShopify(false).then(()=>openLink(true))});
function newCosting(){
  const s=db.settings, ch=CHANNELS[s.channel]||CHANNELS.market;
  const lr=s.hideSize?+(s.hidePrice/s.hideSize).toFixed(2):10;
  return {leatherRate:lr,hideSize:s.hideSize,hidePrice:s.hidePrice,leather:[["Main piece",0,0,1,lr]],waste:s.waste,
    mat:structuredClone(s.materials),lab:s.stages.map(x=>[x,0]),rate:s.rate,overHr:s.overHr,overFlat:s.overFlat,postage:0,
    channel:s.channel,feePct:ch.pct,feeFix:ch.fix,margin:s.margin,rounding:s.rounding,vat:s.vat};
}
function newOrder(){
  const o={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()+Math.random()),num:nextNum(),
    status:"enquiry",created:today(),due:"",completed:"",item:"",qty:1,
    customer:{name:"",phone:"",email:"",source:"Farmers market",address:""},
    spec:{leather:"",colour:"",thread:"",hardware:"",personalisation:"",size:""},
    notes:"",price:"",deposit:0,balancePaid:false,costing:newCosting(),log:[]};
  addLog(o,"Order created");return o;
}
function addLog(o,text){o.log.unshift({t:new Date().toISOString(),text})}

function seedExamples(){
  const mk=(f)=>{const o=newOrder();o.example=true;o.log=[{t:new Date().toISOString(),text:"Example order"}];f(o);db.orders.push(o)};
  mk(o=>{Object.assign(o,{status:"making",item:"Bi-fold wallet, initials stamped",created:addDays(-9),due:addDays(4),price:"95",deposit:30});
    Object.assign(o.customer,{name:"Sarah Whitlock",phone:"07700 900123",source:"Farmers market"});
    Object.assign(o.spec,{leather:"Full-grain veg tan, 3.5oz",colour:"Dark brown",thread:"Natural",personalisation:"S.W. bottom right corner",size:"Fits 6 cards + notes"});
    o.notes="Gift for her dad. Collecting from the next market.";
    o.costing.leather=[["Outer",22,10,1,10],["Card pockets",10,8,4,8],["Interior liner",22,9.5,1,8]];
    o.costing.lab=[["Pattern & cutting",30],["Edges: bevel, burnish",35],["Dye & finish",25],["Saddle stitching",75],["Personalisation",15]];});
  mk(o=>{Object.assign(o,{status:"quoted",item:"Dog collar with name plate",created:addDays(-2),due:addDays(18),price:""});
    Object.assign(o.customer,{name:"Tom Reeve",email:"tom.r@example.com",source:"Etsy"});
    Object.assign(o.spec,{leather:"Veg tan, 8oz",colour:"Tan",thread:"Black",hardware:"Solid brass buckle + D-ring",personalisation:"\"BRAMBLE\"",size:"Neck 42cm"});
    o.costing.channel="etsy";o.costing.feePct=10.5;o.costing.feeFix=.36;
    o.costing.leather=[["Collar strap",55,2.5,1,10],["Keeper",6,1.2,1,10]];
    o.costing.mat=[["Waxed thread",1,.4],["Brass buckle",1,3.2],["Brass D-ring",1,1.1],["Name plate",1,4.5],["Packaging",1,1.5]];
    o.costing.lab=[["Pattern & cutting",20],["Edges: bevel, burnish",30],["Dye & finish",20],["Saddle stitching",30],["Personalisation",20]];});
  mk(o=>{Object.assign(o,{status:"completed",item:"Firefighter keyrings, station number",qty:4,created:addDays(-30),due:addDays(-16),completed:addDays(-17),price:"14",deposit:0,balancePaid:true});
    Object.assign(o.customer,{name:"Watch Manager, Red Watch",source:"Repeat customer"});
    o.costing.leather=[["Fob",12,3,1,10]];o.costing.mat=[["Split ring",1,.35],["Rivet",1,.2],["Packaging",1,.4]];
    o.costing.lab=[["Pattern & cutting",8],["Edges: bevel, burnish",10],["Dye & finish",6],["Saddle stitching",0],["Personalisation",8]];});
}

/* ---------- maths ---------- */
function compute(c,agreed){
  let leather=0;c.leather.forEach(r=>leather+=(n(r[1])*n(r[2])*n(r[3])/SQCM)*n(r[4]));
  leather*=1+n(c.waste)/100;
  let mat=0;c.mat.forEach(r=>mat+=n(r[1])*n(r[2]));
  let mins=0;c.lab.forEach(r=>mins+=n(r[1]));
  const hrs=mins/60,labour=hrs*n(c.rate),over=hrs*n(c.overHr)+n(c.overFlat);
  const cost=leather+mat+labour+over;
  const m=n(c.margin)/100,fp=n(c.feePct)/100,ff=n(c.feeFix),post=n(c.postage),vat=n(c.vat)/100;
  const denom=1-fp-m;
  let sug=denom>0?(cost+ff+fp*post)/denom*(1+vat):NaN;
  if(isFinite(sug)){const r=String(c.rounding);
    if(r==="5")sug=Math.ceil(sug/5)*5;else if(r==="1")sug=Math.ceil(sug);else if(r==="99")sug=Math.ceil(sug)-.01;}
  const hasAgreed=agreed!==""&&agreed!=null&&isFinite(parseFloat(agreed));
  const price=hasAgreed?n(agreed):sug;
  const net=price/(1+vat),fees=price>0?fp*(net+post)+ff:0,profit=net-fees-cost;
  return {leather,mat,labour,over,cost,mins,hrs,suggested:sug,price,hasAgreed,net,fees,profit,
    marginReal:net>0?profit/net:0,target:m,takeHome:profit+labour,vatAmt:price-net};
}
// Extra items: each has its own qty, agreed price and full costing, like the main item
function exEnsure(o,x){
  if(!x.costing){const c=newCosting(),m=o.costing||{};
    ["channel","feePct","feeFix","vat","margin","rounding"].forEach(k=>{if(m[k]!=null)c[k]=m[k]});
    if(x.cost!=null&&x.cost!==""&&n(x.cost)){c.mat=[["Bought-in cost",1,n(x.cost)]]}
    x.costing=c}
  if("cost" in x)delete x.cost;
  if(!x.spec)x.spec={leather:"",colour:"",thread:"",hardware:"",size:"",personalisation:""};
  return x}
const SPEC_FIELDS=[["leather","Leather & weight","Leather"],["colour","Colour / dye","Colour"],["thread","Thread colour","Thread"],["hardware","Hardware","Hardware"],["size","Size / measurements","Size"],["personalisation","Personalisation","Personalisation"]];
const specOf=sp=>SPEC_FIELDS.filter(([k])=>sp&&String(sp[k]||"").trim()).map(([k,,t])=>`${t}: ${String(sp[k]).trim()}`);
const exOn=x=>!!(x.desc||(x.price!==""&&x.price!=null));
const exQ=x=>Math.max(1,Math.round(n(x.qty)));
function exCalc(o,x){return compute(exEnsure(o,x).costing,x.price)}
function tgt(o){const i=view.ci,x=i>=0&&o.extras&&o.extras[i];return x?exEnsure(o,x):o}
function totals(o){const r=compute(o.costing,o.price),q=Math.max(1,Math.round(n(o.qty)));
  let exTotal=0,exProfit=0,exCost=0,exTake=0,exHrs=0;
  (o.extras||[]).filter(exOn).forEach(x=>{const rx=exCalc(o,x),xq=exQ(x);
    if(isFinite(rx.price))exTotal+=rx.price*xq;if(isFinite(rx.profit))exProfit+=rx.profit*xq;if(isFinite(rx.takeHome))exTake+=rx.takeHome*xq;
    exCost+=rx.cost*xq;exHrs+=rx.hrs*xq});
  const mainTotal=r.price*q,total=(isFinite(mainTotal)?mainTotal:0)+exTotal;
  return {...r,q,mainTotal,exTotal,exCost,total:isFinite(mainTotal)||exTotal?total:NaN,profitTotal:r.profit*q+exProfit,takeHomeTotal:r.takeHome*q+exTake,hrsTotal:r.hrs*q+exHrs,
    balance:o.balancePaid?0:Math.max(0,total-n(o.deposit))};}

/* ---------- view state ---------- */
let view={page:"active",id:null,tab:"info",filter:"all",q:"",from:"",qf:"open",ci:-1};
const isActive=o=>!(o.status in Object.fromEntries(CLOSED));
// A new quote stays here, unsaved and on this device only, until Create quote is pressed
let DRAFT=null;
const cur=()=>db.orders.find(o=>o.id===view.id)||(DRAFT&&DRAFT.id===view.id?DRAFT:null);
function go(v,how="fade"){if(v.page==="setup"){v={...v,page:"settings"};SET_OPEN.add("shop")}const was=view.page+view.id;Object.assign(view,v);render();window.scrollTo(0,0);
  if(view.page+view.id!==was){const m=document.getElementById("main");m.classList.remove("fade","from-l","from-r");void m.offsetWidth;m.classList.add(how)}}

function announceText(){
  const L=db.sync&&db.sync.last,Q={...DEFAULT_QUOTE,...(db.settings.quote||{})};
  const fresh=db.orders.filter(o=>o.status==="new").length;
  if(P.mode==="local")return "No connection to your online store. Changes are saved on this device only";
  if(P.err)return "Couldn't save online just now. Changes are kept on this device and will retry";
  if(SY.busy)return "Checking Shopify for new orders…";
  if(L&&!L.ok)return "Shopify sync isn't working right now. See Settings";
  if(L&&L.ok)return `Synced ${ago(L.at)}${fresh?` · ${fresh} new order${fresh===1?"":"s"}`:""}`;
  return "Connect Shopify in Settings to bring in Etsy and website orders";
}
const ICONS={active:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  running:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v4M4 11h2.5L4 14.5h2.5M4 17h2.5v3.500H4"/></svg>',
  restock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/></svg>',
  quotes:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>',
  templates:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="M7 9v6h10V9" stroke-dasharray="2.2 1.8"/></svg>',
  history:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  setup:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 12h4l2-5 4 10 2-5h4"/></svg>',
  settings:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/></svg>'};
// Six sections. Three of them hold more than one page, with a switch at the top
const GROUPS=[["active","Orders",["active"]],["running","Workshop",["running","tomake"]],["quotes","Quotes",["quotes"]],["emails","Emails",["emails"]],["products","Inventory",["restock","templates"]],["more","More",["history","settings","changes"]]];
const SUBS={running:"Jobs",tomake:"To make",restock:"Inventory",templates:"Templates",history:"History",settings:"Settings",changes:"What's new"},lastIn={running:"running",products:"restock",more:"history"};
ICONS.products=ICONS.restock;ICONS.emails='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3.5" y="5.5" width="17" height="13" rx="2"/><path d="M4 7l8 6 8-6"/></svg>';ICONS.more='<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5.500" cy="12" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="18.500" cy="12" r="1.800"/></svg>';
// The phone's bottom bar: each button gets the room its word needs, and the words shrink together until all of them fit, whatever text size the phone uses
let tabFit="";
function fitTabs(force){
  const bar=document.getElementById("tabbar"),w=bar.clientWidth;if(!w)return;
  const on=bar.querySelector("[aria-current] .t"),key=w+(on?on.textContent:"");if(key===tabFit&&!force)return;tabFit=key;
  bar.style.setProperty("--fit",1);
  for(let k=1,i=0;i<4;i++){const need=[...bar.querySelectorAll(".t")].reduce((a,t)=>a+t.getBoundingClientRect().width,0),room=w-6*7-4;if(need<=room)break;k*=room/need*.995;bar.style.setProperty("--fit",k.toFixed(3))}}
addEventListener("resize",()=>fitTabs(true));document.fonts?.addEventListener?.("loadingdone",()=>fitTabs(true));
function renderNav(){
  if(!db)return;
  const an=document.querySelector("#announce .wrap");if(an){if(FR.next&&FR.show)an.innerHTML=`A new version of the app is ready. <button class="lnk" data-act="freshNow">Refresh now</button>`;else an.textContent=announceText()}
  const on=view.page==="order"?(["quotes","running","emails"].includes(view.from)?view.from:(cur()&&isActive(cur())?"active":"history")):view.page,g=GROUPS.find(x=>x[2].includes(on))||GROUPS[0];
  if(lastIn[g[0]]&&view.page!=="order")lastIn[g[0]]=on;
  const fresh=db.orders.filter(o=>o.status==="new").length,nq=db.orders.filter(o=>["draft","sent"].includes(quoteState(o))).length,low=STOCK?rsLists().now.length:0,mails=lwMail.unread();
  const count={active:fresh,quotes:nq,emails:mails,products:low},say={active:"new",quotes:"open",emails:"unread",products:"to restock"};
  const html=cls=>GROUPS.map(([k,l])=>`<button data-act="nav" data-page="${lastIn[k]||k}" ${g[0]===k?'aria-current="page"':""}>${cls==="tab"?ICONS[k]:""}${count[k]?`<span class="${cls==="tab"?"badge":"n"}" aria-label="${count[k]} ${say[k]}">${count[k]}</span>`:""}<span class="t">${l}</span></button>`).join("");
  document.getElementById("tabbar").innerHTML=html("tab");fitTabs();document.getElementById("nav").innerHTML=html("top");
  const sub=document.getElementById("subnav"),many=g[2].length>1&&view.page!=="order";sub.hidden=!many;
  sub.innerHTML=many?g[2].map(k=>`<button data-act="nav" data-page="${k}" ${on===k?'aria-current="page"':""}>${SUBS[k]}${k==="restock"&&low?` <span class="n">${low}</span>`:""}</button>`).join(""):"";
}
function render(){if(db)setTimeout(pushModalRender,0);
  if(!db){document.getElementById("main").innerHTML=`<div class="skel" aria-label="Loading your orders"><div class="sk sk-h"></div><div class="sk-row">${'<div class="sk sk-c"></div>'.repeat(4)}</div>${'<div class="sk sk-o"></div>'.repeat(4)}</div>`;return}
  const sp=document.getElementById("splash");if(sp&&!sp.classList.contains("gone")){sp.classList.add("gone");setTimeout(()=>sp.remove(),300)}
  renderNav();clockBar();
  const m=document.getElementById("main");
  if(view.page==="active")m.innerHTML=renderActive();
  else if(view.page==="running")m.innerHTML=renderRunning();
  else if(view.page==="restock"){m.innerHTML=renderRestock();if(!STOCK&&!RS.busy&&!RS.err&&!RS.tried)loadStock(false)}
  else if(view.page==="templates"){if(!m.contains(lwTemplates.host))m.replaceChildren(lwTemplates.open())}   // stays put when orders sync, so a design in progress isn't disturbed
  else if(view.page==="tomake"){lwTemplates.ready();if(!m.contains(lwMarks.el))m.replaceChildren(lwMarks.el);lwMarks.paint();lwLib.shop()}
  else if(view.page==="history")m.innerHTML=renderHistory();
  else if(view.page==="changes"){m.innerHTML=renderChanges()}
  else if(view.page==="settings"){m.innerHTML=renderSettings();if(SY.perm===null)shopifyPerm().then(()=>{if(view.page==="settings")safeRender()})}
  else if(view.page==="quotes")m.innerHTML=renderQuotes();
  else if(view.page==="emails")m.innerHTML=lwMail.page();
  else if(view.page==="order"){if(!cur())return go({page:"active"});m.innerHTML=renderOrder();if(view.tab==="costing")updateTicket();}
  phNeed();if(view.page==="settings"){bkNeed();gdNeed()}lwLib.load();lwMail.load();lwMail.settle();lwMail.look();
  document.title=view.page==="order"&&cur()?`${cur().num} · LW Orders`:"LW Orders";
}

/* ---------- active ---------- */
function dueInfo(o){const d=daysUntil(o.due);if(d==null)return {txt:"No due date",cls:""};
  if(d<0)return {txt:`${-d} day${d===-1?"":"s"} overdue`,cls:"overdue"};
  if(d===0)return {txt:"Due today",cls:"soon"};
  if(d<=7)return {txt:`Due in ${d} day${d===1?"":"s"}`,cls:"soon"};
  return {txt:`Due ${fmtShort(o.due)}`,cls:""};}

function renderActive(){
  const list=db.orders.filter(isActive);
  const T=list.map(totals);
  const value=T.reduce((a,t)=>a+(isFinite(t.total)?t.total:0),0);
  const outstanding=T.reduce((a,t)=>a+(isFinite(t.balance)?t.balance:0),0);
  const hours=T.reduce((a,t)=>a+t.hrsTotal,0);
  const ex=db.orders.some(o=>o.example);
  const late=o=>{const d=daysUntil(o.due);return d!=null&&d<0},near=o=>{const d=daysUntil(o.due);return d!=null&&d>=0&&d<=7};
  const F=[["all","All",()=>true],["late","Overdue",late],["near","Due in 7 days",near],...ACTIVE.map(([k,l])=>[k,l,o=>o.status===k])].map(([k,l,f])=>({k,l,f,c:list.filter(f).length}));
  let shown=list.filter((F.find(x=>x.k===view.filter)||F[0]).f);
  shown=[...shown].sort((a,b)=>(a.due||"9999").localeCompare(b.due||"9999"));
  return `${view.missing?`<div class="banner"><span>That order isn't in this app. It may be one your sync settings leave out.</span><span>${/^\d+$/.test(view.missing)?`<a class="extlink" style="margin:0 12px 0 0" href="https://admin.shopify.com/store/1vw01b-1r/orders/${view.missing}" target="_blank" rel="noopener">Open in Shopify ↗</a>`:""}<button class="btn small ghost" data-act="missOk">Dismiss</button></span></div>`:""}${ex?`<div class="banner"><span>These are example orders so you can see how it works.</span><button class="btn small ghost" data-act="clearEx">Clear examples</button></div>`:""}
  ${lwMail.banner()}<div class="pagehead"><h1>Orders</h1><button class="btn ghost small" data-act="etsyOpen">+ Add Etsy order</button></div>
  <div class="chips" role="group" aria-label="Show">${F.filter(x=>x.k==="all"||x.c||x.k===view.filter).map(x=>`<button class="chip${x.k==="late"?" late":""}" data-act="filter" data-f="${x.k}" aria-pressed="${view.filter===x.k}">${x.l} <span>${x.c}</span></button>`).join("")}</div>
  ${list.length?`<p class="sumline"><b>${gbp0(value)}</b> of orders${outstanding>.005?` · <b>${gbp0(outstanding)}</b> to collect`:""}${hours?` · <b>${hours.toFixed(1)}h</b> bench time`:""}</p>`:""}
  ${shown.length?`<div class="orders">${shown.map(orderRow).join("")}</div>`:
   `<div class="empty"><b>${list.length?"Nothing at this stage":"No open orders"}</b>${list.length?"Pick another filter.":db.orders.length?"Start one with <strong>+ New order</strong> when a customer gets in touch.":"Bring your orders across from the desktop app in Settings, or start with <strong>+ New order</strong>.<div style=\"margin-top:12px\"><button class=\"btn\" data-act=\"nav\" data-page=\"setup\">Open Settings</button></div>"}</div>`}`;
}
// The shop's picture of the first item that has one, or else the first photo you added, or else its template's drawing
function rowPic(o){
  const i=((o.shopify&&o.shopify.items)||[]).find(x=>picOk(x.img)),p=i?null:phShown(o.id)[0];
  return i?`<img alt="" src="${esc(picAt(i.img,200))}">`:p?`<img alt="" src="${phSrc(p.thumb)}">`:lwLib.pic(o);
}
function orderRow(o){
  const t=totals(o),d=dueInfo(o),addr=String(o.customer.address||"").trim();
  return `<button class="orow ${d.cls}" data-act="open" data-id="${o.id}">
    <span class="opic" data-thumb="${esc(o.id)}">${rowPic(o)}</span>
    <span class="o-main">
      <span class="item">${esc(o.item)||"<em class='muted'>Untitled order</em>"}${o.qty>1?` × ${o.qty}`:""}</span>
      <span class="o-who"><span class="cust">${esc(o.customer.name)||"No customer yet"}</span>${addr?`<span class="addr">${esc(addr)}</span>`:""}</span>
      <span class="o-meta"><span class="num">${o.num}${o.shopify?`<span class="${o.shopify.src==="web"?"web":""}"> · ${SRC[o.shopify.src].label}</span>`:""}</span>${o.example?'<span class="tag-ex">example</span>':""}<span class="pill st-${o.status}">${STATUS[o.status]}</span></span>
    </span>
    <span class="o-due"><span class="duetag ${d.cls}">${d.txt}</span></span>
    <span class="o-money"><b>${isFinite(t.total)?gbp(t.total).replace(/\.00$/,""):"—"}</b><small>${t.balance>0.005?`<span class="owe">${gbp(t.balance)} to collect</span>`:"Paid"}${t.hasAgreed||!isFinite(t.total)?"":" · suggested"}</small></span>
  </button>`;
}

/* ---------- history ---------- */
function renderHistory(){
  const all=db.orders.filter(o=>!isActive(o));
  const q=view.q.trim().toLowerCase();
  const list=all.filter(o=>!q||[o.num,o.item,o.customer.name,o.customer.email,o.notes].join(" ").toLowerCase().includes(q))
    .sort((a,b)=>(b.completed||b.created).localeCompare(a.completed||a.created));
  const done=all.filter(o=>o.status==="completed"),T=done.map(totals);
  const rev=T.reduce((a,t)=>a+t.total,0),prof=T.reduce((a,t)=>a+t.profitTotal,0),
        take=T.reduce((a,t)=>a+t.takeHomeTotal,0),hrs=T.reduce((a,t)=>a+t.hrsTotal,0);
  const hv=view.hv||"list",tabs=`<div class="chips" role="group" aria-label="View"><button class="chip" data-act="histView" data-f="list" aria-pressed="${hv==="list"}">Orders</button><button class="chip" data-act="histView" data-f="month" aria-pressed="${hv==="month"}">By month</button></div>`;
  if(hv==="month")return `<div class="pagehead"><h1>Order history</h1></div>${tabs}${renderMonths(done)}`;
  return `<div class="pagehead"><h1>Order history</h1>
    <input class="search" type="search" id="histSearch" placeholder="Search customer, item, order no." value="${esc(view.q)}"></div>${tabs}
  <div class="summary">
    <div><b>${done.length}</b><span>Completed</span></div>
    <div><b>${gbp0(rev)}</b><span>Revenue</span></div>
    <div><b>${gbp0(prof)}</b><span>Profit after your wage</span></div>
    <div><b>${hrs?gbp(take/hrs):"—"}</b><span>Earned per bench hour</span></div>
  </div>
  ${list.length?`<div class="tablewrap"><table>
    <thead><tr><th>Order</th><th>Item</th><th class="tbl-hide">Customer</th><th class="tbl-hide">Finished</th><th class="tbl-hide">Status</th><th class="r">Price</th><th class="r tbl-hide">Profit</th></tr></thead>
    <tbody>${list.map(o=>{const t=totals(o);return `<tr data-act="open" data-id="${o.id}" tabindex="0">
      <td style="font-family:var(--f-mono);font-size:.85rem">${o.num}${o.example?'<span class="tag-ex">example</span>':""}</td>
      <td>${esc(o.item)||"—"}${o.qty>1?` × ${o.qty}`:""}</td><td class="tbl-hide">${esc(o.customer.name)||"—"}</td>
      <td class="tbl-hide">${fmtDate(o.completed)}</td><td class="tbl-hide"><span class="pill st-${o.status}">${STATUS[o.status]}</span></td>
      <td class="r">${o.status==="cancelled"?"—":gbp(t.total)}</td><td class="r tbl-hide">${o.status==="cancelled"?"—":gbp(t.profitTotal)}</td></tr>`}).join("")}</tbody>
  </table></div>`:`<div class="empty"><b>${all.length?"No matches":"No finished orders yet"}</b>${all.length?"Try a different search.":"Orders move here when you mark them completed or cancelled."}</div>`}`;
}

/* ---------- By month: what came in, what it cost, what was left ---------- */
function monthRows(done){
  const by=new Map();
  done.forEach(o=>{const t=totals(o),k=(o.completed||o.created||"").slice(0,7);if(!k)return;
    const m=by.get(k)||{k,n:0,sales:0,mats:0,fees:0,hrs:0,profit:0,take:0,uncosted:0,items:new Map()};
    const mats=t.cost*t.q+t.exCost-t.labour*t.q-t.over*t.q;   // leather and materials only
    m.n++;m.sales+=t.total||0;m.mats+=isFinite(mats)?Math.max(0,mats):0;m.fees+=(t.fees||0)*t.q;m.hrs+=clockMs(o)?clockHrs(o):t.hrsTotal;m.profit+=t.profitTotal||0;m.take+=t.takeHomeTotal||0;
    if(!(t.cost>0))m.uncosted++;
    const name=String(o.item||"Untitled").split(" + ")[0].split(/ [-–—|] /)[0].replace(/,.*$/,"").trim()||"Untitled",it=m.items.get(name)||{name,n:0,sales:0,profit:0};
    it.n+=t.q;it.sales+=t.total||0;it.profit+=t.profitTotal||0;m.items.set(name,it);by.set(k,m)});
  return [...by.values()].sort((a,b)=>b.k.localeCompare(a.k));
}
const monthName=k=>new Date(k+"-01T12:00:00").toLocaleDateString("en-GB",{month:"long",year:"numeric"});
function renderMonths(done){
  const M=monthRows(done);if(!M.length)return `<div class="empty"><b>No finished orders yet</b>Months appear here as orders are completed.</div>`;
  const sel=M.find(m=>m.k===view.hm)||M[0],top=[...sel.items.values()].sort((a,b)=>b.sales-a.sales);
  return `<div class="tablewrap"><table><thead><tr><th>Month</th><th class="r">Orders</th><th class="r">Sales</th><th class="r tbl-hide">Leather &amp; materials</th><th class="r tbl-hide">Fees</th><th class="r tbl-hide">Bench hours</th><th class="r">Profit after your wage</th><th class="r tbl-hide">Per bench hour</th></tr></thead>
    <tbody>${M.map(m=>`<tr data-act="histMonth" data-k="${m.k}" tabindex="0" ${m===sel?'class="sel"':""}><td>${monthName(m.k)}</td><td class="r">${m.n}</td><td class="r">${gbp0(m.sales)}</td><td class="r tbl-hide">${gbp0(m.mats)}</td><td class="r tbl-hide">${gbp0(m.fees)}</td><td class="r tbl-hide">${m.hrs?m.hrs.toFixed(1):"—"}</td><td class="r">${gbp0(m.profit)}</td><td class="r tbl-hide">${m.hrs?gbp(m.take/m.hrs):"—"}</td></tr>`).join("")}</tbody></table></div>
  <h2 style="margin-top:22px">${monthName(sel.k)}: by product</h2>
  <div class="tablewrap"><table><thead><tr><th>Product</th><th class="r">Made</th><th class="r">Sales</th><th class="r">Profit</th></tr></thead>
    <tbody>${top.map(i=>`<tr><td>${esc(i.name)}</td><td class="r">${i.n}</td><td class="r">${gbp0(i.sales)}</td><td class="r">${gbp0(i.profit)}</td></tr>`).join("")}</tbody></table></div>
  <p class="hint" style="margin-top:10px">Counted by the month each order was finished. Tap a month to see its products.${sel.uncosted?` ${sel.uncosted} order${sel.uncosted===1?" in this month has":"s in this month have"} no costing yet, so ${sel.uncosted===1?"its":"their"} costs count as nothing and the profit is higher than it really was. Fill in the Costing tab on ${sel.uncosted===1?"it":"them"} to fix that.`:""}</p>`;
}

/* ---------- settings ---------- */
// One page for everything you set once. Each part folds to a line that says how it stands
const SET_OPEN=new Set();
/* ---------- What's new: every version since 1.0, newest first. Add a line here with each change ---------- */
const CHANGES=[{"v": "Online", "d": "2 Jan", "c": ["LightBurn files on phones and iPads: every file can now be picked, and a LightBurn file is recognised by what's inside it, even if its name changed on the way, such as .txt or (1) added by a download.","iPad and iPhone: the app can be installed from Safari with Share, then Add to Home Screen. It opens full screen with its own icon.","Templates on orders, enquiries and quotes: the small picture now shows the full drawing, and tapping it or View always opens the detailed view. Older templates that only have an outline get a Full drawing button to pick the LightBurn file again.","Templates added to a quote from the Templates tab: View in detail now shows the whole pattern to scale, with the stitch holes, fold lines and labels, on separate layers you can show or hide.","Templates already on your orders get their full drawing automatically when the same LightBurn file is in your templates library.","Templates, Purses: a squeeze coin purse. Two matching panels with a channel at the top for a squeeze frame, sewn inside out and turned. It starts at the size for an 8.5 cm frame. Put in your own frame size and the height you want, and it sizes itself.","Orders and quotes: View in detail on a template opens it full screen, to scale in millimetres. Pinch or use + and − to zoom, drag to move round, turn the 10 mm grid on or off, show or hide each LightBurn layer, and use Measure to tap two points for the distance between them. Templates imported before today show their outline. Pick the file again on the order for the full drawing.","Templates, Wallets: a case card holder. One strip with a bottom fold, a flap that tucks under a band across the front, fold relief cut-outs and a thumb notch. Set the number of cards and it sizes itself."]},{"v": "Online", "d": "1 Jan", "c": ["Templates, Small goods: six more key holders, with sizes taken from common shop-bought ones: loop key fob, motel key fob, key organiser, six-hook key case, car key pouch and wrist key strap.", "The Products tab is now called Inventory, on the app and the widget.", "Templates: every style has a new picture, drawn like a pattern book, with its real measurements marked on it. Most also show a second view, such as a wallet closed or a bag from the side.", "Templates: a new Watch straps section with six styles: classic tapered, straight, racing, single layer, one-piece pass-through and bund with pad."]}, {"v": "Online", "d": "31 Dec", "c": ["Templates: a new Small goods section with a leather bookmark, a cable tidy and a key wrap.", "Templates: zip-around styles now tell you the right length of zip to buy. It was showing about double.", "Templates: the vertical trifold now shows its true closed width, and the panel that folds in first is 2 mm narrower so it tucks in.", "Templates: cards are stepped on the Zip card purse and the ID holder with card pockets, so you can see each one. The purse is now 90 mm tall to make room.", "Templates: a new bag, Half-moon laced bag. The sides are laced on instead of stitched, and a ring through the flap closes it.", "Templates: a new wallet style, Stepped bifold. The pocket tops step down towards the fold, with 3 cards a side, a cash pocket and a hidden pocket behind each side.", "Your To make list has moved into Workshop, in its own tab next to Jobs.", "Templates: bookmark the ones you want to make. They're listed in To make, in Workshop. Drag them into the order you'll make them, and press Made as you finish each one. It's the same list on your phone and PC.", "Templates: a new passport holder style, Slanted card pocket. It has a tall front pocket with a slanted card slot, and a narrow pocket at the back."]}, {"v": "Online", "d": "29 Dec", "c": ["New enquiries on the Emails page have a Make a quote button. It fills in the customer's name, email and phone, and puts what they asked for in the notes.", "The Emails page is now as wide as the Orders page.", "Dismiss an email that came to nothing, and close its quote at the same time if there is one. If they write again, it comes back.", "The Emails page shows live work: new enquiries, open quotes and orders not finished yet. Once an order is finished its emails stay on the order, and a new reply brings them back until you've read it.", "An email conversation can go with several quotes and orders, and shows on each one. Open it to add more or take one off.", "Phone: all six buttons along the bottom now fit, whatever text size your phone uses.", "Emails has its own tab, with a count of the ones you haven't read.", "Emails can be listed newest or oldest first: tap the button at the top of the Emails page. Website enquiries now show the customer's name.", "Customer emails: once set up in Settings, Customer emails, they match themselves to your quotes and orders by email address and show there. New enquiries, the ones in your Live Enquiries label in Gmail, wait on the Emails page, where one tap starts a quote.", "Backups can also go to your own Google Drive every night, keeping the last 7: Settings, Backups, Connect Google Drive.", "Your logo is half as big again and sits in the middle of the top bar."]}, {"v": "1.32", "d": "27 Dec", "c": ["Widget: each order is now two lines and a little smaller, so more fit on the widget. The size or colour sits on the second line beside the customer."]}, {"v": "1.31", "d": "27 Dec", "c": ["Widget: the logo is half as big again."]}, {"v": "1.29", "d": "27 Dec", "c": ["Widget: the restock list says “Checked 12:16 PM” so the time fits beside the logo."]}, {"v": "1.28", "d": "27 Dec", "c": ["Widget: the Orders and Restock switch is quieter. The list showing is underlined instead of filled in black.", "Widget: your logo at the top centre. Tapping it opens the app."]}, {"v": "1.27", "d": "27 Dec", "c": ["Behind-the-scenes checks only."]}, {"v": "1.26", "d": "27 Dec", "c": ["Inventory: put the To restock list in your own order with Change order and the up and down arrows. Sort by need puts it back.", "Widget: Orders and Restock buttons at the top. Restock shows the list in your order, how many to make and what's in stock."]}, {"v": "Online", "d": "24–25 Dec", "c": ["Remove a template from a quote or order. Its drawing and its leather pieces go with it.", "Template drawings show in the orders list, and an imported LightBurn file counts as the order's template.", "Swipe left and right to move between tabs on a phone.", "Faster: orders show straight away when the app opens, and History and Templates are quicker."]}, {"v": "1.25", "d": "24 Dec", "c": ["Widget: an enquiry with no picture shows the outline of its template."]}, {"v": "1.24", "d": "24 Dec", "c": ["Quote follow-ups: a nudge after a week with no answer, on the Quotes tab and in the morning summary."]}, {"v": "1.23", "d": "24 Dec", "c": ["Clock on and off a job to record real bench time. The job you're clocked on to ticks on the widget."]}, {"v": "1.20", "d": "23 Dec", "c": ["New quotes are only saved when you press Create quote, so no more blank quotes.", "Enquiries show on the widget."]}, {"v": "1.19", "d": "23 Dec", "c": ["Widget: no Open button. The title opens the app."]}, {"v": "1.18", "d": "22 Dec", "c": ["Templates tab: leather patterns for LightBurn, your own template files linked to SKUs, folders, and adding a template's leather to a quote.", "Open on Etsy, for Etsy orders' personalisation.", "A tidier five-part menu: Orders, Workshop, Quotes, Products and More. Settings in one page.", "Workshop opens one job at a time. Costing leads with the price.", "The app refreshes itself when a new version is live, never mid-task.", "Widget: buttons for each part of the app."]}, {"v": "1.17", "d": "19 Dec", "c": ["Widget: the title, orders and pictures always update together."]}, {"v": "1.16", "d": "19 Dec", "c": ["Stock count on Inventory (it was called Restock), sent to Shopify, with item pictures.", "Morning summary notification, leather and materials stock, and a monthly summary.", "Top menu as buttons, and a general polish: tidier order rows, summary cards and flame accents."]}, {"v": "1.14", "d": "17 Dec", "c": ["Item pictures on the widget."]}, {"v": "1.13", "d": "17 Dec", "c": ["The customer's address under their name on Active orders, and a picture of the item on each order.", "New order alerts show the sale value."]}, {"v": "1.12", "d": "15 Dec", "c": ["The app updates itself. No more downloading a file each time.", "Shop pictures on store orders."]}, {"v": "1.9", "d": "15 Dec", "c": ["Nightly backups, recently deleted orders, and photos on orders."]}, {"v": "1.6", "d": "15 Dec", "c": ["Fixed the app closing as it opened on Android 14 and later.", "Widget: only hides orders that Shopify says were sent or cancelled."]}, {"v": "1.2", "d": "15 Dec", "c": ["Home screen widget and new order alerts."]}, {"v": "1.0", "d": "15 Dec", "c": ["LW Orders moves online: your orders shared between your phone and PC, connected to Shopify.", "The Android app, with links straight to one order and the phone's Back button."]}];
function renderChanges(){const mine=window.AndroidBridge&&AndroidBridge.version?String(AndroidBridge.version()):"";
  return `<div class="wrap"><h1>What's new</h1><p class="hint">Every change since version 1.0, newest first. Changes marked Online were live straight away, with no app update.</p>
  ${CHANGES.map(x=>`<section class="card chg"><h2>${x.v==="Online"?"Online":"Version "+esc(x.v)}<span>${esc(x.d)}</span>${mine&&mine===x.v?`<b class="here">On this phone</b>`:""}</h2><ul>${x.c.map(l=>`<li>${esc(l)}</li>`).join("")}</ul></section>`).join("")}</div>`}
function renderSettings(){
  const s=db.settings,Q={...DEFAULT_QUOTE,...(s.quote||{})},sy=db.sync;
  const sf=(k,l,step=".01")=>`<div><label for="s-${k}">${l}</label><input type="number" id="s-${k}" data-s="${k}" step="${step}" min="0" value="${esc(s[k])}"></div>`;
  const L=db.sync.last,perm=SY.perm;
  const connected=L&&L.ok;
  const status=SY.busy?`<div class="syncline"><span class="dot"></span><span>Checking Shopify…</span></div>`
    :connected?`<div class="syncline"><span class="dot ok"></span><span>Connected to <strong>LW Leatherworking</strong> · last synced ${ago(L.at)}</span></div>`
    :L&&!L.ok?`<div class="syncline"><span class="dot bad"></span><span><strong>Last sync didn't work.</strong> ${esc(L.error||"")}</span></div>`
    :`<div class="syncline"><span class="dot"></span><span><strong>Not connected yet.</strong> Press Connect Shopify.</span></div>`;
  const where=P.mode==="online"?`<div class="syncline"><span class="dot ok"></span><span>Saved in your own online store. You can see it on any phone or computer where you've signed in with your passcode.</span></div>`
    :P.mode==="local"?`<div class="syncline"><span class="dot bad"></span><span><strong>No connection to your online store.</strong> Changes are saved in this browser only.</span></div>`
    :`<div class="syncline"><span class="dot"></span><span>Connecting…</span></div>`;
  const box=(k,l)=>`<label class="check" style="text-transform:none;letter-spacing:0;font-size:.9rem;color:var(--ink);font-weight:500"><input type="checkbox" id="sy-${k}" data-sysrc="${k}" ${sy.sources[k]?"checked":""}> ${l}</label>`;

  const F=(k,title,dig,html,warn)=>`<details class="card fold" data-set="${k}" ${SET_OPEN.has(k)?"open":""}><summary><h2>${title}</h2><span class="dig ${warn?"owe":""}">${dig}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div>${html}</div></details>`;
  const last=BK.data&&BK.data.backups[0],nl=LTH().length;
  return `<div class="pagehead"><h1>Settings</h1></div><div class="setlist">
  ${F("shop","Shopify and Etsy",SY.busy?"Checking…":connected?`Synced ${ago(L.at)}`:L?"Not working":"Not connected",`
      ${status}
      <div class="setup-actions">
        <button class="btn" data-act="syncNow" ${SY.busy?"disabled":""}>${connected?"Sync now":"Connect Shopify"}</button>
        ${perm==="denied"?`<button class="btn ghost" data-act="managePerms">Turn Shopify access back on</button>`:""}
      </div>
      <p style="margin:0 0 16px"><a class="extlink" href="https://admin.shopify.com/store/1vw01b-1r?ui_locales=en-GB" target="_blank" rel="noopener">Open Shopify admin ↗</a> &nbsp; <a class="extlink" href="/check">Connection page</a></p>
    ${L&&L.customerBlocked?`<p class="hint" style="margin:0 0 12px">Customer names and addresses aren't coming through yet. See "protected customer data" in the setup guide.</p>`:""}
    <label style="margin-bottom:6px">Bring in orders from</label>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:14px">${box("etsy","Etsy")}${box("web","Website")}${box("pos","Market (Shopify POS)")}${box("draft","Draft orders")}</div>
    <div class="fields" style="grid-template-columns:1fr 1fr">
      <div><label for="sy-leadDays">Days to make (sets due date)</label><input type="number" min="0" step="1" id="sy-leadDays" data-sy="leadDays" value="${esc(sy.leadDays)}"></div>
      <div><label for="sy-since">Ignore orders before</label><input type="date" id="sy-since" data-sy="since" value="${esc(sy.since||"")}"></div></div>
    <label class="check" style="margin-top:12px;text-transform:none;letter-spacing:0;font-size:.9rem;color:var(--ink);font-weight:500"><input type="checkbox" id="sy-importHistory" data-sy="importHistory" ${sy.importHistory?"checked":""}> Put orders already dispatched straight into History</label>`,!SY.busy&&!connected)}
  ${F("price","Prices and costing",`${gbp(n(s.rate)).replace(/\.00$/,"")} an hour · ${n(s.margin)}% margin`,`<p class="hint">Used for new orders. Existing ones keep their own figures.</p>
    <div class="fields">${sf("rate","Hourly rate £",".5")}${sf("waste","Offcut waste %","1")}${sf("hidePrice","Hide / side price £")}${sf("hideSize","Hide size sq ft",".1")}
    ${sf("overHr","Overhead £ / bench hour",".1")}${sf("overFlat","Overhead £ per item",".1")}${sf("margin","Profit margin %","1")}
    <div><label for="s-channel">Usual sales channel</label><select id="s-channel" data-s="channel">${Object.entries(CHANNELS).map(([k,c])=>`<option value="${k}" ${s.channel===k?"selected":""}>${c.label}</option>`).join("")}</select></div>
    <div><label for="s-rounding">Round prices</label><select id="s-rounding" data-s="rounding">${roundOpts(s.rounding)}</select></div>
    <div><label for="s-vat">VAT</label><select id="s-vat" data-s="vat"><option value="0" ${s.vat=="0"?"selected":""}>Not registered</option><option value="20" ${s.vat=="20"?"selected":""}>Add 20%</option></select></div></div>`)}
  ${F("lth","Your leathers",nl?`${nl} saved`:"None saved",`<div id="leathersCard"><p class="hint">Each leather you buy and its price. These appear in the Leather drop-down on every order's Costing tab. Fill in the hide price and size and the £ per sq ft is worked out for you, or just type the £ per sq ft. Changing a price here doesn't alter orders you've already costed.</p>
    ${view.id&&db.orders.some(x=>x.id===view.id)?`<p style="margin:0 0 10px"><button class="btn ghost small" data-act="open" data-id="${esc(view.id)}" data-tab="costing">← Back to the order's costing</button></p>`:""}
    ${LTH().length?`<div class="row lth-line line-head" aria-hidden="true"><span>Leather</span><span>Hide £</span><span>Size sq ft</span><span>£ / sq ft</span><span></span></div>`:""}
    <div class="lines">${LTH().map((x,i)=>`<div class="row lth-line"><input type="text" aria-label="Leather name" placeholder="e.g. Buttero 4oz Dark Brown" data-lth="name" data-i="${i}" value="${esc(x.name)}">
      <input type="number" step=".01" min="0" aria-label="Hide or side price £" placeholder="Hide £" data-lth="hidePrice" data-i="${i}" value="${esc(x.hidePrice)}">
      <input type="number" step=".1" min="0" aria-label="Hide size sq ft" placeholder="Sq ft" data-lth="hideSize" data-i="${i}" value="${esc(x.hideSize)}">
      <input type="number" step=".01" min="0" aria-label="£ per sq ft" placeholder="£/sq ft" id="lth-rate-${i}" data-lth="rate" data-i="${i}" value="${esc(x.rate)}">
      <button class="x" data-act="delLeather" data-i="${i}" aria-label="Remove leather">×</button></div>`).join("")}</div>
    <button class="add" data-act="addLeather">+ Add leather</button></div>`)}
  ${F("stage","Workshop stages",`${s.stages.length} stages`,`<p class="hint">One per line. New orders start with these in the labour list.</p>
    <textarea id="s-stages" data-s="stages">${esc(s.stages.join("\n"))}</textarea>`)}
  ${F("quote","Quotes","PDF and message wording",`<h3>On the PDF</h3>
    <div class="fields">
      ${["tagline","website","phone","email"].map(k=>`<div class="${k==="tagline"?"span2":""}"><label for="sq-${k}">${{tagline:"Tagline under your name",website:"Website",phone:"Phone",email:"Email"}[k]}</label><input type="text" id="sq-${k}" data-sq="${k}" value="${esc(Q[k])}"></div>`).join("")}
      <div><label for="sq-validDays">Quotes valid for (days)</label><input type="number" min="1" step="1" id="sq-validDays" data-sq="validDays" value="${esc(Q.validDays)}"></div></div>
    <div style="margin-top:10px"><label for="sq-terms">About your piece / terms</label><textarea id="sq-terms" data-sq="terms">${esc(Q.terms)}</textarea></div><h3 style="margin-top:22px">In the message</h3><p class="hint">The standard wording for the plain-text message on each quote. You can use {firstname}, {name} and {item} and they'll be filled in from the order. Orders where you've already edited the message keep your edits until you press Rebuild from order.</p>
    <div style="display:flex;flex-direction:column;gap:10px">
      <div><label for="sq-msgIntro">Opening (after the quote number)</label><textarea id="sq-msgIntro" data-sq="msgIntro" style="min-height:70px" placeholder="e.g. Hi {firstname}, thanks for getting in touch about the {item}. Here's your quote:">${esc(Q.msgIntro)}</textarea></div>
      <div><label for="sq-msgOutro">Closing paragraph</label><textarea id="sq-msgOutro" data-sq="msgOutro" style="min-height:70px">${esc(Q.msgOutro)}</textarea></div>
      <div><label for="sq-msgSignoff">Sign-off</label><textarea id="sq-msgSignoff" data-sq="msgSignoff" style="min-height:90px">${esc(Q.msgSignoff)}</textarea></div>
    </div>`)}
  ${F("mail","Customer emails",lwMail.setDigest(),lwMail.settings(),lwMail.setBad())}
  ${F("back","Backups and deleted orders",last?`Last copy ${bkWhen(last.at)}`:"Every night",`
    <p class="hint" style="margin:0 0 12px">Every night at about 2am, a copy of all your orders, quotes and settings is kept online for 30 days, plus one a month for a year.</p>
    <div id="bkBox">${bkHtml()}</div>
    <h2 style="margin-top:20px">Google Drive</h2>
    <div id="gdBox">${gdHtml()}</div>
    <h2 style="margin-top:20px">Your own copy</h2>
    <p class="hint" style="margin:0 0 12px">Save a file now and then and keep it somewhere separate, like Google Drive. Photos aren't in it: save the ones you want from the order.</p>
    <p style="margin:0 0 12px;font-size:.9rem">Last saved: <strong>${db.lastBackup?fmtDate(db.lastBackup):"never"}</strong> · ${db.orders.length} orders</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="export">Export backup</button><button class="btn ghost" data-act="import">Restore from backup</button></div>
    <div id="importConfirm"></div>
    <details class="more"><summary>Moving from the old desktop app</summary><p class="hint">In the old app: Settings &gt; Export backup. Then press Restore from backup here and choose that file. It replaces what's in this app now.</p></details>`)}
  ${F("dev","This device",P.mode==="online"?"Signed in":P.mode==="local"?"No connection":"Connecting…",`${where}
    ${window.AndroidBridge&&AndroidBridge.checkUpdate?`<p class="hint" style="margin:0 0 12px">Version ${esc(AndroidBridge.version())} on this phone.</p><button class="btn ghost" data-act="appUpdate">Check for updates</button>`:`<p class="hint" style="margin:0 0 12px">To add it to another phone, open this page's address there, sign in, then choose Add to Home screen in the browser's menu.</p>`}
    <form method="post" action="/logout" style="margin-top:12px"><button class="btn ghost small">Sign out on this device</button></form>`,P.mode==="local")}
  </div>`;
}
document.addEventListener("click",e=>{const s=e.target.closest("[data-set]>summary");if(!s)return;const k=s.parentElement.dataset.set;s.parentElement.open?SET_OPEN.delete(k):SET_OPEN.add(k)});
const roundOpts=v=>[["5","Up to nearest £5"],["1","Up to nearest £1"],["99","To £x.99"],["0","No rounding"]].map(([k,l])=>`<option value="${k}" ${String(v)===k?"selected":""}>${l}</option>`).join("");

/* ---------- order detail ---------- */
/* ---------- Clocking on and off a job: real bench time. One job at a time ---------- */
const clockOn=()=>db&&db.orders.find(o=>o.clock&&o.clock.run);
const clockMs=o=>{const c=o.clock;if(!c)return 0;return (c.s||[]).reduce((a,x)=>a+Math.max(0,x.b-x.a),0)+(c.run?Math.max(0,Date.now()-c.run):0)};
const clockHrs=o=>clockMs(o)/36e5;
const hms=ms=>{const s=Math.floor(ms/1000);return `${Math.floor(s/3600)}:${String(Math.floor(s/60)%60).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`};
const LONG=10*36e5;   // longer than this, you probably forgot to clock off
function clockStop(o,at){const c=o.clock;if(!c||!c.run)return;at=Math.max(c.run,Math.min(at||Date.now(),Date.now()));(c.s=c.s||[]).push({a:c.run,b:at});c.run=null;addLog(o,`Clocked off (${hms(at-c.s[c.s.length-1].a).replace(/:\d\d$/,"")} on the job)`)}
function clockStart(o){const other=clockOn();if(other&&other!==o){if(Date.now()-other.clock.run>LONG){toast(`Stop the clock on ${other.num} first: it's been running since ${clockWhen(other.clock.run)}`);return}clockStop(other)}
  o.clock=o.clock||{s:[],run:null};o.clock.run=Date.now();addLog(o,"Clocked on");}
const clockWhen=t=>new Date(t).toLocaleString("en-GB",{weekday:"short",hour:"2-digit",minute:"2-digit"});
function clockBtn(o){if(!isActive(o)||o===DRAFT)return "";const on=o.clock&&o.clock.run;
  return `<button class="btn ${on?"flame":"ghost"} clockb" data-act="clock" data-id="${esc(o.id)}">${on?`Stop · <span data-clock="${esc(o.id)}">${hms(clockMs(o))}</span>`:clockMs(o)?`Start · ${hms(clockMs(o)).replace(/:\d\d$/,"")} so far`:"Start clock"}</button>`}
function clockBar(){const el=document.getElementById("clockbar");if(!el)return;const o=clockOn();el.hidden=!o;if(!o){el.innerHTML="";return}
  const long=Date.now()-o.clock.run>LONG,d=new Date(o.clock.run),loc=new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,16);
  el.innerHTML=long?`<span><strong>Still clocked on to ${esc(o.num)}</strong> since ${clockWhen(o.clock.run)}. When did you stop?</span><span class="cbtns"><input type="datetime-local" id="clockEnd" value="${loc}" min="${loc}" aria-label="When you stopped"><button class="btn small" data-act="clockEnd" data-id="${esc(o.id)}">Save</button><button class="btn small ghost" data-act="clock" data-id="${esc(o.id)}">Stop now</button></span>`
    :`<span>Clocked on: <strong>${esc(o.num)}</strong> ${esc(o.item||"")} · <span data-clock="${esc(o.id)}">${hms(clockMs(o))}</span></span><span class="cbtns"><button class="btn small ghost" data-act="clockOpen" data-id="${esc(o.id)}">Open</button><button class="btn small" data-act="clock" data-id="${esc(o.id)}">Stop</button></span>`}
setInterval(()=>{if(!db)return;document.querySelectorAll("[data-clock]").forEach(e=>{const o=db.orders.find(x=>x.id===e.dataset.clock);if(o)e.textContent=hms(clockMs(o))})},1000);
// Average real time for a product, from finished orders, to sharpen quotes
function clockAvg(name){const k=String(name||"").trim().toLowerCase();if(!k)return null;
  const L=db.orders.filter(o=>!isActive(o)&&clockMs(o)>0&&String(o.item||"").trim().toLowerCase()===k);if(!L.length)return null;
  return {h:L.reduce((a,o)=>a+clockHrs(o)/Math.max(1,n(o.qty)),0)/L.length,n:L.length}}

function renderOrder(){
  const o=cur(),t=totals(o),open=isActive(o),draft=o===DRAFT;
  const tabs=[["info","Info"],["costing","Costing"],["quote","Quote"]];
  const backTo=["quotes","running","emails"].includes(view.from)?view.from:(open?"active":"history");
  return `<button class="back" data-act="nav" data-page="${backTo}">← ${{quotes:"Quotes",emails:"Emails",running:"Workshop",active:"Orders",history:"History"}[backTo]}</button>
  <div class="ohead">
    <div><div class="meta">${o.num} · ${open&&o.due?`<span class="${dueInfo(o).cls==="overdue"?"owe":""}">${dueInfo(o).txt}</span>, ${fmtShort(o.due)}`:`ordered ${fmtDate(o.created)}`}${o.example?' <span class="tag-ex">example</span>':""}</div>
      <h1 id="oTitle">${esc(o.item)||"New order"}</h1>
      <div class="muted" id="oCust">${esc(o.customer.name)||"No customer yet"}</div></div>
    <div class="statusbox">
      ${draft?"":`<select id="statusSel" aria-label="Order status">${[...ACTIVE,...CLOSED].map(([k,l])=>`<option value="${k}" ${o.status===k?"selected":""}>${l}</option>`).join("")}</select>`}
      ${clockBtn(o)}
      ${draft?"":open?`<button class="btn" data-act="complete">Mark completed</button>`:`<button class="btn ghost" data-act="reopen">Reopen</button>`}
      ${o.shopify||draft?"":shopHeadBtn(o)}
    </div>
  </div>
  ${draft?`<div class="draftbar"><span><strong>New quote, not saved yet.</strong> Fill in what you know, then create it. Nothing is kept until you do.</span>
    <span class="draftbtns"><button class="btn ghost" data-act="draftDrop">Discard</button><button class="btn flame" data-act="draftMake">Create quote</button></span></div>`:""}
  ${draft?"":chaseBar(o)}
  <div class="tabs" role="tablist">${tabs.map(([k,l])=>`<button role="tab" data-act="tab" data-tab="${k}" aria-selected="${view.tab===k}">${l}</button>`).join("")}</div>
  ${view.tab==="info"?renderInfo(o,t):view.tab==="costing"?renderCosting(o):renderQuote(o)}`;
}
function f(o,path,label,type="text",extra=""){
  const v=path.split(".").reduce((a,k)=>a?.[k],o);
  return `<div ${extra}><label for="f-${path}">${label}</label><input type="${type}" id="f-${path}" data-f="${path}" value="${esc(v)}"${type==="number"?' step="any" min="0"':""}></div>`;
}
// Sections on an order that fold away. What's in them shows on the closed line, and one that holds something you'd need to see starts open
const KEY_FOLD="lwOrders.folds.v1";let FOLD_KEEP={};try{FOLD_KEEP=JSON.parse(localStorage.getItem(KEY_FOLD)||"{}")||{}}catch(_){}
const FOLD_NOW={};
const foldKey=o=>o.shopify?"shop":"hand";
function foldInfo(o){
  const t=totals(o),c=o.customer,j=(...a)=>a.map(x=>String(x??"").trim()).filter(Boolean),ex=(o.extras||[]).filter(exOn),sp=specOf(o.spec),ph=phList(o.id).length,note=runNote(o),hand=!o.shopify,paid=isFinite(t.total)&&t.balance<=.005;
  return{customer:[j(c.name,c.address,c.phone,c.email).join(" · ")||"No customer yet",hand],
    order:[j(n(o.qty)>1?`${o.qty} of them`:"",o.due?`due ${fmtShort(o.due)}`:"no due date").join(" · "),hand],
    notes:[note.split("\n")[0]||"None",!!note||hand],spec:[sp.join(" · ")||"Nothing added",(hand?sp:sp.filter(x=>!/^Personalisation:/.test(x))).length>0||["enquiry","quoted"].includes(o.status)],
    extras:[ex.length?ex.map(x=>x.desc||"Extra item").join(", "):"None",(o.extras||[]).length>0],emails:lwMail.digest(o),photos:[ph?`${ph} photo${ph===1?"":"s"}`:"None",ph>0],
    money:[isFinite(t.total)?`${gbp(t.total)} · ${paid?"paid":gbp(t.balance)+" to collect"}${t.hasAgreed?"":" · suggested price"}`:"No price yet",!paid],
    log:[`${o.log.length} note${o.log.length===1?"":"s"}`,false],del:["",false]}}
const foldOpen=(o,k,def)=>FOLD_NOW[o.id+k]??((FOLD_KEEP[foldKey(o)]||{})[k]||def);
function fold(o,F,k,title,body,attr=""){const[d,def]=F[k];return `<details class="card fold" data-fold="${k}" ${foldOpen(o,k,def)?"open":""} ${attr}><summary><h2>${title}</h2><span class="dig">${esc(d)}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div>${body}</div></details>`}
// Keeps the closed lines right as you type, and opens Photos when there turn out to be some
function foldSync(){const o=cur();if(!o||view.page!=="order"||view.tab!=="info")return;const F=foldInfo(o);
  main.querySelectorAll("[data-fold]").forEach(e=>{const k=e.dataset.fold;e.querySelector(".dig").textContent=F[k][0];if(k==="photos"&&!e.open&&foldOpen(o,k,F[k][1]))e.open=true})}
document.addEventListener("click",e=>{const s=e.target.closest("[data-fold]>summary"),o=s&&cur();if(!o)return;const k=s.parentElement.dataset.fold,to=!s.parentElement.open,g=foldKey(o);
  FOLD_NOW[o.id+k]=to;FOLD_KEEP[g]={...(FOLD_KEEP[g]||{}),[k]:to};if(!to)delete FOLD_KEEP[g][k];try{localStorage.setItem(KEY_FOLD,JSON.stringify(FOLD_KEEP))}catch(_){}});
const tip=t=>`<details class="tip"><summary aria-label="What's this?">?</summary><p class="hint">${t}</p></details>`;
// What was bought: the first thing you see on an order from the website or Etsy
function makeCard(o){
  const sh=o.shopify,nid=String(sh.id).split("/").pop(),per=String(o.spec.personalisation||"").trim();
  return `<section class="card make"><div class="makehead"><h2>To make</h2><span>${etsyBtn(o)}<a class="extlink" href="https://admin.shopify.com/store/1vw01b-1r/orders/${encodeURIComponent(nid)}" target="_blank" rel="noopener">Open in Shopify ↗</a></span></div>
    <ul class="made">${(sh.items||[]).map((li,i)=>`<li>${picBtn(li.img,li.title)}<span><b>${li.qty>1?`${li.qty} × `:""}${esc(li.title)}</b>${li.variant?`<span class="var">${esc(li.variant)}</span>`:""}${li.sku?`<small>${esc(li.sku)}</small>`:""}${lwLib.chip(li.sku,o)}${lwLib.ownChip(o,String(i))}</span><span class="pr">${gbp(li.price)}</span></li>`).join("")}</ul>${lwLib.ownChip(o,"rest")}
    ${per?`<p class="per"><small>Personalisation</small>${esc(per)}</p>`:sh.receipt?`<p class="hint" style="margin:10px 0 0">Etsy doesn't pass on personalisation. If there is some, open the order on Etsy and type it in under Specification.</p>`:""}</section>`}
function renderInfo(o,t){
  const F=foldInfo(o),D=(...a)=>fold(o,F,...a);
  return `<div class="two"><div class="stack">
  ${o.shopify?makeCard(o):lwLib.ownBox(o,"0")}
  ${o.shopify?"":D("customer","Customer",custFields(o))+D("order","The order",orderFields(o))}
  ${D("notes","Notes",`<textarea id="f-notes" data-f="notes" aria-label="Notes" placeholder="Anything to remember: gift wrap, collection plans, design sketches agreed…">${esc(o.notes)}</textarea>`)}
  ${o.shopify?D("customer","Customer",custFields(o)):""}
  ${lwMail.shows(o)||o===DRAFT&&lwMail.digest(o)[1]?D("emails","Emails",`<div data-mailbox="${esc(o.id)}">${lwMail.box(o)}</div>`):""}
  ${D("photos","Photos",`<div class="phs" data-photos="${esc(o.id)}" data-add="1">${phTiles(o.id,true)}</div>`,`data-phdrop="${esc(o.id)}"`)}
  ${D("spec","Specification",`<div class="fields">
    ${f(o,"spec.leather","Leather & weight")}${f(o,"spec.colour","Colour / dye")}${f(o,"spec.thread","Thread colour")}
    ${f(o,"spec.hardware","Hardware")}${f(o,"spec.size","Size / measurements")}${f(o,"spec.personalisation","Personalisation","text")}</div>`)}
  ${D("extras","Extra items",extrasBody(o))}
  </div>
  <div class="stack">
  ${o.shopify?"":shopifyPushCard(o)}
  ${D("money","Money",`${o.shopify?`<div class="money-list" style="margin-bottom:12px"><div><span>Payment</span><span>${niceStatus(o.shopify.financial)}</span></div><div><span>Dispatch</span><span>${niceStatus(o.shopify.fulfillment)}</span></div><div><span>Customer paid</span><span>${gbp(o.shopify.total)}</span></div></div>`:""}<div class="fields" style="grid-template-columns:1fr 1fr">
    <div><label for="f-price">Agreed price each £</label><input type="number" step="any" min="0" id="f-price" data-f="price" value="${esc(o.price)}" placeholder="${isFinite(t.suggested)?t.suggested.toFixed(2):""}"></div>
    ${f(o,"deposit","Deposit paid £","number")}</div>
    <label class="check" style="margin:12px 0;text-transform:none;letter-spacing:0;font-size:.9rem;color:var(--ink)"><input type="checkbox" id="f-balancePaid" data-f="balancePaid" ${o.balancePaid?"checked":""}> Paid in full</label>
    <div class="money-list" id="moneyList">${moneyList(o)}</div>`)}
  ${o.shopify?D("order","Quantity and dates",orderFields(o)):""}
  ${D("log","Activity",`<ul class="log">${o.log.map(l=>`<li><time>${DF_SHORT.format(new Date(l.t))}</time><span>${esc(l.text)}</span></li>`).join("")}</ul>
    <div class="lognote"><input type="text" id="logNote" aria-label="Add a note" placeholder="Add a note, e.g. sent photos"><button class="btn small" data-act="addNote">Add</button></div>`)}
  ${D("del","Delete order",`<p class="hint" style="margin:0 0 10px">You can put it back from Settings for 30 days. Use Cancelled instead if you want to keep a record.${o.shopify?" It won't be imported from Shopify again.":""}</p>
    <button class="btn danger" data-act="delete" id="delBtn">Delete ${o.num}</button>`)}
  </div></div>`;
}
const custFields=o=>`<div class="fields">
    ${f(o,"customer.name","Name","text",'class="span2"')}
    <div><label for="f-customer.source">Where from</label><select id="f-customer.source" data-f="customer.source">${SOURCES.map(s=>`<option ${o.customer.source===s?"selected":""}>${s}</option>`).join("")}</select></div>
    ${f(o,"customer.phone","Phone","tel")}${f(o,"customer.email","Email","email",'class="span2"')}
    ${f(o,"customer.address","Address / delivery","text",'class="span2"')}</div>`;
const orderFields=o=>`<div class="fields">
    ${f(o,"item","Item","text",'class="span2"')}${f(o,"qty","Quantity","number")}
    ${f(o,"created","Order date","date")}${f(o,"due","Due date","date")}</div>`;
function moneyList(o){
  const t=totals(o);
  return `<div><span>${t.hasAgreed?"Agreed":"Suggested"} price${t.q>1?` × ${t.q}`:""}</span><span>${isFinite(t.mainTotal)?gbp(t.mainTotal):"—"}</span></div>
  ${(o.extras||[]).filter(exOn).map(x=>{const rx=exCalc(o,x);return `<div><span>${esc(x.desc)||"Extra item"}${exQ(x)>1?` × ${exQ(x)}`:""}${rx.hasAgreed?"":" (suggested)"}</span><span>${isFinite(rx.price)?gbp(rx.price*exQ(x)):"—"}</span></div>`}).join("")}
  ${t.exTotal?`<div><span>Order total</span><span>${gbp(t.total)}</span></div>`:""}
  <div><span>Deposit</span><span>${gbp(n(o.deposit))}</span></div>
  <div class="strong"><span>Still to collect</span><span>${gbp(t.balance)}</span></div>
  <div><span>Cost to make</span><span>${gbp(t.cost*t.q+t.exCost)}</span></div>
  <div><span>Profit after your wage</span><span>${isFinite(t.profitTotal)?gbp(t.profitTotal):"—"}</span></div>
  <div><span>Bench time${clockMs(o)?" booked":""}</span><span>${t.hrsTotal.toFixed(1)}h</span></div>
  ${clockMs(o)?`<div class="strong"><span>Clocked so far</span><span>${clockHrs(o).toFixed(1)}h</span></div>`:""}
  ${!t.hasAgreed?`<p class="hint" style="margin:6px 0 0">No agreed price yet, so this uses the suggested price from the Costing tab.</p>`:""}`;
}

/* costing tab */
// Older orders don't have a job-wide leather price or hide size yet
function ensureLeather(c){
  if(c.leatherRate==null||c.leatherRate===""){const r=c.leather.find(x=>n(x[4])>0);c.leatherRate=r?n(r[4]):(db.settings.hideSize?+(n(db.settings.hidePrice)/n(db.settings.hideSize)).toFixed(2):10)}
  if(c.hideSize==null||c.hideSize==="")c.hideSize=n(db.settings.hideSize)||12;
  if(c.hidePrice==null||c.hidePrice==="")c.hidePrice=n(db.settings.hidePrice)||"";
}
const LTH=()=>db.settings.leathers||(db.settings.leathers=[]);
const lthById=id=>id?LTH().find(x=>x.id===id):null;
const lthLabel=x=>`${x.name||"Unnamed leather"} · ${gbp(n(x.rate))}/sq ft`;
const lthOpts=(sel,blank)=>`<option value="">${blank}</option>`+LTH().map(x=>`<option value="${esc(x.id)}" ${x.id===sel?"selected":""}>${esc(lthLabel(x))}</option>`).join("");
const sqft=(r)=>n(r[1])*n(r[2])*n(r[3])/SQCM;
const fmtFt=v=>(isFinite(v)?v:0).toFixed(2)+" sq ft";
const makeTxt=q=>`item${q===1?"":"s"}. The costs are for one${q>1?"; the job total is worked out for you":""}.`;
const cfold=(o,k,title,id,def,body)=>`<details class="card fold amt" data-fold="${k}" ${foldOpen(o,k,def)?"open":""}><summary><h2>${title}</h2><span class="dig" id="${id}"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div>${body}</div></details>`;
function renderCosting(o){
  const T=tgt(o),c=T.costing;ensureLeather(c);
  const q=Math.max(1,Math.round(n(T.qty)));
  const ex=o.extras||[];
  const pick=ex.length?`<div class="chips" role="group" aria-label="Which item to cost"><button class="chip" data-act="costItem" data-i="-1" aria-pressed="${T===o}">${esc(o.item)||"Main item"}</button>${ex.map((x,i)=>`<button class="chip" data-act="costItem" data-i="${i}" aria-pressed="${T===x}">${esc(x.desc)||"Extra item "+(i+1)}</button>`).join("")}</div>
    ${T!==o?`<p class="hint">Costing the extra item <strong>${esc(T.desc)||"Extra item "+(view.ci+1)}</strong>. Its suggested price is used on the quote unless you've set an agreed price.</p>`:""}`:"";
  const hasLib=LTH().length>0,avg=T===o?clockAvg(o.item):null;
  const L=(r,i)=>`<div class="row leather-line${hasLib?" lib":""}"><input type="text" aria-label="Piece" data-row="leather" data-i="${i}" data-j="0" value="${esc(r[0])}">
    ${hasLib?`<select aria-label="Leather for this piece" data-lrow="${i}">${lthOpts(lthById(r[5])?r[5]:"","Custom price")}</select>`:""}
    ${[1,2,3,4].map(j=>`<input type="number" step="any" min="0" aria-label="${["","Length cm","Width cm","Number","£ per sq ft"][j]}" placeholder="${["","L cm","W cm","No.","£/sq ft"][j]}" data-row="leather" data-i="${i}" data-j="${j}" value="${esc(r[j])}">`).join("")}
    <span class="area" id="la-${i}">${fmtFt(sqft(r))}</span>
    <button class="x" data-act="delRow" data-list="leather" data-i="${i}" aria-label="Remove piece">×</button></div>`;
  const M=(r,i)=>`<div class="row mat-line"><input type="text" aria-label="Item" data-row="mat" data-i="${i}" data-j="0" value="${esc(r[0])}">
    <input type="number" step="any" min="0" aria-label="Quantity" data-row="mat" data-i="${i}" data-j="1" value="${esc(r[1])}">
    <input type="number" step="any" min="0" aria-label="£ each" data-row="mat" data-i="${i}" data-j="2" value="${esc(r[2])}">
    <button class="x" data-act="delRow" data-list="mat" data-i="${i}" aria-label="Remove item">×</button></div>`;
  const B=(r,i)=>`<div class="row lab-line"><input type="text" aria-label="Stage" data-row="lab" data-i="${i}" data-j="0" value="${esc(r[0])}">
    <input type="number" step="5" min="0" aria-label="Minutes" data-row="lab" data-i="${i}" data-j="1" value="${esc(r[1])}">
    <button class="x" data-act="delRow" data-list="lab" data-i="${i}" aria-label="Remove stage">×</button></div>`;
  const cf=(k,l,step="any")=>`<div><label for="c-${k}">${l}</label><input type="number" id="c-${k}" data-c="${k}" step="${step}" min="0" value="${esc(c[k])}"></div>`;
  return `${pick}<div class="two costing"><div class="stack">
  <div class="multiplier"><label for="c-qty">Making</label><input type="number" id="c-qty" data-cq="1" min="1" step="1" value="${q}"><span class="hint">${makeTxt(q)}</span></div>
  ${cfold(o,"c-lth","Leather","tLeather",true,`${T===o?lwLib.banner(o,c)+lwLib.ownBox(o,"main"):lwLib.ownBox(o,"x"+o.extras.indexOf(T))}<div class="fields" style="margin-bottom:12px"><div class="span2 lthpick"><label for="c-leatherId">Leather</label><div style="display:flex;gap:6px"><select id="c-leatherId" data-lsel="1" style="flex:1;min-width:0">${lthOpts(lthById(c.leatherId)?c.leatherId:"",hasLib?"Custom price":"No leathers saved yet")}</select><button class="btn ghost small" data-act="nav" data-page="settings" data-set1="lth" title="Add or edit your leathers and their prices">${hasLib?"Edit list":"Add leathers"}</button></div></div></div>
    <div class="row leather-line line-head lh${hasLib?" lib":""}" aria-hidden="true"><span>Piece</span>${hasLib?"<span>Leather</span>":""}<span>L cm</span><span>W cm</span><span>No.</span><span>£ / sq ft</span><span>Area</span><span></span></div>
    <div class="lines">${c.leather.map(L).join("")}</div><div class="add-row"><button class="add" data-act="addRow" data-list="leather">+ Add piece</button><button class="add" data-act="lbImport" title="Read the pieces from a LightBurn template (.lbrn or .lbrn2)">Import LightBurn file</button><button class="add" data-act="tplPick" title="Use a design from the Templates tab">Use a template</button></div>${c.lbFile?`<p class="hint" style="margin:6px 0 0">Pieces from ${c.lbTpl?"template":"LightBurn file"}: ${esc(c.lbFile)}</p>`:""}
    <div class="need" id="tNeed" aria-live="polite"></div>
    <details class="more" data-fold="c-rate" ${foldOpen(o,"c-rate",false)?"open":""}><summary>Leather price, waste and hide size</summary><div class="fields">${cf("leatherRate","Leather £ per sq ft",".01")}
      ${cf("waste","Offcut waste %","1")}
      ${cf("hideSize","Hide / side size sq ft",".1")}
      <div><label for="c-hidePrice">Hide / side price £</label><div style="display:flex;gap:6px"><input type="number" id="c-hidePrice" data-c="hidePrice" step=".01" min="0" value="${esc(c.hidePrice)}"><button class="btn ghost small" data-act="rateFromHide" title="Set £ per sq ft from the hide price and size">Use</button></div></div></div></details>`)}
  ${cfold(o,"c-mat","Materials &amp; hardware","tMat",false,`<div class="row mat-line line-head" aria-hidden="true"><span>Item</span><span>Qty</span><span>£ each</span><span></span></div>
    <div class="lines">${c.mat.map(M).join("")}</div><button class="add" data-act="addRow" data-list="mat">+ Add item</button>
    <p class="hint" id="tMatJob" style="margin:10px 0 0"></p>`)}
  ${cfold(o,"c-lab","Labour","tLab",false,`<div class="fields" style="margin-bottom:12px">${cf("rate","Hourly rate £",".5")}<div><label>Time per item</label><div class="calc" id="tTime"></div></div></div>${avg?`<p class="hint" style="margin:-4px 0 12px">Clocked on past orders of this item: <strong>${avg.h.toFixed(1)}h each</strong>, on average over ${avg.n} order${avg.n===1?"":"s"}.</p>`:""}
    <div class="row lab-line line-head" aria-hidden="true"><span>Stage</span><span>Minutes</span><span></span></div>
    <div class="lines">${c.lab.map(B).join("")}</div><button class="add" data-act="addRow" data-list="lab">+ Add stage</button>
    <p class="hint" id="tLabJob" style="margin:10px 0 0"></p>`)}
  ${cfold(o,"c-over","Overheads and postage","tOver",false,`<div class="fields">${cf("overHr","£ per bench hour",".1")}${cf("overFlat","£ flat per item",".1")}${cf("postage","Postage charged £")}</div>`)}
  </div>
  <aside class="ticket" aria-live="polite"><div><h2>Price ticket</h2><div class="price" id="tPrice"></div><div class="pnote" id="tNote"></div></div>
    <div class="bar" id="tBar" role="img" aria-label="Where the price goes"></div>
    <details class="more" data-fold="c-bd" ${foldOpen(o,"c-bd",innerWidth>900)?"open":""}><summary>Where it goes <span id="tProf"></span></summary><div class="legend" id="tLegend"></div><div class="bd" id="tBd"></div></details>
    <details class="more" data-fold="c-set" ${foldOpen(o,"c-set",false)?"open":""}><summary>Margin, fees and rounding</summary><div class="fields">
      <div><label for="c-channel">Selling through</label><select id="c-channel" data-c="channel">${Object.entries(CHANNELS).map(([k,v])=>`<option value="${k}" ${c.channel===k?"selected":""}>${v.label}</option>`).join("")}</select></div>
      ${cf("margin","Margin %","1")}${cf("feePct","Fees %")}${cf("feeFix","Fee £ per sale")}
      <div><label for="c-rounding">Round price</label><select id="c-rounding" data-c="rounding">${roundOpts(c.rounding)}</select></div>
      <div><label for="c-vat">VAT</label><select id="c-vat" data-c="vat"><option value="0" ${c.vat=="0"?"selected":""}>Not registered</option><option value="20" ${c.vat=="20"?"selected":""}>Add 20%</option></select></div>
    </div></details>
    <button class="btn" data-act="useSuggested" id="useSug">Set as agreed price</button>
  </aside></div>`;
}
function updateTicket(){
  const o=cur();if(!o||view.tab!=="costing")return;
  const T=tgt(o),c=T.costing,r=compute(c,T.price),s=compute(c,"");const $=id=>document.getElementById(id);
  $("tLeather").textContent=gbp(r.leather);$("tMat").textContent=gbp(r.mat);$("tLab").textContent=gbp(r.labour);$("tOver").textContent=gbp(r.over);
  $("tTime").textContent=`${Math.floor(r.mins/60)}h ${String(Math.round(r.mins%60)).padStart(2,"0")}m`;
  // Material needed for the quote
  const q=Math.max(1,Math.round(n(T.qty))),w=n(c.waste)/100;
  c.leather.forEach((row,i)=>{const e=$("la-"+i);if(e)e.textContent=fmtFt(sqft(row))});
  const net=c.leather.reduce((a,row)=>a+sqft(row),0),gross=net*(1+w),job=gross*q,hs=n(c.hideSize);
  const hides=hs>0&&job>0?Math.ceil(job/hs):0,spare=hides*hs-job;
  const need=$("tNeed");
  if(need)need.innerHTML=net>0?`
    <div><span>Leather per item</span><span>${fmtFt(net)} + ${n(c.waste)}% waste = <strong>${fmtFt(gross)}</strong> · ${gbp(r.leather)}</span></div>
    ${q>1?`<div class="strong"><span>For ${q} items</span><span>${fmtFt(job)} · ${gbp(r.leather*q)}</span></div>`:""}
    ${hides?`<div><span>Hides / sides needed</span><span>${hides} × ${hs} sq ft · about ${spare.toFixed(1)} sq ft left over</span></div>`:""}
    ${hides&&n(c.hidePrice)?`<div><span>Cost to buy ${hides===1?"that hide":"those hides"}</span><span>${gbp(hides*n(c.hidePrice))}</span></div>`:""}`
    :`<p class="hint">Add the pieces for one item to see how much leather the job needs.</p>`;
  const mj=$("tMatJob");if(mj)mj.textContent=q>1?`For ${q} items: ${gbp(r.mat*q)}`:"";
  const lj=$("tLabJob");if(lj){const tm=r.mins*q;lj.textContent=q>1?`For ${q} items: ${Math.floor(tm/60)}h ${String(Math.round(tm%60)).padStart(2,"0")}m · ${gbp(r.labour*q)}`:""}
  if(!isFinite(s.suggested)){$("tPrice").textContent="—";$("tNote").textContent="Margin plus fees must be under 100%. Lower the margin.";$("tProf").textContent="";$("tBd").innerHTML="";$("tBar").innerHTML="";$("tLegend").innerHTML="";return}
  $("tPrice").textContent=gbp0(s.suggested);
  $("tNote").textContent="suggested, per item"+(n(c.vat)?" inc. VAT":"")+(r.hasAgreed?` · agreed price is ${gbp0(r.price)}`:"")+(q>1?` · ${gbp0(s.suggested*q)} for ${q}`:"");
  const parts=[["Leather",r.leather,"#b06a2c"],["Materials",r.mat,"#c9a27a"],["Your time",r.labour,"#4f7a60"],["Overheads",r.over,"#8a8077"],["Fees",r.fees,"#c25a2c"],["Profit",Math.max(r.profit,0),"#6fbf86"]];
  const tot=parts.reduce((a,p)=>a+p[1],0)||1;
  $("tBar").innerHTML=parts.map(p=>`<i style="width:${p[1]/tot*100}%;background:${p[2]}"></i>`).join("");
  $("tLegend").innerHTML=parts.map(p=>`<span><b style="background:${p[2]}"></b>${p[0]}</span>`).join("");
  const ok=r.marginReal>=r.target-.005;
  $("tProf").textContent=`${gbp(r.profit)} profit`;
  $("tBd").innerHTML=`<div><span>Leather (inc. ${n(c.waste)}% waste)</span><span>${gbp(r.leather)}</span></div>
    <div><span>Materials &amp; hardware</span><span>${gbp(r.mat)}</span></div>
    <div><span>Labour · ${r.hrs.toFixed(2)}h</span><span>${gbp(r.labour)}</span></div>
    <div><span>Overheads</span><span>${gbp(r.over)}</span></div>
    <div class="strong"><span>Cost to make</span><span>${gbp(r.cost)}</span></div>
    <div><span>Selling fees at ${r.hasAgreed?"agreed":"suggested"} price</span><span>${gbp(r.fees)}</span></div>
    ${n(c.vat)?`<div><span>VAT to pay over</span><span>${gbp(r.vatAmt)}</span></div>`:""}
    <div class="strong"><span>Profit <span class="mpill ${ok?"mok":"mlow"}">${(r.marginReal*100).toFixed(0)}%</span></span><span>${gbp(r.profit)}</span></div>
    <div><span>You take home</span><span>${gbp(r.takeHome)}</span></div>
    <div><span>Effective hourly</span><span>${r.hrs?gbp(r.takeHome/r.hrs):"—"}</span></div>
    ${q>1?`<div class="strong"><span>Whole job · ${q} items</span><span>${gbp(r.price*q)}</span></div>
    <div><span>Cost to make ${q}</span><span>${gbp(r.cost*q)}</span></div>
    <div><span>Profit on ${q}</span><span>${gbp(r.profit*q)}</span></div>`:""}`;
  $("useSug").hidden=r.hasAgreed&&Math.abs(r.price-s.suggested)<.005;
}

/* quote tab */
function quoteText(o){
  const t=totals(o),each=gbp0(t.price),Q={...DEFAULT_QUOTE,...(db.settings.quote||{})};
  const nm=(o.customer.name||"").trim(),fill=x=>String(x||"").replace(/\{firstname\}/gi,nm.split(/\s+/)[0]||"there").replace(/\{name\}/gi,nm||"there").replace(/\{item\}/gi,o.item||"your piece").trim();
  let s=`Quote ${qnum(o)} — LW Leatherworking\n\n`;
  if(fill(Q.msgIntro))s+=fill(Q.msgIntro)+"\n\n";
  s+=`For: ${o.customer.name||"—"}\nItem: ${o.item||"—"}${t.q>1?` × ${t.q}`:""}\n`;
  const sp=[["Leather",o.spec.leather],["Colour",o.spec.colour],["Thread",o.spec.thread],["Hardware",o.spec.hardware],["Size",o.spec.size],["Personalisation",o.spec.personalisation]].filter(x=>x[1]);
  if(sp.length)s+=sp.map(([k,v])=>`${k}: ${v}`).join("\n")+"\n";
  s+=`\nPrice: ${each}${t.q>1?` each (${gbp(t.mainTotal)} total)`:""}`;
  const ex=(o.extras||[]).filter(exOn);
  if(ex.length){s+=`\n\nAlso included:`;
    ex.forEach(x=>{const p=exCalc(o,x).price,xq=exQ(x),sp=specOf(x.spec);
      s+=`\n\nItem: ${x.desc||"Extra item"}${xq>1?` × ${xq}`:""}\n`+(sp.length?sp.join("\n")+"\n":"")+`Price: ${gbp0(p)}${xq>1?` each (${gbp(p*xq)} total)`:""}`});
    s+=`\n\nTotal: ${gbp(t.total)}`}
  if(n(o.costing.postage))s+=`\nPostage: ${gbp(n(o.costing.postage))}`;
  if(n(o.deposit)&&!o.balancePaid)s+=`\nDeposit received: ${gbp(n(o.deposit))}\nBalance due on collection: ${gbp(t.balance)}`;
  if(o.due)s+=`\nReady by: ${fmtDate(o.due)}`;
  [Q.msgOutro,Q.msgSignoff].map(fill).filter(Boolean).forEach(x=>s+=`\n\n${x}`);
  return s;
}
function extrasBody(o){
  const ex=o.extras||[];
  const R=(x,i)=>{const rx=exCalc(o,x),s=compute(x.costing,"").suggested;
    return `<div class="row ex-line"><input type="text" aria-label="Description" placeholder="e.g. Matching keyring" data-ex="desc" data-i="${i}" value="${esc(x.desc)}">
    <input type="number" step="1" min="1" aria-label="Quantity" placeholder="Qty" data-ex="qty" data-i="${i}" value="${esc(x.qty)}">
    <input type="number" step="any" min="0" aria-label="Agreed price each £" placeholder="${isFinite(s)?s.toFixed(2):"£ each"}" data-ex="price" data-i="${i}" value="${esc(x.price)}">
    <button class="btn ghost small" data-act="costExtra" data-i="${i}" title="Work out what this item costs to make: leather, materials, labour">Costing${rx.cost>0?` · ${gbp0(rx.cost)}`:""}</button>
    <button class="x" data-act="delExtra" data-i="${i}" aria-label="Remove item">×</button></div>
    <div class="fields ex-spec">${SPEC_FIELDS.map(([k,l])=>`<div><label for="exs-${i}-${k}">${l}</label><input type="text" id="exs-${i}-${k}" data-exs="${k}" data-i="${i}" value="${esc((x.spec||{})[k])}"></div>`).join("")}</div>`};
  return `<p class="extot"><b id="exTot">${extrasTot(o)}</b>${tip("Anything else on this order with its own price, such as a matching keyring, gift box or repair. Each one has its own costing and shows as its own line on the quote. Leave the price blank to use the suggested price from its costing.")}</p>
    ${ex.length?`<div class="row ex-line line-head" aria-hidden="true"><span>Description</span><span>Qty</span><span>Agreed £ each</span><span>Cost to make</span><span></span></div>`:""}
    <div class="lines">${ex.map((x,i)=>`<div class="ex-item">${R(x,i)}</div>`).join("")}</div>
    <button class="add" data-act="addExtra">+ Add item</button>`;
}
function extrasTot(o){const t=totals(o);return t.exTotal?`${gbp(t.exTotal)} · order total ${isFinite(t.total)?gbp(t.total):"—"}`:""}
function renderQuote(o){
  const Q={...DEFAULT_QUOTE,...(db.settings.quote||{})};
  return `<div class="two"><div class="stack">
  <section class="card stitch"><h2>Quote PDF ${tip(`A branded A4 quote built from this order: items, spec, price, postage, deposit and balance. When the Message version below has been edited, the item name and the detail lines under it (Leather, Colour and so on) are taken from there.`)} <span class="tot">${qnum(o)}</span></h2>
    
    <div class="fields">
      <div><label for="f-quoteValidDays">Valid for (days)</label><input type="number" min="1" step="1" id="f-quoteValidDays" data-f="quoteValidDays" value="${esc(o.quoteValidDays??"")}" placeholder="${esc(Q.validDays)}"></div>
      <div><label>Last saved</label><div class="calc" id="quoteIssued">${o.quoteIssued?fmtDate(o.quoteIssued):"Not yet"}</div></div>
    </div>
    <div style="margin-top:10px"><label for="f-quoteNote">Notes on the quote</label>
      <textarea id="f-quoteNote" data-f="quoteNote" placeholder="Optional, e.g. 50% deposit to start, collection from the next market, gift wrapped">${esc(o.quoteNote||"")}</textarea></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
      <button class="btn" data-act="pdfSave">Save PDF</button>
      ${["enquiry","new"].includes(o.status)?`<button class="btn ghost" data-act="markQuoted">Mark as sent</button>`:""}
      ${["enquiry","quoted"].includes(o.status)?`<button class="btn ghost" data-act="convertOpen">Turn into order</button><button class="btn ghost" data-act="quoteDeclined">Didn't go ahead</button>`:""}</div>
    ${convOpen===o.id&&["enquiry","quoted"].includes(o.status)?convertPanel(o):""}
  </section>
  <section class="card"><h2>Message version${tip(`Plain text for a message or email. Change any of the wording here; your edits are saved with this order. The standard opening and closing wording is set in Settings, under Quote message.`)}</h2>
    <textarea class="quote" id="quoteText" data-f="quoteMsg" style="min-height:260px">${esc(o.quoteMsg||quoteText(o))}</textarea>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" data-act="copyQuote">Copy text</button>
    <button class="btn ghost" data-act="rebuildQuote">Rebuild from order</button></div></section></div>
  <div class="stack">${lwMail.card(o)}${o.shopify?"":shopifyPushCard(o)}<section class="card"><h2>Contact</h2><div class="money-list">
      <div><span>Phone</span><span>${esc(o.customer.phone)||"—"}</span></div><div><span>Email</span><span style="overflow-wrap:anywhere">${esc(o.customer.email)||"—"}</span></div>
      <div><span>Found via</span><span>${esc(o.customer.source)}</span></div></div></section></div></div>`;
}

/* ---------- Quote PDF (built in-app, no internet needed) ---------- */
const LOGO={w:545,h:600,b64:""};
// The logo for quote PDFs. The phone or PC keeps its own copy after the first time
const logoReady=()=>LOGO.b64?Promise.resolve():fetch("/logo-1.jpg").then(r=>{if(!r.ok)throw 0;return r.blob()}).then(b=>new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>{LOGO.b64=f.result.split(",")[1];ok()};f.onerror=no;f.readAsDataURL(b)}));
setTimeout(()=>logoReady().catch(()=>{}),4000);
const PDF=(()=>{
  const HW=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const HBW=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const WIN={"€":128,"‚":130,"„":132,"…":133,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"™":153};
  const enc=s=>Array.from(String(s??"")).map(ch=>{const c=ch.codePointAt(0);
    if(WIN[ch])return String.fromCharCode(WIN[ch]);if(c===10||c===13||c===9)return " ";
    if(c<32)return "";if(c<128||(c>=160&&c<256))return ch;return "?"}).join("");
  const esc=s=>s.replace(/\\/g,"\\\\").replace(/\(/g,"\\(").replace(/\)/g,"\\)");
  const width=(s,size,bold)=>{let w=0;for(const ch of enc(s)){const c=ch.charCodeAt(0);
    w+=(c>=32&&c<=126)?(bold?HBW:HW)[c-32]:(c===163?556:c===215?584:556)}return w/1000*size};
  function wrap(s,size,bold,maxW){
    const out=[];String(s??"").split(/\r?\n/).forEach(par=>{
      if(!par.trim()){out.push("");return}
      let line="";for(const word of par.split(/\s+/).filter(Boolean)){
        const t=line?line+" "+word:word;
        if(width(t,size,bold)<=maxW){line=t;continue}
        if(line)out.push(line);
        let w=word;while(width(w,size,bold)>maxW){let k=w.length;while(k>1&&width(w.slice(0,k),size,bold)>maxW)k--;out.push(w.slice(0,k));w=w.slice(k)}
        line=w}
      if(line)out.push(line)});
    return out;
  }
  const rgb=c=>c.map(v=>(+v).toFixed(3)).join(" ");
  class Doc{
    constructor(){this.W=595.28;this.H=841.89;this.pages=[];this.add()}
    add(){this.c=[];this.pages.push(this.c)}
    text(x,y,s,o={}){const size=o.size||10,font=o.font||"F1",bold=font!=="F1";
      if(o.align==="right")x-=width(s,size,bold);if(o.align==="center")x-=width(s,size,bold)/2;
      this.c.push(`BT /${font} ${size} Tf ${rgb(o.color||[0,0,0])} rg ${x.toFixed(2)} ${(this.H-y).toFixed(2)} Td (${esc(enc(s))}) Tj ET`)}
    image(x,y,w,h){this.useLogo=true;this.c.push(`q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${x.toFixed(2)} ${(this.H-y-h).toFixed(2)} cm /Im1 Do Q`)}
    rect(x,y,w,h,fill){this.c.push(`${rgb(fill)} rg ${x.toFixed(2)} ${(this.H-y-h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)}
    stroke(x,y,w,h,color,lw=1,dash){this.c.push(`${rgb(color)} RG ${lw} w ${dash?`[${dash}] 0 d`:"[] 0 d"} ${x.toFixed(2)} ${(this.H-y-h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`)}
    line(x1,y1,x2,y2,color,lw=.6,dash){this.c.push(`${rgb(color)} RG ${lw} w ${dash?`[${dash}] 0 d`:"[] 0 d"} ${x1.toFixed(2)} ${(this.H-y1).toFixed(2)} m ${x2.toFixed(2)} ${(this.H-y2).toFixed(2)} l S`)}
    bytes(){
      const objs=[];const add=s=>{objs.push(s);return objs.length};
      add("<< /Type /Catalog /Pages 2 0 R >>");add("PAGES");
      const fonts=["Helvetica","Helvetica-Bold","Times-Bold"].map(f=>add(`<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`));
      let img=0;if(this.useLogo){const bin=atob(LOGO.b64);
        img=add(`<< /Type /XObject /Subtype /Image /Width ${LOGO.w} /Height ${LOGO.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bin.length} >>\nstream\n${bin}\nendstream`)}
      const kids=[];
      this.pages.forEach(c=>{const body=c.join("\n");
        const ci=add(`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);
        kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${this.W} ${this.H}] /Resources << /Font << /F1 ${fonts[0]} 0 R /F2 ${fonts[1]} 0 R /F3 ${fonts[2]} 0 R >>${img?` /XObject << /Im1 ${img} 0 R >>`:""} >> /Contents ${ci} 0 R >>`))});
      objs[1]=`<< /Type /Pages /Kids [${kids.map(k=>k+" 0 R").join(" ")}] /Count ${kids.length} >>`;
      let out="%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";const offs=[];
      objs.forEach((o,i)=>{offs.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`});
      const x=out.length;
      out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+offs.map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("");
      out+=`trailer\n<< /Size ${objs.length+1} /Root 1 0 R /Info << /Producer (LW Orders) >> >>\nstartxref\n${x}\n%%EOF`;
      const b=new Uint8Array(out.length);for(let i=0;i<out.length;i++)b[i]=out.charCodeAt(i)&255;return b;
    }
  }
  return {Doc,wrap,width};
})();

const DEFAULT_QUOTE={tagline:"Handmade full-grain leather goods · Norfolk",website:"lwleatherworking.com",phone:"07817174336",email:"lwleatherworking@gmail.com",
  msgIntro:"",msgOutro:"Full-grain vegetable-tanned leather, cut and hand saddle-stitched in my Norfolk workshop.",
  msgSignoff:"Thanks,\nLuke\nlwleatherworking@gmail.com · 07817174336",
  validDays:30,terms:"Every piece is cut from full-grain vegetable-tanned leather and hand saddle-stitched in my Norfolk workshop. Because each one is made by hand, small variations in grain and colour are part of its character."};

// If the message version has been edited, its "Item:" line and the detail lines under it (up to the first blank line) are used on the PDF
// Every "Item:" block in an edited message: the first is the main item, the rest are the extra items in order
function msgItems(o){
  if(!o.quoteMsg||!o.quoteMsg.trim())return [];
  const L=o.quoteMsg.split(/\r?\n/),out=[];
  L.forEach((l,i)=>{if(!/^\s*item\s*:/i.test(l))return;
    const title=l.replace(/^\s*item\s*:\s*/i,"").replace(/\s*[×x]\s*\d+\s*$/,"").trim();
    const sub=[];for(let k=i+1;k<L.length&&L[k].trim()&&!/^\s*(price|item)\s*:/i.test(L[k]);k++)sub.push(L[k].trim());
    out.push({title,sub})});
  return out;
}
function quoteLines(o){
  const t=totals(o),sp=o.spec,lines=[],mis=msgItems(o),mi=mis[0];
  const specLines=mi?mi.sub:[["Leather",sp.leather],["Colour",sp.colour],["Thread",sp.thread],["Hardware",sp.hardware],["Size",sp.size],["Personalisation",sp.personalisation]].filter(x=>x[1]).map(([k,v])=>`${k}: ${v}`);
  if(o.shopify&&o.shopify.items&&o.shopify.items.length){
    o.shopify.items.forEach((li,i)=>lines.push({title:li.title,sub:[li.variant,...(i===0?specLines:[])].filter(Boolean),qty:li.qty,unit:li.price}));
  } else lines.push({title:(mi&&mi.title)||o.item||"Handmade leather item",sub:specLines,qty:t.q,unit:t.price});
  (o.extras||[]).filter(exOn).forEach((x,i)=>{const p=exCalc(o,x).price,m=mis[i+1];
    lines.push({title:(m&&m.title)||x.desc||"Extra item",sub:m?m.sub:specOf(x.spec),qty:exQ(x),unit:isFinite(p)?p:0})});
  return lines;
}
function buildQuotePdf(o){
  const Q={...DEFAULT_QUOTE,...(db.settings.quote||{})},t=totals(o);
  const TAN=[.784,.251,.102],INK=[.071,.071,.071],MUTED=[.373,.373,.373],LINE=[.878,.878,.878],SOFT=[.953,.953,.953],SLATE=[.141,.157,.2];
  const d=new PDF.Doc(),L=48,R=d.W-48;let y=0;
  const issued=today(),valid=addDaysFrom(issued,n(o.quoteValidDays||Q.validDays));
  const header=(first)=>{
    d.rect(0,0,d.W,6,INK);
    const lh=first?82:46,lw=lh*LOGO.w/LOGO.h;d.image(L,18,lw,lh);
    d.text(L+lw+14,18+lh/2-2,"LW Leatherworking",{font:"F3",size:first?19:15,color:INK});
    d.text(L+lw+14,18+lh/2+13,Q.tagline,{size:9,color:MUTED});
    d.text(R,55,first?"Quote":"Quote (continued)",{font:"F3",size:first?24:12,color:INK,align:"right"});
    d.text(R,70,qnum(o),{font:"F2",size:9,color:INK,align:"right"});
    y=first?116:82;
  };
  const ensure=h=>{if(y+h>d.H-90){footer();d.add();header(false);}};
  const footer=()=>{
    d.line(L,d.H-58,R,d.H-58,LINE);
    d.text(L,d.H-42,[Q.phone,Q.email,Q.website].filter(Boolean).join("   ·   "),{size:8.5,color:MUTED});
    d.text(R,d.H-42,`Page ${d.pages.length}`,{size:8.5,color:MUTED,align:"right"});
  };
  header(true);

  // Details strip
  d.rect(L,y,R-L,74,SOFT);
  const col2=L+(R-L)*0.55;
  d.text(L+14,y+18,"PREPARED FOR",{font:"F2",size:7.5,color:MUTED});
  let cy=y+33;
  const cust=[o.customer.name||"Customer",...PDF.wrap(o.customer.address,9,false,col2-L-30).slice(0,2),[o.customer.email,o.customer.phone].filter(Boolean).join("  ·  ")].filter(Boolean);
  cust.slice(0,4).forEach((s,i)=>{d.text(L+14,cy,s,{font:i===0?"F2":"F1",size:i===0?10.5:9,color:INK});cy+=12});
  const meta=[["Quote date",fmtDate(issued)],["Valid until",fmtDate(valid)],["Ready by",o.due?fmtDate(o.due):"To be agreed"],["Order ref",o.num]];
  meta.forEach(([k,v],i)=>{const yy=y+18+i*14;d.text(col2,yy,k,{size:8.5,color:MUTED});d.text(R-14,yy,v,{font:"F2",size:8.5,color:INK,align:"right"})});
  y+=96;

  // Items table
  const cQty=R-170,cUnit=R-95,descW=cQty-L-20;
  const th=()=>{d.text(L,y,"DESCRIPTION",{font:"F2",size:7.5,color:MUTED});d.text(cQty,y,"QTY",{font:"F2",size:7.5,color:MUTED,align:"right"});
    d.text(cUnit,y,"PRICE",{font:"F2",size:7.5,color:MUTED,align:"right"});d.text(R,y,"AMOUNT",{font:"F2",size:7.5,color:MUTED,align:"right"});
    y+=8;d.line(L,y,R,y,INK,.8);y+=16};
  th();
  let sub=0;
  quoteLines(o).forEach(li=>{
    const tl=PDF.wrap(li.title,10.5,true,descW),sl=li.sub.flatMap(s=>PDF.wrap(s,9,false,descW));
    const h=tl.length*13+sl.length*11.5+14;ensure(h);
    const amount=n(li.unit)*n(li.qty);sub+=amount;
    d.text(cQty,y,String(li.qty),{size:10,color:INK,align:"right"});
    d.text(cUnit,y,gbp(n(li.unit)),{size:10,color:INK,align:"right"});
    d.text(R,y,gbp(amount),{font:"F2",size:10,color:INK,align:"right"});
    tl.forEach(s=>{d.text(L,y,s,{font:"F2",size:10.5,color:INK});y+=13});
    sl.forEach(s=>{d.text(L,y-1,s,{size:9,color:MUTED});y+=11.5});
    y+=4;d.line(L,y-6,R,y-6,LINE,.5,"1.5 2");y+=10;
  });

  // Totals
  const post=n(o.costing.postage),total=sub+post,dep=o.balancePaid?total:n(o.deposit),bal=Math.max(0,total-dep);
  const vat=n(o.costing.vat);
  const rows=[["Subtotal",gbp(sub)],...(post?[["Postage",gbp(post)]]:[])];
  ensure(130);
  const tx=R-200;
  rows.forEach(([k,v])=>{d.text(tx,y,k,{size:9.5,color:MUTED});d.text(R,y,v,{size:9.5,color:INK,align:"right"});y+=16});
  d.rect(tx-10,y-4,R-tx+10,30,SLATE);
  d.text(tx,y+15,"Total",{font:"F2",size:11,color:[1,1,1]});d.text(R-8,y+15,gbp(total),{font:"F2",size:13,color:[1,1,1],align:"right"});
  y+=40;
  if(vat){d.text(R,y,`Includes VAT at ${vat}%`,{size:8.5,color:MUTED,align:"right"});y+=14}
  if(dep>0){
    d.text(tx,y,o.balancePaid?"Paid":"Deposit received",{size:9.5,color:MUTED});d.text(R,y,"- "+gbp(dep),{size:9.5,color:INK,align:"right"});y+=16;
    d.text(tx,y,"Balance due",{font:"F2",size:10.5,color:INK});d.text(R,y,gbp(bal),{font:"F2",size:10.5,color:INK,align:"right"});y+=16;
  }
  y+=14;

  // Notes and terms
  const block=(title,text)=>{if(!String(text||"").trim())return;const ls=PDF.wrap(text,9.5,false,R-L);
    ensure(24+Math.min(ls.length,6)*13);d.text(L,y,title,{font:"F2",size:7.5,color:TAN});y+=15;
    ls.forEach(s=>{ensure(13);d.text(L,y,s,{size:9.5,color:INK});y+=13});y+=12};
  block("NOTES",o.quoteNote);
  block("ABOUT YOUR PIECE",Q.terms);
  ensure(40);
  d.text(L,y+6,"Thank you,",{size:10,color:INK});
  d.text(L,y+22,"Luke",{font:"F3",size:14,color:INK});
  footer();
  return d.bytes();
}
const qnum=o=>"Q-"+String(o.num).replace(/^#/,"");
function quoteFileName(o){return `Quote ${String(o.num).replace(/^#/,"")}${o.customer.name?" - "+o.customer.name:""}.pdf`.replace(/[\\/:*?"<>|]+/g,"").slice(0,120)}
async function saveFile(filename,data,okMsg){
  const dl=await claude.use("downloads");
  if(!dl){toast("Saving files isn't available here.");return false}
  try{await dl.save({filename,data});toast(okMsg);return true}
  catch(e){const c=e&&e.code;
    if(c==="declined")return false;
    toast(c==="rate_limited"?"A save is already waiting for your OK.":"Couldn't save the file"+(e&&e.message?": "+e.message:"."));return false}
}
async function pdfAction(o){
  try{await logoReady()}catch(_){toast("Couldn't load your logo for the PDF. Check your connection and try again.");return}
  let bytes;try{bytes=buildQuotePdf(o)}catch(e){console.error(e);toast("Couldn't build the PDF: "+e.message);return}
  const ok=await saveFile(quoteFileName(o),new Blob([bytes],{type:"application/pdf"}),["enquiry","new"].includes(o.status)?"Quote saved. Mark it as sent once it's gone out.":"Quote saved");
  if(!ok)return;
  o.quoteIssued=today();o.quoteValidUntil=addDaysFrom(o.quoteIssued,n(o.quoteValidDays||({...DEFAULT_QUOTE,...(db.settings.quote||{})}).validDays));
  addLog(o,"Quote PDF saved");save();
  const el=document.getElementById("quoteIssued");if(el)el.textContent=fmtDate(o.quoteIssued);
}

/* ---------- Quotes page ---------- */
const QSTATE={draft:"Draft",sent:"Sent",accepted:"Accepted",expired:"Expired",declined:"Declined"};
function quoteValidUntil(o){
  if(o.quoteValidUntil)return o.quoteValidUntil;
  if(!o.quoteIssued)return "";
  return addDaysFrom(o.quoteIssued,n(o.quoteValidDays||({...DEFAULT_QUOTE,...(db.settings.quote||{})}).validDays));
}
// Which orders count as quotes: anything still at the enquiry/quoted stage, plus any order a quote PDF was saved for
function isQuote(o){return !o.example?(["enquiry","quoted"].includes(o.status)||!!o.quoteIssued):(["enquiry","quoted"].includes(o.status))}
function quoteState(o){
  if(!isQuote(o))return null;
  if(o.status==="cancelled")return "declined";
  if(!["enquiry","quoted","new"].includes(o.status))return "accepted";
  if(!o.quoteIssued&&o.status!=="quoted")return "draft";
  const v=quoteValidUntil(o);
  if(v&&v<today())return "expired";
  return "sent";
}
/* Follow-ups: a quote sent a week ago with no answer gets a nudge, here and in the morning summary */
const CHASE_DAYS=7;
const chaseFrom=o=>[o.quoteIssued,o.chasedAt].filter(Boolean).sort().pop()||"";
const chaseDays=o=>{const f=chaseFrom(o);return f?-daysUntil(f):0};
const needsChase=o=>quoteState(o)==="sent"&&!!o.quoteIssued&&chaseDays(o)>=CHASE_DAYS;
function chaseBar(o){if(!isQuote(o)||!needsChase(o))return "";const d=chaseDays(o);
  return `<div class="draftbar"><span><strong>No answer for ${d} days.</strong> ${o.chasedAt?`You last followed up on ${fmtShort(o.chasedAt)}.`:`Sent on ${fmtShort(o.quoteIssued)}.`} Worth a friendly nudge${o.customer.name.trim()?` to ${esc(o.customer.name.trim().split(" ")[0])}`:""}.</span>
    <span class="draftbtns">${o.customer.phone?`<a class="btn ghost" href="tel:${esc(o.customer.phone.replace(/[^\d+]/g,""))}">Call</a>`:""}${o.customer.email?`<a class="btn ghost" href="mailto:${esc(o.customer.email)}?subject=${encodeURIComponent("Your quote from LW Leatherworking")}">Email</a>`:""}<button class="btn flame" data-act="chased">I've followed up</button></span></div>`}
function renderQuotes(){
  const all=db.orders.filter(isQuote).map(o=>({o,st:quoteState(o),t:totals(o)}));
  const open=all.filter(x=>x.st==="draft"||x.st==="sent");
  const val=open.reduce((a,x)=>a+(isFinite(x.t.total)?x.t.total:0),0);
  const chase=all.filter(x=>needsChase(x.o)).length;
  const soon=all.filter(x=>x.st==="sent"&&(()=>{const d=daysUntil(quoteValidUntil(x.o));return d!=null&&d>=0&&d<=7})()).length;
  const decided=all.filter(x=>x.st==="accepted"||x.st==="declined"||x.st==="expired");
  const won=decided.filter(x=>x.st==="accepted").length;
  const f=view.qf||"open";
  const shown=all.filter(x=>f==="all"?true:f==="chase"?needsChase(x.o):f==="open"?(x.st==="draft"||x.st==="sent"):x.st===f)
    .sort((a,b)=>(b.o.quoteIssued||b.o.created||"").localeCompare(a.o.quoteIssued||a.o.created||""));
  const chip=(k,l,c)=>c||f===k||k==="open"?`<button class="chip" data-act="qfilter" data-f="${k}" aria-pressed="${f===k}">${l} <span>${c}</span></button>`:"";
  const cnt=k=>all.filter(x=>x.st===k).length;
  return `${DRAFT?`<div class="banner" style="margin-bottom:14px"><span>You have a quote you haven't created yet${DRAFT.customer.name||DRAFT.item?`: ${esc(DRAFT.customer.name||DRAFT.item)}`:""}.</span><span><button class="btn small" data-act="draftGo">Carry on</button> <button class="btn small ghost" data-act="draftDrop">Discard</button></span></div>`:""}<div class="pagehead"><h1>Quotes${tip("A quote counts as sent once you've saved its PDF or clicked Mark as sent. When the customer replies, open the quote and click Turn into order or Didn't go ahead.")}</h1><button class="btn" data-act="newQuote">+ New quote</button></div>
  <div class="chips" role="group" aria-label="Filter quotes">
    ${chip("open","Open",open.length)}${chip("chase","Follow up",chase)}${chip("draft","Draft",cnt("draft"))}${chip("sent","Sent",cnt("sent"))}${chip("accepted","Accepted",cnt("accepted"))}${chip("expired","Expired",cnt("expired"))}${chip("declined","Declined",cnt("declined"))}${chip("all","All",all.length)}
  </div>
  ${all.length?`<p class="sumline"><b>${gbp0(val)}</b> in open quotes${chase?` · <b class="owe">${chase}</b> to follow up`:""}${soon?` · <b class="owe">${soon}</b> expiring in 7 days`:""}${decided.length?` · <b>${Math.round(won/decided.length*100)}%</b> accepted`:""}</p>`:""}
  ${shown.length?`<div class="tablewrap"><table>
    <thead><tr><th>Quote</th><th>Customer</th><th class="tbl-hide">Item</th><th class="tbl-hide">Sent</th><th>Valid until</th><th>Status</th><th class="r tbl-hide">Total</th></tr></thead>
    <tbody>${shown.map(({o,st,t})=>{const v=quoteValidUntil(o),d=daysUntil(v);
      return `<tr data-act="open" data-id="${o.id}" data-tab="quote" data-from="quotes" tabindex="0">
      <td style="white-space:nowrap">${qnum(o)}${o.example?'<span class="tag-ex">example</span>':""}</td>
      <td>${esc(o.customer.name)||"—"}${o.customer.phone||o.customer.email?`<span class="sub">${esc(o.customer.phone||o.customer.email)}</span>`:""}</td>
      <td class="tbl-hide">${esc(o.item)||"<em class='muted'>Not filled in yet</em>"}${o.qty>1?` × ${o.qty}`:""}</td>
      <td class="tbl-hide" style="white-space:nowrap">${o.quoteIssued?fmtShort(o.quoteIssued):"Not sent"}</td>
      <td style="white-space:nowrap">${v?fmtShort(v):"—"}${st==="sent"&&d!=null&&d<=7?`<span class="sub">${d===0?"today":d+" day"+(d===1?"":"s")+" left"}</span>`:""}</td>
      <td><span class="qstate q-${st}">${QSTATE[st]}</span>${needsChase(o)?`<span class="sub owe">Follow up · ${chaseDays(o)} days</span>`:""}</td>
      <td class="r tbl-hide">${isFinite(t.total)?gbp(t.total):"—"}</td></tr>`}).join("")}</tbody></table></div>`
  :`<div class="empty"><b>${all.length?"No quotes here":"No quotes yet"}</b>${all.length?"Pick another filter.":"Start one with <strong>+ New quote</strong> when someone asks for a price."}</div>`}`;
}

/* ---------- Shopify / Etsy sync ---------- */
const SRC={etsy:{label:"Etsy",cust:"Etsy",ch:"etsy"},web:{label:"Website",cust:"Shopify / website",ch:"shopify"},
  pos:{label:"Market POS",cust:"Farmers market",ch:"market"},draft:{label:"Draft order",cust:"Phone or message",ch:"cash"},other:{label:"Shopify",cust:"Other",ch:"shopify"}};
const arr=x=>Array.isArray(x)?x:(x?[x]:[]);
const amt=m=>n(m&&m.shopMoney&&m.shopMoney.amount);
const addDaysFrom=(d,k)=>{const t=new Date(d+"T12:00");t.setDate(t.getDate()+k);return t.toISOString().slice(0,10)};
function srcOf(so){const app=(so.app&&so.app.name)||"";
  if(arr(so.tags).includes("etsy-sync")||/etsy/i.test(app))return "etsy";
  return {web:"web",pos:"pos",shopify_draft_order:"draft"}[so.sourceName]||"other";}
const isPaid=f=>["PAID","PARTIALLY_REFUNDED"].includes(f);
const isFulfilled=so=>so.displayFulfillmentStatus==="FULFILLED";
const niceStatus=s=>s?s.charAt(0)+s.slice(1).toLowerCase().replace(/_/g," "):"—";
function fromShopify(so,src){
  const o=newOrder(),items=arr(so.lineItems&&so.lineItems.nodes),c=so.customer||{},a=so.shippingAddress||{};
  o.id="shop-"+String(so.id).split("/").pop();o.num=so.name||o.num;
  const vt=li=>li.variantTitle&&li.variantTitle!=="Default Title"?` (${li.variantTitle})`:"";
  o.item=items.map(li=>`${li.title}${vt(li)}${li.quantity>1?` × ${li.quantity}`:""}`).join(" + ")||"Online order";
  o.created=so.createdAt.slice(0,10);o.due=addDaysFrom(o.created,n(db.sync.leadDays));
  o.price=amt(so.subtotalPriceSet).toFixed(2);o.balancePaid=isPaid(so.displayFinancialStatus);
  Object.assign(o.customer,{name:(c.displayName||a.name||"").trim(),email:c.defaultEmailAddress?.emailAddress||c.email||"",phone:c.defaultPhoneNumber?.phoneNumber||c.phone||"",source:SRC[src].cust,
    address:[a.address1,a.address2,a.city,a.zip,a.country&&a.country!=="United Kingdom"?a.country:""].filter(Boolean).map(x=>String(x).trim()).join(", ")});
  const ch=CHANNELS[SRC[src].ch];Object.assign(o.costing,{channel:SRC[src].ch,feePct:ch.pct,feeFix:ch.fix,postage:amt(so.totalShippingPriceSet),
    leather:[["Main piece",0,0,1,o.costing.leather[0][4]]],lab:o.costing.lab.map(r=>[r[0],0])});
  const notes=[];
  arr(so.customAttributes).forEach(x=>notes.push(`${x.key}: ${x.value}`));
  items.forEach(li=>arr(li.customAttributes).forEach(x=>notes.push(`${li.title} - ${x.key}: ${x.value}`)));
  if(so.note)notes.push(so.note);
  o.notes=notes.join("\n");
  const pers=[...arr(so.customAttributes),...items.flatMap(li=>arr(li.customAttributes))].filter(x=>/personal|engrav|initial|name|text/i.test(x.key));
  if(pers.length)o.spec.personalisation=pers.map(x=>x.value).join("; ");
  const rec=(so.note||"").match(/receipt\s*#?\s*(\d+)/i);
  o.shopify={id:so.id,name:so.name,src,receipt:rec?rec[1]:"",financial:so.displayFinancialStatus,fulfillment:so.displayFulfillmentStatus,
    fulfilledSeen:isFulfilled(so),cancelledSeen:!!so.cancelledAt,total:amt(so.totalPriceSet),
    items:items.map(li=>({title:li.title,variant:vt(li).replace(/^ \(|\)$/g,""),sku:li.sku||"",qty:li.quantity,price:amt(li.originalUnitPriceSet),img:picOk(li.image&&li.image.url)}))};
  if(so.cancelledAt){o.status="cancelled";o.completed=so.cancelledAt.slice(0,10)}
  else if(isFulfilled(so)){o.status="completed";o.completed=((arr(so.fulfillments)[0]||{}).createdAt||so.updatedAt).slice(0,10)}
  else o.status="new";
  o.log=[{t:new Date().toISOString(),text:`Imported from ${SRC[src].label} (Shopify ${so.name}${o.shopify.receipt?`, Etsy receipt ${o.shopify.receipt}`:""})`}];
  return o;
}
/* Shop pictures: Shopify's own picture of the version ordered, shown straight from Shopify */
const picOk=u=>/^https:\/\/cdn\.shopify\.com\/[^\s"'<>]+$/.test(u||"")?u:"";
const picAt=(u,w)=>u+(u.includes("?")?"&":"?")+"width="+w;
const picBtn=(u,t)=>picOk(u)?`<button class="pic" data-act="picOpen" data-src="${esc(u)}" data-title="${esc(t)}" aria-label="See picture of ${esc(t)}"><img alt="" loading="lazy" src="${esc(picAt(u,240))}"></button>`:"";
// Orders that came in before pictures did: fetch theirs once. "" means there isn't one
async function picFill(mcp){
  const need=db.orders.filter(o=>o.shopify&&/^gid:\/\/shopify\/Order\/\d+$/.test(o.shopify.id)&&(o.shopify.items||[]).some(i=>i.img===undefined));
  need.sort((a,b)=>isActive(b)-isActive(a)||(b.created||"").localeCompare(a.created||""));
  for(let k=0;k<need.length;k+=25){
    const part=need.slice(k,k+25),res=await mcp.callTool(SHOPIFY,"graphql_query",{query:`query($ids:[ID!]!){ nodes(ids:$ids){ ... on Order{ id lineItems(first:30){ nodes{ title sku image{ url } } } } } }`,variables:{ids:part.map(o=>o.shopify.id)}},{cache:false});
    const got=res.payload&&res.payload.data&&res.payload.data.nodes;if(!Array.isArray(got))return;
    part.forEach(p=>{const o=db.orders.find(x=>x.id===p.id);if(!o||!o.shopify)return;   // another device may have changed it meanwhile
      const l=arr((got.find(x=>x&&x.id===o.shopify.id)||{}).lineItems?.nodes);
      (o.shopify.items||[]).forEach((i,n)=>{if(i.img!==undefined)return;const m=l[n]&&l[n].title===i.title?l[n]:l.find(x=>x.title===i.title&&(x.sku||"")===(i.sku||""));i.img=picOk(m&&m.image&&m.image.url)})});
    save();safeRender();
  }
}
function updateFromShopify(o,so){
  const sh=o.shopify;let ch=false;
  if(sh.financial!==so.displayFinancialStatus){sh.financial=so.displayFinancialStatus;ch=true;
    if(isPaid(sh.financial)&&!o.balancePaid){o.balancePaid=true;addLog(o,"Payment received in Shopify")}
    if(/REFUNDED/.test(sh.financial))addLog(o,niceStatus(sh.financial)+" in Shopify");}
  if(sh.fulfillment!==so.displayFulfillmentStatus){sh.fulfillment=so.displayFulfillmentStatus;ch=true}
  if(so.cancelledAt&&!sh.cancelledSeen){sh.cancelledSeen=true;ch=true;addLog(o,"Cancelled in Shopify");
    if(isActive(o)){o.status="cancelled";o.completed=so.cancelledAt.slice(0,10);syncNotes.push(`${o.num} cancelled in Shopify`)}}
  if(isFulfilled(so)&&!sh.fulfilledSeen){sh.fulfilledSeen=true;ch=true;
    if(isActive(o)){o.status="completed";o.completed=((arr(so.fulfillments)[0]||{}).createdAt||so.updatedAt).slice(0,10);addLog(o,"Marked dispatched in Shopify. Moved to history");syncNotes.push(`${o.num} dispatched`)}}
  return ch;
}
let syncNotes=[];
function relabelShopify(){let n=0;db.orders.forEach(o=>{if(o.shopify&&o.shopify.name&&o.num!==o.shopify.name){o.num=o.shopify.name;n++}});return n}
function applyShopify(S){
  if(!S||!Array.isArray(S.orders))return;
  if(relabelShopify())save();
  const sy=db.sync;syncNotes=[];
  sy.last={at:S.syncedAt,ok:S.ok,error:S.error,shop:S.shop,customerBlocked:!!S.customerBlocked,count:S.orders.length};
  const orders=[...S.orders].filter(x=>x&&x.id&&x.createdAt).sort((a,b)=>a.createdAt.localeCompare(b.createdAt));
  sy.maxShopify=Math.max(sy.maxShopify||0,...orders.map(x=>numOf(x.name)));
  const shopNames=new Set(orders.map(x=>x.name));
  let clash=false;
  db.orders.filter(o=>!o.shopify&&shopNames.has(o.num)).forEach(o=>{
    const old=o.num;o.num=nextNum();clash=true;
    addLog(o,`Shopify used ${old} for an online order, so this order is now ${o.num}`);
    syncNotes.push(`Your order ${old} is now ${o.num}: Shopify used ${old}`)});
  if(!sy.since)sy.since=addDays(-n(sy.initialDays||30));

  let added=[],changed=false;
  for(const so of orders){
    const ex=db.orders.find(o=>o.shopify&&o.shopify.id===so.id);
    if(ex){if(updateFromShopify(ex,so))changed=true;continue}
    const src=srcOf(so);
    const rc=((so.note||"").match(/receipt\s*#?\s*(\d+)/i)||[])[1];
    const byRc=rc&&db.orders.find(o=>!o.shopify&&o.etsyReceipt===rc);
    if(byRc){const old=byRc.num;byRc.shopify=fromShopify(so,src).shopify;byRc.num=so.name;addLog(byRc,`Linked to Shopify ${so.name}${old!==so.name?` (was ${old})`:""}`);changed=true;continue}
    if(!sy.sources[src]||sy.dismissed.includes(so.id)||so.createdAt.slice(0,10)<sy.since)continue;
    if(!sy.importHistory&&(isFulfilled(so)||so.cancelledAt))continue;
    const o=fromShopify(so,src);db.orders.push(o);changed=true;if(isActive(o))added.push(o);
  }
  save();
  if(added.length)syncNotes.unshift(added.length===1?`New ${SRC[added[0].shopify.src].label} order: ${added[0].item}`:`${added.length} new online orders`);
  if(syncNotes.length)toast(syncNotes.join(" · "));
  if(changed||clash||view.page==="settings")safeRender();
}
function safeRender(){const a=document.activeElement;
  if(runDrag){renderNav();return}
  if(a&&main.contains(a)&&a.matches("input,textarea,select")){renderNav();return}
  const y=window.scrollY;render();window.scrollTo(0,y);}
const SHOP_DOMAIN="1vw01b-1r.myshopify.com",SHOPIFY="Shopify";
const ORDER_FIELDS=`id name createdAt updatedAt cancelledAt sourceName tags note
  app { name } displayFinancialStatus displayFulfillmentStatus customAttributes { key value }
  subtotalPriceSet { shopMoney { amount } } totalShippingPriceSet { shopMoney { amount } } totalPriceSet { shopMoney { amount } }
  customer { displayName defaultEmailAddress { emailAddress } defaultPhoneNumber { phoneNumber } } shippingAddress { name address1 address2 city zip country }
  fulfillments(first: 1) { createdAt }
  lineItems(first: 30) { nodes { title variantTitle sku quantity image { url } customAttributes { key value } originalUnitPriceSet { shopMoney { amount } } } }`;
const SY={busy:false,perm:null,code:null};
const SYNC_MSG={
  needs_reauth:"Shopify has stopped accepting this app's key. Check the connection page in Settings.",
  server_not_connected:"Shopify isn't connected. Check the connection page in Settings.",
  selection_required:"Shopify isn't connected. Check the connection page in Settings.",
  not_in_manifest:"The app is missing a Shopify permission. Check the connection page in Settings.",
  approval_required:"Shopify access needs your OK. Press Connect Shopify and allow it.",
  blocked_by_policy:"Shopify is blocked here.",
  server_unavailable:"Shopify didn't answer just now. It will try again shortly.",
  tool_error:"Shopify returned an error."};
async function shopifyPerm(){try{const pm=await claude.use("permissions");SY.perm=pm?await pm.state("mcp:"+SHOPIFY).catch(()=>"unavailable"):"unavailable"}catch(_){SY.perm="unavailable"}return SY.perm}
async function syncShopify(manual){
  if(SY.busy||!db)return;
  const mcp=await claude.use("mcp");
  if(!mcp){if(manual)toast("Shopify isn't reachable just now. Try again in a minute.");return}
  const perm=await shopifyPerm();
  // Only ask for permission when you press a button; automatic checks wait until you've allowed it
  if(!manual&&perm!=="granted")return;
  SY.busy=true;SY.code=null;renderNav();if(view.page==="settings")safeRender();
  const started=new Date();
  try{
    const sinceMs=db.sync.lastPull?new Date(db.sync.lastPull).getTime()-864e5:Date.now()-n(db.sync.initialDays||30)*864e5;
    const q="updated_at:>='"+new Date(sinceMs).toISOString().replace(/\.\d+Z$/,"Z")+"'";
    const query=`query($first:Int,$after:String,$q:String){ orders(first:$first, after:$after, query:$q, sortKey:UPDATED_AT){ nodes{ ${ORDER_FIELDS} } pageInfo{ hasNextPage endCursor } } }`;
    let after=null,all=[],pages=0;
    do{
      const input={query,first:50,variables:{q}};if(after)input.after=after;
      const res=await mcp.callTool(SHOPIFY,"graphql_query",input,{cache:false});
      let pl=res.payload;if(typeof pl==="string"){try{pl=JSON.parse(pl)}catch(_){throw {code:"tool_error",message:pl.slice(0,300)}}}
      if(pl&&pl.errors&&!pl.data)throw {code:"tool_error",message:arr(pl.errors).map(e=>e.message||e).join("; ")};
      const o=pl&&pl.data&&pl.data.orders;
      if(!o)throw {code:"tool_error",message:"Shopify's answer didn't include any orders."};
      all=all.concat(arr(o.nodes));after=o.pageInfo&&o.pageInfo.hasNextPage?o.pageInfo.endCursor:null;pages++;
    }while(after&&pages<20);
    db.sync.lastPull=started.toISOString();
    await linkDrafts(mcp);
    applyShopify({syncedAt:new Date().toISOString(),ok:true,error:null,shop:SHOP_DOMAIN,orders:all});
    SY.perm="granted";picFill(mcp).catch(()=>{});   // if it fails, the next sync tries again
    if(!STOCK||Date.now()-new Date(STOCK.at)>10*60000)loadStock(false);
    if(manual)toast(all.length?`Synced: ${all.length} order${all.length===1?"":"s"} checked`:"Synced: nothing new");
  }catch(e){
    const code=e&&e.code||"upstream_error";SY.code=code;
    const msg=SYNC_MSG[code]||(e&&e.message)||"Shopify sync didn't work.";
    db.sync.last={...(db.sync.last||{}),at:new Date().toISOString(),ok:false,error:code==="tool_error"&&e.message?("Shopify: "+e.message):msg,shop:SHOP_DOMAIN};
    save();
    if(manual)toast(msg);
    if(e&&e.retryable&&!manual){setTimeout(()=>syncShopify(false),Math.min(60000,(e.retryAfterMs||8000)+Math.random()*4000))}
  }finally{SY.busy=false;renderNav();if(view.page==="settings")safeRender()}
}
function ago(iso){const m=Math.round((Date.now()-new Date(iso))/6e4);
  if(m<1)return "just now";if(m<60)return `${m} min ago`;const h=Math.round(m/60);if(h<48)return `${h} hour${h===1?"":"s"} ago`;return fmtDate(iso.slice(0,10));}

/* ---------- Etsy orders that don't come through Shopify (custom orders with no SKU) ---------- */
// Read an Etsy sale email or Shop Manager order page (pasted text) into order fields
function parseEtsy(raw){
  const text=String(raw||"").replace(/\r/g,"").replace(/ /g," ");
  const L=text.split("\n").map(s=>s.replace(/\s+/g," ").trim()).filter(Boolean);
  const num=s=>s==null?"":String(s).replace(/,/g,"");
  const PC=/\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i;
  const MONEY=/[£$€]\s?([\d,]+(?:\.\d{1,2})?)/;
  // amount on a labelled line, or on the line after it
  const amountFor=(re,not)=>{for(let i=0;i<L.length;i++){if(re.test(L[i])&&!(not&&not.test(L[i]))){
      const after=L[i].replace(re,"");let m=after.match(MONEY);if(m)return num(m[1]);
      if(L[i+1]){m=L[i+1].match(/^[£$€]\s?([\d,]+(?:\.\d{1,2})?)$/)||(/^[^a-z]*[£$€]/i.test(L[i+1])?L[i+1].match(MONEY):null);if(m)return num(m[1])}}}return ""};
  const textFor=re=>{for(let i=0;i<L.length;i++){const m=L[i].match(re);if(m){const v=(m[1]||"").trim();if(v)return v;if(L[i+1])return L[i+1]}}return ""};
  const f={receipt:"",name:"",address:"",email:"",item:"",qty:1,price:"",postage:"",personalisation:"",note:""};
  let m=text.match(/(?:order|receipt)\s*(?:number|no\.?|#|id)?\s*(?:is)?\s*[:#]?\s*#?\s*(\d{8,12})\b/i)||text.match(/#\s?(\d{9,12})\b/)||text.match(/\b(\d{10})\b/);
  if(m)f.receipt=m[1];
  m=text.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g);if(m){const e=m.find(x=>!/etsy|lwleatherworking/i.test(x));if(e)f.email=e}
  const q=text.match(/\b(?:quantity|qty)\b\s*:?\s*(\d+)/i);if(q)f.qty=Math.max(1,+q[1]);
  // item title
  f.item=textFor(/^(?:item|item name|listing|product)\s*:\s*(.*)$/i);
  if(!f.item){const qi=L.findIndex(l=>/^(?:quantity|qty)\b/i.test(l));
    if(qi>0){for(let j=qi-1;j>=Math.max(0,qi-3);j--){const l=L[j];if(!MONEY.test(l)&&!PC.test(l)&&!/^(transaction|sku|personali|variation|style|size|colour|color|united kingdom|uk|great britain|england|scotland|wales|northern ireland|ireland)\b/i.test(l)&&l.length>3){f.item=l;f._guess=true;break}}}}
  f.personalisation=textFor(/^personali[sz]ation\s*:?\s*(.*)$/i);
  f.note=textFor(/^(?:note from (?:the )?buyer|buyer'?s? note|message from (?:the )?buyer)\s*:?\s*(.*)$/i);
  f.price=amountFor(/^(?:item price|price|unit price)\b\s*:?/i);
  const itemTotal=amountFor(/^(?:item total|items total|item subtotal|subtotal)\b\s*:?/i);
  f.postage=amountFor(/^(?:shipping|delivery|postage)(?:\s*(?:cost|price|total))?\b\s*:?/i,/address|\bto\b|method|service|by\b|date|upgrade/i);
  if(!f.price&&itemTotal)f.price=(+itemTotal/f.qty).toFixed(2);
  if(!f.price){const ot=amountFor(/^order total\b\s*:?/i);if(ot)f.price=(Math.max(0,+ot-(+f.postage||0))/f.qty).toFixed(2)}
  if(f.price&&f.qty>1&&itemTotal&&Math.abs(+f.price*f.qty-+itemTotal)>0.01&&Math.abs(+f.price-+itemTotal)<0.01)f.price=(+itemTotal/f.qty).toFixed(2);
  // address block: from the nearest "Ship to / Delivery to" heading above the postcode, down to the postcode
  const HEAD=/^(?:ship(?:ping)?\s*to|ships to|shipping address|deliver(?:y)?\s*to|delivery address|deliver to|send to|address)\b\s*:?\s*/i;
  const NOISE=/^(?:only you can see|private note|add (?:a )?(?:private )?note|copy|edit|view|change|show|hide|map|united kingdom|uk|great britain|gb)\b/i;
  let block=[];const pcI=L.findIndex(l=>PC.test(l)&&!MONEY.test(l));
  if(pcI>=0){let h=-1;for(let j=pcI-1;j>=Math.max(0,pcI-9);j--){if(HEAD.test(L[j])){h=j;break}}
    const from=h>=0?h:Math.max(0,pcI-4);
    for(let j=from;j<=pcI;j++){let l=L[j];if(j===h){l=l.replace(HEAD,"").trim();if(!l)continue}
      if(NOISE.test(l)||MONEY.test(l)||(h<0&&/:/.test(l)))continue;block.push(l)}}
  if(block.length){f.name=block[0];f.address=block.slice(1).join(", ")}
  if(f._guess&&block.includes(f.item)){f.item="";f._guess=false}
  const lk=text.match(/https?:\/\/(?:www\.)?etsy\.com\/(?:[a-z]{2}\/)?listing\/(\d+)(?:\/([a-z0-9-]+))?[^\s]*/i);
  if(lk){f.listing=lk[0].split("?")[0];if((!f.item||f._guess)&&lk[2])f.item=lk[2].split("-").map(w=>w.charAt(0).toUpperCase()+w.slice(1)).join(" ");
    if(f.receipt===lk[1])f.receipt=(text.replace(lk[0],"").match(/(?:order|receipt)\s*(?:number|no\.?|#|id)?\s*(?:is)?\s*[:#]?\s*#?\s*(\d{8,12})\b/i)||[])[1]||""}
  return f;
}

let etsyImp=null;
function etsyFields(){const f=etsyImp.f,v=k=>esc(f[k]==null?"":f[k]);
  const dupe=f.receipt&&db.orders.find(o=>o.etsyReceipt===f.receipt||(o.shopify&&o.shopify.receipt===f.receipt));
  return `<div class="fields">
    <div><label for="ey-receipt">Etsy order number</label><input id="ey-receipt" data-ey="receipt" inputmode="numeric" value="${v("receipt")}"></div>
    <div><label for="ey-name">Buyer name</label><input id="ey-name" data-ey="name" value="${v("name")}"></div>
    <div class="span2"><label for="ey-address">Delivery address</label><input id="ey-address" data-ey="address" value="${v("address")}"></div>
    <div><label for="ey-email">Email (optional)</label><input id="ey-email" data-ey="email" value="${v("email")}"></div>
    <div><label for="ey-due">Due date</label><input type="date" id="ey-due" data-ey="due" value="${v("due")}"></div>
    <div class="span2"><label for="ey-item">Item</label><input id="ey-item" data-ey="item" value="${v("item")}"></div>
    <div><label for="ey-qty">Quantity</label><input type="number" min="1" id="ey-qty" data-ey="qty" value="${v("qty")}"></div>
    <div><label for="ey-price">Price each £</label><input type="number" step=".01" min="0" id="ey-price" data-ey="price" value="${v("price")}"></div>
    <div><label for="ey-postage">Postage charged £</label><input type="number" step=".01" min="0" id="ey-postage" data-ey="postage" value="${v("postage")}"></div>
    <div><label for="ey-pers">Personalisation</label><input id="ey-pers" data-ey="personalisation" value="${v("personalisation")}"></div>
    <div class="span2"><label for="ey-note">Note from buyer</label><textarea id="ey-note" data-ey="note" rows="2">${v("note")}</textarea></div></div>
    ${dupe?`<p class="push-bad"><strong>Etsy order ${esc(f.receipt)} is already in the app as ${esc(dupe.num)}.</strong> Adding it again makes a duplicate.</p>`:""}
    <label class="check plain push-tick"><input type="checkbox" id="ey-push" ${f.push!==false?"checked":""}> Then create it in Shopify as a paid order, ready to ship</label>`;
}
function etsyModalRender(){
  let box=document.getElementById("etsyModal");
  if(!etsyImp){if(box)box.remove();return}
  if(!box){box=document.createElement("div");box.id="etsyModal";box.className="lb-wrap";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-labelledby","etsyTitle");document.body.appendChild(box)}
  const step=etsyImp.step;
  box.innerHTML=`<div class="lb-card push-card" style="width:min(640px,100%)">
    <div class="lb-head"><h2 id="etsyTitle">Add an Etsy order</h2><button class="x" data-act="etsyCancel" aria-label="Close">×</button></div>
    ${step==="paste"?`<p class="hint">For Etsy orders that don't come through Shopify, such as custom orders with no SKU. In Etsy, open the order (Shop Manager › Orders), select all the text on the page, copy it and paste it below. The sale email works too. You can also paste the listing link.</p>
      <textarea id="ey-text" rows="9" placeholder="Paste the Etsy order or sale email here" style="width:100%">${esc(etsyImp.text||"")}</textarea>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;justify-content:flex-end">
        <button class="btn ghost" data-act="etsyManual">Fill in by hand</button><button class="btn" data-act="etsyParse">Read it</button></div>`
    :`<p class="hint">${etsyImp.parsed?"Check what was picked up and fill any gaps.":"Fill in the order details."} It's added as paid, because Etsy has already taken the payment.</p>
      ${etsyFields()}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;justify-content:flex-end">
        <button class="btn ghost" data-act="etsyBack">Back</button><button class="btn" data-act="etsyAdd">Add order</button></div>`}
  </div>`;
  setTimeout(()=>(document.getElementById(step==="paste"?"ey-text":"ey-name"))?.focus(),20);
}
function etsyCollect(){if(!etsyImp||etsyImp.step!=="form")return;document.querySelectorAll("#etsyModal [data-ey]").forEach(el=>{etsyImp.f[el.dataset.ey]=el.value});
  const p=document.getElementById("ey-push");if(p)etsyImp.f.push=p.checked}
function etsyAdd(){
  etsyCollect();const f=etsyImp.f;
  if(!(f.item||"").trim()||!(n(f.price)>0)){toast("Add the item and its price first");return}
  const dupe=f.receipt&&db.orders.find(o=>o.etsyReceipt===f.receipt||(o.shopify&&o.shopify.receipt===f.receipt));
  if(dupe&&!etsyImp.dupeOk){etsyImp.dupeOk=true;toast(`Already in the app as ${dupe.num}. Press Add order again to add it anyway.`);return}
  const o=newOrder(),ch=CHANNELS.etsy;
  o.status="new";o.item=f.item.trim();o.qty=Math.max(1,Math.round(n(f.qty))||1);o.price=n(f.price).toFixed(2);o.balancePaid=true;
  o.due=f.due||addDaysFrom(today(),n(db.sync.leadDays)||7);o.etsyReceipt=(f.receipt||"").trim();
  Object.assign(o.customer,{name:(f.name||"").trim(),address:(f.address||"").trim(),email:(f.email||"").trim(),source:"Etsy"});
  o.spec.personalisation=(f.personalisation||"").trim();
  o.notes=[o.etsyReceipt?`Etsy custom order, receipt #${o.etsyReceipt}`:"Etsy custom order",f.listing?`Listing: ${f.listing}`:"",f.note?`Note from buyer: ${f.note}`:""].filter(Boolean).join("\n");
  Object.assign(o.costing,{channel:"etsy",feePct:ch.pct,feeFix:ch.fix,postage:n(f.postage)});
  o.log=[{t:new Date().toISOString(),text:`Added from Etsy${o.etsyReceipt?` (receipt ${o.etsyReceipt})`:""}`}];
  db.orders.push(o);save();const push=f.push!==false;etsyImp=null;etsyModalRender();
  go({page:"order",id:o.id,tab:"info",ci:-1});toast(`${o.num} added from Etsy`);
  if(push){pushOpen=o.id;pushModalRender()}
}
/* ---------- Quote → order, and pushing an order to Shopify ---------- */
let convOpen=null,pushOpen=null;const PUSH={busy:null};
const shopReady=()=>!!(db.sync.last&&db.sync.last.ok)||SY.perm==="granted";
function convertPanel(o){const t=totals(o);
  return `<div class="convert">
    <h3>Turn ${qnum(o)} into an order</h3>
    <p class="hint">Check the money and due date, then it moves to your active orders${isFinite(t.total)?` at ${gbp(t.total)}${n(o.costing.postage)?` + ${gbp(n(o.costing.postage))} postage`:""}`:""}.</p>
    <div class="fields">
      <div><label for="cv-deposit">Deposit taken £</label><input type="number" step="any" min="0" id="cv-deposit" data-f="deposit" value="${esc(o.deposit)}"></div>
      <div><label for="cv-due">Due date</label><input type="date" id="cv-due" data-f="due" value="${esc(o.due)}"></div></div>
    <label class="check plain"><input type="checkbox" id="cv-paid" data-f="balancePaid" ${o.balancePaid?"checked":""}> Paid in full</label>
    <label class="check plain"><input type="checkbox" id="convPush" ${shopReady()?"checked":""}> Also create this order in Shopify</label>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn" data-act="convertQuote">Turn into order</button><button class="btn ghost" data-act="convertCancel">Cancel</button></div></div>`;
}
// What gets sent to Shopify: the quote's items (using the edited message wording if there is one), spec lines as item details, postage
function shopifyLines(o){
  const t=totals(o),mi=msgItems(o),lines=[];
  const kv=arr=>arr.map(l=>{const i=l.indexOf(":");return i>0?{key:l.slice(0,i).trim(),value:l.slice(i+1).trim()}:{key:"Detail",value:l}}).filter(x=>x.value);
  const main=mi[0];
  if(o.item||main||n(o.price)>0)lines.push({title:(main&&main.title)||o.item||"Handmade leather item",qty:t.q,price:t.price,
    attrs:kv(main?main.sub:specOf(o.spec))});
  (o.extras||[]).filter(exOn).forEach((x,i)=>{const m=mi[i+1];
    lines.push({title:(m&&m.title)||x.desc||"Extra item",qty:exQ(x),price:exCalc(o,x).price,attrs:kv(m?m.sub:specOf(x.spec))})});
  return lines;
}
function shipOf(o){return o.ship!=null?!!o.ship:(n(o.costing.postage)>0||!!(o.customer.address||"").trim()||!!o.etsyReceipt||o.customer.source==="Etsy")}
function payState(o){return o.balancePaid?"paid":n(o.deposit)>0?"deposit":"unpaid"}
function shopifyPushCard(o){
  if(o===DRAFT)return "";   // nothing to send until the quote exists
  const busy=PUSH.busy===o.id,dr=o.shopifyDraft,shopSlug="1vw01b-1r";
  if(dr)return `<section class="card"><h2>Shopify <span class="tot">${esc(dr.name)}</span></h2>
    <p class="hint">Draft order ${esc(dr.name)} is in Shopify. Open it, press Collect payment, then Payment due later (or Mark as paid). It links up here on the next sync and takes the order number.${dr.error?` Shopify said: ${esc(dr.error)}`:""}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap">${payState(o)==="paid"?`<button class="btn" data-act="pushRetry" ${busy?"disabled":""}>${busy?"Working…":"Finish as paid"}</button>`:""}
    <a class="btn ghost" href="https://admin.shopify.com/store/${shopSlug}/draft_orders/${encodeURIComponent(String(dr.id).split("/").pop())}" target="_blank" rel="noopener">Open draft in Shopify ↗</a></div></section>`;
  return `<section class="card"><h2>Shopify</h2><p class="hint">Not in Shopify yet. Use the <strong>Create in Shopify</strong> button at the top of the order to add it; it takes Shopify's next order number.</p>
    <button class="btn ghost" data-act="pushOpen">Create in Shopify…</button></section>`;
}
function shopHeadBtn(o){
  const slug="1vw01b-1r";
  if(o.shopify){const nid=String(o.shopify.id).split("/").pop();
    return `<a class="btn ghost shopbtn" href="https://admin.shopify.com/store/${slug}/orders/${encodeURIComponent(nid)}" target="_blank" rel="noopener" title="Open this order in Shopify">✓ In Shopify ${esc(o.shopify.name)} ↗</a>`}
  if(o.status==="cancelled")return "";
  return `<button class="btn shopbtn go" data-act="pushOpen" ${PUSH.busy===o.id?"disabled":""}>${PUSH.busy===o.id?"Creating in Shopify…":o.shopifyDraft?"Finish in Shopify":"Create in Shopify"}</button>`;
}
// Confirmation pop-up: summary, a warning, a tick box, then the final button
function pushModalRender(){
  let box=document.getElementById("pushModal");const o=cur();
  if(!pushOpen||!o||o.id!==pushOpen||o.shopify){if(box)box.remove();if(o&&o.shopify)pushOpen=null;return}
  if(!box){box=document.createElement("div");box.id="pushModal";box.className="lb-wrap";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-labelledby","pushTitle");document.body.appendChild(box)}
  const busy=PUSH.busy===o.id,dr=o.shopifyDraft;
  const L=shopifyLines(o),post=n(o.costing.postage),tot=L.reduce((a,l)=>a+(isFinite(l.price)?l.price*l.qty:0),0)+post;
  const bad=!dr&&(!L.length||L.some(l=>!isFinite(l.price)||l.price<=0));
  const ps=payState(o),payTxt={paid:"Paid in full: created as a paid order",deposit:`Deposit of ${gbp(n(o.deposit))}, ${gbp(Math.max(0,tot-n(o.deposit)))} still to pay`,unpaid:"Nothing paid yet"}[ps];
  const c=o.customer,wasTicked=document.getElementById("pushTick")?.checked;
  box.innerHTML=`<div class="lb-card push-card">
    <div class="lb-head"><h2 id="pushTitle">${dr?"Finish this order in Shopify":ps==="paid"?"Create this order in Shopify?":"Create a draft order in Shopify?"}</h2><button class="x" data-act="pushCancel" aria-label="Close" ${busy?"disabled":""}>×</button></div>
    ${dr?`<div class="push-warn" role="status"><strong>Draft order ${esc(dr.name)} is waiting in Shopify.</strong> To turn it into an order: open it in Shopify, press <strong>Collect payment</strong>, then <strong>Payment due later</strong>${dr.pay==="deposit"?` (then record the ${gbp(n(o.deposit))} deposit on the order)`:""}, or <strong>Mark as paid</strong> if they've paid. The app links to it on the next sync and takes its order number.${dr.error?` Last time Shopify said: ${esc(dr.error)}`:""}</div>`
    :ps==="paid"?`<div class="push-warn" role="alert"><strong>This creates a real, paid order in your Shopify store.</strong> It will show in your Shopify orders and sales reports, and it can't be undone from this app. To remove it you'd need to cancel it in Shopify.</div>`
    :`<div class="push-warn" role="alert"><strong>This creates a draft order in your Shopify store.</strong> Shopify only lets this app mark orders as paid, so for an unpaid or deposit order you finish it in Shopify: open the draft, press <strong>Collect payment</strong>, then <strong>Payment due later</strong>${ps==="deposit"?" and record the deposit":""}. The app links to it on the next sync.</div>`}
    <ul class="items">${L.map(l=>`<li><span>${esc(l.title)}${l.qty>1?` × ${l.qty}`:""}${l.attrs.length?`<small>${esc(l.attrs.map(a=>`${a.key}: ${a.value}`).join(" · "))}</small>`:""}</span><span>${isFinite(l.price)?gbp(l.price*l.qty):"—"}</span></li>`).join("")||`<li><span><em class="muted">No items yet</em></span><span></span></li>`}
      ${post?`<li><span>Postage</span><span>${gbp(post)}</span></li>`:""}</ul>
    <div class="money-list">
      <div class="strong"><span>Total</span><span>${gbp(tot)}</span></div>
      <div><span>Payment</span><span>${payTxt}</span></div>
      <div><span>Customer</span><span style="overflow-wrap:anywhere">${esc([c.name,c.email,c.phone].filter(Boolean).join(" · "))||"—"}</span></div>
      ${["enquiry","quoted"].includes(o.status)?`<div><span>Quote</span><span>Will be marked as accepted</span></div>`:""}</div>
    ${dr?"":`<label class="check plain" style="margin-top:10px"><input type="checkbox" id="pushShip" data-act="pushShip" ${shipOf(o)?"checked":""} ${busy?"disabled":""}> Needs shipping (posted to the customer, so you can buy a label in Shopify)</label>`}
    <p class="hint" style="margin:10px 0 0">Wrong? Cancel and change the price, deposit or "Paid in full" under Money on the Info tab. Shopify won't email the customer.</p>
    ${dr&&ps!=="paid"?"":bad?`<p class="push-bad"><strong>Every item needs a price above £0 before it can go to Shopify.</strong></p>`:`
    <label class="check plain push-tick"><input type="checkbox" id="pushTick" data-act="pushTick" ${wasTicked?"checked":""} ${busy?"disabled":""}> I've checked the items, total, payment and customer above are right</label>`}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px;justify-content:flex-end">
      <button class="btn ghost" data-act="pushCancel" ${busy?"disabled":""}>Cancel</button>
      ${dr?`<a class="btn ghost" href="https://admin.shopify.com/store/1vw01b-1r/draft_orders/${encodeURIComponent(String(dr.id).split("/").pop())}" target="_blank" rel="noopener">Open draft in Shopify ↗</a>`:""}
      ${dr&&ps!=="paid"?"":`<button class="btn danger-fill" id="pushYes" data-act="pushGo" ${bad||busy||!wasTicked?"disabled":""}>${busy?"Creating…":dr?"Yes, finish the order as paid":ps==="paid"?"Yes, create the paid order in Shopify":"Yes, create the draft in Shopify"}</button>`}</div>
  </div>`;
}
function gqlPayload(res){let pl=res&&res.payload;
  if(typeof pl==="string"){const i=pl.indexOf("{");try{pl=JSON.parse(i>=0?pl.slice(i):pl)}catch(_){throw {code:"tool_error",message:pl.slice(0,300)}}}
  const hasData=pl&&pl.data&&Object.values(pl.data).some(v=>v!=null);
  if(pl&&pl.errors&&arr(pl.errors).length&&!hasData)throw {code:"tool_error",message:arr(pl.errors).map(e=>e.message||e).join("; ")};
  return (pl&&pl.data)||{}}
const uErr=x=>arr(x&&x.userErrors).map(e=>e.message).join("; ");
function ukPhone(p){let d=String(p||"").replace(/[^\d+]/g,"");if(!d)return "";if(d.startsWith("00"))d="+"+d.slice(2);if(d.startsWith("0"))d="+44"+d.slice(1);if(!d.startsWith("+"))d="+"+d;return /^\+\d{10,15}$/.test(d)?d:""}
// Link an order in this app to the Shopify order made from it
function linkPushed(o,so,L){
  const old=o.num;L=L||shopifyLines(o);
  o.shopify={id:so.id,name:so.name,src:o.etsyReceipt?"etsy":"draft",receipt:o.etsyReceipt||"",financial:so.displayFinancialStatus,fulfillment:so.displayFulfillmentStatus,fulfilledSeen:false,cancelledSeen:false,
    total:amt(so.totalPriceSet),items:L.map(l=>({title:l.title,variant:"",sku:"",qty:l.qty,price:l.price})),pushed:true};
  delete o.shopifyDraft;o.num=so.name;db.sync.maxShopify=Math.max(db.sync.maxShopify||0,numOf(so.name));
  if(["enquiry","quoted","new"].includes(o.status)){o.status=o.balancePaid?"making":n(o.deposit)>0?"deposit":"making";o.completed=""}
  addLog(o,`Now Shopify order ${so.name}${old&&old!==so.name?` (was ${old})`:""}`);
}
const ORDER_F=`id name displayFinancialStatus displayFulfillmentStatus totalPriceSet{shopMoney{amount}}`;
// Drafts finished in Shopify: link them up (called from sync)
async function linkDrafts(mcp){
  for(const o of db.orders.filter(x=>x.shopifyDraft&&!x.shopify)){
    try{const res=await mcp.callTool(SHOPIFY,"graphql_query",{query:`query($id:ID!){draftOrder(id:$id){status order{${ORDER_F}}}}`,variables:{id:o.shopifyDraft.id}},{cache:false});
      const d=gqlPayload(res).draftOrder;
      if(d&&d.order){linkPushed(o,d.order);addLog(o,"Draft finished in Shopify and linked")}
      else if(!d){addLog(o,`Draft ${o.shopifyDraft.name} no longer in Shopify`);delete o.shopifyDraft}
    }catch(_){}
  }
}
async function pushShopify(o){
  if(PUSH.busy)return;
  const mcp=await claude.use("mcp");if(!mcp){toast("Shopify isn't reachable just now. Try again in a minute.");return}
  const run=async(query,variables)=>gqlPayload(await mcp.callTool(SHOPIFY,"graphql_mutation",{query,variables},{cache:false}));
  PUSH.busy=o.id;safeRender();pushModalRender();
  const ps=payState(o),money=v=>({amount:(+v).toFixed(2),currencyCode:"GBP"});
  try{
    let dr=o.shopifyDraft;
    if(!dr){
      const L=shopifyLines(o),c=o.customer,nm=(c.name||"").trim().split(/\s+/).filter(Boolean),post=n(o.costing.postage);
      const first=nm.length>1?nm.slice(0,-1).join(" "):(nm[0]||""),last=nm.length>1?nm[nm.length-1]:"";
      const email=/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((c.email||"").trim())?c.email.trim():"",ph=ukPhone(c.phone);
      const input={
        lineItems:L.map(l=>({title:l.title,quantity:l.qty,originalUnitPriceWithCurrency:money(l.price),requiresShipping:shipOf(o),taxable:true,customAttributes:l.attrs.slice(0,20)})),
        note:[o.etsyReceipt?"From LW Orders":`From LW Orders, quote ${qnum(o)}`,o.due?`Ready by ${fmtDate(o.due)}`:"",c.address?`Address: ${c.address}`:"",
          ps==="deposit"?`Deposit paid: ${gbp(n(o.deposit))}`:"",o.etsyReceipt?`Etsy receipt #${o.etsyReceipt} (paid on Etsy)`:"",o.quoteNote||""].filter(Boolean).join("\n"),
        tags:["LW Orders","Custom order",...(o.etsyReceipt||o.customer.source==="Etsy"?["Etsy"]:[])]};
      if(o.etsyReceipt)input.poNumber="Etsy "+o.etsyReceipt;
      // Etsy buyers: put the delivery address on the Shopify order so it can be shipped from there
      const adr=(c.address||"").split(",").map(x=>x.trim()).filter(Boolean),pcI=adr.findIndex(x=>/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i.test(x));
      if(first&&adr.length&&pcI>=0){const pcM=adr[pcI].match(/\b([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\b/i),before=adr[pcI].replace(pcM[0],"").trim();
        let lines=adr.slice(0,pcI).concat(before?[before]:[]);
        const COUNTY=/shire$|^(?:norfolk|suffolk|essex|kent|cornwall|devon|dorset|surrey|somerset|rutland|cumbria|merseyside|middlesex|county durham|tyne and wear|isle of wight|(?:east|west) sussex|(?:west|south|north) yorkshire|east riding of yorkshire|greater (?:london|manchester)|west midlands)$/i;
        let county="";if(lines.length>2&&COUNTY.test(lines[lines.length-1]))county=lines.pop();
        input.shippingAddress={firstName:first,lastName:last,address1:lines[0]||"",address2:lines.length>2?lines.slice(1,-1).join(", "):"",city:lines.length>1?lines[lines.length-1]:"",zip:pcM[1].toUpperCase(),countryCode:"GB"}}
      if(post)input.shippingLine={title:"Postage",priceWithCurrency:money(post)};
      if(email)input.email=email;
      if(ph)input.phone=ph;
      if(first)input.billingAddress={firstName:first,lastName:last,countryCode:"GB",...(ph?{phone:ph}:{})};
      const Q=`mutation($input:DraftOrderInput!){draftOrderCreate(input:$input){draftOrder{id name} userErrors{field message}}}`;
      let d=await run(Q,{input}),r=d.draftOrderCreate;
      if(r&&!r.draftOrder&&/phone/i.test(uErr(r))){delete input.phone;if(input.billingAddress)delete input.billingAddress.phone;d=await run(Q,{input});r=d.draftOrderCreate}
      if(!r||!r.draftOrder)throw {code:"tool_error",message:uErr(r)||"Shopify didn't create the draft order."};
      dr=o.shopifyDraft={id:r.draftOrder.id,name:r.draftOrder.name,pay:ps};
      addLog(o,`Draft order ${dr.name} created in Shopify`);save();
    }
    if(ps!=="paid"){
      // Shopify only lets this connection mark orders as paid, so unpaid / deposit orders are finished in Shopify
      if(["enquiry","quoted"].includes(o.status)){o.status=n(o.deposit)>0?"deposit":"making";o.completed=""}
      save();toast(`Draft ${dr.name} is in Shopify. Open it and choose Payment due later to make it an order.`);
      return;
    }
    const cd=await run(`mutation($id:ID!){draftOrderComplete(id:$id){draftOrder{order{${ORDER_F}}} userErrors{field message}}}`,{id:dr.id});
    const cr=cd.draftOrderComplete,so=cr&&cr.draftOrder&&cr.draftOrder.order;
    if(!so){dr.error=uErr(cr)||"no order came back";save();throw {code:"draft_only",message:dr.error}}
    linkPushed(o,so);pushOpen=null;save();toast(`Order ${so.name} created in Shopify and marked paid`);
  }catch(e){
    const msg=String((e&&e.message)||"").replace(/^Mutation failed with \d+ error\(s\):\s*-?\s*/i,"").trim();
    toast(e&&e.code==="draft_only"?"The draft is in Shopify but couldn't be finished from here. Open it in Shopify.":(msg?"Shopify said: "+msg:(SYNC_MSG[e&&e.code]||"Couldn't create the order in Shopify.")));
    if(e&&e.code!=="draft_only"&&msg)addLog(o,"Shopify order not created: "+msg);
    save();
  }finally{PUSH.busy=null;safeRender();pushModalRender()}
}

/* Etsy keeps personalisation to itself: open the order there. The number is copied too, in case Etsy shows its list instead */
const etsyId=o=>{const r=String((o.shopify&&o.shopify.receipt)||o.etsyReceipt||"");return /^\d{6,14}$/.test(r)?r:""};
const etsyBtn=o=>etsyId(o)?`<a class="extlink" data-act="etsyOpen" data-r="${etsyId(o)}" href="https://www.etsy.com/your/orders/sold?order_id=${etsyId(o)}" target="_blank" rel="noopener">Open on Etsy ↗</a>`:"";

/* ---------- Running order: the job queue, in the order you choose, with a full job sheet for each ---------- */
const RUN_FIELDS=[["items","Items to make"],["notes","Order notes"],["spec","Specification"],["cut","Cutting list"],["mats","Materials & hardware"],["stages","Workshop stages"],["bench","My workshop note"],["photos","Photos"],["ship","Deliver to"],["contact","Contact"],["pay","Payment"],["quote","Quote notes"]];
const RUN_LABEL=Object.fromEntries(RUN_FIELDS);
let runDrag=null;
function runCfg(){
  const s=db.settings,r=s.running||{};
  const f=(r.fields||[]).filter(x=>RUN_LABEL[x[0]]).map(x=>[x[0],!!x[1]]);
  RUN_FIELDS.forEach(([k])=>{if(!f.some(x=>x[0]===k))f.push([k,k!=="mats"])});
  return {order:r.order||[],fields:f,st:r.st||["new","deposit","making","ready"]};
}
function runSave(p){db.settings.running={...runCfg(),...p};save()}
// Your own sequence first; anything you haven't placed yet follows, soonest due date first
function runList(){
  const c=runCfg(),pos=new Map(c.order.map((id,i)=>[id,i]));
  return db.orders.filter(o=>isActive(o)&&c.st.includes(o.status)).sort((a,b)=>{
    const x=pos.has(a.id)?pos.get(a.id):1e9,y=pos.has(b.id)?pos.get(b.id):1e9;
    return x-y||(a.due||"9999").localeCompare(b.due||"9999")||numOf(a.num)-numOf(b.num)});
}
const runNote=o=>String(o.notes||"").split("\n").filter(l=>!/^\s*Synced from Etsy receipt #?\d+\s*$/i.test(l)).join("\n").trim();
function runItems(o){
  const sh=o.shopify&&o.shopify.items&&o.shopify.items.length?o.shopify.items:null;
  const out=sh?sh.map((li,i)=>({key:"i"+i,qty:li.qty,title:li.title,variant:li.variant,sku:li.sku,img:li.img,sub:[]}))
    :[{key:"i0",qty:Math.max(1,Math.round(n(o.qty))),title:o.item||"Untitled order",variant:"",sku:"",sub:[]}];
  (o.extras||[]).filter(exOn).forEach((x,i)=>out.push({key:"x"+i,own:"x"+o.extras.indexOf(x),qty:exQ(x),title:x.desc||"Extra item",variant:"",sku:"",sub:specOf(x.spec)}));
  return out;
}
// Every costed thing on the order: the main item, then any extras
const runJobs=o=>[{name:"",c:o.costing,q:Math.max(1,Math.round(n(o.qty)))},...(o.extras||[]).filter(exOn).map(x=>({name:x.desc||"Extra item",c:exEnsure(o,x).costing,q:exQ(x)}))];
function runCut(o){
  const rows=[],need=[];
  runJobs(o).forEach(j=>{let a=0;
    j.c.leather.forEach(r=>{if(!(sqft(r)>0))return;a+=sqft(r);const l=lthById(r[5]);
      rows.push({piece:[j.name,r[0]||"Piece"].filter(Boolean).join(": "),leather:l&&l.name||"",size:`${n(r[1])} × ${n(r[2])} cm`,no:Math.round(n(r[3])*j.q)})});
    if(a)need.push(`${j.name?j.name+": ":""}${fmtFt(a*(1+n(j.c.waste)/100)*j.q)} of leather, including ${n(j.c.waste)}% waste`)});
  return {rows,need};
}
function runStages(o){const q=Math.max(1,Math.round(n(o.qty)));
  return (o.costing.lab||[]).filter(r=>String(r[0]).trim()).map(r=>({name:String(r[0]).trim(),mins:n(r[1])*q}))}
const minTxt=m=>m>=60?`${Math.floor(m/60)}h${m%60?` ${Math.round(m%60)}m`:""}`:`${Math.round(m)}m`;
// Plain lines for one section; used by the PDF and by the simple sections on screen. Empty = nothing to show
function runLines(o,k){
  const t=totals(o),c=o.customer;
  switch(k){
    case "notes":return runNote(o)?runNote(o).split("\n"):[];
    case "spec":return specOf(o.spec);
    case "mats":return runJobs(o).flatMap(j=>j.c.mat.filter(r=>String(r[0]).trim()).map(r=>`${j.name?j.name+": ":""}${r[0]} × ${+(n(r[1])*j.q).toFixed(2)}`));
    case "stages":return runStages(o).map(s=>s.name+(s.mins?` (${minTxt(s.mins)})`:""));
    case "bench":return o.benchNote?String(o.benchNote).split("\n"):[];
    case "ship":return c.address?[c.name,...c.address.split(",")].map(x=>String(x||"").trim()).filter(Boolean):[];
    case "contact":return [c.phone,c.email,c.source&&`From: ${c.source}`,o.shopify&&o.shopify.receipt&&`Etsy receipt #${o.shopify.receipt}`].filter(Boolean);
    case "pay":{const post=n(o.costing.postage),tot=o.shopify&&n(o.shopify.total)?n(o.shopify.total):isFinite(t.total)?t.total+post:NaN;
      const L=[isFinite(tot)?`Total ${gbp(tot)}${post?`, including ${gbp(post)} postage`:""}${t.hasAgreed?"":" (suggested price)"}`:"No price yet"];
      if(o.balancePaid)L.push("Paid in full");else if(isFinite(tot)){if(n(o.deposit))L.push(`Deposit paid ${gbp(n(o.deposit))}`);L.push(`${gbp(Math.max(0,tot-n(o.deposit)))} to collect`)}
      return L}
    case "quote":return o.quoteNote?String(o.quoteNote).split("\n"):[];
  }
  return [];
}
function runBlock(o,k){
  const tk=o.ticks||{},h=(x="")=>`<h3><span>${RUN_LABEL[k]}</span>${x}</h3>`;
  if(k==="items")return `<section class="jb wide">${h()}${runItems(o).map(i=>`<div class="jitem"><span class="q">${i.qty} ×</span>${picBtn(i.img,i.title)}<span class="jt"><b>${esc(i.title)}</b>${i.variant?`<span class="var">${esc(i.variant)}</span>`:""}${i.sub.map(s=>`<small>${esc(s)}</small>`).join("")}${i.sku?`<small>SKU ${esc(i.sku)}</small>`:""}${lwLib.chip(i.sku,o)}${lwLib.ownChip(o,i.own||i.key.slice(1))}</span><button class="tick" data-act="runTick" data-id="${esc(o.id)}" data-k="${i.key}" aria-pressed="${!!tk[i.key]}" aria-label="Made: ${esc(i.title)}">✓</button></div>`).join("")}${lwLib.ownChip(o,"rest")}</section>`;
  if(k==="bench")return `<section class="jb wide">${h()}<textarea data-bench="${esc(o.id)}" aria-label="My workshop note for ${esc(o.num)}" placeholder="Anything to remember at the bench">${esc(o.benchNote||"")}</textarea></section>`;
  if(k==="stages"){const s=runStages(o);return s.length?`<section class="jb wide">${h()}<div class="jstages">${s.map(x=>`<button class="jstage" data-act="runTick" data-id="${esc(o.id)}" data-k="${esc("s:"+x.name)}" aria-pressed="${!!tk["s:"+x.name]}">${esc(x.name)}${x.mins?` · ${minTxt(x.mins)}`:""}</button>`).join("")}</div></section>`:""}
  if(k==="cut"){const c=runCut(o),L=c.rows.some(r=>r.leather);return c.rows.length?`<section class="jb wide">${h()}<table class="cut"><thead><tr><th>Piece</th>${L?"<th>Leather</th>":""}<th>Size</th><th>Cut</th></tr></thead><tbody>${c.rows.map(r=>`<tr><td>${esc(r.piece)}</td>${L?`<td>${esc(r.leather)}</td>`:""}<td>${r.size}</td><td><b>${r.no}</b></td></tr>`).join("")}</tbody></table><p class="muted" style="margin-top:6px">${esc(c.need.join("\n"))}</p></section>`:""}
  if(k==="photos")return `<section class="jb wide" data-phsec="${esc(o.id)}" ${phList(o.id).length?"":"hidden"}>${h()}<div class="phs" data-photos="${esc(o.id)}">${phTiles(o.id,false)}</div></section>`;
  const L=runLines(o,k);
  if(k==="notes")return L.length?`<section class="jb wide cnote">${h()}<p>${esc(L.join("\n"))}</p></section>`:o.shopify&&o.shopify.src==="etsy"?`<section class="jb wide">${h()}<p class="muted">Nothing came through from Etsy. If this one is personalised, check it on Etsy. ${etsyBtn(o)}</p></section>`:"";
  if(!L.length)return "";
  return `<section class="jb">${h(k==="ship"?`<button class="btn ghost small" data-act="runCopy" data-id="${esc(o.id)}">Copy</button>`:"")}<p>${esc(L.join("\n"))}</p></section>`;
}
function renderRunning(){
  const c=runCfg(),list=runList(),placed=new Set(c.order),manual=list.some(o=>placed.has(o.id));
  const short=o=>{const i=runItems(o);return i[0].title+(i.length>1?` + ${i.length-1} more`:"")};
  const set=view.runSet?`<div class="runset"><section><h2>Details on each job</h2><p class="hint" style="margin:0 0 8px">Tick what you want to see. Use the arrows to change the order it appears in.</p>
    ${c.fields.map(([k,on],i)=>`<div class="rf"><label class="check"><input type="checkbox" data-runf="${k}" ${on?"checked":""}> ${RUN_LABEL[k]}</label><button data-act="runField" data-i="${i}" data-d="-1" aria-label="Move ${RUN_LABEL[k]} up" ${i?"":"disabled"}>↑</button><button data-act="runField" data-i="${i}" data-d="1" aria-label="Move ${RUN_LABEL[k]} down" ${i<c.fields.length-1?"":"disabled"}>↓</button></div>`).join("")}</section>
    <section class="runst"><h2>Orders to include</h2><p class="hint" style="margin:0 0 8px">By status.</p>${ACTIVE.map(([k,l])=>`<label class="check"><input type="checkbox" data-runst="${k}" ${c.st.includes(k)?"checked":""}> ${l} (${db.orders.filter(o=>o.status===k).length})</label>`).join("")}</section></div>`:"";
  const at=Math.max(0,list.findIndex(o=>o.id===view.job)),picked=list.some(o=>o.id===view.job),one=list[at],d1=one&&dueInfo(one),sort=!!view.runSort;
  const prog=o=>{const s=runStages(o),k=o.ticks||{},x=s.filter(y=>k["s:"+y.name]).length;return x?` · ${x} of ${s.length} stages done`:""};
  return `<div class="pagehead"><h1>Workshop</h1><div class="runacts"><button class="btn ghost small" data-act="runSet" aria-expanded="${!!view.runSet}">${view.runSet?"Done":"Customise"}</button>${list.length?`<button class="btn ghost small" data-act="runPdf">Save as PDF</button>`:""}</div></div>${set}
  ${list.length?`<div class="run${picked?" picked":""}${sort?" sorting":""}"><section class="runq" aria-label="Queue"><h2>${list.length} to make <span>${manual&&sort?`<button class="btn ghost small" data-act="runReset">Sort by due date</button>`:""}<button class="btn ghost small" data-act="runSort" aria-pressed="${sort}">${sort?"Done":"Change order"}</button></span></h2>
    ${sort?`<p class="hint" style="margin:0 0 10px">Drag, or use the arrows. ${manual?"New orders join at the bottom.":"It's soonest due first until you change it."}</p>`:""}
    <ol id="runOl">${list.map((o,i)=>{const d=dueInfo(o);return `<li class="rq ${d.cls}" data-id="${esc(o.id)}">${sort?`<button class="grip" data-grip aria-hidden="true" tabindex="-1">⠿</button>`:`<span class="opic" data-thumb="${esc(o.id)}">${rowPic(o)}</span>`}
      <button class="rqgo" data-act="runGo" data-id="${esc(o.id)}" ${i===at?'aria-current="true"':""}><b>${esc(short(o))}</b><small>${esc(o.customer.name.trim())||"No customer yet"} · ${esc(o.num)}</small><small class="${d.cls}">${d.txt}${prog(o)}</small></button>
      ${sort?`<button data-act="runMove" data-id="${esc(o.id)}" data-d="-1" aria-label="Move ${esc(o.num)} up" ${i?"":"disabled"}>↑</button><button data-act="runMove" data-id="${esc(o.id)}" data-d="1" aria-label="Move ${esc(o.num)} down" ${i<list.length-1?"":"disabled"}>↓</button>`:""}</li>`}).join("")}</ol></section>
  <div class="runsheets"><div class="jobnav"><button class="back" data-act="runBack">← All jobs</button><span>${at+1} of ${list.length}</span><button class="btn ghost small" data-act="runGo" data-id="${esc((list[at-1]||one).id)}" ${at?"":"disabled"}>Previous</button><button class="btn ghost small" data-act="runGo" data-id="${esc((list[at+1]||one).id)}" ${at<list.length-1?"":"disabled"}>Next</button></div>
    ${[one].map(o=>`<article class="js ${d1.cls}" id="js-${esc(o.id)}"><div class="jshead">
      <div class="who"><h2>${esc(o.customer.name.trim())||"No customer yet"}</h2><div class="meta">${esc(o.num)} · <span class="${d1.cls}">${d1.txt}</span>${o.due?`, ${fmtShort(o.due)}`:""}</div></div>
      <div class="statusbox">${clockBtn(o)}<select data-runstatus="${esc(o.id)}" aria-label="Status of ${esc(o.num)}">${[...ACTIVE,...CLOSED].map(([k,l])=>`<option value="${k}" ${o.status===k?"selected":""}>${l}</option>`).join("")}</select><button class="btn ghost" data-act="open" data-id="${esc(o.id)}" data-from="running">Open order</button></div></div>
    <div class="jsgrid">${c.fields.filter(x=>x[1]).map(x=>runBlock(o,x[0])).join("")}</div></article>`).join("")}</div></div>`
  :`<div class="empty"><b>Nothing in the running order</b>Orders appear here when they come in. Press Customise to choose which statuses to include.</div>`}`;
}
function runSetOrder(ids){
  // Keep the places of orders that are hidden just now, drop ones that are finished or deleted
  const live=new Set(db.orders.filter(isActive).map(o=>o.id)),seen=new Set(ids);
  runSave({order:[...ids,...runCfg().order.filter(id=>live.has(id)&&!seen.has(id))]});
  const y=window.scrollY,q=document.querySelector(".runq"),qy=q?q.scrollTop:0;render();window.scrollTo(0,y);const q2=document.querySelector(".runq");if(q2)q2.scrollTop=qy;
}
function runMove(id,d){const ids=runList().map(o=>o.id),i=ids.indexOf(id),j=i+d;if(i<0||j<0||j>=ids.length)return;
  ids.splice(j,0,ids.splice(i,1)[0]);runSetOrder(ids);
  const b=[...document.querySelectorAll(`#runOl [data-act="runMove"][data-d="${d}"]`)].find(x=>x.dataset.id===id);if(b&&!b.disabled)b.focus()}
document.addEventListener("pointerdown",e=>{const g=e.target.closest("[data-grip]");if(!g||e.button)return;e.preventDefault();
  const li=g.closest(".rq");runDrag={li,id:e.pointerId,y:e.clientY,moved:false};li.classList.add("drag");
  try{g.setPointerCapture(e.pointerId)}catch(_){}});
document.addEventListener("pointermove",e=>{const D=runDrag;if(!D||e.pointerId!==D.id)return;
  // Scroll along when dragging near the top or bottom of the screen
  if(e.clientY<110)window.scrollBy(0,-12);else if(e.clientY>innerHeight-100)window.scrollBy(0,12);
  const sibs=[...D.li.parentElement.children].filter(x=>x!==D.li);
  const before=sibs.find(x=>{const r=x.getBoundingClientRect();return e.clientY<r.top+r.height/2})||null;
  if(D.li.nextElementSibling!==before){D.li.parentElement.insertBefore(D.li,before);D.moved=true}});
const runDrop=e=>{const D=runDrag;if(!D||e.pointerId!==D.id)return;runDrag=null;D.li.classList.remove("drag");
  const mk=D.li.closest("#markOl");if(mk){if(D.moved)lwMarks.setOrder([...mk.children].map(x=>x.dataset.id));else lwMarks.paint();return}
  if(e.type==="pointercancel"||!D.moved){if(view.page==="running")safeRender();return}
  runSetOrder([...document.querySelectorAll("#runOl .rq")].map(x=>x.dataset.id))};
document.addEventListener("pointerup",runDrop);document.addEventListener("pointercancel",runDrop);
function buildRunPdf(){
  const INK=[.071,.071,.071],MUTED=[.373,.373,.373],LINE=[.8,.8,.8],SOFT=[.94,.94,.94];
  const d=new PDF.Doc(),L=40,R=d.W-40,B=d.H-44,c=runCfg(),list=runList();let y=0;
  const top=()=>{d.text(L,44,"Running order",{font:"F3",size:18,color:INK});d.text(R,44,`${fmtDate(today())}  ·  page ${d.pages.length}`,{size:9,color:MUTED,align:"right"});y=62};
  const ensure=h=>{if(y+h>B){d.add();top()}};
  const para=(s,o={})=>PDF.wrap(s,o.size||10,!!o.bold,(o.w||R-L)-(o.in||0)).forEach(l=>{ensure(14);d.text(L+(o.in||0),y+10,l,{size:o.size||10,font:o.bold?"F2":"F1",color:o.color||INK});y+=(o.size||10)+3.5});
  top();
  list.forEach((o,i)=>{
    ensure(120);d.rect(L,y,R-L,28,SOFT);
    d.text(L+8,y+19,`${i+1}.  ${o.num}   ${PDF.wrap(o.customer.name.trim()||"No customer yet",12,true,250)[0]}`,{font:"F2",size:12,color:INK});
    d.text(R-8,y+19,o.due?`Due ${fmtDate(o.due)}`:"No due date",{font:"F2",size:10,color:INK,align:"right"});y+=34;
    const sec=(t,fn)=>{ensure(32);d.text(L,y+9,t,{font:"F2",size:8,color:MUTED});y+=12;fn();y+=5};
    c.fields.filter(x=>x[1]).forEach(([k])=>{
      if(k==="items"){sec(RUN_LABEL[k],()=>{runItems(o).forEach(it=>{ensure(18);d.stroke(L,y+1,10,10,INK,.8);para(`${it.qty} × ${it.title}`,{bold:true,size:10.5,in:18});[it.variant,...it.sub,it.sku&&`SKU ${it.sku}`,...lwLib.forSku(it.sku).map(t=>`Template: ${t.name} (${t.file})`),...lwLib.ownAt(o,it.own||it.key.slice(1)).map(t=>`Template: ${t.name}`)].filter(Boolean).forEach(s=>para(s,{in:18}))});lwLib.ownAt(o,"rest").forEach(t=>para(`Template: ${t.name}`,{in:18}))});return}
      if(k==="cut"){const q=runCut(o);if(q.rows.length)sec(RUN_LABEL[k],()=>{q.rows.forEach(r=>para(`${r.no} off   ${r.size}   ${r.piece}${r.leather?`  (${r.leather})`:""}`));q.need.forEach(s=>para(s,{size:9,color:MUTED}))});return}
      if(k==="stages"){const s=runLines(o,k);if(s.length)sec(RUN_LABEL[k],()=>{let x=L;ensure(16);s.forEach(t=>{const w=PDF.width(t,9.5,false)+28;if(x+w>R&&x>L){x=L;y+=16;ensure(16)}d.stroke(x,y+1,9,9,INK,.7);d.text(x+14,y+9,t,{size:9.5,color:INK});x+=w});y+=16});return}
      const s=runLines(o,k);if(!s.length)return;
      sec(RUN_LABEL[k],()=>{if(k==="ship"||k==="contact"||k==="pay"||k==="spec")para(s.join(k==="ship"?", ":"   ·   "));else s.forEach(t=>t.trim()?para(t,{bold:k==="notes"}):y+=5)});
    });
    y+=4;d.line(L,y,R,y,LINE);y+=14;
  });
  return d.bytes();
}

/* ---------- Restock: shop items running low, from Shopify's stock and sales ---------- */
const KEY_STOCK="lwOrders.stock.v1",RS={busy:false,err:null,tried:false,write:false};
let STOCK=null;try{STOCK=JSON.parse(localStorage.getItem(KEY_STOCK)||"null")}catch(_){}
if(!STOCK||!Array.isArray(STOCK.v))STOCK=null;
const rsCfg=()=>({at:1,to:3,items:{},...(db.settings.restock||{})});
function rsSave(p){db.settings.restock={...rsCfg(),...p};rsSnap();save()}
// A copy of the To restock list, in your order, for the phone's widget
function rsSnap(){if(!STOCK||!db)return;
  const items=rsLists().now.slice(0,40).map(x=>({id:x.id,p:x.p,t:x.t||"",n:rsMake(x),on:rsShelf(x),com:x.com||0,img:x.img||""}));
  const c=db.settings.restock||{},s={at:STOCK.at,items};if(JSON.stringify(c.snap)===JSON.stringify(s))return;
  db.settings.restock={...c,snap:s};save()}
function rsSet(id,p){const c=rsCfg(),it={...(c.items[id]||{}),...p};Object.keys(it).forEach(k=>{if(it[k]==null)delete it[k]});
  const items={...c.items};if(Object.keys(it).length)items[id]=it;else delete items[id];rsSave({items})}
const rsItem=x=>rsCfg().items[x.id]||{};
const rsFind=id=>STOCK&&STOCK.v.find(x=>x.id===id);
const rsName=x=>x.p+(x.t?` (${x.t})`:"");
// A count below zero means more were sold than Shopify had; the shelf itself can't hold fewer than none
const rsShelf=x=>Math.max(0,x.on);
const rsSpare=x=>rsShelf(x)-x.com;
const stDays=()=>STOCK&&STOCK.days||90;
const rsKeep=x=>rsItem(x).to||Math.max(rsCfg().to,Math.ceil(n(x.sold)*30/stDays()));
const rsLow=x=>rsSpare(x)<=Math.min(rsCfg().at,rsKeep(x)-1);
const rsMake=x=>rsItem(x).n||Math.max(1,rsKeep(x)-rsSpare(x));
function rsLists(){
  const all=STOCK?STOCK.v:[],now=[],slow=[],skip=[];
  all.forEach(x=>{const it=rsItem(x);
    if(it.n)now.push(x);else if(it.off)skip.push(x);
    else if(rsLow(x))(x.sold>0||x.com>0||!STOCK.sales?now:slow).push(x)});
  now.sort((a,b)=>(b.com>rsShelf(b))-(a.com>rsShelf(a))||n(b.sold)-n(a.sold)||rsSpare(a)-rsSpare(b)||rsName(a).localeCompare(rsName(b)));
  // Your own order once you've moved things: newly low items join at the bottom
  const ord=rsCfg().order||[];if(ord.length){const pos=new Map(ord.map((id,i)=>[id,i]));now.sort((a,b)=>(pos.has(a.id)?pos.get(a.id):1e9)-(pos.has(b.id)?pos.get(b.id):1e9))}
  return {now,slow,skip,all};
}
function rsShown(){const k=view.rst||"now",q=(view.rsq||"").trim().toLowerCase(),L=rsLists()[k]||[];
  return k==="all"&&q?L.filter(x=>(rsName(x)+" "+x.sku).toLowerCase().includes(q)):L}
function rsMove(id,d){const ids=rsLists().now.map(x=>x.id),i=ids.indexOf(id),j=i+d;if(i<0||j<0||j>=ids.length)return;
  ids.splice(j,0,ids.splice(i,1)[0]);const seen=new Set(ids);
  rsSave({order:[...ids,...(rsCfg().order||[]).filter(x=>!seen.has(x))].slice(0,500)});   // keeps the place of anything off the list for now
  rsDraw();const b=[...document.querySelectorAll(`[data-act="rsMove"][data-d="${d}"]`)].find(x=>x.dataset.id===id);if(b&&!b.disabled)b.focus()}
function rsDraw(){const y=window.scrollY;render();window.scrollTo(0,y)}
const rsSum=L=>{const t=L.reduce((a,x)=>a+rsMake(x),0);return `${L.length} item${L.length===1?"":"s"}, ${t} to make`};
function rsTotals(){const e=document.getElementById("rsSum");if(e)e.textContent=rsSum(rsShown())}
function rsRow(x,k){
  const it=rsItem(x),sh=rsShelf(x),sp=rsSpare(x),low=rsLow(x),listed=!!it.n||(!it.off&&low),id=esc(x.id);
  const btn=(a,l,g=true)=>`<button class="btn small${g?" ghost":""}" data-act="${a}" data-id="${id}">${l}</button>`;
  const done=view.rsDone===x.id;
  return `<div class="rs ${sp<=0?"out":low?"low":""}"><div class="what">${picBtn(x.img,rsName(x))}<div><b>${esc(x.p)}</b>${x.t?`<span class="var">${esc(x.t)}</span>`:""}
      <small><span class="stk">${sh} in stock</span>${x.com?` · <span class="${x.com>sh?"owe":""}">${x.com} needed for open orders</span>`:""}${STOCK.sales?` · ${n(x.sold)} sold in ${stDays()} days`:""}${x.sku?` · ${esc(x.sku)}`:""}</small></div></div>
    <div><label for="rk-${id}">Keep</label><input type="number" min="0" step="1" id="rk-${id}" data-rs="to" data-id="${id}" value="${it.to||""}" placeholder="${rsKeep(x)}"></div>
    ${listed||k==="slow"?`<div class="mk"><label for="rn-${id}">Make</label><input type="number" min="0" step="1" id="rn-${id}" data-rs="n" data-id="${id}" value="${rsMake(x)}"></div>`:"<div></div>"}
    <div class="rsbtns">${k==="skip"?btn("rsUnskip","Flag again"):k==="slow"?btn("rsFlag","Add to list")+btn("rsSkip","Don't restock"):listed?btn("rsDone","Made",false)+btn("rsSkip","Don't restock"):btn("rsFlag","Add to list")}</div>
    ${done?`<div class="rsok"><div><label for="rsMade">Made</label><input type="number" min="1" step="1" id="rsMade" value="${rsMake(x)}"></div>
      <p>Shopify's stock will change from ${x.on} to <strong id="rsTo">${sh+rsMake(x)}</strong>.${x.on<0?" It was below zero, so it starts again from 0.":""}</p>
      <button class="btn" data-act="rsAdd" ${RS.write?"disabled":""}>${RS.write?"Saving…":"Add to Shopify stock"}</button><button class="btn ghost" data-act="rsCancel">Cancel</button></div>`:""}</div>`;
}
function renderRestock(){
  const c=rsCfg(),k=view.rst||"now",R=rsLists(),L=rsShown();
  const opt=(a,b,v,f)=>Array.from({length:b-a+1},(_,i)=>a+i).map(i=>`<option value="${i}" ${i===v?"selected":""}>${f(i)}</option>`).join("");
  const head=`<div class="pagehead"><div><h1>Inventory</h1><div class="muted">${RS.busy?"Checking Shopify stock…":STOCK?`Stock checked ${ago(STOCK.at)}`:"Stock not checked yet"}</div></div>
    <div class="runacts">${STOCK&&L.length&&k!=="skip"&&k!=="all"?`<button class="btn ghost" data-act="rsCopy">Copy list</button>`:""}<button class="btn" data-act="rsCheck" ${RS.busy?"disabled":""}>Check stock now</button></div></div>
    ${RS.err?`<div class="banner"><span>${esc(RS.err)}${STOCK?" Showing the last stock check.":""}</span></div>`:""}`;
  if(!STOCK)return head+`<div class="empty"><b>${RS.busy?"Checking your stock":"No stock figures yet"}</b>${RS.busy?"This takes a few seconds.":"Press Check stock now to read your stock from Shopify."}</div>`;
  const chip=(f,l)=>`<button class="chip" data-act="rsTab" data-f="${f}" aria-pressed="${k===f}">${l}${f==="count"||f==="mat"?"":` · ${R[f].length}`}</button>`;
  const chips=`<div class="chips" role="group" aria-label="Which items">${chip("now","To restock")}${R.slow.length||k==="slow"?chip("slow","Low, not selling"):""}${chip("all","All stock")}${R.skip.length||k==="skip"?chip("skip","Not restocking"):""}${chip("count","Stock count")}${chip("mat","Materials")}</div>`;
  if(k==="count")return head+chips+ccHtml();
  if(k==="mat")return head+chips+matHtml();
  const hint={now:"Low in stock and selling, or needed for an open order.",slow:`Low in stock, but none sold in the last ${stDays()} days. Add the ones you want to make.`,all:"Every item Shopify counts stock for.",skip:"Items you've chosen not to restock, such as made-to-order ones."}[k];
  const none={now:"Nothing to restock",slow:"Nothing here",all:"No items match",skip:"Nothing skipped"}[k];
  return head+chips+`
  <details class="more rsmore" ${view.rsset?"open":""}><summary data-act="rsSet">Flag at ${c.at?`${c.at} or fewer`:"none left"}, keep ${c.to} of each</summary><div class="rsbar"><div><label for="rs-at">Flag when stock is</label><select id="rs-at" data-rscfg="at">${opt(0,10,c.at,i=>i?`${i} or fewer`:"None left")}</select></div>
    <div><label for="rs-to">Keep at least</label><select id="rs-to" data-rscfg="to">${opt(1,20,c.to,i=>`${i} of each`)}</select></div>
    <p>Best sellers are topped up to about a month of sales if that's more. Type in Keep to set your own level for an item, or in Make to change how many.</p></div></details>
  ${k==="all"?`<p><input class="search" type="search" id="rsSearch" placeholder="Search items or SKU" aria-label="Search stock" value="${esc(view.rsq||"")}"></p>`:""}
  <p class="muted">${k==="now"||k==="slow"?`<strong id="rsSum" style="color:var(--ink)">${rsSum(L)}</strong>. `:""}${hint}</p>
  ${k==="now"&&L.length>1?`<p class="rsordbar">${view.rsSort&&(c.order||[]).length?`<button class="btn ghost small" data-act="rsReset">Sort by need</button>`:""}<button class="btn ghost small" data-act="rsSort" aria-pressed="${!!view.rsSort}">${view.rsSort?"Done":"Change order"}</button></p>`:""}
  ${k==="now"&&view.rsSort&&L.length?`<p class="hint">Use the arrows to put them in the order you'll make them. The widget on your phone shows them in this order too.</p><ol class="rsord">${L.map((x,i)=>`<li>${x.img?`<img alt="" loading="lazy" src="${esc(picAt(x.img,120))}">`:"<span></span>"}<span><b>${esc(x.p)}</b>${x.t?` <span class="var">${esc(x.t)}</span>`:""}<small>Make ${rsMake(x)} · ${rsShelf(x)} in stock</small></span>
      <button data-act="rsMove" data-id="${esc(x.id)}" data-d="-1" aria-label="Move ${esc(rsName(x))} up" ${i?"":"disabled"}>↑</button><button data-act="rsMove" data-id="${esc(x.id)}" data-d="1" aria-label="Move ${esc(rsName(x))} down" ${i<L.length-1?"":"disabled"}>↓</button></li>`).join("")}</ol>`
  :L.length?`<div class="rslist">${L.map(x=>rsRow(x,k)).join("")}</div>`:`<div class="empty"><b>${none}</b></div>`}
  ${k==="now"&&(STOCK.loose||STOCK.untracked||!STOCK.sales)?`<p class="hint" style="margin-top:14px">${[!STOCK.sales?"Sales figures couldn't be read, so every low item is listed here.":"",STOCK.loose?`${STOCK.loose} more sold in ${stDays()} days weren't linked to a shop item (custom orders, or Etsy items that don't match), so they aren't counted here.`:"",STOCK.untracked?`${STOCK.untracked} item option${STOCK.untracked===1?" isn't":"s aren't"} checked because Shopify isn't counting their stock.`:""].filter(Boolean).join(" ")}</p>`:""}`;
}
/* ---------- Materials: leather by area, everything else by count, against what open orders need ---------- */
const MATS=()=>Array.isArray(db.settings.matStock)?db.settings.matStock:(db.settings.matStock=[]);   // not settings.materials: that holds the default costing lines
const mkey=s=>String(s||"").trim().toLowerCase();
const MAKING=["new","deposit","making"];   // orders still to be made; ready ones already used theirs
function matNeeds(){
  const lth=new Map(),mat=new Map(),add=(m,k,v,o)=>{const x=m.get(k)||{n:0,orders:new Set()};x.n+=v;x.orders.add(o.num);m.set(k,x)};
  db.orders.filter(o=>MAKING.includes(o.status)).forEach(o=>runJobs(o).forEach(j=>{
    j.c.leather.forEach(r=>{const a=sqft(r);if(!(a>0))return;const id=lthById(r[5])?r[5]:lthById(j.c.leatherId)?j.c.leatherId:null;if(id)add(lth,id,a*(1+n(j.c.waste)/100)*j.q,o)});
    j.c.mat.forEach(r=>{const k=mkey(r[0]);if(k&&n(r[1])>0)add(mat,k,n(r[1])*j.q,o)})}));
  return {lth,mat};
}
const num2=v=>+(+v).toFixed(2);
function matLine(kind,x,i,need){
  const nd=need?num2(need.n):0,on=x.stock===""||x.stock==null?null:n(x.stock),left=on==null?null:num2(on-nd),low=n(x.low),unit=kind==="l"?"sq ft":(x.unit||"");
  const cls=on==null?"":left<0?"out":left<=low?"low":"";
  const note=on==null?`<span class="muted">Type how much you have</span>`:left<0?`<strong class="short">Short by ${num2(-left)} ${esc(unit)}</strong>`:`${left} ${esc(unit)} left after these orders${left<=low&&low?" · <strong>running low</strong>":""}`;
  return `<div class="mt ${cls}"><div class="what">${kind==="l"?`<b>${esc(x.name||"Unnamed leather")}</b><small>Leather · from your leather list</small>`
      :`<input type="text" aria-label="Material name" list="matNames" placeholder="e.g. Brass buckle 38mm" data-mt="name" data-i="${i}" value="${esc(x.name)}"><input type="text" aria-label="Unit" placeholder="Unit, e.g. each, m" data-mt="unit" data-i="${i}" value="${esc(x.unit)}" class="unit">`}
      <small>${nd?`${nd} ${esc(unit)} needed for ${[...need.orders].slice(0,4).join(", ")}${need.orders.size>4?" and more":""}`:"Not needed for any open order"} · ${note}</small></div>
    <div><label for="mt${kind}${i}">Have</label><input type="number" inputmode="decimal" min="0" step="any" id="mt${kind}${i}" data-mt="stock" data-k="${kind}" data-i="${i}" value="${on==null?"":x.stock}"></div>
    <div><label for="ml${kind}${i}">Warn at</label><input type="number" inputmode="decimal" min="0" step="any" id="ml${kind}${i}" data-mt="low" data-k="${kind}" data-i="${i}" value="${x.low??""}"></div>
    ${kind==="m"?`<button class="x" data-act="delMat" data-i="${i}" aria-label="Remove ${esc(x.name||"material")}">×</button>`:"<span></span>"}</div>`;
}
function matHtml(){
  const N=matNeeds(),L=LTH(),M=MATS();
  const used=new Set();db.orders.forEach(o=>runJobs(o).forEach(j=>j.c.mat.forEach(r=>{const t=String(r[0]||"").trim();if(t)used.add(t)})));
  const unknown=[...N.mat.keys()].filter(k=>!M.some(x=>mkey(x.name)===k));
  const short=[...L.map(x=>[x,N.lth.get(x.id)]),...M.map(x=>[x,N.mat.get(mkey(x.name))])].filter(([x,nd])=>x.stock!==""&&x.stock!=null&&nd&&n(x.stock)<nd.n).length;
  return `<div class="rsbar"><p style="margin:0">What you have, against what your orders still to be made need, worked out from each order's Costing tab. Names must match the materials on your costings. Saved for both your PC and phone.</p></div>
  ${short?`<div class="banner" style="margin-bottom:12px"><span><strong>${short} material${short===1?"":"s"} short</strong> for the orders you have.</span></div>`:""}
  <h2>Leather</h2>${L.length?`<div class="rslist">${L.map((x,i)=>matLine("l",x,i,N.lth.get(x.id))).join("")}</div>`:`<p class="hint">Add your leathers in Settings, under your leather list, and they'll appear here.</p>`}
  <h2 style="margin-top:20px">Hardware and other materials</h2>
  <datalist id="matNames">${[...used].sort().map(t=>`<option value="${esc(t)}">`).join("")}</datalist>
  ${M.length?`<div class="rslist">${M.map((x,i)=>matLine("m",x,i,N.mat.get(mkey(x.name)))).join("")}</div>`:""}
  <button class="add" data-act="addMat" style="margin-top:10px">+ Add material</button>
  ${unknown.length?`<p class="hint" style="margin-top:12px">Your open orders also use: ${unknown.slice(0,12).map(k=>`<button class="linkish" data-act="addMat" data-name="${esc([...used].find(t=>mkey(t)===k)||k)}">${esc([...used].find(t=>mkey(t)===k)||k)}</button>`).join(", ")}. Tap one to start counting it.</p>`:""}`;
}
/* ---------- Stock count: type what's on the shelf, then send the differences to Shopify ---------- */
// Counts are kept on this device until sent, so a count can be done over several sittings
const KEY_COUNT="lwOrders.count.v1";let CC={};try{CC=JSON.parse(localStorage.getItem(KEY_COUNT)||"{}")||{}}catch(_){CC={}}
const ccKeep=()=>{try{localStorage.setItem(KEY_COUNT,JSON.stringify(CC))}catch(_){}};
// Each count remembers Shopify's figure when it was typed, so a sale in between is caught
const ccDiff=()=>STOCK?STOCK.v.filter(x=>CC[x.id]&&CC[x.id].n!==rsShelf(x)):[];
function ccList(){const q=(view.ccq||"").trim().toLowerCase(),f=view.ccf||"all";
  return STOCK.v.filter(x=>(!q||(rsName(x)+" "+x.sku).toLowerCase().includes(q))&&(f==="all"||(f==="todo"?!CC[x.id]:f==="done"?!!CC[x.id]:CC[x.id]&&CC[x.id].n!==rsShelf(x))))
    .sort((a,b)=>a.p.localeCompare(b.p)||a.t.localeCompare(b.t,undefined,{numeric:true}))}
function ccRow(x){const c=CC[x.id],id=esc(x.id),d=c?c.n-rsShelf(x):0;
  return `<div class="cc ${c?(d?"diff":"same"):""}"><div class="what">${picBtn(x.img,rsName(x))}<div><b>${esc(x.p)}</b>${x.t?`<span class="var">${esc(x.t)}</span>`:""}<small>Shopify has ${rsShelf(x)}${x.com?` · ${x.com} of them for open orders`:""}${x.sku?` · ${esc(x.sku)}`:""}</small></div></div>
    <div><label for="cc-${id}">Counted</label><input type="number" inputmode="numeric" min="0" step="1" id="cc-${id}" data-cc="${id}" value="${c?c.n:""}"></div>
    <div class="ccd" id="ccd-${id}">${ccNote(x)}</div></div>`}
function ccNote(x){const c=CC[x.id];if(!c)return "";const d=c.n-rsShelf(x);return d?`<strong>${d>0?"+":""}${d}</strong>`:"✓"}
function ccSumText(){const t=STOCK.v.length,n=STOCK.v.filter(x=>CC[x.id]).length,d=ccDiff().length;return `${n} of ${t} counted · ${d} to change`}
function ccHtml(){
  const L=ccList(),D=ccDiff(),f=view.ccf||"all",fb=(v,l)=>`<option value="${v}" ${f===v?"selected":""}>${l}</option>`;
  return `<div class="rsbar"><p style="flex:1 1 100%;margin:0">Count what's on your shelf and type it in, including anything made for an order but not posted yet. Leave an item blank to keep Shopify's figure. Your counts stay on this device until you send them.</p>
    <div style="flex:1 1 240px"><label for="ccSearch">Find</label><input class="search" type="search" id="ccSearch" placeholder="Item or SKU" value="${esc(view.ccq||"")}"></div>
    <div><label for="ccShow">Show</label><select id="ccShow">${fb("all","Everything")}${fb("todo","Not counted yet")}${fb("diff","Different from Shopify")}${fb("done","Counted")}</select></div></div>
  <div class="ccbar"><strong id="ccSum">${ccSumText()}</strong><span class="sp"></span>
    ${Object.keys(CC).length?`<button class="btn ghost" data-act="ccClear">Clear counts</button>`:""}<button class="btn" data-act="ccSend" ${D.length&&!RS.write?"":"disabled"} id="ccSend">${RS.write?"Sending…":`Update Shopify${D.length?` (${D.length})`:""}`}</button></div>
  ${view.ccAsk?ccAskHtml(D):""}
  ${L.length?`<div class="rslist">${L.map(ccRow).join("")}</div>`:`<div class="empty"><b>No items match</b></div>`}
  ${STOCK.untracked?`<p class="hint" style="margin-top:14px">${STOCK.untracked} item option${STOCK.untracked===1?" isn't":"s aren't"} listed because Shopify isn't counting their stock. Turn on "Track quantity" for them in Shopify to count them here.</p>`:""}`;
}
function ccAskHtml(D){return `<div class="banner" id="ccAsk" style="display:block"><p style="margin:0 0 8px"><strong>Change ${D.length} stock figure${D.length===1?"":"s"} in Shopify?</strong> This also changes what your website and Etsy show as available.</p>
  <ul style="margin:0 0 10px;padding-left:18px;max-height:220px;overflow:auto">${D.map(x=>`<li>${esc(rsName(x))}: ${rsShelf(x)} → <strong>${CC[x.id].n}</strong></li>`).join("")}</ul>
  <button class="btn" data-act="ccGo">Yes, update Shopify</button> <button class="btn ghost" data-act="ccNo">Cancel</button></div>`}
function ccType(el){const x=rsFind(el.dataset.cc);if(!x)return;const v=el.value.trim();
  if(v===""||!(+v>=0))delete CC[x.id];else CC[x.id]={n:Math.round(+v),was:x.on,at:Date.now()};
  ccKeep();const row=el.closest(".cc"),c=CC[x.id];if(row)row.className="cc "+(c?(c.n!==rsShelf(x)?"diff":"same"):"");
  const d=document.getElementById("ccd-"+x.id);if(d)d.innerHTML=ccNote(x);
  const s=document.getElementById("ccSum");if(s)s.textContent=ccSumText();
  const b=document.getElementById("ccSend"),n=ccDiff().length;if(b){b.disabled=!n||RS.write;b.textContent=`Update Shopify${n?` (${n})`:""}`}}
async function ccSend(){
  const D=ccDiff();view.ccAsk=false;if(!D.length||RS.write)return;
  const mcp=await claude.use("mcp");if(!mcp){toast("Shopify isn't reachable just now. Try again in a minute.");rsDraw();return}
  RS.write=true;rsDraw();let done=0,moved=[],failed=[];
  try{
    // Read each figure again: anything that sold since it was counted is left for you to look at
    for(let i=0;i<D.length;i+=50){
      const part=D.slice(i,i+50),r=gqlPayload(await mcp.callTool(SHOPIFY,"graphql_query",{query:`query($ids:[ID!]!){ nodes(ids:$ids){ ... on InventoryItem{ id inventoryLevels(first:5){ nodes{ location{ id } quantities(names:["on_hand","committed"]){ name quantity } } } } } }`,variables:{ids:part.map(x=>x.item)}},{cache:false}));
      const now=new Map(arr(r.nodes).filter(Boolean).map(it=>[it.id,it])),go=[];
      part.forEach(x=>{const lv=arr(now.get(x.item)&&now.get(x.item).inventoryLevels.nodes).find(l=>l.location&&l.location.id===x.loc);
        if(!lv){failed.push(x);return}const on=qtyOf(lv,"on_hand");x.com=qtyOf(lv,"committed");
        if(on!==CC[x.id].was){x.on=on;CC[x.id].was=on;moved.push(x);return}x.on=on;go.push(x)});
      if(!go.length)continue;
      const key=crypto.randomUUID(),m=gqlPayload(await mcp.callTool(SHOPIFY,"graphql_mutation",{query:`mutation($input:InventorySetQuantitiesInput!){ inventorySetQuantities(input:$input) @idempotent(key:"${key}"){ inventoryAdjustmentGroup{ id } userErrors{ code field message } } }`,
        variables:{input:{name:"on_hand",reason:"correction",quantities:go.map(x=>({inventoryItemId:x.item,locationId:x.loc,quantity:CC[x.id].n,changeFromQuantity:x.on}))}}},{cache:false}));
      const res=m.inventorySetQuantities,er=uErr(res);
      if(!res||er){failed.push(...go);continue}
      go.forEach(x=>{x.on=CC[x.id].n;delete CC[x.id]});done+=go.length;
    }
  }catch(e){console.error(e);if(!done&&!moved.length)failed=D.filter(x=>CC[x.id]&&!moved.includes(x))}
  finally{
    if(done&&!moved.length&&!failed.length)CC={};   // a finished stock-take starts the next one fresh
    ccKeep();try{localStorage.setItem(KEY_STOCK,JSON.stringify(STOCK))}catch(_){}
    RS.write=false;if(view.page==="restock")rsDraw();renderNav();
    toast([done?`${done} updated in Shopify.`:"",moved.length?`${moved.length} sold or changed since you counted, so ${moved.length===1?"it was":"they were"} left as they were. Check ${moved.length===1?"it":"them"} and send again.`:"",failed.length?`${failed.length} couldn't be updated. Try again shortly.`:""].filter(Boolean).join(" ")||"Nothing to change");
    if(moved.length||failed.length){view.ccf="diff";if(view.page==="restock")rsDraw()}
  }
}
const STOCK_Q=`query($first:Int,$after:String){ productVariants(first:$first, after:$after, query:"product_status:active"){ nodes{ id title sku media(first:1){ nodes{ preview{ image{ url } } } } product{ title featuredMedia{ preview{ image{ url } } } } inventoryItem{ id tracked inventoryLevels(first:5){ nodes{ location{ id isFulfillmentService } quantities(names:["on_hand","committed"]){ name quantity } } } } } pageInfo{ hasNextPage endCursor } } }`;
const qtyOf=(lv,k)=>{const q=arr(lv&&lv.quantities).find(x=>x.name===k);return q?n(q.quantity):0};
async function loadStock(manual){
  if(RS.busy||!db)return;
  RS.tried=true;
  const mcp=await claude.use("mcp");
  if(!mcp){RS.err="Shopify isn't reachable just now. Try again in a minute.";if(view.page==="restock")safeRender();return}
  if(!manual&&await shopifyPerm()!=="granted")return;
  RS.busy=true;if(view.page==="restock")safeRender();
  try{
    const call=async input=>gqlPayload(await mcp.callTool(SHOPIFY,"graphql_query",input,{cache:false}));
    const v=[],u=[];let after=null,pages=0,untracked=0;   // u: sold, but Shopify isn't counting them
    do{
      const d=await call({query:STOCK_Q,first:100,...(after?{after}:{})}),c=d.productVariants;
      if(!c||!Array.isArray(c.nodes))throw {code:"tool_error",message:"Shopify's answer didn't include any stock."};
      c.nodes.forEach(x=>{const it=x.inventoryItem||{},lv=arr(it.inventoryLevels&&it.inventoryLevels.nodes).filter(l=>l.location&&!l.location.isFulfillmentService);
        if(!it.tracked)untracked++;
        if(!it.tracked||!lv.length){u.push({p:(x.product&&x.product.title)||"Item",t:x.title==="Default Title"?"":x.title||"",sku:x.sku||"",img:picOk(x.product?.featuredMedia?.preview?.image?.url)});return}
        v.push({id:String(x.id).split("/").pop(),item:it.id,loc:lv[0].location.id,p:(x.product&&x.product.title)||"Item",t:x.title==="Default Title"?"":x.title||"",sku:x.sku||"",img:picOk((arr(x.media&&x.media.nodes)[0]||{}).preview?.image?.url||x.product?.featuredMedia?.preview?.image?.url),on:qtyOf(lv[0],"on_hand"),com:qtyOf(lv[0],"committed"),sold:0})});
      after=c.pageInfo&&c.pageInfo.hasNextPage?c.pageInfo.endCursor:null;pages++;
    }while(after&&pages<20);
    let sales=false,loose=0,days=90;
    try{
      const r=await lwSales();
      sales=true;days=r.days;loose=r.loose;const by=new Map(v.map(x=>[x.id,x]));
      r.sold.forEach(([id,q])=>{const x=by.get(String(id));if(x)x.sold=q})
    }catch(e){console.error(e)}
    STOCK={at:new Date().toISOString(),v,u,untracked,loose,sales,days};RS.err=null;rsSnap();
    try{localStorage.setItem(KEY_STOCK,JSON.stringify(STOCK))}catch(_){}
    if(manual)toast("Stock checked");
  }catch(e){RS.err="Couldn't check stock. "+(SYNC_MSG[e&&e.code]&&e.code!=="tool_error"?SYNC_MSG[e.code]:(e&&e.message)||"Try again shortly.")}
  finally{RS.busy=false;renderNav();if(view.page==="restock")safeRender()}
}
// Adds what you've made to Shopify's count. Shopify refuses it if the count moved since we last looked
async function rsAdd(x,made){
  if(!x||RS.write)return;
  if(!(made>0)){toast("Enter how many you made");return}
  const mcp=await claude.use("mcp");if(!mcp){toast("Shopify isn't reachable just now. Try again in a minute.");return}
  RS.write=true;rsDraw();
  try{
    const d=gqlPayload(await mcp.callTool(SHOPIFY,"graphql_query",{query:`query($id:ID!,$loc:ID!){ inventoryItem(id:$id){ inventoryLevel(locationId:$loc){ quantities(names:["on_hand","committed"]){ name quantity } } } }`,variables:{id:x.item,loc:x.loc}},{cache:false}));
    const lv=d.inventoryItem&&d.inventoryItem.inventoryLevel;if(!lv)throw {message:"that item's stock couldn't be read"};
    const on=qtyOf(lv,"on_hand");x.com=qtyOf(lv,"committed");
    if(on!==x.on){x.on=on;toast("Stock had changed in Shopify. Check the new figures, then add again.");return}
    const key=crypto.randomUUID(),to=rsShelf(x)+made;
    const m=gqlPayload(await mcp.callTool(SHOPIFY,"graphql_mutation",{query:`mutation($input:InventorySetQuantitiesInput!){ inventorySetQuantities(input:$input) @idempotent(key:"${key}"){ inventoryAdjustmentGroup{ id } userErrors{ code field message } } }`,
      variables:{input:{name:"on_hand",reason:"received",quantities:[{inventoryItemId:x.item,locationId:x.loc,quantity:to,changeFromQuantity:on}]}}},{cache:false}));
    const r=m.inventorySetQuantities,er=uErr(r);
    if(!r||er)throw {message:er||"nothing came back"};
    x.on=to;rsSet(x.id,{n:null});view.rsDone=null;
    try{localStorage.setItem(KEY_STOCK,JSON.stringify(STOCK))}catch(_){}
    toast(`${made} added. Shopify now has ${to}`);
  }catch(e){const msg=String((e&&e.message)||"").replace(/^Mutation failed with \d+ error\(s\):\s*-?\s*/i,"").trim();toast("Stock not updated. "+(msg?"Shopify said: "+msg:"Try again shortly."))}
  finally{RS.write=false;if(view.page==="restock")rsDraw()}
}


/* ---------- events ---------- */
function setPath(o,path,val){const ks=path.split(".");let t=o;ks.slice(0,-1).forEach(k=>t=t[k]);t[ks.at(-1)]=val}
const main=document.getElementById("main");
for(const t of ["input","change"])main.addEventListener(t,()=>setTimeout(foldSync,0));
main.addEventListener("input",e=>{
  const el=e.target,o=cur();
  if(el.id==="histSearch"){view.q=el.value;const pos=el.selectionStart;render();const s=document.getElementById("histSearch");s.focus();s.setSelectionRange(pos,pos);return}
  if(el.dataset.sq){db.settings.quote={...DEFAULT_QUOTE,...(db.settings.quote||{}),[el.dataset.sq]:el.value};save();return}
  if(el.dataset.sy){const k=el.dataset.sy;db.sync[k]=el.type==="checkbox"?el.checked:(k==="leadDays"?Math.max(0,Math.round(n(el.value))):el.value);save();return}
  if(el.dataset.sysrc){db.sync.sources[el.dataset.sysrc]=el.checked;db.sync.lastPull=null;save();syncShopify(false);return}
  if(el.dataset.lth){const x=LTH()[+el.dataset.i];if(!x)return;const k=el.dataset.lth;
    x[k]=k==="name"?el.value:el.value;
    if((k==="hidePrice"||k==="hideSize")&&n(x.hidePrice)>0&&n(x.hideSize)>0){x.rate=+(n(x.hidePrice)/n(x.hideSize)).toFixed(2);const ri=document.getElementById("lth-rate-"+el.dataset.i);if(ri)ri.value=x.rate}
    save();return}
  if(el.dataset.s){const s=db.settings,k=el.dataset.s;
    if(k==="stages")s.stages=el.value.split("\n").map(x=>x.trim()).filter(Boolean);
    else if(k==="channel"||k==="rounding"||k==="vat")s[k]=el.value;else s[k]=n(el.value);save();return}
  if(el.dataset.bench){const x=db.orders.find(x=>x.id===el.dataset.bench);if(x){x.benchNote=el.value;save()}return}
  if(el.dataset.runf){runSave({fields:runCfg().fields.map(x=>x[0]===el.dataset.runf?[x[0],el.checked]:x)});runRefresh(`[data-runf="${el.dataset.runf}"]`);return}
  if(el.dataset.runst){const k=el.dataset.runst,st=runCfg().st.filter(x=>x!==k);if(el.checked)st.push(k);runSave({st});runRefresh(`[data-runst="${k}"]`);return}
  if(el.id==="rsSearch"){view.rsq=el.value;const pos=el.selectionStart;render();const x=document.getElementById("rsSearch");x.focus();x.setSelectionRange(pos,pos);return}
  if(el.dataset&&el.dataset.cc){ccType(el);return}
  if(el.dataset&&el.dataset.mt){const k=el.dataset.k||"m",x=(k==="l"?LTH():MATS())[+el.dataset.i];if(!x)return;const f=el.dataset.mt;
    x[f]=f==="name"||f==="unit"?el.value:el.value===""?"":Math.max(0,n(el.value));save();return}
  if(el.id==="ccSearch"){view.ccq=el.value;const y=window.scrollY,p=el.selectionStart;rsDraw();const s=document.getElementById("ccSearch");if(s){s.focus();s.setSelectionRange(p,p)}window.scrollTo(0,y);return}
  if(el.id==="ccShow"){view.ccf=el.value;rsDraw();return}
  if(el.id==="rsMade"){const x=rsFind(view.rsDone),t=document.getElementById("rsTo");if(x&&t)t.textContent=rsShelf(x)+Math.max(0,Math.round(n(el.value)));return}
  if(el.dataset.rs){const x=rsFind(el.dataset.id);if(!x)return;const v=Math.round(n(el.value));
    rsSet(x.id,{[el.dataset.rs]:v>0?v:null});
    if(el.dataset.rs==="to"){const mk=[...main.querySelectorAll('[data-rs="n"]')].find(i=>i.dataset.id===x.id);if(mk)mk.value=rsMake(x)}
    rsTotals();return}
  if(el.dataset.rscfg){rsSave({[el.dataset.rscfg]:+el.value});runRefresh(`[data-rscfg="${el.dataset.rscfg}"]`);return}
  if(view.page==="running"||view.page==="restock")return;
  if(!o)return;
  if(el.dataset.cq){const T=tgt(o);T.qty=Math.max(1,Math.round(n(el.value))||1);
    const h=el.parentElement.querySelector(".hint");if(h)h.textContent=makeTxt(Math.max(1,Math.round(n(o.qty))));
    if(o.example)o.example=false;save();updateTicket();return}
  if(el.dataset.f){const p=el.dataset.f;
    const v=el.type==="checkbox"?el.checked:(p==="qty"?Math.max(1,Math.round(n(el.value))||1):(p==="deposit"?n(el.value):el.value));
    setPath(o,p,v);
    if(p==="balancePaid")addLog(o,v?"Marked paid in full":"Paid in full unticked");
    if(p==="item")document.getElementById("oTitle").textContent=el.value||"New order";
    if(p==="customer.name")document.getElementById("oCust").textContent=el.value||"No customer yet";
    const ml=document.getElementById("moneyList");if(ml)ml.innerHTML=moneyList(o);
    if(p==="qty"){const qi=document.getElementById("f-qty");if(qi&&qi!==el)qi.value=o.qty;if(view.tab==="costing"){const h=el.parentElement.querySelector(".hint");if(h)h.textContent=makeTxt(Math.max(1,Math.round(n(o.qty))));updateTicket()}}
    if(o.example){o.example=false}
    save();return}
  if(el.dataset.c){const k=el.dataset.c,c=tgt(o).costing;
    if(k==="channel"){c.channel=el.value;const ch=CHANNELS[el.value];c.feePct=ch.pct;c.feeFix=ch.fix;
      document.getElementById("c-feePct").value=ch.pct;document.getElementById("c-feeFix").value=ch.fix}
    else if(k==="leatherRate"){
      // Pieces still on the old job price follow the new one; pieces you priced differently keep theirs
      const old=n(c.leatherRate),oldId=c.leatherId||"";c.leatherRate=el.value;
      const jx=lthById(oldId);if(oldId&&(!jx||n(jx.rate)!==n(el.value))){c.leatherId="";const js=document.getElementById("c-leatherId");if(js)js.value=""}
      c.leather.forEach((row,i)=>{if((row[5]||"")===oldId&&(n(row[4])===old||row[4]===""||row[4]==null)){row[4]=el.value;if(!c.leatherId&&row[5]){row[5]="";const s=main.querySelector(`[data-lrow="${i}"]`);if(s)s.value=""}const inp=main.querySelector(`[data-row="leather"][data-i="${i}"][data-j="4"]`);if(inp)inp.value=el.value}})}
    else c[k]=(k==="rounding"||k==="vat")?el.value:el.value;
    save();updateTicket();return}
  if(el.dataset.exs){const x=(o.extras||[])[+el.dataset.i];if(!x)return;exEnsure(o,x).spec[el.dataset.exs]=el.value;
    const qt=document.getElementById("quoteText");if(qt&&!o.quoteMsg)qt.value=quoteText(o);
    if(o.example)o.example=false;save();return}
  if(el.dataset.ex){const x=(o.extras||[])[+el.dataset.i];if(!x)return;const k=el.dataset.ex;
    x[k]=k==="desc"?el.value:k==="qty"?Math.max(1,Math.round(n(el.value))||1):el.value;
    const et=document.getElementById("exTot");if(et)et.textContent=extrasTot(o);
    const qt=document.getElementById("quoteText");if(qt&&!o.quoteMsg)qt.value=quoteText(o);
    const ml=document.getElementById("moneyList");if(ml)ml.innerHTML=moneyList(o);
    if(o.example)o.example=false;save();return}
  if(el.dataset.lsel){const c=tgt(o).costing,x=lthById(el.value);ensureLeather(c);
    const oldId=c.leatherId||"",old=n(c.leatherRate);c.leatherId=x?x.id:"";
    if(x){const rate=String(n(x.rate));
      // Pieces following the job leather move to the new one; pieces set to a different leather keep theirs
      c.leather.forEach(row=>{if((row[5]||"")===oldId&&(oldId||n(row[4])===old||row[4]===""||row[4]==null)){row[4]=rate;row[5]=x.id}});
      c.leatherRate=rate;if(n(x.hideSize))c.hideSize=x.hideSize;c.hidePrice=n(x.hidePrice)?x.hidePrice:"";
      if(tgt(o)===o&&o.spec&&!o.spec.leather&&x.name)o.spec.leather=x.name;
      addLog(o,`Leather set to ${x.name||"unnamed leather"} (${gbp(n(x.rate))}/sq ft)`)}
    save();render();return}
  if(el.dataset.lrow!=null){const c=tgt(o).costing,i=+el.dataset.lrow,row=c.leather[i];if(!row)return;const x=lthById(el.value);
    row[5]=x?x.id:"";if(x){row[4]=String(n(x.rate));const inp=main.querySelector(`[data-row="leather"][data-i="${i}"][data-j="4"]`);if(inp)inp.value=row[4]}
    save();updateTicket();return}
  if(el.dataset.row){const c=tgt(o).costing,j=+el.dataset.j,i=+el.dataset.i,row=c[el.dataset.row][i];row[j]=el.value;
    // Typing your own price breaks the link to a saved leather
    if(el.dataset.row==="leather"&&j===4&&row[5]){const x=lthById(row[5]);if(!x||n(x.rate)!==n(el.value)){row[5]="";const s=main.querySelector(`[data-lrow="${i}"]`);if(s)s.value=""}}
    save();updateTicket();return}
});
main.addEventListener("change",e=>{
  if(e.target.dataset.mt){const y=window.scrollY;rsDraw();window.scrollTo(0,y);return}   // totals update once you leave the box
  if(e.target.dataset.runstatus){const x=db.orders.find(x=>x.id===e.target.dataset.runstatus),y=window.scrollY;if(x)setStatus(x,e.target.value);window.scrollTo(0,y);return}
  if(e.target.id==="statusSel"){const o=cur(),v=e.target.value;setStatus(o,v);}
});
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;if(etsyImp){etsyImp=null;etsyModalRender();return}if(pushOpen&&!PUSH.busy){pushOpen=null;pushModalRender()}});
main.addEventListener("keydown",e=>{
  if(e.key==="Enter"&&e.target.id==="logNote"){e.preventDefault();act("addNote",e.target)}
  if(e.key==="Enter"&&e.target.matches("tr[data-act]"))act(e.target.dataset.act,e.target);
});
document.addEventListener("click",e=>{const b=e.target.closest("[data-act]");if(b)act(b.dataset.act,b)});

function runRefresh(sel){const y=window.scrollY;render();window.scrollTo(0,y);main.querySelector(sel)?.focus({preventScroll:true})}
function runBack(){const id=view.job;view.job=null;render();[...document.querySelectorAll("#runOl .rq")].find(x=>x.dataset.id===id)?.scrollIntoView({block:"center"})}
// The phone's Back button: close what's open, then go back to Active orders. False means there's nowhere further back
window.lwBack=()=>{
  if(!db||PUSH.busy)return !!db;
  if(PH.open){phClose();return true}
  if(lbPending){lbClose();return true}
  if(lwLib.isOpen()){lwLib.close();return true}
  if(TP){TP=null;tplRender();return true}
  if(etsyImp){etsyImp=null;etsyModalRender();return true}
  if(pushOpen){pushOpen=null;pushModalRender();return true}
  const b=view.page==="order"&&document.querySelector(".back");if(b){b.click();return true}
  if(lwMail.back())return true;
  if(view.page==="templates"&&lwTemplates.back()){if(view.from==="tomake")go({page:"tomake",from:""});return true}   // opened from To make: back to it
  if(view.page==="templates"&&lwLib.up())return true;
  if(view.page==="running"&&view.job&&innerWidth<=900){runBack();return true}
  if(view.page!=="active"){go({page:"active"});return true}
  return false};
function setStatus(o,v){
  if(o.status===v)return;const wasOpen=isActive(o);o.status=v;addLog(o,"Status: "+STATUS[v]);
  if(!isActive(o)&&!o.completed)o.completed=today();
  if(isActive(o))o.completed="";
  save();
  if(wasOpen&&!isActive(o))toast(`${o.num} moved to history`);
  if(!wasOpen&&isActive(o))toast(`${o.num} is active again`);
  render();
}
let armedDelete=null;
function act(a,b){
  const o=cur();
  if(a.startsWith("ml"))return lwMail.act(a,b);
  switch(a){
    case "nav":view.mail=null;if(b.closest("#nav,#tabbar"))view.job=null;if(b.dataset.set1)SET_OPEN.add(b.dataset.set1);if(tplFor&&b.dataset.page!=="templates")tplAim(null);go({page:b.dataset.page,from:""});break;
    case "missOk":view.missing=null;render();break;
    case "ccSend":view.ccAsk=true;rsDraw();document.getElementById("ccAsk")?.scrollIntoView({block:"center"});break;
    case "ccGo":ccSend();break;
    case "ccNo":view.ccAsk=false;rsDraw();break;
    case "ccClear":if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Tap again to clear";break}CC={};ccKeep();view.ccAsk=false;rsDraw();break;
    case "addMat":MATS().push({id:"m"+Date.now().toString(36),name:b.dataset.name||"",unit:"each",stock:"",low:""});save();rsDraw();if(!b.dataset.name){const a=document.querySelectorAll('[data-mt="name"]');a[a.length-1]?.focus()}break;
    case "delMat":MATS().splice(+b.dataset.i,1);save();rsDraw();break;
    case "etsyOpen":try{navigator.clipboard.writeText(b.dataset.r).then(()=>toast("Etsy order number copied, in case Etsy opens its order list"),()=>{})}catch(_){}return;
    case "clock":{const o=db.orders.find(x=>x.id===b.dataset.id);if(!o)break;if(o.clock&&o.clock.run){clockStop(o);toast(`Clocked off ${o.num}: ${clockHrs(o).toFixed(1)}h in all`)}else{clockStart(o);if(o.clock&&o.clock.run)toast(`Clocked on to ${o.num}`)}saveNow();safeRender();break}
    case "clockEnd":{const o=db.orders.find(x=>x.id===b.dataset.id),v=document.getElementById("clockEnd")?.value;if(!o||!v)break;clockStop(o,new Date(v).getTime());saveNow();safeRender();toast(`Clocked off ${o.num}`);break}
    case "clockOpen":go({page:"order",id:b.dataset.id,tab:"info",ci:-1});break;
    case "chased":{const o=cur();if(!o)break;o.chasedAt=today();addLog(o,"Followed up on the quote");saveNow();render();toast(`Noted. ${o.num} will come up again in ${CHASE_DAYS} days if there's still no answer.`);break}
    case "histView":view.hv=b.dataset.f;render();break;
    case "histMonth":view.hm=b.dataset.k;render();break;
    case "rsTab":view.rst=b.dataset.f;view.rsDone=null;view.rsSort=false;render();break;
    case "rsSort":view.rsSort=!view.rsSort;rsDraw();break;
    case "rsMove":rsMove(b.dataset.id,+b.dataset.d);break;
    case "rsReset":rsSave({order:[]});rsDraw();toast("Back to sorting by need");break;
    case "rsSet":view.rsset=!view.rsset;break;
    case "rsCheck":loadStock(true);break;
    case "rsFlag":{const x=rsFind(b.dataset.id);if(!x)break;rsSet(x.id,{off:null,n:rsMake(x)});rsDraw();toast("Added to your restock list");break}
    case "rsSkip":{const x=rsFind(b.dataset.id);if(!x)break;rsSet(x.id,{n:null,off:rsLow(x)?true:null});rsDraw();toast("Taken off your restock list");break}
    case "rsUnskip":rsSet(b.dataset.id,{off:null});rsDraw();toast("It will be flagged again when it's low");break;
    case "rsDone":view.rsDone=b.dataset.id;rsDraw();document.getElementById("rsMade")?.focus({preventScroll:true});document.querySelector(".rsok")?.scrollIntoView({block:"center"});break;
    case "rsCancel":view.rsDone=null;rsDraw();break;
    case "rsAdd":rsAdd(rsFind(view.rsDone),Math.round(n(document.getElementById("rsMade")?.value)));break;
    case "rsCopy":{const L=rsShown();try{navigator.clipboard.writeText(L.map(x=>`${rsMake(x)} × ${rsName(x)}`).join("\n")).then(()=>toast("List copied"),()=>toast("Couldn't copy the list."))}catch(_){toast("Couldn't copy the list.")}break}
    case "runSet":view.runSet=!view.runSet;render();break;
    case "runField":{const f=runCfg().fields,i=+b.dataset.i,j=i+ +b.dataset.d;if(j<0||j>=f.length)break;f.splice(j,0,f.splice(i,1)[0]);runSave({fields:f});runRefresh(`[data-act="runField"][data-i="${j}"][data-d="${b.dataset.d}"]`);break}
    case "runMove":runMove(b.dataset.id,+b.dataset.d);break;
    case "runReset":runSave({order:[]});render();toast("Sorted by due date");break;
    case "runGo":view.job=b.dataset.id;render();if(innerWidth<=900)window.scrollTo(0,0);else{const s=main.querySelector(".runsheets");if(s&&s.getBoundingClientRect().top<0)window.scrollTo(0,0)}break;
    case "runBack":runBack();break;
    case "runSort":view.runSort=!view.runSort;view.job=null;render();break;
    case "runTick":{const x=db.orders.find(x=>x.id===b.dataset.id);if(!x)break;const k=b.dataset.k,t=x.ticks=x.ticks||{};if(t[k])delete t[k];else t[k]=true;b.setAttribute("aria-pressed",!!t[k]);save();break}
    case "runCopy":{const x=db.orders.find(x=>x.id===b.dataset.id);if(!x)break;const s=runLines(x,"ship").join("\n");
      try{navigator.clipboard.writeText(s).then(()=>toast("Address copied"),()=>toast("Couldn't copy. Select the address instead."))}catch(_){toast("Couldn't copy. Select the address instead.")}break}
    case "runPdf":{let by;try{by=buildRunPdf()}catch(e){console.error(e);toast("Couldn't build the PDF: "+e.message);break}
      saveFile(`Running order ${today()}.pdf`,new Blob([by],{type:"application/pdf"}),"Running order saved");break}
    case "new":{const no=newOrder();db.orders.push(no);save();go({page:"order",id:no.id,tab:"info",ci:-1});setTimeout(()=>document.getElementById("f-customer.name")?.focus(),30);break}
    case "open":go({page:"order",id:b.dataset.id,tab:b.dataset.tab||"info",from:b.dataset.from||"",ci:-1});break;
    case "newQuote":{if(!DRAFT){DRAFT=newOrder();DRAFT.status="enquiry"}go({page:"order",id:DRAFT.id,tab:"info",from:"quotes",ci:-1});break}
    case "draftMake":{if(!DRAFT)break;const o=DRAFT;
      if(!String(o.item||"").trim()&&!String(o.customer.name||"").trim()){toast("Add a customer or an item first");document.getElementById("f-customer.name")?.focus();break}
      o.num=nextNum();o.log=[];addLog(o,"Quote created");DRAFT=null;db.orders.push(o);saveNow();lwMail.made(o);render();toast(`Quote ${o.num} created`);break}
    case "draftDrop":if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Tap again to discard";break}DRAFT=null;lwMail.dropped();go({page:"quotes"});toast("Discarded");break;
    case "draftGo":go({page:"order",id:DRAFT.id,tab:"info",from:"quotes",ci:-1});break;
    case "oldNewQuote":{const no=newOrder();no.status="enquiry";db.orders.push(no);save();go({page:"order",id:no.id,tab:"info",from:"quotes",ci:-1});toast("New quote started. Fill in the Info and Costing tabs, then Save PDF on the Quote tab.");break}
    case "qfilter":view.qf=b.dataset.f;render();break;
    case "filter":view.filter=b.dataset.f;render();break;
    case "tab":view.tab=b.dataset.tab;if(view.tab!=="costing")view.ci=-1;render();break;
    case "costItem":view.ci=+b.dataset.i;render();break;
    case "costExtra":go({tab:"costing",ci:+b.dataset.i});break;
    case "complete":setStatus(o,"completed");break;
    case "reopen":setStatus(o,"making");break;
    case "markQuoted":setStatus(o,"quoted");break;
    case "etsyOpen":etsyImp={step:"paste",text:"",f:{}};etsyModalRender();break;
    case "etsyCancel":etsyImp=null;etsyModalRender();break;
    case "etsyManual":etsyImp.text=document.getElementById("ey-text")?.value||"";etsyImp.f={qty:1,postage:"",due:addDaysFrom(today(),n(db.sync.leadDays)||7)};etsyImp.parsed=false;etsyImp.step="form";etsyModalRender();break;
    case "etsyParse":{const t=document.getElementById("ey-text")?.value||"";if(!t.trim()){toast("Paste the Etsy order first");break}
      etsyImp.text=t;etsyImp.f=Object.assign(parseEtsy(t),{due:addDaysFrom(today(),n(db.sync.leadDays)||7)});etsyImp.parsed=true;etsyImp.step="form";etsyModalRender();break}
    case "etsyBack":etsyCollect();etsyImp.step="paste";etsyModalRender();break;
    case "etsyAdd":etsyAdd();break;
    case "convertOpen":convOpen=o.id;render();document.getElementById("cv-deposit")?.focus();break;
    case "convertCancel":convOpen=null;render();break;
    case "convertQuote":{const push=document.getElementById("convPush")?.checked;convOpen=null;
      addLog(o,"Quote accepted and turned into an order");
      setStatus(o,o.balancePaid?"making":n(o.deposit)>0?"deposit":"making");
      toast(`${o.num} is now an active order`);go({tab:"info"});
      if(push){pushOpen=o.id;pushModalRender()}break}
    case "pushOpen":pushOpen=o.id;pushModalRender();setTimeout(()=>document.getElementById("pushTick")?.focus(),30);break;
    case "pushCancel":if(PUSH.busy)break;pushOpen=null;pushModalRender();break;
    case "pushShip":o.ship=b.checked;save();break;
    case "pushTick":{const y=document.getElementById("pushYes");if(y&&!PUSH.busy)y.disabled=!b.checked;break}
    case "pushGo":case "pushRetry":{const tk=document.getElementById("pushTick");if(tk&&!tk.checked)break;pushShopify(o);break}
    case "quoteAccepted":setStatus(o,n(o.deposit)>0?"deposit":"making");toast(`${o.num} accepted and moved to Active orders`);break;
    case "quoteDeclined":setStatus(o,"cancelled");break;
    case "addNote":{const i=document.getElementById("logNote");if(i.value.trim()){addLog(o,i.value.trim());save();render();document.getElementById("logNote").focus()}break}
    case "addRow":{const l=b.dataset.list,c=tgt(o).costing;
      c[l].push(l==="leather"?["",0,0,1,c.leatherRate!=null&&c.leatherRate!==""?n(c.leatherRate):(db.settings.hideSize?+(db.settings.hidePrice/db.settings.hideSize).toFixed(2):10),c.leatherId||""]:l==="mat"?["",1,0]:["",0]);
      save();render();const ins=main.querySelectorAll(`[data-row="${l}"][data-j="0"]`);ins[ins.length-1]?.focus();break}
    case "addExtra":{(o.extras=o.extras||[]).push(exEnsure(o,{desc:"",qty:1,price:""}));addLog(o,"Extra item added");save();render();
      const ins=main.querySelectorAll('[data-ex="desc"]');ins[ins.length-1]?.focus();break}
    case "delExtra":{const x=o.extras.splice(+b.dataset.i,1)[0];view.ci=-1;if(x&&exOn(x))addLog(o,`Removed ${x.desc||"extra item"}`);save();render();break}
    case "delRow":tgt(o).costing[b.dataset.list].splice(+b.dataset.i,1);save();render();break;
    case "addLeather":{LTH().push({id:"l"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:"",rate:"",hideSize:n(db.settings.hideSize)||"",hidePrice:""});save();render();
      const ins=main.querySelectorAll('[data-lth="name"]');ins[ins.length-1]?.focus();break}
    case "delLeather":{LTH().splice(+b.dataset.i,1);save();render();toast("Leather removed. Orders already costed keep their prices.");break}
    case "rateFromHide":{const c=tgt(o).costing,hp=n(c.hidePrice),hs=n(c.hideSize);
      if(!hp||!hs){toast("Enter the hide price and its size in sq ft first");break}
      const el=document.getElementById("c-leatherRate");el.value=(hp/hs).toFixed(2);el.dispatchEvent(new Event("input",{bubbles:true}));
      toast(`Leather set to ${gbp(hp/hs)} per sq ft`);break}
    case "useSuggested":{const T=tgt(o),s=compute(T.costing,"").suggested;if(isFinite(s)){T.price=s.toFixed(2);addLog(o,T===o?`Agreed price set to ${gbp(s)}`:`Agreed price for ${T.desc||"extra item"} set to ${gbp(s)}`);save();updateTicket();toast("Agreed price updated")}break}
    case "syncNow":syncShopify(true);break;
    case "managePerms":(async()=>{try{const pm=await claude.use("permissions");if(pm){await pm.manage();await shopifyPerm();safeRender()}}catch(_){toast("Check the connection page in Settings.")}})();break;
    case "pdfSave":pdfAction(o);break;
    case "copyQuote":{const t=document.getElementById("quoteText");copy(t.value,t);break}
    case "rebuildQuote":o.quoteMsg="";save();document.getElementById("quoteText").value=quoteText(o);break;
    case "delete":
      if(armedDelete!==o.id){armedDelete=o.id;b.classList.add("armed");b.textContent="Click again to delete";setTimeout(()=>{if(armedDelete===o.id){armedDelete=null;b.classList.remove("armed");b.textContent=`Delete ${o.num}`}},4000)}
      else{if(o.shopify&&!db.sync.dismissed.includes(o.shopify.id))db.sync.dismissed.push(o.shopify.id);db.orders=db.orders.filter(x=>x.id!==o.id);armedDelete=null;save();toast(`${o.num} deleted`);go({page:"active"})}
      break;
    case "clearEx":db.orders=db.orders.filter(x=>!x.example);save();render();toast("Examples cleared");break;
    case "export":exportBackup();break;
    case "import":document.getElementById("importFile").click();break;
    case "lbImport":document.getElementById("lbFile").click();break;
    case "freshNow":freshGo(true);break;
    case "libAdd":lwLib.add();break;
    case "libOpen":lwLib.open(b.dataset.id,b.dataset.ord);break;
    case "libOwn":lwLib.openOwn(b.dataset.ord,b.dataset.w,+b.dataset.j);break;
    case "libDraw":lwLib.addDraw(b.dataset.ord,b.dataset.w,+b.dataset.j);break;
    case "libOwnDel":if(b.dataset.sure){lwLib.removeOwn(b.dataset.ord,b.dataset.w,+b.dataset.j);break}   // asks once first: its leather pieces go too
      b.dataset.sure="1";b.classList.remove("ghost");b.classList.add("danger","armed");b.textContent="Yes, remove";setTimeout(()=>{if(b.isConnected){delete b.dataset.sure;b.classList.remove("danger","armed");b.classList.add("ghost");b.textContent="Remove"}},5000);break;
    case "libUse":lwLib.use(b.dataset.id,b.dataset.ord,b);break;
    case "libBack":lwLib.put(b.dataset.id);break;
    case "lbCancel":lbClose();break;
    case "tplPick":tplPick();break;
    case "tplClose":TP=null;tplRender();break;
    case "tplTo":tplUse(TP.t,b.dataset.id,-1);break;
    case "tplNew":{const no=newOrder(),t=TP.t;no.item=t.name;db.orders.push(no);tplUse(t,no.id,-1,no.id);break}
    case "tplSaved":{const d=TP.list.find(x=>x.id===b.dataset.id);if(d)tplUse({...lwTemplates.from(d.s),name:d.name},TP.id,TP.ci);break}
    case "tplMake":{const x={id:TP.id,ci:TP.ci};TP=null;tplRender();tplAim(x);go({page:"templates",from:""});toast("Pick a design, then press Add to "+db.orders.find(o=>o.id===x.id).num);break}
    case "lbApply":lbApply();break;
    case "phAdd":phFor=b.dataset.id;document.getElementById("photoFile").click();break;
    case "phOpen":phOpen(b.dataset.id,b.dataset.p);break;
    case "phRetry":{const p=phList(b.dataset.id).find(x=>x.id===b.dataset.p);if(p)phSend(p);break}
    case "picOpen":PH.open={src:b.dataset.src,title:b.dataset.title};phModal();break;
    case "phClose":phClose();break;
    case "phStep":phStep(+b.dataset.d);break;
    case "phSave":phSave();break;
    case "phDel":if(!b.classList.contains("armed")){b.classList.add("armed");b.textContent="Tap again to delete";break}phDelete();break;
    case "phBack":phBack(b.dataset.id,b.dataset.p);break;
    case "appUpdate":AndroidBridge.checkUpdate();break;
    case "bkNow":bkNow();break;
    case "gdNow":gdNow();break;
    case "gdOff":gdOff();break;
    case "bkAll":BK.all=!BK.all;bkDraw();break;
    case "bkRestore":bkRestore(b.dataset.id);break;
    case "bkPut":bkPut(b.dataset.id);break;
    case "confirmImport":doImport(b);break;
    case "cancelImport":pendingImport=null;document.getElementById("importConfirm").innerHTML="";break;
  }
}
function copy(text,ta){
  const fb=()=>{ta.select();try{document.execCommand("copy");toast("Quote copied")}catch(_){toast("Select the text and press Ctrl+C")}};
  try{navigator.clipboard.writeText(text).then(()=>toast("Quote copied"),fb)}catch(_){fb()}
}
async function exportBackup(){
  const copy={...db,exportedAt:new Date().toISOString()};
  const ok=await saveFile(`LW-orders-backup-${today()}.json`,JSON.stringify(copy,null,1),"Backup saved");
  if(ok){db.lastBackup=today();save();if(view.page==="settings")render()}
}
let pendingImport=null;
// Everything on screen is saved online before a copy is taken
async function settled(){for(let i=0;P.busy&&i<40;i++)await new Promise(r=>setTimeout(r,250));await flush();if(P.err||P.busy)throw new Error("Your latest changes haven't saved online yet. Try again shortly.")}
async function doImport(b){
  if(!pendingImport)return;
  // Keep what's here now first, so a restore can itself be undone
  if(db.orders.length&&P.mode==="online"){
    b.disabled=true;b.textContent="Keeping a copy…";
    try{await settled();await lwKeep.backUp("restore")}
    catch(_){pendingImport=null;const c=document.getElementById("importConfirm");if(c)c.innerHTML="";toast("Couldn't keep a copy of your current orders first, so nothing was changed. Try again shortly.");return}
    if(!pendingImport)return;
  }
  BK.data=null;const keepSync=db.sync;db=pendingImport;delete db.exportedAt;const designs=db.designs;delete db.designs;db.orders=db.orders.filter(o=>!o.example);
  normalise();db.sync.lastPull=null;if(keepSync&&keepSync.last)db.sync.last=keepSync.last;
  pendingImport=null;saveNow();if(Array.isArray(designs))backDesigns(designs);go({page:"active"});toast(`Imported ${db.orders.length} orders`);syncShopify(false);
}
// Templates in a backup come back if they've since been deleted; the ones you have now are left alone
async function backDesigns(list){
  try{const have=new Set((await lwDesigns.list()).map(d=>d.id));for(const d of list)if(d&&!have.has(d.id))await lwDesigns.save(d)}
  catch(_){toast("Your orders are back, but some saved templates couldn't be restored")}}
document.getElementById("importFile").addEventListener("change",e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  const r=new FileReader();r.onload=()=>{
    try{const d=JSON.parse(r.result);if(!d||!Array.isArray(d.orders))throw 0;askImport(d)}
    catch(_){toast("That file isn't an LW Orders backup")}
  };r.readAsText(file);
});
function askImport(d,q=""){pendingImport=d;
      document.getElementById("importConfirm").innerHTML=`<div class="banner" style="margin:12px 0 0"><span>${q?esc(q)+" ":""}${db.orders.length?`Replace your ${db.orders.length} current orders with the ${d.orders.filter(o=>!o.example).length} in this backup? A copy of what you have now is kept first.`:`Import the ${d.orders.filter(o=>!o.example).length} orders in this backup?`}</span><span style="display:flex;gap:6px"><button class="btn small" data-act="confirmImport">${db.orders.length?"Replace":"Import"}</button><button class="btn small ghost" data-act="cancelImport">Cancel</button></span></div>`}
/* ---------- Photos on orders: shrunk on this device, then kept online ---------- */
const PH={by:new Map(),at:new Map(),open:null,full:new Map(),busy:false};let phFor=null;
const phList=id=>PH.by.get(id)||[];
const phSrc=t=>"data:image/jpeg;base64,"+t;
function phTiles(id,add){
  return phList(id).map((p,i)=>p.gone?`<button class="ph" data-act="phBack" data-id="${esc(id)}" data-p="${esc(p.id)}"><span>Deleted. Put back</span></button>`
    :p.err?`<button class="ph bad" data-act="phRetry" data-id="${esc(id)}" data-p="${esc(p.id)}"><span>Not saved. Try again</span></button>`
    :p.full?`<div class="ph wait"><img alt="" src="${phSrc(p.thumb)}"><span>Saving…</span></div>`
    :`<button class="ph" data-act="phOpen" data-id="${esc(id)}" data-p="${esc(p.id)}" aria-label="Open photo ${i+1}"><img alt="" src="${phSrc(p.thumb)}"></button>`).join("")
    +(add&&DRAFT&&DRAFT.id===id?`<p class="hint" style="margin:0">You can add photos once the quote is created.</p>`:add?`<button class="ph addp" data-act="phAdd" data-id="${esc(id)}">+ Add photos</button>`:"");
}
// Only the photo boxes are redrawn, so nothing being typed is disturbed
function phDraw(id){document.querySelectorAll("[data-photos]").forEach(el=>{if(el.dataset.photos===id)el.innerHTML=phTiles(id,!!el.dataset.add)});foldSync();
  document.querySelectorAll("[data-phsec]").forEach(el=>{if(el.dataset.phsec===id)el.hidden=!phList(id).length});
  document.querySelectorAll("[data-thumb]").forEach(el=>{const o=el.dataset.thumb===id&&db.orders.find(x=>x.id===id);if(o)el.innerHTML=rowPic(o)})}
async function phNeed(){
  if(!window.lwKeep||P.mode!=="online"||PH.busy)return;
  const ids=[...new Set([...document.querySelectorAll("[data-photos],[data-thumb]")].filter(e=>e.dataset.photos||!e.querySelector("img")).map(e=>e.dataset.photos||e.dataset.thumb))].filter(id=>Date.now()-(PH.at.get(id)||0)>60000).slice(0,100);
  if(!ids.length)return;PH.busy=true;const now=Date.now();ids.forEach(id=>PH.at.set(id,now));
  try{const r=await lwKeep.photos(ids),got=new Map(ids.map(id=>[id,[]]));
    r.photos.forEach(p=>got.get(p.ord).push(p));
    got.forEach((l,id)=>{const mine=phList(id),have=new Set(l.map(p=>p.id)),out=new Set(mine.filter(p=>p.gone).map(p=>p.id));   // anything still saving, or just deleted here, stays as it is
      PH.by.set(id,[...l.filter(p=>!out.has(p.id)),...mine.filter(p=>p.gone||(p.full&&!have.has(p.id)))]);phDraw(id)})}
  catch(_){ids.forEach(id=>PH.at.set(id,now-45000))}   // look again in 15 seconds
  finally{PH.busy=false}
}
setInterval(()=>{if(document.visibilityState==="visible")phNeed()},20000);
function phShrink(img,side,q){const k=Math.min(1,side/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement("canvas");
  c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
  const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.imageSmoothingQuality="high";x.drawImage(img,0,0,c.width,c.height);
  const s=c.toDataURL("image/jpeg",q);return {s:s.slice(s.indexOf(",")+1),w:c.width,h:c.height}}
async function phRead(file){
  const url=URL.createObjectURL(file);
  try{const img=new Image();img.src=url;await img.decode();
    let f;for(const [side,q] of [[2000,.85],[2000,.72],[1600,.7],[1200,.6]]){f=phShrink(img,side,q);if(f.s.length<900000)break}
    return {thumb:phShrink(img,240,.7).s,full:f.s,w:f.w,h:f.h}}
  finally{URL.revokeObjectURL(url)}
}
async function phAdd(id,files){
  if(P.mode!=="online"||!window.lwKeep){toast("Photos need a connection. Try again in a minute.");return}
  let bad=0;
  for(const file of files){
    let d;try{d=await phRead(file)}catch(_){bad++;continue}
    const p={id:crypto.randomUUID(),ord:id,at:Date.now(),...d};PH.by.set(id,[...phList(id),p]);phDraw(id);await phSend(p);
  }
  if(bad)toast(bad===1?"One file couldn't be opened as a photo. JPG and PNG work best.":`${bad} files couldn't be opened as photos. JPG and PNG work best.`);
}
async function phSend(p){
  p.err=false;phDraw(p.ord);
  try{await lwKeep.addPhoto({id:p.id,order:p.ord,w:p.w,h:p.h,thumb:p.thumb,full:p.full});PH.full.set(p.id,p.full);delete p.full}
  catch(e){p.err=true;toast(e&&e.message||"That photo didn't save. Tap it to try again.")}
  phDraw(p.ord);
}
window.addEventListener("beforeunload",e=>{if([...PH.by.values()].some(l=>l.some(p=>p.full)))e.preventDefault()});
const phShown=id=>phList(id).filter(p=>!p.gone&&!p.full);
async function phOpen(id,pid){
  PH.open={id,pid,err:""};phModal();
  if(!PH.full.has(pid)){
    try{const r=await lwKeep.photo(pid);PH.full.set(pid,r.jpeg);if(PH.full.size>12)PH.full.delete(PH.full.keys().next().value)}
    catch(e){if(PH.open&&PH.open.pid===pid)PH.open.err=e&&e.message||"Couldn't open that photo."}
    if(PH.open&&PH.open.pid===pid)phModal();
  }
}
function phModal(){
  let box=document.getElementById("photoModal");const O=PH.open;if(!O){box?.remove();return}
  const isNew=!box;if(isNew){box=document.createElement("div");box.id="photoModal";box.className="lb-wrap";box.setAttribute("role","dialog");box.setAttribute("aria-modal","true");box.setAttribute("aria-label","Photo");box.tabIndex=-1;document.body.appendChild(box)}
  if(O.src){box.innerHTML=`<div class="lb-card ph-view"><div class="lb-head"><h2>${esc(O.title)}</h2><button class="x" data-act="phClose" aria-label="Close">×</button></div><div class="ph-big"><img alt="${esc(O.title)}" src="${esc(picAt(O.src,1400))}"></div></div>`;if(isNew)box.focus();return}
  const l=phShown(O.id),i=l.findIndex(p=>p.id===O.pid),p=l[i],full=PH.full.get(O.pid),o=db.orders.find(x=>x.id===O.id);if(!p){phClose();return}
  box.innerHTML=`<div class="lb-card ph-view"><div class="lb-head"><h2>${esc(o?o.num+" · "+(o.item||"Order"):"Photo")}${l.length>1?` · ${i+1} of ${l.length}`:""}</h2><button class="x" data-act="phClose" aria-label="Close">×</button></div>
    <div class="ph-big">${full?`<img alt="Photo ${i+1}" src="${phSrc(full)}">`:`<p class="muted">${esc(O.err||"Opening…")}</p>`}</div>
    <div class="lb-foot">${l.length>1?`<button class="btn ghost" data-act="phStep" data-d="-1">← Back</button><button class="btn ghost" data-act="phStep" data-d="1">Next →</button>`:""}<span class="sp"></span><button class="btn danger" data-act="phDel">Delete</button><button class="btn" data-act="phSave" ${full?"":"disabled"}>Save photo</button></div></div>`;
  if(isNew)box.focus();
}
function phClose(){PH.open=null;phModal()}
function phStep(d){if(!PH.open||PH.open.src)return;const l=phShown(PH.open.id),i=l.findIndex(p=>p.id===PH.open.pid);if(l.length>1)phOpen(PH.open.id,l[(i+d+l.length)%l.length].id)}
async function phSave(){
  const O=PH.open,f=O&&PH.full.get(O.pid);if(!f)return;const o=db.orders.find(x=>x.id===O.id),i=phShown(O.id).findIndex(p=>p.id===O.pid);
  const by=Uint8Array.from(atob(f),c=>c.charCodeAt(0));await saveFile(`LW order ${(o?o.num:"").replace("#","")} photo ${i+1}.jpg`,new Blob([by],{type:"image/jpeg"}),"Photo saved");
}
async function phDelete(){
  const O=PH.open,p=O&&phList(O.id).find(x=>x.id===O.pid);if(!p)return;
  try{await lwKeep.dropPhoto(p.id);p.gone=true;phClose();phDraw(O.id);toast("Photo deleted")}catch(e){toast(e&&e.message||"Couldn't delete it. Try again shortly.");phModal()}
}
async function phBack(id,pid){const p=phList(id).find(x=>x.id===pid);if(!p)return;try{await lwKeep.backPhoto(pid);p.gone=false;phDraw(id)}catch(e){toast(e&&e.message||"Couldn't put it back. Try again shortly.")}}
document.getElementById("photoFile").addEventListener("change",e=>{const f=[...e.target.files];e.target.value="";if(f.length&&phFor)phAdd(phFor,f)});
document.addEventListener("keydown",e=>{if(!PH.open)return;if(e.key==="Escape")phClose();else if(e.key==="ArrowLeft")phStep(-1);else if(e.key==="ArrowRight")phStep(1)});
document.addEventListener("click",e=>{if(e.target.id==="photoModal")phClose()});
// No signal, or the picture has gone from Shopify: leave it out rather than show a broken one
document.addEventListener("error",e=>{const p=e.target.closest&&e.target.closest(".pic");if(p)p.remove();else if(e.target.closest&&e.target.closest(".opic"))e.target.remove()},true);
// On the PC: drop pictures on the Photos box
for(const t of ["dragover","dragleave","drop"])document.addEventListener(t,e=>{const s=e.target.closest&&e.target.closest("[data-phdrop]");if(!s||!e.dataTransfer||![...e.dataTransfer.types].includes("Files"))return;
  e.preventDefault();s.classList.toggle("drop",t==="dragover");if(t==="drop"&&e.dataTransfer.files.length)phAdd(s.dataset.phdrop,[...e.dataTransfer.files])});

/* ---------- Nightly backups and deleted orders ---------- */
const BK={data:null,del:[],err:"",at:0,busy:false,all:false};
const bkWhen=t=>new Date(t).toLocaleString("en-GB",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const bkWhy=id=>id.endsWith("-restore")?"Before a restore":id.endsWith("-now")?"Made by you":id.endsWith("-first")?"First copy":"Nightly";
const bkDel=()=>BK.del.filter(x=>x.order&&x.order.id&&!x.order.example&&!db.orders.some(o=>o.id===x.order.id||(o.shopify&&x.order.shopify&&o.shopify.id===x.order.shopify.id)));
function bkHtml(){
  if(!BK.data)return `<p class="muted" style="font-size:.9rem">${esc(BK.err||"Checking your backups…")}</p>`;
  const L=BK.data.backups,show=BK.all?L:L.slice(0,4),D=bkDel(),late=L.length&&Date.now()-L[0].at>50*36e5;
  return `${late?`<p style="color:var(--warn);font-size:.9rem;margin:0 0 10px">The last copy is more than two days old, so the nightly backup may have stopped. Press Back up now.</p>`:""}
    ${L.length?`<ul class="bk">${show.map(b=>`<li><span>${bkWhen(b.at)}<small>${bkWhy(b.id)} · ${b.orders} order${b.orders===1?"":"s"}</small></span><button class="btn ghost small" data-act="bkRestore" data-id="${esc(b.id)}">Restore</button></li>`).join("")}</ul>`:`<p class="muted" style="font-size:.9rem">No copies yet. The first is made once you have an order.</p>`}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="bkNow" ${BK.busy?"disabled":""}>${BK.busy?"Backing up…":"Back up now"}</button>${L.length>4?`<button class="btn ghost" data-act="bkAll">${BK.all?"Show fewer":`Show all ${L.length}`}</button>`:""}</div>
    ${BK.data.photos?`<p class="hint" style="margin:10px 0 0">${BK.data.photos} photo${BK.data.photos===1?"":"s"} kept online, using ${BK.data.photoMB<.1?"under 0.1":BK.data.photoMB} MB of about 500 MB. Photos are stored once and aren't part of the nightly copy.</p>`:""}
    <p class="hint" style="margin:10px 0 0">Template files you upload are stored once too, so keep your originals.</p>
    ${D.length?`<h2 style="margin-top:20px">Recently deleted</h2><p class="hint">Orders deleted in the last 30 days.</p><ul class="bk">${D.map(x=>`<li><span>${esc(x.order.num)} ${esc(x.order.item||"")}<small>${esc((x.order.customer&&x.order.customer.name||"").trim()||"No customer")} · deleted ${bkWhen(x.at)}</small></span><button class="btn ghost small" data-act="bkPut" data-id="${esc(x.order.id)}">Put back</button></li>`).join("")}</ul>`:""}`;
}
function bkDraw(){const e=document.getElementById("bkBox");if(e)e.innerHTML=bkHtml()}
/* ---------- Google Drive: the nightly copy also goes to your own Drive ---------- */
const GD={data:null,busy:false,at:0,sure:false};
async function gdCall(path,post){const r=await fetch(path,{method:post?"POST":"GET",credentials:"same-origin"});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||"Couldn't reach the online service.");return j}
async function gdNeed(force){if(P.mode!=="online"||(!force&&GD.data&&Date.now()-GD.at<30000))return;GD.at=Date.now();try{GD.data=await gdCall("/api/google")}catch(e){GD.data={err:e.message}}gdDraw()}
function gdDraw(){const b=document.getElementById("gdBox");if(b)b.innerHTML=gdHtml()}
function gdHtml(){const d=GD.data;if(!d)return `<p class="muted" style="font-size:.9rem">Checking…</p>`;if(d.err)return `<p class="muted" style="font-size:.9rem">${esc(d.err)}</p>`;
  if(!d.keys)return `<p class="hint" style="margin:0">Send each night's copy to your own Google Drive as well. It needs a one-off setup with Google first, then a Connect button appears here.</p>`;
  if(!d.on)return `<p class="hint" style="margin:0 0 12px">Send each night's copy to a <b>LW Orders backups</b> folder in your Google Drive, keeping the last 7, about a week. The app can only see the files it puts there, not the rest of your Drive.</p>
    <a class="btn" href="/google/start">Connect Google Drive</a><p class="hint" style="margin:10px 0 0">On the phone this opens Google in your browser. Allow it there, then come back to the app.</p>`;
  const L=d.last;return `<p style="margin:0 0 8px;font-size:.92rem">Connected to <strong>${esc(d.email||"your Google account")}</strong></p>
    ${L?(L.ok?`<p class="hint" style="margin:0 0 12px">Last sent ${bkWhen(L.at)} · ${esc(L.name)}</p>`:`<p style="color:var(--warn);font-size:.9rem;margin:0 0 12px">${bkWhen(L.at)}: ${esc(L.error)}</p>`):`<p class="hint" style="margin:0 0 12px">The first copy goes tonight at about 2am.</p>`}
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-act="gdNow" ${GD.busy?"disabled":""}>${GD.busy?"Sending…":"Send to Drive now"}</button>
    ${L&&!L.ok&&/Connect/.test(L.error||"")?`<a class="btn ghost" href="/google/start">Connect Google Drive</a>`:""}
    <button class="btn ghost" data-act="gdOff">${GD.sure?"Tap again to disconnect":"Disconnect"}</button></div>`}
async function gdNow(){if(GD.busy)return;GD.busy=true;gdDraw();try{await settled();const r=await gdCall("/api/google/backup",true);toast(r.ok?"Sent to Google Drive":r.error||"Couldn't send it to Google Drive")}catch(e){toast(e.message)}GD.busy=false;await bkNeed(true);await gdNeed(true)}
async function gdOff(){if(!GD.sure){GD.sure=true;gdDraw();setTimeout(()=>{GD.sure=false;gdDraw()},5000);return}GD.sure=false;try{await gdCall("/api/google/off",true);toast("Google Drive disconnected. Copies already there stay in your Drive.")}catch(e){toast(e.message)}await gdNeed(true)}
async function bkNeed(force){
  if(!window.lwKeep||P.mode!=="online"||(!force&&Date.now()-BK.at<30000&&BK.data))return;BK.at=Date.now();
  try{const [a,d]=await Promise.all([lwKeep.backups(),lwKeep.deleted()]);BK.data=a;BK.del=d.orders;BK.err=""}catch(e){BK.err=e&&e.message||"Couldn't check your backups."}
  bkDraw();
}
async function bkNow(){if(BK.busy)return;BK.busy=true;bkDraw();try{await settled();await lwKeep.backUp();toast("Backed up")}catch(e){toast(e&&e.message||"Couldn't back up just now. Try again shortly.")}BK.busy=false;await bkNeed(true)}
async function bkRestore(id){
  toast("Opening that copy…");
  try{const d=await lwKeep.backup(id);if(!d||!Array.isArray(d.orders))throw 0;const b=BK.data.backups.find(x=>x.id===id);askImport(d,`Go back to the copy from ${bkWhen(b.at)}?`);document.getElementById("importConfirm").scrollIntoView({block:"center"})}
  catch(e){toast(e&&e.message||"Couldn't open that copy. Try again shortly.")}
}
function bkPut(id){
  const x=BK.del.find(y=>y.order.id===id);if(!x||db.orders.some(o=>o.id===id))return;
  const o=structuredClone(x.order);if(o.shopify)db.sync.dismissed=db.sync.dismissed.filter(s=>s!==o.shopify.id);
  addLog(o,"Put back after being deleted");db.orders.push(o);save();render();toast(`${o.num} is back`);
}
/* LightBurn import: reads a .lbrn / .lbrn2 template and turns the cut pieces into leather rows */
const LB={
  // 2D affine maths. LightBurn's XForm is "a b c d e f": x'=a*x+c*y+e, y'=b*x+d*y+f
  mul(m,k){return[m[0]*k[0]+m[2]*k[1],m[1]*k[0]+m[3]*k[1],m[0]*k[2]+m[2]*k[3],m[1]*k[2]+m[3]*k[3],m[0]*k[4]+m[2]*k[5]+m[4],m[1]*k[4]+m[3]*k[5]+m[5]]},
  ap(m,p){return[m[0]*p[0]+m[2]*p[1]+m[4],m[1]*p[0]+m[3]*p[1]+m[5]]},
  kids(el,tag){return Array.from(el.children).filter(c=>c.tagName===tag)},
  num(v){const x=parseFloat(v);return isFinite(x)?x:0},
  // .lbrn2 compact vertex list: V10 20c0x12c0y20c1x8c1y20V...
  parseVerts2(s){const out=[];
    for(const chunk of s.split("V").slice(1)){
      const m=chunk.match(/^\s*(-?[\d.eE+-]+)\s+(-?[\d.eE+-]+)(.*)$/);if(!m)continue;
      const v={x:+m[1],y:+m[2]};const rest=m[3]||"";
      const g=k=>{const r=rest.match(new RegExp(k+"(-?[\\d.eE+-]+)"));return r?+r[1]:null};
      const c0x=g("c0x"),c0y=g("c0y"),c1x=g("c1x"),c1y=g("c1y");
      if(c0x!=null&&c0y!=null)v.c0=[c0x,c0y];if(c1x!=null&&c1y!=null)v.c1=[c1x,c1y];
      out.push(v)}
    return out},
  parsePrims2(s,nv){s=(s||"").trim();
    if(/^LineClosed/i.test(s)){const p=[];for(let i=0;i<nv;i++)p.push(["L",i,(i+1)%nv]);return p}
    if(/^LineOpen/i.test(s)){const p=[];for(let i=0;i<nv-1;i++)p.push(["L",i,i+1]);return p}
    const p=[];const re=/([LB])\s*(\d+)\s+(\d+)/g;let m;while((m=re.exec(s)))p.push([m[1],+m[2],+m[3]]);return p},
  // older .lbrn: <Vert x y><c0 x y/><c1 x y/></Vert> and <Prim type="0|1" p0 p1/>
  parseVerts1(el){return LB.kids(el,"Vert").map(v=>{const o={x:LB.num(v.getAttribute("x")),y:LB.num(v.getAttribute("y"))};
    for(const k of["c0","c1"]){const c=LB.kids(v,k)[0];if(c&&c.getAttribute("x")!=null&&c.getAttribute("y")!=null)o[k]=[LB.num(c.getAttribute("x")),LB.num(c.getAttribute("y"))]}return o})},
  parsePrims1(el){return LB.kids(el,"Prim").map(p=>[p.getAttribute("type")==="1"?"B":"L",+p.getAttribute("p0"),+p.getAttribute("p1")])},
  // Turn verts + prims into polylines (bezier curves sampled), split into closed / open contours
  contours(verts,prims){
    const pt=i=>[verts[i].x,verts[i].y];const segs=[];
    for(const[t,a,b]of prims){if(!verts[a]||!verts[b])continue;
      if(t==="B"&&(verts[a].c0||verts[b].c1)){const p0=pt(a),p1=verts[a].c0||p0,p2=verts[b].c1||pt(b),p3=pt(b),s=[];
        for(let k=0;k<=16;k++){const u=k/16,v=1-u;s.push([v*v*v*p0[0]+3*v*v*u*p1[0]+3*v*u*u*p2[0]+u*u*u*p3[0],v*v*v*p0[1]+3*v*v*u*p1[1]+3*v*u*u*p2[1]+u*u*u*p3[1]])}
        segs.push({a,b,pts:s})}
      else segs.push({a,b,pts:[pt(a),pt(b)]})}
    const out=[];let curC=null;
    const near=(p,q)=>Math.abs(p[0]-q[0])<.01&&Math.abs(p[1]-q[1])<.01;
    const finish=()=>{if(!curC)return;const p=curC.pts;curC.closed=curC.start===curC.end||p.length>2&&near(p[0],p[p.length-1]);out.push(curC);curC=null};
    for(const s of segs){
      if(curC&&(curC.end===s.a||near(curC.pts[curC.pts.length-1],s.pts[0]))){curC.pts.push(...s.pts.slice(1));curC.end=s.b}
      else{finish();curC={start:s.a,end:s.b,pts:s.pts.slice()}}
      if(curC.start===curC.end)finish()}
    finish();return out},
  // Walk the shape tree, collecting contours in world mm with their layer
  read(text){
    text=String(text||"").replace(/^\uFEFF/,"").replace(/^[\s\S]*?(?=<\?xml|<LightBurnProject)/,"");
    const doc=new DOMParser().parseFromString(text,"application/xml");
    const root=doc.documentElement;
    if(!root||root.tagName!=="LightBurnProject")throw new Error(/^\s*PK/.test(text)?"That file is zipped. Unzip it first, then choose the .lbrn2 file inside":/<svg/i.test(text.slice(0,3000))?"That's an SVG, not a LightBurn file. Open it in LightBurn and save it as .lbrn2":"That doesn't look like a LightBurn file. Open it in LightBurn and use File, Save As to save it again as .lbrn2");
    const layers={};
    for(const cs of LB.kids(root,"CutSetting")){const idx=LB.kids(cs,"index")[0],nm=LB.kids(cs,"name")[0];
      const i=idx?+idx.getAttribute("Value"):0;layers[i]={index:i,name:nm?nm.getAttribute("Value"):"Layer "+i,type:cs.getAttribute("type")||"Cut"}}
    const vCache={},pCache={},shapes=[];let skipped=0;
    const walk=(el,parent)=>{
      for(const s of LB.kids(el,"Shape")){
        const xf=LB.kids(s,"XForm")[0];const own=xf?xf.textContent.trim().split(/\s+/).map(Number):[1,0,0,1,0,0];
        const m=LB.mul(parent,own.length===6&&own.every(isFinite)?own:[1,0,0,1,0,0]);
        const type=s.getAttribute("Type"),ci=+(s.getAttribute("CutIndex")||0);
        const add=(cs)=>cs.forEach(c=>shapes.push({layer:ci,closed:c.closed,pts:c.pts.map(p=>LB.ap(m,p))}));
        if(type==="Group"){const ch=LB.kids(s,"Children")[0];if(ch)walk(ch,m);continue}
        if(type==="Rect"){const w=LB.num(s.getAttribute("W")),h=LB.num(s.getAttribute("H")),r=Math.min(LB.num(s.getAttribute("Cr")),w/2,h/2);
          const pts=[];if(r>0){const cs=[[w/2-r,h/2-r,0],[-w/2+r,h/2-r,90],[-w/2+r,-h/2+r,180],[w/2-r,-h/2+r,270]];
            for(const[cx,cy,a0]of cs)for(let k=0;k<=6;k++){const a=(a0+k*15)*Math.PI/180;pts.push([cx+r*Math.cos(a),cy+r*Math.sin(a)])}}
          else pts.push([w/2,h/2],[-w/2,h/2],[-w/2,-h/2],[w/2,-h/2]);
          pts.push(pts[0]);add([{closed:true,pts}]);continue}
        if(type==="Ellipse"){const rx=LB.num(s.getAttribute("Rx")),ry=LB.num(s.getAttribute("Ry")),pts=[];
          for(let k=0;k<=48;k++){const a=k/48*2*Math.PI;pts.push([rx*Math.cos(a),ry*Math.sin(a)])}add([{closed:true,pts}]);continue}
        if(type==="Polygon"){const nn=Math.max(3,+(s.getAttribute("N")||6)),rx=LB.num(s.getAttribute("Rx")||s.getAttribute("R")),ry=LB.num(s.getAttribute("Ry")||s.getAttribute("Rx")||s.getAttribute("R")),pts=[];
          if(rx>0){for(let k=0;k<=nn;k++){const a=k/nn*2*Math.PI-Math.PI/2;pts.push([rx*Math.cos(a),ry*Math.sin(a)])}add([{closed:true,pts}]);continue}}
        if(type==="Path"||type==="Polygon"||type==="Line"){
          const vl=LB.kids(s,"VertList")[0],pl=LB.kids(s,"PrimList")[0];
          const vid=s.getAttribute("VertID"),pid=s.getAttribute("PrimID");
          let verts=null,prims=null;
          if(vl){verts=LB.kids(vl,"Vert").length?LB.parseVerts1(vl):LB.parseVerts2(vl.textContent);if(vid!=null)vCache[vid]=verts}else if(vid!=null)verts=vCache[vid];
          if(verts){if(pl){prims=LB.kids(pl,"Prim").length?LB.parsePrims1(pl):LB.parsePrims2(pl.textContent,verts.length);if(pid!=null)pCache[pid]=prims}else if(pid!=null)prims=pCache[pid]}
          if(verts&&!prims)prims=LB.parsePrims2("LineOpen",verts.length);
          if(verts&&prims){add(LB.contours(verts,prims));continue}}
        skipped++}};
    walk(root,[1,0,0,1,0,0]);
    LB.joinOpen(shapes);
    shapes.forEach(s=>{if(!layers[s.layer])layers[s.layer]={index:s.layer,name:"Layer "+s.layer,type:"Cut"}});
    const used=[...new Set(shapes.map(s=>s.layer))].sort((a,b)=>a-b).map(i=>layers[i]);
    if(!shapes.length)throw new Error("No shapes found in that file");
    return{shapes,layers:used,skipped}},
  // Outlines drawn as separate lines and corners (e.g. after Break Apart) are joined end to end into one closed outline.
  // Also copes with a line that overlaps its neighbour instead of meeting it exactly at the end.
  joinOpen(shapes,tol=0.5){
    const d=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    const onSeg=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy;if(L<1e-12)return null;
      const t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L)),q=[a[0]+t*dx,a[1]+t*dy];return d(p,q)<=tol?q:null};
    const byLayer={};
    shapes.forEach(s=>{if(!s.closed&&s.pts.length>1)(byLayer[s.layer]=byLayer[s.layer]||[]).push(s)});
    for(const layer in byLayer){
      const open=byLayer[layer],used=new Set();
      for(const first of open){
        if(used.has(first))continue;used.add(first);
        let ch=first.pts.slice();const parts=[first];
        const grow=(atEnd)=>{let best=null,bd=tol,rev=false;
          const pt=atEnd?ch[ch.length-1]:ch[0];
          for(const s of open){if(used.has(s))continue;
            const a=d(pt,s.pts[0]),b=d(pt,s.pts[s.pts.length-1]);
            if(a<=bd){best=s;bd=a;rev=!atEnd}if(b<=bd){best=s;bd=b;rev=atEnd}}
          if(!best)return false;used.add(best);parts.push(best);
          const add=rev?best.pts.slice().reverse():best.pts.slice();
          ch=atEnd?ch.concat(add.slice(1)):add.slice(0,-1).concat(ch);return true};
        while(grow(true)){}while(grow(false)){}
        if(parts.length<2)continue;
        let poly=null;
        if(ch.length>3&&d(ch[0],ch[ch.length-1])<=tol)poly=ch.slice(0,-1);
        else{const end=ch[ch.length-1],start=ch[0];
          for(let k=0;k<ch.length-3&&!poly;k++){const q=onSeg(end,ch[k],ch[k+1]);if(q)poly=[q,...ch.slice(k+1,-1)]}
          for(let k=ch.length-2;k>=2&&!poly;k--){const q=onSeg(start,ch[k],ch[k+1]);if(q)poly=[...ch.slice(1,k+1),q]}}
        if(poly&&poly.length>2&&LB.area(poly)>1){parts.forEach(p=>p.joined=true);shapes.push({layer:+layer,closed:true,pts:poly.concat([poly[0]]),joined:true})}
        else parts.slice(1).forEach(p=>used.delete(p));
      }
    }
  },
  area(p){let a=0;for(let i=0,j=p.length-1;i<p.length;j=i++)a+=(p[j][0]+p[i][0])*(p[j][1]-p[i][1]);return Math.abs(a/2)},
  inside(pt,p){let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[xi,yi]=p[i],[xj,yj]=p[j];
    if((yi>pt[1])!==(yj>pt[1])&&pt[0]<(xj-xi)*(pt[1]-yi)/(yj-yi)+xi)c=!c}return c},
  bbox(p){let a=1e18,b=1e18,c=-1e18,d=-1e18;for(const[x,y]of p){if(x<a)a=x;if(y<b)b=y;if(x>c)c=x;if(y>d)d=y}return[a,b,c,d]},
  // Smallest rectangle the piece fits in, at any angle (so rotated pieces aren't over-counted)
  minRect(p){
    const pts=p.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]);
    const lo=[],up=[];for(const q of pts){while(lo.length>1&&cr(lo[lo.length-2],lo[lo.length-1],q)<=0)lo.pop();lo.push(q)}
    for(const q of pts.slice().reverse()){while(up.length>1&&cr(up[up.length-2],up[up.length-1],q)<=0)up.pop();up.push(q)}
    const h=lo.slice(0,-1).concat(up.slice(0,-1));
    const bb=LB.bbox(p);let best={w:bb[2]-bb[0],h:bb[3]-bb[1]};best.a=best.w*best.h;
    for(let i=0;i<h.length;i++){const q=h[(i+1)%h.length],dx=q[0]-h[i][0],dy=q[1]-h[i][1],L=Math.hypot(dx,dy);if(L<1e-9)continue;
      const ux=dx/L,uy=dy/L;let a=1e18,b=1e18,c=-1e18,d=-1e18;
      for(const[x,y]of h){const s=x*ux+y*uy,t=-x*uy+y*ux;if(s<a)a=s;if(s>c)c=s;if(t<b)b=t;if(t>d)d=t}
      const ar=(c-a)*(d-b);if(ar<best.a-1e-6)best={w:c-a,h:d-b,a:ar}}
    return{len:Math.max(best.w,best.h),wid:Math.min(best.w,best.h)}},
  // Outer outlines on the chosen layers are pieces; anything inside them (holes, stitch lines, slots) isn't
  pieces(data,on){
    const cl=data.shapes.filter(s=>s.closed&&on.has(s.layer)&&s.pts.length>2).map(s=>({...s,bb:LB.bbox(s.pts),ar:LB.area(s.pts)})).filter(s=>s.ar>1);
    cl.sort((a,b)=>b.ar-a.ar);
    const keep=[];let dupes=0;
    for(const s of cl){
      const dup=keep.find(k=>Math.abs(k.ar-s.ar)<k.ar*.002+.5&&k.bb.every((v,i)=>Math.abs(v-s.bb[i])<.2));
      if(dup){dupes++;continue}
      const inner=keep.some(k=>s.bb[0]>=k.bb[0]-.01&&s.bb[1]>=k.bb[1]-.01&&s.bb[2]<=k.bb[2]+.01&&s.bb[3]<=k.bb[3]+.01&&LB.inside(s.pts[0],k.pts));
      if(!inner)keep.push(s)}
    keep.forEach(s=>{if(s.real){[s.len,s.wid]=s.real;s.ar=s.len*s.wid;return}const r=LB.minRect(s.pts);s.len=r.len;s.wid=r.wid});
    // Reading order: top to bottom, left to right (LightBurn's Y goes up)
    keep.sort((a,b)=>Math.abs(b.bb[3]-a.bb[3])>10?b.bb[3]-a.bb[3]:a.bb[0]-b.bb[0]);
    return{pieces:keep,dupes}},
  // Same-size pieces become one row with a count
  rows(pieces,mode){
    const rows=[];
    pieces.forEach((p,i)=>{const L=+(p.len/10).toFixed(1),W=+(mode==="shape"?p.ar/p.len/10:p.wid/10).toFixed(1);
      const r=rows.find(r=>r.name===p.name&&Math.abs(r.L-L)<.15&&Math.abs(r.W-W)<.15);
      if(r){r.no++;r.ids.push(i+1)}else rows.push({L,W,no:1,ids:[i+1],ar:p.ar,name:p.name})});
    return rows}
};
let lbPending=null;
function lbOpen(file){
  const r=new FileReader();
  r.onload=()=>{try{const data=LB.read(r.result);
      // Start with cut (line) layers ticked; fill, image and tool layers usually aren't cut outlines
      const on=new Set(data.layers.filter(l=>!/scan|image|tool/i.test(l.type)).map(l=>l.index));
      if(!on.size)data.layers.forEach(l=>on.add(l.index));
      lbPending={file:file.name.replace(/\.lbrn2?$/i,""),data,on,mode:"rect",replace:null};lbRender()}
    catch(err){toast(err.message||"Couldn't read that LightBurn file")}};
  r.onerror=()=>toast("Couldn't open that file");
  r.readAsText(file)}
function lbRender(){
  const P=lbPending;let box=document.getElementById("lbModal");
  if(!P){if(box)box.remove();return}
  const o=cur();if(!o){lbPending=null;if(box)box.remove();return}
  if(!box){box=document.createElement("div");box.id="lbModal";box.className="lb-wrap";document.body.appendChild(box)}
  const{pieces,dupes}=LB.pieces(P.data,P.on),rows=LB.rows(pieces,P.mode),by=P.times||1;rows.forEach(r=>r.no*=by);
  const c=tgt(o).costing;if(P.replace==null)P.replace=!c.leather.some(r=>n(r[1])*n(r[2])>0);
  // Preview drawing
  const all=P.data.shapes.filter(s=>P.on.has(s.layer));const bb=LB.bbox((all.length?all:P.data.shapes).flatMap(s=>s.pts));
  const pad=Math.max(bb[2]-bb[0],bb[3]-bb[1])*.04+2,vw=bb[2]-bb[0]+pad*2,vh=bb[3]-bb[1]+pad*2;
  const X=x=>(x-bb[0]+pad).toFixed(2),Y=y=>(bb[3]-y+pad).toFixed(2);
  const path=p=>"M"+p.map(q=>X(q[0])+" "+Y(q[1])).join("L");
  const fs=(Math.max(vw,vh)/28).toFixed(1);
  const svg=`<svg viewBox="0 0 ${vw.toFixed(2)} ${vh.toFixed(2)}" role="img" aria-label="Preview of ${esc(P.file)}">
    ${P.data.shapes.filter(s=>!P.on.has(s.layer)).map(s=>`<path d="${path(s.pts)}${s.closed?"Z":""}" class="lb-off"/>`).join("")}
    ${all.map(s=>`<path d="${path(s.pts)}${s.closed?"Z":""}" class="lb-in"/>`).join("")}
    ${pieces.map(p=>`<path d="${path(p.pts)}Z" class="lb-pc"/>`).join("")}
    ${pieces.map((p,i)=>`<text x="${X((p.bb[0]+p.bb[2])/2)}" y="${Y((p.bb[1]+p.bb[3])/2)}" font-size="${fs}" class="lb-num">${i+1}</text>`).join("")}</svg>`;
  const tot=rows.reduce((a,r)=>a+r.L*r.W*r.no,0)/SQCM,shapeTot=pieces.reduce((a,p)=>a+p.ar,0)/100/SQCM,rectTot=pieces.reduce((a,p)=>a+p.len*p.wid,0)/100/SQCM;
  box.innerHTML=`<div class="lb-card" role="dialog" aria-modal="true" aria-labelledby="lbTitle">
    <div class="lb-head"><h2 id="lbTitle">${P.tpl||P.lib?`Add to ${esc(o.num)}`:"Import from LightBurn"}</h2><button class="x" data-act="lbCancel" aria-label="Close">×</button></div>
    <p class="hint" style="margin:0 0 10px"><strong>${esc(P.file)}</strong> · ${P.times>1?`${P.times} on this order, so each piece is counted ${P.times} times`:"one item's pieces"}. ${P.tpl?"Clear plastic, hardware and zips are left out.":"Inner shapes such as stitch holes, slots and engraving are left out."}</p>
    ${P.fix&&P.fix.length?`<p class="push-bad" style="margin:0 0 10px">This template still has something to fix: ${esc(P.fix[0])}</p>`:""}
    <div class="lb-body">
      <div class="lb-prev">${svg}</div>
      <div class="lb-side">
        ${P.tpl&&(o.extras||[]).length?`<div class="lb-sec"><label for="tplItem">For which item</label><select id="tplItem">${[[-1,o.item||"Main item"],...o.extras.map((x,i)=>[i,x.desc||"Extra item "+(i+1)])].map(([i,l])=>`<option value="${i}" ${tgt(o)===(i<0?o:o.extras[i])?"selected":""}>${esc(l)}</option>`).join("")}</select></div>`:""}
        ${P.data.layers.length>1?`<div class="lb-sec"><label>Layers to count</label>${P.data.layers.map(l=>`<label class="lb-chk"><input type="checkbox" data-lblayer="${l.index}" ${P.on.has(l.index)?"checked":""}> ${esc(l.name)} <span class="muted">${esc(l.type==="Scan"?"Fill":l.type==="Cut"?"Line":l.type)}</span></label>`).join("")}</div>`:""}
        <div class="lb-sec"><label>Measure each piece by</label>
          <label class="lb-chk"><input type="radio" name="lbmode" data-lbmode="rect" ${P.mode==="rect"?"checked":""}> The rectangle it's cut from</label>
          <label class="lb-chk"><input type="radio" name="lbmode" data-lbmode="shape" ${P.mode==="shape"?"checked":""}> Its actual shape area</label></div>
        ${rows.length?`<table class="lb-tbl"><thead><tr><th>Piece</th><th class="r">L cm</th><th class="r">W cm</th><th class="r">No.</th></tr></thead><tbody>
          ${rows.map(r=>`<tr><td>${r.name?`${esc(r.name)} <span class="muted">${r.ids.join(", ")}</span>`:r.ids.length>1?"Pieces "+r.ids.join(", "):"Piece "+r.ids[0]}</td><td class="r">${r.L}</td><td class="r">${r.W}</td><td class="r">${r.no}</td></tr>`).join("")}</tbody></table>
          <div class="need" style="margin-top:10px"><div><span>Rectangles</span><span>${fmtFt(rectTot*by)}</span></div><div><span>Actual shapes</span><span>${fmtFt(shapeTot*by)}</span></div>
          <div class="strong"><span>${by>1?`Adding for ${by}`:"Adding per item"}</span><span>${fmtFt(tot)}</span></div></div>
          ${dupes?`<p class="hint">${dupes} duplicate outline${dupes>1?"s":""} on top of another piece ignored.</p>`:""}`
          :`<p class="hint">No closed outlines on the ticked layers. Tick another layer, or check the outlines are closed in LightBurn.</p>`}
        ${c.leather.some(r=>n(r[1])*n(r[2])>0)?`<div class="lb-sec"><label class="lb-chk"><input type="radio" name="lbrep" data-lbrep="1" ${P.replace?"checked":""}> Replace the ${c.leather.length} piece${c.leather.length>1?"s":""} already on this costing</label>
          <label class="lb-chk"><input type="radio" name="lbrep" data-lbrep="0" ${!P.replace?"checked":""}> Add to them</label></div>`:""}
      </div></div>
    <div class="lb-foot"><button class="btn ghost" data-act="lbCancel">Cancel</button><button class="btn" data-act="lbApply" ${rows.length?"":"disabled"}>Use these pieces</button></div></div>`;
}
function lbApply(){
  const P=lbPending,o=cur();if(!P||!o)return;const c=tgt(o).costing;ensureLeather(c);
  const rows=LB.rows(LB.pieces(P.data,P.on).pieces,P.mode);if(!rows.length)return;rows.forEach(r=>r.no*=P.times||1);
  const rate=c.leatherRate!=null&&c.leatherRate!==""?n(c.leatherRate):10,many=rows.length>1;
  const nr=rows.map((r,i)=>[`${P.file}${r.name?" · "+r.name:many?" · "+(r.ids.length>1?"pieces "+r.ids.join(", "):"piece "+r.ids[0]):""}${P.mode==="shape"?" (shape area)":""}`,r.L,r.W,r.no,rate,c.leatherId||""]);
  if(P.replace)c.leather=nr;else c.leather=c.leather.filter(r=>r[0]||n(r[1])*n(r[2])>0).concat(nr);
  c.libs=[...new Set([...(P.replace?[]:c.libs||[]),...(P.lib?[P.lib]:[])])];
  // Files added on top of an earlier import: keep the earlier drawings too
  c.prevs=P.replace?[]:[...(c.prevs||[]),...(c.lbFile&&!c.lbTpl?[{file:c.lbFile,prev:c.prev}]:[])].filter(x=>x.file!==P.file||P.tpl||P.lib).slice(-2);if(!c.prevs.length)delete c.prevs;
  c.lbFile=P.file;c.lbTpl=!!(P.tpl||P.lib);
  try{const pv=typeof lwLib!=="undefined"&&lwLib.look(P.data).prev;if(pv&&pv.d){try{const hd=P.hd||lwLib.detail(P.data);if(hd)pv.hd=hd}catch(_){}c.prev=pv}else if(P.replace)delete c.prev}catch(_){}   // a small outline, for the widget when there's no photo
  addLog(o,`Leather pieces ${P.tpl||P.lib?"added from the template":"imported from LightBurn file"} ${P.file} (${rows.reduce((a,r)=>a+r.no,0)} pieces)`);
  lbPending=null;lbRender();save();render();toast(P.tpl||P.lib?`Leather added to ${o.num}`:"Pieces imported from LightBurn")}
// Closing without using it. A quote started just for this template goes too, so no empty ones are left behind
function lbClose(){const P=lbPending;lbPending=null;lbRender();
  if(P&&P.fresh){db.orders=db.orders.filter(o=>o.id!==P.fresh);save();go({page:"templates",from:""})}}

/* ---------- Templates into quotes: the design's pieces go through the same window as a LightBurn file ---------- */
let TP=null,tplFor=null;   // TP: the list on screen. tplFor: the order a template is being made for
const tplAim=x=>{tplFor=x;if(window.lwTemplates&&(x||lwTemplates.host))lwTemplates.label(x?db.orders.find(o=>o.id===x.id)?.num:null)};
function tplUse(t,id,ci,fresh){
  const o=db.orders.find(x=>x.id===id);if(!o||!t)return;TP=null;tplRender();tplAim(null);
  go({page:"order",id,tab:"costing",ci:o.extras&&o.extras[ci]?ci:-1,from:quoteState(o)&&["enquiry","quoted"].includes(o.status)?"quotes":""});
  lbPending={file:t.name,data:t.data,hd:t.hd,on:new Set([0]),mode:"rect",replace:null,tpl:true,fix:t.fix,fresh};lbRender()}
document.addEventListener("addtoquote",()=>{
  const t=lwTemplates.now();if(!t||!db)return;
  if(tplFor&&db.orders.some(o=>o.id===tplFor.id))return tplUse(t,tplFor.id,tplFor.ci);
  TP={step:"order",t,q:""};tplRender()});
function tplPick(){TP={step:"saved",list:null,err:"",id:cur().id,ci:view.ci};tplRender();
  const mine=TP;lwDesigns.list().then(l=>{mine.list=l},e=>{mine.err=e&&e.message||"Couldn't load your saved templates."}).then(()=>{if(TP===mine)tplRender()})}
const tplOrders=q=>{const w=q.trim().toLowerCase(),isQ=o=>["enquiry","quoted"].includes(o.status)?0:1;
  return db.orders.filter(o=>isActive(o)&&(!w||[o.num,o.item,o.customer&&o.customer.name].join(" ").toLowerCase().includes(w))).sort((a,b)=>isQ(a)-isQ(b)||String(b.created).localeCompare(String(a.created))||String(b.num).localeCompare(String(a.num),"en",{numeric:true}))};
function tplList(){
  if(TP.step==="order"){const L=tplOrders(TP.q);return L.length?`<ul class="bk">${L.slice(0,60).map(o=>`<li><span>${esc(o.num)} ${esc(o.item||"Untitled")}<small>${esc((o.customer&&o.customer.name||"").trim()||"No customer")} · ${esc(STATUS[o.status]||"")}</small></span><button class="btn ghost small" data-act="tplTo" data-id="${esc(o.id)}">Add here</button></li>`).join("")}</ul>`:`<p class="muted" style="font-size:.9rem">${TP.q?"Nothing matches that.":"No open quotes or orders yet."}</p>`}
  if(TP.err)return `<p class="muted" style="font-size:.9rem">${esc(TP.err)}</p>`;
  if(!TP.list)return `<p class="muted" style="font-size:.9rem">Loading your saved templates…</p>`;
  return TP.list.length?`<ul class="bk">${TP.list.map(d=>`<li><span>${esc(d.name)}</span><button class="btn ghost small" data-act="tplSaved" data-id="${esc(d.id)}">Use</button></li>`).join("")}</ul>`:`<p class="muted" style="font-size:.9rem">You haven't saved any templates yet.</p>`}
function tplRender(){
  let box=document.getElementById("tplModal");if(!TP){if(box)box.remove();return}
  if(!box){box=document.createElement("div");box.id="tplModal";box.className="lb-wrap";document.body.appendChild(box)}
  const ord=TP.step==="order";
  box.innerHTML=`<div class="lb-card push-card" role="dialog" aria-modal="true" aria-labelledby="tplTitle">
    <div class="lb-head"><h2 id="tplTitle">${ord?"Add this template to a quote":"Use a template"}</h2><button class="x" data-act="tplClose" aria-label="Close">×</button></div>
    <p class="hint" style="margin:0 0 12px">${ord?`<strong>${esc(TP.t.name)}</strong> · its pieces fill in the leather on the Costing tab.`:"Its pieces fill in the leather on this costing, the same as a LightBurn file."}</p>
    <button class="btn" data-act="${ord?"tplNew":"tplMake"}">${ord?"Start a new quote":"Make one in Templates"}</button>
    <h3 style="font-size:.95rem;margin:18px 0 8px">${ord?"Or add it to one you have":"Your saved templates"}</h3>
    ${ord&&tplOrders("").length>6?`<input type="search" id="tplQ" aria-label="Search" placeholder="Search customer, item, order no." value="${esc(TP.q)}" style="margin-bottom:6px">`:""}
    <div id="tplList">${tplList()}</div>${ord?"":lwLib.pickList()}</div>`}
document.addEventListener("input",e=>{if(e.target.id==="tplQ"&&TP){TP.q=e.target.value;document.getElementById("tplList").innerHTML=tplList()}});
document.addEventListener("change",e=>{if(e.target.id!=="tplItem"||!lbPending)return;view.ci=+e.target.value;lbPending.replace=null;render();lbRender()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&TP){TP=null;tplRender()}});
document.addEventListener("change",e=>{
  const el=e.target;if(!lbPending||!el.closest("#lbModal"))return;
  if(el.dataset.lblayer!=null){const i=+el.dataset.lblayer;el.checked?lbPending.on.add(i):lbPending.on.delete(i)}
  if(el.dataset.lbmode)lbPending.mode=el.dataset.lbmode;
  if(el.dataset.lbrep!=null)lbPending.replace=el.dataset.lbrep==="1";
  lbRender()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&lbPending)lbClose()});
document.getElementById("lbFile").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)lbOpen(f)});

let tt;function toast(m){const t=document.getElementById("toast");t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,2600)}

/* ---------- New versions: the app refreshes itself, but never while you're in the middle of something ---------- */
function freshBusy(){
  const a=document.activeElement;
  return !db||P.mode!=="online"||P.err||window.lwSending>0||Date.now()<FR.hold||PUSH.busy||RS.busy||RS.write||SY.busy||runDrag||
    PH.open||lbPending||TP||tplFor||etsyImp||pushOpen||lwLib.isOpen()||document.querySelector('[role="dialog"]')||
    (a&&a.matches("input,textarea,select"))||(a&&a.shadowRoot)||(view.page==="templates"&&lwTemplates.now())||
    // Something typed on a page that saves with a button
    (!["order","running"].includes(view.page)&&[...main.querySelectorAll("input:not([type=checkbox]):not([type=radio]),textarea")].some(e=>e.value!==e.defaultValue))}
// Asks which version is live, at most once a minute
async function freshCheck(){
  if(!FR.v)return;
  if(Date.now()-FR.at>60000){FR.at=Date.now();
    try{const v=(await(await fetch("/health",{cache:"no-store"})).json()).v;FR.next=v&&v!==FR.v?v:""}catch(_){FR.at=0;return}}
  if(!FR.next)return;
  let t={};try{t=JSON.parse(sessionStorage.getItem("lwOrders.fresh")||"{}")}catch(_){}
  if(t.to===FR.next&&Date.now()-t.at<15*60000)return;   // just tried that one: don't go round in circles
  // Straight away if you've only just come back to the app, or once you've left it alone for two minutes
  if(!freshBusy()&&(FR.touch<FR.seen||Date.now()-FR.touch>120000))return freshGo(false);
  if(!FR.show){FR.show=true;if(db)renderNav()}}
async function freshGo(asked){
  if(FR.going)return;FR.going=true;
  try{
    clearTimeout(P.timer);await flush();   // everything saved first
    for(let i=0;i<40&&(P.busy||P.again);i++)await new Promise(r=>setTimeout(r,250));
    if(P.busy||P.again||P.err||(!asked&&freshBusy())){if(asked)toast("Your last change hasn't saved yet. Try again in a moment.");return}
    const{page,id,tab,from,ci,filter,job}=view;
    sessionStorage.setItem("lwOrders.fresh",JSON.stringify({to:FR.next,at:Date.now(),y:window.scrollY,view:{page,id,tab,from,ci,filter,job}}));location.reload();
    await new Promise(r=>setTimeout(r,8000))}
  catch(e){console.error(e)}finally{FR.going=false}}
// After refreshing: back to the page you were on
function freshBack(){
  try{const t=JSON.parse(sessionStorage.getItem("lwOrders.fresh")||"null");if(!t||!t.view)return;
    const v=t.view;delete t.view;sessionStorage.setItem("lwOrders.fresh",JSON.stringify(t));
    if(Date.now()-t.at>60000||(v.page==="order"&&!db.orders.some(o=>o.id===v.id)))return;
    Object.assign(view,v);setTimeout(()=>{window.scrollTo(0,t.y||0);toast("App updated")},0)}catch(_){}}
// Swipe left or right on a phone: through the pages in the order they're shown, or an order's own tabs while one is open
const swipePages=()=>GROUPS.flatMap(g=>g[2]);
function swipeNext(d){
  if(view.page==="order"){const t=[...document.querySelectorAll('#main [data-act="tab"]')],i=t.findIndex(x=>x.dataset.tab===view.tab);return i<0?null:t[i+d]||null}
  const L=swipePages(),i=L.indexOf(view.page);return i<0?null:L[i+d]||null}
function swipeTo(d){
  const to=swipeNext(d),how=d>0?"from-r":"from-l",m=document.getElementById("main");if(!to)return false;
  if(typeof to==="string"){view.job=null;go({page:to,from:""},how)}
  else{to.click();m.classList.remove("fade","from-l","from-r");void m.offsetWidth;m.classList.add(how)}
  return true}
// Not while something's open on top, a template is being picked for an order, or the finger is on a box being typed in or something that moves sideways itself
function swipeOk(e){
  if(!db||e.touches.length!==1||tplFor||TP||PH.open||lbPending||etsyImp||pushOpen||lwLib.isOpen()||document.querySelector('[role="dialog"]'))return false;
  return !e.composedPath().some(n=>n instanceof Element&&(n.matches("input[type=range],[data-grip],:is(input,textarea,[contenteditable]):focus")||(n.scrollWidth>n.clientWidth+2&&/auto|scroll/.test(getComputedStyle(n).overflowX))))}
let swipe=null;
// The page follows the finger, less so where there's nothing further that way
function swipeDrag(x){const m=document.getElementById("main");m.style.transition="none";m.style.transform=`translate3d(${swipeNext(x<0?1:-1)?x:x/5}px,0,0)`}
function swipeRest(back){const m=document.getElementById("main");if(!m.style.transform)return;
  if(!back){m.style.transition=m.style.transform="";return}
  m.style.transition="transform .16s ease-out";m.style.transform="translate3d(0,0,0)";
  setTimeout(()=>{if(!swipe||!swipe.on)m.style.transition=m.style.transform=""},180)}
document.addEventListener("touchstart",e=>{if(swipe&&swipe.on)swipeRest(true);const t=e.touches[0];
  swipe=swipeOk(e)?{x:t.clientX,y:t.clientY,at:Date.now(),sel:String(getSelection()),on:false,updown:false}:null},{passive:true});
document.addEventListener("touchmove",e=>{const S=swipe;if(!S)return;
  if(e.touches.length>1){swipe=null;swipeRest(true);return}
  const t=e.touches[0],x=t.clientX-S.x,y=t.clientY-S.y;
  if(!S.on&&!S.updown&&Math.hypot(x,y)>10){if(Math.abs(x)>1.3*Math.abs(y)&&String(getSelection())===S.sel)S.on=true;else S.updown=true}
  if(S.on)swipeDrag(x)},{passive:true});
document.addEventListener("touchcancel",()=>{swipe=null;swipeRest(true)},{passive:true});
document.addEventListener("touchend",e=>{const S=swipe;swipe=null;if(!S)return;
  const t=e.changedTouches[0],x=t.clientX-S.x,y=t.clientY-S.y;
  // Too short, more up and down than sideways, or it was highlighting text. A slow one counts if the page was following it
  if(Math.abs(x)<45||Math.abs(x)<1.3*Math.abs(y)||(!S.on&&Date.now()-S.at>1000)||String(getSelection())!==S.sel||!swipeNext(x<0?1:-1))return swipeRest(true);
  document.activeElement?.blur?.();   // saves a box you were typing in, as tapping a tab does
  swipeRest(false);swipeTo(x<0?1:-1)},{passive:true});
// Templates takes a moment to build, so that's done quietly once the app has been still for a few seconds
const warm=setInterval(()=>{if(!db||swipe||Date.now()-FR.touch<2500)return;clearInterval(warm);try{lwTemplates.ready()}catch(e){console.error(e)}},3000);
window.lwHold=mins=>{FR.hold=Date.now()+mins*60000};
for(const t of ["pointerdown","keydown","input","wheel","touchmove"])document.addEventListener(t,()=>{FR.touch=Date.now()},{capture:true,passive:true});
// Choosing a file or taking a photo leaves the app and comes back: that isn't a time to refresh
document.addEventListener("click",e=>{if(e.target.type==="file")lwHold(30)},true);
for(const t of ["change","cancel"])document.addEventListener(t,e=>{if(e.target.type==="file")lwHold(2)},true);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"){FR.seen=Date.now();freshCheck()}});
setInterval(()=>{if(document.visibilityState==="visible")freshCheck()},60000);

render();
startStore();
setInterval(()=>syncShopify(false),15*60000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden"&&P.col)saveNow()});
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&db&&db.sync.lastPull&&Date.now()-new Date(db.sync.lastPull)>5*60000)syncShopify(false)});
