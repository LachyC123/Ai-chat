'use strict';
/* proc: boons (procedural upgrades), relics, herbs, dishes, wonders, seasons, community events */
let hereT=3,nearFire=false,modCache={},bag=[],wonders={},recipes={},friends={},keeps={},pick=null,cookSel=[];
const SEASONS=['Spring','Summer','Autumn','Winter'];
const STATS={dmg:['damage',.06],spd:['speed',.04],hp:['max health',10,1],regen:['health per second',.25,2],crit:['critical chance',.04],luck:['drops',.1],cold:['cold resistance',.15],hunger:['slower hunger',.1],
  thirst:['slower thirst',.1],fish:['fishing luck',.1],yield:['harvest yield',.1],sell:['sale prices',.06],xp:['experience',.08],leech:['life on hit',.03],thorn:['thorn damage',2,1],haste:['attack speed',.05]};
const CONDS=[['',1,()=>1],['at night',1.8,()=>dkNow>.5],['by day',1.3,()=>dkNow<.3],['in the rain',2.4,()=>rain>.3],['in woodland',1.7,()=>hereT===4||hereT===5||hereT===9],['in open country',1.7,()=>hereT===3||hereT===7],
  ['in harsh lands',2,()=>hereT===6||hereT===8||hereT===10],['on the shore',2,()=>hereT<=2],['near a fire',1.8,()=>nearFire],['among people',1.8,()=>!!curSettle],['when wounded',2.2,()=>st.hp<maxHp()*.5],
  ['when unhurt',1.6,()=>st.hp>=maxHp()*.9],['under a red moon',3.5,()=>bloodMoon()&&dkNow>.3],['in winter',2.2,()=>season===3],['in summer',2.2,()=>season===1]];
function genBoon(r,power,pool){const ks=pool||Object.keys(STATS),k=ks[r()*ks.length|0],c=r()<.45?0:1+(r()*(CONDS.length-1)|0),S=STATS[k],v=S[1]*CONDS[c][1]*power*(.8+r()*.5);
  return{k,c,v:S[2]===1?Math.max(1,Math.round(v)):Math.round(v*100)/100}}
function boonTxt(b){const S=STATS[b.k];return'+'+(S[2]?b.v:Math.round(b.v*100)+'%')+' '+S[0]+(b.c?' '+CONDS[b.c][0]:'')}
function addBoon(list,b){const e=list.find(z=>z.k===b.k&&z.c===b.c);if(e)e.v=Math.round((e.v+b.v)*100)/100;else list.push({k:b.k,c:b.c,v:b.v})}
const mod=k=>modCache[k]||0;
function recalcMods(){const m={},add=b=>{if(CONDS[b.c][2]())m[b.k]=(m[b.k]||0)+b.v};
  P.boons.forEach(add);for(const r of P.relics)r.boons.forEach(add);if(P.wep&&P.wep.perks)P.wep.perks.forEach(add);
  P.effects=P.effects.filter(e=>e.until>clock);for(const e of P.effects)e.boons.forEach(add);modCache=m}
const cap=s=>s[0].toUpperCase()+s.slice(1);
const syl=(r,n)=>{let o='';for(let i=0;i<n;i++)o+=SYL[r()*SYL.length|0];return cap(o)};

/* relics */
const RADJ={dmg:'Wrathful',spd:'Fleet',hp:'Stalwart',regen:'Mending',crit:'Keen',luck:'Lucky',cold:'Warm',hunger:'Sated',thirst:'Dewy',fish:'Tidal',yield:'Bountiful',sell:'Gilded',xp:'Wise',leech:'Thirsting',thorn:'Barbed',haste:'Quick'};
const RNOUN=['Ring','Fang','Lens','Bell','Knot','Coin','Feather','Shard','Mask','Compass','Seed','Horn','Thread','Key','Eye','Ember'];
function genRelic(sd,L){const r=rng(sd),n=1+(r()<.6?1:0)+(r()<.2?1:0),boons=[];for(let i=0;i<n;i++)addBoon(boons,genBoon(r,1.3+L*.25));
  return{t:'relic',seed:sd,name:RADJ[boons[0].k]+' '+RNOUN[r()*16|0]+' of '+syl(r,2),boons,hue:r()*360|0,n:1}}
const iconC=new Map();
function relicIcon(it){let u=iconC.get(it.seed);if(u)return u;const c=document.createElement('canvas');c.width=c.height=11;const g=c.getContext('2d'),r=rng(it.seed^77);
  for(let y=0;y<9;y++)for(let x=0;x<5;x++)if(r()<.62-Math.abs(y-4)*.06-(4-x)*.07){g.fillStyle=`hsl(${it.hue},${50+r()*30|0}%,${35+r()*40|0}%)`;g.fillRect(1+4+x,1+y,1,1);g.fillRect(1+4-x,1+y,1,1)}
  u=crisp(c,true).toDataURL();iconC.set(it.seed,u);return u}
function bagAdd(it){const key=it.t+(it.seed??it.key),e=it.t!=='relic'&&bag.find(z=>z.t+(z.seed??z.key)===key);if(e)e.n+=it.n||1;else bag.push(Object.assign({n:1},it))}
function gainRelic(sd,L,why){const it=genRelic(sd,L);if(P.relics.length<3)P.relics.push(it);else bagAdd(it);recalcMods();toast((why||'Relic found')+': '+it.name+' — '+it.boons.map(boonTxt).join(', '))}

/* herbs: one unique plant per region */
const herbCache=new Map();
function herbDef(sd){let h=herbCache.get(sd);if(h)return h;const r=rng(sd),ty=r()*4|0;
  h={seed:sd,ty,hue:r()*360|0,glow:r()<.4,name:syl(r,2)+[' bloom','cap',' frond',' bulb'][ty],boons:[genBoon(r,2.2)]};herbCache.set(sd,h);return h}
function drawHerb(h){const c=`hsl(${h.hue},70%,60%)`,d=`hsl(${h.hue},60%,42%)`,g='#4c8a4a';
  if(h.ty===0){ctx.fillStyle=g;ctx.fillRect(0,-7,1,8);ctx.fillRect(1,-3,2,1);ctx.fillStyle=c;ctx.fillRect(-1,-10,3,3);ctx.fillRect(-2,-9,5,1);ctx.fillRect(0,-11,1,5);ctx.fillStyle='#fff6d0';ctx.fillRect(0,-9,1,1)}
  else if(h.ty===1){ctx.fillStyle='#e8dcc0';ctx.fillRect(-1,-5,2,6);ctx.fillStyle=d;ctx.fillRect(-4,-7,8,2);ctx.fillStyle=c;ctx.fillRect(-3,-9,6,2);ctx.fillRect(-2,-10,4,1);ctx.fillStyle='#fff';ctx.fillRect(-2,-8,1,1);ctx.fillRect(1,-9,1,1)}
  else if(h.ty===2){strokes(5,10,d,1.6,1.9);ctx.fillStyle=c;for(const[a,b]of[[-6,-6],[-3,-9],[0,-11],[3,-9],[6,-6]])ctx.fillRect(a,b,2,2)}
  else{ctx.fillStyle=g;ctx.fillRect(0,-8,1,9);ctx.fillRect(-1,-9,1,2);ctx.fillStyle=d;ctx.fillRect(-3,-13,5,5);ctx.fillStyle=c;ctx.fillRect(-2,-12,3,3);ctx.fillStyle='#fff';ctx.fillRect(-2,-12,1,1)}}

/* dishes: any two ingredients make something */
const DADJ=['Smoky','Sweet','Bitter','Hearty','Sour','Fiery','Mellow','Peppered'],DNOUN=['stew','skewers','broth','pie','roast','mash','soup','wrap'];
function ingredients(){const a=[];for(const id of['berry','rawfish','meat','fish','steak'])if(inv[id])a.push({id,name:ITEMS[id][0],food:ITEMS[id][2],take(){inv[id]--}});
  for(const h of bag)if(h.t==='herb')a.push({id:'h'+h.seed,name:h.name,food:6,boons:h.boons,take(){h.n--;if(h.n<=0)bag.splice(bag.indexOf(h),1)}});return a}
function cookDish(a,b){const key=[a.id,b.id].sort().join('+'),r=rng(hashStr(key+seed)),w=s=>s.split(' ').pop().toLowerCase();
  const name=DADJ[r()*8|0]+' '+w(a.name)+(a.id===b.id?'':'-'+w(b.name))+' '+DNOUN[r()*8|0],boons=[genBoon(r,1.7+(skl('cook')-1)*.08)];
  for(const z of[a,b])if(z.boons)z.boons.forEach(q=>addBoon(boons,{k:q.k,c:q.c,v:Math.round(q.v*60)/100||1}));
  a.take();b.take();bagAdd({t:'dish',key,name,boons,food:Math.round((a.food+b.food)*1.4)});sk('cook',4);invDirty=true;
  if(!recipes[key]){recipes[key]=name;toast('New recipe: '+name+' — '+boons.map(boonTxt).join(', '))}else toast('Cooked '+name+'.')}
function consume(it){st.food=Math.min(100,st.food+(it.food||6));P.effects.push({name:it.name,boons:it.boons,until:clock+(it.t==='dish'?420:300)});it.n--;if(it.n<=0)bag.splice(bag.indexOf(it),1);recalcMods();toast(it.name+': '+it.boons.map(boonTxt).join(', ')+' for a while.')}

/* wonders */
const WADJ=['Weeping','Sleeping','Singing','Drowned','Burning','Silent','Hollow','Shivering','Golden','Last','First','Thousand-year','Whispering','Broken'];
const WNOUN=[['Spire','Needle','Tower'],['Gate','Arch','Door'],['Tree','Elder','Mother-tree'],['Crystals','Teeth','Garden'],['Colossus','Watcher','Giant'],['Circle','Ring','Well']];
function wonderDef(p){if(p.wd)return p.wd;const sd=hi(p.cx,p.cy,1300),r=rng(sd),ty=r()*6|0;
  return p.wd={seed:sd,ty,hue:r()*360|0,name:'The '+WADJ[r()*WADJ.length|0]+' '+WNOUN[ty][r()*3|0]+' of '+syl(r,2)}}
function drawWonder(d){const r=rng(d.seed+1),H=d.hue,st0=`hsl(${H},14%,46%)`,st1=`hsl(${H},14%,62%)`,gl=`hsl(${(H+160)%360},85%,70%)`;
  if(d.ty===0){const h=32+(r()*12|0);ctx.fillStyle=st0;ctx.beginPath();ctx.moveTo(-8,1);ctx.lineTo(-3,-h);ctx.lineTo(0,-h-5);ctx.lineTo(3,-h);ctx.lineTo(8,1);ctx.fill();ctx.fillStyle=st1;ctx.fillRect(-3,-h+2,2,h-4);
    ctx.fillStyle=gl;for(let y=-8;y>-h;y-=6+(r()*4|0))ctx.fillRect(-1+(r()*3|0),y,2,2)}
  else if(d.ty===1){ctx.fillStyle=st0;ctx.fillRect(-16,-26,7,27);ctx.fillRect(9,-26,7,27);ctx.strokeStyle=st0;ctx.lineWidth=7;ctx.beginPath();ctx.arc(0,-26,12.5,Math.PI,TAU);ctx.stroke();
    ctx.fillStyle=st1;ctx.fillRect(-15,-25,2,24);ctx.fillRect(10,-25,2,24);ctx.fillStyle=gl;for(let i=0;i<5;i++){ctx.fillRect(-13,-22+i*5,2,2);ctx.fillRect(12,-20+i*5,2,2)}ctx.fillRect(-1,-40,2,2)}
  else if(d.ty===2){ctx.fillStyle='#4a3626';ctx.fillRect(-4,-18,8,19);ctx.fillRect(-7,-2,14,3);for(let i=0;i<7;i++)ell((r()-.5)*22,-22-r()*14,8+r()*5,7+r()*4,`hsl(${H},${50+r()*20|0}%,${40+r()*22|0}%)`);
    ctx.fillStyle=gl;for(let i=0;i<6;i++)ctx.fillRect((r()-.5)*26|0,-18-(r()*20|0),2,2)}
  else if(d.ty===3){const n=5+(r()*4|0);for(let i=0;i<n;i++){const x=(r()-.5)*30,h=12+r()*26,w=3+r()*4;ctx.fillStyle=`hsl(${H},70%,${45+r()*25|0}%)`;ctx.beginPath();ctx.moveTo(x-w,1);ctx.lineTo(x-w*.5,-h);ctx.lineTo(x+w*.2,-h-4);ctx.lineTo(x+w,1);ctx.fill();
      ctx.fillStyle=`hsl(${H},80%,85%)`;ctx.fillRect(x-w*.4|0,-h*.8|0,1,h*.5|0)}}
  else if(d.ty===4){ctx.fillStyle=st0;ctx.fillRect(-14,-4,28,6);ctx.fillStyle=st1;ctx.fillRect(-14,-4,28,1);const sp=species(d.seed),g=genMob(sp,1);ctx.imageSmoothingEnabled=false;ctx.drawImage(g.f[0],-g.w,-4-g.h*2+4,g.w*2,g.h*2)}
  else{const pts=[];for(let i=0;i<8;i++){const a=i/8*TAU;pts.push([Math.cos(a)*19,Math.sin(a)*8-4,8+(r()*8|0)])}pts.sort((a,b)=>a[1]-b[1]);
    ell(0,-4,10,4,gl);ell(0,-4,6,2,'#fff');for(const[x,y,h]of pts){ctx.fillStyle=st0;ctx.fillRect(x-2,y-h,5,h+1);ctx.fillStyle=st1;ctx.fillRect(x-2,y-h,1,h)}}}
function touchWonder(p){const d=wonderDef(p);if(wonders[p.k]){toast(d.name+'. You have stood here before.');return}
  wonders[p.k]=d.name;const L=lvlAt(p.x,p.y),r=h2(p.cx,p.cy,1310);puff(p.x,p.y-20,`hsl(${(d.hue+160)%360},85%,70%)`,24);shake=.3;P.xp+=30+L*10;give('coin',15+L*5,p.x,p.y);
  if(r<.55)gainRelic(d.seed+5,L+2,'You discovered '+d.name);else{const b=genBoon(rng(d.seed+9),1.6+L*.1);addBoon(P.boons,b);recalcMods();toast('You discovered '+d.name+'. It leaves a mark on you: '+boonTxt(b)+'.')}
  save()}

/* seasons and land tint */
let season=0;
const tintAB=(x,y)=>[fbm(x/4200,y/4200,60,2),fbm(x/4200,y/4200,61,2)];
function tintOf(x,y,k){const[a,b]=tintAB(x,y);return clamp(Math.floor((a-.25)/.1),0,4)*5+clamp(Math.floor((b-.25)/.1),0,4)}
function tintMul(ti,k){const a=.3+.1*(ti/5|0),b=.3+.1*(ti%5),m=[1+(a-.5)*1.1,1,1+(b-.5)*1.1,0],dec=k==='oak'||k==='bush'||k==='acacia';
  if(season===2&&dec){m[0]*=1.5;m[1]*=.88}else if(season===3)m[3]=dec?.38:.22;else if(season===0&&dec)m[1]*=1.06;return m}

/* community events: one per community per world day */
const EVT=['quiet','quiet','glut','shortage','festival','raid','visitor','birth','wedding','newcomer','storm','catch','glut','shortage'];
function eventFor(s,day){day=day??Math.floor(age);if(s.ev&&s.ev.day===day)return s.ev;const r=rng(hi(s.cx*3+day,s.cy*7-day,1400)),k=EVT[r()*EVT.length|0],items=Object.keys(BASE).filter(i=>BASE[i]<9),
    n1=nameOf(s.cx,s.cy,330+(r()*6|0)*5),n2=nameOf(s.cx,s.cy,330+(6+(r()*3|0))*5);let it=k==='catch'?'fish':items[r()*items.length|0],I=ITEMS[it][0];
  const txt={quiet:'A quiet day.',glut:I+' is piling up here. Cheap today.',shortage:'We are short of '+I.toLowerCase()+'. Paying well over the odds.',festival:'Festival day! Nobody is working.',raid:'Creatures were seen at the edge of the village.',
    visitor:'A relic-seller is passing through.',birth:'A child was born in '+n1+'\'s house.',wedding:n1+' and '+n2+' were wed by the fire.',newcomer:'A new family is raising a roof.',storm:'The wind tore at the roofs last night.',catch:n1+' brought in more fish than we can eat.'}[k];
  const e={day,k,it:(k==='glut'||k==='shortage'||k==='catch')?it:null,txt};if(day===Math.floor(age))s.ev=e;return e}

/* choosing boons: level-ups and weapon tempering */
function offerBoons(title,pool,power,cb){const r=rng((Math.random()*2e9)|0),opts=[];let guard=0;while(opts.length<3&&guard++<60){const b=genBoon(r,power,pool);if(!opts.some(o=>o.k===b.k&&o.c===b.c))opts.push(b)}
  pick={title,opts,cb};$('pickh').textContent=title;const el=$('pickl');el.innerHTML='';
  for(const b of opts){const d=document.createElement('div');d.className='rec';d.innerHTML=`<div><b>${boonTxt(b)}</b><small>${b.c?'Only '+CONDS[b.c][0]+', but stronger.':'Always active.'}</small></div>`;
    const bt=document.createElement('button');bt.textContent='Choose';bt.className='go';bt.onclick=()=>{cb(b);pick=null;modal('pick',false);recalcMods();invDirty=true;save()};d.appendChild(bt);el.appendChild(d)}
  modal('pick',true)}
function levelBoon(){if(P.picks>0)offerBoons('Level '+P.lvl+': choose a boon',null,1+P.lvl*.06,b=>{addBoon(P.boons,b);P.picks--})}
function temper(payFn){const w=P.wep;if(!w)return;payFn();offerBoons('Temper '+w.name,['dmg','crit','leech','haste','luck','xp','thorn','dmg'],1.1+(w.lvl||0)*.1,b=>{w.perks=w.perks||[];addBoon(w.perks,b);w.lvl=(w.lvl||0)+1})}
const wepName=w=>w.name+(w.lvl?' +'+w.lvl:'');

function renderPack(){const el=$('packl');el.innerHTML='';
  const add=(html,label,can,fn,img)=>{const r=document.createElement('div');r.className='rec';r.innerHTML=(img?`<img src="${img}" style="width:33px;height:33px;image-rendering:pixelated;flex:none">`:'')+html;if(label){const b=document.createElement('button');b.textContent=label;b.disabled=!can;b.onclick=fn;r.appendChild(b)}el.appendChild(r)};
  const H=t=>el.insertAdjacentHTML('beforeend',`<h2 style="margin-top:14px">${t}</h2>`),bt=l=>l.map(boonTxt).join(' · ');
  el.insertAdjacentHTML('beforeend',`<h2>Relics worn ${P.relics.length}/3</h2>`);
  P.relics.forEach((r,i)=>add(`<div><b>${r.name}</b><small>${bt(r.boons)}</small></div>`,'Remove',true,()=>{P.relics.splice(i,1);bagAdd(r);recalcMods();renderPack()},relicIcon(r)));
  if(!P.relics.length)add('<div><small>None yet. Relics hide in ruins, lairs, wonders and the hands of friends. No two are alike.</small></div>');
  const rs=bag.filter(z=>z.t==='relic');if(rs.length){H('Relics carried');for(const r of rs)add(`<div><b>${r.name}</b><small>${bt(r.boons)}</small></div>`,'Wear',P.relics.length<3,()=>{bag.splice(bag.indexOf(r),1);P.relics.push(r);recalcMods();renderPack()},relicIcon(r))}
  const fs=bag.filter(z=>z.t!=='relic');H('Herbs and dishes');if(!fs.length)add('<div><small>Every region grows one plant found nowhere else. Cook any two ingredients at a fire to invent a dish.</small></div>');
  for(const f of fs)add(`<div><b>${f.name} ×${f.n}</b><small>${bt(f.boons)} · lasts ${f.t==='dish'?7:5} min</small></div>`,'Eat',true,()=>{consume(f);renderPack()});
  H('Cook a dish');const ing=ingredients();
  if(!nearFire)add('<div><small>Stand by a fire to cook.</small></div>');else if(ing.length<1)add('<div><small>You have nothing to cook with.</small></div>');
  else{for(const g of ing){const on=cookSel.includes(g.id);add(`<div><b>${g.name}</b></div>`,on?'Remove':'Add',on||cookSel.length<2,()=>{if(on)cookSel.splice(cookSel.indexOf(g.id),1);else cookSel.push(g.id);renderPack()})}
    const a=ing.find(g=>g.id===cookSel[0]),b=ing.find(g=>g.id===cookSel[1]),key=a&&b?[a.id,b.id].sort().join('+'):'';
    add(`<div><b>${a&&b?(recipes[key]||'Something new…'):'Pick two ingredients'}</b></div>`,'Cook',!!(a&&b),()=>{cookSel=[];cookDish(a,b);renderPack()})}
  if(P.effects.length){H('In effect');for(const e of P.effects)add(`<div><b>${e.name}</b><small>${bt(e.boons)} · ${Math.ceil((e.until-clock)/60)} min left</small></div>`)}
  H('Your boons');add(`<div><small>${P.boons.length?P.boons.map(boonTxt).join('<br>'):'Gain a level to choose your first.'}</small></div>`);
  if(P.wep&&P.wep.perks)add(`<div><b>${wepName(P.wep)}</b><small>${P.wep.perks.map(boonTxt).join('<br>')}</small></div>`)}
