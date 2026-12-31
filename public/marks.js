"use strict";
/* ---------- To make: templates you've bookmarked, in the order you'll make them ----------
   Kept with the settings, so it's the same on every device. Shown in Workshop, on its own tab.
   k "lib": one of your uploaded files, by its id. k "style": a design from the app, with only the settings that differ from its style. */
const lwMarks=(()=>{
  const MAX=100,KEEP=20,el=document.createElement("div");el.className="marks";
  let sort=false,open=false,shown="";
  const list=()=>(db&&db.settings.toMake)||[],made=()=>(db&&db.settings.made)||[];
  const same=(a,b)=>a.k===b.k&&(a.k==="lib"?a.ref===b.ref:JSON.stringify(a.s)===JSON.stringify(b.s)),find=x=>list().find(y=>same(x,y));
  function put(L,M){db.settings.toMake=L;if(M)db.settings.made=M.slice(0,KEEP);saveNow();paint();window.lwTemplates?.marked?.()}
  function toggle(x){
    if(!db)return false;const had=find(x);
    if(had){put(list().filter(y=>y!==had));toast(`${had.name} taken off your To make list`);return false}
    if(list().length>=MAX){toast(`Your To make list can hold ${MAX}. Take one off first.`);return false}
    put([...list(),{...x,id:"m"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}]);toast(`Added to your To make list, number ${list().length}`);return true}
  function move(id,d){const L=[...list()],i=L.findIndex(x=>x.id===id),j=i+d;if(i<0||j<0||j>=L.length)return;L.splice(j,0,L.splice(i,1)[0]);put(L);
    [...el.querySelectorAll(`[data-mk=move][data-d="${d}"]`)].find(b=>b.dataset.id===id&&!b.disabled)?.focus({preventScroll:true})}
  // After dragging. Anything another device added meanwhile goes at the end
  const setOrder=ids=>{const L=list();put([...ids.map(i=>L.find(x=>x.id===i)).filter(Boolean),...L.filter(x=>!ids.includes(x.id))])};
  const look=x=>{
    if(x.k==="lib"){const f=lwLib.face(x.ref);return f?{name:f.name,sub:f.sub,pic:f.pic}:{name:x.name,sub:f===null?"This template has been deleted":"",pic:"",gone:f===null}}
    try{const i=lwTemplates.info(x.s);return{name:x.name,sub:i.sub,pic:i.pic}}catch(_){return{name:x.name,sub:"",pic:""}}};
  function paint(){
    if(!db||!window.lwTemplates?.host||(typeof runDrag!=="undefined"&&runDrag))return;const L=list(),M=made();if(L.length<1)sort=false;
    const row=(x,i)=>{const v=look(x),nm=esc(v.name);return sort
      ?`<li class="rq" data-id="${esc(x.id)}"><button class="grip" data-grip aria-hidden="true" tabindex="-1">⠿</button><span class="rqgo"><b>${nm}</b></span><button data-mk="move" data-id="${esc(x.id)}" data-d="-1" aria-label="Move ${nm} up" ${i?"":"disabled"}>↑</button><button data-mk="move" data-id="${esc(x.id)}" data-d="1" aria-label="Move ${nm} down" ${i<L.length-1?"":"disabled"}>↓</button><button data-mk="off" data-id="${esc(x.id)}" aria-label="Take ${nm} off the list">×</button></li>`
      :`<li class="rq" data-id="${esc(x.id)}"><span class="mknum">${i+1}</span><span class="${x.k==="lib"?"libpic":"mkpic"}" aria-hidden="true">${v.pic}</span><button class="rqgo" data-mk="see" data-id="${esc(x.id)}" ${v.gone?"disabled":""}><b>${nm}</b><small>${esc(v.sub)}</small></button><button class="btn ghost small" data-mk="done" data-id="${esc(x.id)}" aria-label="Mark ${nm} as made">Made</button></li>`};
    const h=`<div class="pagehead"><h1>To make${L.length?` <small>${L.length}</small>`:""}</h1>${L.length?`<button class="btn ghost small" data-mk="sort" aria-pressed="${sort}">${sort?"Done":"Change order"}</button>`:""}</div>
      ${L.length?`${sort?`<p class="hint">Drag, or use the arrows. First to make goes at the top.</p>`:""}<ol id="markOl" class="${sort?"sorting":""}">${L.map(row).join("")}</ol>`:`<div class="empty"><b>Nothing to make yet</b>Open any template and press Bookmark. It's listed here, and you choose what to make first.<p><button class="btn" data-act="nav" data-page="templates">Go to Templates</button></p></div>`}
      ${M.length?`<details class="libgone" ${open?"open":""}><summary>Made (${M.length}${M.length===KEEP?", the latest":""})</summary><ul class="bk">${M.map(x=>`<li><span>${esc(look(x).name)}<small>${x.done?fmtDate(x.done):""}</small></span><button class="btn ghost small" data-mk="back" data-id="${esc(x.id)}">Put back</button></li>`).join("")}</ul></details>`:""}`;
    if(h!==shown){shown=h;el.innerHTML=h}}
  el.addEventListener("toggle",e=>{if(e.target.matches("details"))open=e.target.open},true);
  el.addEventListener("click",e=>{
    const b=e.target.closest("[data-mk]");if(!b)return;const a=b.dataset.mk,x=[...list(),...made()].find(y=>y.id===b.dataset.id);
    if(a==="sort"){sort=!sort;paint();el.querySelector("[data-mk=sort]")?.focus({preventScroll:true});return}
    if(!x)return;
    if(a==="move")move(x.id,+b.dataset.d);
    else if(a==="off")toggle(x);
    else if(a==="see")x.k==="lib"?lwLib.open(x.ref):(go({page:"templates",from:"tomake"}),lwTemplates.show(x.s));
    else if(a==="done"){put(list().filter(y=>y!==x),[{...x,done:today()},...made()]);toast(`${x.name} made`)}
    else if(a==="back"){const{done,...y}=x;if(find(y)){toast("That's already on your list");return}put([...list(),y],made().filter(z=>z!==x))}});
  return{el,paint,toggle,has:x=>!!find(x),setOrder};
})();
