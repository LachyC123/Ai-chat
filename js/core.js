'use strict';
/* core: noise, terrain, world objects, neighbours, points of interest */
const $=id=>document.getElementById(id);
const TILE=16,CH=256,SMP=4,CN=CH/SMP,DAY=420,REGROW=600,LAT=26000,TAU=Math.PI*2;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
let seed=1;
function h2(x,y,s){let n=Math.imul(x|0,374761393)^Math.imul(y|0,668265263)^Math.imul((s+seed)|0,1274126177);
  n=Math.imul(n^(n>>>13),1274126177);n^=n>>>16;return(n>>>0)/4294967296}
function hi(x,y,s){return(h2(x,y,s)*4294967296)|0}
function rng(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function vn(x,y,s){const xi=Math.floor(x),yi=Math.floor(y);let fx=x-xi,fy=y-yi;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
  const a=h2(xi,yi,s),b=h2(xi+1,yi,s),c=h2(xi,yi+1,s),d=h2(xi+1,yi+1,s);return a+(b-a)*fx+(c-a)*fy+(a-b-c+d)*fx*fy}
function fbm(x,y,s,o){let a=0,amp=.5,f=1,n=0;for(let i=0;i<o;i++){a+=vn(x*f,y*f,s+i*7)*amp;n+=amp;amp*=.5;f*=2.03}return a/n}
function crisp(c,ol,tm){const g=c.getContext('2d'),w=c.width,h=c.height,im=g.getImageData(0,0,w,h),d=im.data,src=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++)src[i]=d[i*4+3]=d[i*4+3]>95?255:0;
  if(tm)for(let q=0;q<d.length;q+=4)if(d[q+3]&&d[q+1]>d[q]*1.05&&d[q+1]>d[q+2]*1.05){for(let j=0;j<3;j++)d[q+j]=Math.min(255,d[q+j]*tm[j]);if(tm[3]&&((q>>2)*7919%10)<tm[3]*10)d[q]=d[q+1]=d[q+2]=236}
  if(ol)for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=y*w+x;if(!src[p]&&((x>0&&src[p-1])||(x<w-1&&src[p+1])||(y>0&&src[p-w])||(y<h-1&&src[p+w]))){const q=p*4;d[q]=29;d[q+1]=42;d[q+2]=38;d[q+3]=255}}
  g.putImageData(im,0,0);return c}

/* ---------- terrain ---------- */
// 0 deep 1 shallow 2 sand 3 meadow 4 forest 5 taiga 6 snow 7 savanna 8 desert 9 jungle 10 rock
const COL=[[43,93,134],[79,147,176],[227,211,160],[143,191,106],[95,154,85],[74,125,92],[238,242,243],[201,191,110],[226,192,124],[63,143,79],[154,150,140]];
const NAMES=['Open water','Shallows','Shore','Meadow','Woodland','Pinewood','Snowfield','Savanna','Desert','Jungle','Highlands'];
const T={type:0,t:0,e:0};
function classify(e,t,rv,m){
  if(e<.43)return 0;if(e<.47)return 1;
  if(rv<.011&&e<.66)return 1;
  if(e>.69)return t<.3?6:10;
  if(e<.484||rv<.016)return t<.2?6:2;
  if(t<.24)return 6;if(t<.42)return 5;
  if(t<.68)return m<.5?3:4;
  return m<.42?8:m<.55?7:9}
function terrain(x,y){
  const e=fbm(x/950,y/950,1,5),t=.55+y/LAT*.5+(fbm(x/3000,y/3000,20,3)-.5)*.9-Math.max(0,e-.6);
  T.e=e;T.t=t;
  if(e<.47)return T.type=e<.43?0:1;
  return T.type=classify(e,t,Math.abs(fbm(x/1200,y/1200,50,3)-.5),fbm(x/1400,y/1400,30,4))}
const chunks=new Map();
function getChunk(cx,cy){
  const k=cx+','+cy;let c=chunks.get(k);if(c)return c;
  const N=CN+1,ge=new Float32Array(N*N),gt=new Float32Array(N*N),gr=new Float32Array(N*N),gm=new Float32Array(N*N),gv=new Float32Array(N*N),ga=new Float32Array(N*N),gb=new Float32Array(N*N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=cx*CH+i*SMP,y=cy*CH+j*SMP,p=j*N+i;
    ge[p]=fbm(x/950,y/950,1,5);gt[p]=.55+y/LAT*.5+(fbm(x/3000,y/3000,20,3)-.5)*.9;gr[p]=fbm(x/1200,y/1200,50,3)-.5;gm[p]=fbm(x/1400,y/1400,30,4);gv[p]=vn(x/26,y/26,77);ga[p]=fbm(x/4200,y/4200,60,2);gb[p]=fbm(x/4200,y/4200,61,2)}
  c=document.createElement('canvas');c.width=c.height=CH;
  const g=c.getContext('2d'),im=g.createImageData(CH,CH),d=im.data;
  for(let py=0;py<CH;py++){const j=py>>2,fy=(py&3)/4;for(let px=0;px<CH;px++){const i=px>>2,fx=(px&3)/4,a=j*N+i,
    w0=(1-fx)*(1-fy),w1=fx*(1-fy),w2=(1-fx)*fy,w3=fx*fy,L=g0=>g0[a]*w0+g0[a+1]*w1+g0[a+N]*w2+g0[a+N+1]*w3;
    const e=L(ge),ph=h2(cx*CH+px,cy*CH+py,7),dz=(ph-.5)*.014,tv=L(gt)-Math.max(0,e-.6),ty=classify(e,tv+dz,Math.abs(L(gr)),L(gm)+dz);
    let c0=COL[ty],sh=1,q=(py*CH+px)*4;
    if(ty===0)sh=.8+Math.floor(clamp((e-.31)/.12,0,.99)*4+(ph-.5)*.5)*.06;
    else if(ty===1){if(e<.47&&e>.4672&&ph<.8)c0=[226,240,240];else sh=e<.47?(e>.452?1.04:.96):1}
    else if(ty===2)sh=e<.4745?.9:ph<.06?.92:1;
    else{sh=.94+Math.floor(L(gv)*3)*.045;if(ph<.05)sh*=.9;else if(ph>.965)sh*=1.07}
    let R=c0[0]*sh,G=c0[1]*sh,Bl=c0[2]*sh;
    if(ty===3||ty===4||ty===5||ty===7||ty===9){R*=1+(L(ga)-.5)*1.1;Bl*=1+(L(gb)-.5)*1.1;
      if(season===2&&ty<5){R*=1.16;G*=.95}else if(season===1&&ty===3)R*=1.07;else if(season===0)G*=1.04;
      else if(season===3&&tv<.62&&ph<.42){R=G=Bl=232+ph*30}}
    d[q]=R>255?255:R;d[q+1]=G>255?255:G;d[q+2]=Bl>255?255:Bl;d[q+3]=255}}
  g.putImageData(im,0,0);
  if(chunks.size>90)chunks.clear();
  chunks.set(k,c);return c}

/* ---------- world objects ---------- */
const SPAWN=[
 [['wave',.03]],
 [['reed',.04],['wave',.03]],
 [['palm',.018,.6],['stone',.02],['stick',.012]],
 [['oak',.03],['bush',.02],['stick',.014],['stone',.012],['fiber',.04],['flower',.07],['tuft',.1]],
 [['oak',.22],['bush',.03],['stick',.03],['stone',.012],['tuft',.08]],
 [['pine',.24],['stick',.03],['stone',.02],['boulder',.01],['tuft',.05]],
 [['spine',.07],['boulder',.015],['stone',.012],['stick',.008]],
 [['acacia',.035],['fiber',.05],['stone',.012],['stick',.012],['tuft',.12]],
 [['cactus',.02],['stone',.015],['boulder',.01],['stick',.005]],
 [['jungle',.26],['bush',.04],['stick',.03],['fiber',.03]],
 [['boulder',.08],['stone',.05],['stick',.006]]];
const TREES={oak:1,pine:1,spine:1,palm:1,acacia:1,jungle:1};
const SOLID={oak:5,pine:5,spine:5,palm:4,acacia:5,jungle:5,cactus:4,boulder:8,bench:9,wall:6,tent:7,hut:10,house:12,well:5,stall:8,rwall:6,shrine:5,den:10,chest:4,wonder:9};
const PICK={stick:['branch',1,'Pick up branch'],stone:['stone',1,'Pick up stone'],fiber:['fiber',1,'Gather fiber'],reed:['fiber',2,'Cut reeds']};
let mods=new Map(),placed=[],objCache=new Map(),shaken=new Map(),clock=0,age=0;
function tileObj(tx,ty){
  const r0=h2(tx,ty,101),x=tx*TILE+3+h2(tx,ty,102)*10,y=ty*TILE+3+h2(tx,ty,103)*10;
  const type=terrain(x,y),tab=SPAWN[type];let acc=0;
  if(type>=3&&h2(tx,ty,130)<.004){const key=tx+','+ty,m=mods.get(key);if(m!==undefined&&clock-m<REGROW*2)return null;return{k:'herb',x,y,key,h:0,s:1,hd:herbDef(hi(Math.floor(x/2400),Math.floor(y/2400),1200))}}
  for(const [k,p,minT] of tab){acc+=p;if(r0<acc){
    if(minT&&T.t<minT)return null;
    if(k!=='tuft'&&k!=='flower'&&k!=='wave'){const sv=settle(Math.floor(x/SC),Math.floor(y/SC));if(sv&&age>=sv.arr&&Math.hypot(sv.x-x,sv.y-y)<100)return null;
      const pv=poi(Math.floor(x/PC),Math.floor(y/PC));if(pv&&Math.hypot(pv.x-x,pv.y-y)<72)return null}
    const key=tx+','+ty,o={k,x,y,key,s:.85+h2(tx,ty,104)*.45,h:h2(tx,ty,105)};if(TREES[k]||k==='bush')o.ti=tintOf(x,y);
    const m=mods.get(key);
    if(m!==undefined){
      if(m===-1){o.k='stump';return o}
      if(clock-m<REGROW){if(k==='bush'){o.bare=1;return o}return null}
      mods.delete(key)}
    return o}}
  return null}
function objChunk(cx,cy){
  const k=cx+','+cy;let a=objCache.get(k);if(a)return a;a=[];
  const n=CH/TILE;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=tileObj(cx*n+i,cy*n+j);if(o)a.push(o)}
  if(objCache.size>200)objCache.clear();
  objCache.set(k,a);return a}
function dirty(o){objCache.delete(Math.floor(o.x/CH)+','+Math.floor(o.y/CH))}
function eachNear(x,y,r,fn){
  const a=Math.floor((x-r)/CH),b=Math.floor((x+r)/CH),c=Math.floor((y-r)/CH),d=Math.floor((y+r)/CH);
  for(let cy=c;cy<=d;cy++)for(let cx=a;cx<=b;cx++)for(const o of objChunk(cx,cy))fn(o);
  for(const o of placed)fn(o);
  for(const s of nearSettles(x,y,1))if(s.d<r+110)for(const o of settleObjs(s))fn(o);
  for(const p of nearPois(x,y,1))if(p.d<r+110)for(const o of poiObjs(p))fn(o)}

/* ---------- neighbours ---------- */
const SC=720,settleCache=new Map();
const SYL=['ma','ra','to','li','ken','osa','bel','dru','fin','yo','ka','ne','sol','ti','wen','ari','ho','mi','vu','sha','gor','eth','ul','zan'];
function nameOf(a,b,s){const n=2+(h2(a,b,s)*2|0);let r='';for(let i=0;i<n;i++)r+=SYL[h2(a,b,s+i+1)*SYL.length|0];return r[0].toUpperCase()+r.slice(1)}
const SLOTS=[['fire',0,0],['home',-28,-14],['board',26,10],['garden',30,-22],['woodpile',-34,14],['hut',40,-50],['well',-8,38],['garden',52,-22],
 ['lantern',12,-10],['flowerbed',-28,4],['stall',-50,-40],['hut',-62,30],['garden',30,-44],['lantern',-40,-28],
 ['hut',74,-8],['garden',-72,-10],['hut',10,60],['lantern',40,32],['hut',-28,-62],['flowerbed',56,10],['hut',78,38],['hut',-84,-42]];
function settle(cx,cy){const k=cx+','+cy;let s=settleCache.get(k);if(s!==undefined)return s;s=null;
  if(h2(cx,cy,300)<.8){const x=Math.floor((cx+.2+h2(cx,cy,302)*.6)*SC/16)*16+8,y=Math.floor((cy+.2+h2(cx,cy,303)*.6)*SC/16)*16+8,t=terrain(x,y);
    if(t>=2&&t!==10){let water=null,rock=false;
      for(const R of[100,150])for(let a=0;a<8;a++){const wx=x+Math.cos(a/8*TAU)*R,wy=y+Math.sin(a/8*TAU)*R,tt=terrain(wx,wy);if(tt===10)rock=true;
        if(tt<2&&!water){const lx=x+Math.cos(a/8*TAU)*(R-26),ly=y+Math.sin(a/8*TAU)*(R-26);if(terrain(lx,ly)>=2)water={x:wx,y:wy,lx,ly}}}
      const type=h2(cx,cy,304)<.12?'market':water?'fishing':rock?'mining':t===4||t===5||t===9?'timber':t===7?'herding':t===8?'caravan':t===6?'ice':t===2?'fishing':'farming';
      s={k,cx,cy,x,y,arr:(h2(cx,cy,301)*1.4-.75)*100,name:nameOf(cx,cy,310),n:-1,objs:[],folk:[],type,water,hue:h2(cx,cy,305)*360|0};
      s.full=s.name+CTYPE[type].sfx[h2(cx,cy,306)*3|0]}}
  settleCache.set(k,s);return s}
function settleObjs(s){const n=Math.min(SLOTS.length,2+Math.floor((age-s.arr)/2.5));if(n===s.n)return s.objs;s.n=n;s.objs=[];
  for(let i=0;i<n;i++){let[k,dx,dy]=SLOTS[i];const x=s.x+dx,y=s.y+dy;if(terrain(x,y)<2)continue;
    if(k==='home')k=n<4?'tent':n<8?'hut':'house';else if(k==='hut'&&n>=i+6)k='house';
    s.objs.push({k,x,y,key:'s'+s.k+':'+i,h:h2(s.cx+i,s.cy,320),s:1,owner:s})}
  ensureFolk(s);return s.objs}
function nearSettles(x,y,R){const a=[],cx=Math.floor(x/SC),cy=Math.floor(y/SC);
  for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const s=settle(cx+i,cy+j);if(s&&age>=s.arr){s.d=Math.hypot(s.x-x,s.y-y);a.push(s)}}
  return a.sort((a,b)=>a.d-b.d)}

/* ---------- points of interest: ruins, lairs, shrines ---------- */
const PC=1100,poiCache=new Map();
function poi(cx,cy){const k=cx+','+cy;let s=poiCache.get(k);if(s!==undefined)return s;s=null;
  if(h2(cx,cy,500)<.55){const x=Math.floor((cx+.2+h2(cx,cy,501)*.6)*PC/16)*16+8,y=Math.floor((cy+.2+h2(cx,cy,502)*.6)*PC/16)*16+8;
    if(terrain(x,y)>=2){const sv=settle(Math.floor(x/SC),Math.floor(y/SC));
      if(!(sv&&Math.hypot(sv.x-x,sv.y-y)<240)){const r=h2(cx,cy,503);s={k,cx,cy,x,y,type:r<.38?'ruin':r<.58?'lair':r<.78?'shrine':'wonder',name:nameOf(cx,cy,510),objs:null,woke:false}}}}
  poiCache.set(k,s);return s}
function poiObjs(p){if(p.objs)return p.objs;const a=p.objs=[],r=rng(hi(p.cx,p.cy,520));
  const add=(k,dx,dy)=>{const x=p.x+dx,y=p.y+dy;if(terrain(x,y)>=2)a.push({k,x,y,key:'q'+p.k+':'+a.length,h:r(),s:1,poi:p})};
  if(p.type==='ruin'){const used=new Set,rooms=2+(r()*2|0);
    for(let R=0;R<rooms;R++){const w=3+(r()*3|0),hh=3+(r()*3|0),ox=(r()*5|0)-4,oy=(r()*5|0)-4;
      for(let j=0;j<=hh;j++)for(let i=0;i<=w;i++){if(i&&j&&i<w&&j<hh)continue;const tx=ox+i,ty=oy+j,kk=tx+','+ty;
        if(used.has(kk)||r()<.35||(Math.abs(tx)<2&&Math.abs(ty)<2))continue;used.add(kk);add('rwall',tx*16,ty*16)}}
    add('chest',0,0)}
  else if(p.type==='lair'){for(let i=0;i<9;i++){const an=i/9*TAU;add(i%3?'bones':'spike',Math.cos(an)*48,Math.sin(an)*32)}add('den',0,-12);add('chest',0,16)}
  else if(p.type==='wonder'){add('wonder',0,0);for(let i=0;i<4;i++){const an=i/4*TAU+.6;add('rstone',Math.cos(an)*40,Math.sin(an)*26)}}
  else{add('shrine',0,0);for(let i=0;i<5;i++){const an=i/5*TAU+.3;add('rstone',Math.cos(an)*30,Math.sin(an)*20)}}
  return a}
function nearPois(x,y,R){const a=[],cx=Math.floor(x/PC),cy=Math.floor(y/PC);
  for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++){const s=poi(cx+i,cy+j);if(s){s.d=Math.hypot(s.x-x,s.y-y);a.push(s)}}
  return a.sort((a,b)=>a.d-b.d)}
const RN=['The % Reach','% Wilds','% Hollow','Vale of %','% Marches','The % Expanse','Old %','% Downs','% Barrens','Heart of %'];
function region(x,y){const cx=Math.floor(x/2400),cy=Math.floor(y/2400);return{k:cx+','+cy,name:RN[h2(cx,cy,600)*RN.length|0].replace('%',nameOf(cx,cy,610))}}
