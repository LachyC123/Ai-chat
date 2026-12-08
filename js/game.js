'use strict';
/* game: state, rules, UI, input, loop */
let P,st,inv,home,origin,fish=null,alive=true,started=false,rain=0,hit={key:'',t:0},target=null,curT=.5,dkNow=0;
let worldStart=Date.now(),realm='',daily={day:0,jobs:[],dug:false,kills:0},bestiary={},regions={},opened=new Set(),cleared=new Set(),stats={kills:0,bosses:0,ruins:0},shrineDay={},curRegion={k:'',name:''};
const fx=[];let keys={},joy=null,invDirty=true,actSig='',acts=[],tick=0,moonDay=-1;
const ITEMS={branch:['Branch','#8a5a2b'],stone:['Stone','#9a968c'],fiber:['Fiber','#b9b24a'],wood:['Wood','#b07a3f'],bone:['Bone','#efe8d8'],hide:['Hide','#a8773f'],
  berry:['Berries','#c4374a',12,4],rawfish:['Raw fish','#7fb0c9',10,0],fish:['Cooked fish','#e39a52',38,0],meat:['Raw meat','#c96a6a',10,0],steak:['Roast meat','#a8553a',45,0],
  axe:['Axe','#555'],rod:['Rod','#3d6b8a'],coin:['Coins','#e8c14a'],lantern:['Lantern','#ffd97a'],flowerbed:['Flowerbed','#f0a6c0']};
const RECIPES=[
 {id:'club',name:'Wooden club',d:'A first weapon.',need:{branch:3},wep:0,tier:0},
 {id:'spear',name:'Flint spear',d:'Longer reach.',need:{branch:2,stone:2},wep:1,tier:1},
 {id:'axe',name:'Stone axe',d:'Chop trees for wood.',need:{branch:3,stone:2},tool:1},
 {id:'fire',name:'Campfire',d:'Warmth, light, cooking. Creatures fear it.',need:{branch:4,stone:3},place:1},
 {id:'rod',name:'Fishing rod',d:'Catch fish at any water.',need:{branch:2,fiber:3},tool:1},
 {id:'bench',name:'Workbench',d:'Needed for bigger builds.',need:{wood:6,stone:2},place:1},
 {id:'forge',name:'Forge a weapon',d:'A random weapon, as strong as the land you stand in.',need:{bone:3,wood:2},roll:'w',bench:1},
 {id:'temper',name:'Temper your weapon',d:'Choose one of three new properties. Costs one more bone each time.',get need(){return{bone:2+((P&&P.wep&&P.wep.lvl)||0)}},bench:1,temper:1},
 {id:'stitch',name:'Stitch a charm',d:'A random charm with a passive effect.',need:{hide:3,fiber:2},roll:'c',bench:1},
 {id:'shelter',name:'Lean-to',d:'Keeps rain and cold off.',need:{wood:8,fiber:4},place:1,bench:1},
 {id:'bed',name:'Bedroll',d:'Sleep through the night. Sets home.',need:{fiber:6},place:1,bench:1},
 {id:'flag',name:'Trail flag',d:'Marks a spot on your map.',need:{wood:1,fiber:2},place:1,bench:1},
 {id:'floor',name:'Wood floor',d:'House piece. Counts as a roof over you.',need:{wood:1},place:1,snap:1},
 {id:'wall',name:'Wood wall',d:'House piece. Keeps creatures out.',need:{wood:2},place:1,snap:1},
 {id:'door',name:'Doorway',d:'House piece. Walk through it.',need:{wood:2},place:1,snap:1},
 {id:'fence',name:'Fence',d:'Mark out your yard.',need:{branch:2},place:1,snap:1},
 {id:'plot',name:'Berry plot',d:'Grows berries to harvest.',need:{fiber:2,berry:2},place:1,snap:1},
 {id:'lantern',name:'Place lantern',d:'Light at night. Bought from neighbours.',need:{lantern:1},place:1,snap:1},
 {id:'flowerbed',name:'Place flowerbed',d:'Pretty. Bought from neighbours.',need:{flowerbed:1},place:1,snap:1}];
const BLESS=[['swift','Swiftness','you move faster'],['might','Might','you hit harder'],['hale','Renewal','your wounds close'],['luck','Fortune','creatures drop more'],['warm','the Hearth','the cold cannot touch you']];

function hashStr(t){let n=7;for(const c of t)n=Math.imul(n,31)+c.charCodeAt(0)|0;return n}
function resetCaches(){roadCache.clear();walkers=[];pairs=[];curSettle=null;chunks.clear();objCache.clear();settleCache.clear();poiCache.clear();speciesCache.clear();shaken.clear();mobs=[];proj=[];slash=null;fx.length=0}
function newP(x,y){return{x,y,fx:0,fy:1,walk:0,swing:0,atk:0,acd:0,iv:0,burn:0,poison:0,slow:0,xp:0,lvl:1,wep:null,charm:null,bless:null,boons:[],relics:[],effects:[],picks:0}}
function newWorld(){
  seed=hashStr(realm);resetCaches();mods=new Map();placed=[];loot=[];worldStart=Date.now();clock=DAY*.08;age=0;
  daily={day:0,jobs:[],dug:false,kills:0};bestiary={};regions={};opened=new Set();cleared=new Set();stats={kills:0,bosses:0,ruins:0};shrineDay={};rep={};skills={};parcels=[];claimed=new Set();known=new Set();bag=[];wonders={};recipes={};friends={};keeps={};modCache={};
  let sx=0,sy=0;
  out:for(let r=0;r<400;r++)for(let a=0;a<12;a++){const x=Math.cos(a/12*TAU)*r*120,y=Math.sin(a/12*TAU)*r*120,t=terrain(x,y);if(t===3||(t===4&&r>40)){sx=x;sy=y;break out}}
  const ns=nearSettles(sx,sy,3)[0];if(ns)for(const[a,b]of[[110,60],[-110,60],[0,120],[0,-120]])if(terrain(ns.x+a,ns.y+b)>=2){sx=ns.x+a;sy=ns.y+b;break}
  P=newP(sx,sy);home={x:sx,y:sy};origin={x:sx,y:sy};st={hp:100,food:85,water:85,heat:90};inv={};alive=true;fish=null;invDirty=true}
function save(){if(!started)return;try{localStorage.setItem('farholm3:'+realm,JSON.stringify({P:{x:P.x,y:P.y,xp:P.xp,lvl:P.lvl,wep:P.wep,charm:P.charm,bless:P.bless,boons:P.boons,relics:P.relics,effects:P.effects,picks:P.picks},bag,wonders,recipes,friends,keeps,st,inv,clock,home,origin,mods:[...mods],placed,loot,worldStart,daily,
  bestiary,regions,opened:[...opened],cleared:[...cleared],stats,shrineDay,rep,skills,parcels,claimed:[...claimed],known:[...known]}));localStorage.setItem('farholm3:last',realm)}catch(e){}}
function load(){try{const d=JSON.parse(localStorage.getItem('farholm3:'+realm));if(!d)return false;
  seed=hashStr(realm);resetCaches();P=Object.assign(newP(d.P.x,d.P.y),d.P);st=d.st;inv=d.inv;clock=d.clock;home=d.home;origin=d.origin;mods=new Map(d.mods);placed=d.placed;loot=d.loot||[];worldStart=d.worldStart;daily=d.daily;
  bestiary=d.bestiary;regions=d.regions;opened=new Set(d.opened);cleared=new Set(d.cleared);stats=d.stats;shrineDay=d.shrineDay;rep=d.rep||{};skills=d.skills||{};parcels=d.parcels||[];claimed=new Set(d.claimed);known=new Set(d.known);bag=d.bag||[];wonders=d.wonders||{};recipes=d.recipes||{};friends=d.friends||{};keeps=d.keeps||{};alive=true;return true}catch(e){return false}}

function toast(m){const t=$('toast');t.textContent=m;t.style.opacity=1;clearTimeout(toast.h);toast.h=setTimeout(()=>t.style.opacity=0,2600)}
function give(id,n,x,y){inv[id]=(inv[id]||0)+n;invDirty=true;fx.push({x:x??P.x,y:(y??P.y)-18,t:0,txt:'+'+n+' '+ITEMS[id][0],col:'#f4ecd8'})}
function puff(x,y,c,n){for(let i=0;i<n;i++)fx.push({x,y,t:0,c,vx:(Math.random()-.5)*60,vy:-Math.random()*50-10})}
function nearPlaced(k,r){for(const o of placed)if(o.k===k&&Math.hypot(o.x-P.x,o.y-P.y)<r)return o;return null}
function waterNear(){for(let a=0;a<8;a++){const x=P.x+Math.cos(a/8*TAU)*18,y=P.y+Math.sin(a/8*TAU)*18;if(terrain(x,y)<2)return{x,y}}return null}
function phase(){return(clock/DAY)%1}
function darkness(){return clamp(.5-(Math.sin(phase()*TAU)+.35)*2,0,1)}
function today(){return Math.floor(Date.now()/864e5)}
function getDaily(){const D=today();if(daily.day!==D)daily={day:D,jobs:[],dug:false,kills:0};return daily}
function treasure(){const D=today()%100000;for(let i=0;i<10;i++){const a=h2(D,i,410)*TAU,d=450+h2(D,i,411)*900,x=home.x+Math.cos(a)*d,y=home.y+Math.sin(a)*d;if(terrain(x,y)>=2)return{k:'xmark',x,y,h:0}}return null}
function dirTxt(x,y){const dx=x-P.x,dy=y-P.y,d=Math.hypot(dx,dy);if(d<60)return'right here';
  return Math.round(d/8)+' steps '+['E','SE','S','SW','W','NW','N','NE'][Math.round(Math.atan2(dy,dx)/TAU*8+8)%8]}
/* ---------- actions ---------- */
function equip(it,x,y){if(it.t==='relic'){if(P.relics.length<3)P.relics.push(it);else bagAdd(it);recalcMods();toast('Relic: '+it.name+' — '+it.boons.map(boonTxt).join(', '));return}
  const old=it.charm?P.charm:P.wep;if(it.charm)P.charm=it;else P.wep=it;if(old)loot.push({x:x??P.x,y:(y??P.y)+6,it:old});st.hp=Math.min(st.hp,maxHp());invDirty=true;toast('Equipped '+it.name+(it.charm?' — '+it.desc:' — '+it.dmg+' damage'))}
function findActions(){
  if(!alive)return[];
  if(fish)return[{l:fish.ph==='bite'?'Reel in!':'Stop fishing',go:fish.ph==='bite',f:reel}];
  let best=null,bd=26;
  eachNear(P.x,P.y,30,o=>{
    const ok=PICK[o.k]||TREES[o.k]||(o.k==='bush'&&!o.bare)||(o.k==='fire'&&!o.owner)||o.k==='bed'||o.k==='board'||(o.k==='plot'&&clock-o.t>REGROW)||(o.k==='chest'&&!opened.has(o.poi.k))||o.k==='shrine'||o.k==='herb'||o.k==='wonder';
    if(!ok)return;const d=Math.hypot(o.x-P.x,o.y-P.y);if(d<bd){bd=d;best=o}});
  target=best;const a=[];
  let lt=null,ld=22;for(const l of loot){const d=Math.hypot(l.x-P.x,l.y-P.y);if(d<ld){ld=d;lt=l}}
  let tf=null,td=24;for(const s of nearSettles(P.x,P.y,1))if(s.d<260)for(const f of s.folk){const d=Math.hypot(f.x-P.x,f.y-P.y);if(!f.in&&d<td){td=d;tf=f}}
  for(const f of walkers){const d=Math.hypot(f.x-P.x,f.y-P.y);if(d<td){td=d;tf=f}}
  if(tf)a.push({l:'Talk to '+tf.name,f:()=>openTalk(tf)});
  if(lt)a.push({l:'Take '+lt.it.name,f(){loot.splice(loot.indexOf(lt),1);equip(lt.it,lt.x,lt.y)}});
  if(best){const o=best;
    if(PICK[o.k])a.push({l:PICK[o.k][2],f(){give(PICK[o.k][0],PICK[o.k][1]+(Math.random()<(skl('forage')-1)*.06+mod('yield')?1:0),o.x,o.y);sk('forage',1);mods.set(o.key,clock);dirty(o)}});
    else if(o.k==='bush')a.push({l:'Pick berries',f(){give('berry',2+(o.h*2|0)+(Math.random()<(skl('forage')-1)*.06?1:0),o.x,o.y);sk('forage',1);mods.set(o.key,clock);dirty(o)}});
    else if(TREES[o.k])a.push(inv.axe?{l:'Chop',f:()=>chop(o)}:{l:'Shake tree',f:()=>shakeTree(o)});
    else if(o.k==='fire'){if(inv.rawfish)a.push({l:'Cook fish',f(){inv.rawfish--;give('fish',1,o.x,o.y);sk('cook',2);puff(o.x,o.y-8,'#ddd',5)}});
      else if(inv.meat)a.push({l:'Roast meat',f(){inv.meat--;give('steak',1,o.x,o.y);sk('cook',2);puff(o.x,o.y-8,'#ddd',5)}})}
    else if(o.k==='bed')a.push({l:'Sleep',f:sleep});
    else if(o.k==='board')a.push({l:'Jobs & trade',f:()=>$('bJobs').onclick()});
    else if(o.k==='plot')a.push({l:'Harvest',f(){give('berry',4,o.x,o.y);o.t=clock}});
    else if(o.k==='chest')a.push({l:'Open chest',f:()=>openChest(o.poi)});
    else if(o.k==='shrine')a.push({l:'Touch the stone',f:()=>pray(o.poi)});
    else if(o.k==='wonder')a.push({l:wonders[o.poi.k]?'Stand in its shadow':'Approach the wonder',f:()=>touchWonder(o.poi)});
    else if(o.k==='herb')a.push({l:'Pick '+o.hd.name,f(){const h=o.hd,nw=!bag.some(z=>z.t==='herb'&&z.seed===h.seed)&&!recipes['h'+h.seed];bagAdd({t:'herb',seed:h.seed,name:h.name,boons:h.boons,n:1+(Math.random()<mod('yield')?1:0)});recipes['h'+h.seed]=h.name;sk('forage',3);mods.set(o.key,clock);dirty(o);toast(nw?'A plant you have never seen: '+h.name+' — '+boonTxt(h.boons[0])+' when eaten.':'Picked '+h.name+'.')}})}
  const tr=!getDaily().dug&&treasure();
  if(tr&&Math.hypot(tr.x-P.x,tr.y-P.y)<24)a.unshift({l:'Dig here',f(){daily.dug=true;puff(tr.x,tr.y,'#c9a064',10);give('coin',8+(Math.random()*8|0));give(Math.random()<.5?'wood':'fish',3,P.x,P.y-8);
    if(Math.random()<.3)give('lantern',1,P.x,P.y-16);if(Math.random()<.35)dropLoot(tr.x,tr.y,lvlAt(tr.x,tr.y));if(Math.random()<.15)gainRelic((Math.random()*2e9)|0,lvlAt(tr.x,tr.y)+1,'Buried with it');toast('Treasure! A new one is buried tomorrow.');save()}});
  const w=waterNear();
  if(w&&a.length<2){if(inv.rod)a.push({l:'Fish',f:()=>startFish(w)});if(a.length<2)a.push({l:'Drink',f(){st.water=Math.min(100,st.water+35);puff(P.x,P.y-10,'#9fd3ea',5);toast('Cool, clear water.')}})}
  return a.slice(0,2)}
function openChest(p){if(p.type==='lair'&&!cleared.has(p.k)){toast('Sealed until its keeper falls.');return}
  if(mobs.some(m=>Math.hypot(m.x-p.x,m.y-p.y)<110&&m.sp.beh!=='skittish')){toast('Not while it is guarded!');return}
  const L=lvlAt(p.x,p.y);opened.add(p.k);stats.ruins++;give('coin',10+L*5+(Math.random()*8|0),p.x,p.y);give(['wood','bone','hide','fiber'][Math.random()*4|0],4,p.x,p.y-8);
  dropLoot(p.x,p.y+12,L+1);if(p.type==='lair')dropLoot(p.x,p.y+14,L+2);if(p.type==='lair'||h2(p.cx,p.cy,570)<.45)gainRelic(hi(p.cx,p.cy,571),L+1,'In the chest');puff(p.x,p.y-6,'#e8c14a',12);toast(p.type==='lair'?'The hoard of '+p.name+' is yours.':'You loot the ruins of '+p.name+'.');save()}
function pray(p){const D=today();if(shrineDay[p.k]===D){toast('The stone is quiet. Return tomorrow.');return}shrineDay[p.k]=D;const b=BLESS[h2(p.cx+D,p.cy,560)*BLESS.length|0];
  P.bless={k:b[0],n:b[1],until:clock+DAY};puff(p.x,p.y-14,'#7ae0d0',14);toast('Blessing of '+b[1]+': for a day, '+b[2]+'.');save()}
function shakeTree(o){P.swing=.3;hit={key:o.key,t:.3};const n=shaken.get(o.key)||0;
  if(n>=2){toast('Nothing more falls. An axe would help.');return}
  shaken.set(o.key,n+1);give('branch',1,o.x,o.y-10);puff(o.x,o.y-18,'#6c9a55',4)}
function chop(o){P.swing=.3;hit={key:o.key,t:.3};puff(o.x,o.y-8,'#b07a3f',4);
  o.hp=(o.hp||4)-1;if(o.hp<=0){sk('wood',3);give('wood',3+Math.floor((skl('wood')-1)/3)+(Math.random()<mod('yield')?1:0),o.x,o.y);give('branch',1,o.x,o.y-10);mods.set(o.key,-1);dirty(o)}}
function sleep(){if(darkness()<.3&&phase()<.45){toast('Too bright to sleep. Come back at dusk.');return}
  if(mobs.some(m=>m.aggro&&Math.hypot(m.x-P.x,m.y-P.y)<140)){toast('You cannot sleep with danger this close.');return}
  clock=(Math.floor(clock/DAY)+1)*DAY+DAY*.02;st.hp=Math.min(maxHp(),st.hp+40);st.food=Math.max(5,st.food-15);st.water=Math.max(5,st.water-15);st.heat=90;
  home={x:P.x,y:P.y};objCache.clear();mobs=mobs.filter(m=>m.boss);toast('You wake at dawn, rested.');save()}
function startFish(w){fish={ph:'wait',t:1.2+Math.random()*3.5,x:w.x+(w.x-P.x)*.8,y:w.y+(w.y-P.y)*.8,m:0,dir:1,z:.3+Math.random()*.4}}
function reel(){if(fish.ph==='bite'){if(Math.abs(fish.m-fish.z)<.13+(skl('fish')-1)*.01+mod('fish')*.06){sk('fish',4);give('rawfish',Math.random()<(skl('fish')-1)*.05+mod('fish')*.3?2:1);toast('A good catch!')}else toast('It slipped the hook.')}fish=null}
function eat(id){const it=ITEMS[id];if(!it[2]||!inv[id])return;inv[id]--;st.food=Math.min(100,st.food+it[2]*(id==='fish'||id==='steak'?1+(skl('cook')-1)*.05:1));st.water=Math.min(100,st.water+it[3]);
  if(id==='rawfish'||id==='meat'){st.hp=Math.max(1,st.hp-6);toast('Raw… cook it at a fire next time.')}invDirty=true}
function craft(r){
  for(const k in r.need)if((inv[k]||0)<r.need[k])return;
  if(r.bench&&!nearPlaced('bench',70))return;
  if(r.temper){if(!P.wep){toast('You hold no weapon to temper.');return}const nd=r.need;modal('craft',false);temper(()=>{for(const k in nd)inv[k]-=nd[k]});return}
  let px=P.x+P.fx*20,py=P.y+P.fy*20;
  if(r.snap){px=Math.floor(px/16)*16+8;py=Math.floor(py/16)*16+8;if(placed.some(o=>o.x===px&&o.y===py)){toast('Something is already there.');return}
    let blocked=false;eachNear(px,py,12,o=>{if(SOLID[o.k]&&o.k!=='wall'&&Math.hypot(o.x-px,o.y-py)<10)blocked=true});if(blocked){toast('Clear that spot first.');return}}
  if(r.place&&terrain(px,py)<2){toast('Not in the water.');return}
  const keep=r.place&&Math.random()<(skl('build')-1)*.05;if(!keep)for(const k in r.need)inv[k]-=r.need[k];else toast('Deft work: materials saved.');if(r.place)sk('build',2);
  const sd=(Math.random()*2e9)|0;
  if(r.wep!==undefined)equip(genWeapon(sd,r.tier+1,r.wep));
  else if(r.roll==='w')equip(genWeapon(sd,lvlAt(P.x,P.y)+1));
  else if(r.roll==='c')equip(genCharm(sd,lvlAt(P.x,P.y)+1));
  else if(r.tool){inv[r.id]=1;toast(r.name+' made.')}
  else{placed.push({k:r.id,x:px,y:py,key:'p'+Date.now(),t:clock,h:Math.random()});if(r.id==='bed')home={x:px,y:py};puff(px,py,'#e8dcb8',8);toast(r.name+' placed.')}
  invDirty=true;renderRecipes();save()}

/* ---------- update ---------- */
function update(dt){
  clock+=dt;age=(Date.now()-worldStart)/864e5+clock/DAY*.5;dkNow=darkness();
  const here=hereT=terrain(P.x,P.y),temp=curT=T.t;nearFire=fires.some(f=>Math.hypot(f.x-P.x,f.y-P.y)<50);
  rain=here===8?0:clamp((vn(clock/95,3.3,900)-.6)/.12,0,1)*clamp((clock-DAY*.5)/60,0,1);
  fires=placed.filter(o=>o.k==='fire');for(const s of nearSettles(P.x,P.y,1))if(s.d<800)for(const o of settleObjs(s))if(o.k==='fire')fires.push(o);
  updFolk(dt);
  let mx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),my=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0);
  if(joy&&joy.m>8){mx=joy.dx/joy.m;my=joy.dy/joy.m}
  const ml=Math.hypot(mx,my);
  if(ml>0&&alive){mx/=ml;my/=ml;if(P.atk<=0){P.fx=mx;P.fy=my}if(fish)fish=null;
    const sp=(here===1?36:64)*(1+mod('spd'))*(1+cv('swift')*.06)*(blessed('swift')?1.25:1)*(P.slow>0?.6:1)*dt;
    const ok=(x,y)=>{if(terrain(x,y)===0)return false;let b=true;eachNear(x,y,14,o=>{const r=SOLID[o.k];if(r&&Math.hypot(o.x-x,o.y-y)<r+4)b=false});return b};
    if(ok(P.x+mx*sp,P.y))P.x+=mx*sp;if(ok(P.x,P.y+my*sp))P.y+=my*sp;P.walk+=dt*9;
  }else P.walk=0;
  for(const k of['swing','atk','acd','iv','slow'])P[k]=Math.max(0,P[k]-dt);
  hit.t=Math.max(0,hit.t-dt);shake=Math.max(0,shake-dt);
  if(atkHeld||keys.Space||keys.KeyF)attack();
  if(fish){fish.t-=dt;if(fish.ph==='wait'&&fish.t<=0){fish.ph='bite';fish.t=3.5;fish.m=0;fish.dir=1}
    else if(fish.ph==='bite'){fish.m+=fish.dir*dt*1.35;if(fish.m>1){fish.m=1;fish.dir=-1}if(fish.m<0){fish.m=0;fish.dir=1}if(fish.t<=0){toast('The fish got away.');fish=null}}}
  if(alive){
    const fire=nearPlaced('fire',46),roof=nearPlaced('shelter',16)||nearPlaced('floor',11);
    st.food=Math.max(0,st.food-.15/(1+mod('hunger'))*dt);st.water=Math.max(0,st.water-(here===8?.32:.2)*(season===1?1.25:1)/(1+mod('thirst'))*dt);
    let dh=1.5+clamp((temp-.45)*7,-3.5,2)-dkNow*2.4-(roof?0:rain*2.6)+(fire?8:0)+(roof?1.5:0)+(season===3?-1.2:season===1?.6:0);
    if(dh<0)dh*=blessed('warm')?0:(1-cv('warm')*.25)*(1-Math.min(.9,mod('cold')));
    st.heat=clamp(st.heat+dh*dt,0,100);
    if(P.burn>0){P.burn-=dt;st.hp-=2*dt}if(P.poison>0){P.poison-=dt;st.hp-=1.5*dt}
    const bad=(st.food<=0)+(st.water<=0)+(st.heat<=0);
    if(bad)st.hp-=bad*2*dt;else if(st.food>30&&st.water>30)st.hp=Math.min(maxHp(),st.hp+(.6+mod('regen')+cv('regen')*.3+(blessed('hale')?1.5:0))*dt);
    if(st.hp<=0){alive=false;fish=null;toast('You collapse… and wake back at camp.');
      setTimeout(()=>{P.x=home.x;P.y=home.y;P.burn=P.poison=0;st={hp:maxHp()*.6,food:60,water:60,heat:80};mobs=[];proj=[];alive=true;save()},2400)}
  }
  tick-=dt;if(tick<=0){tick=.5;poiTick();recalcMods();
    while(P.xp>=xpNeed(P.lvl)){P.xp-=xpNeed(P.lvl);P.lvl++;P.picks++;toast('Level '+P.lvl+'! Choose a boon.')}
    const sn=Math.floor(age/3)%4;if(sn!==season){season=sn;chunks.clear();toast(SEASONS[sn]+' has come.')}
    const rg=region(P.x,P.y);if(rg.k!==curRegion.k){curRegion=rg;if(!regions[rg.k]){regions[rg.k]=1;if(Object.keys(regions).length>1)toast('Discovered: '+rg.name)}}
    const cs=nearSettles(P.x,P.y,1)[0],ins=cs&&cs.d<130;if(ins&&curSettle!==cs){curSettle=cs;{const ev=eventFor(cs);toast(cs.full+', a '+CTYPE[cs.type].t+'. '+(ev.k==='quiet'?'You are '+TIERS[tier(cs)]+' here.':ev.txt))}}else if(!ins&&(!cs||cs.d>220))curSettle=null;
    const nd=Math.floor(clock/DAY);if(dkNow>.3&&moonDay!==nd){moonDay=nd;if(bloodMoon())toast('The moon rises red. They will come in numbers tonight.')}}
  spawner(dt);updateMobs(dt);
  for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t+=dt;if(f.c){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=110*dt}else f.y-=14*dt;if(f.t>(f.c?.6:1.1))fx.splice(i,1)}
}

/* ---------- UI ---------- */
function gauge(id,v,c){$(id).style.background=`conic-gradient(${c} ${clamp(v,0,100)*3.6}deg,#e2d8bd 0)`}
let uiT=0;
function ui(dt){
  uiT-=dt;
  if(uiT<=0){uiT=.25;
    gauge('gH',st.hp/maxHp()*100,P.poison>0?'#7ab03a':'#d0453f');gauge('gF',st.food,'#e39a3c');gauge('gW',st.water,'#3f93c4');gauge('gT',st.heat,'#d9643a');
    const p=phase(),hr=(6+p*24)%24,hh=hr|0,mm=((hr-hh)*6|0)*10,here=terrain(P.x,P.y);
    $('bBoon').style.display=P.picks>0?'':'none';
    $('clock').innerHTML=`${SEASONS[season]} · Day ${Math.floor(clock/DAY)+1} · ${String(hh).padStart(2,'0')}:${String(mm).padStart(2,'0')}${bloodMoon()&&dkNow>.3?' · <span style="color:#b0402a">red moon</span>':''}<br>${curRegion.name||''}<br>${NAMES[here]}${rain>.3?(curT<.26?' · snow':' · rain'):''}<br>${title()} · Lv ${P.lvl} · threat ${lvlAt(P.x,P.y)}`;
    acts=findActions();const sig=acts.map(a=>a.l).join('|');
    if(sig!==actSig){actSig=sig;const el=$('ctx');el.innerHTML='';acts.forEach((a,i)=>{const b=document.createElement('button');b.textContent=a.l;if(i===0||a.go)b.className='go';
      b.onpointerdown=e=>{e.stopPropagation();doAct(i)};el.appendChild(b)})}
  }
  if(invDirty){invDirty=false;const el=$('inv');el.innerHTML='';
    const chip=(html,cls,fn)=>{const c=document.createElement('div');c.className='chip '+(cls||'');c.innerHTML=html;if(fn)c.onpointerdown=e=>{e.stopPropagation();fn()};el.appendChild(c)};
    const w=P.wep||FIST;chip(`<b style="background:#c9c4ba"></b>${wepName(w)} · ${w.dmg}`,'gear',()=>$('bJour').onclick());
    if(P.charm)chip(`<b style="background:#7ae0d0"></b>${P.charm.name}`,'gear',()=>$('bJour').onclick());
    for(const id in ITEMS){if(!inv[id])continue;const it=ITEMS[id];chip(`<b style="background:${it[1]}"></b>${it[0]}${id==='axe'||id==='rod'?'':' '+inv[id]}${it[2]?' · eat':''}`,it[2]?'eat':'',it[2]?()=>eat(id):null)}}
}
function doAct(i){acts=findActions();if(acts[i]){acts[i].f();invDirty=true;uiT=0}}
function renderRecipes(){const el=$('recs');el.innerHTML='';const nb=!!nearPlaced('bench',70);
  for(const r of RECIPES){let ok=true;const need=Object.entries(r.need).map(([k,n])=>{const h=inv[k]||0;if(h<n)ok=false;return`<span class="${h<n?'no':''}">${ITEMS[k][0]} ${h}/${n}</span>`}).join(' · ');
    if(r.bench&&!nb)ok=false;if(r.tool&&inv[r.id])ok=false;
    const d=document.createElement('div');d.className='rec';d.innerHTML=`<div><b>${r.name}</b><small>${r.d}</small><span class="need">${need}${r.bench?` · <span class="${nb?'':'no'}">near workbench</span>`:''}</span></div>`;
    const b=document.createElement('button');b.textContent=r.tool&&inv[r.id]?'Owned':'Make';b.disabled=!ok;b.onclick=()=>craft(r);d.appendChild(b);el.appendChild(d)}}
function renderJobs(){const el=$('jobl'),d=getDaily(),tr=treasure(),ns=nearSettles(P.x,P.y,1)[0],near=ns&&ns.d<140?ns:null;
  el.innerHTML=`<p style="margin:0 0 8px"><b>${pname} the ${title()}</b> · ${realm} · world day ${Math.floor(age)+1}</p>
   <div class="rec"><div><b>Buried treasure</b><small>${d.dug?'Found today. A new one is buried tomorrow.':tr?'Look for the red X: '+dirTxt(tr.x,tr.y)+'.':'None today.'}</small></div></div>`;
  const add=(html,label,can,fn)=>{const r=document.createElement('div');r.className='rec';r.innerHTML=html;if(label){const b=document.createElement('button');b.textContent=label;b.disabled=!can;b.onclick=fn;r.appendChild(b)}el.appendChild(r)};
  const bd=d.jobs.includes('cull');add(`<div><b>Bounty: cull 6 creatures</b><small>Pays 15 coins. Keeps the roads safe.</small><span class="need ${(d.kills||0)<6?'no':''}">${Math.min(6,d.kills||0)}/6 today</span></div>`,bd?'Done':'Claim',!bd&&(d.kills||0)>=6,()=>{d.jobs.push('cull');give('coin',15);save();renderJobs()});
  for(const p of parcels)add(`<div><b>Parcel for ${p.toName}</b><small>From ${p.from} · ${dirTxt(p.x,p.y)} · pays ${p.pay} coins. Hand it to anyone there.</small></div>`);
  el.insertAdjacentHTML('beforeend',`<h2 style="margin-top:14px">${near?'Notice board: '+near.full:'Notice board'}</h2>${near?'':'<p style="margin:0">Visit a community to see who needs what. Talk to people to take work.</p>'}`);
  if(near)near.folk.forEach((f,i)=>{const t=taskFor(near,i);add(`<div><b>${f.name}, ${ROLE[f.role].t.toLowerCase()}</b><small>${t.txt}${t.pay?' · '+t.pay+' coins':''} · ${t.done?'done today':t.prog}</small></div>`)})}
function renderJournal(){const w=P.wep||FIST,el=$('jourl'),keys=Object.keys(bestiary);
  let h=`<div class="rec"><div><b>Level ${P.lvl}</b><small>${P.xp}/${xpNeed(P.lvl)} experience · ${Math.round(st.hp)}/${maxHp()} health</small></div></div>
  <div class="rec"><div><b>${wepName(w)}</b><small>${w.dmg} damage · ${w.rng?'ranged':'reach '+w.range} · ${(1/w.cd).toFixed(1)} swings/s${w.fx?' · '+w.fx:''}</small></div></div>
  <div class="rec"><div><b>${P.charm?P.charm.name:'No charm'}</b><small>${P.charm?P.charm.desc:'Stitch one from hides, or find one.'}</small></div></div>
  ${blessed(P.bless?.k)?`<div class="rec"><div><b>Blessing of ${P.bless.n}</b><small>${Math.ceil((P.bless.until-clock)/60)} minutes left</small></div></div>`:''}
  <div class="rec"><div><b>Discoveries</b><small>${Object.keys(wonders).length} wonders · ${Object.keys(recipes).filter(k=>k[0]==='h'&&!k.includes('+')).length} plants · ${Object.keys(recipes).filter(k=>k.includes('+')).length} recipes · ${P.relics.length+bag.filter(z=>z.t==='relic').length} relics · ${keys.length} kinds of creature · ${Object.keys(regions).length} regions · ${stats.ruins} hoards looted · ${stats.bosses} lair keepers slain · ${stats.kills} creatures felled</small></div></div>
  ${Object.values(wonders).length?'<div class="rec"><div><b>Wonders seen</b><small>'+Object.values(wonders).join('<br>')+'</small></div></div>':''}
  <h2 style="margin-top:14px">Ways of life</h2>${Object.keys(SKN).map(k=>`<div class="rec"><div><b>${SKN[k][0]} ${skl(k)}</b><small>${SKP[k]} · ${Math.round(skills[k]||0)}/${20*skl(k)**2}</small></div></div>`).join('')}
  <h2 style="margin-top:14px">Communities</h2>${Object.keys(rep).filter(k=>rep[k]>=1).map(k=>{const[cx,cy]=k.split(',').map(Number),s=settle(cx,cy);return s?`<div class="rec"><div><b>${s.full}</b><small>${CTYPE[s.type].t} · you are ${TIERS[tier(s)]} · standing ${Math.floor(rep[k])}</small></div></div>`:''}).join('')||'<p style="margin:0">No one knows you yet. Work, trade and gifts change that.</p>'}
  <h2 style="margin-top:14px">Bestiary</h2>${keys.length?'':'<p style="margin:0">Nothing recorded yet. Every region has its own creatures.</p>'}`;
  for(const k of keys.slice(-40).reverse()){const sp=species(+k),g=sp.spr||(sp.spr=genMob(sp));
    h+=`<div class="rec"><img src="${g.f[0].toDataURL()}" style="width:${g.w*3}px;height:${g.h*3}px;image-rendering:pixelated;flex:none"><div><b>${sp.name}</b><small>${BEHTXT[sp.beh]}${sp.el?' '+ELEM[sp.el].n+'-touched.':''} Felled: ${bestiary[k]}</small></div></div>`}
  el.innerHTML=h}
function drawMap(){const c=$('mapc'),g=c.getContext('2d'),N=100,step=56,im=g.createImageData(N,N);
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const t=terrain(P.x+(i-N/2)*step,P.y+(j-N/2)*step),p=(j*N+i)*4,co=COL[t];im.data[p]=co[0];im.data[p+1]=co[1];im.data[p+2]=co[2];im.data[p+3]=255}
  const t=document.createElement('canvas');t.width=t.height=N;t.getContext('2d').putImageData(im,0,0);g.imageSmoothingEnabled=false;g.drawImage(t,0,0,300,300);
  const M=(x,y)=>[Math.round(150+(x-P.x)/step*3),Math.round(150+(y-P.y)/step*3)];
  const sq=(x,y,col,r)=>{const[mx,my]=M(x,y);g.fillStyle='#23302b';g.fillRect(mx-r-1,my-r-1,r*2+2,r*2+2);g.fillStyle=col;g.fillRect(mx-r,my-r,r*2,r*2)};
  for(const v of nearSettles(P.x,P.y,4))sq(v.x,v.y,'#c0935a',3);
  for(const p of nearPois(P.x,P.y,3))if(p.d<520||known.has(p.k)||opened.has(p.k)||cleared.has(p.k)||shrineDay[p.k])sq(p.x,p.y,p.type==='shrine'?'#7ae0d0':p.type==='lair'?(cleared.has(p.k)?'#777':'#c060e0'):(opened.has(p.k)?'#777':'#e8eef2'),2);
  const tr=!getDaily().dug&&treasure();if(tr){const[mx,my]=M(tr.x,tr.y);g.fillStyle='#b0402a';for(let i=-4;i<=4;i++){g.fillRect(mx+i-1,my+i-1,3,3);g.fillRect(mx+i-1,my-i-1,3,3)}}
  for(const o of placed)if(o.k==='flag')sq(o.x,o.y,'#d9643a',2);
  sq(home.x,home.y,'#f4ecd8',3);sq(P.x,P.y,'#fff',2);
  const la=(-P.y/LAT*90),lo=P.x/LAT*90;
  $('mapt').textContent=`${curRegion.name} · ${Math.abs(la).toFixed(2)}°${la>=0?'N':'S'}, ${Math.abs(lo).toFixed(2)}°${lo>=0?'E':'W'}. Cream = home, brown = camps, white = ruins, purple = lairs, teal = standing stones, red X = today's treasure. Grey = already cleared.`}
function modal(id,on){$(id).classList.toggle('on',on);keys={};joy=null;atkHeld=false}
const PANELS={craft:['bCraft','xCraft',renderRecipes],map:['bMap','xMap',drawMap],jobs:['bJobs','xJobs',renderJobs],pack:['bPack','xPack',renderPack],talk:['bTalkX','xTalk',()=>{}],jour:['bJour','xJour',renderJournal]};
for(const id in PANELS){const[b,x,fn]=PANELS[id];$(b).onclick=()=>{fn();modal(id,true)};$(x).onclick=()=>modal(id,false)}
$('bRemove').onclick=()=>{let b=-1,bd=28;placed.forEach((o,i)=>{const d=Math.hypot(o.x-P.x,o.y-P.y);if(d<bd){bd=d;b=i}});if(b<0){toast('Nothing of yours close by.');return}
  const o=placed.splice(b,1)[0];if(ITEMS[o.k])inv[o.k]=(inv[o.k]||0)+1;invDirty=true;renderRecipes();toast('Removed.');save()};
const REALMS=['Australia','New Zealand','United States','Canada','United Kingdom','Ireland','France','Germany','Spain','Italy','Netherlands','Sweden','Norway','Poland','Ukraine','Brazil','Mexico','Argentina','India','Japan','South Korea','Indonesia','Philippines','South Africa','Nigeria','Egypt','Turkey','Everywhere else'];
const sel=$('realm');for(const r of REALMS){const o=document.createElement('option');o.textContent=r;sel.appendChild(o)}
let hasSave=false;function pickRealm(){realm=sel.value;hasSave=!!localStorage.getItem('farholm3:'+realm);$('bPlay').textContent=hasSave?'Continue':'Begin';$('bNew').style.display=hasSave?'':'none';if(!started)newWorld()}
$('pname').value=localStorage.getItem('farholm:name')||'';sel.value=localStorage.getItem('farholm3:last')||REALMS[0];sel.onchange=pickRealm;
function begin(fresh){pname=($('pname').value||'Wanderer').trim().slice(0,14);localStorage.setItem('farholm:name',pname);if(fresh||!load())newWorld();started=true;invDirty=true;age=(Date.now()-worldStart)/864e5+clock/DAY*.5;season=Math.floor(age/3)%4;chunks.clear();objCache.clear();recalcMods();curRegion=region(P.x,P.y);regions[curRegion.k]=1;modal('title',false);toast(hasSave&&!fresh?'Welcome back, '+pname+'.':'Talk to the people here. Fish, build, trade, hunt: live how you like.')}
$('bPlay').onclick=()=>begin(false);$('bNew').onclick=()=>{if(confirm('Start over in this realm? Your progress here will be lost.'))begin(true)};

/* ---------- input ---------- */
addEventListener('keydown',e=>{if(!started)return;keys[e.code]=true;if(e.code==='Space'&&!document.querySelector('.modal.on'))e.preventDefault();
  if(!started||document.querySelector('.modal.on')){if(e.code==='Escape')for(const id in PANELS)modal(id,false);return}
  if(e.code==='KeyE')doAct(0);else if(e.code==='KeyQ')doAct(1);else if(e.code==='KeyC')$('bCraft').onclick();else if(e.code==='KeyM')$('bMap').onclick();else if(e.code==='KeyJ')$('bJobs').onclick();else if(e.code==='KeyB')$('bJour').onclick()});
addEventListener('keyup',e=>keys[e.code]=false);
screen.addEventListener('pointerdown',e=>{joy={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0,m:0};screen.setPointerCapture(e.pointerId)});
screen.addEventListener('pointermove',e=>{if(joy&&e.pointerId===joy.id){joy.dx=e.clientX-joy.x;joy.dy=e.clientY-joy.y;joy.m=Math.hypot(joy.dx,joy.dy)}});
const up=e=>{if(joy&&e.pointerId===joy.id)joy=null};screen.addEventListener('pointerup',up);screen.addEventListener('pointercancel',up);
const bs=$('bStrike');bs.onpointerdown=e=>{e.stopPropagation();atkHeld=true;bs.setPointerCapture(e.pointerId)};bs.onpointerup=bs.onpointercancel=()=>atkHeld=false;
addEventListener('resize',resize);resize();
document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});setInterval(save,10000);

/* ---------- loop ---------- */
pickRealm();
let last=performance.now();
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;
  if(started&&!document.querySelector('.modal.on'))update(dt);
  draw(now/1000);if(started)ui(dt);
  requestAnimationFrame(frame)}
requestAnimationFrame(frame);
