'use strict';
/* draw: everything is rendered into a small buffer at 1 world unit = 1 pixel, then scaled up with hard edges */
const screen=$('game'),X=screen.getContext('2d'),buf=document.createElement('canvas'),B=buf.getContext('2d');
let ctx=B,DPR=1,cw=0,ch=0,Z=3,bw=0,bh=0,camx=0,camy=0;
const sprC=new Map();
function sprite(key,fn,ol,tm){let s=sprC.get(key);if(s)return s;s=document.createElement('canvas');s.width=s.height=64;
  const old=ctx;ctx=s.getContext('2d',{willReadFrequently:true});ctx.translate(32,50);fn();ctx=old;crisp(s,ol,tm);
  if(sprC.size>3000)sprC.clear();sprC.set(key,s);return s}
function ell(x,y,rx,ry,c){ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill()}
function tri(x,y,w,h,c){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x-w,y);ctx.lineTo(x,y-h);ctx.lineTo(x+w,y);ctx.fill()}
function strokes(n,len,c,lw,spread){ctx.strokeStyle=c;ctx.lineWidth=lw;ctx.lineCap='round';ctx.beginPath();
  for(let i=0;i<n;i++){const a=(i/(n-1||1)-.5)*spread;ctx.moveTo(0,0);ctx.lineTo(Math.sin(a)*len,-Math.cos(a)*len)}ctx.stroke()}
function pxEll(x,y,rx,ry){x=Math.round(x);y=Math.round(y);for(let d=-ry;d<=ry;d++){const w=Math.round(rx*Math.sqrt(1-(d/(ry+.5))**2));B.fillRect(x-w,y+d,w*2,1)}}
const SHW={oak:9,jungle:9,pine:7,spine:7,palm:6,acacia:12,cactus:4,boulder:9,bush:6,fire:8,bench:11,shelter:15,bed:9,tent:11,hut:13,house:17,board:7,woodpile:7,well:7,stall:12,stump:4,stone:3,
  lantern:2,flag:2,rwall:8,shrine:6,den:13,chest:6,rstone:4,spike:3};
const NOOUT={floor:1,door:1,wall:1,garden:1,plot:1,flowerbed:1,stick:1,fiber:1,reed:1,fence:1,bones:1};
const ANIM={fire:[6,9],flag:[4,5],oak:[4,1.5],jungle:[4,1.5],pine:[4,1.5],spine:[4,1.5],palm:[4,1.5],acacia:[4,1.5],xmark:[6,6],reed:[4,1.5],shrine:[4,3]};
function shape(k,o,tm){
  const s=o.s||1,sw=Math.sin(tm*1.3+(o.h||0)*9)*.8;
  switch(k){
  case'oak':case'jungle':{const d=k==='oak'?['#3f7a45','#5a9a54','#7bb866']:['#226b3c','#2f8a4c','#55a860'];ctx.scale(s,s);
    ctx.fillStyle='#6b4a2f';ctx.fillRect(-2,-11,4,12);
    ell(-6+sw,-14,6.5,6,d[0]);ell(6+sw,-14,6.5,6,d[0]);ell(sw,-19,9,8.5,d[1]);ell(-2.5+sw,-21.5,4.5,4,d[2]);break}
  case'pine':case'spine':{ctx.scale(s,s);ctx.fillStyle='#5a4030';ctx.fillRect(-1.5,-7,3,8);
    const a=k==='pine'?'#2f6650':'#3c6f63',b=k==='pine'?'#3d7d60':'#e9f0f2';
    tri(sw*.3,-5,8.5,11,a);tri(sw*.6,-12,7,10,a);tri(sw,-19,5,9,a);tri(sw*.6-1.5,-13.5,3,5,b);tri(sw-1,-21,2.4,5,b);break}
  case'palm':{ctx.scale(s,s);ctx.strokeStyle='#8a6a48';ctx.lineWidth=3;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(4,-12,1+sw,-24);ctx.stroke();ctx.translate(1+sw,-24);
    ctx.strokeStyle='#3f9a58';ctx.lineWidth=3.2;ctx.beginPath();for(let i=0;i<6;i++){const a=i/6*TAU+.3;ctx.moveTo(0,0);ctx.quadraticCurveTo(Math.cos(a)*8,Math.sin(a)*5-5,Math.cos(a)*13,Math.sin(a)*8+1)}ctx.stroke();break}
  case'acacia':{ctx.scale(s,s);ctx.strokeStyle='#6e5234';ctx.lineWidth=2.6;ctx.lineCap='round';ctx.beginPath();
    ctx.moveTo(0,0);ctx.lineTo(0,-9);ctx.lineTo(-7,-17);ctx.moveTo(0,-9);ctx.lineTo(7,-17);ctx.stroke();
    ell(sw,-19,15,5.5,'#7d9a48');ell(-3+sw,-21,9,3,'#9bb85c');break}
  case'cactus':{ctx.scale(s,s);ctx.strokeStyle='#4f9063';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();
    ctx.moveTo(0,-1);ctx.lineTo(0,-16);ctx.moveTo(0,-8);ctx.lineTo(-5,-8);ctx.lineTo(-5,-13);ctx.moveTo(0,-6);ctx.lineTo(5,-6);ctx.lineTo(5,-10);ctx.stroke();break}
  case'boulder':{ctx.scale(s,s);ctx.fillStyle='#8c887f';ctx.beginPath();ctx.moveTo(-9,1);ctx.lineTo(-6,-8);ctx.lineTo(2,-11);ctx.lineTo(9,-5);ctx.lineTo(8,2);ctx.fill();
    ctx.fillStyle='#b3aea3';ctx.beginPath();ctx.moveTo(-6,-8);ctx.lineTo(2,-11);ctx.lineTo(5,-6);ctx.lineTo(-3,-4);ctx.fill();break}
  case'bush':ell(-3,-4,5,4.5,'#4c8a4a');ell(3,-4,5,4.5,'#4c8a4a');ell(0,-6,5,4.5,'#69a85a');
    if(!o.bare){ctx.fillStyle='#d83a50';for(const[a,b]of[[-4,-6],[2,-8],[4,-4],[-1,-3]])ctx.fillRect(a,b,2,2)}break;
  case'stick':ctx.rotate(o.h*3);ctx.strokeStyle='#7a4f27';ctx.lineWidth=2;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-5,0);ctx.lineTo(5,0);ctx.moveTo(1,0);ctx.lineTo(4,-2.5);ctx.stroke();break;
  case'stone':ell(0,0,3.4,2.5,'#8f8b83');ctx.fillStyle='#b9b4aa';ctx.fillRect(-2,-2,3,1);break;
  case'fiber':strokes(5,8,'#b9b24a',1.6,1.5);break;
  case'reed':strokes(4,11,'#6f9a55',1.6,.8+sw*.15);ctx.fillStyle='#7a5a35';ctx.fillRect(-1,-13,2,4);break;
  case'stump':ell(0,0,4,2.6,'#6b4a2f');ell(0,-.8,3.2,1.9,'#c99b66');break;
  case'fire':{ctx.fillStyle='#8f8b83';for(let i=0;i<7;i++){const a=i/7*TAU;ctx.fillRect(Math.round(Math.cos(a)*7)-1,Math.round(Math.sin(a)*3.5)-1,3,2)}
    const f=1+Math.sin(tm*11)*.14+Math.sin(tm*17)*.1;tri(Math.sin(tm*23)*.6,1,5*f,13*f,'#e2582c');tri(.5,1,3.4,9*f,'#f6a53a');tri(0,1,1.8,5*f,'#ffe58a');break}
  case'bench':ctx.fillStyle='#7a5632';ctx.fillRect(-9,-5,2,7);ctx.fillRect(7,-5,2,7);ctx.fillStyle='#c0935a';ctx.fillRect(-11,-8,22,4);ctx.fillStyle='#8f8b83';ctx.fillRect(-6,-10,5,2);break;
  case'shelter':ctx.fillStyle='#6e4c2c';ctx.fillRect(-13,-14,2,16);ctx.fillRect(11,-14,2,16);
    ctx.fillStyle='#a97a45';ctx.beginPath();ctx.moveTo(-16,-12);ctx.lineTo(0,-24);ctx.lineTo(16,-12);ctx.fill();
    ctx.fillStyle='#c9a064';for(let i=-10;i<=10;i+=5)ctx.fillRect(i,-16-(10-Math.abs(i))*.5,1,4);break;
  case'bed':ctx.fillStyle='#b9b24a';ctx.fillRect(-9,-4,18,6);ctx.fillStyle='#e8dcb8';ctx.fillRect(-9,-4,5,6);break;
  case'tent':tri(0,1,11,16,'#d8c9a0');tri(0,1,3.5,8,'#5a4a3a');break;
  case'hut':case'house':{const b=k==='house',rc=['#a8553a','#7a5a3a','#5f7a6a','#8a6a9a'][o.h*4|0],w=b?15:10,hh=b?14:11;
    ctx.fillStyle=b?'#e0d2b0':'#c9a878';ctx.fillRect(-w,-hh+1,w*2,hh);ctx.fillStyle='#6e4c2c';ctx.fillRect(-2,-7,4,8);
    if(b){ctx.fillStyle=o.lit?'#ffd97a':'#8fc0d8';ctx.fillRect(-11,-9,4,4);ctx.fillRect(7,-9,4,4);ctx.fillStyle='#8c887f';ctx.fillRect(7,-27,4,9)}
    ctx.fillStyle=rc;ctx.beginPath();ctx.moveTo(-w-3,-hh+2);ctx.lineTo(0,-hh-(b?15:11));ctx.lineTo(w+3,-hh+2);ctx.fill();break}
  case'board':ctx.fillStyle='#6e4c2c';ctx.fillRect(-6,-12,2,13);ctx.fillRect(4,-12,2,13);ctx.fillStyle='#c0935a';ctx.fillRect(-8,-15,16,9);
    ctx.fillStyle='#f4ecd8';ctx.fillRect(-6,-13,4,5);ctx.fillRect(-1,-13,3,3);ctx.fillStyle='#d9643a';ctx.fillRect(3,-13,3,4);break;
  case'garden':ctx.fillStyle='#8a6a45';ctx.fillRect(-10,-6,20,12);for(let i=-8;i<=6;i+=4)for(let j=-4;j<=2;j+=3){ctx.fillStyle=((i+j+o.h*9|0)%3)?'#5a9a54':'#e2a03c';ctx.fillRect(i,j,2,2)}break;
  case'woodpile':for(const[a,b]of[[-4,0],[0,0],[4,0],[-2,-3],[2,-3]]){ell(a,b,2.2,2,'#7a5632');ctx.fillStyle='#c99b66';ctx.fillRect(a-1,b-1,2,2)}break;
  case'well':ell(0,0,6,3.5,'#8f8b83');ell(0,-.5,4,2.2,'#2b5d86');ctx.fillStyle='#6e4c2c';ctx.fillRect(-6,-13,2,13);ctx.fillRect(4,-13,2,13);tri(0,-12,8,5,'#a8553a');break;
  case'stall':ctx.fillStyle='#6e4c2c';ctx.fillRect(-10,-14,2,15);ctx.fillRect(8,-14,2,15);ctx.fillStyle='#c0935a';ctx.fillRect(-11,-6,22,5);
    for(let i=0;i<6;i++){ctx.fillStyle=i%2?'#f4ecd8':'#d9643a';ctx.fillRect(-12+i*4,-18,4,6)}
    ctx.fillStyle='#c4374a';ctx.fillRect(-6,-8,3,2);ctx.fillStyle='#e2a03c';ctx.fillRect(0,-8,3,2);ctx.fillStyle='#5a9a54';ctx.fillRect(5,-8,3,2);break;
  case'flowerbed':ctx.fillStyle='#8a6a45';ctx.fillRect(-7,-4,14,8);for(let i=0;i<6;i++){ctx.fillStyle=['#f2e27a','#f0a6c0','#fff','#c9a6f0'][(i+o.h*4|0)%4];ctx.fillRect(-6+i*2,-3+(i%2)*3,2,2)}break;
  case'lantern':ctx.fillStyle='#4a3a2a';ctx.fillRect(-1,-14,2,15);ctx.fillStyle='#ffd97a';ctx.fillRect(-2,-18,4,4);ctx.fillStyle='#fff6d0';ctx.fillRect(-1,-17,2,2);break;
  case'floor':ctx.fillStyle='#c9a26a';ctx.fillRect(-8,-8,16,16);ctx.fillStyle='#a8834f';ctx.fillRect(-8,-3,16,1);ctx.fillRect(-8,3,16,1);ctx.fillRect(-2,-8,1,5);ctx.fillRect(3,-2,1,5);break;
  case'door':ctx.fillStyle='#b08a55';ctx.fillRect(-8,-8,16,16);ctx.fillStyle='#6e4c2c';ctx.fillRect(-8,-8,2,16);ctx.fillRect(6,-8,2,16);break;
  case'wall':ctx.fillStyle='#8a6238';ctx.fillRect(-8,0,16,8);ctx.fillStyle='#b98a52';ctx.fillRect(-8,-16,16,16);ctx.fillStyle='#96703f';ctx.fillRect(-8,-9,16,1);ctx.fillRect(0,-16,1,7);ctx.fillRect(-4,-8,1,8);ctx.fillStyle='#6e4c2c';ctx.fillRect(-8,7,16,1);break;
  case'fence':ctx.fillStyle='#8a6238';ctx.fillRect(-7,-8,2,9);ctx.fillRect(5,-8,2,9);ctx.fillStyle='#b98a52';ctx.fillRect(-8,-6,16,2);ctx.fillRect(-8,-2,16,2);break;
  case'plot':ctx.fillStyle='#8a6a45';ctx.fillRect(-7,-6,14,12);for(let i=-5;i<=3;i+=4)for(let j=-4;j<=2;j+=6){ctx.fillStyle='#4c8a4a';ctx.fillRect(i,j,3,3);if(o.rdy){ctx.fillStyle='#d83a50';ctx.fillRect(i+1,j,2,2)}}break;
  case'xmark':{ctx.fillStyle='#b0402a';for(let i=-4;i<=4;i++){ctx.fillRect(i,Math.round(i*.75),2,2);ctx.fillRect(i,Math.round(-i*.75),2,2)}
    ctx.fillStyle='#ffe58a';ctx.fillRect(Math.round(Math.sin(tm*3)*6),-7-Math.round(Math.abs(Math.cos(tm*3))*4),2,2);break}
  case'flag':ctx.fillStyle='#6e4c2c';ctx.fillRect(-1,-22,2,22);ctx.fillStyle='#d9643a';ctx.beginPath();ctx.moveTo(1,-22);ctx.lineTo(11+sw,-18.5);ctx.lineTo(1,-15);ctx.fill();break;
  case'rwall':{const hh=6+(o.h*9|0);ctx.fillStyle='#77736a';ctx.fillRect(-8,-hh+8,16,hh);ctx.fillStyle='#a39e92';ctx.fillRect(-8,-hh,16,8);
    ctx.fillStyle='#8c887f';ctx.fillRect(-8,-hh+4,7,1);ctx.fillRect(1,-hh+2,6,1);ctx.fillStyle='#6f8a5a';if(o.h>.5){ctx.fillRect(-7,-hh,4,2);ctx.fillRect(3,-hh+7,4,2)}break}
  case'chest':ctx.fillStyle='#7a5632';ctx.fillRect(-6,-7,12,8);ctx.fillStyle=o.open?'#2a1f14':'#a8773f';ctx.fillRect(-6,-10,12,4);ctx.fillStyle='#e8c14a';ctx.fillRect(-6,-6,12,1);ctx.fillRect(-1,-7,2,3);
    if(o.open){ctx.fillStyle='#a8773f';ctx.fillRect(-6,-14,12,3)}break;
  case'shrine':{ctx.fillStyle='#8c887f';ctx.beginPath();ctx.moveTo(-5,1);ctx.lineTo(-4,-20);ctx.lineTo(0,-24);ctx.lineTo(4,-20);ctx.lineTo(5,1);ctx.fill();ctx.fillStyle='#b3aea3';ctx.fillRect(-3,-20,2,18);
    ctx.fillStyle=['#7ae0d0','#a8f0e4','#7ae0d0','#4fb8a8'][Math.round(tm*3)%4|0];ctx.fillRect(-1,-16,2,2);ctx.fillRect(-2,-13,4,1);ctx.fillRect(-1,-11,2,5);ctx.fillRect(1,-9,2,1);break}
  case'rstone':ell(0,-2,3.5,4,'#8c887f');ctx.fillStyle='#b3aea3';ctx.fillRect(-2,-5,2,3);break;
  case'den':ell(0,-4,13,10,'#6b665e');ell(0,-2,7,6,'#15110d');ctx.fillStyle='#8c887f';ctx.fillRect(-9,-12,5,2);ctx.fillRect(3,-13,6,2);break;
  case'bones':ctx.fillStyle='#efe8d8';ctx.fillRect(-4,-1,8,1);ctx.fillRect(-5,-2,2,3);ctx.fillRect(3,-2,2,3);ctx.fillRect(-1,-3,1,5);break;
  case'spike':tri(0,1,3,12,'#5a544c');ctx.fillStyle='#efe8d8';ctx.fillRect(-1,-13,2,3);break;
  }}
function person(walk,fx,fy,coat,hat,dead,swing){
  if(dead){ctx.rotate(1.4);ctx.translate(-4,-2)}
  const b=Math.round(Math.abs(Math.sin(walk))*1.6),l=Math.round(Math.sin(walk)*2);
  ctx.fillStyle='#3a3340';ctx.fillRect(-3-(l>0?1:0),-4,2,5-(l>0?1:0));ctx.fillRect(1+(l<0?1:0),-4,2,5-(l<0?1:0));
  ctx.translate(0,-b);
  ctx.fillStyle=coat;ctx.fillRect(-4,-13,8,10);ctx.fillRect(-5,-12,10,7);
  ctx.fillStyle='#f4ecd8';ctx.fillRect(-4,-13,8,2);
  ctx.fillStyle='#f0c9a0';ctx.fillRect(-4,-20,8,7);
  ctx.fillStyle=hat;ctx.fillRect(-6,-20,12,2);ctx.fillRect(-4,-23,8,3);
  ctx.fillStyle='#23302b';const ex=Math.round(fx*1.3);if(fy>-.6){ctx.fillRect(-3+ex,-17,2,2);ctx.fillRect(1+ex,-17,2,2)}
  if(swing>0){ctx.translate(fx>=0?5:-5,-10);ctx.rotate((fx>=0?1:-1)*(1.7-swing*8));ctx.fillStyle='#7a4f27';ctx.fillRect(-1,-10,2,10);ctx.fillStyle='#c9c4ba';ctx.fillRect(-1,-12,5,4)}}
function blit(s,x,y){B.drawImage(s,Math.round(x)-32,Math.round(y)-50)}
function drawPerson(x,y,walk,fx,fy,coat,hat,dead,swing){
  const f=walk?Math.floor(walk/(Math.PI/2))%4:0,fq=Math.round(fx),fyq=fy>0?1:fy<-.6?-1:0,sq=Math.ceil(swing/.07);
  B.globalAlpha=.22;B.fillStyle='#000';pxEll(x,y+1,5,2);B.globalAlpha=1;
  blit(sprite('P'+coat+hat+f+fq+fyq+(dead?1:0)+sq,()=>person(f*Math.PI/2,fq,fyq,coat,hat,dead,sq*.07),true),x,y)}
const labels=[];
function drawObj(o,tm){
  const k=o.k,x=Math.round(o.x),y=Math.round(o.y);
  if(k==='player'){if(P.iv>0&&Math.floor(tm*20)%2)return;return drawPerson(P.x,P.y,P.walk,P.fx,P.fy,'#d9643a','#3b5a52',!alive,Math.max(P.swing,P.atk))}
  if(k==='npc'){const f=o.f;drawPerson(f.x,f.y,f.walk,f.fx,f.fy,f.coat,f.hat,0,f.swing);
    if(f.act==='fish'&&f.w>0&&f.s&&f.s.water){const wx=Math.round(f.x+(f.s.water.x-f.x)*.55),wy=Math.round(f.y+(f.s.water.y-f.y)*.55);B.strokeStyle='#f4ecd8';B.lineWidth=1;B.beginPath();B.moveTo(Math.round(f.x)+.5,Math.round(f.y)-14);B.lineTo(wx+.5,wy);B.stroke();B.fillStyle='#e2582c';B.fillRect(wx-1,wy-1,2,2)}
    if(Math.hypot(f.x-P.x,f.y-P.y)<64)labels.push({x:f.x,y:f.y-27,t:f.name,c:'#fff'});if(f.st>0)labels.push({x:f.x,y:f.y-38,t:f.say,bub:1});return}
  if(k==='tuft'){B.fillStyle='#4a7d48';B.fillRect(x,y-2,1,3);B.fillRect(x-2,y-1,1,2);B.fillRect(x+2,y-1,1,2);return}
  if(k==='flower'){B.fillStyle=['#f2e27a','#f0a6c0','#fff','#c9a6f0'][o.h*4|0];B.fillRect(x,y,2,2);return}
  if(k==='wave'){const a=Math.sin(tm*1.6+o.h*20);if(a>.2){B.fillStyle=a>.7?'#cfe6ee':'#8fbfd4';B.fillRect(x-3,y,3,1);B.fillRect(x,y-1,3,1);B.fillRect(x+3,y,2,1)}return}
  if(k==='mob')return drawMob(o.m,tm);
  if(k==='loot'){const it=o.it,bob=Math.round(Math.sin(tm*4+o.x)*1.5);B.globalAlpha=.22;B.fillStyle='#000';pxEll(x,y+1,4,1);B.globalAlpha=1;
    B.fillStyle='#1d2a26';B.fillRect(x-3,y-9+bob,7,7);B.fillStyle=it.t==='relic'?`hsl(${it.hue},70%,62%)`:it.charm?['#b9b4aa','#7ae0d0','#e8c14a','#f08ad0'][it.t]:['#b98a52','#9a968c','#efe8d8','#d99a4a','#c9c4ba','#e8eef2','#5a4a7a','#c8e8ff','#ffe58a'][Math.min(8,it.tier)];
    if(it.charm||it.t==='relic'){B.fillRect(x-1,y-8+bob,3,5);B.fillRect(x-2,y-7+bob,5,3)}else for(let i=0;i<5;i++)B.fillRect(x-2+i,y-4-i+bob,1,1),B.fillRect(x-1+i,y-4-i+bob,1,1);
    if(Math.floor(tm*3+o.x)%3===0){B.fillStyle='#fff';B.fillRect(x+3,y-10+bob,1,1)}return}
  if(k==='herb'||k==='wonder'){const s=k==='herb'?sprite('H'+o.hd.seed,()=>drawHerb(o.hd),true):sprite('W'+o.poi.k,()=>drawWonder(wonderDef(o.poi)),true);
    B.globalAlpha=.22;B.fillStyle='#000';pxEll(x,y+1,k==='herb'?3:16,k==='herb'?1:5);B.globalAlpha=1;B.drawImage(s,x-32,y-50);return}
  const an=ANIM[k],hq=(o.h||0)*4|0,sq=Math.round(((o.s||1)-.85)/.15);let f=0,ft=0;
  if(an){f=Math.floor(tm*an[1]+(o.h||0)*an[0])%an[0];ft=k==='fire'?f*.13:f/an[0]*TAU/(k==='xmark'?3:k==='shrine'?1:1.3)}
  const rdy=k==='plot'&&clock-o.t>REGROW,lit=k==='house'&&dkNow>.4,open=k==='chest'&&(opened.has(o.poi.k)),fl=(o.bare?1:0)+(rdy?2:0)+(lit?4:0)+(open?8:0);
  const tk=o.ti!==undefined?o.ti+'s'+season:'',s=sprite(k+'|'+hq+sq+f+fl+tk,()=>shape(k,{h:(hq+.5)/4,s:.85+sq*.15,bare:o.bare,rdy,lit,open},ft),!NOOUT[k],tk?tintMul(o.ti,k):null);
  const w=SHW[k];if(w){B.globalAlpha=.22;B.fillStyle='#000';pxEll(x,y+1,Math.round(w*(TREES[k]?o.s:1)),Math.max(1,Math.round(w*.38)));B.globalAlpha=1}
  B.drawImage(s,x-32+(hit.t>0&&hit.key===o.key?(Math.floor(tm*30)%2?1:-1):0),y-50)}
function drawMob(m,tm){const sp=m.sp,g=sp.spr||(sp.spr=genMob(sp)),sc=m.scale,x=Math.round(m.x),y=Math.round(m.y);
  if(m.hidden){B.fillStyle='#6b5438';pxEll(x,y,5,2);B.fillStyle=ELEM[sp.el].c||'#fff';if(Math.floor(tm*1.5+m.x)%4===0){B.fillRect(x-2,y-1,1,1);B.fillRect(x+1,y-1,1,1)}return}
  const lift=sp.fly?5+Math.round(Math.sin(tm*4+m.x)*2):0,w=g.w*sc,h=g.h*sc;
  B.globalAlpha=.22;B.fillStyle='#000';pxEll(x,y+1,Math.round(sp.hw*sc*.9),Math.max(1,Math.round(sp.hw*sc*.3)));B.globalAlpha=1;
  const wind=m.st==='wind'&&Math.floor(tm*14)%2,c=m.fl>0||wind?g.fl:g.f[Math.floor(m.walk)%2];
  if(sp.el===6)B.globalAlpha=.78;
  B.drawImage(c,Math.round(x-w/2),y-h+2*sc-lift,w,h);B.globalAlpha=1;
  if(m.burn>0&&Math.floor(tm*10)%2){B.fillStyle='#ff8a3a';B.fillRect(x-2,y-h-lift,2,2)}
  if(m.hp<m.mhp||m.boss){const bwid=m.boss?40:Math.max(10,sp.hw*2),by=y-h-lift-2;B.fillStyle='#1d2a26';B.fillRect(x-bwid/2-1,by-1,bwid+2,4);B.fillStyle=m.boss?'#c060e0':m.mods.length?'#e8c14a':'#d0453f';B.fillRect(x-bwid/2,by,Math.max(0,Math.round(bwid*m.hp/m.mhp)),2)}
  if(m.name)labels.push({x:m.x,y:m.y-h-lift-7,t:m.name,c:m.boss?'#e0a0ff':'#ffe58a'})}
const lc=document.createElement('canvas'),lg=lc.getContext('2d');
const drops=Array.from({length:110},()=>({x:Math.random(),y:Math.random(),v:.8+Math.random()*.6}));
function draw(tm){
  labels.length=0;
  const sx=shake>0?Math.round((Math.random()-.5)*6*shake/.25):0,sy=shake>0?Math.round((Math.random()-.5)*6*shake/.25):0;
  camx=Math.round(P.x-bw/2)+sx;camy=Math.round(P.y-bh/2)+sy;
  B.setTransform(1,0,0,1,-camx,-camy);B.imageSmoothingEnabled=false;
  const x0=camx,x1=camx+bw,y0=camy,y1=camy+bh;
  for(let cy=Math.floor(y0/CH);cy<=Math.floor(y1/CH);cy++)for(let cx=Math.floor(x0/CH);cx<=Math.floor(x1/CH);cx++)B.drawImage(getChunk(cx,cy),cx*CH,cy*CH);
  const list=[{k:'player',x:P.x,y:P.y}],lights=[];
  for(let cy=Math.floor((y0-10)/CH);cy<=Math.floor((y1+40)/CH);cy++)for(let cx=Math.floor((x0-20)/CH);cx<=Math.floor((x1+20)/CH);cx++)
    for(const o of objChunk(cx,cy))if(o.x>x0-24&&o.x<x1+24&&o.y>y0-4&&o.y<y1+40)list.push(o);
  for(const o of placed)if(o.x>x0-30&&o.x<x1+30&&o.y>y0-10&&o.y<y1+40)list.push(o);
  const inV=v=>v.x>x0-160&&v.x<x1+160&&v.y>y0-160&&v.y<y1+160;
  for(const v of nearSettles(P.x,P.y,2))if(inV(v)){const ob=settleObjs(v);B.globalAlpha=.4;B.fillStyle='#be9f6e';pxEll(v.x,v.y+2,38+v.n*4,24+Math.round(v.n*2.6));B.globalAlpha=1;
    for(const o of ob)list.push(o);for(const f of v.folk)if(!f.in)list.push({k:'npc',x:f.x,y:f.y,f})}
  B.fillStyle='#b89c6a';B.globalAlpha=.55;for(const r of pairs)for(let i=0;i<r.pts.length;i++){const q=r.pts[i];if(q[2]&&q[0]>x0-4&&q[0]<x1+4&&q[1]>y0-4&&q[1]<y1+4&&i%7!==6)B.fillRect(Math.round(q[0])-2,Math.round(q[1])-1,4,3)}B.globalAlpha=1;
  for(const f of walkers)list.push({k:'npc',x:f.x,y:f.y,f});
  for(const p of nearPois(P.x,P.y,1))if(inV(p)){B.globalAlpha=.3;B.fillStyle=p.type==='lair'?'#4a3a34':'#8c887f';pxEll(p.x,p.y+4,p.type==='ruin'?70:54,p.type==='ruin'?52:38);B.globalAlpha=1;for(const o of poiObjs(p))list.push(o)}
  const tr=!getDaily().dug&&treasure();if(tr)list.push(tr);
  for(const m of mobs)list.push({k:'mob',x:m.x,y:m.y,m});
  for(const l of loot)list.push({k:'loot',x:l.x,y:l.y,it:l.it});
  for(const o of list){if(o.k==='floor'||o.k==='door')drawObj(o,tm);else if(o.k==='fire')lights.push([o.x,o.y-6,62]);else if(o.k==='lantern')lights.push([o.x,o.y-15,46]);else if(o.k==='shrine')lights.push([o.x,o.y-12,30]);else if(o.k==='wonder')lights.push([o.x,o.y-18,44]);else if(o.k==='herb'&&o.hd.glow)lights.push([o.x,o.y-6,16])}
  list.sort((a,b)=>a.y+(a.k==='wall'||a.k==='rwall'?8:0)-b.y-(b.k==='wall'||b.k==='rwall'?8:0));
  if(target&&!fish&&Math.floor(tm*3)%2){const tx=Math.round(target.x),ty=Math.round(target.y);B.fillStyle='#fff';for(const[a,b]of[[-8,-3],[7,-3],[-8,3],[7,3]]){B.fillRect(tx+a,ty+b,2,1);B.fillRect(tx+(a<0?a:a+1),ty+b+(b<0?0:-1),1,2)}}
  for(const o of list)if(o.k!=='floor'&&o.k!=='door')drawObj(o,tm);
  if(slash){B.fillStyle='#fff';const a0=Math.atan2(slash.fy,slash.fx);for(let a=-1;a<=1;a+=.12){const r=slash.r*(.75+.25*(1-slash.t/.14));B.fillRect(Math.round(P.x+Math.cos(a0+a)*r),Math.round(P.y-8+Math.sin(a0+a)*r*.8),2,2)}}
  for(const p of proj){B.fillStyle='#1d2a26';B.fillRect(Math.round(p.x)-2,Math.round(p.y)-2,4,4);B.fillStyle=p.c;B.fillRect(Math.round(p.x)-1,Math.round(p.y)-1,2,2);B.fillRect(Math.round(p.x-p.vx*.03),Math.round(p.y-p.vy*.03),1,1)}
  if(fish){B.strokeStyle='#f4ecd8';B.lineWidth=1;B.beginPath();B.moveTo(Math.round(P.x)+.5,Math.round(P.y-14));B.lineTo(Math.round(fish.x)+.5,Math.round(fish.y));B.stroke();
    const bob=Math.round(fish.ph==='bite'?Math.sin(tm*25)*1.5:Math.sin(tm*2)*.5);B.fillStyle='#e2582c';B.fillRect(Math.round(fish.x)-1,Math.round(fish.y)+bob-1,3,3);B.fillStyle='#fff';B.fillRect(Math.round(fish.x)-1,Math.round(fish.y)+bob-2,3,1);
    if(fish.ph==='bite'){const bx=Math.round(P.x)-22,by=Math.round(P.y)-40;B.fillStyle='#1d2a26';B.fillRect(bx-2,by-2,48,10);B.fillStyle='#f4ecd8';B.fillRect(bx,by,44,6);
      B.fillStyle='#4f8a4c';B.fillRect(bx+Math.round((fish.z-.13)*44),by,11,6);B.fillStyle='#d9643a';B.fillRect(bx+Math.round(fish.m*44)-1,by-1,2,8)}}
  for(const f of fx)if(f.c){B.fillStyle=f.c;B.fillRect(Math.round(f.x),Math.round(f.y),2,2)}else labels.push({x:f.x,y:f.y,t:f.txt,c:f.col||'#fff',a:1-f.t/1.1});
  // night, weather
  B.setTransform(1,0,0,1,0,0);
  const dk=dkNow,bm=bloodMoon();
  if(dk>.01||rain>.01){const lw=lc.width=Math.ceil(bw/2),lh=lc.height=Math.ceil(bh/2);
    lg.fillStyle=bm?`rgba(58,10,24,${dk*.74})`:`rgba(14,20,52,${dk*.8})`;lg.fillRect(0,0,lw,lh);
    lg.fillStyle=`rgba(60,75,95,${rain*.28})`;lg.fillRect(0,0,lw,lh);
    lg.globalCompositeOperation='destination-out';
    for(const[qx,qy,qr]of lights){const px=(qx-camx)/2,py=(qy-camy)/2,r=(qr+Math.round(Math.sin(tm*9))*2)/2;if(px<-r||px>lw+r||py<-r||py>lh+r)continue;
      for(const[k,a]of[[1,.35],[.72,.5],[.42,.9]]){lg.fillStyle=`rgba(0,0,0,${a})`;lg.beginPath();lg.arc(px,py,r*k,0,TAU);lg.fill()}}
    lg.fillStyle='rgba(0,0,0,.3)';lg.beginPath();lg.arc(lw/2,lh/2,13,0,TAU);lg.fill();
    lg.globalCompositeOperation='source-over';B.drawImage(lc,0,0,lw*2,lh*2)}
  if(rain>.01){const snow=curT<.26;B.fillStyle=snow?'#fff':'#cfe2f0';const n=drops.length*rain|0;
    for(let i=0;i<n;i++){const d=drops[i],x=Math.round((((d.x-(snow?Math.sin(tm+i)*.02:tm*.25*d.v))%1)+1)%1*bw),y=Math.round(((d.y+tm*(snow?.12:1.5)*d.v)%1)*bh);
      if(snow)B.fillRect(x,y,1,1);else{B.fillRect(x,y,1,3);B.fillRect(x-1,y+3,1,3)}}}
  // to screen
  X.setTransform(1,0,0,1,0,0);X.imageSmoothingEnabled=false;X.drawImage(buf,0,0,bw*Z,bh*Z);
  const fs=Math.round(10*DPR);X.font=`700 ${fs}px ui-monospace,Menlo,Consolas,monospace`;X.textAlign='center';X.textBaseline='middle';
  for(const l of labels){const lx=(l.x-camx)*Z,ly=(l.y-camy)*Z;X.globalAlpha=l.a??1;
    if(l.bub){const w=X.measureText(l.t).width+fs;X.fillStyle='#23302b';X.fillRect(lx-w/2-DPR*2,ly-fs*.8-DPR*2,w+DPR*4,fs*1.6+DPR*4);X.fillStyle='#f4ecd8';X.fillRect(lx-w/2,ly-fs*.8,w,fs*1.6);X.fillStyle='#23302b';X.fillText(l.t,lx,ly)}
    else{X.lineWidth=DPR*3;X.strokeStyle='#1d2a26';X.strokeText(l.t,lx,ly);X.fillStyle=l.c;X.fillText(l.t,lx,ly)}}
  X.globalAlpha=1;
  if(joy&&joy.m>8){X.setTransform(DPR,0,0,DPR,0,0);X.strokeStyle='rgba(255,255,255,.5)';X.lineWidth=2;X.strokeRect(joy.x-32,joy.y-32,64,64);
    const k=Math.min(1,32/joy.m);X.fillStyle='rgba(255,255,255,.6)';X.fillRect(joy.x+joy.dx*k-10,joy.y+joy.dy*k-10,20,20)}
}
function resize(){DPR=Math.min(devicePixelRatio||1,2);cw=Math.round(innerWidth*DPR);ch=Math.round(innerHeight*DPR);screen.width=cw;screen.height=ch;
  Z=clamp(Math.round(Math.min(cw,ch)/300),2,8);bw=Math.ceil(cw/Z);bh=Math.ceil(ch/Z);buf.width=bw;buf.height=bh}
