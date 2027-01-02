"use strict";
/* The Templates tab: leather patterns drawn to size and saved as SVG for LightBurn.
   CORE works out the pieces and holes; everything below it is the screen. It lives in its own box (a shadow root), so its styles and
   names can't clash with the orders pages. app.js calls lwTemplates.open(). */
(() => {
/*CORE*/
const BASE={kind:'fold',n:2,ks:[3,3],id:-1,cin:-1,hid:false,drop:5,gOpen:16,idB:9,port:false,back:'cash',note:'£20',upright:false,coin:false,coinH:60,popper:4,cardW:85.6,cardH:54,itemW:88,itemH:125,sleeve:55,ease:4,top:4,step:10,expose:14,tee:true,notch:false,pitch:5,off:3,hole:1,r:4,ts:1.5,tl:1.2,tp:1,autoGap:true,gap:12,bedW:300,bedH:400,all:false,pk:0,pkb:false,bw:240,bh:170,bd:60,br:25,flap:false,flapC:60,close:true,zip:false,strap:'none',strapW:20,strapL:1200,ipk:false,opk:false,form:'',hdl:false,pens:1,penD:13,penL:145,potS:80,potH:100,clip:false,barL:75,zipr:false,grom:8,minH:0,tcoin:false,cslots:0,thand:false,pport:false,toolL:102,toolW:31,toolT:18,torchD:20,fix:'loop',beltW:40,clipS:19,nose:false,flapS:'curve',clearw:true,soft:false,lace:5,ring:48,endS:'point',mkL:150,mkW:35,tas:5,tieL:100,tieW:25,tieF:'stud',keyL:65,keyW:45,keyT:14,loopW:20,loopL:100,motW:40,motL:95,orgW:24,orgK:62,ccN:10,caseW:68,caseH:115,hookS:50,pkW:45,pkH:85,pkT:16,wrL:160,wrW:14,sqL:80,sqW:15,sqH:62,lugW:20,wtap:2,wsz:'M',wL:115,wS:75,wN:260,wnh:7,wsp:7,wcase:40,wl2l:48};
const COINS=['bifold','vbifold','slim','ziparound','lpurse','zlong','ziptravel']; // styles that can have a coin pocket inside
const CATS=[['wallet','Wallets','Bifolds, trifolds, card holders, zip-around, money clip and trucker'],['passport','Passport holders','Passports, travel cards and documents'],['purse','Purses','Matinee, zip-around, card, envelope and coin purses'],['bag','Bags','Totes, crossbody, satchel, shoulder, bucket and more'],['dopp','Dopp kits','Wash bags: box, barrel, boxed corner and hanging roll'],['pen','Pen holders','Pen sleeves, cases, rolls, desk pots and pencil cases'],['eye','Sunglasses cases','Wrap-round cases, a flap pouch and a slip-in sleeve'],['tool','Tool holsters','Multitool, knife, sideways and four-pouch'],['badge','ID holders','Lanyard holders and a fold-over ID wallet'],['small','Small goods','Bookmarks, cable tidies and key holders'],['watch','Watch straps','Classic, straight, racing, single layer, one-piece and bund']];
const BAG={kind:'bag',note:'none',off:4,hole:1.2,ts:2,tp:1.2};
const PRESETS=[ // id, name, settings, most pockets on one panel
['bifold','Bifold',{},5,'wallet'],
['vbifold','Vertical bifold',{port:true,step:6,top:2},5,'wallet'],
['trifold','Vertical trifold',{n:3,ks:[3,3,3],port:true,step:6,top:2,coin:true},5,'wallet'],
['holder','Card holder',{kind:'holder',ks:[2,2],note:'none',notch:true},4,'wallet'],
['cardcase','Case card holder',{kind:'acc',form:'sleeve',note:'none',ts:1.4,pitch:5,off:4,hole:1.5,ccN:10},0,'wallet'],
['long','Long wallet',{ks:[4,4],upright:true,note:'£50',minH:180},8,'wallet'],
['slim','Slim bifold',{ks:[2,2],ts:1.2,tl:.8,tp:.8},5,'wallet'],
['stepped','Stepped bifold',{kind:'step',hid:true,pitch:5,off:3,hole:1.2,step:10,ease:10,ts:1.2,tl:1,tp:1},4,'wallet'],
['clip','Money clip bifold',{ks:[2,2],back:'lined',note:'none',clip:true},4,'wallet'],
['snapcard','Snap card wallet',{kind:'mini',form:'flap',note:'none',pk:1,pkb:true,step:12},0,'wallet'],
['ziparound','Zip-around wallet',{zipr:true,cin:1,drop:0,top:0},5,'wallet'],
['trucker','Trucker wallet',{kind:'mini',form:'truck',note:'£50',pk:3,ts:2,tl:1.4,r:8},0,'wallet'],
['passport','Two sleeves',{kind:'passport',note:'none',r:5,ease:8},0,'passport'],
['passcard','With card pockets',{kind:'passport',note:'none',r:5,ease:8,pk:3},0,'passport'],
['passslant','Slanted card pocket',{kind:'passport',form:'slant',note:'none',pitch:4,off:3,hole:1.2,r:8,ease:4,sleeve:36,tp:1.5},0,'passport'],
['travel','Travel document wallet',{kind:'passport',note:'none',r:5,ease:8,itemW:108,itemH:212,sleeve:95,pk:3,pkb:true},0,'passport'],
['ziptravel','Zip travel wallet',{ks:[3,3],upright:true,note:'£50',minH:200,zipr:true,drop:0,top:0,hid:true,pport:true},8,'passport'],
['lpurse','Long card purse',{ks:[4,4],upright:true,note:'£50',cin:1,minH:190},8,'purse'],
['matinee','Matinee purse',{kind:'mini',form:'truck',note:'£50',pk:3,tcoin:true,grom:0,ts:1.5,tl:1,tp:.8,r:8},0,'purse'],
['zlong','Zip-around purse',{ks:[4,4],upright:true,note:'£50',minH:170,zipr:true,drop:0,top:0,cin:1},8,'purse'],
['zipcard','Zip card purse',{...BAG,bw:108,bh:90,bd:0,br:9,zip:true,cslots:3,ts:1.4,tp:1},0,'purse'],
['envelope','Envelope purse',{...BAG,bw:200,bh:110,bd:20,br:12,flap:true,strapW:12,flapC:65,ts:1.6},0,'purse'],
['zip','Zip purse',{...BAG,bw:200,bh:115,bd:0,br:12,zip:true,ts:1.6},0,'purse'],
['coinp','Flap coin purse',{...BAG,bw:105,bh:80,bd:20,br:15,flap:true,strapW:12,flapC:60,ts:1.6},0,'purse'],
['squeeze','Squeeze coin purse',{kind:'acc',form:'squeeze',note:'none',ts:1.2,pitch:4,off:3,hole:1},0,'purse'],
['tote','Tote bag',{...BAG,bw:320,bh:300,bd:120,br:25,strap:'handles',strapW:25,strapL:720,ipk:true},0,'bag'],
['cross','Crossbody flap bag',{...BAG,flap:true,strap:'cross',ipk:true},0,'bag'],
['phone','Phone bag',{...BAG,bw:115,bh:190,bd:28,br:18,flap:true,flapC:35,strap:'cross',strapW:12},0,'bag'],
['clutch','Clutch bag',{...BAG,bw:270,bh:165,bd:30,br:15,flap:true,flapC:75,ipk:true},0,'bag'],
['satchel','Satchel',{...BAG,bw:275,bh:195,bd:85,br:20,flap:true,flapC:75,strap:'cross',thand:true,ipk:true},0,'bag'],
['shoulder','Shoulder bag',{...BAG,bw:260,bh:150,bd:65,br:30,flap:true,flapC:65,strap:'cross',strapL:650,ipk:true},0,'bag'],
['laced','Half-moon laced bag',{...BAG,kind:'lace',hole:1.5,bw:230,bh:185,bd:60,flapC:61,strapW:25,strapL:1420},0,'bag'],
['bucket','Bucket bag',{...BAG,kind:'bucket',bh:240,bd:180,strapW:20,strapL:1100},0,'bag'],
['dbox','Box dopp kit',{...BAG,kind:'dopp',form:'wrap',bw:240,bh:130,bd:110,br:28,ts:1.8,hdl:true,strapW:20},0,'dopp'],
['dbarrel','Barrel dopp kit',{...BAG,kind:'dopp',form:'barrel',bw:230,bh:130,bd:130,ts:1.8,hdl:true,strapW:20},0,'dopp'],
['dcorner','Boxed corner dopp kit',{...BAG,kind:'dopp',form:'corner',bw:240,bh:105,bd:100,ts:1.6},0,'dopp'],
['droll','Hanging wash roll',{...BAG,kind:'roll',bw:255,bh:490,ts:1.6,strapW:15,strapL:600,grom:10},0,'dopp'],
['psleeve','Pen sleeve',{kind:'pen',form:'sleeve',note:'none',pens:1,ts:1.5},0,'pen'],
['pcase','Flap pen case',{kind:'pen',form:'sleeve',note:'none',pens:3,flap:true,ts:1.5},0,'pen'],
['proll','Pen roll',{kind:'pen',form:'roll',note:'none',pens:6,ts:1.4,strapW:8,strapL:500},0,'pen'],
['ppot','Desk pen pot',{kind:'pen',form:'pot',note:'none',ts:2.4},0,'pen'],
['pround','Round pencil case',{...BAG,kind:'dopp',form:'barrel',bw:200,bh:60,bd:60,ts:1.4,hdl:false},0,'pen'],
['ecase','Curved flap case',{...BAG,kind:'eye',form:'case',bw:180,bh:73,bd:50,flapC:60,nose:true,flap:true},0,'eye'],
['epoint','Pointed flap case',{...BAG,kind:'eye',form:'case',bw:180,bh:73,bd:50,flapC:62,nose:true,flap:true,flapS:'point'},0,'eye'],
['esleeve','Slip-in sleeve',{...BAG,kind:'eye',form:'sleeve',bw:180,bh:88},0,'eye'],
['epouch','Upright flap pouch',{...BAG,kind:'tool',form:'single',flap:true,fix:'none',ts:1.6,toolL:150,toolW:50,toolT:40,soft:true},0,'eye'],
['tmulti','Multitool holster',{...BAG,kind:'tool',form:'single',flap:true},0,'tool'],
['tknife','Open-top knife holster',{...BAG,kind:'tool',form:'single',toolL:115,toolW:32,toolT:14},0,'tool'],
['tside','Sideways belt holster',{...BAG,kind:'tool',form:'side',toolL:115,toolW:32,toolT:14},0,'tool'],
['tedc','Four-pouch holster',{...BAG,kind:'tool',form:'edc',ts:1.6,toolL:115,toolW:30,toolT:13,fix:'clip'},0,'tool'],
['bup','Upright ID holder',{...BAG,kind:'badge',port:true,off:3.5,ts:1.6,idB:8,notch:true,grom:5,strapW:8,strapL:900},0,'badge'],
['bland','Landscape ID holder',{...BAG,kind:'badge',off:3.5,ts:1.6,idB:8,notch:true,grom:5,strapW:8,strapL:900},0,'badge'],
['bcard','ID holder with card pockets',{...BAG,kind:'badge',port:true,off:3.5,ts:1.4,tp:1,idB:8,notch:false,pk:2,grom:5,strapW:8,strapL:900},0,'badge'],
['bfold','Fold-over ID wallet',{ks:[2,2],back:'lined',note:'none',id:1},5,'badge'],
['bmark','Leather bookmark',{kind:'acc',form:'mark',note:'none',ts:1.2},0,'small'],
['cable','Cable tidy',{kind:'acc',form:'cable',note:'none',ts:2},0,'small'],
['keywrap','Key wrap',{kind:'acc',form:'key',note:'none',ts:1.8},0,'small'],
['keyloop','Loop key fob',{kind:'acc',form:'loop',note:'none',ts:2.5},0,'small'],
['keymotel','Motel key fob',{kind:'acc',form:'motel',note:'none',ts:1.6,pitch:3.85,off:3},0,'small'],
['keyorg','Key organiser',{kind:'acc',form:'org',note:'none',ts:2.5},0,'small'],
['keycase','Six-hook key case',{kind:'acc',form:'case',note:'none',ts:1.8},0,'small'],
['keypouch','Car key pouch',{kind:'acc',form:'pouch',note:'none',ts:1.4,pitch:3.85,off:3},0,'small'],
['keywrist','Wrist key strap',{kind:'acc',form:'wrist',note:'none',ts:2.2},0,'small'],
['wclassic','Classic tapered',{kind:'watch',form:'two',note:'none',ts:1.2,tl:1,pitch:3,off:2.5,hole:.8},0,'watch'],
['wstraight','Straight',{kind:'watch',form:'two',note:'none',ts:1.2,tl:1,pitch:3,off:2.5,hole:.8,wtap:0,endS:'round'},0,'watch'],
['wrally','Racing, three holes',{kind:'watch',form:'rally',note:'none',ts:1.2,tl:1,pitch:3,off:2.5,hole:.8,wnh:5},0,'watch'],
['wplain','Single layer',{kind:'watch',form:'plain',note:'none',ts:1.8,pitch:3,off:2.5,hole:.8},0,'watch'],
['wpass','One-piece pass-through',{kind:'watch',form:'pass',note:'none',ts:1.5,pitch:3,off:2.5,hole:.8,wtap:0,wnh:10},0,'watch'],
['wbund','Bund with pad',{kind:'watch',form:'bund',note:'none',ts:1.2,tl:1,pitch:3,off:2.5,hole:.8},0,'watch']];
const NOTES={none:null,'£20':[139,73],'£50':[146,77],'€50':[140,77],'€100':[147,77],'US $':[156,66.3]};
const R=v=>Math.round(v*100)/100;
// outline: clockwise points, y down. r = fillet, arc = reach this point along an arc of that radius
function outline(v){const c=[],n=v.length;v.forEach((p,i)=>{const a=v[(i+n-1)%n],b=v[(i+1)%n];
 if(p.arc){c.push(['A',p.arc,p.sw||0,p.x,p.y]);return}
 if(p.r){const u=(q)=>{const l=Math.hypot(q.x-p.x,q.y-p.y);return[(q.x-p.x)/l,(q.y-p.y)/l]},s=u(a),e=u(b);
  c.push([i?'L':'M',p.x+s[0]*p.r,p.y+s[1]*p.r],['A',p.r,(-s[0]*e[1]+s[1]*e[0])>0?1:0,p.x+e[0]*p.r,p.y+e[1]*p.r])}
 else c.push([i?'L':'M',p.x,p.y])});return c}
const dOf=(c,f=(x,y)=>[x,y])=>c.map(q=>{if(q[0]=='A'){const[x,y]=f(q[3],q[4]);return`A${R(q[1])} ${R(q[1])} 0 0 ${q[2]} ${R(x)} ${R(y)}`}const[x,y]=f(q[1],q[2]);return q[0]+R(x)+' '+R(y)}).join('')+'Z';
const box=(w,h,tl=0,tr=0,br=0,bl=0)=>[{x:0,y:0,r:tl},{x:w,y:0,r:tr},{x:w,y:h,r:br},{x:0,y:h,r:bl}];
function withNotch(v,w,on,depth){if(!on)return v;const a=11,d=Math.max(2,depth),rad=(a*a+d*d)/(2*d);
 return[v[0],{x:w/2-a,y:0},{x:w/2+a,y:0,arc:rad},...v.slice(1)]}
function build(s){
 if(s.kind=='bag')return buildBag(s);
 if(s.kind=='dopp')return buildDopp(s);
 if(s.kind=='bucket')return buildBucket(s);
 if(s.kind=='lace')return buildLaced(s);
 if(s.kind=='roll')return buildRoll(s);
 if(s.kind=='pen')return buildPen(s);
 if(s.kind=='mini')return buildMini(s);
 if(s.kind=='eye')return buildEye(s);
 if(s.kind=='tool')return buildTool(s);
 if(s.kind=='badge')return buildBadge(s);
 if(s.kind=='acc')return buildAcc(s);
 if(s.kind=='watch')return buildWatch(s);
 if(s.form=='slant')return buildSlant(s);
 if(s.kind=='step')return buildStep(s);
 const o=s.off,p=s.pitch,up=v=>Math.ceil((v-2*o)/p-1e-6)*p+2*o,W=[],P0=[],E=(a,b)=>{const r=[];for(let i=a;i<=b+1e-6;i+=p)r.push(R(i));return r};
 const pieces=[],cards=[],checks=[],r=s.r,q=r>o?r-(r-o)/Math.SQRT2:o;
 const add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra});
 const say=(ok,t)=>checks.push([ok,t]);
 // pull a corner hole in when the corner is rounded
 const fix=(x,y,w,h,c)=>{for(const[cx,cy,on]of[[0,0,c[0]],[w,0,c[1]],[w,h,c[2]],[0,h,c[3]]])if(on&&Math.abs(Math.abs(x-cx)-o)<.01&&Math.abs(Math.abs(y-cy)-o)<.01)return[cx?w-q:q,cy?h-q:q];return[x,y]};
 const H_=(x,y,d)=>({x:R(x),y:R(y),d});
 if(s.kind=='passport'){
  const P=s.itemW+3+o,H=up(s.itemH+s.ease+2*o),g=pieces.gap=s.autoGap?10:s.gap,TW=2*P+g,sw=up(s.pk?Math.max(s.sleeve,s.cardH+s.ease+2*o):s.sleeve),xs=E(o,sw-o),ys=E(o,H-o),hs=[];
  for(const y of ys)hs.push(H_(...fix(o,y,sw,H,[1,0,0,1]),'v'));
  for(const x of xs.slice(1))hs.push(H_(x,o,'h'),H_(x,H-o,'h'));
  add('Outer',TW,H,box(TW,H,r,r,r,r),[...hs,...hs.map(h=>({...h,x:R(TW-h.x)}))],{places:[[0,0]],z:0,lx:P-14,marks:[P,P+g].map(x=>[x,0,x,H])});
  const step=Math.max(p,Math.round(s.step/p)*p),d=s.cardW-s.expose;let extra=0;
  for(const j of[0,1]){const k=s.pk&&(j||s.pkb)?s.pk:0,m=a=>j?a:a.map(h=>({...h,x:R(sw-h.x)})),X=j?TW-sw:0,sl=hs.map(h=>({...h,x:R(sw-h.x)})); // worked out for the right side, mirrored for the left
   const ph=d+o,ins=o+4,wing=Math.min(step+8,d);
   for(let i=1;i<=k;i++){const f=o+(i-1)*step,py=H-(f+d),tee=s.tee&&i>1,a=[],vis=tee?wing:ph;
    for(const y of ys){const yy=H-y-py;if(yy<1.5||yy>vis-1.5)continue;if(i==1&&Math.abs(yy-(ph-o))<.01)continue;a.push(H_(o,yy,'v'),H_(sw-o,yy,'v'))}
    if(i==1)for(const x of xs){const e=fix(x,H-o,sw,H,[0,1,1,0]);a.push(H_(e[0],e[1]-py,'h'))}
    else for(const x of xs)if(x>=ins+1.5&&x<=sw-ins-1.5){a.push(H_(x,ph-o,'h'));sl.push(H_(x,H-f,'h'));extra+=p}
    for(const h of a){const y=R(h.y+py);if(h.x==R(o)&&!sl.some(q=>Math.hypot(q.x-h.x,q.y-y)<.1)){sl.push(H_(o,y,'v'));extra+=p}}
    const v=tee?[{x:0,y:0},{x:sw,y:0},{x:sw,y:wing},{x:sw-ins,y:wing},{x:sw-ins,y:ph},{x:ins,y:ph},{x:ins,y:wing},{x:0,y:wing}]:box(sw,ph,0,0,i==1&&j?r:0,i==1&&!j?r:0);
    add(i==1?'Front pocket':tee?'T pocket':'Pocket',sw,ph,v,m(a),{places:[[X,R(py)]],z:5+(k-i)*2});cards.push({x:X+(sw-s.cardH)/2,y:H-f-s.cardW,w:s.cardH,h:s.cardW,z:4+(k-i)*2,i,j})}
   add('Inner sleeve',sw,H,box(sw,H,j?0:r,j?r:0,j?r:0,j?0:r),m(sl),{places:[[X,0]],z:3})}
  if(s.pk){const fit=o+(s.pk-1)*step+s.cardW;say(fit<=H-3,`${s.pk} card pocket${s.pk>1?'s':''} on ${s.pkb?'each sleeve':'the right sleeve'}, cards standing upright`);say(true,'Sew the card pockets to the sleeve first. Leave the sleeve open on the side by the fold so the cover slides in')}
  say(P-sw>=8,`Sleeves cover ${R(sw)} mm of each ${R(P)} mm side`);
  return finish(pieces,cards,checks,s,{P,H,TW,LW:TW,closed:[P+g/2,H,2*(s.ts+s.tp)],seam:hs.length*p*2+extra,off0:0})}
 const cw=s.port?s.cardH:s.cardW,ch=s.port?s.cardW:s.cardH,step=Math.max(p,Math.round(s.step/p)*p),d=ch-s.expose,holder=s.kind=='holder',n=holder?2:s.n,ks=s.ks.map((q,j)=>j==s.id||j==s.cin?0:q),k=Math.max(...ks),hasC=s.cin>=0&&s.cin<n,hasId=s.id>=0&&s.id<n,idH=o+2*step+d,cinH=o+(k-1)*step+d,cinB=p*Math.ceil((o+2)/p-1e-6); // coin pouch is level with the stack opposite; cinB lifts it clear of the bottom seam
 // how many pockets and cards really lie on top of each other at the thickest point
 const lay=q=>Math.min(q,Math.ceil((d+o)/step-1e-6))*s.tp+.8*Math.min(q,Math.ceil(ch/step-1e-6));
 const stack=Math.max(s.tl+lay(k),hasC?s.tl+2*s.tp+3:0)+(s.hid&&!holder?s.tp+.8:0)+(s.clip?4:0),shrink=R(Math.round(Math.PI*(s.ts+s.tl))/2);
 const gaps=holder?[0]:Array.from({length:n-1},(_,i)=>s.autoGap?Math.ceil((2+i)*stack):s.gap+Math.ceil(i*stack));
 pieces.gap=gaps[0];const lg=gaps.map(g=>holder?16:Math.max(2,g-shrink)),sum=a=>a.reduce((x,y)=>x+y,0);
 // size panels from the smallest fold gap, so the width stays the same however many pockets there are
 const s1=s.tl+s.tp+.8,slim=lg.map((g,i)=>s.autoGap?Math.min(g,Math.max(2,Math.ceil((2+i)*s1)-shrink)):g);
 let nt=!holder&&s.back=='cash'?NOTES[s.note]:null;if(nt&&s.upright)nt=[nt[1],nt[0]];
 const cardP=up(cw+s.ease+2*o),P=nt?Math.max(cardP,up((nt[0]+6+2*o-sum(slim))/n)):cardP;
 // the front of the cash pocket (lining and backing) stops short of the outer by whole stitches
 const dr=!holder&&s.back=='cash'?Math.round(s.drop/p)*p:0,frontTop=Math.max(o+(k-1)*step+d,hasId?idH:0);
 const H=up(Math.max(!holder?s.minH:0,s.clip?s.barL+2*o+8:0,!holder?frontTop+dr+(s.hid?2*o+1:2):0,o+(k-1)*step+ch+s.top+dr,nt?nt[1]+o+5:0,hasId?idH+s.top:0));
 const LH=R(H-dr),ys=E(o,H-o),LX=[],SX=[];
 // on a trifold the first panel folds in under the last, so it is cut 2 mm narrower. Its holes close up slightly to match
 const tuck=!holder&&n==3&&P-2-2*o-cw>=2?2:0,PW=Array.from({length:n},(_,j)=>j?P:P-tuck),XS=PW.map(w=>E(o,P-o).map(x=>R(o+(x-o)*(w-2*o)/(P-2*o))));
 for(let j=0,a=0,b=0;j<n;j++){LX.push(R(a));SX.push(R(b));a+=PW[j]+(lg[j]||0);b+=PW[j]+(gaps[j]||0)}
 const LW=LX[n-1]+P,TW=holder?LW:SX[n-1]+P;
 const lh=[],sh=[],lm=[];let seam=0;
 // folded side piece: one long edge sews to the pocket front, the other to the leather behind, and the bottom goes in the bottom seam
 const leg=o+s.gOpen/2,side=(name,h,vy,hx,round)=>{const w=2*leg,hs=[],put=(x,y,dir)=>{const e=fix(x,y,w,h,[0,0,round,round]);hs.push(H_(e[0],e[1],dir),H_(w-e[0],e[1],dir))};
  for(const y of vy)put(o,y,'v');for(const x of hx)if(x<=leg-1.5)put(x,h-o,'h');
  add(name,w,h,box(w,h,0,0,round?r:0,round?r:0),hs,{places:[],side:1,marks:[[leg,0,leg,h]],vert:1});seam+=vy.length*p};
 for(let j=0;j<n;j++){
  const P=PW[j],xs=XS[j],L=holder||j==0,Rr=holder||j==n-1,hb=s.hid&&!holder&&(L||Rr),bk=[],onto=q=>hb?bk.push({...q,x:R(q.x-LX[j])}):lh.push(q),cn=[L,Rr,Rr,L],topP=j==s.id?idH:j==s.cin?-1:ks[j]?o+(ks[j]-1)*step+d:-1,put=(x,y,dir,thru)=>{const f=fix(x,y,P,H,cn);const h=[f[0],f[1]];if(holder)lh.push({j,...H_(...h,dir)});else{const u=H-y;if(u<=LH-o+.01){if(hb)bk.push(H_(h[0],h[1],dir));if(thru||!hb)lh.push(H_(LX[j]+h[0],h[1],dir))}if(thru&&u<=LH-o+(dr?p:0)+.01)sh.push(H_(SX[j]+h[0],h[1],dir))}seam+=p};
  for(const x of xs)put(x,H-o,'h',1);
  for(const y of ys.slice(1)){ // y measured up from the base
   const inPocket=y<=topP-1.5;
   if(L||inPocket)put(o,H-y,'v',L);
   if(Rr||inPocket)put(P-o,H-y,'v',Rr)}
  if(!holder&&s.back=='lined')for(const x of xs)if(!((L&&x==xs[0])||(Rr&&x==xs[xs.length-1])))put(x,o,'h',1);
  if(hb&&s.back=='cash')for(const x of xs)if(!((L&&x==xs[0])||(Rr&&x==xs[xs.length-1]))){bk.push(H_(x,dr+o,'h'));lh.push(H_(LX[j]+x,dr+o,'h'));seam+=p}
  const ins=o+4,wing=Math.min(step+8,d),fl=xs.filter(x=>x>=ins+1.5&&x<=P-ins-1.5);
  for(let i=1;i<=ks[j];i++){
   const f=o+(i-1)*step,ph=d+o,py=H-(f+d),hs=[],tee=s.tee&&i>1;
   const vis=tee?wing:ph;
   for(const y of ys){const yy=H-y-py;if(yy<1.5||yy>vis-1.5)continue;if(i==1&&Math.abs(yy-(ph-o))<.01)continue;hs.push(H_(o,yy,'v'),H_(P-o,yy,'v'))}
   if(i==1)for(const x of xs){const e=fix(x,H-o,P,H,cn);hs.push(H_(e[0],e[1]-py,'h'))}
   else{for(const x of fl){hs.push(H_(x,ph-o,'h'));const h=H_(x,H-f,'h');if(holder)lh.push({j,...h});else onto(H_(LX[j]+x,H-f,'h'));seam+=p}}
   let v=tee?[{x:0,y:0},{x:P,y:0},{x:P,y:wing},{x:P-ins,y:wing},{x:P-ins,y:ph},{x:ins,y:ph},{x:ins,y:wing},{x:0,y:wing}]:box(P,ph,0,0,i==1&&Rr?r:0,i==1&&L?r:0);
   add(i==1?'Front pocket':tee?'T pocket':'Pocket',P,ph,withNotch(v,P,s.notch,Math.min(6,step-2)),hs,{places:[[LX[j],py]],z:3+(k-i)*2,ly:s.notch?14:9});
   cards.push({x:LX[j]+(P-cw)/2,y:H-f-ch,w:cw,h:ch,z:2+(k-i)*2,i,j})}
  if(j==s.cin){ // coin pouch: 90% of the panel wide, level with the stack, lid over 60% of it with a shallow curve
   const inx=p*Math.max(Math.ceil((o+2)/p-1e-6),Math.round(.05*P/p)),w=R(P-2*inx),h=R(cinH-cinB),fh=R(h-o-6),lid=R(.6*h),dip=R(.05*h),X=LX[j]+inx,top=H-cinH;
   const cx=E(o,w-o),up=E(o,h).slice(1),vy=up.filter(y=>y<=fh-1.5).map(y=>fh-y),popY=Math.max(lid-11,o+14),sew=(g,x0,y0,keep=()=>1)=>{ // sides and bottom of the pouch, on whatever it is sewn to
     for(const x of cx)g(H_(x0+x,y0-o,'h'));for(const y of vy)if(keep(fh-y))g(H_(x0+o,y0-fh+y,'v')),g(H_(x0+w-o,y0-fh+y,'v'))};
   const front=[];sew(q=>front.push(q),0,fh);
   add('Inner coin pocket',w,fh,box(w,fh),[...front,H_(w/2,popY-(h-fh),'pop')],{places:[[X,H-cinB-fh]],z:7,ly:fh-9,folds:[leg,w-leg]});
   for(const _ of[0,1])side('Inner coin side',fh,vy,cx,0);
   add('Coin lid',w,lid,[{x:0,y:0},{x:w,y:0},{x:w,y:lid-dip},{x:0,y:lid-dip,arc:(w*w/4+dip*dip)/(2*dip),sw:1}],[...cx.map(x=>H_(x,o,'h')),H_(w/2,popY,'pop')],{places:[[X,top]],z:8,...(lid<30?{lx:w/4}:{ly:10})});
   seam+=cx.length*p;
   sew(onto,X,H-cinB);for(const x of cx)onto(H_(X+x,top+o,'h'));
   say(true,`Coin pocket is ${w} × ${h} mm with a ${lid} mm lid the same width, level with the card pockets opposite`);
   say(true,`Coin pocket opens about ${R(s.gOpen)} mm at the top. Skive the bottom ends of the side pieces`)}
  if(j==s.id){ // clear ID window: leather frame, clear sheet behind it, both caught in the same seam
   const hs=[],ww=Math.min(P-2*s.idB,cw-4),wh=Math.min(idH-2*s.idB,o+ch-2-s.idB),wx=(P-ww)/2,wy=idH-s.idB-wh,t=o>=3?1:0;
   for(const y of ys.slice(1))if(idH-y>1.5)for(const x of[o,P-o]){const e=fix(x,H-y,P,H,cn);hs.push(H_(e[0],e[1]-H+idH,'v'))}
   for(const x of xs){const e=fix(x,H-o,P,H,cn);hs.push(H_(e[0],e[1]-H+idH,'h'))}
   const place=[[LX[j],H-idH]],br=Rr?r:0,bl=L?r:0;
   add('ID frame',P,idH,box(P,idH,0,0,br,bl),hs,{places:place,z:5,ly:5.5,cuts:[outline(box(ww,wh,3,3,3,3)).map(q=>q[0]=='A'?['A',q[1],q[2],q[3]+wx,q[4]+wy]:[q[0],q[1]+wx,q[2]+wy])]});
   add('Clear window',P-2*t,idH-t,box(P-2*t,idH-t,0,0,br,bl),hs.map(h=>({...h,x:R(h.x-t)})),{places:[[LX[j]+t,H-idH]],z:4,clear:1,ly:14});
   cards.push({x:LX[j]+(P-cw)/2,y:H-o-ch,w:cw,h:ch,z:3,i:0,j,idc:1});
   say(ww>=30&&wh>=20,`ID side is ${R(idH)} mm tall, the same as a 3 pocket stack. Window opening ${R(ww)} × ${R(wh)} mm`);
   if(idH-o-ch>8)say(true,`The ID sits ${R(idH-o-ch)} mm below the top edge, so push it up through the window to get it out`);
   say(true,'Cut the clear sheet by hand round its template. Never laser PVC: the fumes are toxic and damage the machine')}
  if(hb)add('Backing piece',P,LH,box(P,LH,L&&!dr?r:0,Rr&&!dr?r:0,Rr?r:0,L?r:0),bk.map(h=>({...h,y:R(h.y-dr)})),{places:[[LX[j],R(dr)]],z:1.5,hp:L?1:-1});
  if(holder)add('Back panel',P,H,withNotch(box(P,H,r,r,r,r),P,s.notch,6),lh.filter(h=>h.j==j),{places:[[LX[j],0]],z:1,ly:s.notch?14:9});
 }
  const late=()=>{if(!holder){const need=Math.ceil(2*stack);say(gaps[0]>=need,`Fold gap ${gaps.map(R).join(' and ')} mm; full of cards it needs about ${need} mm`)}
 say(P-2*o-cw>=2,`Pockets are ${R(P-2*o)} mm between stitch lines for a ${cw} mm wide card`);
 say(s.expose>=8&&d>25,`Each card shows ${R(s.expose)} mm above its pocket`);
 if(s.hid&&!holder){say(P-o>=cw&&LH-2*o>=ch+3,`Hidden pocket: opens ${R(LH-2*o)} mm tall at the centre and is ${R(P-o)} mm deep, for a ${cw} × ${ch} mm card`);
  say(true,`Sew the ${hasC?'pockets and coin pocket':'pockets'} to the backing pieces first. Then sew each backing piece to the lining along the top, bottom and outside edge, leaving the side by the fold open`)}
 if(s.pport){const ok=s.hid&&P-o>=91&&LH-2*o>=128;say(ok,ok?`A passport slides into the hidden pocket from the centre: ${R(P-o)} mm deep and ${R(LH-2*o)} mm tall`:'Turn hidden pockets on. That is where the passport goes')}
 if(nt){say(true,`${s.note} notes fit: ${R(LW-2*o)} × ${R(H-o)} mm inside the cash pocket`);if(P>cardP)say(true,`Panels widened ${R(P-cardP)} mm so notes fit without folding`)}
 if(tuck)say(true,`The left panel folds in first, so it and its pockets are ${R(P-tuck)} mm wide, ${tuck} mm narrower than the others`);
 if(step!=s.step)say(true,`Pocket step rounded to ${step} mm so holes line up`);};
 if(!holder){
  let coin=null;
  if(s.coin&&!s.zipr){const cW=Math.floor((P-10-2*o)/p)*p+2*o,room=H-12-9-o,cH=Math.floor((Math.min(s.coinH,room)-2*o)/p)*p+2*o,j=n==3?1:n-1,by=Math.max(4,Math.round((H-cH-6-o)/2)),x0=SX[j]+(P-cW)/2,yt=H-by-cH;
   const cx=E(o,cW-o),cy=E(o,cH-o),h1=[];for(const y of cy.slice(1))h1.push(H_(o,cH-y,'v'),H_(cW-o,cH-y,'v'));for(const x of cx)h1.push(H_(x,cH-o,'h'));
   const pop=H_(cW/2,11,'pop'),fh=22+6+o,h2=cx.map(x=>H_(x,o,'h'));
   add('Coin pocket',cW,cH,box(cW,cH),[...h1,pop],{places:[[x0,yt]],z:21,out:1,ly:22,folds:[leg,cW-leg]});
   for(const _ of[0,1])side('Coin side',cH,cy.slice(1).map(y=>cH-y),cx,0);
   add('Coin flap',cW,fh,box(cW,fh,0,0,8,8),[...h2,H_(cW/2,fh-11,'pop')],{places:[[x0,yt-6-o]],z:22,out:1});
   for(const h of h1)sh.push(H_(x0+h.x,yt+h.y,h.d));for(const h of h2)sh.push(H_(x0+h.x,yt-6-o+h.y,h.d));seam+=(h1.length+h2.length)*p;
   say(cH>=40,`Coin pocket ${R(cW)} × ${R(cH)} mm. Stitch it to the outer before anything else`)}
  const cuts=[];if(s.clip){const cx=LX[1]-lg[0]/2;for(const y of[(H-s.barL)/2,(H+s.barL)/2])cuts.push(outline(box(7,3,1.4,1.4,1.4,1.4)).map(q=>q[0]=='A'?['A',q[1],q[2],q[3]+cx-3.5,q[4]+y-1.5]:[q[0],q[1]+cx-3.5,q[2]+y-1.5]));
   say(lg[0]>=9,`Two slots in the lining, ${s.barL} mm apart at the fold, for a spring clip bar. Check your bar against them before you cut`);say(true,'Slide the straight leg of the bar in behind the lining before you sew the last side')}
  add('Lining',LW,LH,box(LW,LH,dr?0:r,dr?0:r,r,r),lh.map(h=>({...h,y:R(h.y-dr)})),{places:[[0,R(dr)]],z:1,lx:P/2,...(cuts.length?{cuts}:{}),marks:LX.slice(1).flatMap((x,i)=>[[x-lg[i],0,x-lg[i],LH],[x,0,x,LH]])});
  if(dr)say(true,`Front of the cash pocket is ${R(dr)} mm lower than the outer`);
  if(s.zipr){ // the wallet sits inside a bigger shell, with a zip caught between the shell and its inside back
   const mg=8,zr=16,rho=zr-o,ZH=H+2*mg,IW=TW+2*mg,OW=R(IW+shrink),sd=ZH-2*zr,arc=Math.PI*rho/2,ring=w=>{const h=[],g=(gaps[0]+(w-IW))/2+8,at=u=>{const a=Math.abs(u),sg=Math.sign(u);let x,y,d='v';if(a<=sd/2){x=o;y=a}else if(a<=sd/2+arc){const q=(a-sd/2)/rho;x=zr-rho*Math.cos(q);y=sd/2+rho*Math.sin(q);d=q>.8?'h':'v'}else{x=zr+a-sd/2-arc;y=ZH/2-o;d='h'}return[x,ZH/2+sg*y,d]};
     for(let i=0;;i++){const[x,y,d]=at(i*p);if(x>w/2-g)break;for(const v of i?[y,ZH-y]:[y])h.push(H_(x,v,d),H_(w-x,v,d))}return h};
   const rg=ring(OW),rb=rg.map(h=>({...h,x:h.x>OW/2?R(h.x-(OW-IW)):h.x})),mk=(w,g)=>[[(w-g)/2,0,(w-g)/2,ZH],[(w+g)/2,0,(w+g)/2,ZH]];
   add('Inside back',IW,ZH,box(IW,ZH,zr,zr,zr,zr),[...rb,...sh.map(h=>({...h,x:R(h.x+mg),y:R(h.y+mg)}))],{places:[[-(TW-LW)/2-mg,-mg]],z:.5,lx:mg+P/2,ly:mg+16,marks:mk(IW,gaps[0])});
   add('Outer',OW,ZH,box(OW,ZH,zr,zr,zr,zr),rg,{places:[[-(TW-LW)/2-mg-(OW-IW)/2,-mg]],z:0,lx:mg+P/2,ly:mg+16,marks:mk(OW,gaps[0]+shrink)});
   seam+=rg.length*p;const zl=(rg.length/2-1)*p,zb=Math.ceil((zl+100)/10)*10; // one zip closes both halves, so its length is the stitching on one half, plus tails
   say(true,`The front of the cash pocket sits ${R(mg+dr)} mm below the edge, clear of the zip`);say(true,`Use a zip about ${zb} mm long and trim it. Each side of it is sewn for ${zl} mm round one half. Leave it unsewn either side of the fold`);say(true,'Sew the pockets and cash front to the inside back first. Then sandwich the zip tape between the inside back and the outer and sew all the way round');
   late();return finish(pieces,cards,checks,s,{P,H:ZH,TW:OW,LW:OW,oy:mg,closed:[OW/2,ZH,Math.max(n*stack+n*(s.ts+s.tl),12)],seam,off0:(TW-LW)/2+mg+(OW-IW)/2,zipLine:[OW,ZH,zr,gaps[0]+shrink+16]})}
  add('Outer',TW,H,box(TW,H,r,r,r,r),sh,{places:[[-(TW-LW)/2,0]],z:0,lx:P/2,marks:SX.slice(1).flatMap((x,i)=>[[x-gaps[i],0,x-gaps[i],H],[x,0,x,H]])});
 }
  late();
 return finish(pieces,cards,checks,s,{P,H,TW,LW,closed:[holder?P:P+sum(gaps)/2,H,ks.reduce((a,q,j)=>(j==s.id?s.tp+1.3:j==s.cin?2*s.tp+3:0)+(s.hid&&!holder&&(j==0||j==n-1)?s.tp+.8:0)+a+s.tl+lay(q)+(holder?0:s.ts),0)],seam,off0:holder?0:(TW-LW)/2});
}
// Passport cover with a tall front pocket: slanted top, slanted card slit, sewn on the outer edge and bottom only. A narrow back pocket is sewn on three sides.
// Stitches are spaced along the seam and follow the round corners. The outer is drawn grain side up, so the front cover is on the right.
function buildSlant(s){
 const{o,p,pieces,checks,H_,say}=kit(s),g=pieces.gap=s.autoGap?8:s.gap,P=s.itemW+3+o,TW=R(2*P+g),H=R(s.itemH+s.ease+2*o),fw=s.itemW-10,bw=s.sleeve,a=Math.max(s.r,o),q=a-o,arc=Math.PI*q/2,fall=fw*27/78,ft=R(H-13.5),fi=R(ft-fall);
 // points along the seam, worked out from the outer bottom corner with y up: down the outer edge, round the corner, along the bottom
 const walk=(L,n)=>Array.from({length:n+1},(_,i)=>{let d=i*p;for(const[l,f]of L){if(d<=l+1e-6)return f(d,l);d-=l}const[l,f]=L[L.length-1];return f(l,l)}),
  bend=(cy,a0)=>[arc,(d,l)=>{const t=a0+(l?d/l:0)*Math.PI/2;return[a-q*-Math.cos(t),cy+q*Math.sin(t),'v']}];
 const run=fw-o-a,nf=Math.floor((ft-o-1-a+arc+run)/p+1e-6),top=nf*p-arc-run+a,
  front=walk([[top-a,d=>[o,top-d,'v']],bend(a,Math.PI),[run,d=>[a+d,o,'h']]],nf);
 const side=H-2*a,nb=Math.floor((2*(bw-o-a)+2*arc+side)/p+1e-6),e=(nb*p-2*arc-side)/2,
  back=walk([[e,d=>[a+e-d,H-o,'h']],bend(H-a,Math.PI/2),[side,d=>[o,H-a-d,'v']],bend(a,Math.PI),[e,d=>[a+d,o,'h']]],nb);
 const put=(L,h,w)=>L.map(([x,y,d])=>H_(w?w-x:x,h-y,d)); // to y down, w mirrors it
 // card slit: a thin slot with a round end each side, so a knife or awl can follow it through the template
 const x1=(fw-s.cardH-6)/2,x2=x1+s.cardH+4,y1=s.cardW+o-2.6,y2=y1-(x2-x1)*fall/fw,A=[x1,ft-y1],B=[x2,ft-y2],t=Math.atan2(B[1]-A[1],B[0]-A[0]),w=Math.asin(.6/1.25),at=(c,u)=>[c[0]+1.25*Math.cos(t+u),c[1]+1.25*Math.sin(t+u)];
 const slit=[['M',...at(A,w)],['A',1.25,1,...at(A,Math.PI)],['A',1.25,1,...at(A,-w)],['L',...at(B,Math.PI+w)],['A',1.25,1,...at(B,0)],['A',1.25,1,...at(B,Math.PI-w)]];
 // where to press PASSPORT, 66 mm wide on a standard cover
 const z=Math.min(66,TW/2-24)/46,word=[...'PASSPORT'].flatMap((c,i)=>FONT[c].split('|').flatMap(l=>{const v=l.split(' ').map(k=>[R(TW*.75-23*z+i*6*z+k[0]*z),R(H*.28+(k[1]-3)*z)]);return v.slice(1).map((b,j)=>[...v[j],...b])}));
 const add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra});
 add('Outer',TW,H,box(TW,H,s.r,s.r,s.r,s.r),[...put(back,H),...put(front,H,TW)],{places:[[0,0]],z:0,lx:TW/4,ly:H/2,marks:[[R(TW/2),0,R(TW/2),H],...word]});
 const l=Math.hypot(fw,fall),n=s.r/Math.tan((Math.PI-Math.acos(fall/l))/2); // the slanted corner is wider than a right angle, so its curve starts nearer the point
 add('Front pocket',fw,ft,[{x:0,y:0},...(s.r?[{x:fw-n*fw/l,y:fall-n*fall/l},{x:fw,y:fall+n,arc:s.r,sw:1}]:[{x:fw,y:fall}]),{x:fw,y:ft},{x:0,y:ft,r:s.r}],put(front,ft),{places:[[0,R(H-ft)]],z:5,ly:ft-20,cuts:[slit]});
 add('Back pocket',bw,H,box(bw,H,0,s.r,s.r,0),put(back,H,bw),{places:[[R(TW-bw),0]],z:5,vert:true});
 const c1=x1+2,c2=c1+s.cardH,Y=H-ft,on=x=>ft-y1+(x-x1)*fall/fw,cards=[{z:6,i:3,j:0,x:0,y:0,d:`M${R(c1)} ${R(Y+on(c1))}V${R(H-o-1-s.cardW)}H${R(c2)}V${R(Y+on(c2))}Z`}];
 const okW=x1>=o+2,okH=fi-y2>=10&&ft-y1>=15&&fi>y1-(x2-x1)/2;
 say(okW&&okH,okW&&okH?'One card slot in the front pocket, with the card standing upright':'The front pocket is too small for the card slot. Make the passport size bigger');
 say(true,'The outer is drawn grain side up, with the front cover on the right. PASSPORT marks where the lettering goes');
 say(true,'Cut the slot in the front pocket before sewing: punch both ends, then one knife cut between them');
 say(P-bw>=8,`The back pocket covers ${R(bw)} mm of its ${R(P)} mm side`);
 const m=finish(pieces,cards,checks,s,{P,H,TW,LW:TW,closed:[TW/2,H,2*(s.ts+s.tp)],seam:(front.length+back.length)*p,off0:0});
 // the picture shows the inside, so the outer is turned over for it
 m.draw=dims=>flatView({...m,draw:null,pieces:m.pieces.map(k=>k.name!='Outer'?k:{...k,holes:k.holes.map(h=>({...h,x:R(TW-h.x)}))})},s,'in',dims);
 return m}
// Bifold with a step in the top edges: the pockets, their backing and the front of the cash pocket are all tall at the outside and lower by the fold.
// Everything is spaced along the seam: the round corners are sized to take whole stitches, and every pocket sits whole stitches below the one behind.
function buildStep(s){
 const{o,p,pieces,checks,H_,say}=kit(s),cards=[],k=Math.max(...s.ks),cw=s.cardW,ch=s.cardH,st=Math.max(p,Math.round(s.step/p)*p),h=Math.min(o,p-1); // h: from a pocket's top edge down to its first stitch
 const nc=Math.max(1,Math.round(12/p)),q=2*nc*p/Math.PI,r=q+o,n=Math.ceil((cw+s.ease-q)/p-1e-6),W=o+n*p+r; // r: corner radius that takes nc stitches
 // height: room for the back card under the low part of the top edge, which drops about 12 mm
 const dropOf=H=>H-2*o-Math.round((H-2*o-12)/p)*p;let ny=1;while(2*r+ny*p-o-(k-1)*st-ch-dropOf(2*r+ny*p)<.9||2*r+ny*p-o<NOTES['£20'][1]+2)ny++;
 const H=2*r+ny*p,D=dropOf(H),dx=nc*p,na=Math.floor((n*p-dx)/2/p+1e-6),xa=r+na*p,xb=xa+dx,ns=Math.max(1,Math.round(Math.hypot(dx,D)/p));
 // the step on a cut edge that is `fall` lower by the fold, with 3 mm rounding on both bends
 const step=(y,fall)=>{const a=Math.atan2(fall,dx),t=3*Math.tan(a/2),e=o*Math.tan(Math.atan2(D,dx)/2),A=xa+e,B=xb+e,c=t*Math.cos(a),f=t*Math.sin(a);return[{x:A-t,y},{x:A+c,y:y+f,arc:3,sw:1},{x:B-c,y:y+fall-f},{x:B+t,y:y+fall,arc:3}]};
 const run=(m,f)=>Array.from({length:m},(_,i)=>f(i)),turn=(cy,up)=>run(nc-1,i=>{const a=(i+1)*Math.PI/2/nc;return up?[r-q*Math.cos(a),cy-q*Math.sin(a),a>.8?'h':'v']:[r-q*Math.sin(a),cy+q*Math.cos(a),a<.8?'h':'v']});
 // stitches for the left side, outer edge at x 0; the right side is its mirror
 const base=run(n+1,i=>[W-o-i*p,H-o,'h']),low=turn(H-r),side=run(ny+1,i=>[o,H-r-i*p,'v']),round=[...base,...low,...side,...turn(r,1),[r,o,'h']];
 const top=[...run(na,i=>[r+(i+1)*p,o,'h']),...run(ns,i=>[xa+dx*(i+1)/ns,o+D*(i+1)/ns,i==ns-1?'h':'v']),...run(n-na-nc,i=>[xb+(i+1)*p,o+D,'h'])],fold=run(Math.round((H-2*o-D)/p)-1,i=>[W-o,H-o-(i+1)*p,'v']);
 // top edge of the back pocket: just under a stitch, so the thread wraps over it
 const cardTop=H-o-(k-1)*st-ch,yo=r+Math.ceil((cardTop+6-r+h)/p-1e-6)*p-h,yi=H-o-Math.round((H-o-h-yo-D)/p)*p-h,fall=yi-yo,nt=Math.max(2,Math.ceil((st+4-2*h)/p-1e-6)+1),wing=2*h+(nt-1)*p;
 const mt=Math.round(40/p),m0=Math.round((W/2-o)/p-mt/2),tail=i=>run(mt+1,j=>[W-o-(m0+j)*p,H-o-(i-1)*st,'h']),tl=W-o-(m0+mt)*p-o,tr=W-o-m0*p+o,ins=o+4;
 const w=R(W),pt=(L,dy=0)=>L.map(([x,y,d])=>H_(x,y-dy,d)),flip=(L,tw)=>L.map(a=>({...a,x:R(tw-a.x)}));
 const mir=c=>c.map(a=>a[0]=='A'?['A',a[1],1-a[2],w-a[3],a[4]]:[a[0],w-a[1],a[2]]);
 const pair=(name,ht,v,holes,x2,y,z,extra={})=>{for(const j of[0,1]){const c=outline(v);pieces.push({name,w,h:R(ht),c:j?mir(c):c,holes:j?flip(holes,w):holes,marks:[],ly:R(fall+9),places:[[j?x2:0,R(y)]],z,...extra,...(extra.hp?{hp:j?-1:1}:{})})}};
 const lay=k*s.tp+.8*k,stack=s.tl+s.tp+lay+(s.hid?.8:0),shrink=Math.round(Math.PI*(s.ts+s.tl)/2),need=Math.ceil(2*stack)+shrink,G=s.autoGap?Math.max(20+shrink,need):s.gap,lg=Math.max(2,G-shrink),TW=R(2*w+G),LW=R(2*w+lg),X=R(w+lg);
 pieces.gap=G;
 const both=(L,tw)=>[...L,...flip(L,tw)],body=[{x:0,y:0,r},...step(0,D)];
 pieces.push({name:'Outer',w:TW,h:R(H),c:outline(box(TW,H,r,r,r,r)),holes:both(pt(round),TW),marks:[[w,0,w,R(H)],[R(w+G),0,R(w+G),R(H)]],ly:R(H/2),lx:w/2,places:[[-(TW-LW)/2,0]],z:0});
 const half=pt([...round,...top,...(s.hid?[]:fold)]),R1=step(0,D).reverse();
 pieces.push({name:'Lining',w:LW,h:R(H),c:outline([...body,{x:LW-R1[0].x,y:D},{x:LW-R1[1].x,y:R1[1].y,arc:3},{x:LW-R1[2].x,y:R1[2].y},{x:LW-R1[3].x,y:0,arc:3,sw:1},{x:LW,y:0,r},{x:LW,y:H,r},{x:0,y:H,r}]),holes:both(half,LW),marks:[[w,R(D),w,R(H)],[X,R(D),X,R(H)]],ly:R(H/2),lx:w/2,places:[[0,0]],z:1});
 pair('Backing piece',H,[...body,{x:w,y:D},{x:w,y:H},{x:0,y:H,r}],pt([...round,...top,...fold,...run(k-1,i=>tail(i+2)).flat()]),X,0,1.5,{ly:R(H*.4),...(s.hid?{hp:1}:{})});
 for(let i=k;i;i--){const y=yo+(k-i)*st,yb=H-(i-1)*st,z=3+(k-i)*2;
  if(i==1)pair('Front pocket',H-y,[{x:0,y:0},...step(0,fall),{x:w,y:fall},{x:w,y:H-y},{x:0,y:H-y,r}],pt([...base,...low,...side.filter(a=>a[1]>y+1),...fold.filter(a=>a[1]>y+fall+1)],y),X,y,z);
  else pair('T pocket',yb-y,[{x:0,y:0},...step(0,fall),{x:w,y:fall},{x:w,y:fall+wing},{x:w-ins,y:fall+wing},{x:tr,y:yb-y},{x:tl,y:yb-y},{x:ins,y:wing},{x:0,y:wing}],pt([...side.filter(a=>a[1]>y+1&&a[1]<y+wing-1),...fold.filter(a=>a[1]>y+fall+1&&a[1]<y+fall+wing-1),...tail(i)],y),X,y,z);
  for(const j of[0,1])cards.push({x:(j?X:0)+(w-cw)/2,y:H-o-(i-1)*st-ch,w:cw,h:ch,z:z-1,i,j})}
 const deep=H-o-(yi+(k-1)*st);
 say(deep>=20,deep>=20?`Each side holds ${k} card${k>1?'s':''}. The front pocket is ${R(deep)} mm deep at its lowest`:'The front pocket is too shallow by the fold. Use fewer pockets or a smaller step');
 say(fall+wing+5<=H-(k-1)*st-yo||k==1,`Back pockets taper to ${R(tr-tl)} mm at the bottom, to keep the wallet thin`);
 say(G>=need,`Fold gap ${R(G)} mm; full of cards it needs about ${need} mm`);
 say(W-2*o-cw>=2,`Pockets are ${R(W-2*o)} mm between stitch lines for a ${cw} mm wide card`);
 const nt2=NOTES['£20'];say(LW-2*o>=nt2[0]+4&&H-o>=nt2[1]+2,`A £20 note lies flat in the cash pocket: ${R(LW-2*o)} × ${R(H-o)} mm inside`);
 say(true,`Corners are ${R(r)} mm radius, worked out so ${nc} stitch${nc>1?'es go':' goes'} round each one`);
 if(st!=s.step)say(true,`Pocket step rounded to ${R(st)} mm so holes line up`);
 if(s.hid)say(true,'Hidden pocket: sew the row by the fold through the pockets and backing piece only, so it opens at the centre');
 say(true,'Sew the pockets to the backing pieces first, then the stepped top edge to the lining. Glue the lining to the outer with the wallet folded and sew the sides and bottom. The bottom of the fold is glued, not sewn');
 return finish(pieces,cards,checks,{...s,r},{P:w,H:R(H),TW,LW,closed:[w+G/2,R(H),2*stack+s.ts*2],seam:2*p*(round.length+top.length+fold.length+(k-1)*(mt+1)),off0:(TW-LW)/2})}
function finish(pieces,cards,checks,s,info){
  const say=(ok,t)=>checks.push([ok,t]);
  const key=(w,holes,c,m)=>JSON.stringify([w,holes.map(h=>[R(m?w-h.x:h.x).toFixed(1),h.y.toFixed(1)].join()).sort(),c.filter(a=>a[0]=='A').map(a=>[R(m?w-a[3]:a[3]).toFixed(0),a[4].toFixed(0)].join()).length]);
  // corner side matters for mirroring: compare which lower/upper corners are rounded
  const cor=(q,m)=>{const t=[0,0];q.c.forEach(a=>{if(a[0]=='A'&&a[1]==s.r){const mid=a[3]<q.w/2?0:1;t[m?1-mid:mid]++}});return t.join()};
  const u=[];for(const q of pieces){q.id=q.name+q.w+'/'+q.h;const a=key(q.w,q.holes,q.c,0)+cor(q,0);let m=u.find(t=>t.name==q.name&&t.sig==a),fl=0;
   if(!m){m=u.find(t=>t.name==q.name&&key(q.w,q.holes,q.c,1)+cor(q,1)==t.sig);fl=1}
   if(m){m.qty++;if(fl)m.flip++}else{u.push(q);q.sig=a;q.qty=1;q.flip=0}}
  const count={};for(const q of u){count[q.name]=(count[q.name]||0)+1;q.num=count[q.name]}
  for(const q of u)q.label=q.name+(count[q.name]>1?' '+q.num:'');
  const lea=pieces.filter(q=>!q.clear);const strips=info.strips||[];info.area=lea.reduce((a,q)=>a+(q.tpl?0:q.w*q.h),0)+strips.reduce((a,q)=>a+q[1]*q[2]*q[3],0);info.total=lea.filter(q=>!q.tpl).length+strips.reduce((a,q)=>a+q[3],0);
  const src=s.all?pieces.map(q=>q.label?q:{...q,label:q.name}):u,cutUp=src.flatMap(q=>fitBed(q,s)),sheets=nest(cutUp,s),parts=[...new Set(cutUp.filter(q=>q.part).map(q=>q.whole))];
  if(parts.length)say(true,`Bigger than your laser bed, so the template is split into parts: ${parts.join(', ')}. Slot the parts together and tape them, then cut the leather in one piece`);
  say(!sheets.bad.length,sheets.bad.length?`Too big for the ${s.bedW} × ${s.bedH} bed: ${sheets.bad.join(', ')}`:`Everything fits the ${s.bedW} × ${s.bedH} mm bed on ${sheets.length} sheet${sheets.length>1?'s':''}`);
  return{pieces,uniq:u,cards,checks,sheets,...info}}
// ---- split a template that is bigger than the bed, with dovetail joints
function flatPts(c){const out=[];let x=0,y=0;for(const q of c){if(q[0]!='A'){[x,y]=[q[1],q[2]];out.push([x,y]);continue}
  const[,rad,sw,X,Y]=q,dx=X-x,dy=Y-y,l=Math.hypot(dx,dy);if(l<1e-6)continue;const h=Math.sqrt(Math.max(0,rad*rad-l*l/4)),sg=sw?1:-1,cx=(x+X)/2-sg*h*dy/l,cy=(y+Y)/2+sg*h*dx/l,a0=Math.atan2(y-cy,x-cx);let da=Math.atan2(Y-cy,X-cx)-a0;if(sw&&da<0)da+=2*Math.PI;if(!sw&&da>0)da-=2*Math.PI;
  const n=Math.max(2,Math.ceil(Math.abs(da)*rad/1.2));for(let i=1;i<=n;i++)out.push([cx+rad*Math.cos(a0+da*i/n),cy+rad*Math.sin(a0+da*i/n)]);x=X;y=Y}
 return out.filter((p,i)=>{const b=out[(i+1)%out.length];return Math.hypot(p[0]-b[0],p[1]-b[1])>.001})}
const inside=(P,x,y)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++)if((P[i][1]>y)!=(P[j][1]>y)&&x<(P[j][0]-P[i][0])*(y-P[i][1])/(P[j][1]-P[i][1])+P[i][0])c=!c;return c};
const segD=(x,y,a,b)=>{const vx=b[0]-a[0],vy=b[1]-a[1],l=vx*vx+vy*vy,k=l?Math.max(0,Math.min(1,((x-a[0])*vx+(y-a[1])*vy)/l)):0;return Math.hypot(x-a[0]-k*vx,y-a[1]-k*vy)};
function joint(c,ya,yb,sh=0){const n=Math.max(1,Math.round((yb-ya)/90)),span=(yb-ya)/n,neck=Math.min(14,span*.3),head=neck*1.5,d=Math.min(9,span*.22),out=[[c,ya]];for(let i=0;i<n;i++){const m=ya+span*(i+.5+sh);out.push([c,m-neck/2],[c+d,m-head/2],[c+d,m+head/2],[c,m+neck/2])}out.push([c,yb]);return out}
function halve(q){const flip=q.h>q.w,T=a=>flip?[a[1],a[0]]:a,P=flatPts(q.c).map(T),L=flip?q.h:q.w,hs=[...q.holes.map(h=>[h.x,h.y]),...(q.cuts||[]).flatMap(flatPts)].map(T);let best=null;
 for(let k=0;k<=30;k++)for(const sg of k?[1,-1]:[1]){const c=L/2+sg*k*.5+.013,X=[];P.forEach((a,i)=>{const b=P[(i+1)%P.length];if((a[0]<c)!=(b[0]<c))X.push([i,a[1]+(b[1]-a[1])*(c-a[0])/(b[0]-a[0])])});if(X.length!=2)continue;
   const ya=Math.min(X[0][1],X[1][1]),yb=Math.max(X[0][1],X[1][1]),near=hs.filter(h=>Math.abs(h[0]-c)<20);for(const sh of[0,.08,-.08,.16,-.16]){const J=joint(c,ya,yb,sh);let m=3;for(const h of near)for(let i=1;i<J.length;i++)m=Math.min(m,segD(h[0],h[1],J[i-1],J[i]));if(!best||m>best.m+.05)best={m,c,X,J}}if(best.m>=3)break}
 if(!best)return null;
 const{X,J}=best,[u,w]=X,fwd=Math.abs(J[0][1]-u[1])<1e-6?J:[...J].reverse(); // fwd runs from crossing u to crossing w
 const A=[...P.slice(u[0]+1,w[0]+1),...[...fwd].reverse()],B=[...P.slice(w[0]+1),...P.slice(0,u[0]+1),...fwd];
 return[A,B].sort((a,b)=>Math.min(...a.map(p=>p[0]))-Math.min(...b.map(p=>p[0]))).map(pg=>{const o=pg.map(T),x0=Math.min(...o.map(p=>p[0])),y0=Math.min(...o.map(p=>p[1])),w=R(Math.max(...o.map(p=>p[0]))-x0),h=R(Math.max(...o.map(p=>p[1]))-y0);
  const marks=[];for(const mk of q.marks){const N=200;let a=null,z=null;for(let i=0;i<=N;i++){const x=mk[0]+(mk[2]-mk[0])*i/N,y=mk[1]+(mk[3]-mk[1])*i/N,near=i==0?1e-3:i==N?-1e-3:0,ix=x+(mk[2]-mk[0])*near,iy=y+(mk[3]-mk[1])*near;if(inside(o,ix,iy)){a=a||[x,y];z=[x,y]}}if(a)marks.push([a[0]-x0,a[1]-y0,z[0]-x0,z[1]-y0])}
  return{...q,c:o.map((p,i)=>[i?'L':'M',p[0]-x0,p[1]-y0]),w,h,marks,holes:q.holes.filter(k=>inside(o,k.x,k.y)).map(k=>({...k,x:R(k.x-x0),y:R(k.y-y0)})),...(q.cuts?{cuts:q.cuts.filter(k=>inside(o,k[0][1],k[0][2])).map(k=>k.map(z=>z[0]=='A'?['A',z[1],z[2],z[3]-x0,z[4]-y0]:[z[0],z[1]-x0,z[2]-y0]))}:{}),part:1,lx:w/2,ly:h/2,vert:0}})}
function fitBed(q,s){const A=s.bedW-8,B=s.bedH-8,ok=k=>(k.w<=A&&k.h<=B)||(k.h<=A&&k.w<=B),go=(k,d)=>{if(ok(k)||d>5||((k.cuts||[]).length&&!k.split))return[k];const z=halve(k);return z?z.flatMap(x=>go(x,d+1)):[k]};
 const out=go(q,0);if(out.length>1)out.forEach((k,i)=>{k.whole=q.label;k.label=q.label+' '+'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i]});return out}
// ---- bags and purses: front, back with optional flap, and a strip round the sides and base
function buildBag(s){
 const o=s.off,p=s.pitch,W=s.bw,D=s.zip?0:s.bd,pieces=[],checks=[],strips=[],say=(ok,t)=>checks.push([ok,t]),H_=(x,y,d)=>({x:R(x),y:R(y),d});
 const add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra});
 const r=Math.min(Math.max(s.br,o+2),W/2-5,s.bh/2,s.zip&&s.cslots?20:1e9),rho=r-o,len=h=>2*(h-r-o)+(W-2*r)+Math.PI*rho,N=Math.ceil(len(s.bh)/p),H=s.bh+(N*p-len(s.bh))/2,L=N*p,side=H-r-o,arc=Math.PI*rho/2;
 const at=t=>{if(t>L/2+1e-6){const[x,y,d]=at(L-t);return[W-x,y,d]}if(t<=side)return[o,o+t,'v'];if(t<=side+arc){const a=(t-side)/rho;return[r-rho*Math.cos(a),H-r+rho*Math.sin(a),a<.8?'v':'h']}return[r+t-side-arc,H-o,'h']};
 const U=[];for(let i=0;i<=N;i++)U.push(H_(...at(i*p)));
 const front=[...U],back=[...U],F=s.flap?R(H*s.flapC/100):0,wrap=s.flap?R(D+2*s.ts):0,Y0=F+wrap,popY=Math.max(12,F-12);let seam=D?2*L:L;
 if(s.zip){const n=Math.round((W-2*o)/p);for(let i=1;i<n;i++){const h=H_(o+(W-2*o)*i/n,o,'h');front.push(h);back.push(h)}seam+=2*(W-2*o);say(true,`Zip goes along the top: use one with about ${Math.floor((W-2*o-10)/10)*10} mm of teeth`)}
 // straps and handles
 const sw=s.strapW,tab=[],hBox=[];
 if(s.strap=='cross'){const ok=D>=sw+4;say(ok,ok?`Shoulder strap: ${sw} mm wide, on two loops fixed to the side strip with rivets`:`A ${sw} mm strap needs a bag at least ${sw+4} mm deep. Make the bag deeper or the strap narrower`);
  if(ok){for(const y of[10,24,56,70])tab.push(H_(sw/2,y,'riv'));for(const _ of[0,1])add('Strap loop',sw,80,box(sw,80,...[1,1,1,1].map(()=>Math.min(3,sw/2-.5))),tab,{marks:[[0,40,sw,40]],vert:1});strips.push(['Shoulder strap',s.strapL,sw,1])}}
 if(s.strap=='handles'){if(sw<2*o+4)say(false,`Handles need to be at least ${R(2*o+4)} mm wide to take two rows of stitches`);else if(s.flap)say(false,'Handles need an open top. Turn the flap off, or use a shoulder strap');else{
   const bl=45,ny=Math.floor((bl-2*o)/p),nx=Math.max(1,Math.round((sw-2*o)/p)),b=[];for(let i=0;i<=ny;i++)b.push([o,o+i*p,'v'],[sw-o,o+i*p,'v']);for(let i=1;i<nx;i++)for(const y of[o,o+ny*p])b.push([o+(sw-2*o)*i/nx,y,'h']);
   for(const a of b)hBox.push(H_(a[0],90-a[1],a[2]));for(const cx of[W*.3,W*.7])for(const h of hBox){const k=H_(cx-sw/2+h.x,60-90+h.y,h.d);front.push(k);back.push(k)}
   for(let i=0;i<4;i++)add('Handle end',sw,90,box(sw,90,0,0,Math.min(4,sw/2-.5),Math.min(4,sw/2-.5)),hBox,{tpl:1,vert:1});strips.push(['Handle',s.strapL,sw,2]);seam+=4*hBox.length*p;say(true,'Handle end is a template for both ends of each handle. The handle ends sit 60 mm down from the top edge')}}
 // patch pockets, sewn on three sides
 const pocket=(name,holes,y0,top,z)=>{let pn=Math.floor((W*.65-2*o)/p);if((pn-N)%2)pn--;const pw=pn*p+2*o,bot=H-Math.max(r*.5,o+10),ph=Math.floor((Math.min(H*.5,bot-top)-2*o)/p)*p+2*o;if(ph<45||pw<45){say(false,`${name}: not enough room on this size`);return}
  const hs=[];for(let y=o;y<=ph-o+.01;y+=p)hs.push(H_(o,y,'v'),H_(pw-o,y,'v'));for(let x=o+p;x<pw-o-.01;x+=p)hs.push(H_(x,ph-o,'h'));const X=(W-pw)/2,Y=bot-ph;
  add(name,pw,ph,box(pw,ph,0,0,3,3),hs,{at:[X,Y]});for(const h of hs)holes.push(H_(X+h.x,Y+h.y,h.d));seam+=hs.length*p;say(true,`${name} ${R(pw)} × ${R(ph)} mm`);return{x:X,y:Y,w:pw,h:ph}};
 const hTop=s.strap=='handles'&&!s.flap?68:o*2+6,bt=H-Math.max(r*.5,o+10),pH=t=>Math.floor((Math.min(H*.5,bt-t)-2*o)/p)*p+2*o,low=s.flap&&s.close?Math.max(hTop,popY+10):hTop,thru=s.opk&&s.flap&&s.close&&pH(low)<60&&popY>=bt-pH(hTop)+14&&popY<=bt-14,out=s.opk&&!(s.zip&&s.cslots>0)?pocket('Outside pocket',front,0,thru?hTop:low):null,ins=s.ipk?pocket('Inside pocket',back,Y0,hTop):null;
 if(s.flap&&s.close){if(thru&&out){pieces.find(q=>q.name=='Outside pocket').holes.push(H_(out.w/2,popY-out.y,'pop'));say(true,'Fit the popper stud to the outside pocket, not the front. Do it before you sew the pocket on')}else front.push(H_(W/2,popY,'pop'))}
 const bh=back.map(h=>({...h,y:R(h.y+Y0)}));if(s.flap&&s.close)bh.push(H_(W/2,F-popY,'pop'));
 add('Front',W,H,box(W,H,0,0,r,r),front,{marks:[[W/2,H-o-6,W/2,H-o-2]]});
 if(s.flap&&s.thand){const ok=wrap>=30&&W>=160;say(ok,ok?'Top handle is fixed through the top of the bag with two rivets at each end':'Too shallow for a top handle. Make the bag at least 26 mm deep and 160 mm wide');if(ok){for(const c of[W*.3,W*.7])for(const k of[-7,7])bh.push(H_(c+k,F+wrap/2,'riv'));strips.push(['Top handle',Math.round((W*.4+130)/5)*5,22,1])}}
 const rf=s.flap?Math.min(r,30,F/2):0;
 add(s.flap?'Back and flap':'Back',W,H+Y0,box(W,H+Y0,rf,rf,r,r),bh,{ly:s.flap?Math.max(20,F-20):9,marks:[...(s.flap?[[0,F,W,F],[0,F+wrap,W,F+wrap]]:[]),[W/2,H+Y0-o-6,W/2,H+Y0-o-2]]});
 if(D){const gw=D+4*o,gl=L+2*o,g=[];for(let i=0;i<=N;i++)g.push(H_(o+i*p,o,'h'),H_(o+i*p,gw-o,'h'));if(tab.length)for(const x of[14,28])g.push(H_(x,gw/2,'riv'),H_(gl-x,gw/2,'riv'));
  add('Side and base strip',gl,gw,box(gl,gw),g,{lx:Math.min(gl/2,110),ly:gw/2,marks:[[0,2*o,gl,2*o],[0,gw-2*o,gl,gw-2*o],[gl/2,2*o,gl/2,gw-2*o]]});
  say(true,`Side strip is one length of leather, ${R(gl)} × ${R(gw)} mm. Fold up ${2*o} mm along both long edges, then match its centre line to the marks on the front and back`);
  say(true,`${N+1} holes on the front, back and each edge of the strip, so they pair up one to one`);
  if(r<12)say(false,'Corners are too tight to turn the side strip around. Use a bottom corner radius of 12 mm or more')}
 if(s.flap)say(F<=H-5,`Flap comes ${R(F)} mm down the front`);
 // card slots: when there is room, each one behind has its own bottom stitch row 10 mm higher, so every card shows
 const ck=s.zip?s.cslots:0,need=R(o+54+(ck-1)*10+10),rise=ck>1&&H>=need&&r<=10&&W-2*o>=88,tops=[];
 for(let i=0;i<ck;i++){const lift=rise?(ck-1-i)*10:0,top=R(rise?o+lift+42:o+42-i*10),h=R(top-lift);if(h<22||top>H-12)continue;const y0=H-top,q=U.filter(q=>q.y-y0>=2&&q.y<=H-lift-2).map(q=>({...q,y:R(q.y-y0)}));
  if(lift){const n=Math.floor((W/2-o-p)/p);for(let k=-n;k<=n;k++){const x=W/2+k*p;front.push({...H_(x,H-lift-o,'h'),under:1});q.push(H_(x,h-o,'h'))}seam+=2*n*p}
  tops.push([top,R(o+lift+54)]);add('Card slot',W,h,box(W,h,0,0,lift?0:r,lift?0:r),q,{slot:i})}
 const sl=pieces.filter(q=>q.slot>=0);if(s.zip&&s.cslots)say(sl.length==s.cslots&&W-2*o>=88&&H>=o+54+12,sl.length==s.cslots&&W-2*o>=88&&H>=o+54+12?`${sl.length} card slot${sl.length>1?'s':''} on the front, sewn into the same seam as the bag`:'Too small for the card slots. It needs to be at least 97 mm wide and 72 mm tall');if(ck>1&&sl.length==ck)say(true,rise?'Each card sits 10 mm above the one in front. Sew the bottom rows of the back slots to the front piece first, starting with the highest':r>10?'All the cards sit at the same height. Use a corner radius of 10 mm or less to step them':`All the cards sit at the same height. Make it ${Math.ceil(need)} mm tall or more to step them`);
 if(!pieces.length)say(false,'Nothing to cut');
 return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,H,D],seam,strips,bag:{W,H,D,F,r,rf,popY,out,ins,front,hBox,zip:s.zip,slots:tops,th:strips.some(q=>q[0]=='Top handle')}})}
function viewBag(m,s,dims=1){const b=m.bag,{W,H,D}=b,st=b.front.filter(h=>h.d!='pop'&&!h.under),g=0,gy=0,cr=s.strap=='cross'&&D>=s.strapW+4&&!b.th,hd=s.strap=='handles'&&!s.flap,up=cr?Math.min(H*.8,W*.6):hd?H*.42:0,fs=Math.max(5,W/24);
 const body=dOf(outline(box(W,H,0,0,b.r,b.r))),strap=(w,d,c)=>`<path d="${d}" fill="none" stroke="#3b1c0b" stroke-width="${w+1.2}"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`,hp=(dx,dy)=>`M${W*.3+dx} ${4+dy}C${W*.3+dx} ${-up*1.25+dy} ${W*.7+dx} ${-up*1.25+dy} ${W*.7+dx} ${4+dy}`;
 const lines=st.map(h=>{const l=h.d=='h'?`M${h.x-1.5} ${h.y}h3`:`M${h.x} ${h.y-1.5}v3`;return l}).join(''),tx=`font-size="${fs}" fill="#fff" font-family="DM Sans,sans-serif" font-weight="500"`;
 let x='';if(cr)x+=strap(Math.min(s.strapW*.45,W*.06),`M${3} ${8}C${W*.05} ${-up*1.3} ${W*.95+g} ${-up*1.3} ${W+g-3} ${8}`,'#8a4d27');if(hd)x+=strap(s.strapW,hp(g,-gy),'#7d4322');
 x+=`<path transform="translate(${g} ${-gy})" d="${body}" fill="#7d4322" stroke="#3b1c0b" stroke-width=".7"/>`;if(D)x+=`<path d="M0 0L${g} ${-gy}H${W+g}V${H-b.r-gy}L${W} ${H-b.r}V0Z" fill="#6b3819" stroke="#3b1c0b" stroke-width=".5"/>`;
 x+=`<path d="${body}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".8"/>`;if(b.out)x+=`<rect x="${b.out.x}" y="${b.out.y}" width="${b.out.w}" height="${b.out.h}" rx="3" fill="#a9652f" stroke="#3b1c0b" stroke-width=".7"/>`;
 if(b.ins&&dims)x+=`<rect x="${b.ins.x}" y="${b.ins.y}" width="${b.ins.w}" height="${b.ins.h}" rx="3" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width=".8" stroke-dasharray="3 3"/><text x="${W/2}" y="${b.ins.y+b.ins.h-fs}" text-anchor="middle" ${tx} fill-opacity=".85">Inside pocket</text>`;
 if(hd)for(const c of[W*.3,W*.7])x+=`<path d="M${c-s.strapW/2} 0V56q0 4 4 4H${c+s.strapW/2-4}q4 0 4 -4V0Z" fill="#a9652f" stroke="#3b1c0b" stroke-width=".7"/>`;if(hd)x+=strap(s.strapW,hp(0,0).replaceAll(' 4C',' 2C').replace(/ 4$/,' 2'),'#a9652f');
 x+=`<path d="${lines}" stroke="#f7d774" stroke-width="1" stroke-linecap="round"/>`;
 if(b.slots.length){x+=b.slots.map(([h,ct],i)=>`<path d="M${R((W-85.6)/2)} ${R(H-h)}V${R(H-ct+3)}q0 -3 3 -3H${R((W+85.6)/2-3)}q3 0 3 3V${R(H-h)}Z" fill="${['#e9c33c','#d5562f','#24456b'][i%3]}"/><path d="${dOf(outline(box(W,h,0,0,b.r,b.r)).map(q=>q[0]=='A'?['A',q[1],q[2],q[3],q[4]+H-h]:[q[0],q[1],q[2]+H-h]))}" fill="${i%2?'#c08040':'#a9652f'}" stroke="#3b1c0b" stroke-width=".6"/>`).join('')+`<path d="${lines}" stroke="#f7d774" stroke-width="1" stroke-linecap="round"/>`}
 if(b.zip)x+=`<path d="M${s.off} 1.6H${W-s.off}" stroke="#d9d4c5" stroke-width="3" stroke-dasharray="1.6 1.2"/><rect x="${W-s.off-16}" y="0" width="9" height="5" rx="1.5" fill="#d9d4c5" stroke="#6b665a" stroke-width=".5"/>`;
 if(b.F){const f=dOf(outline(box(W,b.F,0,0,b.rf,b.rf)));x+=(D?`<path d="M0 0L${g} ${-gy}H${W+g}L${W} 0Z" fill="#c58648" stroke="#3b1c0b" stroke-width=".7"/>`:'')+`<path d="${f}" fill="#a9652f" stroke="#3b1c0b" stroke-width=".8"/>`;if(s.close)x+=`<circle cx="${W/2}" cy="${b.popY}" r="5" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/>`}
 if(b.th){const l=W*.3,r=W*.7,k=W*.33,t=`M${R(l-13)} -1.8H${R(l+9)}C${R(l-10)} ${R(-k)} ${R(r+10)} ${R(-k)} ${R(r-9)} -1.8H${R(r+13)}`;x+=`<path d="${t}" fill="none" stroke="#8a4d27" stroke-width="3.6"/>`+[l-7,l+7,r-7,r+7].map(q=>`<path d="M${R(q-2.6)} -3.6a2.6 1.8 0 0 1 5.200 0Z" fill="#d9d4c5" stroke="#6b665a"/>`).join('')}
 const top=Math.max(up+(hd?gy+s.strapW/2:cr?s.strapW/2:0),gy)+5;return`<svg viewBox="-4 ${R(-top-(b.th?W*.25:0))} ${W+8} ${R(top+(b.th?W*.25:0)+H+3)}"${meas([...sized(0,0,W,H),...(b.F&&D?[['r',0,R(b.F),W,MM(b.F)]]:[])])} role="img" aria-label="${dims?'Finished bag or purse, front':''}">${x}</svg>`}
// ---- bucket bag: a round base, a wall sewn round it, and a drawstring
// A drawing says what it measures in data-m, as lines under it (h), over it (u) or to its left (v), and view() draws the measurements
const MM=v=>Math.round(v*2)/2+' mm',meas=a=>` data-m='${JSON.stringify(a)}'`,sized=(x,y,w,h)=>[['h',R(x),R(x+w),R(y+h),MM(w)],['v',R(y),R(y+h),R(x),MM(h)]];
const miniFrame=(w,h,x0,y0,ms,body,dims,name)=>`<svg viewBox="${R(x0-2)} ${R(y0-3)} ${R(w+4)} ${R(h+6)}"${meas(ms)} role="img" aria-label="${dims?name:''}">${body}</svg>`;
function buildBucket(s){
 const o=s.off,p=s.pitch,pieces=[],checks=[],strips=[],say=(ok,t)=>checks.push([ok,t]),H_=(x,y,d)=>({x:R(x),y:R(y),d}),add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra});
 const N=Math.round(Math.PI*(s.bd-2*o)/p/8)*8,D=N*p/Math.PI+2*o,ring=[];for(let i=0;i<N;i++){const a=2*Math.PI*i/N;ring.push(H_(D/2+(D/2-o)*Math.sin(a),D/2-(D/2-o)*Math.cos(a),Math.abs(Math.sin(a))>.7?'v':'h'))}
 // the wall overlaps itself by two offsets, so the holes at its two ends fall on top of each other
 const n=Math.round((s.bh-o-10)/p),lip=2*o,H=n*p+o+10,WH=H+lip,WL=N*p+2*o,hs=[],eg=s.grom||8,ey=32;
 for(let i=0;i<=N;i++)hs.push(H_(o+i*p,WH-o,'h'));for(let i=0;i<=n;i++){const y=H-10-i*p;if(y>=o-.01){hs.push(H_(o,y,'v'),H_(o+N*p,y,'v'))}}
 for(let j=0;j<8;j++)hs.push(H_(o+(j+.5)*N*p/8,ey,'grom'));const sw=s.strapW;for(const f of[.25,.75])for(const y of[14,28])hs.push(H_(o+f*N*p,y,'riv'));
 add('Base',D,D,box(D,D,D/2,D/2,D/2,D/2),ring,{ly:D/2,marks:[[D/2,o+3,D/2,o+9],[D/2,D-o-9,D/2,D-o-3]]});
 add('Wall',WL,WH,box(WL,WH),hs,{ly:WH/2,marks:[[0,H,WL,H],[WL/2,H-14,WL/2,H-6]]});
 const tab=[];for(const y of[12,26,54,68])tab.push(H_(sw/2,y,'riv'));for(const _ of[0,1])add('Strap loop',sw,80,box(sw,80,...[1,1,1,1].map(()=>Math.min(3,sw/2-.5))),tab,{vert:1,marks:[[0,40,sw,40]]});
 strips.push(['Shoulder strap',s.strapL,sw,1],['Drawstring',Math.ceil((N*p+350)/10)*10,5,1]);
 say(true,`${N} holes round the base and ${N} round the wall, so they pair up one to one`);say(true,`Wall is one length of leather, ${R(WL)} × ${R(WH)} mm. Sew its two ends together with a ${R(2*o)} mm overlap, then fold up the bottom ${lip} mm and sew it to the base`);
 say(true,`Eight ${eg} mm eyelets for the drawstring, ${ey} mm down from the top`);say(D>=110,D>=110?`Base is ${R(D)} mm across`:'Base is too small to sew round. Make it 110 mm or more');
 return finish(pieces,[],checks,{...s,grom:eg},{P:D,H,TW:D,LW:D,off0:0,closed:[D,H,D],seam:(N+n)*p,strips,draw:dims=>{const e=D*.16,up=Math.min(H*.7,D),st=`M6 26C${R(D*.02)} ${R(-up*1.3)} ${R(D*.98)} ${R(-up*1.3)} ${R(D-6)} 26`,tp=D*.04;
  let x=`<path d="${st}" fill="none" stroke="#3b1c0b" stroke-width="13"/><path d="${st}" fill="none" stroke="#8a4d27" stroke-width="11.6"/><ellipse cx="${R(D/2)}" cy="0" rx="${R(D/2)}" ry="${R(e)}" fill="#4a2712" stroke="#3b1c0b" stroke-width=".8"/><path d="M0 0L${R(tp)} ${R(H)}A${R(D/2-tp)} ${R(e*.8)} 0 0 0 ${R(D-tp)} ${R(H)}L${R(D)} 0A${R(D/2)} ${R(e)} 0 0 1 0 0Z" fill="#b9773f" stroke="#3b1c0b" stroke-width=".8"/><path d="M${R(tp)} ${R(H-9)}A${R(D/2-tp)} ${R(e*.8)} 0 0 0 ${R(D-tp)} ${R(H-9)}" fill="none" stroke="#f7d774" stroke-width="1.1" stroke-dasharray="4 2.4"/>`;
  const pt=f=>[D/2-Math.cos(Math.PI*f)*D/2*.98,ey+e*Math.sin(Math.PI*f)*.95],E=[.1,.32,.5,.68,.9].map(pt);x+=`<path d="M${E.map(q=>q.map(R).join(' ')).join('L')}" fill="none" stroke="#5a3016" stroke-width="3.4"/>`+E.map(q=>`<circle cx="${R(q[0])}" cy="${R(q[1])}" r="4.6" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/><circle cx="${R(q[0])}" cy="${R(q[1])}" r="2.4" fill="#2b1509"/>`).join('')+`<path d="M${R(E[2][0])} ${R(E[2][1]+3)}q-9 22 -5 44M${R(E[2][0])} ${R(E[2][1]+3)}q10 18 7 38" fill="none" stroke="#5a3016" stroke-width="3.4" stroke-linecap="round"/>`;
  return miniFrame(D,H+up+e,0,-up,[['h',0,D,R(H+e),MM(D)],['v',0,R(H),0,MM(H)]],x,dims,'Finished bucket bag')}})}
// ---- half-moon bag: front, back with flap, and a side strip laced on with flat lace, closed by a ring pushed through a slot in the flap
// Lace holes go in pairs: the lace shows across each pair and runs inside between them. They are spaced along the lace line, so the curved panels match the straight strip.
function buildLaced(s){
 const{pieces,checks,strips,add,H_,say}=kit(s),W=s.bw,H=s.bh,D=s.bd,lw=s.lace,E=lw+3,gap=2*lw,st=H*75/185,a=W/2,b=H-st,M=120;
 const U=[],line=[[E,0]];for(let i=0;i<=M;i++){const t=Math.PI*i/M,nx=Math.cos(t)/a,ny=-Math.sin(t)/b,l=Math.hypot(nx,ny),x=a-a*Math.cos(t),y=st+b*Math.sin(t);U.push({x,y});line.push([x+E*nx/l,y+E*ny/l])}line.push([W-E,0]);
 const cum=[0];for(let i=1;i<line.length;i++)cum.push(cum[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1]));
 const L=cum[cum.length-1],n=2*Math.max(2,Math.round(((L-2*E-gap)/(5.3*lw)+1)/2)),step=(L-2*E-gap)/(n-1),S=[];for(let i=0;i<n;i++)S.push(E+i*step,E+i*step+gap);
 const at=t=>{let i=1;while(i<cum.length-1&&cum[i]<t)i++;const f=(t-cum[i-1])/(cum[i]-cum[i-1]),p=line[i-1],q=line[i];return[p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])]},lace=S.map(t=>H_(...at(t),'lace'));
 const F=Math.floor(H*s.flapC/100),rise=R(D+1.5*s.ts),Y0=F+rise,slotY=F-26,tabY=slotY-34,fx=12,fa=a-fx,tw=Math.min(28,s.ring-20),wrap=Math.PI*(2.5+s.ts/2),tl=R(89+wrap);
 const slot=(cx,cy,w,h)=>outline(box(w,h,...Array(4).fill(Math.min(w,h)/2-.01))).map(q=>q[0]=='A'?['A',q[1],q[2],q[3]+cx-w/2,q[4]+cy-h/2]:[q[0],q[1]+cx-w/2,q[2]+cy-h/2]);
 const riv=(cx,y)=>[7,21].flatMap(d=>[H_(cx-7,y+d,'riv'),H_(cx+7,y+d,'riv')]),low=dy=>[...U].reverse().map(q=>({x:q.x,y:q.y+dy}));
 add('Front',W,H,[{x:0,y:0,r:3},{x:W,y:0,r:3},...low(0)],[...lace,...riv(a,tabY)],{ly:H*.65,marks:[[a,H-E-9,a,H-E-3]]});
 const arc=[];for(let i=0;i<=M;i++){const t=Math.PI*i/M;arc.push({x:a-fa*Math.cos(t),y:F-F*Math.sin(t)})}
 add('Back and flap',W,H+Y0,[{x:0,y:Y0,r:3},{x:fx,y:Y0,r:6},...arc,{x:W-fx,y:Y0,r:6},{x:W,y:Y0,r:3},...low(Y0)],lace.map(h=>({...h,y:R(h.y+Y0)})),{ly:Y0+H*.4,split:1,cuts:[slot(a,F-slotY,s.ring+4,6)],marks:[[fx,Y0,W-fx,Y0],[a,H+Y0-E-9,a,H+Y0-E-3]]});
 const sl=s.strapW+2,fits=(D-sl)/2>=E+lw/2+2;
 add('Side and base strip',L,D,box(L,D),S.flatMap(x=>[H_(x,E,'lace'),H_(x,D-E,'lace')]),{lx:L/2,ly:D/2,split:1,cuts:[45,70,L-70,L-45].map(x=>slot(x,D/2,4,sl))});
 add('Ring tab',tw,tl,box(tw,tl,3,3,3,3),[...riv(tw/2,0),...riv(tw/2,tl-28)],{vert:1});
 const rr=Math.min(6,s.strapW/2-.5);for(const _ of[0,1])add('Strap end',s.strapW,150,box(s.strapW,150,rr,rr,0,0),[8,28,100,120].map(y=>H_(s.strapW/2,y,'riv')),{vert:1,tpl:1});
 const ll=Math.ceil((L*1.55+150)/50)*50;strips.push(['Shoulder strap',s.strapL,s.strapW,1],['Lace',ll,lw,2]);
 say(fits,fits?`Strap goes down inside the bag, out through the top slot and back in through the lower one, then rivets to itself. Thread it before you punch the second pair of holes`:`The strap is too wide for this depth. Make the bag at least ${Math.ceil(sl+2*(E+lw/2+2))} mm deep or the strap narrower`);
 const ok=tabY>=12&&slotY+10+s.ring<=H-15;say(ok,ok?`Flap comes ${F} mm down the front. The ring turns sideways to go through the ${s.ring+4} mm slot`:tabY<12?'The flap is too short for the ring. Make it cover more of the front':'The ring hangs too low. Make the flap shorter, the bag taller or the ring smaller');
 say(b*b/a>E+10&&a*a/b>E+10,b*b/a>E+10&&a*a/b>E+10?`${2*n} lace holes down each seam, in pairs, the same on the front, back and side strip`:'The curve is too tight to lace round. Make the bag taller or less wide');
 say(true,`Lace holes are drawn as ${s.hole} mm pilot marks. Punch them at ${lw} mm`);
 say(true,'The edge of the side strip sits over the turned-in edge of the front and back, so the lace shows on the strip. Use fairly soft leather, as stiff veg tan will not turn in round the curve');
 say(true,'Lace the side strip from the marks at the bottom centre up each side');
 const e=E+2,fw=R(W-2*e),fh=R(H-e);
 return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[fw,fh,D],seam:0,laceL:2*ll,lineL:L,strips,draw:dims=>{
  const P=(k,j)=>`M${R(a-a*k)} 0`+U.map(q=>`L${R(a+(q.x-a)*k)} ${R(q.y*j)}`).join('')+`L${R(a+a*k)} 0Z`,up=Math.min(H*.7,W*.6),sp=`M16 6C${R(W*.08)} ${R(-up*1.3)} ${R(W*.92)} ${R(-up*1.3)} ${W-16} 6`,k=(a-e/2)/(a-E),j=(H-e/2)/(H-E);let ls='';for(let i=0;i<lace.length;i+=2){const f=h=>`${R(a+(h.x-a)*k)} ${R(h.y*j)}`;ls+=`M${f(lace[i])}L${f(lace[i+1])}`}
  const fl=`M${fx} 0`+arc.map(q=>`L${R(q.x)} ${R(F-q.y)}`).join('')+'Z',rc=slotY+10+s.ring/2,x=`<path d="${sp}" fill="none" stroke="#3b1c0b" stroke-width="11"/><path d="${sp}" fill="none" stroke="#8a4d27" stroke-width="9.6"/><path d="${P(1,1)}" fill="#7d4322" stroke="#3b1c0b" stroke-width=".8"/><path d="${P(1-e/a,1-e/H)}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".8"/><path d="${ls}" fill="none" stroke="#e8c08a" stroke-width="${R(lw*.9)}" stroke-linecap="round"/><path d="${fl}" fill="#a9652f" stroke="#3b1c0b" stroke-width=".9"/><rect x="${R(a-s.ring/2-2)}" y="${slotY-3}" width="${s.ring+4}" height="6" rx="3" fill="#2b1509"/><circle cx="${a}" cy="${R(rc)}" r="${R(s.ring/2-2.5)}" fill="none" stroke="#6b665a" stroke-width="6"/><circle cx="${a}" cy="${R(rc)}" r="${R(s.ring/2-2.5)}" fill="none" stroke="#d9d4c5" stroke-width="4.8"/><rect x="${R(a-tw/2)}" y="${slotY-1}" width="${tw}" height="15" fill="#b9773f" stroke="#3b1c0b" stroke-width=".7"/>`;
  return miniFrame(W,H+up,0,-up,[['h',0,R(W),R(H),MM(fw)],['v',0,R(H),0,MM(fh)]],x,dims,'Finished half-moon bag')}})}
// ---- hanging wash roll: three flat pockets on a long back
function buildRoll(s){
 const o=s.off,p=s.pitch,pieces=[],checks=[],say=(ok,t)=>checks.push([ok,t]),H_=(x,y,d)=>({x:R(x),y:R(y),d}),add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra});
 const q=Math.round((s.bw-2*o)/p),W=q*p+2*o,H=s.bh,head=60,tier=(H-head-6)/3,ph=Math.floor((tier-14-2*o)/p)*p+2*o,u=[],back=[],Y=[];
 for(let y=o;y<=ph-o+.01;y+=p)u.push(H_(o,y,'v'),H_(W-o,y,'v'));for(let i=1;i<q;i++)u.push(H_(o+i*p,ph-o,'h'));
 for(let k=0;k<3;k++){const y=R(H-6-ph-k*tier);Y.push(y);for(const h of u)back.push(H_(h.x,h.y+y,h.d));add('Pocket',W,ph,box(W,ph),u,{})}
 back.push(H_(W/2,20,'grom'));for(const d of[-7,7])back.push(H_(W/2+d,46,'riv'));
 add('Back',W,H,box(W,H,8,8,8,8),back,{lx:W*.2,ly:22,marks:[0,1].map(k=>[0,R(Y[k]-7),W,R(Y[k]-7)])});
 say(ph>=70,ph>=70?`Three pockets, each ${R(W-2*o)} × ${R(ph-o)} mm inside`:'Pockets are too shallow. Make the roll longer');say(true,`Hangs from the ${s.grom||8} mm eyelet at the top. Folds up on the two green lines to about ${Math.round(tier+head)} mm tall`);say(true,'Fix the middle of the tie to the two rivet holes below the eyelet');say(true,'The pockets are flat, so it suits razors, brushes, tubes and sachets, not bottles');
 return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,Math.round(tier+head)],seam:3*u.length*p,strips:[['Tie',s.strapL,s.strapW,1]],draw:dims=>{const st=`M${back.filter(h=>h.d=='v').map(h=>`${h.x} ${h.y-1.6}v3.2`).join('M')}M${back.filter(h=>h.d=='h').map(h=>`${h.x-1.6} ${h.y}h3.2`).join('M')}`;
  let x=`<path d="${dOf(outline(box(W,H,8,8,8,8)))}" fill="#8f552b" stroke="#3b1c0b" stroke-width="1"/>`;const it=[[.14,16,58,'#d9d4c5'],[.3,22,44,'#3f8f86'],[.52,12,66,'#24456b'],[.72,26,40,'#e9c33c'],[.88,10,60,'#d5562f']];
  Y.forEach((y,k)=>{it.forEach((z,i)=>{if((i+k)%3)x+=`<rect x="${R(W*z[0]-z[1]/2)}" y="${R(y-z[2]*.42)}" width="${z[1]}" height="${z[2]}" rx="4" fill="${z[3]}"/>`});x+=`<rect y="${y}" width="${R(W)}" height="${ph}" fill="${k%2?'#c08040':'#b9773f'}" stroke="#3b1c0b" stroke-width="1"/>`});
  x+=`<path d="${st}" stroke="#f7d774" stroke-width="1.2" stroke-linecap="round"/><circle cx="${W/2}" cy="20" r="8" fill="#d9d4c5" stroke="#6b665a"/><circle cx="${W/2}" cy="20" r="4.6" fill="#16181d"/><path d="M${W/2-12} 46h24" stroke="#6b3819" stroke-width="9" stroke-linecap="round"/>`;return miniFrame(W,H,0,0,sized(0,0,W,H),x,dims,'Finished wash roll, open')}})}
// ---- dopp kits
function buildDopp(s){
 const o=s.off,p=s.pitch,W=s.bw,pieces=[],checks=[],say=(ok,t)=>checks.push([ok,t]),H_=(x,y,d)=>({x:R(x),y:R(y),d});
 const add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra});
 // the gap for the zip is set so the first hole each side of it lands one offset in from the edge
 const zipGap=(f)=>{let g=0,j=0;while(g<8){g=2*(f(j)-o);j++}return R(g)};
 const zipMsg=g=>say(true,`Zip gap is ${g} mm. Sew the zip tape behind both edges: use a zip about ${Math.ceil((W+30)/10)*10} mm long`);
 if(s.form=='corner'){ // one piece, with a notch at each corner that closes up into the depth
  const m=Math.max(2,Math.round(s.bd/2/p)),a=m*p,D=2*a,n=Math.max(4,Math.round(s.bh/p)),H=n*p,k=Math.max(1,Math.ceil((8/2+o)/p));
  const g=R(2*(k*p-o)),b1=a-o-g/2,b=D-2*o,wall=H+2*o,PW=W+D,PH=2*b1+2*wall+b,y1=b1+wall,y2=y1+b,y3=y2+wall,hs=[],put=(x,y,d)=>{for(const X of[x,PW-x])if(!hs.some(q=>Math.hypot(q.x-X,q.y-y)<.1))hs.push(H_(X,y,d))};
  say(b1>=6&&b>=12,b1>=6&&b>=12?`Finished size about ${R(W)} × ${H} × ${D} mm, rounded so the corner seams match`:'Too shallow for this offset. Make it deeper');
  for(const[top,bot]of[[b1+o,y1-o],[y2+o,y3-o]]){for(let i=0;i<=n;i++)put(o,top+i*p,'v');for(let i=1;i<=m;i++){put(o+i*p,top,'h');put(o+i*p,bot,'h')}}
  for(let i=1;i<m;i++){put(a+o,y1-o+i*p,'v');put(a+o,y2+o-i*p,'v')}put(a+o,(y1+y2)/2,'v');
  for(let i=1;b1+o-i*p>=o-.01;i++){put(a+o,b1+o-i*p,'v');put(a+o,y3-o+i*p,'v')}
  const nz=Math.round((W-2*o)/p);for(let i=1;i<nz;i++)for(const y of[o,PH-o])hs.push(H_(a+o+(W-2*o)*i/nz,y,'h'));
  const v=[[a,0],[PW-a,0],[PW-a,b1],[PW,b1],[PW,y1],[PW-a,y1],[PW-a,y2],[PW,y2],[PW,y3],[PW-a,y3],[PW-a,PH],[a,PH],[a,y3],[0,y3],[0,y2],[a,y2],[a,y1],[0,y1],[0,b1],[a,b1]].map(q=>({x:q[0],y:q[1]}));
  add('Body',PW,PH,v,hs,{lx:PW/2,ly:b1+wall*.4,marks:[b1+o,y1-o,y2+o,y3-o].map(y=>[a+o+3,y,PW-a-o-3,y])});
  zipMsg(g);say(true,'Sew the zip in first while it is flat. Then sew the end seams, then close each corner by sewing the notch edges together');say(true,`Each corner has ${m} stitch gaps on both edges, so they match`);
  return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,H,D],seam:(2*n+8*m)*p+2*W,dopp:{W,H,D,r:0,g,ends:null}})}
 // two end panels, and a body that wraps round them from one side of the zip to the other
 let D=s.bd,H=s.bh,rr,N;
 if(s.form=='barrel'){N=Math.max(12,Math.round(Math.PI*(D-2*o)/p));D=H=N*p/Math.PI+2*o;rr=D/2}
 else{rr=Math.min(Math.max(s.br,o+2),D/2-3,H/2-3);const per=h=>2*(D-2*rr)+2*(h-2*rr)+2*Math.PI*(rr-o);N=Math.ceil(per(H)/p);H+=(N*p-per(H))/2}
 const rho=rr-o,L=N*p,ft=D/2-rr,arc=Math.PI*rho/2,sd=H-2*rr,mid=ft+arc+sd/2;
 const at=t=>{t=(t%L+L)%L;if(t>L/2+1e-9){const[x,y,d]=at(L-t);return[D-x,y,d]}if(t<=ft)return[D/2+t,o,'h'];t-=ft;if(t<=arc){const a=t/rho;return[D-rr+rho*Math.sin(a),rr-rho*Math.cos(a),a>.8?'v':'h']}t-=arc;if(t<=sd)return[D-o,rr+t,'v'];t-=sd;if(t<=arc){const a=t/rho;return[D-rr+rho*Math.cos(a),H-rr+rho*Math.sin(a),a<.8?'v':'h']}return[D-rr-(t-arc),H-o,'h']};
 const g=zipGap(j=>(j+.5)*p),BL=L-g,BW=W+4*o,ring=[];for(let i=0;i<N;i++)ring.push(H_(...at((i+.5)*p)));
 const body=[];for(let i=0;i<N;i++){const y=(i+.5)*p-g/2;if(y>=o-.01&&y<=BL-o+.01)body.push(H_(o,y,'v'),H_(BW-o,y,'v'))}
 const x0=2*o+4,nz=Math.round((BW-2*x0)/p);for(let i=0;i<=nz;i++)for(const y of[o,BL-o])body.push(H_(x0+(BW-2*x0)*i/nz,y,'h'));
 let seam=2*L+2*W,hd=null;const endH=[...ring];
 if(s.hdl){const sw=s.strapW,bl=24,xl=o+7,len=D-2*xl+28,ok=D-2*xl>=2*bl+20&&sw>=2*o+4&&H-2*rr*.3>sw+20;say(ok,ok?`Grab handle on one end, ${R(len)} × ${sw} mm. It bows out about 20 mm so you can get your fingers in`:'Not enough room for the grab handle. Make the end bigger or the handle wider');
  if(ok){const nx=Math.floor((bl-2*o)/p)||1,ny=Math.max(1,Math.round((sw-2*o)/p)),b=[];for(let i=0;i<=nx;i++)b.push([o+i*p,o,'h'],[o+i*p,sw-o,'h']);for(let i=1;i<ny;i++)for(const x of[o,o+nx*p])b.push([x,o+(sw-2*o)*i/ny,'v']);
   const hh=[];for(const q of b){hh.push(H_(q[0],q[1],q[2]),H_(len-q[0],q[1],q[2]));endH.push(H_(xl+q[0],H/2-sw/2+q[1],q[2]),H_(D-xl-q[0],H/2-sw/2+q[1],q[2]))}
   add('Grab handle',len,sw,box(len,sw,3,3,3,3),hh,{ly:sw/2});hd={xl,sw,bl};seam+=2*b.length*p}}
 if(s.ipk){let pn=Math.floor((W*.65-2*o)/p);const pw=pn*p+2*o,ph=Math.floor((Math.min(H*.62,sd+arc)-2*o)/p)*p+2*o;if(ph<45||pw<45)say(false,'Inside pocket: not enough room on this size');else{const q=[];for(let y=o;y<=ph-o+.01;y+=p)q.push(H_(o,y,'v'),H_(pw-o,y,'v'));for(let x=o+p;x<pw-o-.01;x+=p)q.push(H_(x,ph-o,'h'));
  const X=(BW-pw)/2,Y=mid-g/2-ph/2;add('Inside pocket',pw,ph,box(pw,ph,0,0,3,3),q,{at:[X,Y]});for(const h of q)body.push(H_(X+h.x,Y+h.y,h.d));seam+=q.length*p;say(true,`Inside pocket ${R(pw)} × ${R(ph)} mm, on the back`)}}
 const tick=[[D/2,o+3,D/2,o+8],[D/2,H-o-8,D/2,H-o-3]];
 add('End',D,H,box(D,H,rr,rr,rr,rr),endH,{marks:tick,ly:hd?H/2-hd.sw/2-10:H*.3});add('End',D,H,box(D,H,rr,rr,rr,rr),ring,{marks:tick,ly:H*.3});
 const flat=[ft+arc-g/2,ft+arc+sd-g/2].flatMap(y=>[y,BL-y]).filter(y=>y>o+6&&y<BL-o-6);
 add('Body',BW,BL,box(BW,BL),body,{ly:Math.min(BL/2-8,o+16),marks:[[2*o,0,2*o,BL],[BW-2*o,0,BW-2*o,BL],[2*o,BL/2,BW-2*o,BL/2]]});
 if(rho<12)say(false,'Corners are too tight to turn the body around. Use a corner radius of 16 mm or more');
 say(true,`Body is one length of leather, ${R(BL)} × ${R(BW)} mm. Fold up ${2*o} mm along both long edges, then match its centre line to the mark at the bottom of each end`);
 say(true,`${N} holes round each end: ${body.filter(h=>h.x==R(o)).length} go to the body and ${N-body.filter(h=>h.x==R(o)).length} at the top catch the ends of the zip`);zipMsg(g);
 say(true,'Sew the zip to the body first'+(hd?', and the handle to its end panel':'')+'. Open the zip before you sew on the second end');
 return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,H,D],seam,dopp:{W,H,D,r:rr,g,ends:ring,hd,ipk:pieces.find(q=>q.name=='Inside pocket')}})}
function viewDopp(m,s,dims=1){const{W,H,D,r,ends,hd}=m.dopp,kx=.5,ky=-.27,T=(x,y,X=0)=>[X+x*kx,y+x*ky],P=flatPts(outline(box(D,H,r,r,r,r))),A=P.map(q=>T(q[0],q[1])),B=P.map(q=>T(q[0],q[1],W));
 const hull=pts=>{pts=[...pts].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const c=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),h=l=>{const q=[];for(const p of l){while(q.length>1&&c(q[q.length-2],q[q.length-1],p)<=0)q.pop();q.push(p)}q.pop();return q};return[...h(pts),...h([...pts].reverse())]};
 const d=a=>'M'+a.map(q=>R(q[0])+' '+R(q[1])).join('L')+'Z',L=(a,b)=>`M${R(a[0])} ${R(a[1])}L${R(b[0])} ${R(b[1])}`,fs=Math.max(5,W/30),tx=`font-size="${fs}" fill="#fff" font-family="DM Sans,sans-serif" font-weight="500"`,top=D*-ky,a=dims?fs*2.4:2;
 let x=`<path d="${d(hull([...A,...B]))}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".8"/>`;
 if(D-2*r>6)x+=`<path d="${d([T(r,0),T(D-r,0),T(D-r,0,W),T(r,0,W)])}" fill="#c98a50"/>`;
 x+=`<path d="${L(T(D/2,0),T(D/2,0,W))}" stroke="#2b2b2e" stroke-width="7"/><path d="${L(T(D/2,0),T(D/2,0,W))}" stroke="#d9d4c5" stroke-width="3" stroke-dasharray="1.6 1.2"/>`;for(const e of[-9,9])x+=`<path d="${L(T(D/2+e,0,4),T(D/2+e,0,W-4))}" stroke="#f7d774" stroke-width=".9" stroke-dasharray="3 2"/>`;
 x+=`<path d="${d(B)}" fill="#8f552b" stroke="#3b1c0b" stroke-width=".8"/>`;
 if(ends)x+=ends.map(h=>{const q=T(h.x,h.y,W);return`<circle cx="${R(q[0])}" cy="${R(q[1])}" r=".9" fill="#f7d774"/>`}).join('');else x+=`<path d="${L(T(D/2,2,W),T(D/2,H-2,W))}" stroke="#3b1c0b" stroke-width=".9"/><path d="${L(T(D/2-4,3,W),T(D/2-4,H-3,W))}${L(T(D/2+4,3,W),T(D/2+4,H-3,W))}" stroke="#f7d774" stroke-width="1" stroke-dasharray="3 2"/>`;
 if(hd){const u=T(hd.xl+4,H/2,W),w=T(D-hd.xl-4,H/2,W),c=[(u[0]+w[0])/2+20,(u[1]+w[1])/2+2],q=`M${R(u[0])} ${R(u[1])}Q${R(c[0])} ${R(c[1]+6)} ${R(w[0])} ${R(w[1])}`;x+=`<path d="${q}" fill="none" stroke="#3b1c0b" stroke-width="${hd.sw*.72+1.4}"/><path d="${q}" fill="none" stroke="#b9773f" stroke-width="${hd.sw*.72}"/>`}
 const z=T(D/2,0,W);x+=`<rect x="${R(z[0]-20)}" y="${R(z[1]-2.5)}" width="12" height="5" rx="2" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/>`;
 return`<svg viewBox="-4 ${R(-top-5)} ${R(W+D*kx+(hd?26:10))} ${R(top+H+9)}"${meas(sized(0,0,W,H))} role="img" aria-label="${dims?'Finished dopp kit':''}">${x}</svg>`}
// ---- snap card wallet and trucker wallet
function buildMini(s){
 const o=s.off,p=s.pitch,r=s.r,pieces=[],checks=[],say=(ok,t)=>checks.push([ok,t]),H_=(x,y,d)=>({x:R(x),y:R(y),d}),up=v=>Math.ceil((v-2*o)/p-1e-6)*p+2*o,cq=r>o?r-(r-o)/Math.SQRT2:o;
 const add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra}),step=Math.max(p,Math.round(s.step/p)*p);
 // holes up both sides and along the bottom of a piece w wide and h tall, pulled in at rounded bottom corners
 const cup=(w,h,round)=>{const a=[];for(let y=h-o-p;y>=1.5;y-=p)a.push(H_(o,y,'v'),H_(w-o,y,'v'));const n=Math.round((w-2*o)/p);for(let i=0;i<=n;i++){const e=round&&(i==0||i==n);a.push(H_(e?(i?w-cq:cq):o+i*p,e?h-cq:h-o,'h'))}return a};
 const st=hs=>`<path d="${hs.filter(h=>h.d=='v'||h.d=='h').map(h=>h.d=='h'?`M${h.x-1.5} ${h.y}h3`:`M${h.x} ${h.y-1.5}v3`).join('')}" stroke="#f7d774" stroke-width=".9" stroke-linecap="round" fill="none"/>`,snap=(x,y)=>`<circle cx="${R(x)}" cy="${R(y)}" r="5" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/>`,C=['#24456b','#d5562f','#e9c33c','#3f8f86','#5b3a63','#dfe7ea'];
 const frame=(w,h,y0,ms,body,dims)=>miniFrame(w,h,0,y0,ms,body,dims,'Finished wallet');
 if(s.form=='flap'){
  const W=up(s.cardW+s.ease+2*o),H=up(o+s.cardH+8),k=Math.min(2,s.pk),hs=[0,1,2].map(i=>R(o+s.cardH-4-i*step)).slice(0,3),last=hs[k],top=H-last,popY=top+11,F=popY+12,cards=4+k*2+(s.pkb?2:0),stack=s.ts+(k+1)*s.tp+(s.pkb?s.tp:0)+cards*.4,wrap=Math.ceil(stack*1.25),Y0=F+wrap,seam=cup(W,H,1).length*p;
  const back=cup(W,H,1).map(h=>({...h,y:R(h.y+Y0)}));back.push(H_(W/2,12,'pop'));
  add('Back and flap',W,H+Y0,box(W,H+Y0,8,8,r,r),back,{ly:F-6>24?F-6:22,marks:[[0,F,W,F],[0,Y0,W,Y0]]});
  hs.slice(0,k+1).forEach((h,i)=>{const q=cup(W,h,1);if(i==k)q.push(H_(W/2,11,'pop'));add(i?'Card pocket':'Main pocket',W,h,withNotch(box(W,h,0,0,r,r),W,i==0&&k>0,9),q,{ly:i==k?22:16,i})});
  if(s.pkb){const h=hs[1];add('Back pocket',W,h,box(W,h,0,0,r,r),cup(W,h,1),{})}
  say(last>=26,`Holds about ${cards} cards in ${k+1+(s.pkb?1:0)} pockets, about ${Math.round(stack)} mm thick when full`);if(k)say(true,'The main pocket has a thumb notch so you can push cards up');say(true,'Every pocket shares one seam round the sides and bottom, so sew it all in one go');say(true,'Fit the popper stud to the front pocket before you sew. The cap goes in the flap');
  return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,H,stack],seam,draw:dims=>{const lift=dims?0:0;let x=`<path d="${dOf(outline(box(W,H,0,0,r,r)))}" fill="#7d4322" stroke="#3b1c0b" stroke-width=".7"/>`;
    hs.slice(0,k+1).forEach((h,i)=>{x+=`<g transform="translate(0 ${R(H-h)})"><path d="${dOf(outline(box(W,h,0,0,r,r)))}" fill="${i%2?'#b9773f':'#a9652f'}" stroke="#3b1c0b" stroke-width=".7"/></g>`});x+=st(cup(W,H,1).filter(h=>h.y>F-4));
    x+=`<path d="${dOf(outline(box(W,F,3,3,8,8)))}" fill="#c08040" stroke="#3b1c0b" stroke-width=".8"/>`+snap(W/2,popY);return frame(W,H,0,sized(0,0,W,H),x,dims)}})}
 // trucker: two halves joined at a fold along the long edge, each with a full-width note pocket that opens at the fold
 const q=Math.ceil((s.cardW+s.ease)/p),W=2*q*p+2*o,mid=W/2,ch=s.cardH,d=ch-s.expose,k=s.pk,nt=NOTES[s.note],strip=16;
 const LH=up(Math.max(k?o+(k-1)*step+ch+3:0,nt?nt[1]+o+1:60)),stack=s.tl+Math.min(k,Math.ceil((d+o)/step-1e-6))*s.tp+k*.8+1,coinT=s.tl+2*s.tp+4,side2=s.tcoin?coinT:s.pkb?stack:s.tl+1,gap=pieces.gap=s.autoGap?Math.ceil(stack+side2+2):s.gap,Hh=LH+strip,TH=2*Hh+gap,Yl=Hh+gap,rim=cup(W,LH,0),both=!!s.pkb&&!s.tcoin,mk=[],cards=[];
 const lin=on=>{const a=[...rim],put=(x,y,dd)=>{if(!a.some(h=>Math.hypot(h.x-x,h.y-y)<.1))a.push(H_(x,y,dd))};if(on){for(let i=2;i<=k;i++)for(let j=1;j<2*q;j++){const x=o+j*p;if(x>o+5&&x<W-o-5)put(x,LH-o-(i-1)*step,'h')}if(k)for(let y=LH-o-p;y>=LH-(o+(k-1)*step+d)+1.5;y-=p)put(mid,y,'v')}return a};
 const la=lin(1),lb=lin(both);let cp=null;
 if(s.tcoin){const inx=2*p,cb=p*Math.ceil((o+2)/p-1e-6),w=R(W-2*inx),h=R(LH-cb-3),fh=R(h-o-6),lid=R(.6*h),dip=R(.05*h),leg=o+s.gOpen/2,fr=cup(w,fh,0),tY=LH-cb-h,popY=Math.max(lid-11,o+14),n=Math.round((w-2*o)/p),row=[];for(let i=0;i<=n;i++)row.push(H_(o+i*p,o,'h'));
  for(const z of fr)lb.push(H_(inx+z.x,LH-cb-fh+z.y,z.d));for(const z of row)lb.push(H_(inx+z.x,tY+z.y,z.d));
  add('Inner coin pocket',w,fh,box(w,fh),[...fr,H_(w/2,popY-(h-fh),'pop')],{ly:fh-9});const g=[];for(const z of fr)if(z.x==o&&z.y<fh-o-.1)g.push(z,H_(2*leg-z.x,z.y,'v'));for(let x=o;x<=leg-1.5;x+=p)g.push(H_(x,fh-o,'h'),H_(2*leg-x,fh-o,'h'));
  for(const _ of[0,1])add('Inner coin side',2*leg,fh,box(2*leg,fh),g,{marks:[[leg,0,leg,fh]],vert:1});
  add('Coin lid',w,lid,[{x:0,y:0},{x:w,y:0},{x:w,y:lid-dip},{x:0,y:lid-dip,arc:(w*w/4+dip*dip)/(2*dip),sw:1}],[...row,H_(w/2,popY,'pop')],{ly:10});cp={inx,tY,w,h,fh,lid,dip,popY,fr,row,yF:LH-cb-fh};
  say(true,`Coin pocket ${w} × ${h} mm with folded sides, opposite the cards`)}
 add('Note pocket',W,LH,box(W,LH),la,{});add('Note pocket',W,LH,box(W,LH),lb,{});
 for(let c=0;c<(both?2:1);c++)for(let i=1;i<=k;i++){const f=o+(i-1)*step,ph=d+o,py=LH-(f+d),tee=s.tee&&i>1,ins=o+4,wing=Math.min(step+8,d),hs=[],put=(x,y,dd)=>{if(!hs.some(h=>Math.hypot(h.x-x,h.y-y)<.1))hs.push(H_(x,y,dd))};
  for(let y=LH-o-p;y>=1.5;y-=p){const yy=y-py;if(yy>=1.5&&yy<=(tee?wing:ph)-1.5&&(tee||yy<=ph-o+.01)){put(o,yy,'v');put(W-o,yy,'v')}if(yy>=1.5&&yy<=ph-o+.01)put(mid,yy,'v')}
  for(let j=0;j<=2*q;j++){const x=o+j*p;if(i==1||(x>ins+1.5&&x<W-ins-1.5))put(x,ph-o,'h')}
  add(i==1?'Front pocket':tee?'T pocket':'Pocket',W,ph,tee?[{x:0,y:0},{x:W,y:0},{x:W,y:wing},{x:W-ins,y:wing},{x:W-ins,y:ph},{x:ins,y:ph},{x:ins,y:wing},{x:0,y:wing}]:box(W,ph),hs,{lx:W/4,py,i,half:c});for(const m2 of[0,1])cards.push([i,c,o+m2*q*p+(q*p-s.cardW)/2,LH-f-ch])}
 const out=[];for(const h of rim)out.push(H_(h.x,h.y+Yl,h.d),H_(W-h.x,TH-h.y-Yl,h.d));for(const x of[W*.2,W*.8])out.push(H_(x,TH-8,'pop'),H_(x,8,'pop'));if(s.grom)out.push(H_(9.5+s.grom*.2,10,'grom'));
 add('Outer',W,TH,box(W,TH,r,r,r,r),out,{ly:Hh*.45,marks:[[0,Hh,W,Hh],[0,Yl,W,Yl]]});
 say(true,`${k*2*(both?2:1)} card pockets and two full-width note pockets that open at the fold`);if(nt)say(nt[0]+4<=W-2*o,`${s.note} notes lie flat: ${R(W-2*o)} × ${R(LH-o)} mm inside each note pocket`);
 say(true,'Two poppers close it along the open edge, in a 16 mm strip clear of the pockets');if(s.grom)say(true,`The ${s.grom} mm hole in the corner is for a chain eyelet. Leave it out if you don't want a chain`);say(true,'Sew the card pockets to the note pocket first, then sew each note pocket to the outer along the sides and bottom, leaving the fold side open');
 return finish(pieces,[],checks,s,{P:W,H:TH,TW:W,LW:W,off0:0,closed:[W,Hh+gap/2,stack+side2+2*s.ts],seam:(rim.length*2+(la.length-rim.length)+(lb.length-rim.length))*p,draw:dims=>{
   const half=c=>{let x=`<path d="${dOf(outline(box(W,LH)))}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".7"/>`;if(!c||both)for(let i=k;i>=1;i--){for(const z of cards.filter(z=>z[0]==i&&z[1]==0))x+=`<rect x="${R(z[2])}" y="${R(z[3])}" width="${s.cardW}" height="${ch}" rx="3.2" fill="${C[(i+c*2+(z[2]>mid?3:0))%6]}"/>`;const q2=pieces.find(z=>z.i==i&&z.half==0);x+=`<g transform="translate(0 ${R(q2.py)})"><path d="${dOf(q2.c)}" fill="${i%2?'#c08040':'#a9652f'}" stroke="#3b1c0b" stroke-width=".7"/>${st(q2.holes)}</g>`}
    if(c&&cp)x+=`<g transform="translate(${cp.inx} ${R(cp.yF)})"><path d="${dOf(outline(box(cp.w,cp.fh)))}" fill="#c08040" stroke="#3b1c0b" stroke-width=".7"/>${st(cp.fr)}</g><g transform="translate(${cp.inx} ${R(cp.tY)})"><path d="${dOf(pieces.find(z=>z.name=='Coin lid').c)}" fill="#a9652f" stroke="#3b1c0b" stroke-width=".7"/>${st(cp.row)}${snap(cp.w/2,cp.popY)}</g>`;return x+st(rim)};
   let x=`<path d="${dOf(outline(box(W,TH,r,r,r,r)))}" fill="#7d4322" stroke="#3b1c0b" stroke-width=".8"/><g transform="translate(0 ${R(Yl)})">${half(0)}</g><g transform="translate(${R(W)} ${R(Hh)}) rotate(180)">${half(1)}</g>`;for(const h of out)if(h.d=='pop')x+=snap(h.x,h.y);else if(h.d=='grom')x+=`<circle cx="${h.x}" cy="${h.y}" r="${s.grom/2+1.6}" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/><circle cx="${h.x}" cy="${h.y}" r="${R(Math.max(.5,s.grom/2-.6))}" fill="#16181d"/>`;
   return frame(W,TH,0,sized(0,0,W,TH),x,dims)}})}
// ---- pen holders
function buildPen(s){
 const o=s.off,p=s.pitch,pieces=[],checks=[],strips=[],say=(ok,t)=>checks.push([ok,t]),H_=(x,y,d)=>({x:R(x),y:R(y),d});
 const add=(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra});
 const stitch=hs=>`<path d="${hs.filter(h=>h.d=='v'||h.d=='h').map(h=>h.d=='h'?`M${h.x-1.4} ${h.y}h2.8`:`M${h.x} ${h.y-1.4}v2.8`).join('')}" stroke="#f7d774" stroke-width=".9" stroke-linecap="round"/>`;
 const frame=(w,h,x0,y0,ms,body,dims)=>miniFrame(w,h,x0,y0,ms,body,dims,'Finished pen holder');
 const pen=(cx,top,bot,i)=>{const w=s.penD,c=['#24456b','#2b2b2e','#d5562f','#3f8f86','#e9c33c','#5b3a63'][i%6],rc=(x,y,W,H,r,q)=>`<rect x="${R(x)}" y="${R(y)}" width="${R(W)}" height="${R(H)}" rx="${R(r)}" fill="${q}"/>`;return rc(cx-w/2,top,w,bot-top,w*.4,c)+rc(cx-w*.3,top+w*.34,w*.6,1.1,.5,'#d9d4c5')+rc(cx-w/2,top+43,w,1,0,'#d9d4c5')+rc(cx-w/2,top+45.5,w,2.6,0,'#d9d4c5')+rc(cx+w*.1,top+w*.34,w*.2,34,1.2,'#d9d4c5')+`<circle cx="${R(cx+w*.2)}" cy="${R(top+w*.34+33)}" r="${R(w*.15)}" fill="#d9d4c5" stroke="#6b665a" stroke-width=".3"/>`};
 if(s.form=='pot'){
  const q=Math.max(4,Math.round((s.potS-2*o)/p)),S=q*p+2*o,n=Math.round((s.potH-2*o)/p),H=n*p+2*o,e=2*o,TW=4*S+2*e,hs=[],base=[];
  for(let i=0;i<=n;i++)hs.push(H_(o,o+i*p,'v'),H_(TW-o,o+i*p,'v'));
  for(let k=0;k<4;k++)for(let i=1;i<q;i++)hs.push(H_(e+k*S+o+i*p,H+o,'h'));
  for(let i=1;i<q;i++)base.push(H_(o+i*p,o,'h'),H_(o+i*p,S-o,'h'),H_(o,o+i*p,'v'),H_(S-o,o+i*p,'v'));
  const v=[{x:0,y:0},{x:TW,y:0},{x:TW,y:H}];for(let k=3;k>=0;k--){const x=e+k*S;v.push({x:x+S,y:H},{x:x+S-2*o,y:H+2*o},{x:x+2*o,y:H+2*o})}v.push({x:e,y:H},{x:0,y:H});
  add('Body',TW,H+2*o,v,hs,{lx:e+S/2,ly:H*.4,marks:[...[0,1,2,3,4].map(k=>[e+k*S,0,e+k*S,H]),[e,H,TW-e,H]]});add('Base',S,S,box(S,S),base,{ly:S/2});
  say(true,`Pot is ${R(S)} × ${R(S)} mm and ${R(H)} mm tall`);say(H<s.penL-15,H<s.penL-15?`Pens ${s.penL} mm long stand about ${R(s.penL-H)} mm above the rim`:`The pot is too tall for ${s.penL} mm pens to stand clear of the rim`);
  say(true,`Fold the four bottom flaps in, sit the base on them and sew it down, ${q-1} holes a side. Sew the corner seam last`);say(s.ts>=2,s.ts>=2?'Leather this thick should stand up on its own':'Use 2 mm leather or thicker so the pot stands up on its own');
  return finish(pieces,[],checks,s,{P:S,H,TW,LW:TW,off0:0,closed:[S,H,S],seam:(n+4*q)*p,draw:dims=>{const k=S*.42,j=S*.2,up=Math.max(0,s.penL-H);let x=`<path d="M0 0L${R(k)} ${R(-j)}H${R(S+k)}L${R(S)} 0Z" fill="#4a2712"/>`;[.25,.5,.78].forEach((f,i)=>x+=pen(S*f+k*.5,-up+i*7-j*.5,H*.5,i));
   x+=`<path d="M${R(S)} 0L${R(S+k)} ${R(-j)}V${R(H-j)}L${R(S)} ${R(H)}Z" fill="#8f552b" stroke="#3b1c0b" stroke-width=".7"/><rect width="${R(S)}" height="${R(H)}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".7"/>`+stitch(hs.filter(h=>h.x==R(o)).map(h=>({...h})));return frame(S+k,H+up+j,0,-up-j,sized(0,0,S,H),x,dims)}})}
 // sleeves, cases and rolls: a channel for each pen between a front and a back
 const N=s.pens,c=Math.ceil((Math.PI*(s.penD+s.ts)/2+2)/p)*p,W=N*c+2*o,roll=s.form=='roll',flap=s.flap&&!roll,up=v=>Math.ceil((v-2*o)/p-1e-6)*p+2*o;
 const hf=up(s.penL*(roll?.62:flap?.8:.75)),hs=[],n=Math.round((hf-2*o)/p); // measured from the front's top edge
 for(let j=0;j<=N;j++)for(let i=0;i<=n;i++)hs.push(H_(o+j*c,o+i*p,'v'));for(let x=o+p;x<W-o-.01;x+=p)if(!hs.some(h=>Math.abs(h.x-x)<.1&&Math.abs(h.y-(hf-o))<.1))hs.push(H_(x,hf-o,'h'));
 const seam=hs.length*p,bodyH=roll?o+s.penL+4:flap?o+s.penL+4:hf+12,wrap=roll?0:flap?R(s.penD+2*s.ts):0,F=roll?45:flap?R(bodyH-hf+32):0,mar=roll?60:0,BW=W+mar,BH=bodyH+wrap+F,Y=BH-hf;
 const back=hs.map(h=>H_(h.x,h.y+Y,h.d)),front=[...hs],popF=F-12,popY=popF-(bodyH-hf);
 if(flap&&s.close){const px=N%2?W/2:W/2;const clear=N%2==0; // on an even number a stitch line runs down the middle, so the popper moves over half a channel
  const x=clear?W/2-c/2:px;front.push(H_(x,popY,'pop'));back.push(H_(x,F-popF,'pop'));say(true,`Popper sits ${R(popY)} mm below the top of the front${clear?', over the pen channel left of centre':''}`)}
 if(roll)back.push(H_(BW-10,Y+hf/2-7,'riv'),H_(BW-10,Y+hf/2+7,'riv'));
 add(roll?'Pen pockets':'Front',W,hf,box(W,hf,0,0,roll?0:3,3),front,{ly:flap?popY+12:10,...(N<3&&!roll?{vert:1}:{})});
 add(flap?'Back and flap':'Back',BW,BH,box(BW,BH,flap||roll?6:3,flap||roll?6:3,3,3),back,{ly:roll?56:flap?F+wrap+10:7,marks:F?[[0,F,BW,F],...(wrap?[[0,F+wrap,BW,F+wrap]]:[])]:[]});
 if(roll)strips.push(['Tie',s.strapL,s.strapW,1]);
 say(true,`Each pen channel is ${R(c)} mm between stitch lines, for a pen ${s.penD} mm thick`);
 say(true,flap?`The flap covers the pens completely and comes ${R(F-(bodyH-hf))} mm down the front`:roll?'Fold the top 45 mm down over the pen tops, then roll it up from the left and tie it':`${R(s.penL-hf+2*o)} mm of each pen shows above the front`);
 if(roll)say(true,'Fix the middle of the tie to the two rivet holes on the right-hand edge. The plain 60 mm there wraps round the outside');
 return finish(pieces,[],checks,s,{P:W,H:bodyH,TW:W,LW:W,off0:0,closed:roll?[BW,bodyH]:[W,bodyH,s.penD+2*s.ts].filter((x,i)=>i<2),seam,strips,draw:dims=>{const top=o+s.penL-bodyH,H=bodyH,y0=H-hf;let x='';
   if(roll){x=`<path d="M${R(BW-10)} ${R(y0+hf/2)}q30 -12 44 6M${R(BW-10)} ${R(y0+hf/2)}q28 16 42 26" fill="none" stroke="#8a4d27" stroke-width="${Math.min(s.strapW,8)}" stroke-linecap="round"/>`}
   x+=`<path transform="translate(0 ${R(roll?-F:0)})" d="${dOf(outline(box(BW,H+(roll?F:0),6,6,3,3)))}" fill="#8f552b" stroke="#3b1c0b" stroke-width=".8"/>`;if(roll)x+=`<path d="M0 0H${R(BW)}" stroke="#3b1c0b" stroke-width=".6" stroke-dasharray="3 2"/>`;
   if(!flap||!dims)for(let i=0;i<N;i++)x+=pen(o+c*(i+.5),H-o-s.penL,H-o-2,i);
   x+=`<g transform="translate(0 ${R(y0)})"><path d="${dOf(outline(box(W,hf,0,0,3,3)))}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".8"/>${stitch(hs)}</g>`;
   if(flap&&dims){const f=hs.length&&front.find(h=>h.d=='pop');x+=`<path d="${dOf(outline(box(W,F,2,2,6,6)))}" fill="#a9652f" stroke="#3b1c0b" stroke-width=".8"/>`+(f?`<circle cx="${f.x}" cy="${R(popF)}" r="4.6" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/>`:'')}
   else if(flap)x+='';
   const over=Math.max(0,o+s.penL-H),t0=roll?F:over;return frame(roll?BW+40:BW,H+t0,0,-t0,sized(0,0,BW,H),x,dims)}})}
// ---- sunglasses cases, tool holsters and ID holders
// round corners that are not square: swap each for the two ends of its true arc
const rnd=v=>v.flatMap((p,i)=>{if(!p.r)return[p];const a=v[(i+v.length-1)%v.length],b=v[(i+1)%v.length],u=q=>{const l=Math.hypot(q.x-p.x,q.y-p.y);return[(q.x-p.x)/l,(q.y-p.y)/l]},d=u(a),e=u(b),k=p.r/Math.tan(Math.acos(d[0]*e[0]+d[1]*e[1])/2);return[{x:p.x+d[0]*k,y:p.y+d[1]*k},{x:p.x+e[0]*k,y:p.y+e[1]*k,arc:p.r,sw:(-d[0]*e[1]+d[1]*e[0])>0?1:0}]});
const kit=s=>{const o=s.off,p=s.pitch,pieces=[],checks=[],strips=[],H_=(x,y,d)=>({x:R(x),y:R(y),d});return{o,p,pieces,checks,strips,H_,say:(ok,t)=>checks.push([ok,t]),up:v=>Math.ceil((v-2*o)/p-1e-6)*p+2*o,
 add:(name,w,h,v,holes,extra)=>pieces.push({name,w:R(w),h:R(h),c:outline(v),holes,marks:[],ly:9,...extra}),
 // up both sides and along the bottom, pulled in at the rounded bottom corners
 cup:(w,h,r)=>{const a=[],q=r>o?r-(r-o)/Math.SQRT2:o,n=Math.round((w-2*o)/p);for(let y=h-o-p;y>=o-.01;y-=p)a.push(H_(o,y,'v'),H_(w-o,y,'v'));for(let i=0;i<=n;i++){const e=i==0||i==n;a.push(H_(e?(i?w-q:q):o+i*p,e?h-q:h-o,'h'))}return a},
 st:hs=>`<path d="${hs.filter(h=>h.d=='v'||h.d=='h').map(h=>h.d=='h'?`M${h.x-1.5} ${h.y}h3`:`M${h.x} ${h.y-1.5}v3`).join('')}" stroke="#f7d774" stroke-width=".9" stroke-linecap="round" fill="none"/>`,
 snap:(x,y)=>`<circle cx="${R(x)}" cy="${R(y)}" r="5.5" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/>`,
 leather:(v,c,x=0,y=0)=>`<path transform="translate(${R(x)} ${R(y)})" d="${dOf(outline(v))}" fill="${c}" stroke="#3b1c0b" stroke-width=".8"/>`}};
function buildEye(s){
 const{o,p,pieces,checks,H_,say,add,st,snap}=kit(s),W=s.bw;
 if(s.form=='sleeve'){ // one piece folded along the top edge, open at one end
  const n=Math.max(3,Math.round((s.bh-2*o)/p)),H=n*p+2*o,r=Math.min(10,o+p),q=r-(r-o)/Math.SQRT2,cut=R(Math.min(W*.18,H*.5)),hs=[],put=(x,u,d)=>hs.push(H_(x,u,d),H_(x,2*H-u,d));
  put(o<r?q:o,o<r?q:o,'h');for(let i=1;i<=n;i++)put(o,o+i*p,'v');for(let x=o+p;x<=W-cut-o+.01;x+=p)put(x,o,'h');
  add('Sleeve',W,2*H,rnd([{x:0,y:0,r},{x:W,y:0,r},{x:W,y:H},{x:W-cut,y:2*H,r:4},{x:0,y:2*H,r}]),hs,{ly:H*.45,marks:[[0,H,W,H]]});
  say(true,`Cut one piece and fold it on the green line. That fold is the top edge. Sew the closed end and along the bottom, and leave the slanted end open`);
  {const ok=H-o>=80&&W-o>=170;say(ok,ok?`Takes a standard pair, about 150 × 50 × 40 mm folded. Inside it is ${R(W-o)} × ${R(H-o)} mm laid flat`:'Smaller than a standard pair of glasses needs. Use at least 180 × 88 mm')}
  return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,H],seam:hs.length*p,draw:dims=>{
   const f=hs.filter(h=>h.y>H).map(h=>({...h,y:h.y-H}));let x=`<path d="${dOf(outline([{x:0,y:0,r:3},{x:W,y:0,r:2},{x:W,y:H,r},{x:0,y:H,r}]))}" fill="#7d4322" stroke="#3b1c0b" stroke-width=".8"/><path d="${dOf(outline(rnd([{x:0,y:0,r:3},{x:W,y:0},{x:W-cut,y:H,r:4},{x:0,y:H,r}])))}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".8"/>${st(f)}`;return miniFrame(W,H,0,0,sized(0,0,W,H),x,dims,'Finished glasses sleeve')}})}
 // wrap-round case. The front is cut wider than the back but with an end seam of the same length, so sewing them together bows the front out and makes the space inside
 const D=s.bd,Hc=s.bh,pt=s.flapS=='point',dip=6,w0=.36*W,be=Math.PI/4,Rb=(W/2-w0)/(1-Math.cos(be)),aw=W/2-o-3,bd=Math.max(5,D-s.ts);
 let arch=0,q0=[0,bd];for(let i=1;i<=400;i++){const a=Math.PI/2*i/400,q=[aw*Math.sin(a)**(2/2.3),bd*Math.max(0,Math.cos(a))**(2/2.3)];arch+=Math.hypot(q[0]-q0[0],q[1]-q0[1]);q0=q}
 const X=o+3+arch,gam=h=>2*Math.atan((X-w0)/h),run=h=>{const g=gam(h);return(h/Math.sin(g)-o)*g},n=Math.max(5,Math.round((run(.8*Hc)-o)/p));let lo=.4*Hc,hi=2*Hc;for(let i=0;i<60;i++){const m=(lo+hi)/2;run(m)<n*p+o?lo=m:hi=m}
 const h=lo,g=gam(h),rf=h/Math.sin(g),a=(Hc-s.ts)/2,b=bd/2,girth=Math.PI*(3*(a+b)-Math.sqrt((3*a+b)*(a+3*b))),F=(h+dip)*s.flapC/100,yl=girth-h-dip,Yt=yl+F,TW=2*X,TH=Yt+h+dip,yb=Yt;
 // heights are measured up the back from the fold at the bottom
 const end=-be+(n*p)/(Rb-o),pe=Math.min(.35,Math.max(0,end+o/Rb)),xE=W/2-Rb+Rb*Math.cos(pe),hE=Rb*Math.sin(be)+Rb*Math.sin(pe),hs=[],popF=pt?17:15,popFront=yb+h+dip-(F-popF);
 for(let i=0;i<=n;i++){const u=g-i*p/(rf-o),v=-be+i*p/(Rb-o),fx=X-rf+(rf-o)*Math.cos(u),fy=yb+h-(rf-o)*Math.sin(u),bx=W/2-Rb+(Rb-o)*Math.cos(v),by=yb-Rb*Math.sin(be)-(Rb-o)*Math.sin(v);for(const sg of[-1,1])hs.push(H_(X+sg*bx,by,'v'),H_(X+sg*fx,fy,'v'))}
 const seam=2*(n+1)*p,body=[...hs,H_(X,popF,'pop'),H_(X,popFront,'pop')];if(s.nose)for(const k of[-22,22])body.push(H_(X+k,yb,'riv'));
 let top;if(pt){const yq=Math.max(hE+6,(hE+yl)/2),xq=xE-(yq-hE)*Math.tan(pe),L=[{x:X-xE,y:yb-hE},{x:X-xq,y:yb-yq,r:18},{x:X-W*.09,y:0,r:13},{x:X+W*.09,y:0,r:13},{x:X+xq,y:yb-yq,r:18},{x:X+xE,y:yb-hE}];top=rnd(L).slice(1,-1)}
 else{let r2=(xE*Math.cos(pe)+(hE-Yt)*Math.sin(pe))/(1-Math.sin(pe)),tx=r2*Math.cos(pe),ty=r2-r2*Math.sin(pe);if(ty>yb-hE-1){ty=yb-hE-1;tx=xE;r2=(tx*tx+ty*ty)/(2*ty)}top=[{x:X-tx,y:ty},{x:X+tx,y:ty,arc:r2,sw:1}]}
 const lipR=(X*X+dip*dip)/(2*dip);
 add('Body',TW,TH,[...top,{x:X+xE,y:yb-hE},{x:X+w0,y:yb,arc:Rb,sw:1},{x:TW,y:yb+h,arc:rf,sw:1},{x:0,y:yb+h,arc:lipR,sw:1},{x:X-w0,y:yb,arc:rf,sw:1},{x:X-xE,y:yb-hE,arc:Rb,sw:1}],body,{ly:yb-hE*.5,marks:[[X-w0,yb,X-30,yb],[X+30,yb,X+w0,yb]]});
 if(s.nose){const nl=95;add('Nose bridge',nl,18,box(nl,18,8,8,8,8),[H_(9,9,'riv'),H_(nl-9,9,'riv')],{ly:9});say(W>=110,'Rivet the nose bridge to the bottom so it stands up in an arch. Do it before you sew the ends')}
 say(true,`One piece makes the whole case. Fold it at the green line and sew the front to the back at each end, ${n+1} holes a side`);say(true,`The front is ${R(TW)} mm wide and the back ${R(W)} mm, on purpose. The end seams are the same length, so matching the holes bows the front out and makes the space for the glasses`);say(true,'Dampen the leather and shape it over your glasses, wrapped in cling film, before you sew the second end');say(D>=25&&D<=s.bh*.8,D>=25&&D<=s.bh*.8?`About ${D} mm deep in the middle, narrowing to a flat seam at each end`:'Depth needs to be at least 25 mm and no more than four fifths of the height');
 say(F-popF>=12&&h+dip-(F-popF)>=14,`Flap comes ${R(F)} mm down the front`);{const ok=W>=175&&D>=46&&s.bh>=70;say(ok,ok?'Takes a standard pair, about 150 × 50 × 40 mm folded':'Smaller than a standard pair of glasses needs. Use at least 175 × 70 mm and 46 mm deep')}say(W<=280&&s.bh<=120&&s.bh>=W*.28&&s.bh<=W*.6,'Length and height are in proportion for this shape');
 return finish(pieces,[],checks,s,{P:W,H:s.bh,TW:W,LW:W,off0:0,closed:[W,s.bh,D],seam,draw:dims=>{const H=s.bh,ib=W*.12,fd=Math.min(H*.84,H*.2+F*.95),edge=`M3 ${R(H*.13)}C-4 ${R(H*.5)} 2 ${R(H*.78)} ${R(ib)} ${H}Q${R(W/2)} ${R(H-13)} ${R(W-ib)} ${H}C${R(W-2)} ${R(H*.78)} ${R(W+4)} ${R(H*.5)} ${R(W-3)} ${R(H*.13)}Q${R(W/2)} ${R(H*.02)} 3 ${R(H*.13)}Z`,sm=(x,q)=>`C${R(x(1.5))} ${R(H*.5)} ${R(x(7))} ${R(H*.76)} ${R(x(ib+3))} ${R(H-6)}`;
  let x=`<path d="M1 ${R(H*.13)}Q0 1 8 1H${R(W-8)}Q${W} 1 ${W-1} ${R(H*.13)}Z" fill="#7d4322" stroke="#3b1c0b" stroke-width=".9"/><path d="${edge}" fill="#b9773f" stroke="#3b1c0b" stroke-width=".9"/>`;
  for(const f of[v=>v,v=>W-v])x+=`<path d="M${R(f(6))} ${R(H*.2)}${sm(f)}" fill="none" stroke="#f7d774" stroke-width="1" stroke-dasharray="3 2"/><path d="M${R(f(13))} ${R(H*.24)}Q${R(f(15))} ${R(H*.6)} ${R(f(ib+7))} ${R(H-9)}" fill="none" stroke="#8f552b" stroke-width="1.6" stroke-opacity=".7"/>`;
  if(s.nose)for(const c of[-22,22])x+=`<ellipse cx="${R(W/2+c)}" cy="${R(H-7)}" rx="3" ry="1.6" fill="#d9d4c5" stroke="#6b665a" stroke-width=".5"/>`;
  x+=pt?`<path d="M0 ${R(H*.12)}Q0 0 9 0H${R(W-9)}Q${W} 0 ${W} ${R(H*.12)}Q${R(W*.8)} ${R(H*.2)} ${R(W*.63)} ${R(fd-6)}Q${R(W*.59)} ${R(fd)} ${R(W*.54)} ${R(fd)}H${R(W*.46)}Q${R(W*.41)} ${R(fd)} ${R(W*.37)} ${R(fd-6)}Q${R(W*.2)} ${R(H*.2)} 0 ${R(H*.12)}Z" fill="#a9652f" stroke="#3b1c0b" stroke-width=".9"/>`:`<path d="M0 ${R(H*.1)}Q0 0 9 0H${R(W-9)}Q${W} 0 ${W} ${R(H*.1)}C${R(W*.86)} ${R(fd*.8)} ${R(W*.66)} ${R(fd)} ${R(W/2)} ${R(fd)}S${R(W*.14)} ${R(fd*.8)} 0 ${R(H*.1)}Z" fill="#a9652f" stroke="#3b1c0b" stroke-width=".9"/>`;
  x+=snap(W/2,fd-popF*.8);return miniFrame(W,H+3,0,-2,sized(0,0,W,H),x,dims,'Finished sunglasses case')}})}
// belt loop or clip holes on the back of a holster. cx is the middle, w the clear width between the seams
function mount(s,K,cx,w,y0,maxY){
 const{o,p,H_,say,add}=K,out=[];if(s.fix=='clip'){const ok=y0+4+s.clipS<maxY;say(ok,ok?`Two rivet holes for a belt clip, ${s.clipS} mm apart. Measure your clip and change that to match`:'The holes for the clip are too far apart for this size');return ok?[H_(cx,y0+4,'riv'),H_(cx,y0+4+s.clipS,'riv')]:[]}
 if(s.fix!='loop')return out;
 const nx=Math.min(Math.round((32-2*o)/p),Math.floor((w-2*o-6)/p)),ny=Math.max(1,Math.round(5/p)),by=2*o+ny*p,gap=s.beltW+4,T=2*by+gap,slack=8;if(nx<1||y0+T>maxY){say(false,`Too short for a loop on a ${s.beltW} mm belt. Use a narrower belt, or a clip`);return out}
 const lw=nx*p+2*o,b=[];for(let i=0;i<=nx;i++)for(const y of[o,o+ny*p])b.push([o+i*p,y,'h']);for(let j=1;j<ny;j++)for(const x of[o,lw-o])b.push([x,o+j*p,'v']);
 const lp=[];for(const[x,y,d]of b){lp.push(H_(x,y,d),H_(x,T+slack-y,d));out.push(H_(cx-lw/2+x,y0+y,d),H_(cx-lw/2+x,y0+T-y,d))}
 add('Belt loop',lw,T+slack,box(lw,T+slack,3,3,3,3),lp,{ly:(T+slack)/2});say(true,`Belt loop takes a belt up to ${s.beltW} mm wide. It is ${slack} mm longer than its space, so it bows out for the belt. Sew it on before anything else`);return out}
function buildTool(s){
 const K=kit(s),{o,p,pieces,checks,H_,say,up,add,cup,st,snap,leather}=K,kw=s.toolW,kt=s.toolT,kl=s.toolL,ts=s.ts;let c=Math.ceil(((kw+kt)*(s.soft?.88:1)+2*ts+2)/p-1e-6)*p; // folded glasses are rounded, so they need less than a square-edged tool
 if(s.soft){const ok=kl>=150&&(kw+kt)>=90;say(ok,ok?'Takes a standard pair, about 150 × 50 × 40 mm folded':'Smaller than a standard pair of glasses, which is about 150 × 50 × 40 mm folded')}
 const tool=(x,y,w,h,t)=>`<rect x="${R(x)}" y="${R(y)}" width="${R(w)}" height="${R(h)}" rx="${R(Math.min(5,w*.3))}" fill="${t||'#8c97a5'}" stroke="#3a424c" stroke-width=".7"/>`;
 if(s.form=='single'){
  const W=c+2*o,r=Math.min(8,o+p),flap=s.flap,hf=up(o+kl*(flap?.82:.75)),bodyH=R(flap?Math.max(o+kl+4,hf+8):Math.max(hf+16,o+kl*.88)),wrap=flap?R(kt+2*ts):0,F=flap?R(bodyH-hf+32):0,BH=R(bodyH+wrap+F),popF=13,popY=32-popF,cu=cup(W,hf,r),fr=[...cu],bk=cu.map(h=>H_(h.x,h.y+BH-hf,h.d));
  if(flap){fr.push(H_(W/2,popY,'pop'));bk.push(H_(W/2,popF,'pop'))}bk.push(...mount(s,K,W/2,c,flap?F+wrap+5:5,BH-2*o-4));
  add('Front',W,hf,box(W,hf,0,0,r,r),fr,{ly:flap?popY+13:14});add(flap?'Back and flap':'Back',W,BH,box(W,BH,flap?14:8,flap?14:8,r,r),bk,{ly:BH-hf*.3,marks:flap?[[0,F,W,F],[0,F+wrap,W,F+wrap]]:[]});
  say(true,`Pocket is ${R(c)} mm between stitch lines, for an item ${kw} mm wide and ${kt} mm thick. It is a snug fit that eases with use`);say(true,flap?`Flap covers it and comes 32 mm down the front`:`About ${Math.round(kl+o-hf)} mm of it shows above the front, so you can pull it out`);
  return finish(pieces,[],checks,s,{P:W,H:bodyH,TW:W,LW:W,off0:0,closed:[W,bodyH,Math.round(kt+2*ts)],seam:(bk.length+4)*p,draw:dims=>{const over=flap?0:Math.max(0,o+kl-bodyH);let x=leather(box(W,bodyH,flap?3:8,flap?3:8,r,r),'#7d4322');if(!flap)x+=tool((W-kw)/2,bodyH-o-kl,kw,kl);
   x+=leather(box(W,hf,0,0,r,r),'#b9773f',0,bodyH-hf)+`<g transform="translate(0 ${R(bodyH-hf)})">${st(cu)}</g>`;if(flap)x+=leather(box(W,F,3,3,14,14),'#a9652f')+snap(W/2,F-popF);return miniFrame(W,bodyH+over,0,-over,sized(0,0,W,bodyH),x,dims,'Finished tool holster')}})}
 if(s.form=='side'){ // lies flat along the belt, which threads through a slot at each end
  const Hh=c+2*o,r=Math.min(8,o+p),fw=up(o+kl-3),wing=24,sh=s.beltW+4,BH=Math.max(Hh,sh+18),BW=fw+2*wing,dy=(BH-Hh)/2,cu=cup(Hh,fw,r).map(h=>H_(fw-h.y,h.x,h.d=='h'?'v':'h')),slot=x=>outline(box(5,sh,2.4,2.4,2.4,2.4)).map(q=>q[0]=='A'?['A',q[1],q[2],q[3]+x,q[4]+(BH-sh)/2]:[q[0],q[1]+x,q[2]+(BH-sh)/2]),nd=8,nr=(144+nd*nd)/(2*nd);
  const fv=rnd([{x:0,y:0,r},{x:fw,y:0},{x:fw,y:Hh},{x:0,y:Hh,r}]);fv.splice(fv.findIndex(q=>q.x==fw&&q.y==Hh),0,{x:fw,y:Hh/2-12},{x:fw,y:Hh/2+12,arc:nr,sw:0});
  add('Front',fw,Hh,fv,cu,{ly:Hh/2,lx:fw*.42});add('Back',BW,BH,box(BW,BH,12,12,12,12),cu.map(h=>H_(h.x+wing,h.y+dy,h.d)),{ly:BH/2,cuts:[slot(8),slot(BW-13)]});
  say(true,`Pocket is ${R(c)} mm between stitch lines, for an item ${kw} mm wide and ${kt} mm thick`);say(true,`Slots take a belt up to ${s.beltW} mm wide. The belt runs behind the pocket`);say(true,'It has no flap, so it holds by friction. Keep it snug, and check it grips before you carry anything in it');
  return finish(pieces,[],checks,s,{P:BW,H:BH,TW:BW,LW:BW,off0:0,closed:[BW,BH,Math.round(kt+2*ts)],seam:cu.length*p,draw:dims=>{const y0=(BH-sh)/2;let x=leather(box(BW,BH,12,12,12,12),'#7d4322');for(const X of[8,BW-13])x+=`<rect x="${R(X)}" y="${R(y0)}" width="5" height="${sh}" rx="2.4" fill="#16181d"/>`;x+=tool(wing+o+2,(BH-kw)/2,kl,kw)+leather(fv,'#b9773f',wing,dy)+`<g transform="translate(${wing} ${R(dy)})">${st(cu)}</g>`;return miniFrame(BW,BH,0,0,sized(0,0,BW,BH),x,dims,'Finished sideways holster')}})}
 // four pouches. The back wraps round the torch and comes across the front; a second layer makes the pen tube and front pocket
 const a2=Math.ceil((s.penD+2*ts)/p-1e-6)*p,r=15,cutH=R(2*o+3*p+4);c=Math.max(c,a2+Math.ceil(28/p)*p);const xb=o+c,arc=Math.PI*(r-o)/2,L1=Math.ceil(Math.PI*(s.torchD+ts)*1.06+2),U2=R(Math.max(a2+2,Math.PI/2*(s.penD+ts)+s.penD));
 const N=Math.ceil((kl*.9-r-o+arc+xb-r)/p),H1=R(r+o+N*p-arc-(xb-r)),H=R(H1+20),H2=R(2*o+Math.floor((H1-8-2*o)/p)*p),WT=R(2*xb+L1);
 // edge seam in distances from the right-hand edge (u) and from the top of the back (y)
 const E=[];for(let i=0;i<=N;i++){let t=i*p;const v=H1-r-o;if(t<=v)E.push([o,H-H1+o+t,'v']);else if((t-=v)<=arc){const q=t/(r-o);E.push([r-(r-o)*Math.cos(q),H-r+(r-o)*Math.sin(q),q<.8?'v':'h'])}else E.push([r+t-arc,H-o,'h'])}
 const ys=[];for(let y=H-o-p;y>=H-H2+o-.01;y-=p)ys.push(R(y));const s1=ys.filter(y=>y<=H-cutH-o+.01),uS2=xb-a2,m=[],l2=[];
 for(const[u,y,d]of E){m.push(H_(u,y,d),H_(WT-u,y,d))}for(const y of s1)m.push(H_(xb,y,'v'),H_(WT-xb,y,'v'));for(const y of ys)m.push(H_(WT-uS2,y,'v'));
 const W2=R(2*o+U2+c-a2),t2=H-H2;for(const[u,y,d]of E)if(u<=uS2+.01&&y>=t2+1.7)l2.push(H_(W2-u,y-t2,d));for(const y of s1)l2.push(H_(o,y-t2,'v'));for(const y of ys)l2.push(H_(o+U2,y-t2,'v'));
 m.push(...mount(s,K,xb/2,c,6,H-2*o-4));
 const xs=xb+o,xr=WT-xs,lift=15,xe=o+U2-o-1;
 add('Back and first pouch',WT,H,[{x:0,y:0,r:12},{x:xs,y:0,r:6},{x:xs,y:H-H1,r:3},{x:WT,y:H-H1},{x:WT,y:H,r},{x:xr,y:H,r:3},{x:xr,y:H-lift,r:6},{x:xs,y:H-lift,r:6},{x:xs,y:H,r:3},{x:0,y:H,r}],m,{ly:H*.55,lx:xs+L1/2-o,marks:[[xs+L1/2-o,H-H1+3,xs+L1/2-o,H-H1+10],[xs+L1/2-o,H-lift-10,xs+L1/2-o,H-lift-3]]});
 add('Front layer',W2,H2,[{x:0,y:0,r:2},{x:W2,y:0},{x:W2,y:H2,r},{x:xe,y:H2,r:3},{x:xe,y:H2-cutH,r:8},{x:0,y:H2-cutH,r:3}],l2,{vert:1});
 say(true,'Four pouches: torch, pen, knife or tool, and a flat one on the front');say(true,`Torch tube takes a torch up to ${s.torchD} mm across and the pen tube a pen up to ${s.penD} mm. Both are open at the bottom`);say(true,`Knife pocket is ${R(c)} mm between stitch lines, for ${kw} × ${kt} mm`);
 say(kl>=95,kl>=95?`About ${Math.round(kl+o-H1)} mm of the knife shows above its pocket`:'Too short for this layout. Use a tool length of 95 mm or more');
 say(true,'Sew order: the line beside the knife pocket first, through the front layer and the first pouch only. Then fold the back round the torch side and sew the line between torch and pen through all three layers. Then sew round the edge');say(true,'For a left-handed one, cut both pieces with the templates flipped over');
 const tw=R(s.torchD+2*ts+3),FW=R(tw+xb);return finish(pieces,[],checks,s,{P:FW,H,TW:FW,LW:FW,off0:0,closed:[FW,H],seam:(E.length+s1.length+ys.length+12)*p,draw:dims=>{const X=u=>FW-u,yt=H-H1,over=Math.max(0,14-yt+8),bx=tw,S1=X(xb),S2=X(uS2),kx=X(o)-(c-kw)/2-kw;
  let x=leather(box(FW-bx+o,H,8,12,r,3),'#7d4322',bx-o);x+=tool((tw-s.torchD)/2,yt-16,s.torchD,H1+14,'#2b2b2e')+tool(kx,H-o-kl,kw,kl);
  x+=leather([{x:0,y:0,r:2},{x:FW,y:0},{x:FW,y:H1,r},{x:bx,y:H1,r:3},{x:bx,y:H1-lift,r:3},{x:0,y:H1-lift,r:2}],'#a9652f',0,yt);x+=tool(S1+(a2-s.penD)/2,yt-12,s.penD,H1+4,'#24456b');
  x+=leather([{x:0,y:0,r:2},{x:FW-S1+o,y:0},{x:FW-S1+o,y:H2,r},{x:S2-S1,y:H2,r:3},{x:S2-S1,y:H2-cutH,r:6},{x:0,y:H2-cutH,r:3}],'#b9773f',S1-o,t2);x+=st([...E.filter(e=>e[0]<=uS2+.01||1).filter(e=>!(e[0]>uS2-.01&&e[1]>H-cutH)).map(e=>H_(X(e[0]),e[1],e[2])),...s1.map(y=>H_(S1,y,'v')),...ys.map(y=>H_(S2,y,'v'))]);
  return miniFrame(FW,H+16,0,Math.min(0,yt-16),sized(0,0,FW,H),x,dims,'Finished four-pouch holster')}})}
// ---- small goods: a bookmark, a cable tidy and key holders. Only the motel fob and the car key pouch are stitched
function buildAcc(s){
 const{pieces,checks,H_,say,add,snap,leather,st}=kit(s),out=(P,H,closed,draw)=>finish(pieces,[],checks,s,{P,H,TW:P,LW:P,off0:0,closed,seam:0,draw});
 if(s.form=='mark'){
  const W=s.mkW,L=s.mkL,tip=R(W*.6),v=s.endS=='point'?rnd([{x:0,y:0,r:3},{x:W,y:0,r:3},{x:W,y:L-tip,r:2},{x:W/2,y:L,r:2},{x:0,y:L-tip,r:2}]):s.endS=='round'?[{x:0,y:0,r:3},{x:W,y:0,r:3},{x:W,y:L-W/2},{x:W/2,y:L,arc:W/2,sw:1},{x:0,y:L-W/2,arc:W/2,sw:1}]:box(W,L,3,3,3,3),ty=R(6+s.tas/2);
  add('Bookmark',W,L,v,s.tas?[{...H_(W/2,ty,'hole'),dia:s.tas}]:[],{ly:L*.45});
  if(s.tas)say(true,`The ${s.tas} mm hole at the top is for a tassel or cord. Set it to 0 to leave it out`);
  say(true,`Leaves about ${R(W-6)} × ${Math.floor(L-(s.tas?ty+s.tas/2+4:6)-(s.endS=='square'?6:s.endS=='point'?tip:W/2))} mm clear for a name or a design`);say(s.ts<=1.6,s.ts<=1.6?'Use leather about 1 to 1.2 mm thick, so the book still closes flat':'That leather is thick for a bookmark. Use 1 to 1.2 mm so the book still closes flat');
  return out(W,L,[W,L],dims=>{let x=leather(v,'#b9773f');if(s.tas)x+=`<circle cx="${W/2}" cy="${ty}" r="${s.tas/2}" fill="#16181d"/><path d="M${W/2} ${ty}q-3 -10 0 -17" fill="none" stroke="#d9d4c5" stroke-width="1.2"/><path d="M${W/2-3} ${ty-17}h6l1.500 -14h-9z" fill="#d5562f" stroke="#3b1c0b" stroke-width=".5"/><path d="M${W/2-2.6} ${ty-19}l-.9 -11.500M${W/2-1} ${ty-19}l-.4 -11.500M${W/2+1} ${ty-19}l.4 -11.500M${W/2+2.6} ${ty-19}l.9 -11.500" fill="none" stroke="#8e2f14" stroke-width=".5"/><path d="M${W/2-3} ${ty-18.5}h6M${W/2-3} ${ty-19.700}h6" fill="none" stroke="#f0c96a" stroke-width=".7"/>`;const t=s.tas?R(32-ty):0;return miniFrame(W,L+t,0,-t,sized(0,0,W,L),x,dims,'Finished bookmark')})}
 if(s.form=='cable'){
  const L=s.tieL,W=s.tieW,r=R(Math.min(W/2-.01,12)),e=Math.max(9,R(r*.8)),C=L-2*e,a=R(C*.375),b=R(C*.25),stud=s.tieF=='stud',y=W/2,cx=L-e,k=2.5,n=.6,q=Math.sqrt(k*k-n*n),sl=5;
  // Sam Browne end: a 5 mm hole with a slit running towards the middle, so the pull of the strap keeps the stud in the round end
  const key=outline([{x:cx-q,y:y+n},{x:cx-k-sl,y:y+n},{x:cx-k-sl,y:y-n,arc:n+.01,sw:1},{x:cx-q,y:y-n},{x:cx+k,y,arc:k,sw:1},{x:cx-q,y:y+n,arc:k,sw:1}]);
  add('Cable tidy',L,W,box(L,W,r,r,r,r),stud?[H_(e,y,'pop')]:[H_(e,y,'pop'),H_(cx,y,'pop')],{ly:y,...(stud?{cuts:[key]}:{})});
  say(C>=45,C>=45?`Closes round a bundle of cable up to about ${Math.floor(C/Math.PI-s.ts)} mm thick`:'Too short to close round a cable. Make it longer');
  say(true,stud?'Screw the Sam Browne stud into the round hole. Punch the other end at 5 mm, then cut the slit about 5 mm long. Try your stud on scrap first':'Fit the popper cap at one end and the stud at the other, facing so that the ends overlap');
  return out(L,W,[a,W,b],dims=>{let x='';for(let i=0;i<4;i++){const X=a*(.22+i*.187);x+=`<path d="M${R(X)} -14V${W+14}" stroke="#8c97a5" stroke-width="${R(a*.15)}"/><path d="M${R(X-.7)} -14V${W+14}" stroke="#dfe7ea" stroke-width=".7"/>`}
   x+=leather(box(a,W,3,3,3,3),'#7d4322')+leather(box(R(a*.72),W,2,r*.8,r*.8,2),'#b9773f')+(stud?`<circle cx="${R(a*.5)}" cy="${y}" r="3.500" fill="#e3c26a" stroke="#6b665a" stroke-width=".6"/>`:snap(a*.5,y));return miniFrame(a,W+28,0,-14,[],x,dims,'Finished cable tidy')})}
 // ---- more key holders. Sizes come from common shop-bought ones: loop fobs about 20 mm wide, key organisers about 86 × 22 mm, six-hook cases about 65 × 115 mm, car key pouches about 90 × 55 mm, wrist straps about 160 mm long
 const ringD=25,key=(x,y,len,rot=0)=>`<g transform="translate(${R(x)} ${R(y)}) rotate(${rot})"><circle r="5" fill="none" stroke="#8c97a5" stroke-width="3"/><path d="M4 -2.500h${R(len-8)}l3 1.500 -3 1.500 3 1.500 -3 1.500H4z" fill="#c9ced4" stroke="#6b665a" stroke-width=".5"/></g>`,
  ringAt=(x,y,r=ringD/2)=>`<circle cx="${R(x)}" cy="${R(y)}" r="${r}" fill="none" stroke="#8c97a5" stroke-width="2.400"/><circle cx="${R(x)}" cy="${R(y)}" r="${r}" fill="none" stroke="#dfe7ea" stroke-width="1"/>`,
  riv=(x,y)=>`<circle cx="${R(x)}" cy="${R(y)}" r="2.600" fill="#e3c26a" stroke="#6b665a" stroke-width=".5"/>`;
 // stitches round a straight-sided shape: each edge moved in by the stitch offset, then holes spaced evenly all the way round
 const round_=v=>{const n=v.length,cx=v.reduce((a,q)=>a+q.x,0)/n,cy=v.reduce((a,q)=>a+q.y,0)/n,ln=v.map((a,i)=>{const b=v[(i+1)%n],l=Math.hypot(b.x-a.x,b.y-a.y);let nx=(b.y-a.y)/l,ny=-(b.x-a.x)/l;if(nx*(cx-a.x)+ny*(cy-a.y)<0){nx=-nx;ny=-ny}return{x:a.x+nx*s.off,y:a.y+ny*s.off,dx:(b.x-a.x)/l,dy:(b.y-a.y)/l}});
  const c=ln.map((a,i)=>{const b=ln[(i+n-1)%n],d=b.dx*a.dy-b.dy*a.dx,t=((a.x-b.x)*a.dy-(a.y-b.y)*a.dx)/d;return{x:b.x+b.dx*t,y:b.y+b.dy*t}}),seg=c.map((a,i)=>{const b=c[(i+1)%n];return[a,b,Math.hypot(b.x-a.x,b.y-a.y)]}),per=seg.reduce((a,q)=>a+q[2],0),m=Math.max(6,Math.round(per/s.pitch)),step=per/m,hs=[];
  let k=0,at=0;for(const[a,b,l]of seg){while(at<=l-1e-6&&k<m){const f=at/l,dx=b.x-a.x,dy=b.y-a.y;hs.push(H_(a.x+dx*f,a.y+dy*f,Math.abs(dx)>Math.abs(dy)?'h':'v'));k++;at+=step}at-=l}return{hs,len:per}};
 if(s.form=='loop'){
  // one strip folded round the ring. The two ends meet at the bottom and take one rivet, the ring sits in the fold with a rivet under it, leaving a finger loop between
  const W=s.loopW,F=s.loopL,L=R(2*F),e=R(Math.max(7,W/2)),d=R(7+s.ts),room=R(F-d-e-6);
  add('Loop fob',L,W,box(L,W,W/2,W/2,W/2,W/2),[H_(e,W/2,'riv'),H_(L/2-d,W/2,'riv'),H_(L/2+d,W/2,'riv'),H_(L-e,W/2,'riv')],{ly:W/2,lx:L*.3,marks:[[L/2,0,L/2,W]]});
  say(true,`Fold it on the green line round a ${ringD} mm split ring. Rivet under the ring through the two middle holes, then bring the ends together and rivet them through the end holes`);
  say(room>=35,room>=35?`Leaves a loop about ${room} mm long, room for a finger or a clip`:'The loop is too short to get a finger through. Make it longer');say(s.ts>=1.6,s.ts>=1.6?'Use 2 to 3 mm leather so it holds its shape':'That leather is thin for a fob. Use 2 to 3 mm so it holds its shape');
  return out(W,F,[W,F],dims=>{let x=ringAt(W/2,-9)+leather(box(W,F,W/2,W/2,W/2,W/2),'#b9773f')+`<rect x="${R(W*.28)}" y="${R(d+5)}" width="${R(W*.44)}" height="${R(Math.max(4,F-d-e-10))}" rx="${R(W*.22)}" fill="#16181d" opacity=".85"/>`+riv(W/2,d)+riv(W/2,F-e);return miniFrame(W,F+22,0,-22,sized(0,0,W,F),x,dims,'Finished loop fob')})}
 if(s.form=='motel'){
  // two matching pieces stitched all round, the ring through a hole at the narrow end
  const W=s.motW,L=s.motL,k=R(W*.45),v=[{x:W/2,y:0},{x:W,y:k},{x:W,y:L-k},{x:W/2,y:L},{x:0,y:L-k},{x:0,y:k}],{hs,len}=round_(v),hy=R(s.off*1.4+9),hole={...H_(W/2,hy,'hole'),dia:5};
  for(const nm of['Front','Back'])add(nm,W,L,rnd(v.map(q=>({...q,r:4}))),[...hs,hole],{ly:L*.55});
  say(true,`Glue the two pieces flesh to flesh, stitch all round, then punch the ${5} mm hole for a ${ringD} mm split ring`);say(W-2*s.off>=24,`Leaves about ${R(W-2*s.off-8)} × ${R(L-2*k-6)} mm flat in the middle for a number, name or stamp`);
  say(s.ts<=2.2,s.ts<=2.2?'Use 1.5 to 2 mm for each piece, so it ends up 3 to 4 mm thick':'Two pieces that thick make a heavy fob. Use 1.5 to 2 mm for each');
  return finish(pieces,[],checks,s,{P:W,H:L,TW:W,LW:W,off0:0,closed:[W,L],seam:len,draw:dims=>{let x=ringAt(W/2,hy-14)+leather(rnd(v.map(q=>({...q,r:4}))),'#a9652f')+st(hs)+`<circle cx="${W/2}" cy="${hy}" r="2.500" fill="#16181d"/>`;return miniFrame(W,L+28,0,-28,sized(0,0,W,L),x,dims,'Finished motel fob')}})}
 if(s.form=='org'){
  // two strips the same size with a Chicago screw through each end. Keys swing out from between them, the way a pocket knife opens
  const W=s.orgW,S=R(s.orgK+6),e=R(W/2),L=R(S+2*e),scr=i=>({...H_(i?L-e:e,W/2,'hole'),dia:5}),tl=R(2*(ringD/2+s.ts)+2*10);
  for(const nm of['Top strip','Bottom strip'])add(nm,L,W,box(L,W,e,e,e,e),[scr(0),scr(1)],{ly:W/2,lx:L*.35});
  add('Ring loop',12,tl,box(12,tl,6,6,6,6),[{...H_(6,6,'hole'),dia:5},{...H_(6,tl-6,'hole'),dia:5}],{ly:tl/2,vert:0});
  say(true,`Takes keys up to ${s.orgK} mm from the middle of the key's hole to its tip. The screws are ${S} mm apart`);say(true,'Use 5 mm Chicago screws. Posts about 10 mm long hold 3 to 5 keys, 12 to 15 mm hold 6 to 8. A thin washer between keys stops them loosening');
  say(true,'The ring loop is optional. Fold it round a D-ring or split ring and put both ends on one screw, for a car key');say(s.ts>=1.6,s.ts>=1.6?'Use 2 to 3 mm firm leather so the strips stay flat':'Use 2 to 3 mm firm leather so the strips stay flat');
  return out(L,W,[L,W,Math.round(14+2*s.ts)],dims=>{let x=key(e,W/2,s.orgK+4,11)+leather(box(L,W,e,e,e,e),'#7d4322')+`<circle cx="${e}" cy="${W/2}" r="4.500" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/><circle cx="${L-e}" cy="${W/2}" r="4.500" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/>`;return miniFrame(L,W+22,0,-14,sized(0,0,L,W),x,dims,'Finished key organiser')})}
 if(s.form=='case'){
  // one piece that folds like a book, a six-hook plate riveted across the inside of the back, and a strap from the back's open edge that wraps round and poppers on the front
  const W=s.caseW,H=s.caseH,sp=R(s.keyT+2*s.ts),T=R(sp+24),TW=22,X=T,FW=R(T+2*W+sp),ty=R(H/2-TW/2),hy=14,hx=X+W/2,v=[{x:X,y:0,r:6},{x:FW,y:0,r:6},{x:FW,y:H,r:6},{x:X,y:H,r:6},{x:X,y:ty+TW},{x:0,y:ty+TW,r:TW/2-.01},{x:0,y:ty,r:TW/2-.01},{x:X,y:ty}];
  add('Key case',FW,H,v,[H_(hx-s.hookS/2,hy,'riv'),H_(hx+s.hookS/2,hy,'riv'),H_(12,H/2,'pop'),H_(FW-10,H/2,'pop')],{ly:H*.6,lx:X+W*.4,marks:[[X,0,X,H],[X+W,0,X+W,H],[X+W+sp,0,X+W+sp,H]]});
  const room=R(H-hy-8-6);say(s.hookS<=W-14,s.hookS<=W-14?`Rivet a six-hook plate across the inside of the back panel (the one with the strap). Its rivets here are ${s.hookS} mm apart: measure your plate first`:'The hook plate is wider than the case. Make the case wider or use a shorter plate');
  say(room>=55,room>=55?`Keys hang from the hooks, with room for keys up to about ${room} mm long`:'Too short for most keys. Make it taller');say(true,`The spine is ${sp} mm, for keys about ${s.keyT} mm thick together. Crease both green lines of the spine before you fold`);
  say(true,'Fit the popper cap on the strap and the stud near the front edge, then wrap the strap round the open edge to close it');
  return out(W,H,[W,H,sp],dims=>{let x=leather(box(W,H,6,6,6,6),'#b9773f')+leather(box(TW+16,TW,TW/2-.01,0,0,TW/2-.01),'#a9652f',W-12-TW/2,ty)+snap(W-12,H/2);return miniFrame(W+6,H,0,0,sized(0,0,W,H),x,dims,'Finished six-hook key case')})}
 if(s.form=='sleeve'){
  // "case" card holder: one strip. The bottom folds up to make the pocket, both sides are stitched over the edge, a band across the front
  // is caught in the side seams, and the top is a flap that folds over the cards and tucks under the band
  const o=s.off,p=s.pitch,T=R(s.ccN*.76+1.5),W=Math.round(s.cardH+4+2*o),HP=Math.round(s.cardW+6),sp=3,F=Math.round(T+.57*HP),SW=25,SD=20,k=14,ND=14,B=R(T/2+1.5),C=3,c=1.5;
  const yF=F,yf=R(F+HP+T/2),L=R(F+2*HP+T),bt=R(L-SD-SW),run=yf-B-3-(yF+o),n=Math.round(run/p),back=Array.from({length:n+1},(_,i)=>yF+o+i*run/n),ys=[...back,...back.map(y=>2*yf-y)];
  const yN=Math.min(L-c,L-ND+k),v=rnd([{x:sp,y:0,r:10},{x:W-sp,y:0,r:10},{x:W-sp,y:yF-sp,r:2},{x:W,y:yF,r:2},
   {x:W,y:yf-B-c},{x:W-c,y:yf-B,arc:c,sw:1},{x:W-c,y:yf+B,arc:B-c,sw:0},{x:W,y:yf+B+c,arc:c,sw:1},{x:W,y:L,r:C},
   {x:W/2+k+c,y:L},{x:W/2+k,y:L-c,arc:c,sw:1},...(yN<L-c-.01?[{x:W/2+k,y:yN}]:[]),{x:W/2-k,y:yN,arc:k,sw:0},...(yN<L-c-.01?[{x:W/2-k,y:L-c}]:[]),{x:W/2-k-c,y:L,arc:c,sw:1},
   {x:0,y:L,r:C},{x:0,y:yf+B+c},{x:c,y:yf+B,arc:c,sw:1},{x:c,y:yf-B,arc:B-c,sw:0},{x:0,y:yf-B-c,arc:c,sw:1},{x:0,y:yF,r:2},{x:sp,y:yF-sp,r:2}]);
  const hs=ys.flatMap(y=>[H_(o,y,'v'),H_(W-o,y,'v')]),inb=ys.filter(y=>y>yf&&y>=bt+2&&y<=bt+SW-2),BL=W+3;
  add('Body',W,L,v,hs,{ly:yF+HP*.5,marks:[[sp,yF-T,W-sp,yF-T],[0,yF,W,yF],[0,yf,W,yf],[o+6,bt,W-o-6,bt],[o+6,bt+SW,W-o-6,bt+SW]]});
  add('Band',BL,SW,box(BL,SW,2,2,2,2),inb.flatMap(y=>[H_(o,y-bt,'v'),H_(BL-o,y-bt,'v')]),{ly:SW/2});
  say(true,`Holds about ${s.ccN} cards, a stack about ${T} mm thick. Finished it is about ${W} × ${HP} × ${Math.round(T+2*s.ts)} mm`);
  say(inb.length>=2,inb.length>=2?`The band sits ${SD} mm down from the thumb notch end, between the two short green lines. Its ${inb.length} holes each end line up with the side seams`:'The band misses the side stitches. Change the stitch spacing');
  say(true,'Fold the bottom up on the middle green line so the relief cut-outs meet, lay the band in place and stitch both sides through everything. Then crease the two top lines and tuck the flap under the band');
  say(s.ts<=1.8,s.ts<=1.8?'Use 1.2 to 1.6 mm leather so it folds neatly round the cards':'That leather is thick for a card case. Use 1.2 to 1.6 mm');
  return finish(pieces,[],checks,s,{P:W,H:HP,TW:W,LW:W,off0:0,closed:[W,HP,Math.round(T+2*s.ts)],seam:hs.length*p,draw:dims=>{const fr=[{x:0,y:0},{x:W/2-k,y:0},{x:W/2+k,y:0,arc:k,sw:0},{x:W,y:0},{x:W,y:HP,r:C},{x:0,y:HP,r:C}];
   let x=leather(fr,'#b9773f')+st(hs.filter(h=>h.y>yf).map(h=>({...h,y:R(L-h.y)})))+leather(box(W-2*sp,HP*.57,0,0,10,10),'#a9652f',sp,0)+leather(box(BL,SW,2,2,2,2),'#7d4322',-1.5,SD);
   return miniFrame(W+4,HP,-2,0,sized(0,0,W,HP),x,dims,'Finished case card holder')}})}
 if(s.form=='squeeze'){
  // squeeze (flex) frame purse: two panels the same. Each tab folds to the flesh side and is stitched down to make a channel for the frame,
  // then the panels are sewn grain sides together round the sides and base and turned right side out
  const o=s.off,p=s.pitch,t=s.ts,TB=R(s.sqL-1),CH=s.sqW+3,F=CH+o,Y=2*F,q=6*p/Math.PI,r=q+o,nb=Math.max(1,Math.ceil((TB+2*o+2*t-2*r)/p-1e-6)),ns=Math.max(1,Math.round((s.sqH-F-r+t)/p)),W=2*r+nb*p,H=Y+o+ns*p+r,I=(W-TB)/2,hs=[];
  for(let i=0;i<=ns;i++)for(const x of[o,W-o])hs.push(H_(x,Y+o+i*p,'v'));
  for(const a of[1,2].map(i=>i*Math.PI/6))for(const k of[-1,1])hs.push(H_(W/2+k*(W/2-r+q*Math.cos(a)),H-r+q*Math.sin(a),a<.8?'v':'h'));
  for(let i=0;i<=nb;i++)hs.push(H_(r+i*p,H-o,'h'));
  const n=Math.floor((TB-2*o)/p+1e-6),x0=(W-n*p)/2,row=y=>Array.from({length:n+1},(_,i)=>H_(x0+i*p,y,'h')),cy=Y+10;
  const v=[{x:I,y:0},{x:W-I,y:0},{x:W-I,y:Y},{x:W,y:Y},{x:W,y:H,r},{x:0,y:H,r},{x:0,y:Y},{x:I,y:Y}];
  for(const _ of[0,1])add('Panel',W,H,v,[...hs,...row(o),...row(Y-o)],{ly:Y+(H-Y)*.55,marks:[[I,F,W-I,F],[I,Y,W-I,Y],[W/2-3,cy,W/2+3,cy],[W/2,cy-3,W/2,cy+3]]});
  const fw=R(W-2*o-2*t),fh=R(F+H-Y-o-t);
  say(true,`For a squeeze frame with ${s.sqL} mm between the hinges and strips up to ${s.sqW} mm wide. Measure yours before you cut. Finished it is about ${Math.round(fw)} × ${Math.round(fh)} mm`);
  say(true,'Stamp the front at the green cross. Fold each tab to the flesh side on the top green line so its edge meets the lower one, glue just the edge and stitch the row');
  say(true,'Put the panels grain sides together and stitch the sides and base, starting just below the notches. Leave the channel ends open. Dampen it, turn it right side out, slide the open frame through both channels and push the pin in');
  say(t<=1.4,t<=1.4?'Use 1 to 1.2 mm leather, skived to about 0.8 mm at the tab edge, sides and base, so it turns neatly':'That leather is thick to turn inside out. Use 1 to 1.2 mm');
  return finish(pieces,[],checks,s,{P:fw,H:fh,TW:fw,LW:fw,off0:0,closed:[fw,fh],seam:W+2*(H-Y)+2*n*p,draw:dims=>{const X=R((fw-TB)/2),b=Math.min(q-t,fw/2-1);let x='';
   for(const e of[X-4.5,X+TB+.5])for(const i of[0,1,2])x+=`<rect x="${R(e)}" y="${R(2+i*s.sqW/3)}" width="4" height="${R(s.sqW/3-.3)}" rx="1" fill="#e3c26a" stroke="#6b665a" stroke-width=".5"/>`;
   x+=leather(box(fw,R(fh-F),0,0,b,b),'#b9773f',0,F)+leather(box(TB,F,1,1,0,0),'#a9652f',X,0)+st(row(CH).map(h=>({...h,x:R(h.x-W/2+fw/2)})));return miniFrame(fw+12,fh,-6,0,sized(0,0,fw,fh),x,dims,'Finished squeeze coin purse')}})}
 if(s.form=='pouch'){
  // one piece folded at the bottom, both sides stitched, a flap over the top with a popper. A ring tab is caught in the top of one side seam
  const o=s.off,p=s.pitch,W=R(Math.ceil((s.pkW+s.pkT+4)/p)*p+2*o),k=Math.ceil((s.pkH+s.pkT/2+3-o-p/2)/p),H=R(o+k*p+p/2),F=R(Math.max(28,W*.45)),TH=R(2*H+F),hs=[];
  for(let u=o;u<=H-p/2+.01;u+=p)for(const x of[o,W-o])hs.push(H_(x,u,'v'),H_(x,2*H-u,'v'));
  add('Pouch',W,TH,[{x:0,y:0,r:3},{x:W,y:0,r:3},{x:W,y:2*H},{x:W,y:TH,r:10},{x:0,y:TH,r:10},{x:0,y:2*H}],[...hs,H_(W/2,F-12,'pop'),H_(W/2,TH-12,'pop')],{ly:H*.55,marks:[[0,H,W,H],[0,2*H,W,2*H]]});
  add('Ring tab',12,40,box(12,40,4,4,4,4),[],{ly:20,vert:0});
  say(true,`Fits a key or car fob up to ${s.pkW} × ${s.pkH} mm and ${s.pkT} mm thick. Inside it is about ${Math.round(W-2*o)} × ${Math.round(H-o)} mm`);say(true,'Fold on the first green line, stitch both sides, then fold the flap over on the second green line. Fit the popper stud on the front and the cap on the flap');
  say(true,`Fold the ring tab round a ${ringD} mm split ring and sandwich its ends between the layers at the top of one side, so the top stitches hold it`);say(s.ts<=1.8,s.ts<=1.8?'Use 1.2 to 1.6 mm leather so the fold and the sides stay neat':'That leather is thick for a small pouch. Use 1.2 to 1.6 mm');
  return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,H,Math.round(s.pkT+2*s.ts)],seam:hs.length*p,draw:dims=>{let x=ringAt(W+6,8)+leather(box(W,H,3,3,6,6),'#b9773f')+st(hs.filter(h=>h.y<H))+leather([{x:0,y:0},{x:W,y:0},{x:W,y:F,r:10},{x:0,y:F,r:10}],'#a9652f')+snap(W/2,F-12)+leather(box(10,20,3,3,3,3),'#a9652f',W-6,-2);return miniFrame(W+22,H+4,0,-4,sized(0,0,W,H),x,dims,'Finished key pouch')}})}
 if(s.form=='wrist'){
  // one strap folded into a loop. Each end folds back round the clip's bar and the two ends are riveted together through all four layers
  const W=s.wrW,F=s.wrL,L=R(2*F+24);
  add('Wrist strap',L,W,box(L,W,3,3,3,3),[H_(6,W/2,'riv'),H_(18,W/2,'riv'),H_(L-18,W/2,'riv'),H_(L-6,W/2,'riv')],{ly:W/2,lx:L*.4,marks:[[12,0,12,W],[L-12,0,L-12,W]]});
  say(F>=140,F>=140?`Hangs about ${F} mm from the clip, enough to slip over a hand`:'Too short to slip over most hands. Use at least 140 mm');say(W<=20,W<=20?'Fold each end back on its green line round the bar of a swivel clip, lay the two ends together and rivet through all four layers with a long-post rivet or a Chicago screw':'Wider than most swivel clips. Check the clip bar is wide enough');
  say(s.ts>=1.6,s.ts>=1.6?'Use 2 to 2.5 mm leather so it is strong but still bends easily':'That leather is thin for a strap. Use 2 to 2.5 mm');
  return out(W,F,[W,F],dims=>{const g=W*1.6;const d=`M${R(g-1)} 2C${R(-g*.15)} ${R(F*.3)} 0 ${R(F*.55)} 0 ${R(F-g)}A${R(g)} ${R(g)} 0 0 0 ${R(2*g)} ${R(F-g)}C${R(2*g)} ${R(F*.55)} ${R(g*2.15)} ${R(F*.3)} ${R(g+1)} 2`;let x=`<path d="${d}" fill="none" stroke="#3b1c0b" stroke-width="${R(W*.5+1.6)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#b9773f" stroke-width="${R(W*.5)}" stroke-linecap="round"/>`+`<rect x="${R(g-5)}" y="-16" width="10" height="12" rx="2" fill="#c9ced4" stroke="#6b665a" stroke-width=".6"/>`+riv(g,4);return miniFrame(2*g,F+20,0,-18,[['v',0,F,-4,MM(F)]],x,dims,'Finished wrist strap')})}
 // key wrap: one piece that rolls round the keys, with a tab inside holding the split ring at one end
 const W=R(s.keyL+23),w=s.keyW,bend=R(s.keyT+s.ts),F=25,TH=R(F+2*bend+2*w),yB=F+bend,yF=yB+w+bend,px=R(Math.max(14,W*.22)),rv=20,tl=46;
 add('Key wrap',W,TH,box(W,TH,8,8,6,6),[H_(px,12,'pop'),H_(W-px,12,'pop'),H_(rv,yB+w/2,'riv'),H_(px,TH-(F-12),'pop'),H_(W-px,TH-(F-12),'pop')],{ly:yB+w*.2,lx:W*.6,marks:[F,yB,yB+w,yF].map(y=>[0,y,W,y])});
 add('Ring tab',14,tl,box(14,tl,4,4,4,4),[H_(7,7,'riv'),H_(7,tl-7,'riv')],{ly:tl/2,vert:0});
 say(true,`Takes keys up to ${s.keyL} mm long in a stack about ${s.keyT} mm thick, usually 4 or 5`);say(w-13>=20,w-13>=20?`The flap comes ${F} mm down the front and closes with two poppers`:'Too narrow for the poppers. Make the finished height bigger');
 say(true,'Fold the ring tab round a split ring about 25 mm across, then rivet both ends to the inside of the back through the one hole. The ring sits half out of the end, so a car key can hang outside');say(true,'Wrap it round your keys and check where the lower poppers land before you punch them');
 return out(W,w,[W,R(w),Math.round(s.keyT+3*s.ts)],dims=>{const cy=w/2;let x=`<circle cx="-4" cy="${cy}" r="11.500" fill="none" stroke="#8c97a5" stroke-width="2.400"/><circle cx="-4" cy="${cy}" r="11.500" fill="none" stroke="#dfe7ea" stroke-width="1"/>`+leather(box(W,w,5,5,5,5),'#b9773f')+leather(box(W,F,5,5,8,8),'#a9652f')+snap(px,F-12)+snap(W-px,F-12);return miniFrame(W+17,w,-17,0,[['h',0,W,R(w),MM(W)],['v',0,R(w),-16,MM(w)]],x,dims,'Finished key wrap')})}
// ---- watch straps. u runs along the finished strap from the spring bar (or from the buckle on a one-piece), and a piece is drawn lying on its side
const WSZ={XS:[105,65],S:[110,70],M:[115,75],L:[120,80],XL:[125,85],XXL:[130,90]};
function buildWatch(s){
 const{pieces,checks,H_,say,add}=kit(s),pass=s.form=='pass',single=pass||s.form=='plain',rally=s.form=='rally',bund=s.form=='bund',[L,S]=pass?[s.wN,0]:WSZ[s.wsz]||[s.wL,s.wS],o=s.off,p=s.pitch,t=s.ts;
 // cut half a millimetre under the lug gap, so a finished edge still drops in. T and BT are the turned-under ends; wl and wb go round a 1.5 mm spring bar and the buckle bar
 const W=R(s.lugW-.5),tap=pass?0:s.wtap,B=R(W-tap),c=W/2,T=13,BT=26,wl=R(Math.PI*(1.5+t)/2),wb=R(Math.PI*(2.5+t)/2),tE=Math.min(S-28,50),X0=pass?BT+wb:T+wl;let seam=0;
 const walk=(P,n)=>{const d=[0];for(let i=1;i<P.length;i++)d.push(d[i-1]+Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]));const l=d[d.length-1];n=n||Math.max(1,Math.round(l/p));seam+=l;return Array.from({length:n+1},(_,k)=>{const q=l*k/n;let i=1;while(i<d.length-1&&d[i]<q)i++;const f=(q-d[i-1])/((d[i]-d[i-1])||1);return[P[i-1][0]+f*(P[i][0]-P[i-1][0]),P[i-1][1]+f*(P[i][1]-P[i-1][1])]})};
 // move every edge in by the stitch offset and find where the new edges cross
 const inset=(P,k)=>{const n=P.length,E=P.map((a,i)=>{const b=P[(i+1)%n],l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=-(b[1]-a[1])/l,ny=(b[0]-a[0])/l;return[a[0]+nx*k,a[1]+ny*k,(b[0]-a[0])/l,(b[1]-a[1])/l]});return E.map((e,i)=>{const f=E[(i+n-1)%n],z=f[2]*e[3]-f[3]*e[2];if(Math.abs(z)<1e-6)return[e[0],e[1]];const q=((e[0]-f[0])*e[3]-(e[1]-f[1])*e[2])/z;return[f[0]+f[2]*q,f[1]+f[3]*q]})};
 const half=u=>pass||u<=T?W/2:u>=tE?B/2:W/2-(u-T)/(tE-T)*tap/2,tr=2,tl=B*.55;let ap=1;for(let i=0;i<9;i++)ap=tr/Math.sin(Math.atan(B/2/(tl+ap)))-tr;
 const sides=(a,b)=>[a,...(tap?[T,tE].filter(u=>u>a&&u<b):[]),b].map(u=>[u,c-half(u)]),flip=P=>[...P].reverse().map(q=>[q[0],W-q[1]]);
 // the tip, as laser curves (v) and as a fine polygon (P) for the stitch line
 const long=a=>{const e=s.endS=='round'?L-B/2:s.endS=='point'?L-tl:L,up=sides(a,e),z=s.endS=='round'?Array.from({length:23},(_,i)=>{const g=Math.PI*(i+1)/24;return[e+B/2*Math.sin(g),c-B/2*Math.cos(g)]}):s.endS=='point'?[[L+ap,c]]:[];
  const V=q=>({x:q[0],y:q[1]}),u=up.map(V),d=flip(up).map(V);if(s.endS!='round'){u[u.length-1].r=d[0].r=s.endS=='point'?3:2}
  return{P:[...up,...z,...flip(up)],v:rnd([...u,...(s.endS=='round'?[{x:L,y:c,arc:B/2,sw:1},{...d[0],arc:B/2,sw:1},...d.slice(1)]:[...z.map(q=>({...V(q),r:tr})),...d])])}};
 const row=u=>walk([[u,c-half(u)+o],[u,c+half(u)-o]]),sh=(v,dx)=>v.map(q=>({...q,x:q.x+dx})),hs=(A,dx)=>A.map(q=>H_(q[0]+dx,q[1],'h')),SR=S-15.5,uniq=A=>A.filter((a,i)=>!A.slice(0,i).some(b=>Math.hypot(a[0]-b[0],a[1]-b[1])<.6));
 // stitching, where it shows on the finished strap
 let LS,SS=[];
 if(single){LS=pass?[...row(15.5),...row(23.5)]:[...row(5),...row(10.5)];if(!pass)SS=[...row(5),...row(10.5),...row(S-23.5),...row(SR)]}
 else{LS=uniq([...walk(inset(long(5-o).P,o)),...row(5)]);const a=inset([...sides(5-o,SR+o),...flip(sides(5-o,SR+o))],o),k=a.length/2;SS=uniq([...walk(a.slice(0,k)),...walk(a.slice(k)),...row(5),...row(SR)])}
 const adj=Array.from({length:s.wnh},(_,i)=>[L-30-i*s.wsp,c]),last=L-30-(s.wnh-1)*s.wsp,big=Math.min(8,Math.round((W-2*o)*.5*2)/2),rh=rally?[[18,big],[18+big+2,big-1],[18+2*big+3,big-2]]:[],RH=rh.map(q=>({...H_(X0+q[0],c,'hole'),dia:q[1]})),slot=x=>outline(box(11,3,1.49,1.49,1.49,1.49)).map(q=>q[0]=='A'?['A',q[1],q[2],q[3]+x-5.5,q[4]+c-1.5]:[q[0],q[1]+x-5.5,q[2]+c-1.5]);
 const ly=R(c-Math.min(3.7,W*.19)),G=long(0),AH=dx=>adj.map(q=>({...H_(q[0]+dx,q[1],'hole'),dia:2})),front=(len,w)=>[{x:0,y:c-w/2,r:2},{x:len,y:c-w/2}],back=(len,w)=>[{x:len,y:c+w/2},{x:0,y:c+w/2,r:2}],core=v=>v.filter((q,i)=>i>0&&i<v.length-1);
 add(pass?'Strap':'Long side',X0+L,W,[...front(X0,W),...core(sh(G.v,X0)),...back(X0,W)],[...hs(LS,X0),...hs(LS.filter(q=>q[0]<=(pass?BT:T)-2).map(q=>[-q[0],q[1]]),pass?BT:T),...AH(X0),...RH],{ly,lx:X0+L*.3,marks:[[R(X0-(pass?wb:wl)/2),0,R(X0-(pass?wb:wl)/2),W]],...(pass?{cuts:[slot(BT+wb/2)]}:{})});
 if(!single)add('Long lining',L-2.5,W,sh(long(2.5).v,-2.5),[...hs(LS,-2.5),...AH(-2.5)],{ly,lx:L*.3});
 if(!pass){const X1=X0+S,len=R(X1+wb+BT),up=sides(0,S).slice(1).map(q=>({x:q[0]+X0,y:q[1]}));
  add('Buckle side',len,W,[...front(X0,W),...up,{x:len,y:c-B/2,r:2},{x:len,y:c+B/2,r:2},...[...up].reverse().map(q=>({x:q.x,y:W-q.y})),...back(X0,W)],[...hs(SS,X0),...hs(SS.filter(q=>q[0]<=T-2).map(q=>[-q[0],q[1]]),T),...hs(SS.filter(q=>q[0]>=S-BT+2).map(q=>[S-q[0],q[1]]),X1+wb),...RH],{ly,lx:X0+S*.42,marks:[[R(X0-wl/2),0,R(X0-wl/2),W],[R(X1+wb/2),0,R(X1+wb/2),W]],cuts:[slot(X1+wb/2)]});
  if(!single){const e=S-13,q=sides(2.5,e).map(k=>({x:k[0]-2.5,y:k[1]}));add('Buckle lining',e-2.5,W,[...q,...[...q].reverse().map(k=>({x:k.x,y:W-k.y}))],hs(SS,-2.5),{ly,lx:(e-2.5)/2})}}
 const kp=R(2*(B+1.5)+(single?5*t:4*(t+s.tl))+11);add('Fixed keeper',kp-3,5,box(kp-3,5),[],{ly:2.5});add('Free keeper',kp,5,box(kp,5),[],{ly:2.5});
 let pad=null;if(bund){const hw=(s.wcase+6)/2,ew=(s.lugW+5)/2,kx=s.wl2l/2+8,PL=Math.max(110,2*(kx+12)),mx=PL/2,fl=Math.min(16,hw*.7),te=mx-5,wide=x=>x<=fl?hw:hw-(x-fl)/(te-fl)*(hw-ew),D=s.lugW/2+2.5,sp=R(s.lugW+2*Math.hypot(2.5,2*t+s.tl+.6));
  const q=[[-mx,ew,5],[-te,ew,4],[-fl,hw,12],[fl,hw,12],[te,ew,4],[mx,ew,5]],v=rnd([...q.map(a=>({x:a[0]+mx,y:hw-a[1],r:a[2]})),...[...q].reverse().map(a=>({x:a[0]+mx,y:hw+a[1],r:a[2]}))]);
  add('Pad',PL,2*hw,v,[-1,1].flatMap(a=>[-1,1].flatMap(b=>[-2,2].map(d=>H_(mx+a*kx+d,hw+b*D,'h')))),{ly:hw});for(let i=0;i<2;i++)add('Pad loop',sp+7,8,box(sp+7,8,1,1,1,1),[3.5,sp+3.5].flatMap(x=>[2,6].map(y=>H_(x,y,'h'))),{ly:4});
  seam+=32;pad={hw,mx,v,kx,sp};say(wide(kx+4)>=D+2.5,wide(kx+4)>=D+2.5?`The pad is ${R(2*hw)} mm wide, 3 mm more than the watch all round`:'The pad is too narrow where the strap loops are sewn on. Check the watch case and lug to lug sizes');say(true,'Cut the pad from leather about 1.5 to 2 mm thick. It adds roughly 10 to 13 mm round the wrist, so go up a strap size if you are between two')}
 say(W-2*o>=6,W-2*o>=6?`For a watch with ${s.lugW} mm between the lugs. You need ${pass?'':`two ${s.lugW} mm spring bars and `}a ${R(s.lugW-tap)} mm buckle`:'Too narrow for that stitch offset. Bring the stitching nearer the edge');
 say(rally?last-3>=rh[2][0]+rh[2][1]/2:last>=(pass?70:17),(rally?last-3>=rh[2][0]+rh[2][1]/2:last>=(pass?70:17))?`${s.wnh} holes for the buckle, ${s.wsp} mm apart, starting 30 mm from the tip. Punch them at 2 mm`:'The buckle holes run too close to the watch. Use fewer holes or a smaller spacing');
 if(rally)say(rh[2][0]+rh[2][1]/2<=S-BT+1,rh[2][0]+rh[2][1]/2<=S-BT+1?`The racing holes are ${rh.map(q=>q[1]).join(', ')} mm. Punch the top layer only to show the lining, or both layers to let air through`:'The buckle side is too short for three racing holes. Use a longer strap size');
 if(pass)say(t<=1.8,t<=1.8?'It slides behind the watch under both spring bars, so check it passes through before you finish the edges':'That leather may be too thick to pass under the spring bars. Use 1.8 mm or less');else say(t<=(single?2.2:1.5),t<=(single?2.2:1.5)?'Skive the turned-under ends to about half thickness, tapering to nothing, so they fold flat round the bars':`That leather is thick to fold round a spring bar. Use ${single?'2.2':'1.5'} mm or less`);
 say(true,`Glue the keeper ends under the fold behind the buckle before you sew it. The green lines are the fold lines`);say(true,'Mock up the folded ends in scrap with your own spring bars and buckle first');
 const threads=A=>{const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),E=[],ends=[];A.forEach((q,i)=>{const n=A[i+1]&&d(q,A[i+1])<p*1.5;if(n)E.push([q,A[i+1]]);if(!n||!i||d(q,A[i-1])>=p*1.5)ends.push(i)});for(const i of ends){const c=A.map((q,j)=>[d(q,A[i]),j]).filter(k=>Math.abs(k[1]-i)>1&&k[0]<p*1.5).sort((a,b)=>a[0]-b[0])[0];if(c&&!E.some(e=>e.includes(A[i])&&e.includes(A[c[1]])))E.push([A[i],A[c[1]]])}return E.map(([a,b])=>'M'+[.15,.85].map(k=>`${R(a[0]+(b[0]-a[0])*k)} ${R(a[1]+(b[1]-a[1])*k)}`).join('L')).join('')};
 const fin=(x,y,v,col,st)=>`<g transform="translate(${R(x)} ${R(y)}) rotate(90)"><path d="${dOf(outline(v))}" fill="${col}" stroke="#3b1c0b" stroke-width=".8"/><path d="${threads(st)}" stroke="#f7d774" stroke-width=".8" stroke-linecap="round" fill="none"/>`,dot=(A,d)=>A.map(q=>`<circle cx="${R(q[0])}" cy="${c}" r="${(d||q[1])/2}" fill="#16181d"/>`).join(''),col='#b9773f';
 const buck=u=>`<path d="M${u} ${c-B/2-2}h11a2 2 0 0 1 2 2v${B}a2 2 0 0 1 -2 2h-11zM${u} ${c}h13" fill="none" stroke="#dfe7ea" stroke-width="2"/>`,keep=u=>`<rect x="${u}" y="${R(c-B/2-1)}" width="5" height="${R(B+2)}" rx="1" fill="#7d4322" stroke="#3b1c0b" stroke-width=".6"/>`;
 const rect=(a,b)=>{const q=sides(a,b).map(k=>({x:k[0],y:k[1]}));return[...q,...[...q].reverse().map(k=>({x:k.x,y:W-k.y}))]},bar=`<path d="M0 1V${W-1}" stroke="#dfe7ea" stroke-width="1.6"/>`;
 const draw=dims=>{let x='',lab=`${s.lugW} mm, buckle ${R(s.lugW-tap)} mm`;
  if(pass){const m=L/2-10,g=W+14,r1=(g+W)/2,r2=(g-W)/2,Y=m+51,e=s.endS=='round'?Y-W/2:s.endS=='point'?Y-tl:Y,X=g+W,tip=s.endS=='round'?`A${W/2} ${W/2} 0 0 1 ${g} ${R(e)}`:s.endS=='point'?`L${R(g+W/2+1.6)} ${R(Y-1.3)}Q${R(g+W/2)} ${R(Y+.6)} ${R(g+W/2-1.6)} ${R(Y-1.3)}L${g} ${R(e)}`:`H${g}`;
   x=`<path d="M0 ${m}V${r1}A${r1} ${r1} 0 0 1 ${X} ${r1}V${R(e)}${tip}V${r1}A${r2} ${r2} 0 0 0 ${W} ${r1}V${m}Z" fill="${col}" stroke="#3b1c0b" stroke-width=".8"/><g transform="translate(${R(X)} ${R(Y-L)}) rotate(90)">${dot(adj,2)}</g><g transform="translate(${R(W)} ${R(m)}) rotate(90)">${buck(0)}${keep(-12)}${keep(-24)}</g>`;return miniFrame(X,m+55,0,0,[['h',0,W,m+15,MM(s.lugW)]],x,dims,'Finished one-piece watch strap')}
  if(bund){const y=S+18,cy=y+s.wl2l/2,H=y+s.wl2l+L;x=`<g transform="translate(${R(2*pad.hw/2+pad.hw)} ${R(cy-pad.mx)}) rotate(90)"><path d="${dOf(outline(pad.v))}" fill="#7d4322" stroke="#3b1c0b" stroke-width=".8"/></g>`;const X=pad.hw;
   x+=fin(X+c,y+s.wl2l-3,G.v,col,LS)+dot(adj,2)+'</g>'+`<g transform="rotate(180 ${X} ${y+3})">`+fin(X+c,y+3,rect(0,S),col,SS)+buck(S)+keep(S-11.5)+'</g></g>'+[-1,1].map(a=>`<rect x="${R(X-pad.sp/2)}" y="${R(cy+a*pad.kx-4)}" width="${pad.sp}" height="8" rx="1" fill="#5a3016" stroke="#3b1c0b" stroke-width=".6"/>`).join('');
   x+=`<circle cx="${X}" cy="${cy}" r="${s.wcase/2}" fill="#dfe7ea" stroke="#8c97a5"/><circle cx="${X}" cy="${cy}" r="${s.wcase/2-3.5}" fill="#16181d"/><path d="M${X} ${cy}V${cy-s.wcase*.3}M${X} ${cy}L${X+s.wcase*.2} ${cy+3}" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>`;return miniFrame(2*pad.hw,H,0,0,[['h',0,R(2*pad.hw),H,MM(2*pad.hw)],['v',0,S,0,MM(S)],['v',H-L,H,0,MM(L)]],x,dims,'Finished bund strap')}
  // the two halves lie one above the other, both starting from the watch
  const g=W+(dims?30:9),lay=(y,v,st,z)=>fin(0,y,v,col,st).replace(' rotate(90)','')+bar+z+'</g>',f=rh.map(q=>[q[0],q[1]]);x=lay(0,G.v,LS,dot(f)+dot(adj,2))+lay(g,rect(0,S),SS,dot(f)+buck(S)+keep(S-11.5));
  return miniFrame(L,g+W,0,0,[['u',0,L,0,MM(L)],['h',0,S,g+W,MM(S)],['v',0,W,0,MM(s.lugW)],...(adj.length>1?[['h',R(Math.min(...adj.map(q=>q[0]))),R(Math.max(...adj.map(q=>q[0]))),W,`${adj.length} holes, ${MM(s.wsp)} apart`]]:[])],x,dims,'Finished watch strap')};
 return finish(pieces,[],checks,s,{P:L,H:W,TW:L,LW:L,off0:0,closed:[L+S,s.lugW],seam,draw})}
function buildBadge(s){
 const{o,p,pieces,checks,strips,H_,say,up,add,cup,st,leather}=kit(s),cw=s.port?s.cardH:s.cardW,ch=s.port?s.cardW:s.cardH,r=5,W=up(cw+s.ease+2*o),step=Math.max(p,Math.round(s.step/p)*p),H=up(Math.max(o+ch+4+o,o+(s.pk-1)*step+ch+2)),cu=cup(W,H,r),hp=s.grom||5,tw=Math.max(22,hp+14),tab=R(hp+14);
 const cy=H-o-ch,x0=Math.max(s.idB,(W-cw)/2+4),x1=W-x0,yA=Math.max(s.idB,cy+4),yB=Math.min(H-s.idB,H-o-4),ww=R(x1-x0),wh=R(yB-yA),win=outline(box(ww,wh,3,3,3,3)).map(q=>q[0]=='A'?['A',q[1],q[2],q[3]+x0,q[4]+yA+tab]:[q[0],q[1]+x0,q[2]+yA+tab]);
 const fv=[{x:0,y:tab,r:2},{x:(W-tw)/2,y:tab,r:5},{x:(W-tw)/2,y:0,r:7},{x:(W+tw)/2,y:0,r:7},{x:(W+tw)/2,y:tab,r:5},{x:W,y:tab,r:2},{x:W,y:H+tab,r},{x:0,y:H+tab,r}];
 add('Front frame',W,H+tab,fv,[...cu.map(h=>H_(h.x,h.y+tab,h.d)),H_(W/2,hp/2+5,'grom')],{ly:tab+4.4,cuts:[win]});
 const ci=o>=3?1:0;if(s.clearw)add('Clear window',W-2*ci,H-ci,box(W-2*ci,H-ci,0,0,r,r),cu.map(h=>H_(h.x-ci,h.y,h.d)),{clear:1,ly:12});
 const bk=[...cu];add('Back',W,H,withNotch(box(W,H,2,2,r,r),W,s.notch,R(cy+7)),bk,{ly:H*.4});let seam=cu.length*p,ps=[];
 // each pocket behind has its own bottom stitch row one step higher, so every card shows
 for(let i=0;i<s.pk;i++){const lift=(s.pk-1-i)*step,h=R(o+ch-s.expose),y0=H-lift-h;if(h<20)continue;const q=cu.filter(k=>k.y-y0>=1.8&&k.y<=H-lift-1.8).map(k=>H_(k.x,k.y-y0,k.d));
  if(lift)for(let x=o+p;x<W-o-p/2;x+=p){bk.push(H_(x,H-lift-o,'h'));q.push(H_(x,h-o,'h'));seam+=p}
  add('Card pocket',W,h,box(W,h,0,0,lift?0:r,lift?0:r),q,{ly:9});ps.push(R(h+lift))}
 strips.push(['Lanyard',s.strapL,s.strapW,1]);
 say(ww>=30&&wh>=25,`Window opening is ${ww} × ${wh} mm, so the frame overlaps the card by about 4 mm all round`);say(true,`Card drops in at the top. ${s.notch?'The thumb notch in the back lets you push it up again':'Turn the thumb notch on if you want to push it out easily'}`);
 if(ps.length)say(ps.length==s.pk,`${ps.length} card pocket${ps.length>1?'s':''} on the back, sewn into the same seam`);if(ps.length>1)say(true,`Each card sits ${step} mm above the one in front. Sew the bottom row${ps.length>2?'s':''} of the back pocket${ps.length>2?'s':''} to the back piece first, starting with the highest`);say(true,'Sew round both sides and the bottom in one go, through every layer. Leave the top open');say(true,`The ${hp} mm hole in the tab is for a lanyard clip. Use the lanyard strip, or a cord like the one on your own holder`);
 if(s.clearw)say(true,'Cut the clear sheet by hand round its template. Never laser PVC: the fumes are toxic and damage the machine');
 return finish(pieces,[],checks,s,{P:W,H,TW:W,LW:W,off0:0,closed:[W,H+tab],seam,strips,draw:dims=>{const lw=Math.min(8,s.strapW);let x=`<path d="M${W/2} ${-tab+hp/2+5}C${W*.3} ${-tab-14} ${W*.12} ${-tab-20} ${W*.1} ${-tab-34}M${W/2} ${-tab+hp/2+5}C${W*.7} ${-tab-14} ${W*.88} ${-tab-20} ${W*.9} ${-tab-34}" fill="none" stroke="#5a3016" stroke-width="${lw*.6}"/>`;
  x+=leather(box(W,H,r,r,r,r),'#7d4322')+`<g transform="translate(${R((W-cw)/2)} ${R(cy)})"><rect width="${cw}" height="${ch}" rx="3.2" fill="#f3e9ee"/>${s.port?`<circle cx="${cw/2}" cy="${ch*.36}" r="9" fill="#8c97a5"/><path d="M${cw/2-15} ${ch*.64}a15 14 0 0 1 30 0z" fill="#8c97a5"/><path d="M${cw*.24} ${ch*.75}H${cw*.76}M${cw*.32} ${ch*.84}H${cw*.68}" stroke="#8c97a5" stroke-width="2.4"/>`:`<circle cx="${cw*.28}" cy="${ch*.4}" r="7" fill="#8c97a5"/><path d="M${cw*.28-11} ${ch*.74}a11 11 0 0 1 22 0z" fill="#8c97a5"/><path d="M${cw*.5} ${ch*.36}H${cw*.86}M${cw*.5} ${ch*.52}H${cw*.86}M${cw*.5} ${ch*.68}H${cw*.74}" stroke="#8c97a5" stroke-width="2.4"/>`}</g>`;
  x+=`<g transform="translate(0 ${-tab})"><path d="${dOf(outline(fv))}${dOf(win)}M${W/2-hp/2} ${hp/2+5}a${hp/2} ${hp/2} 0 0 0 ${hp} 0a${hp/2} ${hp/2} 0 0 0 ${-hp} 0Z" fill-rule="evenodd" fill="#b9773f" stroke="#3b1c0b" stroke-width=".8"/></g>`+st(cu)+`<path d="M${W/2-5} ${-tab+hp/2+5}q5 -9 10 0" fill="none" stroke="#d9d4c5" stroke-width="2.4"/>`;if(ps.length){x+=`<g transform="translate(${R(W+14)} 0)">${leather(box(W,H,2,2,r,r),'#7d4322')}${ps.map((h,i)=>`<rect x="${R((W-cw)/2)}" y="${R(H-h-s.expose)}" width="${cw}" height="30" rx="3.2" fill="${['#e9c33c','#d5562f','#24456b'][i]}"/>${leather(box(W,h,0,0,r,r),i%2?'#c08040':'#a9652f',0,H-h)}`).join('')}${st(cu)}</g>`}
  return miniFrame(ps.length?2*W+14:W,H+tab+30,0,-tab-30,sized(0,0,W,H),x,dims,'Finished ID holder')}})}
function nest(list,s){const m=4,g=3,W=s.bedW-2*m,H=s.bedH-2*m,out=[],bad=[];
 const it=list.map(q=>{let rot=q.h>q.w&&q.h<=W;if((rot?q.h:q.w)>W||(rot?q.w:q.h)>H)rot=!rot;const w=rot?q.h:q.w,h=rot?q.w:q.h;if(w>W||h>H)bad.push(q.label);return{q,rot,w,h}}).filter(t=>t.w<=W&&t.h<=H).sort((a,b)=>b.h-a.h||b.w-a.w);
 for(const t of it){let ok=0;for(const sh of out){for(const f of sh.rows)if(t.h<=f.h&&f.x+t.w<=W){sh.items.push({...t,x:m+f.x,y:m+f.y});f.x+=t.w+g;ok=1;break}
   if(!ok&&sh.y+t.h<=H){sh.items.push({...t,x:m,y:m+sh.y});sh.rows.push({x:t.w+g,y:sh.y,h:t.h});sh.y+=t.h+g;ok=1}if(ok)break}
  if(!ok)out.push({items:[{...t,x:m,y:m}],rows:[{x:t.w+g,y:0,h:t.h}],y:t.h+g})}
 out.bad=bad;return out}
const O='10 30 41 45 36 16 05 01 10',PP='06 00 30 41 42 33 03';
const FONT={A:'06 02 20 42 46|04 44',B:'00 30 41 42 33 03|33 44 45 36 06 00',C:'41 30 10 01 05 16 36 45',D:'00 20 42 44 26 06 00',E:'40 00 06 46|03 33',F:'40 00 06|03 33',G:'41 30 10 01 05 16 36 45 43 23',H:'00 06|40 46|03 43',I:'20 26',J:'40 45 36 16 05',K:'00 06|40 03 46',L:'00 06 46',M:'06 00 23 40 46',N:'06 00 46 40',O,P:PP,Q:O+'|24 46',R:PP+'|23 46',S:'41 30 10 01 02 13 33 44 45 36 16 05',T:'00 40|20 26',U:'00 05 16 36 45 40',V:'00 26 40',W:'00 16 23 36 40',X:'00 46|40 06',Y:'00 23 40|23 26',Z:'00 40 06 46',0:O,1:'11 20 26',2:'01 10 30 41 42 06 46',3:'01 10 30 41 42 33 13|33 44 45 36 16 05',4:'36 30 04 44',5:'40 00 03 33 44 45 36 16 05',6:'40 10 01 05 16 36 45 44 33 03',7:'00 40 16',8:'10 30 41 42 33 13 02 01 10|13 04 05 16 36 45 44 33',9:'43 13 02 01 10 30 41 45 36 16'};
function text(t,cx,cy,f,z=.5){const adv=6*z,x0=cx-(t.length*adv-2*z)/2;return[...t.toUpperCase()].map((c,i)=>(FONT[c]||'').split('|').filter(Boolean).map(l=>'M'+l.split(' ').map(q=>f(x0+i*adv+q[0]*z,cy+(q[1]-3)*z).map(R).join(' ')).join('L')).join('')).join('')}
// screen=true adds a filled look; false gives LightBurn-ready strokes
function sheetSVG(sh,s,screen){const g=sh.items.map(t=>{const q=t.q,f=t.rot?(x,y)=>[t.x+q.h-y,t.y+x]:(x,y)=>[t.x+x,t.y+y],col=screen?['#a3260f','#1e4fa8','#0f5a50']:['#ff0000','#0000ff','#00e000'];
  const lab=q.label+(s.all?'':' X'+q.qty),lx=q.lx||q.w/2;
  return`<g fill="none" stroke-width="${screen?.5:.1}"><path d="${q.vert?text(lab,0,0,(u,v)=>f(q.w/4+1.5+v,q.h/2-u),Math.min(.5,(q.h-10)/(lab.length*6))):text(lab,lx,q.ly,f,Math.min(.5,(q.w-6)/(lab.length*6)))}" stroke="${col[2]}"/>${q.marks.map(m=>{const a=f(m[0],m[1]),b=f(m[2],m[3]);return`<path d="M${a.map(R).join(' ')}L${b.map(R).join(' ')}" stroke="${col[2]}"/>`}).join('')}${q.holes.map(h=>{const a=f(h.x,h.y);return`<circle cx="${R(a[0])}" cy="${R(a[1])}" r="${(h.dia?h.dia:h.d=='pop'?s.popper:h.d=='riv'?3:h.d=='grom'?s.grom:s.hole)/2}" stroke="${col[1]}"/>`}).join('')}${(q.cuts||[]).map(c=>`<path d="${dOf(c,f)}" stroke="${col[0]}"/>`).join('')}<path d="${dOf(q.c,f)}" stroke="${col[0]}"/></g>`}).join('');
 return`<svg xmlns="http://www.w3.org/2000/svg" ${screen?'':`width="${s.bedW}mm" height="${s.bedH}mm" `}viewBox="${screen?`-4 -4 ${s.bedW+8} ${s.bedH+8}`:`0 0 ${s.bedW} ${s.bedH}`}">${screen?`<rect width="${s.bedW}" height="${s.bedH}" fill="#efdfbd"/>`:''}${g}</svg>`}
const TAN=['#7d4322','#b9773f','#a9652f','#c0803f'];
// ---- how every picture is finished. The drawings above are plain shapes in a few set colours; this turns them into a pattern maker's drawing:
// a fine dark outline, a light wash of tan and thin stitches on cream paper. u is the line weight in mm, and big=0 is for the small tiles, which leave out the worked edges
const PAPER='#fbf8f1',INK='#2a2521',DIMC='#5d6a75',TONE={'#7d4322':'#a98d6f','#b9773f':'#dccbb2','#a9652f':'#d0bb9d','#c0803f':'#d6c3a7','#c08040':'#d6c3a7','#8c4e2a':'#b89c7c','#96562a':'#c3aa8b','#8f552b':'#b89c7c','#6b3819':'#a98d6f','#c98a50':'#e3d5bf','#c58648':'#e3d5bf','#5a3016':'#98795a','#4a2712':'#7d654c','#8a4d27':'#b89c7c','#d5562f':'#b89c7c','#2b1509':'#5b4937'},METAL=new Set(['#d9d4c5','#dfe7ea','#e4dfd0','#e3c26a']),PLAIN=new Set(['#24456b','#d5562f','#e9c33c','#3f8f86','#5b3a63','#dfe7ea','#2b2b2e','#f3e9ee','#d9d4c5']);
let inkN=0;
function ink(svg,u,big){const id='x'+(++inkN)+'_',Z=v=>R(v*u),line=`stroke="${INK}" stroke-width="${Z(1)}" stroke-linejoin="round"`,wash=(t,k)=>t+(k||'');let n=0;
 return svg.replace(/<(path|rect|circle|ellipse)\b([^>]*?)\/>/g,(raw,tag,at)=>{
  const a={};at.replace(/([\w-]+)="([^"]*)"/g,(_,k,v)=>a[k]=v);const f=a.fill,k=a.stroke,w=+a['stroke-width']||1,none=!f||f=='none',d=a.d,
   shape=Object.keys(a).filter(q=>!/^(fill$|fill-op|stroke|transform)/.test(q)).map(q=>`${q}="${a[q]}"`).join(' '),T=a.transform?` transform="${a.transform}"`:'',cap=a['stroke-linecap']?` stroke-linecap="${a['stroke-linecap']}"`:'',dash=a['stroke-dasharray']?` stroke-dasharray="${a['stroke-dasharray']}"`:'',
   el=x=>`<${tag} ${shape}${T} ${x}/>`,st=(c,W,x='')=>el(`fill="none" stroke="${c}" stroke-width="${R(Math.max(W,.2))}"${x}`);
  // thread, zip teeth, then anything drawn as a thick line: straps, cords, rings and buckles
  if(k=='#f7d774')return(big?st(PAPER,2.6*u,' stroke-linecap="round"'+dash):'')+st('#4d3c2c',(big?.95:.8)*u,' stroke-linecap="round"'+dash);
  if(none&&dash&&k=='#d9d4c5')return st(INK,w+1.2*u)+st('#eae6dc',w)+st('#6f675b',w,dash);
  if(none&&k=='#2b2b2e')return st(INK,w)+st('#cdc5b6',w-1.6*u);
  if(none&&w>=3&&k=='#3b1c0b')return'';
  if(none&&TONE[k]&&w>=2){const c=TONE[k];return st(INK,w+u,cap)+st(c,Math.max(.3,w-u),cap)+(big&&w>7*u?st('#6b573f',w-4.5*u,cap+' stroke-opacity=".45"')+st(c,w-5.6*u,cap):'')}
  if(none&&k=='#6b665a'&&w>3)return'';
  if(none&&tag=='path'&&k=='#8c97a5'&&w<=3)return st('#b9b2a6',w);
  if(none&&(METAL.has(k)||k=='#8c97a5')&&w>=1)return st(INK,Math.max(w,2.6*u),cap+' stroke-linejoin="round"')+st(k=='#8c97a5'&&w>3?'#c9cccc':'#eceae4',Math.max(w-1.6*u,u),cap+' stroke-linejoin="round"');
  if(none&&k=='#e8c08a')return st('#6b573f',w+u,cap)+st('#f3ead9',w-.3*u,cap);
  if(none&&k=='#fff')return st(a['stroke-dasharray']?DIMC:INK,1.1*u,a['stroke-dasharray']?` stroke-dasharray="${Z(6)} ${Z(4)}"`:cap);
  if(none)return k=='#d9d4c5'||k=='#dfe7ea'?'':st(INK,(k=='#f0c96a'||k=='#8e2f14'||a['stroke-opacity']?.6:1)*u,dash?` stroke-dasharray="${Z(4)} ${Z(3)}"`:'');
  if(f=='#dff1f8')return el(`fill="#e6eef0" fill-opacity=".55" stroke="${DIMC}" stroke-width="${Z(.6)}"`);
  if(tag=='circle'&&f=='#f7d774')return el(`fill="#4d3c2c"`);
  // holes show the paper, a watch has a plain dial
  if(f=='#16181d')return el(`fill="${tag=='circle'&&+a.r>=9?'#f4f2ec':PAPER}" ${line}`);
  if(f=='#8c97a5'&&!k)return el('fill="#b9b2a6"');
  if(TONE[f]&&!(tag=='rect'&&a.rx=='3.2')&&!(f=='#d5562f'&&(tag=='rect'||!k))){const t=TONE[f];if(!k&&tag=='path'&&f=='#c98a50')return el(`fill="${t}"`);
   if(!big)return el(`fill="${t}" ${line}`);const c=id+(n++);
   return el(`fill="${t}"`)+`<clipPath id="${c}"><${tag} ${shape}${a['fill-rule']?' clip-rule="evenodd"':''}/></clipPath><g${T}><${tag} ${shape} clip-path="url(#${c})" fill="none" stroke="#6b573f" stroke-opacity=".5" stroke-width="${Z(6)}"/><${tag} ${shape} clip-path="url(#${c})" fill="none" stroke="${t}" stroke-width="${Z(4.9)}"/></g>`+st(INK,u,' stroke-linejoin="round"')}
  // poppers, studs and eyelets
  if((tag=='circle'||tag=='ellipse')&&METAL.has(f)){const r=+a.r;return el(`fill="#eceae4" ${line}`)+(big&&r>3&&r<9?`<circle cx="${a.cx}" cy="${a.cy}" r="${R(r*.66)}" fill="none" stroke="${INK}" stroke-width="${Z(.6)}"/>`:'')}
  // cards, pens, tools and the rest: plain, so the leather is what you look at
  const card=tag=='rect'&&a.rx=='3.2'||f=='#f3e9ee';if(k=='#3a424c'||f=='#8c97a5')return el(`fill="${f=='#8c97a5'?'#dcdcd8':'#c9c8c3'}" ${line}`);
  if(PLAIN.has(f)){const X=+a.x||0,Y=+a.y||0,W=+a.width;return el(`fill="${card||tag=='path'?'#f4f2ec':f=='#d9d4c5'?'#eceae4':f=='#e9c33c'||f=='#3f8f86'?'#e4e1d8':'#d3d1ca'}" stroke="${card?'#7d756a':INK}" stroke-width="${Z(card?.8:.9)}"`)+(big&&card&&f!='#f3e9ee'?`<path d="M${R(X+W*.05)} ${R(Y+4.5)}h${R(W*.11)}" stroke="#aaa297" stroke-width="${Z(.8)}"/>`:'')}
  return raw}).replace(/(<text[^>]*?)fill="#fff"/g,`$1fill="${INK}"`).replace(/ fill-opacity="\.85"/g,'')}
const parts=t=>({vb:t.match(/viewBox="([^"]*)"/)[1].split(' ').map(Number),ms:JSON.parse(t.match(/data-m='([^']*)'/)?.[1]||'[]'),in:t.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,''),alt:t.match(/aria-label="([^"]*)"/)?.[1]||''});
// The second view beside the main one: a wallet shut, a bag from the side, a strap folded round its bar. Each is drawn from the same sizes as the pieces
function also(m,s,side){const lea=(v,c,x=0,y=0)=>`<path transform="translate(${R(x)} ${R(y)})" d="${dOf(outline(v))}" fill="${c}" stroke="#3b1c0b" stroke-width=".8"/>`,pop=(x,y,r=5)=>`<circle cx="${R(x)}" cy="${R(y)}" r="${r}" fill="#d9d4c5" stroke="#6b665a"/>`,run=(x,a,b)=>{let t='';for(let y=a;y<b-1;y+=s.pitch)t+=`M${R(x)} ${R(y+s.pitch*.14)}v${R(s.pitch*.72)}`;return t},th=t=>`<path d="${t}" stroke="#f7d774" stroke-width=".9" stroke-linecap="round" fill="none"/>`,pan=(cap,vb,ms,g)=>({cap,vb,ms,in:g});
 if(side!='in')return[];
 if(m.bag){const{H,D,F,zip}=m.bag;if(!D)return[];const sw=Math.min(s.strapW,D-4),cross=s.strap=='cross'&&D>=s.strapW+4,hand=s.strap=='handles'&&!s.flap,top=cross?Math.min(H*.3,70):hand?H*.42+s.strapW/2:m.bag.th?60:5;let g='';
  if(cross)g+=`<path d="M${D/2} 2V${R(-top+6)}" fill="none" stroke="#8a4d27" stroke-width="${sw-1}"/><path d="M${R(D/2-sw/2-4)} ${R(-top+6)}h${R(sw*.5)}l${R(sw*.15)} ${R(-sw*.25)}l${R(sw*.2)} ${R(sw*.5)}l${R(sw*.15)} ${R(-sw*.25)}h${R(sw*.5)}" fill="none" stroke="#3b1c0b" stroke-width=".6"/>`;
  if(hand)for(const x of[2.5,D-2.5])g+=`<path d="M${x} 56V${R(-top+6)}" fill="none" stroke="#8a4d27" stroke-width="3.2" stroke-linecap="round"/>`;
  if(m.bag.th&&!cross)g+=`<path d="M${R(D/2)} 2V-50" fill="none" stroke="#8a4d27" stroke-width="20" stroke-linecap="round"/>`;
  g+=lea(box(D,H,2,2,3,3),'#b9773f')+`<path class="hat" d="M1 1H${R(D-1)}V${R(H-1)}H1Z"/>`+th(run(s.off,6,H-3)+run(D-s.off,6,H-3));
  if(F)g+=lea([{x:-2.4,y:-2.4,r:3},{x:D+.5,y:-2.4,r:3},{x:D+.5,y:3},{x:0,y:3},{x:0,y:F},{x:-2.4,y:F}],'#a9652f');if(zip)g+=`<path d="M${D/2-3} 1.6h6" stroke="#d9d4c5" stroke-width="3" stroke-dasharray="1.6 1.2" fill="none"/>`;
  if(cross)g+=lea(box(sw,40,3,3,3,3),'#7d4322',D/2-sw/2,-2)+pop(D/2,14,3)+pop(D/2,28,3);
  return[pan('Side',[-5,-top,D+10,H+top+3],[['h',0,R(D),R(H),MM(D)]],g)]}
 if(m.dopp){const{W,H,D,r,ends,hd}=m.dopp;let g=lea(box(D,H,r,r,r,r),'#8f552b');if(ends)g+=ends.map(h=>`<circle cx="${h.x}" cy="${h.y}" r=".8" fill="#f7d774"/>`).join('');else g+=`<path d="M${D/2} 3V${H-3}" fill="none" stroke="#3b1c0b" stroke-width=".8"/>`+th(run(D/2-4,4,H-4)+run(D/2+4,4,H-4));
  if(hd)g+=lea(box(Math.max(20,D-2*hd.xl-4),hd.sw,3,3,3,3),'#b9773f',D/2-Math.max(20,D-2*hd.xl-4)/2,H/2-hd.sw/2);
  g+=`<rect x="${R(D/2-5)}" y="-2.5" width="10" height="5" rx="2" fill="#d9d4c5" stroke="#6b665a"/>`;return[pan('End',[-4,-6,D+8,H+10],[['h',0,R(D),R(H),MM(D)]],g)]}
 if(s.kind=='lace'){const[,h,D]=m.closed;return[pan('Side',[-4,-5,D+8,h+10],[['h',0,R(D),R(h),MM(D)]],lea(box(D,h,2,2,D*.12,D*.12),'#b9773f')+`<path class="hat" d="M1 1H${R(D-1)}V${R(h-1)}H1Z"/>`+`<path d="${Array.from({length:Math.floor((h-12)/9)},(_,i)=>`M0 ${8+i*9}l7 -3M${R(D)} ${8+i*9}l-7 -3`).join('')}" fill="none" stroke="#e8c08a" stroke-width="2.6" stroke-linecap="round"/>`)]}
 if(s.kind=='bucket'){const D=m.P,r=D/2,n=Math.round(Math.PI*(D-2*s.off)/s.pitch);let t='';for(let i=0;i<n;i++){const q=k=>{const a=2*Math.PI*(i+k)/n;return`${R(r+(r-s.off)*Math.cos(a))} ${R(r+(r-s.off)*Math.sin(a))}`};t+=`M${q(.14)}L${q(.86)}`}return[pan('Base',[-3,-3,D+6,D+6],[['h',0,R(D),R(D),MM(D)]],`<circle cx="${r}" cy="${r}" r="${r}" fill="#b9773f" stroke="#3b1c0b"/>`+th(t))]}
 if(s.kind=='eye'&&s.form!='sleeve'&&m.closed[2]){const W=m.closed[0],D=m.closed[2],t=s.ts,c=D*1.15,o=(k,y)=>`C${R(W*.25)} ${R(y+k)} ${R(W*.75)} ${R(y+k)}`;return[pan('From above',[-3,-3,W+6,D+6],[['v',0,R(D),0,MM(D)]],`<path d="M0 0H${W}V${R(2*t)}${`C${R(W*.72)} ${R((D-2*t)*4/3+2*t)} ${R(W*.28)} ${R((D-2*t)*4/3+2*t)} 0 ${R(2*t)}`}Z" fill="#b9773f" stroke="#3b1c0b"/><path d="M${R(W*.05)} ${R(t)}H${R(W*.95)}C${R(W*.7)} ${R((D-2*t)*4/3+t*.6)} ${R(W*.3)} ${R((D-2*t)*4/3+t*.6)} ${R(W*.05)} ${R(t)}Z" fill="#4a2712" stroke="#3b1c0b"/>`)]}
 if(s.kind=='tool'&&s.form=='single'){const H=m.closed[1],D=Math.max(8,m.closed[2]),t=s.ts,K=m.pieces.find(q=>q.name=='Front'),y=H-K.h,loop=m.pieces.find(q=>q.name=='Belt loop');let g='';
  g+=`<rect x="${R(t)}" y="${R(s.flap?H-s.off-s.toolL:Math.min(0,H-s.off-s.toolL))}" width="${R(Math.max(3,D-2*t))}" height="${R(Math.min(s.toolL,y-Math.min(s.flap?1e9:0,H-s.off-s.toolL)+20))}" rx="3" fill="#8c97a5" stroke="#3a424c"/>`;
  g+=`<path d="M0 ${R(y)}H${R(D-t)}V${R(H-4)}Q${R(D-t)} ${R(H)} ${R(D-t-4)} ${R(H)}H${R(D*.5)}Q0 ${R(H)} 0 ${R(H-D*.5)}Z" fill="#b9773f" stroke="#3b1c0b"/>`+lea(box(t,H,0,0,0,0),'#7d4322',D-t)+th(run(D-t-s.off,y+4,H-6));
  if(s.flap)g+=lea([{x:-t,y:0,r:Math.min(6,D*.3)},{x:D,y:0,r:3},{x:D,y:t},{x:0,y:t,r:1},{x:0,y:y+32},{x:-t,y:y+32}],'#a9652f')+`<rect x="${R(-t-1.8)}" y="${R(y+15)}" width="2" height="9" rx="1" fill="#d9d4c5" stroke="#6b665a"/>`;
  if(loop){const a=8,b=a+loop.h-8;g+=`<path d="M${R(D)} ${a}h${R(t)}q5 4 5 14V${R(b-14)}q0 10 -5 14h${R(-t)}v${R(-t)}q3 -3 3 -${R(12)}V${R(a+14)}q0 -9 -3 -12Z" fill="#a9652f" stroke="#3b1c0b"/>`}
  const up=s.flap?4:Math.max(4,s.off+s.toolL-H+4);return[pan('Side',[-t-6,-up,D+t+16,H+up+4],[['h',0,R(D),R(H),MM(D)]],g)]}
 if(s.form=='cable'){const q=m.pieces[0];return[pan('Opened out',[-3,-3,q.w+6,q.h+6],[['h',0,q.w,q.h,MM(q.w)],['v',0,q.h,0,MM(q.h)]],`<path d="${dOf(q.c)}" fill="#b9773f" stroke="#3b1c0b"/>`+q.holes.map(h=>s.tieF=='stud'?`<circle cx="${h.x}" cy="${h.y}" r="2" fill="#16181d"/>`:pop(h.x,h.y)).join('')+(q.cuts||[]).map(c=>`<path d="${dOf(c)}" fill="#16181d"/>`).join(''))]}
 if(s.kind=='watch'&&s.form!='pass'&&s.form!='bund'){const r=2.4,t=3.4,x=7,L=46,d=`M${L} 1.5H${x}a${r+t} ${r+t} 0 0 0 0 ${2*(r+t)}H${x+24}L${x+33} ${1.5+2*r+t+.3}L${x+24} ${1.5+2*r+t}H${x}a${r} ${r} 0 0 1 0 ${-2*r}H${L}Z`;return[pan('Fold round the spring bar',[0,0,L+2,15],[],`<path d="${d}" fill="#b9773f" stroke="#3b1c0b"/><path class="hat" d="${d}"/><circle cx="${x}" cy="${1.5+r+t}" r="${r}" fill="#d9d4c5" stroke="#6b665a"/>`)]}
 if(s.form=='truck'||s.preset=='trucker'||m.pieces[0]?.name=='Outer'&&s.kind=='mini'){const W=m.TW,h=m.closed[1];return[pan('Closed',[-3,-3,W+6,h+6],[['v',0,R(h),0,MM(h)]],lea(box(W,h,2,2,s.r||8,s.r||8),'#7d4322')+pop(W*.2,h-8)+pop(W*.8,h-8))]}
 if(!m.draw&&s.kind!='holder'||s.kind=='passport'||s.kind=='step'){const[w,h]=m.closed,e=m.zipLine?4:1,o=parts(flatView({...m,draw:null},s,'out',0));
  return[pan('Closed',[-3,-5,w+6,h+10],[['h',0,R(w),R(h),MM(w)]],`<svg x="0" y="${-e}" width="${R(w+e)}" height="${R(h+2*e)}" viewBox="${R(m.TW-w)} ${-e} ${R(w+e)} ${R(h+2*e)}">${o.in}</svg><path d="M.5 ${s.r/2}V${R(h-s.r/2)}" fill="none" stroke="#3b1c0b" stroke-width=".8"/>`)]}
 return[]}
// Lay the views out to fill the space, side by side or one above the other, and put the measurements round them
function view(m,s,side,dims=1){const A=parts(flatView(m,s,side,dims)),open=`role="img" aria-label="${dims?A.alt:''}"`;
 if(!dims){const[x,y,w,h]=A.vb,p=Math.max(w,h)*.05;return`<svg viewBox="${R(x-p)} ${R(y-p)} ${R(w+2*p)} ${R(h+2*p)}" ${open} style="background:${PAPER};border-radius:4px">${ink(A.in,Math.max(w,h*1.6)/120,0)}</svg>`}
 const B=also(m,s,side);A.cap=B.length?m.bag?'Front':s.kind=='watch'||m.dopp||s.kind=='lace'||s.kind=='bucket'||s.kind=='tool'||s.kind=='eye'?'':s.form=='cable'?'In use':'Open':s.form=='pass'?`${MM(m.closed[0])} long, shown folded`:'';const V=[A,...B];
 const lay=(col,f)=>{const g=f*1.6;let X=0,Y=0,Wt=0,Ht=0;const sz=V.map(v=>{const[x,y,w,h]=v.vb,has=k=>v.ms.filter(q=>q[0]==k),L=has('v').length?f*3:0,T=(has('u').length?f*2.6:0)+(v.cap?f*2:0),r=has('r').length?f*3:0,b=Math.max(0,...has('h').map(q=>q[3]+f*3.3-(y+h)));return{v,L,T,w:w+L+r,h:h+T+b}});
  if(col){const c=q=>q.L+q.v.vb[2]/2,C=Math.max(...sz.map(c));for(const q of sz){q.X=C-c(q);q.Y=Y;Y+=q.h+g;Wt=Math.max(Wt,q.X+q.w)}Ht=Y-g}else{const base=Math.max(...sz.map(q=>q.T+q.v.vb[3]));for(const q of sz){q.X=X;q.Y=m.bag||s.kind=='tool'?base-q.T-q.v.vb[3]:0;X+=q.w+g;Ht=Math.max(Ht,q.Y+q.h)}Wt=X-g}return{sz,W:Wt,H:Ht}};
 const best=[0,1].map(col=>{let f=8,l;for(let i=0;i<6;i++){l=lay(col,f);f=Math.max(l.W,l.H*1.05)*.037}return{...l,f,k:Math.max(l.W,l.H*1.05)}}).sort((a,b)=>a.k-b.k)[0],{sz,W,H,f}=best,u=best.k/430,sw=R(u*.85),tx=`font-family="DM Sans,sans-serif" font-size="${R(f)}" fill="${INK}" text-anchor="middle"`,
  ar=(x,y,a,b)=>`M${R(x)} ${R(y)}l${R((a*.8-b*.22)*f)} ${R((b*.8+a*.22)*f)}l${R(b*.44*f)} ${R(-a*.44*f)}Z`,wd=t=>t.length*.29*f+.5*f;
 const D=q=>{const[k,a,b,at,t]=q;if(k=='h'||k=='u'){const s1=k=='h'?1:-1,y=at+s1*f*1.5,c=(a+b)/2,g=wd(t),out=b-a<2*g+f*2;return`<path d="M${R(a)} ${R(at+s1*f*.35)}V${R(y+s1*f*.5)}M${R(b)} ${R(at+s1*f*.35)}V${R(y+s1*f*.5)}M${R(a)} ${R(y)}H${R(out?b:c-g)}${out?'':`M${R(c+g)} ${R(y)}H${R(b)}`}" stroke="${DIMC}" stroke-width="${sw}" fill="none"/><path d="${ar(a,y,1,0)}${ar(b,y,-1,0)}" fill="${DIMC}"/><text x="${R(c)}" y="${R(out?y+1.4*f:y+.35*f)}" ${tx}>${t}</text>`}
  const s1=k=='r'?1:-1,x=at+s1*f*1.6,c=(a+b)/2,g=wd(t),out=b-a<2*g+f*1.6;return`<path d="M${R(at+s1*f*.35)} ${R(a)}H${R(x+s1*f*.5)}M${R(at+s1*f*.35)} ${R(b)}H${R(x+s1*f*.5)}M${R(x)} ${R(a)}V${R(out?b:c-g)}${out?'':`M${R(x)} ${R(c+g)}V${R(b)}`}" stroke="${DIMC}" stroke-width="${sw}" fill="none"/>${b-a>f*1.7?`<path d="${ar(x,a,0,1)}${ar(x,b,0,-1)}" fill="${DIMC}"/>`:''}<text transform="translate(${R(out?x-f*.45:x+.35*f)} ${R(c)}) rotate(-90)" ${tx}>${t}</text>`};
 const hid='x'+(++inkN)+'_h',body=sz.map(q=>{const[x,y,w]=q.v.vb;return`<g transform="translate(${R(q.X+q.L-x)} ${R(q.Y+q.T-y)})">${ink(q.v.in.replace(/<path class="hat" d="([^"]*)"\/>/g,`<path d="$1" fill="url(#${hid})" stroke="none"></path>`),u,1)}${q.v.ms.map(D).join('')}${q.v.cap?`<text x="${R(x+w/2)}" y="${R(y-(q.T-f*1.1))}" ${tx.replace(INK,DIMC)}>${q.v.cap}</text>`:''}</g>`}).join(''),p=f*.9;
 return`<svg viewBox="${R(-p)} ${R(-p)} ${R(W+2*p)} ${R(H+2*p)}" ${open} style="background:${PAPER}"><defs><pattern id="${hid}" width="${R(u*5)}" height="${R(u*5)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V${R(u*5)}" stroke="#6b573f" stroke-width="${R(u*.6)}" stroke-opacity=".45"/></pattern></defs>${body}</svg>`}
function flatView(m,s,side,dims=1){
 if(m.bag)return viewBag(m,s,dims);
 if(m.dopp)return viewDopp(m,s,dims);
 if(m.draw)return m.draw(dims);
 const out=side=='out',lift=side=='beh',bare=q=>/^(Outer|Inside back|Lining|Backing piece)$/.test(q.name),ps=m.pieces.filter(q=>out?(q.out||q.name=='Outer'||(s.kind=='holder')):!q.out&&!(lift&&!bare(q))),W=out?m.TW:Math.max(m.TW,m.LW),ox=m.off0;let it=[];
 for(const q of ps)for(const[x,y]of q.places)it.push([q.z,()=>{const X=out?x:x+(q.name=='Outer'?ox*2:ox)-(q.name=='Outer'?ox:0)
   ,xx=out&&q.name=='Outer'?0:X,c=q.name=='Outer'?TAN[0]:q.name=='Backing piece'?'#96562a':q.name=='Inside back'?'#8c4e2a':q.name=='Lining'||q.name=='Back panel'?TAN[1]:/coin/i.test(q.name)?(/flap|lid/.test(q.name)?TAN[2]:TAN[3]):(q.z%4==1?TAN[2]:TAN[3]);
   const st=q.name=='Outer'&&!out&&s.kind!='passport'?[]:q.holes.map(h=>h.d=='pop'?(/flap|lid/.test(q.name)?`<circle cx="${h.x}" cy="${h.y}" r="5" fill="#d9d4c5" stroke="#6b665a" stroke-width=".6"/>`:''):h.d=='h'?`M${h.x-1.5} ${h.y}h3`:`M${h.x} ${h.y-1.5}v3`);
   if(q.clear)return`<path transform="translate(${R(xx)} ${R(y+(m.oy||0))})" d="${dOf(q.c)}" fill="#dff1f8" fill-opacity=".35"/>`;const dots=st.filter(a=>a[0]=='<').join(''),lines=st.filter(a=>a[0]=='M').join('');
   return`<g transform="translate(${R(xx)} ${R(y+(m.oy||0))})"><path d="${dOf(q.c)}${(q.cuts||[]).map(a=>dOf(a)).join('')}" fill-rule="evenodd" fill="${c}" stroke="#3b1c0b" stroke-width=".6"/><path d="${lines}" stroke="#f7d774" stroke-width=".9" stroke-linecap="round" fill="none"/>${(q.folds||[]).map(x=>`<path d="M${R(x)} 2V${R(q.h-2)}" stroke="#3b1c0b" stroke-width=".7" stroke-dasharray="2 2"/>`).join('')}${dots}</g>`}]);
 if(!out&&!lift)for(const c of m.cards)it.push([c.z,()=>c.d?`<path d="${c.d}" fill="#e9c33c"/>`:c.idc?`<g transform="translate(${R(c.x+ox)} ${R(c.y+(m.oy||0))})"><rect width="${c.w}" height="${c.h}" rx="3.2" fill="#f3e9ee"/><circle cx="${c.w*.3}" cy="${c.h*.42}" r="${c.w*.075}" fill="#8c97a5"/><path d="M${c.w*.18} ${c.h*.72}a${c.w*.12} ${c.w*.12} 0 0 1 ${c.w*.24} 0z" fill="#8c97a5"/><path d="M${c.w*.52} ${c.h*.38}H${c.w*.82}M${c.w*.52} ${c.h*.52}H${c.w*.82}M${c.w*.52} ${c.h*.66}H${c.w*.72}" stroke="#8c97a5" stroke-width="2"/></g>`:`<rect x="${R(c.x+ox)}" y="${R(c.y+(m.oy||0))}" width="${c.w}" height="${c.h}" rx="3.2" fill="${['#dfe7ea','#24456b','#d5562f','#e9c33c','#3f8f86','#5b3a63'][(c.i+c.j*2)%6]}"/>`]);
 if(lift){const cw=s.port?s.cardH:s.cardW,ch=s.port?s.cardW:s.cardH;for(const b of m.pieces.filter(q=>q.hp)){const bx=b.places[0][0]+ox,out1=6,L=b.hp>0,cx=L?bx+b.w-cw+out1:bx-out1,cy=(m.oy||0)+b.places[0][1]+(b.h-ch)/2,mid=cx+cw/2-(L?1:-1)*out1/2,z=Math.min(6,cw/9),y=cy+ch*.68,a=L?1:-1,x1=mid+a*cw*.3,x2=mid-a*cw*.3;
  it.push([1.2,()=>`<rect x="${R(cx)}" y="${R(cy)}" width="${cw}" height="${ch}" rx="3.2" fill="${L?'#e9c33c':'#3f8f86'}"/>`]);
  it.push([9,()=>`<rect x="${R(cx)}" y="${R(cy)}" width="${cw}" height="${ch}" rx="3.2" fill="none" stroke="#fff" stroke-width=".8" stroke-dasharray="3 2"/>`+['Hidden pocket','in from centre'].map((w,i)=>`<text x="${R(mid)}" y="${R(cy+ch*.32+i*z*1.35)}" text-anchor="middle" font-size="${R(z)}" font-weight="600" fill="#fff" font-family="DM Sans,sans-serif">${w}</text>`).join('')+`<path d="M${R(x1)} ${R(y)}H${R(x2)}M${R(x2+a*4)} ${R(y-3)}L${R(x2)} ${R(y)}L${R(x2+a*4)} ${R(y+3)}" fill="none" stroke="#fff" stroke-width="1.4"/>`])}}
 if(m.zipLine){const[w,h,q,g]=m.zipLine,a=(w-g)/2,b=(w+g)/2,d=`M${R(a)} 0H${q}A${q} ${q} 0 0 0 0 ${q}V${h-q}A${q} ${q} 0 0 0 ${q} ${h}H${R(a)}M${R(b)} 0H${w-q}A${q} ${q} 0 0 1 ${w} ${q}V${h-q}A${q} ${q} 0 0 1 ${w-q} ${h}H${R(b)}`;it.push([-1,()=>`<path d="${d}" fill="none" stroke="#2b2b2e" stroke-width="7"/>`],[30,()=>`<path d="${d}" fill="none" stroke="#d9d4c5" stroke-width="2.6" stroke-dasharray="1.6 1.2"/>`])}
 if(s.clip&&!out&&!lift){const l=m.pieces.find(q=>q.name=='Lining'),x=ox+l.marks[0][0]+(l.marks[1][0]-l.marks[0][0])/2,y=(m.H-s.barL)/2;it.push([20,()=>`<path d="M${R(x+3)} ${y}h-2q-4 0 -4 4V${y+s.barL-4}q0 4 4 4h2" fill="none" stroke="#6b665a" stroke-width="4.4" stroke-linecap="round"/><path d="M${R(x+3)} ${y}h-2q-4 0 -4 4V${y+s.barL-4}q0 4 4 4h2" fill="none" stroke="#e4dfd0" stroke-width="3" stroke-linecap="round"/>`])}
 it.sort((a,b)=>a[0]-b[0]);
 let g=it.map(a=>a[1]()).join('');if(out)g=`<g transform="translate(${m.TW} 0) scale(-1 1)">${g}</g>`;
 return`<svg viewBox="-5 -5 ${R(W+10)} ${R(m.H+10)}"${meas(s.kind=='holder'?[['h',0,R(m.P),R(m.H),MM(m.P)],['v',0,R(m.H),0,MM(m.H)]]:sized(0,0,W,m.H))} role="img" aria-label="Wallet, ${out?'outside':'open, inside'}">${g}</svg>`}
/*END*/
const STYLE=`*{box-sizing:border-box;min-width:0;-webkit-tap-highlight-color:transparent}
:host{display:block;--card:var(--panel);--mut:var(--muted);--soft:var(--bg);--field:var(--bg);--acc:var(--flame);--hero:var(--slate);color:var(--ink);font:15px/1.45 var(--f-body)}
h1,h2,h3,dd{font-family:var(--f-body);font-weight:600;line-height:1.05;margin:0;letter-spacing:0}
button,input,select{font:inherit;color:inherit;letter-spacing:normal}
button{min-height:44px;padding:0 16px;border:0;border-radius:6px;background:var(--soft);font-weight:600;font-size:15px;cursor:pointer;transition:transform .12s ease,background-color .15s}
button:active{transform:scale(.97)}button:disabled{opacity:.45;cursor:default}
button.go{background:var(--btn);color:var(--btn-ink)}
:focus-visible{outline:2.5px solid var(--acc);outline-offset:2px}
[hidden]{display:none!important}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
/* title and kinds */
header{display:flex;align-items:end;flex-wrap:wrap;gap:10px;margin-bottom:14px}
h1{font:400 2.4rem/1.1 var(--f-display)}#tools{margin-left:auto;display:flex;gap:8px}#tools button{background:transparent;border:1px solid var(--ink)}
#tabs{display:flex;gap:6px;padding:2px 2px 10px;margin:0 -2px;overflow-x:auto;scrollbar-width:none}
#tabs button{flex:none;display:flex;align-items:center;gap:7px;background:var(--bg);border:1px solid var(--edge-hover);padding:0 12px;font-weight:500;font-size:14px}
#tabs svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
#tabs [aria-current]{background:var(--btn);color:var(--btn-ink);border-color:var(--btn);box-shadow:inset 0 -3px 0 var(--flame)}
/* start */
#start{padding:6px 0 0}
#tabs[hidden]{display:none}#new{background:var(--card);border:1px solid var(--edge);border-radius:10px;padding:16px 18px 18px;margin:12px 0}.nh{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px}.nh h3{font-size:18px}
#again{background:none;border:1px solid var(--edge-hover);font-size:14px;min-height:40px;padding:0 14px}
#tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px;align-items:start}
#tiles .drop{background:var(--bg);border:1px solid var(--edge);border-radius:8px;padding:0}#tiles .drop:not([open])>summary{flex-direction:column;gap:6px;text-align:center;padding:9px 6px;min-height:104px}#tiles .drop:not([open])>summary span{flex:none}#tiles .drop small,#tiles .drop:not([open]) .chev{display:none}#tiles .drop h3{font-size:13.5px;font-weight:600}#tiles .drop:not([open])>summary>svg:first-child{height:54px}#tiles .drop[open]>summary{min-height:56px;padding:8px 14px}#tiles .drop[open] h3{font-size:16px}
.drop[open]{grid-column:1/-1}
.drop>summary{list-style:none;display:flex;align-items:center;gap:14px;padding:14px 18px;min-height:84px;border-radius:10px}
.drop>summary::-webkit-details-marker{display:none}
.drop>summary>svg:first-child{width:76px;height:52px;flex:none}
.drop>summary span{flex:1}.drop>summary small{display:block;color:var(--mut);font-size:14px;font-weight:500;line-height:1.35;margin-top:3px}
.drop>summary .chev{width:22px;height:22px;flex:none;fill:none;stroke:var(--mut);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;transition:transform .2s}
.drop[open]>summary .chev{transform:rotate(180deg)}
.drop>div{padding:2px 18px 18px}
.drop,#low>div,#ctl section,#ctl details{background:var(--card);border-radius:10px;padding:18px;border:1px solid var(--edge)}
#start .drop{padding:0;margin:0}#lib,#saved{margin-top:4px!important}#start .drop>summary{min-height:64px}.drop h3{font-size:18px}
.go4{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px}
.go4 button,.pick button{background:var(--soft);padding:10px 6px;font-size:14px;line-height:1.2;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:6px}
.go4 button{min-height:126px;border-radius:6px}.go4 svg{width:100%;height:68px;display:block}
.tg{display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:10px}#mine .tile,#mine .tile>button:first-child{display:flex;flex-direction:column;align-items:center;min-width:0;text-align:center;line-height:1.25;color:var(--ink)}#mine .tile{border:1px solid var(--edge);border-radius:8px;background:var(--bg);padding:7px;min-height:0}#mine .tile>button{width:100%;padding:0;background:none}#mine .tile>[data-b]{font-size:13px;min-height:36px;margin-top:auto}#mine .tile>[data-d]{font-size:13px;color:var(--mut);min-height:36px;margin-top:auto}
#mine .tile svg{width:100%;height:58px;margin-bottom:6px}#mine .tile b{font-weight:600;font-size:13.5px;overflow-wrap:anywhere}#mine .tile small{color:var(--mut);font-size:12px;font-weight:500;margin-top:2px}#mine .at{display:flex;align-items:center;gap:12px;margin-bottom:10px}#mine .at button{min-height:40px;font-size:14px;padding:0 12px}
#note,#kept{color:var(--mut);margin:8px 0 0;font-size:15px}#note:empty{display:none}
/* designer */
#design{display:grid;grid-template-columns:400px minmax(0,1fr);gap:16px;align-items:start;padding:6px 0 16px}
#ctl{counter-reset:s;display:grid;gap:12px}
#ctl h2{font-size:17px;margin:0 0 12px}#ctl section>h2::before{counter-increment:s;content:counter(s);color:var(--acc);margin-right:9px}
#ctl h3{font-size:16px;margin:18px 0 4px}
.pick{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.pick button{min-height:94px;border-radius:6px}.pick svg{width:100%;height:46px;display:block}
.nums{display:flex;flex-wrap:wrap;gap:7px}.nums button{min-width:46px;min-height:44px;padding:0 14px;border-radius:99px;font-size:14px;color:var(--mut)}
#ctl [aria-pressed=true]{background:var(--ink);color:var(--bg)}
#lays+div:not(:empty),.nums+div{margin-top:8px}
.f{display:grid;grid-template-columns:minmax(0,1fr) 156px;gap:10px;align-items:center;padding:4px 0;font-weight:500;font-size:15px}
.f small{display:block;color:var(--mut);font-size:13px;line-height:1.3}
.f input:not([type=checkbox]),.f select,#name{width:100%;height:48px;font-size:16px;border:1.5px solid transparent;border-radius:6px;background:var(--field);padding:0 14px}
.f select{padding:0 4px 0 10px}
.f input:not([type=checkbox]):focus,.f select:focus,#name:focus{outline:none;border-color:var(--mut);background:var(--card)}
.f input[type=checkbox]{appearance:none;width:50px;height:30px;margin:7px 0;justify-self:end;border-radius:99px;background:color-mix(in srgb,var(--mut) 45%,transparent);position:relative;cursor:pointer;transition:background-color .15s}
.f input[type=checkbox]::after{content:'';position:absolute;top:3px;left:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .15s}
.f input[type=checkbox]:checked{background:var(--acc)}.f input[type=checkbox]:checked::after{transform:translateX(20px)}
#tot{margin:10px 0 0;color:var(--mut);font-size:14px}
#make{width:100%;min-height:56px;font-size:17px;border-radius:6px}
#ctl details{padding:4px 18px}summary{min-height:48px;padding:12px 0;font-weight:600;cursor:pointer}#groups{padding-bottom:14px}
#stage{position:sticky;top:calc(env(safe-area-inset-top,0px) + 92px);scroll-margin-top:calc(env(safe-area-inset-top,0px) + 92px);background:var(--hero);color:#fff;border-radius:10px;overflow:hidden}
#bar{display:flex;flex-wrap:wrap;gap:7px;padding:14px 16px;align-items:center}
#bar button,#sheets button{background:rgb(255 255 255/.1);color:#fff;border-radius:99px;font-size:14px;min-height:44px;padding:0 15px}
#bar button[aria-pressed=true],#sheets button[aria-pressed=true]{background:#fff;color:#111318}
#bar #quote{margin-left:auto;background:#fff;color:#111318;border-radius:6px}#bar #save{background:var(--acc);color:#fff;border-radius:6px}
#draw{height:clamp(300px,50vh,620px);padding:0 12px;background-image:linear-gradient(#ffffff0d 1px,transparent 1px),linear-gradient(90deg,#ffffff0d 1px,transparent 1px);background-size:28px 28px}
#draw.pic{background:#fbf8f1;padding:0}#draw svg{width:100%;height:100%;display:block}
#sheets{display:flex;gap:7px;flex-wrap:wrap;padding:0 16px 12px}
#msg{padding:8px 16px;min-height:40px;margin:0;font-size:15px}
#facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));gap:14px;margin:0;padding:16px;border-top:1px solid rgb(255 255 255/.1)}
#facts dt{font-size:13px;font-weight:500;opacity:.7}#facts dd{font-size:22px;margin-top:2px}
#checks{list-style:none;margin:0;padding:8px 16px 18px;border-top:1px solid rgb(255 255 255/.1)}#checks li{padding:5px 0;font-size:14.5px;color:rgb(255 255 255/.82)}
#checks .bad{background:var(--acc);color:#fff;font-weight:600;padding:10px 14px;border-radius:6px;margin:6px 0}
#low{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:16px;align-items:start;padding:0}
#low h2{font-size:17px;margin-bottom:10px}#low p{color:var(--mut);font-size:15px}
table{width:100%;border-collapse:collapse;font-size:15px}td,th{text-align:left;padding:9px 8px 9px 0;border-bottom:1px solid var(--line);vertical-align:top}th{color:var(--mut);font-size:13px}
#keep{display:flex;gap:8px}
@media(max-width:900px){#design{grid-template-columns:minmax(0,1fr)}#stage{position:static}#draw{height:380px}#groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));column-gap:28px}}
@media(max-width:760px){#tiles{grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}#new{padding:14px}.tg{grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}#mine .tile{padding:5px}#mine .tile svg{height:48px}#low{grid-template-columns:minmax(0,1fr)}h1{font-size:1.9rem}}`;
const PAGE=`<div id="top"><header><h1>Templates</h1><div id="tools"><button id="undo" disabled>Undo</button><button id="reset" title="Start this style again">Reset</button></div></header>
<nav id="tabs" aria-label="What to make"></nav></div>
<section id="start"><details id="lib" class="drop" open><summary><span><h3>Lwleatherworking Products</h3><small id="libn">Files you already cut from, linked to their SKUs</small></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div><slot name="library"></slot></div></details>
<div id="new"><div class="nh"><h3>Design a new template</h3><button id="again" hidden></button></div><div id="tiles"></div></div>
<details id="saved" class="drop"><summary><span><h3>My templates</h3><small id="count">The ones you’ve saved</small></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div><p id="note">Connecting to your saved templates…</p><div id="mine"></div></div></details></section>
<div id="design"><div id="ctl">
<section><h2 id="t-style">Style of wallet</h2><div class="pick" id="styles"></div></section>
<section id="s-num"><h2>Card pockets on each side</h2><div class="nums" id="nums"></div><p id="tot"></p></section>
<section id="s-size"><h2>Size</h2><div id="g3"></div></section>
<section id="s-lay"><h2 id="t-lay">Pocket layout</h2><div class="pick" id="lays"></div><div id="g0"></div></section>
<section id="s-pitch"><h2>Stitch spacing</h2><div class="nums" id="q-pitch"></div><div id="g1"></div></section>
<section id="s-off"><h2>Stitch line offset from edge</h2><div class="nums" id="q-off"></div><div id="g2"></div></section>
<button class="go" id="make">Make my template</button>
<details><summary>Fine tuning: sizes, leather, fold and laser bed</summary><div id="groups"></div></details>
</div>
<div id="stage"><div id="in"><div id="bar"><button data-v="in">Inside</button><button data-v="beh" hidden>Hidden pockets</button><button data-v="out">Outside</button><button data-v="cut">Template</button><button id="mark" aria-pressed="false">Bookmark</button><button id="quote">Add to a quote</button><button class="go" id="save">Download SVG</button></div>
<div id="sheets" hidden></div><div id="draw"></div><p id="msg" role="status"></p><dl id="facts"></dl><ul id="checks" aria-label="Checks"></ul></div></div></div>
<section id="low"><div><h2>Pieces to cut</h2><table><thead><tr><th>Piece</th><th>Size, mm</th><th>How many</th></tr></thead><tbody id="list"></tbody></table>
<p>In LightBurn: red is the outline, blue is stitch and popper holes, green is fold lines and labels. Cut blue and green before red. Set kerf offset in LightBurn, not here.</p></div>
<div><h2>Save this template</h2><form id="keep"><input id="name" aria-label="Template name" placeholder="Name this version" maxlength="60"><button class="go">Save</button></form><p id="kept" role="status">Saved templates are listed under Start, on your phone and PC.</p></div></section>`;
function make(){
const host=document.createElement('div');host.id='templates';const root=host.attachShadow({mode:'open'});root.innerHTML=`<style>${STYLE}</style>${PAGE}`;
for(const t of['input','keydown'])root.addEventListener(t,e=>{if(e.key!=='Escape')e.stopPropagation()});   // typing here is not typing in an order
const $=i=>root.getElementById(i),fresh=id=>({preset:id,...BASE,...PRESETS.find(p=>p[0]==id)[2]});
let s=fresh('bifold'),v='in',sheet=0,hist=[],m;
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const fold=()=>s.kind=='fold',cardy=()=>s.kind!='passport'&&s.kind!='bag'&&s.kind!='dopp'&&s.kind!='pen'&&s.kind!='mini'&&s.kind!='bucket'&&s.kind!='roll'&&!laced()&&!small(),laced=()=>s.kind=='lace',small=()=>['eye','tool','badge','acc','watch'].includes(s.kind),watch=f=>s.kind=='watch'&&(!f||s.form==f),acc=f=>s.kind=='acc'&&(!f||s.form==f),eye=()=>s.kind=='eye',ecase=()=>eye()&&s.form=='case',tool=()=>s.kind=='tool',one=()=>tool()&&s.form=='single',side=()=>tool()&&s.form=='side',edc=()=>tool()&&s.form=='edc',badge=()=>s.kind=='badge',bucket=()=>s.kind=='bucket',wroll=()=>s.kind=='roll',mini=()=>s.kind=='mini',truck=()=>mini()&&s.form=='truck',pass=()=>s.kind=='passport',slant=()=>s.form=='slant',stepd=()=>s.kind=='step',pen=()=>s.kind=='pen',bag=()=>s.kind=='bag'||s.kind=='dopp'||pen()||bucket()||wroll()||laced()||small(),tote=()=>s.kind=='bag',dopp=()=>s.kind=='dopp',nb=()=>!bag(),catOf=id=>PRESETS.find(p=>p[0]==id)[4];
let tab='start',mem={};
const F=[
[0,[
 ['back','Behind the pockets',{cash:'Cash pocket',lined:'Closed lining'},0,0,0,()=>fold()&&!s.clip],
 ['hid','Hidden pockets','behind the pockets, open at the centre',0,0,0,()=>(fold()&&!s.pport)||stepd()],
 ['tee','T-shaped back pockets','keeps the edges thin; off makes them full width',0,0,0,()=>(cardy()&&!stepd()&&Math.max(...s.ks)>1)||(((pass()&&!slant())||truck())&&s.pk>1)],
 ['coin','Outside coin pocket','with a popper flap',0,0,0,()=>fold()&&!s.zipr],['notch','Thumb notch','',0,0,0,()=>(cardy()&&!stepd())||badge()],
 ['pk','Rows of card pockets',{0:'None',1:'1',2:'2',3:'3'},0,0,0,()=>(pass()&&!slant())||mini()||badge()],['pkb','Pockets on both sides','',0,0,0,()=>(pass()&&!slant()&&s.pk>0)||(mini()&&!(truck()&&s.tcoin))],['tcoin','Coin pocket on the other side','',0,0,0,truck],['cslots','Card slots on the front',{0:'None',1:'1',2:'2',3:'3'},0,0,0,()=>tote()&&s.zip],['thand','Top handle','as well as any strap',0,0,0,()=>tote()&&s.flap&&((s.bd>=26&&s.bw>=160)||s.thand)],
 ['endS','Shape of the end',{point:'Pointed',round:'Rounded',square:'Square'},0,0,0,()=>acc('mark')||watch()],['wtap','Narrows towards the buckle',{0:'No, straight',2:'By 2 mm, standard',4:'By 4 mm'},0,0,0,()=>watch()&&!watch('pass')],['tieF','Closes with',{stud:'Sam Browne stud',pop:'Popper'},0,0,0,()=>acc('cable')],
 ['flapS','Shape of flap',{curve:'Curved',point:'Pointed'},0,0,0,ecase],['nose','Nose bridge','an arch inside that holds the glasses',0,0,0,ecase],['fix','Fixes to the belt with',{loop:'Belt loop',clip:'Metal clip',none:'Nothing'},0,0,0,()=>tool()&&!side()],['clearw','Clear plastic window','off leaves the front open',0,0,0,badge],
  ['flap','Flap over the front','',0,0,0,()=>one()||(tote()&&!s.zip)||(pen()&&s.form=='sleeve')],['close','Popper on the flap','',0,0,0,()=>(tote()||(pen()&&s.form=='sleeve'))&&s.flap],['zip','Zip along the top','no depth, two flat panels',0,0,0,()=>tote()&&!s.flap&&s.strap=='none'],
 ['strap','Strap or handles',{none:'None',cross:'Shoulder strap',handles:'Two handles'},0,0,0,()=>tote()&&!s.zip],
 ['hdl','Grab handle on one end','',0,0,0,()=>dopp()&&s.form!='corner'&&(s.bd>=90||s.hdl)],
 ['ipk','Inside pocket','sewn to the back',0,0,0,()=>(tote()&&(s.bh>=100||s.ipk))||(dopp()&&s.form!='corner'&&(s.bd>=100||s.ipk))],['opk','Outside pocket','sewn to the front',0,0,0,()=>tote()&&!(s.zip&&s.cslots>0)&&(s.bh>=100||s.opk)]]],
[3,[['pens','Number of pens','',1,12,1,()=>pen()&&s.form!='pot'],['toolL','Item length','mm, closed or folded',50,250,1,tool],['toolW','Item width','mm',10,90,.5,tool],['toolT','Item thickness','mm',5,50,.5,tool],['torchD','Torch thickness','mm at its widest',10,40,.5,edc],['beltW','Belt width','mm',20,60,1,()=>side()||(tool()&&s.fix=='loop')],['clipS','Clip rivets apart','mm, often 13, 19, 22 or 25',8,60,.5,()=>tool()&&!side()&&s.fix=='clip'],['penD','Pen thickness','mm at its widest, cap and clip included',6,30,.5,()=>(pen()&&s.form!='pot')||edc()],['penL','Pen length','mm',80,220,1,pen],['potS','Pot width','mm, rounds so the stitches fit',50,150,1,()=>pen()&&s.form=='pot'],['potH','Pot height','mm, rounds so the stitches fit',50,180,1,()=>pen()&&s.form=='pot'],
 ['bw','Width','mm',60,600,1,()=>bag()&&!pen()&&!bucket()&&!tool()&&!badge()&&!acc()&&!watch()],['bh','Height','mm, rounds so the stitches fit',60,600,1,()=>bag()&&!pen()&&s.form!='barrel'&&!tool()&&!badge()&&!acc()&&!watch()],['bd','Depth','mm, or how wide across if it is round',10,250,1,()=>bag()&&!pen()&&!s.zip&&!wroll()&&(!small()||ecase())],
 ['lugW','Lug width','mm, the gap the strap fits into',10,30,.5,()=>watch()],['wsz','Strap length',{XS:'105 / 65, wrist 14 to 15 cm',S:'110 / 70, wrist 15 to 16.5 cm',M:'115 / 75, wrist 16.5 to 18 cm',L:'120 / 80, wrist 18 to 19 cm',XL:'125 / 85, wrist 19 to 20 cm',XXL:'130 / 90, wrist 20 to 21.5 cm',own:'My own lengths'},0,0,0,()=>watch()&&!watch('pass')],['wL','Long side','mm, spring bar to tip',90,160,1,()=>watch()&&!watch('pass')&&s.wsz=='own'],['wS','Buckle side','mm, spring bar to buckle',55,105,1,()=>watch()&&!watch('pass')&&s.wsz=='own'],['wN','Strap length','mm, buckle to tip, usually 250 to 280',200,320,1,()=>watch('pass')],['wcase','Watch case across','mm, without the crown',28,55,1,()=>watch('bund')],['wl2l','Lug tip to lug tip','mm',34,65,1,()=>watch('bund')],
 ['mkL','Bookmark length','mm, usually 140 to 200',90,250,1,()=>acc('mark')],['mkW','Bookmark width','mm, usually 25 to 40',20,70,1,()=>acc('mark')],['tas','Tassel hole','mm, 0 for none',0,8,.5,()=>acc('mark')],['tieL','Length opened out','mm',70,250,1,()=>acc('cable')],['tieW','Width','mm',12,60,1,()=>acc('cable')],['keyL','Longest key','mm',45,100,1,()=>acc('key')],['keyW','Finished height','mm',35,80,1,()=>acc('key')],['keyT','Thickness of the keys together','mm',6,30,1,()=>acc('key')||acc('case')],['loopW','Width','mm, usually 15 to 25',12,35,1,()=>acc('loop')],['loopL','Finished length','mm, ring not counted, usually 80 to 120',60,160,1,()=>acc('loop')],['motW','Width','mm, usually 35 to 45',25,60,1,()=>acc('motel')],['motL','Length','mm, usually 80 to 100',55,140,1,()=>acc('motel')],['orgW','Width','mm, usually 20 to 28',16,40,1,()=>acc('org')],['orgK','Longest key','mm from the middle of its hole to the tip, usually 55 to 67',35,90,1,()=>acc('org')],['caseW','Closed width','mm, usually 60 to 75',50,100,1,()=>acc('case')],['caseH','Closed height','mm, usually 100 to 125',80,160,1,()=>acc('case')],['hookS','Hook plate rivets apart','mm, measure your plate',20,80,.5,()=>acc('case')],['pkW','Key or fob width','mm',25,80,1,()=>acc('pouch')],['pkH','Key or fob length','mm',40,130,1,()=>acc('pouch')],['pkT','Key or fob thickness','mm',5,35,1,()=>acc('pouch')],['sqL','Gap between the frame hinges','mm, about 80 on an 8.5 cm frame. Measure yours',50,200,.5,()=>acc('squeeze')],['sqW','Frame strip width','mm, usually 10, 14 or 15',6,25,.5,()=>acc('squeeze')],['sqH','Finished height','mm, to the nearest stitch',45,200,1,()=>acc('squeeze')],['wrL','Loop length','mm from the clip to the bottom, usually 150 to 170',110,220,1,()=>acc('wrist')],['wrW','Strap width','mm, usually 12 to 16',8,25,1,()=>acc('wrist')],
 ['ring','Ring size','mm across the outside',35,70,1,()=>laced()],['lace','Lace width','mm, sets the lace holes and their spacing',3,8,.5,()=>laced()],
 ['itemW','Passport or document width','mm',60,160,.5,pass],['itemH','Passport or document height','mm',90,260,.5,pass]]],
[1,[['pitch','Or type your own','mm',2.5,8,.01]]],
[2,[['off','Or type your own','mm',2,6,.1]]],
['What it holds',[
 ['cardW','Card length','mm',50,120,.1,()=>cardy()||mini()||badge()||acc('sleeve')],['cardH','Card width','mm',30,90,.1,()=>cardy()||mini()||badge()||acc('sleeve')],['ccN','Number of cards','usually 6 to 12',2,20,1,()=>acc('sleeve')],
 ['port','Cards stand upright','',0,0,0,()=>(cardy()&&!s.pport&&!stepd())||badge()],
 ['note','Largest note',Object.fromEntries(Object.keys(NOTES).map(k=>[k,k=='none'?'Any size':k])),0,0,0,()=>(fold()&&s.back=='cash')||truck()],
 ['minH','Smallest finished height','mm, 0 to fit the contents',0,250,1,fold],
 ['drop','Cash pocket front lower by','mm, rounds to stitch spacing',0,20,1,()=>fold()&&s.back=='cash'],
 ['upright','Notes stand on end','',0,0,0,()=>fold()&&s.back=='cash'&&!longish()],
 ['gOpen','Coin pocket opens','mm at the top',8,40,1,()=>(fold()&&(s.coin||s.cin>=0))||(truck()&&s.tcoin)],['coinH','Outside coin pocket depth','mm',40,120,1,()=>fold()&&s.coin]]],
['Pocket sizes',[
 ['step','Step between pockets','mm, rounds to stitch spacing',5,25,1,()=>cardy()||mini()||(badge()&&s.pk>1)],['expose','Card showing','mm above its pocket',5,30,1,()=>(cardy()&&!stepd())||truck()||(badge()&&s.pk>0)],
 ['idB','Leather round ID window','mm',6,16,.5,()=>(cardy()&&s.id>=0)||badge()],['sleeve','Sleeve width','mm',30,85,1,()=>pass()],
 ['ease','Room for the item','mm wider than the item',0,15,.5,()=>nb()||badge()],['top','Space above top card','mm',0,20,1,()=>cardy()&&!longish()&&!s.clip&&!stepd()]]],
['Flap and straps',[['br','Corner radius','mm',6,80,1,()=>tote()||s.form=='wrap'],['flapC','Flap covers','% of the front',20,95,1,()=>(tote()&&s.flap)||ecase()||laced()],['wnh','Buckle holes','',1,12,1,()=>watch()],['wsp','Buckle hole spacing','mm',6,10,.5,()=>watch()],['strapW','Strap or handle width','mm',5,50,1,()=>(tote()&&s.strap!='none')||(dopp()&&s.hdl&&s.form!='corner')||(pen()&&s.form=='roll')||bucket()||wroll()||laced()||badge()],['strapL','Strap or handle length','mm',200,1600,10,()=>(tote()&&s.strap!='none')||(pen()&&s.form=='roll')||bucket()||wroll()||laced()||badge()]]],
['Holes and corners',[['hole','Stitch hole','mm across',.3,2,.1,()=>!acc()||acc('motel')||acc('pouch')||acc('squeeze')],['r','Corner radius','mm',0,8,.5,()=>nb()&&!stepd()],['barL','Clip bar length','mm, end to end',55,90,.5,()=>fold()&&s.clip],['grom','Eyelet hole','mm, 0 for none on a wallet',0,14,.5,()=>truck()||bucket()||wroll()||badge()],['popper','Popper hole','mm, about 3 for Line 20, 4 for Line 24. Also the screw hole for a stud',1,12,.1,()=>acc('cable')||acc('key')||mini()||ecase()||(one()&&s.flap)||((tote()||(pen()&&s.form=='sleeve'))&&s.flap&&s.close)||(fold()&&(s.coin||s.cin>=0))]]],
['Leather and fold',[
 ['ts','Outer thickness','mm',.6,3,.1,()=>s.kind=='bag'?s.flap:s.kind!='holder'&&!dopp()&&!bucket()&&!wroll()&&!badge()&&!(eye()&&!ecase())],['tl','Lining thickness','mm',.4,2.5,.1,()=>cardy()||truck()||(watch()&&!watch('plain')&&!watch('pass'))],['tp','Pocket thickness','mm, after skiving',.4,2.5,.1,nb],
 ['autoGap','Work out the fold gap','from thickness and cards',0,0,0,()=>s.kind!='holder'&&nb()&&!(mini()&&!truck())],['gap','Fold gap','mm',2,40,.5,()=>s.kind!='holder'&&nb()&&!(mini()&&!truck())&&!s.autoGap]]],
['Laser bed',[['bedW','Bed width','mm',100,1500,1],['bedH','Bed height','mm',100,1500,1],['all','Lay out every piece','off cuts one template per shape',0,0,0]]]];
const QUICK={pitch:[3,3.38,3.85,4,5,6],off:[2.5,3,3.5,4,5]},FLAT=()=>s.zipr?25:20,longish=()=>['long','lpurse','zlong','ziptravel'].includes(s.preset),max=()=>{const m=PRESETS.find(p=>p[0]==s.preset)[3];if(!longish())return m;let k=1;while(k<m&&build({...s,ks:[k+1,k+1]}).closed[2]<=FLAT())k++;return k},tot=()=>s.ks.reduce((a,b,j)=>a+(j==s.id||j==s.cin?0:b),0),lays=()=>s.preset=='long'||stepd()?['']:s.preset=='lpurse'?['','cin1','cin0']:s.preset=='holder'?['','id1']:s.preset=='bfold'?['id1','id0']:s.preset=='clip'?['','id1','id0']:s.n==3?['','id1','id0','id2']:['','id1','id0','cin1','cin0'],apply=l=>({id:l[0]=='i'?+l.slice(-1):-1,cin:l[0]=='c'?+l.slice(-1):-1}),cur=()=>s.id>=0?'id'+s.id:s.cin>=0?'cin'+s.cin:'';
// Pictures on the tiles are drawn a few at a time once the page is up, so building Templates never holds the app up
const TQ=[],TC=new Map(),thumb=t=>{TQ.push(t);return`<svg class="tq" data-q="${TQ.length-1}"></svg>`};
const fillQ=el=>{const t=TQ[el.dataset.q],k=JSON.stringify(t);let h=TC.get(k);if(h==null){try{h=view(build(t),t,'in',0)}catch(e){h='<svg></svg>'}TC.set(k,h)}el.outerHTML=h};
const pump=()=>{const end=performance.now()+8;let el;while((el=root.querySelector('svg.tq'))&&performance.now()<end)fillQ(el);if(el)setTimeout(pump,40)};
root.addEventListener('toggle',e=>{if(e.target.open)e.target.querySelectorAll('svg.tq').forEach(fillQ)},true);
const ICON={start:'M3 11.5 12 4l9 7.5M5.5 9.8V20h13V9.8',wallet:'M4 6h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM20 11h-4a1.7 1.7 0 0 0 0 3.6h4',passport:'M6 3h12v18H6zM12 13.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9.5 17h5',purse:'M3 8h18v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 8l2-3h14l2 3M3 8l9 6 9-6',bag:'M5 9h14l1 11H4zM8.5 9V7a3.5 3.5 0 0 1 7 0v2',dopp:'M5 8h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM3 12h18M15 12v2.5',pen:'M4 20l1.2-4.6L16 4.6a2 2 0 0 1 2.9 0l.5.5a2 2 0 0 1 0 2.9L8.6 18.8zM14 6.6l3.4 3.4',eye:'M3 9h3l1.5 1M21 9h-3l-1.5 1M10.5 12.5a1.8 1.8 0 0 1 3 0M10.5 13a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0zM20.500 13a3.5 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z',tool:'M14.500 6.500a4 4 0 0 1 5-3l-2.500 2.500 1 2 2 1L22 6.500a4 4 0 0 1-5.500 4.500L8 19.500a2.100 2.100 0 0 1-3-3L13.500 8a4 4 0 0 1 1-1.500z',badge:'M5 8h14v13H5zM9.500 8V5h5v3M12 15a2 2 0 1 0 0-4 2 2 0 0 0 0 4M8.500 18.500h7',small:'M8 3h8v18l-4-4-4 4zM12 7h.01',watch:'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10M9 7.500 9.500 2.500h5L15 7.500M9 16.500l.5 5h5l.5-5M12 9.800V12l1.500 1'};
const tile=p=>`<button data-p="${p[0]}">${thumb({...BASE,...p[2]})}<span>${p[1]}</span></button>`;
$('tabs').innerHTML=[['start','Start'],['wallet','Wallets'],['passport','Passports'],['purse','Purses'],['bag','Bags'],['dopp','Dopp'],['pen','Pens'],['eye','Eyewear'],['tool','Holsters'],['badge','ID'],['small','Small'],['watch','Watch']].map(c=>`<button data-tab="${c[0]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[c[0]]}"/></svg>${c[1]}</button>`).join('');
$('tiles').innerHTML=CATS.map(c=>`<details class="drop" name="make" data-cat="${c[0]}"><summary>${thumb({...BASE,...PRESETS.find(p=>p[4]==c[0])[2]})}<span><h3>${c[1]}</h3><small>${c[2]}</small></span><svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></summary><div class="go4">${PRESETS.filter(p=>p[4]==c[0]).map(tile).join('')}</div></details>`).join('');
$('styles').innerHTML=PRESETS.map(tile).join('');
const field=([k,l,u,a,b,st])=>{const sel=typeof u=='object',chk=typeof BASE[k]=='boolean';return`<label class="f" data-k="${k}"><span>${l}${!sel&&u?`<small>${u}</small>`:''}</span>${sel?`<select id="f-${k}">${Object.entries(u).map(o=>`<option value="${o[0]}">${o[1]}</option>`).join('')}</select>`:chk?`<input type="checkbox" id="f-${k}">`:`<input type="number" inputmode="decimal" id="f-${k}" min="${a}" max="${b}" step="${st}">`}</label>`};
for(const[t,fs]of F)if(typeof t=='number')$('g'+t).innerHTML=fs.map(field).join('');else $('groups').insertAdjacentHTML('beforeend',`<div class="grp"><h3>${t}</h3>${fs.map(field).join('')}</div>`);
for(const k in QUICK)$('q-'+k).innerHTML=QUICK[k].map(x=>`<button data-q="${k}" data-x="${x}">${x} mm</button>`).join('');
const flat=F.flatMap(f=>f[1]);
const hidOn=()=>(fold()||stepd())&&s.hid;
function paint(keep){const cat=catOf(s.preset),st=tab=='start';if(!st)tab=cat;
 $('start').hidden=!st;$('tabs').hidden=st;$('design').hidden=$('low').hidden=$('tools').hidden=st;root.querySelectorAll('[data-tab]').forEach(b=>b.dataset.tab==tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));{const n=$('tabs'),b=n.querySelector('[aria-current]');n.scrollLeft=b.offsetLeft+b.offsetWidth/2-n.clientWidth/2}
 if(mem[cat]||!st)$('again').hidden=false;$('again').textContent='Carry on: '+PRESETS.find(p=>p[0]==s.preset)[1].toLowerCase().replace(/\bid\b/g,'ID');
 $('t-style').textContent={wallet:'Style of wallet',passport:'Style of passport holder',purse:'Style of purse',bag:'Style of bag',dopp:'Style of dopp kit',pen:'Style of pen holder',eye:'Style of sunglasses case',tool:'Style of holster',badge:'Style of ID holder',small:'Style of small item',watch:'Style of watch strap'}[cat];$('t-lay').textContent=cardy()?'Pocket layout':'Options';
 root.querySelectorAll('#styles [data-p]').forEach(b=>b.hidden=catOf(b.dataset.p)!=cat);const over=longish()&&Math.max(...s.ks)>max();if(over){const c=max();s.ks=s.ks.map(q=>Math.min(q,c))}
 m=build(s);sheet=Math.min(sheet,Math.max(0,m.sheets.length-1));
 for(const[k,,,,,,on]of flat){const e=$('f-'+k);e.closest('label').hidden=!!on&&!on();if(k!==keep)e.type=='checkbox'?e.checked=s[k]:e.value=s[k]}
 const on=(q,f)=>root.querySelectorAll(q).forEach(b=>b.setAttribute('aria-pressed',f(b)));
 on('[data-p]',b=>b.dataset.p==s.preset);on('[data-q]',b=>+b.dataset.x==s[b.dataset.q]);
 $('s-num').hidden=$('tot').hidden=$('lays').hidden=!cardy();$('s-pitch').hidden=$('s-off').hidden=laced()||(acc()&&!acc('motel')&&!acc('pouch')&&!acc('squeeze'));$('s-size').hidden=cardy()||mini()||badge();$('s-lay').hidden=!cardy()&&[...root.querySelectorAll('#g0 .f')].every(x=>x.hidden);root.querySelectorAll('.grp').forEach(g=>g.hidden=[...g.querySelectorAll('.f')].every(x=>x.hidden));
 root.querySelector('[data-v=in]').textContent=bag()||(mini()&&!truck())?'Finished':'Inside';
 if(cardy()){const nk=s.preset+s.n+'/'+max();if($('nums').dataset.k!=nk){$('nums').dataset.k=nk;$('nums').innerHTML=Array.from({length:max()},(_,i)=>`<button data-n="${i+1}">${i+1}</button>`).join('')}
  const same=s.ks.every(q=>q==s.ks[0]),k=Math.max(...s.ks);on('[data-n]',b=>same&&+b.dataset.n==k);
  $('tot').textContent=(longish()?`Up to ${max()} a side, so it stays under ${FLAT()} mm thick and ${s.zipr?'the zip closes':'folds shut'}. Thinner pocket leather allows more. `:'')+tot()+' card pockets in total'+(s.id>=0?', plus a clear ID window':s.cin>=0?', plus an internal coin pocket':'')+(hidOn()?(s.n==3?', and a hidden pocket behind each outer side':', and a hidden pocket behind each side'):'');
  const f=root.activeElement?.dataset?.l;$('lays').innerHTML=lays().map(i=>{const x=apply(i),a=s.ks.map(()=>k);return`<button data-l="${i}" aria-pressed="${i==cur()&&(same||i!='')}">${thumb({...s,ks:a,...x})}<span>${a.map((q,j)=>j==x.id?'ID':j==x.cin?'Coin':q).join(' + ')}</span></button>`}).join('');if(f!=null)root.querySelector(`[data-l="${f}"]`)?.focus()}
 root.querySelectorAll('[data-v]').forEach(b=>{b.setAttribute('aria-pressed',b.dataset.v==v);if(b.dataset.v=='out')b.hidden=!fold()&&!stepd();if(b.dataset.v=='beh')b.hidden=!hidOn()});
 if(v=='beh'&&!hidOn()){v='in';return paint(keep)}
 if(v=='out'&&!fold()&&!stepd()){v='in';return paint(keep)}
 $('draw').className=v=='cut'?'':'pic';$('draw').innerHTML=v=='cut'?(m.sheets.length?sheetSVG(m.sheets[sheet],s,true):''):view(m,s,v);
 $('sheets').hidden=v!='cut'||m.sheets.length<2;$('sheets').innerHTML=m.sheets.map((_,i)=>`<button data-s="${i}" aria-pressed="${i==sheet}">Sheet ${i+1}</button>`).join('');
 $('save').textContent=m.sheets.length>1?`Download sheet ${sheet+1} of ${m.sheets.length}`:'Download SVG';$('save').disabled=!m.sheets.length;
 $('facts').innerHTML=[[bag()?'Finished size':'Closed size',(bag()?m.closed.filter(x=>x):m.closed.slice(0,2)).map(Math.round).join(' × ')+' mm'],[pass()?'Thickness, empty':'Thickness with cards',!cardy()&&!mini()&&!pass()?'':`about ${Math.round(m.closed[2])} mm`],['Leather pieces',m.total],['Leather, before waste',`${(m.area/92903).toFixed(2)} sq ft`],m.laceL?[`Lace, ${s.lace} mm wide`,`about ${(m.laceL/1000).toFixed(1)} m`]:['Thread, saddle stitch',m.seam?`about ${(Math.ceil(m.seam*4/100)/10).toFixed(1)} m`:'']].filter(a=>a[1]!=='').map(a=>`<div><dt>${a[0]}</dt><dd>${a[1]}</dd></div>`).join('');
 $('checks').innerHTML=[...m.checks].sort((a,b)=>a[0]-b[0]).map(c=>`<li class="${c[0]?'':'bad'}">${c[0]?'':'Fix: '}${esc(c[1])}</li>`).join('');
 $('list').innerHTML=(m.strips||[]).map(q=>`<tr><td>${q[0]}</td><td>${q[1]} × ${q[2]}</td><td>${q[3]}, cut with a strap cutter, no template</td></tr>`).join('')+m.uniq.map(q=>`<tr><td>${q.label}</td><td>${q.w} × ${q.h}</td><td>${q.tpl?`marks ${q.qty} strap ends, not a separate piece`:q.qty}${q.clear?', clear plastic':''}${q.flip?` (${q.flip} with the template flipped)`:''}</td></tr>`).join('');
 $('undo').disabled=!hist.length;marked();if(!st)mem[cat]={...s};try{localStorage.setItem('lwTemplates.last',JSON.stringify(s));localStorage.setItem('lwTemplates.each',JSON.stringify(mem))}catch{}}
const push=()=>{hist.push({...s});if(hist.length>60)hist.shift()},say=t=>$('msg').textContent=t;
const OLD={classic:'bifold',sleeve:'holder'}; // names used by templates saved before
const valid=o=>{let id=OLD[o?.preset]||o?.preset;if(!PRESETS.some(p=>p[0]==id))id='bifold';const t=fresh(id),d=t.ks,mx=PRESETS.find(p=>p[0]==id)[3];
 for(const k in BASE)if(k!='ks'&&typeof o?.[k]==typeof BASE[k])t[k]=o[k];t.n=d.length;t.kind=fresh(id).kind;t.form=fresh(id).form;t.clip=fresh(id).clip;t.zipr=fresh(id).zipr;if(t.clip)t.back='lined';if(t.zipr)t.coin=false;if(!(t.note in NOTES))t.note='none';if(t.back!='lined')t.back='cash';
 for(const[k,,u,a,b]of flat)if(typeof BASE[k]=='number'&&typeof u!='object')t[k]=Math.min(b,Math.max(a,t[k]||a));
 let q=Array.isArray(o?.ks)?o.ks:o?.k?d.map(()=>o.k):d;q=d.map((_,i)=>Math.min(mx,Math.max(0,Math.round(q[i])||0)));if(!['none','cross','handles'].includes(t.strap))t.strap='none';if(!['curve','point'].includes(t.flapS))t.flapS='curve';if(!['loop','clip','none'].includes(t.fix))t.fix='loop';if(!['point','round','square'].includes(t.endS))t.endS='point';if(!['stud','pop'].includes(t.tieF))t.tieF='stud';if(!WSZ[t.wsz]&&t.wsz!='own')t.wsz='M';if(![0,2,4].includes(t.wtap))t.wtap=2;t.wnh=Math.round(t.wnh);t.soft=fresh(id).soft;t.pport=fresh(id).pport;if(t.pport){t.hid=true;t.port=false}t.cslots=Math.min(3,Math.max(0,Math.round(t.cslots)||0));t.pens=Math.round(t.pens);t.pk=Math.min(3,Math.max(0,Math.round(t.pk)||0));if(t.kind=='bag'){if(t.zip)t.flap=false,t.strap='none'}t.ks=mx&&!q.some(x=>x)?d:mx?q:d;t.id=mx&&id!='stepped'&&id!='long'&&id!='lpurse'&&Number.isInteger(t.id)&&t.id>=0&&t.id<d.length?t.id:-1;if(id=='bfold'&&t.id<0)t.id=1;t.cin=t.id<0&&d.length==2&&COINS.includes(id)&&(t.cin===0||t.cin===1)?t.cin:-1;if(t.id>=0&&!t.ks.some((x,j)=>x&&j!=t.id))t.id=-1;return t};
const pick=id=>{push();const o=s,same=catOf(o.preset)==catOf(id)&&(o.kind=='bag')==(PRESETS.find(p=>p[0]==id)[2].kind=='bag')&&o.kind!='lace'&&o.kind!='acc'&&PRESETS.find(p=>p[0]==id)[2].kind!='lace';s=fresh(id);for(const k of same&&!('pitch' in PRESETS.find(p=>p[0]==id)[2])?KEEP:['bedW','bedH','all'])if(k!='ts'||(o.form=='pot')==(s.form=='pot'))s[k]=o[k]; // the pot needs its own thicker leather
 if(o.kind=='watch'&&s.kind=='watch')for(const k of['pitch','off','hole','lugW','wsz','wL','wS','wcase','wl2l'])s[k]=o[k]; // same watch, another style
 sheet=0;v='in';tab=catOf(id);say('');paint()};
const KEEP=['pitch','off','hole','ts','tl','tp','bedW','bedH','all','popper'];
$('ctl').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const D=b.dataset;
 if(D.p)return pick(D.p);
 if(D.n){push();s.ks=s.ks.map(()=>+D.n)}
 else if('l' in D){push();{const k=Math.max(...s.ks);s.ks=s.ks.map(()=>k);Object.assign(s,apply(D.l))}}
 else if(D.q){push();s[D.q]=+D.x}
 else if(b.id=='make'){v='cut';sheet=0;paint();say(m.checks.every(c=>c[0])?'Your template is ready. Download it for LightBurn.':'Template made, but check the warning below before cutting.');$('stage').scrollIntoView({block:'start'});return}
 else return;say('');paint()});
$('ctl').addEventListener('input',e=>{const k=e.target.id.slice(2),f=flat.find(x=>x[0]==k);if(!f)return;let val;
 if(e.target.type=='checkbox')val=e.target.checked;else if(typeof BASE[k]=='number'){val=parseFloat(e.target.value);if(!isFinite(val)||(typeof f[2]!='object'&&(val<f[3]||val>f[4])))return}else val=e.target.value;
 if(val===s[k])return;push();if(k=='autoGap'&&!val&&m.pieces.gap)s.gap=Math.min(40,m.pieces.gap);s[k]=val;say('');if(k=='strap'&&val=='handles'&&s.flap){s.flap=s.thand=false;say('Flap turned off, because two handles need an open top.')}if(k=='flap'&&val&&s.strap=='handles'){s.strap='none';say('Handles taken off, because they need an open top. You can add a shoulder strap instead.')}if(k=='hid'){v=val?'beh':'in';say(val?'Pockets lifted off so you can see where the hidden cards go. Press Inside to see it finished.':'')}paint(k)});
$('ctl').addEventListener('change',e=>{const k=e.target.id.slice(2),f=flat.find(x=>x[0]==k);if(f&&e.target.type=='number'){const n=parseFloat(e.target.value);if(!isFinite(n)||n<f[3]||n>f[4])say(`${f[1]} can be ${f[3]} to ${f[4]} mm, so it stays at ${s[k]}.`);paint()}});
$('bar').onclick=e=>{const b=e.target.closest('[data-v]');if(b){v=b.dataset.v;paint()}};
$('sheets').onclick=e=>{const b=e.target.closest('[data-s]');if(b){sheet=+b.dataset.s;paint()}};
$('tabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;const c=b.dataset.tab;if(c=='start'){tab='start';paint();return}
 if(catOf(s.preset)!=c){push();const bed={bedW:s.bedW,bedH:s.bedH};s=mem[c]?{...valid(mem[c]),...bed}:{...fresh(PRESETS.find(p=>p[4]==c)[0]),...bed};sheet=0;v='in'}tab=c;say('');paint()};
$('tiles').onclick=e=>{const b=e.target.closest('[data-p]');if(b){pick(b.dataset.p);window.scrollTo(0,0)}};
$('again').onclick=()=>{tab=catOf(s.preset);paint()};
$('undo').onclick=()=>{if(hist.length){s=hist.pop();paint()}};
$('reset').onclick=()=>{push();s=fresh(s.preset);paint()};
// What a quote needs from a design: one outline for every piece of leather in one item, laid out side by side in mm with Y going up, as LightBurn has it
// Only what differs from the style, so a bookmark stays small and the same design is always recognised
const slim=t=>{const f=fresh(t.preset),o={preset:t.preset};for(const k in BASE)if(JSON.stringify(t[k])!=JSON.stringify(f[k]))o[k]=t[k];return o};
const mk=(t,name)=>({k:'style',name:name||title(t),s:slim(t)}),marked=()=>{const on=lwMarks.has(mk(s));$('mark').textContent=on?'Bookmarked':'Bookmark';$('mark').setAttribute('aria-pressed',on);root.querySelectorAll('#mine [data-b]').forEach(b=>{const r=rows.find(x=>x.id==b.dataset.b);b.textContent=r&&lwMarks.has(mk(valid(r.s)))?'Bookmarked':'Bookmark'})};
$('mark').onclick=()=>{lwMarks.toggle(mk(s))};
const title=t=>`${PRESETS.find(p=>p[0]==t.preset)[1]}${t.kind=='fold'||t.kind=='holder'||t.kind=='step'?` ${t.ks.reduce((a,b,j)=>a+(j==t.id||j==t.cin?0:b),0)} pocket${t.id>=0?' ID':t.cin>=0?' coin':''}`:''}`;
// The full template for the detailed view on a quote: every sheet side by side, in mm, as LightBurn layers (cut red, holes blue, lines and labels green)
const detailOf=(d,s)=>{try{const C=[],Hs=[],M=[],pd=P=>'M'+P.map(a=>R(a[0])+' '+R(a[1])).join('L')+'Z';let X=0,H=0;
 for(const sh of d.sheets||[]){let w=0;for(const it of sh.items){const q=it.q,f=it.rot?(x,y)=>[X+it.x+q.h-y,it.y+x]:(x,y)=>[X+it.x+x,it.y+y];
  for(const c of[q.c,...(q.cuts||[])])C.push(pd(flatPts(c).map(a=>f(a[0],a[1]))));
  for(const h of q.holes){const r=(h.dia?h.dia:h.d=='pop'?s.popper:h.d=='riv'?3:h.d=='grom'?s.grom:s.hole)/2,[cx,cy]=f(h.x,h.y);Hs.push(pd(Array.from({length:16},(_,k)=>[cx+r*Math.cos(k*Math.PI/8),cy+r*Math.sin(k*Math.PI/8)])))}
  for(const m of q.marks){const a=f(m[0],m[1]),b=f(m[2],m[3]);M.push(`M${R(a[0])} ${R(a[1])}L${R(b[0])} ${R(b[1])}`)}
  const lab=q.label+(s.all?'':' X'+q.qty);M.push(q.vert?text(lab,0,0,(u,v)=>f(q.w/4+1.5+v,q.h/2-u),Math.min(.5,(q.h-10)/(lab.length*6))):text(lab,q.lx||q.w/2,q.ly,f,Math.min(.5,(q.w-6)/(lab.length*6))));
  const e=it.rot?[it.x+q.h,it.y+q.w]:[it.x+q.w,it.y+q.h];w=Math.max(w,e[0]);H=Math.max(H,e[1])}X+=w+15}
 if(!C.length)return null;return{w:R(Math.max(X-15,1)),h:R(Math.max(H,1)),ls:[{i:2,n:'Cut',d:C.join('')},...(Hs.length?[{i:1,n:'Holes',d:Hs.join('')}]:[]),{i:3,n:'Lines and labels',d:M.join('')}]}}catch(e){console.warn('detail',e);return null}};
const leather=t=>{const d=build(t),out=[];let x=0,y=0,row=0;const all=[...d.uniq.filter(q=>!q.clear&&!q.tpl).flatMap(q=>Array(q.qty).fill([q.label,flatPts(q.c),q.w,q.h])),
  ...(d.strips||[]).flatMap(q=>{const l=Math.min(q[1],280);return Array(q[3]).fill([q[0],[[0,0],[l,0],[l,q[2]],[0,q[2]]],l,q[2],[q[1],q[2]]])})];   // a long strap is drawn short, but counted at its real length
 for(const[name,p,w,h,real]of all){if(x&&x+w>620){x=0;y+=row+12;row=0}out.push({layer:0,closed:true,name,...(real?{real}:{}),pts:[...p,p[0]].map(a=>[x+a[0],-(y+a[1])])});x+=w+12;row=Math.max(row,h)}
 return{name:title(t),data:{shapes:out,layers:[{index:0,name:'Template',type:'Cut'}]},hd:detailOf(d,t),fix:d.checks.filter(c=>!c[0]).map(c=>c[1])}};
$('quote').onclick=()=>host.dispatchEvent(new CustomEvent('addtoquote',{bubbles:true,composed:true}));
$('save').onclick=async()=>{const nm=`${title(s)} ${m.sheets.length>1?'sheet '+(sheet+1):'template'}.svg`;
 try{await(await claude.use('downloads')).save({filename:nm,data:new Blob([sheetSVG(m.sheets[sheet],s,false)],{type:'image/svg+xml'})});say('Saved. Import it into LightBurn at full size, in millimetres.')}catch(x){say(x?.code=='declined'?'Download cancelled.':'That didn’t save. Try again.')}};
let rows=[];
let sel='';const idOf=r=>{const p=OLD[r.s?.preset]||r.s?.preset;return PRESETS.some(x=>x[0]==p)?p:'bifold'},pic=r=>{try{return thumb(valid(r.s))}catch{return''}};
const list=()=>{const G=CATS.map(c=>[c,rows.filter(r=>catOf(idOf(r))==c[0])]).filter(x=>x[1].length),here=G.find(x=>x[0][0]==sel);if(!here)sel='';
 $('mine').innerHTML=here?`<div class="at"><button data-up>← All folders</button><b>${here[0][1]}</b></div><div class="tg">${here[1].map(r=>`<div class="tile"><button data-o="${esc(r.id)}">${pic(r)}<b>${esc(r.name)}</b><small>${esc(PRESETS.find(p=>p[0]==idOf(r))[1])}</small></button><button data-b="${esc(r.id)}">Bookmark</button><button data-d="${esc(r.id)}">Delete</button></div>`).join('')}</div>`:`<div class="tg">${G.map(([c,R])=>`<button class="tile" data-dir="${c[0]}">${pic(R[0])}<b>${c[1]}</b><small>${R.length} saved</small></button>`).join('')}</div>`;$('count').textContent=rows.length?`${rows.length} saved`:'None saved yet';$('note').textContent=rows.length?'':'Nothing saved yet. Saved versions show up on your phone and PC.';marked()};
const load=()=>lwDesigns.list().then(r=>{rows=r;list()},e=>{if(!rows.length)$('note').textContent=e.code=='offline'?'No internet connection, so your saved templates can’t be shown.':'Couldn’t load your saved templates. Try again shortly.'});
$('keep').onsubmit=async e=>{e.preventDefault();const name=$('name').value.trim(),K=$('kept'),b=$('keep').querySelector('button');if(!name)return K.textContent='Give it a name first.';b.disabled=true;K.textContent='Saving…';
 try{await lwDesigns.save({id:'t'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),name,s:{...s}});$('name').value='';K.textContent=`Saved “${name}”. You’ll find it under Start.`;load()}catch(x){K.textContent=x.code=='offline'?'No internet connection, so that didn’t save. Try again when you’re back online.':x.code=='too_many'?x.message:'That didn’t save. Try again.'}b.disabled=false};
$('mine').onclick=async e=>{const b=e.target.closest('button');if(!b)return;if('up' in b.dataset||b.dataset.dir){sel=b.dataset.dir||'';return list()}if(b.dataset.o){const r=rows.find(x=>x.id==b.dataset.o);if(r){push();s=valid(r.s);sheet=0;v='in';tab=catOf(s.preset);paint();window.scrollTo(0,0)}}
 else if(b.dataset.b){const r=rows.find(x=>x.id==b.dataset.b);if(r)lwMarks.toggle(mk(valid(r.s),r.name))}
 else if(b.textContent=='Delete')b.textContent='Really delete?';else{b.disabled=true;try{await lwDesigns.remove(b.dataset.d);rows=rows.filter(x=>x.id!=b.dataset.d);list()}catch{b.disabled=false;b.textContent='Delete';$('note').textContent='Couldn’t delete it. Try again.'}}};
try{const o=JSON.parse(localStorage.getItem('lwTemplates.last'));if(o){s=valid(o);mem=JSON.parse(localStorage.getItem('lwTemplates.each'))||{};mem[catOf(s.preset)]={...s}}}catch{}
paint();setTimeout(pump,0);
return{host,load,marked,show(x){push();s=valid(x);sheet=0;v='in';tab=catOf(s.preset);say('');paint();window.scrollTo(0,0)},
 info(x){const t=valid(x),d=build(t);return{sub:CATS.find(c=>c[0]==catOf(t.preset))[1]+' · '+d.closed.filter(q=>q).slice(0,2).map(Math.round).join(' × ')+' mm',pic:view(d,t,'in',0)}},libCount(k,miss){if(k!=null)$('libn').textContent=(k?k+' template'+(k==1?'':'s'):'Files you already cut from, linked to their SKUs')+(miss?' · '+miss+' product'+(miss==1?'':'s')+' missing one':'')},now:()=>tab=='start'?null:leather(s),from:x=>leather(valid(x)),label(x){$('quote').textContent=x?'Add to '+x:'Add to a quote'},back(){if(tab=='start'){if(!sel)return false;sel='';list();return true}tab='start';paint();window.scrollTo(0,0);return true}};
}
let it=null;
const up=()=>{if(!it){it=make();it.host.append(lwLib.el)}return it};
window.lwTemplates={ready(){up()},open(){this.ready();it.load();lwLib.panel();lwLib.load();lwLib.shop();return it.host},get host(){return it&&it.host},back:()=>!!it&&it.back(),
 info:x=>up().info(x),show:x=>it&&it.show(x),marked:()=>it&&it.marked(),now:()=>it&&it.now(),from:s=>up().from(s),label:x=>{up().label(x)},libCount:(k,m)=>it&&it.libCount(k,m)};
})();
