'use strict';
/* folk: communities, villagers with jobs and routines, talk, trade, tasks, reputation, skills, roads, travellers */
const CTYPE={
 fishing:{t:'fishing village',sfx:[' Landing',' Cove',' Nets'],roles:['fisher','trader','fisher','guard','cook','fisher','builder','guard'],sells:['rawfish','fish'],wants:['wood','hide'],line:'We live by the water and what it gives.'},
 timber:{t:'timber camp',sfx:[' Mill',' Stand',' Hollow'],roles:['woodcutter','trader','woodcutter','guard','builder','cook','woodcutter','guard'],sells:['wood','branch'],wants:['fish','stone'],line:'Good timber here. Mind the falling ones.'},
 farming:{t:'farmstead',sfx:[' Fields',' Stead',' Green'],roles:['farmer','trader','farmer','cook','guard','farmer','builder','guard'],sells:['berry','fiber','flowerbed'],wants:['bone','wood'],line:'Soil is kind to those who are patient.'},
 mining:{t:'quarry hold',sfx:[' Hold',' Quarry',' Deep'],roles:['miner','smith','miner','guard','trader','cook','miner','guard'],sells:['stone'],wants:['steak','wood'],line:'Stone remembers. We only borrow it.'},
 herding:{t:'herders\' camp',sfx:[' Run',' Pastures',' Camp'],roles:['herder','hunter','trader','guard','cook','herder','hunter','guard'],sells:['hide','meat'],wants:['fiber','fish'],line:'The grass decides where we go.'},
 caravan:{t:'caravan rest',sfx:[' Rest',' Wells',' Crossing'],roles:['trader','trader','guard','cook','smith','guard','trader','hunter'],sells:['lantern','fiber'],wants:['berry','fish'],line:'Everything passes through here eventually.'},
 ice:{t:'frost watch',sfx:[' Watch',' Hearth',' Drift'],roles:['hunter','cook','hunter','guard','trader','smith','hunter','guard'],sells:['hide','bone'],wants:['wood','berry'],line:'Keep your fire fed and your door shut.'},
 market:{t:'market town',sfx:[' Market',' Cross',' Fair'],roles:['trader','smith','trader','guard','cook','trader','builder','guard'],sells:['lantern','flowerbed','fish','wood'],wants:['hide','bone','steak'],line:'Buy, sell, stay a while.'}};
const ROLE={
 elder:{t:'Elder',hat:'#e8dcb8',l:['I have watched this place grow from one fire.','Trouble in the old places worries me.']},
 fisher:{t:'Fisher',hat:'#3d6b8a',l:['Bite is good today.','Patience. Then more patience.']},
 woodcutter:{t:'Woodcutter',hat:'#5a7a3a',l:['Another one down.','Always more to cut.']},
 farmer:{t:'Farmer',hat:'#c9a64a',l:['Rain would be welcome.','Coming up nicely, these.']},
 miner:{t:'Quarrier',hat:'#6b665e',l:['Hard rock today.','My back says stop.']},
 hunter:{t:'Hunter',hat:'#5a4030',l:['Tracks, heading north.','Quiet. Too quiet.']},
 herder:{t:'Herder',hat:'#a8773f',l:['The herd is restless.','Good grass past the ridge.']},
 guard:{t:'Guard',hat:'#8a2f2f',l:['All quiet.','Stay inside the lantern light at night.']},
 trader:{t:'Trader',hat:'#7a4a8a',l:['Fair prices, always.','What are you carrying?']},
 smith:{t:'Smith',hat:'#2a2a2a',l:['Bring me bone and I will bring you an edge.','Mind the sparks.']},
 cook:{t:'Cook',hat:'#f4f4f4',l:['Stew is nearly there.','Never eat it raw.']},
 builder:{t:'Builder',hat:'#d9843a',l:['One more house before the cold.','Hold that beam.']}};
const BASE={branch:1,stone:1,fiber:1,wood:2,berry:1,rawfish:3,fish:5,meat:3,steak:6,bone:2,hide:3,lantern:10,flowerbed:6};
const LOT=i=>BASE[i]<=1?3:1;
const SKN={fish:['Fishing','Fisher'],wood:['Woodcutting','Woodcutter'],forage:['Foraging','Forager'],hunt:['Hunting','Hunter'],build:['Building','Builder'],cook:['Cooking','Cook'],trade:['Trading','Merchant']};
const SKP={fish:'wider bite window, chance of a double catch',wood:'more wood per tree',forage:'chance of extra finds',hunt:'more damage',build:'chance to keep materials',cook:'cooked food fills more',trade:'better prices everywhere'};
const TIERS=['a stranger','known','a friend','kin'];
let rep={},skills={},parcels=[],claimed=new Set(),known=new Set(),pname='Wanderer',walkers=[],curSettle=null,pairs=[],pairT=0,talkF=null;
const roadCache=new Map();
const skl=k=>Math.floor(Math.sqrt((skills[k]||0)/20))+1;
function sk(k,n){const a=skl(k);skills[k]=(skills[k]||0)+n;if(skl(k)>a)toast(SKN[k][0]+' rose to level '+skl(k)+'.')}
function title(){let b='',bv=2;for(const k in SKN){const l=skl(k);if(l>bv){bv=l;b=SKN[k][1]}}return b||'Wanderer'}
const tier=s=>{const r=rep[s.k]||0;return r>=70?3:r>=30?2:r>=10?1:0};
function addRep(s,n){const a=tier(s);rep[s.k]=(rep[s.k]||0)+n;if(tier(s)>a)toast('In '+s.full+' you are now '+TIERS[tier(s)]+'.')}

function ensureFolk(s){const C=CTYPE[s.type],want=Math.min(9,2+Math.floor(s.n/3));
  const era=Math.floor(age/9);
  while(s.folk.length<want){const i=s.folk.length,role=i?C.roles[(i-1+(h2(s.cx+i,s.cy,360+era)<.25?era:0))%C.roles.length]:'elder',moved=i&&h2(s.cx+i,s.cy,370+era)<.15?era*7:0;
    s.folk.push({tr:TRK[h2(s.cx+i,s.cy,380+moved)*TRK.length|0],like:LIKES[h2(s.cx+i,s.cy,381+moved)*LIKES.length|0],pal:(i+1+(h2(s.cx,s.cy+i,382)*3|0))%want,i,s,role,name:nameOf(s.cx,s.cy,330+i*5+moved),x:s.x+10+i*6,y:s.y+14,tx:s.x,ty:s.y+14,w:Math.random()*2+.1,walk:0,fx:0,fy:1,st:0,say:'',act:'',swing:0,cd:0,mode:'',in:false,hold:0,
      coat:`hsl(${(((s.hue+h2(s.cx,s.cy,340+i)*40-20)|0)+360)%360},45%,${45+(i%3)*6}%)`,hat:ROLE[role].hat})}}
function retarget(f){const s=f.s,o=s.objs,R=(a,b)=>a+Math.random()*(b-a),ring=(r0,r1)=>{const a=Math.random()*TAU,r=R(r0,r1);return[s.x+Math.cos(a)*r,s.y+Math.sin(a)*r*.7]};
  f.act='';f.goIn=false;let p,q;
  if(f.mode==='night'&&f.role!=='guard'){const hs=o.filter(z=>z.k==='tent'||z.k==='hut'||z.k==='house'),h=hs[f.i%(hs.length||1)];if(h){p=[h.x,h.y+5];f.goIn=true}}
  else if(f.mode==='eve'&&f.role!=='guard'){const a=f.i/s.folk.length*TAU;p=[s.x+Math.cos(a)*24,s.y+Math.sin(a)*13+3]}
  else{const at=k=>{const z=o.filter(v=>v.k===k);return z.length?z[Math.random()*z.length|0]:null};
    switch(f.role){
      case'fisher':if(s.water){p=[s.water.lx+R(-14,14),s.water.ly+R(-6,6)];f.act='fish'}break;
      case'woodcutter':case'miner':p=ring(104,128);f.act='chop';break;
      case'farmer':q=at('garden');if(q){p=[q.x+R(-8,8),q.y+9];f.act='tend'}break;
      case'hunter':case'herder':p=ring(110,190);break;
      case'guard':p=ring(62,90);break;
      case'trader':q=at('stall')||at('board');if(q)p=[q.x+R(-6,6),q.y+8];break;
      case'smith':q=at('woodpile');if(q){p=[q.x+R(-4,4),q.y+8];f.act='chop'}break;
      case'cook':p=[s.x+R(-12,12),s.y+10];f.act='tend';break;
      case'builder':q=o[o.length-1];p=[q.x+R(-12,12),q.y+9];f.act='chop';break}
    if(!p){q=o[Math.random()*o.length|0];p=[q.x+R(-15,15),q.y+10+R(0,8)]}}
  if(!p||terrain(p[0],p[1])<2){p=[s.x+R(-20,20),s.y+14];f.act='';f.goIn=false}
  f.tx=p[0];f.ty=p[1]}
function chatter(f){if(f.st>0||Math.random()>.3||Math.hypot(f.x-P.x,f.y-P.y)>110)return;const t=f.s?tier(f.s):0;
  f.say=bloodMoon()&&dkNow>.5?'That moon… stay close.':rain>.3&&Math.random()<.5?'This weather…':f.mode==='night'?'Good night.':f.mode==='eve'&&Math.random()<.5?'Come, sit by the fire.':
    t>=2&&Math.random()<.4?'Good to see you, '+pname+'.':ROLE[f.role].l[Math.random()*2|0];f.st=3.2}
function updFolk(dt){const mode0=dkNow>.62?'night':dkNow>.25?'eve':'day';
  for(const s of nearSettles(P.x,P.y,1)){if(s.d>640)continue;settleObjs(s);if(!s.objs.length)continue;const mode=mode0==='day'&&eventFor(s).k==='festival'?'eve':mode0;
    let threat=null;for(const m of mobs)if(!m.hidden&&m.sp.beh!=='skittish'&&Math.hypot(m.x-s.x,m.y-s.y)<190){threat=m;break}
    for(const f of s.folk){if(f.st>0)f.st-=dt;f.swing=Math.max(0,f.swing-dt);f.cd-=dt;
      if(f.mode!==mode){f.mode=mode;if(mode!=='night')f.in=false;retarget(f);f.w=0}
      if(f.in)continue;
      if(f.hold>0){f.hold-=dt;f.walk=0;continue}
      if(f.role==='guard'&&threat){const dx=threat.x-f.x,dy=threat.y-f.y,d=Math.hypot(dx,dy)||1;f.fx=dx/d;f.fy=dy/d;
        if(d>threat.rad+10){f.x+=f.fx*46*dt;f.y+=f.fy*46*dt;f.walk+=dt*9}else if(f.cd<=0){f.cd=.7;f.swing=.2;f.walk=0;hitMob(threat,5+threat.L*3,FIST,dx,dy)}
        if(f.st<=0&&Math.random()<.01){f.say='To arms!';f.st=2}continue}
      if(f.w>0){f.w-=dt;f.walk=0;
        if(f.act==='chop'&&f.swing<=0&&Math.random()<dt*1.3)f.swing=.2;
        if(f.act==='fish'&&s.water){const dx=s.water.x-f.x;f.fx=dx>0?1:-1;f.fy=.3}
        if(f.w<=0){retarget(f);chatter(f)}}
      else{const dx=f.tx-f.x,dy=f.ty-f.y,d=Math.hypot(dx,dy);
        if(d<2){f.w=f.mode==='day'?(f.act?5+Math.random()*7:1+Math.random()*4):3+Math.random()*4;if(f.goIn)f.in=true}
        else if(terrain(f.x+dx/d*4,f.y+dy/d*4)<2){f.tx=s.x;f.ty=s.y+14;f.act=''}
        else{f.fx=dx/d;f.fy=dy/d;f.x+=f.fx*26*dt;f.y+=f.fy*26*dt;f.walk+=dt*8}}}}
  // roads and travellers
  pairT-=dt;if(pairT<=0){pairT=2;const ns=nearSettles(P.x,P.y,2);pairs=[];
    for(let a=0;a<ns.length;a++)for(let b=a+1;b<ns.length;b++)if(Math.hypot(ns[a].x-ns[b].x,ns[a].y-ns[b].y)<1500){const r=road(ns[a],ns[b]);if(r.ok)pairs.push(r)}
    if(walkers.length<3&&pairs.length&&dkNow<.4){const r=pairs[Math.random()*pairs.length|0],rev=Math.random()<.5,kind=['Pedlar','Pilgrim','Courier','Drover'][Math.random()*4|0],i0=rev?r.pts.length-1:0;
      walkers.push({road:r,i:i0,dir:rev?-1:1,x:r.pts[i0][0],y:r.pts[i0][1],name:kind+' '+nameOf(Math.random()*1e6|0,3,9),kind,role:'trader',walk:0,fx:0,fy:1,st:0,say:'',swing:0,hold:0,w:0,
        coat:`hsl(${Math.random()*360|0},35%,45%)`,hat:'#4a3a2a',to:rev?r.a:r.b})}}
  for(let i=walkers.length-1;i>=0;i--){const w=walkers[i];if(w.st>0)w.st-=dt;if(w.hold>0){w.hold-=dt;w.walk=0;continue}
    const t=w.road.pts[w.i];if(t&&!t[2]){w.i+=w.dir*2;w.x=t[0];w.y=t[1];continue}if(!t||Math.hypot(w.x-P.x,w.y-P.y)>1000){walkers.splice(i,1);continue}
    const dx=t[0]-w.x,dy=t[1]-w.y,d=Math.hypot(dx,dy);if(d<3)w.i+=w.dir*2;else{w.fx=dx/d;w.fy=dy/d;w.x+=w.fx*28*dt;w.y+=w.fy*28*dt;w.walk+=dt*8}}}
function road(a,b){if(a.k>b.k)[a,b]=[b,a];const k=a.k+'|'+b.k;let r=roadCache.get(k);if(r)return r;
  const dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy),n=Math.floor(L/3),pts=[],sd=hi(a.cx,a.cy,950)&1023;let land=0;
  for(let i=0;i<=n;i++){const t=i/n,o=(vn(i*.03,sd,951)-.5)*90*Math.sin(t*Math.PI),x=a.x+dx*t-dy/L*o,y=a.y+12+dy*t+dx/L*o,ok=terrain(x,y)>=2;if(ok)land++;pts.push([x,y,ok])}
  r={a,b,pts,ok:land/n>.72};roadCache.set(k,r);return r}

/* ---------- talk, tasks, trade ---------- */
function taskFor(s,i){const f=s.folk[i],D=today()%100000,r=rng(hi(s.cx*9+i,s.cy*5+D,800)),id=s.k+':'+i,d=getDaily();
  const bring=(item,a,b)=>{const q=a+(r()*b|0);return{id,txt:`Bring ${q} ${ITEMS[item][0].toLowerCase()}`,prog:`you have ${Math.min(q,inv[item]||0)}/${q}`,ok:(inv[item]||0)>=q,pay:Math.round(q*BASE[item]*1.6)+3,rep:3,label:'Hand over',fin(){inv[item]-=q}}};
  let t;
  switch(f.role){
    case'fisher':t=bring('rawfish',2,3);break;case'woodcutter':case'builder':t=bring('wood',4,5);break;
    case'farmer':t=bring(r()<.5?'berry':'fiber',5,5);break;case'miner':t=bring('stone',5,4);break;
    case'hunter':case'herder':t=bring(r()<.5?'hide':'meat',2,3);break;case'cook':t=bring(r()<.5?'meat':'rawfish',2,3);break;case'smith':t=bring('bone',2,3);break;
    case'trader':{const o=nearSettles(s.x,s.y,3).find(z=>z!==s);
      if(o)t={id,txt:`Carry a parcel to ${o.full}, ${dirTxt(o.x,o.y)}`,prog:'paid on delivery',ok:true,pay:0,rep:1,label:'Take parcel',fin(){parcels.push({from:s.full,to:o.k,toName:o.full,x:o.x,y:o.y,pay:8+Math.round(Math.hypot(o.x-s.x,o.y-s.y)/90)})}};
      else t=bring('fiber',5,4);break}
    case'elder':{const p=nearPois(s.x,s.y,1).find(z=>z.type!=='shrine'&&!claimed.has(z.k));
      if(p){const dn=p.type==='ruin'?opened.has(p.k):cleared.has(p.k);known.add(p.k);
        t={id:'c'+p.k,perm:1,txt:(p.type==='ruin'?`Recover what lies in the ruins of ${p.name}`:`End the keeper of the ${p.name} lair`)+`, ${dirTxt(p.x,p.y)}`,prog:dn?'it is done':'not yet done',ok:dn,pay:30+lvlAt(p.x,p.y)*10,rep:12,label:'Report',fin(){claimed.add(p.k)}}}}
  }
  if(!t){const q=4+(r()*4|0);t={id,txt:`Fell ${q} creatures today`,prog:`${Math.min(q,d.kills||0)}/${q}`,ok:(d.kills||0)>=q,pay:q*3,rep:4,label:'Report'}}
  t.done=!t.perm&&d.jobs.includes(t.id);return t}
function price(item,s,buy){const C=s?CTYPE[s.type]:null,t=s?tier(s):0,tl=skl('trade')-1;let m=1;if(C){if(C.sells.includes(item))m=.7;if(C.wants.includes(item))m=1.8;const ev=eventFor(s);if(ev.it===item)m*=ev.k==='shortage'?2.4:.5}
  return buy?Math.max(1,Math.ceil(BASE[item]*LOT(item)*1.6*m*(1-t*.07-Math.min(.2,tl*.02)))):Math.max(1,Math.round(BASE[item]*LOT(item)*.6*m*(1+t*.07+tl*.02+mod('sell'))))}
const TRAITS={cheerful:['Ha! ',''],gruff:['Hm. ',''],curious:['Oh? ',' Tell me of the road sometime.'],shy:['Um… ',''],boastful:['',' Nobody does it better than me.'],superstitious:['',' Touch wood.'],dreamy:['Mm… ',' I dreamt of the sea again.'],practical:['',' Now, back to work.'],weary:['*sigh* ',''],kind:['',' Have you eaten?']},TRK=Object.keys(TRAITS);
const LIKES=['berry','fish','steak','flowerbed','rawfish','meat','hide','bone','wood','stone'];
const GOSSIP=['burnt the stew again','snores through the wall','owes me three coins','swears there is a light in the old stones','caught a fish as long as an arm','has been talking to the standing stone','sings while working','lost a boot in the mud','is building something in secret','has not slept since the red moon','keeps a strange pet','wants to see the world'];
const SLINE=['Everything is growing. Good season to plant.','Hot days. The water runs low.','The leaves are turning. Stock up.','Winter. Keep your fire fed.'];
const fkey=f=>f.s.k+':'+f.name;
function greet(f){const s=f.s,t=tier(s),fr=friends[fkey(f)]||0,hr=(6+phase()*24)%24,who=fr>=4||t>=2?pname:t?'traveller':'stranger',T=TRAITS[f.tr],ev=eventFor(s),o=s.folk[f.pal]||f,pool=[CTYPE[s.type].line,ROLE[f.role].l[0],ROLE[f.role].l[1],SLINE[season]];
  if(ev.k!=='quiet')pool.push(ev.txt,ev.txt);
  if(o!==f){pool.push(o.name+' '+GOSSIP[Math.random()*GOSSIP.length|0]+'.');pool.push('Have you met '+o.name+'? Our '+ROLE[o.role].t.toLowerCase()+'.')}
  pool.push('Mind the '+regionSpecies(s.x+300,s.y,terrain(s.x,s.y),Math.random()*3|0).name.toLowerCase()+'s out past the fields.');
  const os=nearSettles(s.x,s.y,2).find(z=>z!==s);if(os&&o!==f)pool.push(o.name+' talks of leaving for '+os.full+'.');
  if(stats.bosses)pool.push('They talk about you. The one who ends lair keepers.');
  const wn=Object.values(wonders);if(wn.length)pool.push('You have truly seen '+wn[Math.random()*wn.length|0]+'?');
  if(title()!=='Wanderer')pool.push('They say you are quite the '+title().toLowerCase()+'.');
  if(fr>=8)pool.push('I am glad you came to this place, '+pname+'.');
  return T[0]+(hr<11?'Morning':hr<17?'Good day':hr<21?'Evening':'Late to be out')+', '+who+'. '+pool[Math.random()*pool.length|0]+T[1]}
function rumour(s){const p=nearPois(s.x,s.y,2).find(z=>!known.has(z.k));
  if(p){known.add(p.k);return(p.type==='ruin'?'Old walls stand ':p.type==='lair'?'Something foul dens ':'A standing stone hums ')+dirTxt(p.x,p.y)+' of where you stand. We call it '+p.name+'. I have marked your map.'}
  const o=nearSettles(s.x,s.y,2).find(z=>z!==s);if(o)return o.full+' lies '+dirTxt(o.x,o.y)+'. A '+CTYPE[o.type].t+'. They pay well for '+CTYPE[o.type].wants.map(i=>ITEMS[i][0].toLowerCase()).join(' and ')+'.';
  return'Nothing I have not told you already.'}
function openTalk(f){talkF=f;f.hold=10;f.walk=0;renderTalk();modal('talk',true)}
function renderTalk(msg,tab){const f=talkF,s=f.s,el=$('talkl'),d=getDaily();el.innerHTML='';
  const add=(html,label,can,fn,img)=>{const r=document.createElement('div');r.className='rec';r.innerHTML=(img?`<img src="${img}" style="width:33px;height:33px;image-rendering:pixelated;flex:none">`:'')+html;if(label){const b=document.createElement('button');b.textContent=label;b.disabled=!can;b.onclick=fn;r.appendChild(b)}el.appendChild(r)};
  $('talkh').textContent=s?f.name+' · '+ROLE[f.role].t:f.name;
  if(tab==='trade'){tradeRows(add,s,f);add('<div></div>','Back',true,()=>renderTalk());return}
  if(!s){add(`<div><b>“${msg||['Long road, good company.','The roads are busier every week.','Watch the ruins after dark.'][Math.random()*3|0]}”</b><small>On the road to ${f.to.full}, a ${CTYPE[f.to.type].t}.</small></div>`);
    if(f.kind==='Pedlar')add('<div><b>Trade</b><small>A little of everything, at road prices.</small></div>','Trade',true,()=>renderTalk(0,'trade'));return}
  const C=CTYPE[s.type];
  add(`<div><b>“${msg||greet(f)}”</b><small>${s.full}, a ${C.t} of ${s.folk.length}. You are ${TIERS[tier(s)]} here.</small></div>`);
  for(const p of parcels.filter(p=>p.to===s.k))add(`<div><b>Parcel from ${p.from}</b><small>Pays ${p.pay} coins</small></div>`,'Deliver',true,()=>{parcels.splice(parcels.indexOf(p),1);give('coin',p.pay);addRep(s,5);sk('trade',8);save();renderTalk('From '+p.from+'! We have waited on this. Thank you.')});
  const t=taskFor(s,f.i);
  add(`<div><b>Work: ${t.txt}</b><small>${t.pay?'Pays '+t.pay+' coins · ':''}${t.done?'done for today':t.prog}</small></div>`,t.done?'Done':t.label,!t.done&&t.ok,()=>{if(t.fin)t.fin();if(!t.perm)d.jobs.push(t.id);if(t.pay)give('coin',t.pay);addRep(s,t.rep);friends[fkey(f)]=(friends[fkey(f)]||0)+2;sk('trade',3);invDirty=true;save();renderTalk(t.label==='Take parcel'?'Careful with it. They will pay you there.':'That is a real help. Thank you, '+pname+'.')});
  const fk=fkey(f),fr=friends[fk]||0,gid='g'+fk,need=i=>LOT(i),gi=(inv[f.like]||0)>=need(f.like)?f.like:['steak','fish','flowerbed','berry'].find(i=>(inv[i]||0)>=need(i)),fest=eventFor(s).k==='festival';
  add(`<div><b>Give a gift</b><small>${fr>=1?'Loves '+ITEMS[f.like][0].toLowerCase()+'. ':''}${d.jobs.includes(gid)?'Already given today.':gi?'Offer '+need(gi)+' '+ITEMS[gi][0].toLowerCase()+'.':'Food or flowers are always welcome.'}</small></div>`,'Give',!!gi&&!d.jobs.includes(gid),()=>{const lv=gi===f.like;inv[gi]-=need(gi);d.jobs.push(gid);addRep(s,(lv?5:2)*(fest?2:1));friends[fk]=fr+(lv?3:1);invDirty=true;save();renderTalk(lv?'How did you know? I treasure these.':'For me? You are kind. I will remember it.')});
  add(`<div><b>${fr>=12?'Close friend':fr>=4?'Friend':'Acquaintance'}</b><small>${cap(f.tr)}. ${fr>=12&&!keeps[fk]?'Has something for you.':'Work and gifts bring you closer.'}</small></div>`,fr>=12&&!keeps[fk]?'Accept':null,true,()=>{keeps[fk]=1;gainRelic(hi(s.cx+f.i,s.cy,1500),lvlAt(s.x,s.y)+2,'A keepsake from '+f.name);save();renderTalk('It was my mother\'s. It should travel.')});
  add('<div><b>News</b><small>'+[0,1,2,3].map(j=>(j?j+' day'+(j>1?'s':'')+' ago: ':'Today: ')+eventFor(s,Math.floor(age)-j).txt).join('<br>')+'</small></div>');
  add('<div><b>Ask around</b><small>News, places, who pays for what.</small></div>','Ask',true,()=>renderTalk(rumour(s)));
  add(`<div><b>Trade</b><small>They sell ${C.sells.map(i=>ITEMS[i][0].toLowerCase()).join(', ')}. They pay well for ${C.wants.map(i=>ITEMS[i][0].toLowerCase()).join(', ')}.</small></div>`,'Trade',true,()=>renderTalk(0,'trade'))}
function tradeRows(add,s,f){const d=getDaily(),D=today()%100000,coins=()=>inv.coin||0,again=()=>{invDirty=true;renderTalk(0,'trade')};
  add(`<div><b>You have ${coins()} coins</b><small>${s?'Prices improve as '+s.full+' comes to trust you.':'Road prices.'}</small></div>`);
  for(const id of s?CTYPE[s.type].sells:['lantern','fish','wood','fiber']){const n=LOT(id),c=price(id,s,true);
    add(`<div><b>Buy ${n} ${ITEMS[id][0].toLowerCase()}</b><small>${c} coins</small></div>`,'Buy',coins()>=c,()=>{inv.coin-=c;give(id,n);sk('trade',1);if(s)addRep(s,.2);again()})}
  if(s){const L=lvlAt(s.x,s.y)+1;
    if(s.folk.some(z=>z.role==='smith'))for(let j=0;j<2;j++){const w=genWeapon(hi(s.cx+D,s.cy,900+j),L),c=Math.round(14*1.45**w.tier),wid='w'+s.k+j;if(d.jobs.includes(wid))continue;
      add(`<div><b>${w.name}</b><small>${w.dmg} damage · ${w.rng?'ranged':'reach '+w.range} · ${c} coins</small></div>`,'Buy',coins()>=c,()=>{inv.coin-=c;d.jobs.push(wid);equip(w);sk('trade',2);again()})}
    if(eventFor(s).k==='visitor'&&!d.jobs.includes('v'+s.k)){const rl=genRelic(hi(s.cx-D,s.cy,920),L+1),c=45+L*15;add(`<div><b>${rl.name}</b><small>${rl.boons.map(boonTxt).join(' · ')} · ${c} coins · from the relic-seller</small></div>`,'Buy',coins()>=c,()=>{inv.coin-=c;d.jobs.push('v'+s.k);gainRelic(rl.seed,L+1,'Bought');again()},relicIcon(rl))}
    if(P.wep&&s.folk.some(z=>z.role==='smith')){const c=12*((P.wep.lvl||0)+1);add(`<div><b>Temper ${wepName(P.wep)}</b><small>Choose one of three new properties · ${c} coins</small></div>`,'Temper',coins()>=c,()=>{modal('talk',false);temper(()=>inv.coin-=c)})}
    if(s.type==='caravan'||s.type==='market'){const ch=genCharm(hi(s.cx+D,s.cy,910),L),c=30+ch.t*25,cid='ch'+s.k;
      if(!d.jobs.includes(cid))add(`<div><b>${ch.name}</b><small>${ch.desc} · ${c} coins</small></div>`,'Buy',coins()>=c,()=>{inv.coin-=c;d.jobs.push(cid);equip(ch);sk('trade',2);again()})}}
  for(const id in BASE){const n=LOT(id);if((inv[id]||0)<n)continue;const c=price(id,s,false),want=s&&CTYPE[s.type].wants.includes(id);
    add(`<div><b>Sell ${n} ${ITEMS[id][0].toLowerCase()}</b><small>${c} coins${want?' · wanted here':''} · you have ${inv[id]}</small></div>`,'Sell',true,()=>{inv[id]-=n;give('coin',c);sk('trade',1);if(s)addRep(s,want?.4:.1);again()})}}
