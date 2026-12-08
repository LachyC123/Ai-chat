'use strict';
/* life: procedural creatures, gear, combat */
const SHAPE_N=['ooze','stalker','weaver','drifter','scuttler','wyrm','wing','hulk'];
const ELEM=[{n:''},{n:'Ember',hue:14,c:'#ff8a3a'},{n:'Frost',hue:195,c:'#aee8ff'},{n:'Venom',hue:95,c:'#b4f05a'},{n:'Storm',hue:255,c:'#d9c8ff'},{n:'Stone',hue:35,c:'#e8dcc0',sat:12},{n:'Shadow',hue:275,c:'#c08aff',dark:1}];
const BEH=['skittish','chaser','charger','spitter','ambusher','swarm','territorial'];
const BEHTXT={skittish:'Timid. Runs from you.',chaser:'Hunts on sight.',charger:'Winds up, then charges.',spitter:'Keeps its distance and spits.',ambusher:'Lies buried until you are close.',swarm:'Weak alone. Never alone.',territorial:'Peaceful unless struck.'};
const ELMODS=['Giant','Swift','Splitting','Regenerating','Armoured','Vampiric'];
const speciesCache=new Map();
function species(sd){let s=speciesCache.get(sd);if(s)return s;const r=rng(sd);
  const shape=r()*8|0,el=r()<.42?0:1+(r()*6|0),E=ELEM[el];
  s={seed:sd,shape,el,hw:4+(r()*5|0),beh:BEH[r()*7|0],pat:r()*4|0,eyes:1+(r()*4|0),horn:r()*4|0,teeth:r()<.5,
    hue:E.hue??(r()*360|0),sat:E.sat??(35+(r()*35|0)),lit:E.dark?26:42+(r()*16|0),fly:shape===3||shape===6};
  if(shape===5)s.hw=Math.min(s.hw,5);
  s.hh=Math.min(18,[s.hw+1,s.hw*2+3,s.hw+2,s.hw*2,s.hw+3,s.hw*2+4,s.hw+2,s.hw*2+2][shape]);
  let root='';const n=1+(r()*2|0);for(let i=0;i<n;i++)root+=SYL[r()*SYL.length|0];
  const adj=el?E.n:s.horn?['Horned','Antlered','Spined'][s.horn-1]:['Pale','Striped','Spotted','Wild'][s.pat];
  s.name=adj+' '+root[0].toUpperCase()+root.slice(1)+SHAPE_N[shape];
  s.hp=8+s.hw*s.hh*.22;s.dmg=3+s.hw*.7;s.spd=[26,40,44,34,38,36,52,28][shape];
  if(s.beh==='swarm'){s.hp*=.45;s.spd*=1.2}if(el===5){s.hp*=1.8;s.spd*=.75}if(el===4)s.spd*=1.25;
  speciesCache.set(sd,s);return s}
const el2=(x,y,cx,cy,rx,ry)=>{const d=((x-cx)/rx)**2+((y-cy)/ry)**2;return d<.7?1:d<1?.5:0};
const SHP=[
 (x,y)=>Math.max(el2(x,y,0,.6,1,.42),y>.8&&x<.9?1:0),
 (x,y)=>Math.max(el2(x,y,0,.2,.55,.2),el2(x,y,0,.56,.66,.24),y>.7&&x>.12&&x<.5?1:0,y>.4&&y<.68&&x>.62&&x<.88?1:0),
 (x,y)=>Math.max(el2(x,y,0,.48,.5,.4),x>.4&&(Math.abs(y-.5-(x-.4)*.75)<.09||Math.abs(y-.5+(x-.4)*.75)<.09||Math.abs(y-.75-(x-.4)*.3)<.07)?1:0),
 (x,y,px)=>Math.max(el2(x,y,0,.32,.9,.32),y>.5&&px%2===0?(y<.78?1:.5):0),
 (x,y,px,py)=>Math.max(el2(x,y,0,.5,.78,.5),x>.7&&py%3===1&&y>.2&&y<.85?1:0),
 (x,y)=>Math.max(el2(x,y,0,.14,.75,.15),x<.42?1:x<.6?.4:0),
 (x,y)=>Math.max(el2(x,y,0,.5,.32,.45),x>.2&&y>.22+x*.1&&y<.8-x*.55?1:0),
 (x,y)=>Math.max(el2(x,y,0,.17,.38,.17),y>.24&&y<.74&&x<.94?1:0,y>=.74&&x>.28&&x<.8?1:0)];
const EYEY=[.5,.2,.45,.3,.3,.1,.4,.16];
function genMob(s,stone){const r=rng(s.seed^0x9e3779),hw=s.hw,h=s.hh,W=hw*2,PAD=4,H=h+PAD,g=[],f=SHP[s.shape];
  for(let y=0;y<H;y++)g.push(new Uint8Array(W));
  for(let y=0;y<h;y++)for(let x=0;x<hw;x++){const xn=(x+.5)/hw,yn=(y+.5)/h,p=f(xn,yn,x,y);
    if(p>=1||r()<p){let v=1;if(yn>.72)v=2;if(s.pat===0&&xn<.5&&yn>.4&&yn<.85)v=3;else if(s.pat===1&&y%3===0)v=2;else if(s.pat===2&&r()<.16)v=2;
      g[y+PAD][hw+x]=g[y+PAD][hw-1-x]=v}}
  const top=x=>{for(let y=0;y<H;y++)if(g[y][x])return y;return-1};
  for(let x=0;x<W;x++){const t=top(x);if(t>=0&&g[t][x]===1)g[t][x]=3}
  const put=(x,y,v)=>{if(y>=0&&y<H&&x>=0&&x<W)g[y][x]=v},pair=(o,y,v)=>{put(hw+o,y,v);put(hw-1-o,y,v)};
  const ey=clamp(Math.round(EYEY[s.shape]*h),1,h-3)+PAD;
  if(s.eyes===1){put(hw-1,ey,4);put(hw,ey,5)}else if(s.eyes===2)pair(Math.min(1,hw-1),ey,4);
  else if(s.eyes===3){pair(2,ey,4);pair(0,ey-1,4)}else{pair(2,ey,4);pair(0,ey+1,4)}
  if(s.teeth)for(let o=0;o<2;o++)if(g[ey+2]&&g[ey+2][hw+o])pair(o,ey+2,6);
  const t1=top(Math.min(W-1,hw+1));
  if(s.horn===1&&t1>1){pair(1,t1-1,6);pair(1,t1-2,6)}
  else if(s.horn===2&&t1>2){pair(1,t1-1,6);pair(2,t1-2,6);pair(3,t1-3,6)}
  else if(s.horn===3)for(let x=0;x<W;x+=2){const t=top(x);if(t>0)put(x,t-1,6)}
  const E=ELEM[s.el],pal=[0,`hsl(${s.hue},${s.sat}%,${s.lit}%)`,`hsl(${s.hue},${s.sat}%,${s.lit-13}%)`,`hsl(${s.hue},${Math.max(0,s.sat-6)}%,${s.lit+15}%)`,E.c||'#fff','#111','#efe8d8'];if(stone){pal[1]='#8c887f';pal[2]='#6f6b63';pal[3]='#b3aea3';pal[4]='#55524c';pal[5]='#55524c';pal[6]='#b3aea3'}
  const mk=(bob,white)=>{const c=document.createElement('canvas');c.width=W+2;c.height=H+3;const q=c.getContext('2d');
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=g[y][x];if(!v)continue;q.fillStyle=white?'#fff':pal[v];q.fillRect(x+1,y+1+(bob&&y<PAD+h*.7?1:0),1,1)}
    return crisp(c,!white)};
  return{f:[mk(0),mk(1)],fl:mk(0,1),w:W+2,h:H+3}}

/* ---------- gear ---------- */
const WTYPE=[['Club',1,20,.45],['Spear',1,31,.5],['Blade',1.15,23,.34],['Hammer',1.75,23,.8],['Bow',.9,0,.6],['Sling',.65,0,.38]];
const WMAT=['Wooden','Flint','Bone','Bronze','Iron','Steel','Obsidian','Moonsilver','Starmetal'];
const WFX=[['ember',' of Embers'],['frost',' of Frost'],['keen',' of Keenness'],['thirst',' of Thirst'],['swift',' of Haste'],['heavy',' of Weight'],['storm',' of Storms']];
function genWeapon(sd,L,forceType){const r=rng(sd),ty=forceType??(r()*6|0),W=WTYPE[ty],tier=Math.max(0,L+(r()*3|0)-1),q=.88+r()*.27;
  const w={name:(tier<WMAT.length?WMAT[tier]:'Starmetal')+' '+W[0]+(tier>=WMAT.length?' +'+(tier-WMAT.length+1):''),ty,tier,dmg:5*1.3**tier*W[1]*q,range:W[2],cd:W[3],rng:!W[2],fx:''};
  if(forceType===undefined&&r()<.45){const F=WFX[r()*WFX.length|0];w.fx=F[0];w.name+=F[1];if(F[0]==='swift')w.cd*=.78;if(F[0]==='heavy')w.dmg*=1.15}
  w.dmg=Math.round(w.dmg*10)/10;return w}
const CFX=[['vigor','Vigor',t=>`+${12*(t+1)} max health`],['swift','the Hare',t=>`+${6*(t+1)}% speed`],['warm','the Hearth',t=>`${25*(t+1)}% less cold`],['thorns','Thorns',t=>`${3*(t+1)} damage to attackers`],
 ['luck','Fortune',t=>`+${12*(t+1)}% drops`],['regen','Renewal',t=>`+${(.3*(t+1)).toFixed(1)} health/s`],['might','Might',t=>`+${10*(t+1)}% damage`]];
function genCharm(sd,L){const r=rng(sd),i=r()*CFX.length|0,t=clamp(Math.floor(L/2)+(r()<.3?1:0),0,3);
  return{charm:1,name:['Worn','Fine','Ancient','Mythic'][t]+' '+['Charm','Idol','Band','Token'][r()*4|0]+' of '+CFX[i][1],fx:CFX[i][0],t,desc:CFX[i][2](t)}}
const FIST={name:'Bare hands',dmg:2.5,range:16,cd:.4,fx:''};
const cv=(fx)=>P.charm&&P.charm.fx===fx?P.charm.t+1:0;
const blessed=k=>P.bless&&P.bless.k===k&&P.bless.until>clock;
function maxHp(){return 100+(P.lvl-1)*8+cv('vigor')*12+mod('hp')}
function lvlAt(x,y){return Math.floor(Math.hypot(x-origin.x,y-origin.y)/1300)+Math.floor(P.lvl/4)}

/* ---------- creatures ---------- */
let mobs=[],proj=[],loot=[],slash=null,fires=[],spT=0,shake=0,atkHeld=false;
function spawnMob(sp,x,y,L,o){o=o||{};const m={sp,x,y,L,mhp:sp.hp*(1+L*.4),dmg:sp.dmg*(1+L*.28),spd:sp.spd,scale:1,mods:[],st:'idle',t:0,cd:1,hc:0,fl:0,kx:0,ky:0,dx:0,dy:0,wt:0,walk:0,
    aggro:false,burn:0,slow:0,hidden:sp.beh==='ambusher'&&!o.boss,name:'',boss:o.boss||null,guard:o.guard};
  if(o.elite){const md=ELMODS[Math.random()*ELMODS.length|0];m.mods.push(md);m.mhp*=2.5;m.name=md+' '+sp.name}
  if(o.boss){m.scale=sp.hw<6?3:2;m.mhp*=9;m.dmg*=1.5;m.aggro=true;m.mods.push(ELMODS[hi(o.boss.cx,o.boss.cy,530)&3],'Regenerating');
    m.name=o.boss.name+' the '+['Devourer','Unsleeping','Hollow','Elder','Ravenous','Patient'][h2(o.boss.cx,o.boss.cy,531)*6|0]}
  if(m.mods.includes('Giant')&&!o.boss){m.scale=2;m.mhp*=1.5}if(m.mods.includes('Swift'))m.spd*=1.5;
  m.hp=m.mhp;m.rad=sp.hw*.7*m.scale+2;mobs.push(m);return m}
function bloodMoon(){const n=Math.floor(clock/DAY);return n>0&&h2(n,3,777)<.22}
function regionSpecies(x,y,ty,idx){return species(hi(Math.floor(x/1600)*31+ty,Math.floor(y/1600),700+idx))}
function spawner(dt){spT-=dt;if(spT>0)return;spT=1.1;const night=dkNow>.5,bm=bloodMoon()&&night;
  if(mobs.filter(m=>!m.boss&&!m.guard).length>=3+(night?4:0)+(bm?5:0))return;
  const a=Math.random()*TAU,d=Math.max(bw,bh)/2+50+Math.random()*70,x=P.x+Math.cos(a)*d,y=P.y+Math.sin(a)*d,ty=terrain(x,y);
  if(ty<2||Math.hypot(x-home.x,y-home.y)<170)return;
  for(const f of fires)if(Math.hypot(x-f.x,y-f.y)<130)return;
  const sv=nearSettles(x,y,1)[0];if(sv&&sv.d<200&&!(night&&eventFor(sv).k==='raid'&&sv.d>90))return;
  const sp=Math.random()<.15?species(hi(Math.floor(x/1600)*31+ty,Math.floor(y/1600),760+Math.floor(age/5))):regionSpecies(x,y,ty,night&&Math.random()<.4?3:Math.random()*3|0);if(sp.el===6&&!night)return;
  const L=lvlAt(x,y)+(bm?1:0),n=sp.beh==='swarm'?4:1;
  for(let i=0;i<n;i++)spawnMob(sp,x+i*9,y+(i%2)*9,L,Math.random()<(bm?.16:.06)?{elite:1}:null)}
function wallAt(x,y){for(const o of placed)if(o.k==='wall'&&Math.abs(o.x-x)<9&&Math.abs(o.y-y)<9)return true;return false}
function updateMobs(dt){
  for(let i=mobs.length-1;i>=0;i--){const m=mobs[i],sp=m.sp,dx=P.x-m.x,dy=P.y-m.y,d=Math.hypot(dx,dy)||1,ux=dx/d,uy=dy/d;
    if(d>(m.boss?760:640)){if(m.boss)m.boss.woke=false;mobs.splice(i,1);continue}
    m.fl-=dt;m.cd-=dt;m.hc-=dt;m.t-=dt;m.slow-=dt;
    if(m.burn>0){m.burn-=dt;m.hp-=(3+P.lvl)*dt;if(m.hp<=0){killMob(m);continue}}
    if(m.mods.includes('Regenerating'))m.hp=Math.min(m.mhp,m.hp+m.mhp*.025*dt);
    const s=m.spd*(m.slow>0?.5:1),b=sp.beh,ar=dkNow>.5?150:115;let vx=0,vy=0;
    let fear=null;if(!m.boss)for(const f of fires)if(Math.hypot(m.x-f.x,m.y-f.y)<78){fear=f;break}
    const wander=()=>{m.wt-=dt;if(m.wt<=0){m.wt=1.5+Math.random()*3;const a=Math.random()*TAU,go=Math.random()<.7;m.dx=go?Math.cos(a):0;m.dy=go?Math.sin(a):0}vx=m.dx*s*.35;vy=m.dy*s*.35};
    if(fear){const fd=Math.hypot(m.x-fear.x,m.y-fear.y)||1;vx=(m.x-fear.x)/fd*s;vy=(m.y-fear.y)/fd*s}
    else if(m.hidden){if(d<42&&alive){m.hidden=false;m.aggro=true;puff(m.x,m.y-4,'#8a6a45',8)}}
    else if(!alive)wander();
    else if(b==='skittish'){if(d<72){vx=-ux*s*1.3;vy=-uy*s*1.3}else wander()}
    else if(b==='territorial'&&!m.aggro)wander();
    else if(b==='charger'){
      if(m.st==='wind'){if(m.t<=0){m.st='dash';m.t=.5}}
      else if(m.st==='dash'){vx=m.dx*s*4.2;vy=m.dy*s*4.2;if(m.t<=0){m.st='rest';m.t=.9}}
      else if(m.st==='rest'){if(m.t<=0)m.st='idle'}
      else if(d<ar||m.aggro){if(d<100&&m.cd<=0){m.st='wind';m.t=.55;m.dx=ux;m.dy=uy;m.cd=2.4}else{vx=ux*s*.8;vy=uy*s*.8}}else wander()}
    else if(b==='spitter'){
      if(d<175||m.aggro){if(d<62){vx=-ux*s;vy=-uy*s}else if(d>112){vx=ux*s;vy=uy*s}else{vx=-uy*s*.5;vy=ux*s*.5}
        if(m.cd<=0&&d<180){m.cd=m.boss?1.1:2;const ps=sp.el===4?130:92;proj.push({x:m.x,y:m.y-sp.hh*.4,vx:ux*ps,vy:uy*ps,t:2.4,dmg:m.dmg,el:sp.el,c:ELEM[sp.el].c||'#e8dcc0'})}}else wander()}
    else if(d<ar||m.aggro){const k=b==='ambusher'?1.25:1,j=b==='swarm'?Math.sin(clock*7+i*2)*.7:0;vx=(ux-uy*j)*s*k;vy=(uy+ux*j)*s*k;m.aggro=d<ar*2.2}
    else wander();
    vx+=m.kx;vy+=m.ky;const dec=Math.pow(.002,dt);m.kx*=dec;m.ky*=dec;
    const nx=m.x+vx*dt,ny=m.y+vy*dt;
    if((sp.fly||terrain(nx,m.y)>=1)&&!wallAt(nx,m.y))m.x=nx;else m.wt=0;
    if((sp.fly||terrain(m.x,ny)>=1)&&!wallAt(m.x,ny))m.y=ny;else m.wt=0;
    if(Math.abs(vx)+Math.abs(vy)>2)m.walk+=dt*6;
    if(alive&&b!=='skittish'&&!m.hidden&&(m.aggro||b!=='territorial')&&m.hc<=0&&d<m.rad+7){m.hc=.9;hurtPlayer(m.dmg*(m.st==='dash'?1.5:1),sp.el,m)}
  }
  for(let i=proj.length-1;i>=0;i--){const p=proj[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.t-=dt;let dead=p.t<=0;
    if(p.pl){for(const m of mobs)if(!m.hidden&&Math.hypot(m.x-p.x,m.y-m.sp.hh*.4*m.scale-p.y)<m.rad+5){hitMob(m,p.dmg,p.w,p.vx,p.vy);dead=true;break}}
    else if(alive&&Math.hypot(P.x-p.x,P.y-9-p.y)<7){hurtPlayer(p.dmg,p.el);dead=true}
    if(dead)proj.splice(i,1)}
  if(slash){slash.t-=dt;if(slash.t<=0)slash=null}}
function hurtPlayer(d,el,m){if(P.iv>0||!alive)return;d=Math.max(1,Math.round(d));st.hp-=d;P.iv=.6;shake=.25;fx.push({x:P.x,y:P.y-22,t:0,txt:'-'+d,col:'#ff6a5a'});
  if(el===1)P.burn=3;else if(el===2){st.heat=Math.max(0,st.heat-14);P.slow=2}else if(el===3)P.poison=5;
  const th=cv('thorns')*3+mod('thorn');if(th&&m)hitMob(m,th,FIST,0,0);
  if(m&&m.mods.includes('Vampiric'))m.hp=Math.min(m.mhp,m.hp+d*2)}
function pdmg(w){return(1+mod('dmg'))*(1+(skl('hunt')-1)*.03)*w.dmg*(1+(P.lvl-1)*.07)*(1+cv('might')*.1)*(blessed('might')?1.4:1)}
function attack(){if(!alive||P.acd>0||fish||!started)return;const w=P.wep||FIST;P.acd=w.cd/(1+mod('haste'));P.atk=.2;
  let tg=null,bd=w.rng?175:w.range+16;for(const m of mobs){const d=Math.hypot(m.x-P.x,m.y-P.y)-m.rad;if(d<bd&&!m.hidden){bd=d;tg=m}}
  if(tg){const d=Math.hypot(tg.x-P.x,tg.y-P.y)||1;P.fx=(tg.x-P.x)/d;P.fy=(tg.y-P.y)/d}
  if(w.rng)proj.push({x:P.x,y:P.y-9,vx:P.fx*200,vy:P.fy*200,t:.9,dmg:pdmg(w),pl:1,w,c:'#f4ecd8'});
  else{slash={t:.14,fx:P.fx,fy:P.fy,r:w.range};
    for(const m of mobs.slice()){const dx=m.x-P.x,dy=m.y-P.y,d=Math.hypot(dx,dy)||1;if(!m.hidden&&d<w.range+m.rad&&(d<m.rad+10||(dx*P.fx+dy*P.fy)/d>.2))hitMob(m,pdmg(w),w,dx/d,dy/d)}}}
function hitMob(m,d,w,kx,ky){if(m.mods.includes('Armoured'))d*=.6;const crit=Math.random()<(w.fx==='keen'?.3:.06)+mod('crit');if(mod('leech'))st.hp=Math.min(maxHp(),st.hp+d*mod('leech'));if(crit)d*=2;d=Math.max(1,Math.round(d));
  m.hp-=d;m.fl=.12;m.aggro=true;const kl=Math.hypot(kx,ky)||1,kk=(w.fx==='heavy'?190:90)/m.scale;m.kx=kx/kl*kk;m.ky=ky/kl*kk;
  fx.push({x:m.x,y:m.y-m.sp.hh*m.scale-4,t:0,txt:(crit?'!':'')+d,col:crit?'#ffe58a':'#fff'});
  if(w.fx==='ember')m.burn=3;if(w.fx==='frost')m.slow=2.5;if(w.fx==='thirst')st.hp=Math.min(maxHp(),st.hp+d*.15);
  if(w.fx==='storm'&&Math.random()<.35)for(const o of mobs)if(o!==m&&Math.hypot(o.x-m.x,o.y-m.y)<60){o.hp-=d*.5;o.fl=.12;if(o.hp<=0)setTimeout(()=>mobs.includes(o)&&killMob(o))}
  if(m.hp<=0)killMob(m)}
function dropLoot(x,y,L){const sd=(Math.random()*2e9)|0;const q=Math.random();loot.push({x:x+(Math.random()-.5)*14,y:y+(Math.random()-.5)*8,it:q<.5?genWeapon(sd,L):q<.75?genCharm(sd,L):genRelic(sd,L)});if(loot.length>14)loot.shift()}
function killMob(m){const i=mobs.indexOf(m);if(i<0)return;mobs.splice(i,1);const sp=m.sp,elite=m.mods.length>0;
  puff(m.x,m.y-sp.hh*.5,`hsl(${sp.hue},${sp.sat}%,${sp.lit}%)`,m.boss?26:10);
  const lk=(1+cv('luck')*.12+mod('luck'))*(blessed('luck')?2:1);
  if(sp.shape!==0&&sp.shape!==3&&Math.random()<.55*lk)give('meat',1,m.x,m.y);
  if(Math.random()<.35*lk)give('bone',1,m.x,m.y-6);
  if([1,2,6,7].includes(sp.shape)&&Math.random()<.4*lk)give('hide',1,m.x,m.y-12);
  if(Math.random()<.18*lk||elite)give('coin',1+m.L+(elite?3:0),m.x,m.y-18);
  if(m.boss){dropLoot(m.x,m.y,m.L+2);dropLoot(m.x,m.y,m.L+1);cleared.add(m.boss.k);stats.bosses++;toast(m.name+' has fallen. The lair is yours.');shake=.5}
  else if(Math.random()<(elite?.6:.04)*lk)dropLoot(m.x,m.y,m.L+(elite?1:0));
  if(m.mods.includes('Splitting')&&!m.split)for(let k=0;k<2;k++){const c=spawnMob(sp,m.x+(k?8:-8),m.y,Math.max(0,m.L-1));c.split=1;c.aggro=true;c.hp=c.mhp*=.5}
  bestiary[sp.seed]=(bestiary[sp.seed]||0)+1;if(bestiary[sp.seed]===1)toast('New creature recorded: '+sp.name);
  sk('hunt',2+m.L);{const ns=nearSettles(m.x,m.y,1)[0];if(ns&&ns.d<340&&sp.beh!=='skittish')addRep(ns,.5)}
  stats.kills++;getDaily().kills=(daily.kills||0)+1;
  P.xp+=Math.round((4+m.L*3)*(m.boss?6:elite?2.5:1)*(1+mod('xp')));
  while(P.xp>=xpNeed(P.lvl)){P.xp-=xpNeed(P.lvl);P.lvl++;P.picks++;st.hp=maxHp();toast('Level '+P.lvl+'! Choose a boon.')}
  save()}
const xpNeed=l=>Math.round(25*l**1.5);
function poiTick(){for(const p of nearPois(P.x,P.y,1)){if(p.d>190||p.woke)continue;p.woke=true;const L=lvlAt(p.x,p.y),ty=terrain(p.x,p.y);
  if(p.type==='ruin'&&!opened.has(p.k)){const n=2+Math.min(3,L>>1);for(let i=0;i<n;i++){const a=i/n*TAU;spawnMob(regionSpecies(p.x,p.y,ty,i%3),p.x+Math.cos(a)*40,p.y+Math.sin(a)*30,L,{guard:1}).aggro=p.d<120}
    toast('Ruins of '+p.name+'. Something guards them.')}
  else if(p.type==='lair'&&!cleared.has(p.k)){const b=spawnMob(species(hi(p.cx,p.cy,540)),p.x,p.y-10,L+1,{boss:p});toast('A lair. '+b.name+' stirs…')}
  else if(p.type==='shrine')toast('The standing stone of '+p.name+'.')}}
