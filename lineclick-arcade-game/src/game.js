import { key, V, MODES, JUMP, PLAN, demo, campaignLevel } from './levels.js';

let booted=false;
export function boot(){
if(booted)return;booted=true;
const $=id=>document.getElementById(id), cv=$('c'), g=cv.getContext('2d');

const KINDS=['move','alpha','color','pulse','speed','mode'];
// portal color and arrow count by speed multiplier
const look=m=>m<1?['#ff9f1c',1]:m===1?['#3fa9ff',1]:m<1.5?['#3ddc68',2]:m<2?['#ff4fc3',3]:['#ff3b3b',4];
function valid(l){
  if(!base(l))return false;
  l.gr=l.gr||{};l.tr=l.tr||[];
  const num=Number.isFinite;
  return Object.values(l.gr).every(n=>Number.isInteger(n)&&n>=1&&n<=9)&&Array.isArray(l.tr)&&
    l.tr.every(r=>r&&num(r.x)&&num(r.y)&&num(r.d)&&KINDS.includes(r.k)&&
      (r.k!=='move'||num(r.dx)&&num(r.dy))&&(r.k!=='alpha'||num(r.a))&&(r.k!=='speed'||r.m>=.5&&r.m<=3)&&
      (r.k!=='mode'||Object.hasOwn(MODES,r.m))&&
      (!['color','pulse'].includes(r.k)||/^#[0-9a-f]{6}$/i.test(r.c)));
}
function base(l){
  return l&&typeof l.t==='object'&&l.t&&l.s>=3&&l.s<=10&&
    Object.entries(l.t).every(([k,v])=>/^-?\d+,-?\d+$/.test(k)&&[1,3,4].includes(v));
}
let parts=[],skin={c:'#ffb400',s:'solid',h:'square',w:.3},slip={x:0,y:0},spd,level=demo(),fx,cells,trigs,done,trav,tweens,totalLen=1;
// gamemode state
let gm='classic',clock=0,air=0,braking=false,holdArmed=false,queue=[],rush=1,budget=0,beatT=0,tilt=0,flash=0,why='';
try{const l=JSON.parse(localStorage.getItem('level'));if(valid(l))level=l}catch(e){}
function save(){try{localStorage.setItem('level',JSON.stringify(level))}catch(e){}}

let idx=-1,camp=null;
const act=()=>mode==='play'&&idx>=0?camp:level;
function start(i){idx=i;camp=i>=0?campaignLevel(i):null;setMode('play')}
// difficulty faces, two levels each, easiest first
const NAMES=['Easy','Normal','Hard','Insane','Extreme'];
// each face is a chunky tile like the game's floor: colour, shade, features
const K='#101a36';
const ln=(d,w=5)=>`<path d="${d}" fill="none" stroke="${K}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape=(d,c=K)=>`<path d="${d}" fill="${c}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`;
const eyes=(y,r)=>[32,68].map(x=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${K}"/><circle cx="${x+r*.35}" cy="${y-r*.35}" r="${r*.32}" fill="#fff"/>`).join('');
const ART=[
  // Easy: closed happy eyes, open laughing mouth
  ['#35b6ff','#1677c9',ln('M22 40Q31 26 40 40M60 40Q69 26 78 40')+shape('M27 52H73Q70 79 50 79Q30 79 27 52Z')+'<path d="M38 72Q50 62 62 72Q50 81 38 72Z" fill="#ff6f91"/>'],
  // Normal: bright eyes, wide smile with rosy cheeks
  ['#48ee6a','#22a944',eyes(38,8)+ln('M20 58Q24 72 50 72Q76 72 80 55',6)+'<ellipse cx="18" cy="51" rx="7" ry="4" fill="#ff8aa0"/><ellipse cx="82" cy="49" rx="7" ry="4" fill="#ff8aa0"/>'],
  // Hard: unsure eyes, slanted mouth, one raised brow, sweat drop
  ['#e9fb3a','#a9bb0c',eyes(42,7)+ln('M22 29H40M60 27L77 20',4)+ln('M25 62L70 73',6)+'<path d="M85 30Q93 43 85 46Q77 43 85 30Z" fill="#35b6ff" stroke="#101a36" stroke-width="2"/>'],
  // Insane: furious brows, gritted frown
  ['#ff4747','#b51d2c',ln('M18 20L42 38M82 24L59 38',7)+eyes(48,7)+shape('M26 77Q50 52 74 77Q50 68 26 77Z','#fff')+ln('M40 66V72M50 64V71M60 66V72',2)],
  // Extreme: squeezed-shut eyes, screaming mouth
  ['#ff3db5','#b01277',ln('M19 16L40 28M81 18L60 28',6)+ln('M21 35L39 42L19 49M79 35L61 42L81 49',6)+shape('M23 80Q25 54 50 54Q75 54 77 80Z')+'<path d="M29 77H71L68 70H32Z" fill="#fff"/><path d="M40 64Q50 58 60 64Z" fill="#ff6f91"/>']
].map(([c,d,f])=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="20" fill="${d}"/><rect width="100" height="89" rx="20" fill="${c}"/>${f}</svg>`));
const LEVEL_NAMES=['First Click','Side Step','Zigzag','Loop Road','Switchback','Neon Maze','Red Rush','Overdrive','Meltdown','Last Click'];
const SPLASHES=['Also try the editor!','One button. Zero mercy.','Now with portals!','Tap responsibly.','The line believes in you.','Hold on.','Do not blink.','Ten times harder!','New: gates!','New: gaps!','New: faster!','New: everything!','Good luck out there!','Mind the gaps.','Watch the gates.','Trust the line.','No brakes required.','Blink and you will miss it.','Certified addictive!'];
let lastSplash=-1;
function setSplash(){
  let n;do{n=Math.floor(Math.random()*SPLASHES.length)}while(n===lastSplash&&SPLASHES.length>1);
  lastSplash=n;$('splash').textContent=SPLASHES[n];
}
const tier=i=>Math.floor(i/2);
const icon=m=>`<svg class="mi" viewBox="0 0 24 24" style="color:${MODES[m].c}" aria-hidden="true"><path d="${MODES[m].i}"/></svg>`;
let page=0,screen='hm',busy=false;
// fade to black, change, fade back in
function fade(change){
  if(busy)return;busy=true;$('fade').className='on';
  setTimeout(()=>{change();$('fade').className='';setTimeout(()=>busy=false,250)},260);
}
function show(id){
  screen=id;for(const n of ['hm','sel','style'])$(n).hidden=n!==id;
  if(id==='style')preview();
}
// page 10 is the person's own level
function showLevels(){
  const own=page===10,c=$('card');
  c.innerHTML=own?'<b>My level</b><small>Made in the editor</small>':
    '<img alt="" src="'+ART[tier(page)]+'"><b>'+LEVEL_NAMES[page]+'</b><small>Level '+(page+1)+' · '+NAMES[tier(page)]+'</small>'+
    '<span class="modes">'+PLAN[page].map(m=>'<span title="'+MODES[m].n+'">'+icon(m)+(PLAN[page].length<4?MODES[m].n:'')+'</span>').join('')+'</span>';
  $('dots').textContent=Array.from({length:11},(_,i)=>i===page?'●':'○').join('');
}
const turnPage=d=>{page=(page+d+11)%11;showLevels()};
let mode='menu',tool='floor',state,p,trail,cam={x:4,y:2},size=40,W,H,last=0,drag=null,endedAt=0;

const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mixc=(a,b,u)=>a.map((v,i)=>v+(b[i]-v)*u);
const css=(c,m=1)=>'rgb('+c.map(v=>Math.round(v*m))+')';
const list=l=>Object.entries(l.t).map(([k,v])=>{const[x,y]=k.split(',').map(Number);return{k,v,x,y,g:(l.gr||{})[k]||0}});
const grp=n=>fx.g[n]||(fx.g[n]={x:0,y:0,a:1,c:null});
const at=(px,py)=>cells.find(c=>{const o=grp(c.g),x=c.x+o.x,y=c.y+o.y;return px>=x&&px<x+1&&py>=y&&py<y+1});
function fire(r){
  if(r.k==='mode'){setGame(r.m);return}
  if(r.k==='speed'){
    spd=act().s*r.m;
    tweens.push({t:0,d:.35,prev:0,r:{k:'pulse',g:'bg',c:look(r.m)[0]}});return;
  }
  const w={t:0,d:Math.max(r.d,.001),r,prev:0};
  if(r.k!=='pulse'){
    const o=typeof r.g==='number'?grp(r.g):null;
    if(r.k==='alpha')w.from=o.a;
    if(r.k==='color')w.from=o?o.c||fx.floor:fx[r.g];
    // a newer fade or color change replaces the one still running
    if(r.k!=='move')tweens=tweens.filter(q=>q.r.k!==r.k||q.r.g!==r.g);
  }
  tweens.push(w);
}
function animate(dt){
  for(const w of tweens){
    w.t+=dt;const u=Math.min(1,w.t/w.d),r=w.r;
    if(r.k==='move'){const o=grp(r.g);o.x+=r.dx*(u-w.prev);o.y+=r.dy*(u-w.prev)}
    else if(r.k==='alpha')grp(r.g).a=w.from+(r.a-w.from)*u;
    else if(r.k==='color'){const c=mixc(w.from,rgb(r.c),u);typeof r.g==='number'?grp(r.g).c=c:fx[r.g]=c}
    w.prev=u;
  }
  tweens=tweens.filter(w=>w.t<w.d);
}
function tint(target,c){
  for(const w of tweens)if(w.r.k==='pulse'&&w.r.g===target)c=mixc(c,rgb(w.r.c),1-Math.min(1,w.t/w.d));
  return c;
}

// ---------- gamemodes ----------
const autoTurns=()=>gm==='hop'||gm==='brake';
function clearModeState(){braking=false;holdArmed=false;rush=1;budget=0;beatT=0}
function setGame(m){
  if(m===gm)return;
  gm=m;clearModeState();flash=1;
}
let hudKey='';
function hud(){
  const on=mode==='play';
  const pct=on?Math.max(0,Math.min(100,Math.floor(trav/totalLen*100))):0;
  const k=[on,gm,Math.round(rush*10),pct].join();
  if(k===hudKey)return;hudKey=k;
  $('hud').hidden=!on;if(!on)return;
  const d=MODES[gm];
  $('pct').textContent=pct+'%';
  $('now').style.setProperty('--mc',d.c);
  $('now').innerHTML=icon(gm)+'<span><b>'+d.n+(gm==='rush'?' ×'+rush.toFixed(1):'')+'</b><small>'+d.h+'</small></span>';
}
const gateClosed=c=>(clock+(c.x+c.y)*.37)%2<.9;

function reset(){
  spd=act().s;fx={bg:rgb('#17324d'),floor:rgb('#d5e5ec'),g:{}};tweens=[];parts=[];slip={x:0,y:0};trav=0;done=new Set();cells=list(act());
  trigs=act().tr||[];
  totalLen=act().total||Math.max(1,cells.length-1);
  gm='classic';clearModeState();air=0;queue=[];tilt=0;flash=0;why='';
  state='ready';p={x:.5,y:.5,d:0};trail=[{x:.5,y:.5}];cam={x:p.x,y:p.y};
  say((idx>=0?'Level '+(idx+1)+': '+LEVEL_NAMES[idx]+' ('+NAMES[tier(idx)]+'). ':'')+'Tap or press Space to start, then tap to turn.');
}
function say(s){$('msg').textContent=s}
// snap to the middle of the current tile, then turn toward the floor
function corner(){
  const c=at(p.x,p.y),bx=p.x,by=p.y;let open=[];
  if(c){
    const o=grp(c.g),cx=c.x+o.x+.5,cy=c.y+o.y+.5;
    if(p.d%2){trav+=(cy-p.y)*V[p.d][1];p.y=cy}else{trav+=(cx-p.x)*V[p.d][0];p.x=cx}
    open=[(p.d+1)%4,(p.d+3)%4].filter(d=>at(cx+V[d][0],cy+V[d][1]));
  }
  slip.x+=bx-p.x;slip.y+=by-p.y;
  p.d=open.length?Math.min(...open):p.d^1;trail.push({x:p.x,y:p.y});
  budget=0;
  if(gm==='rush')rush=Math.min(1.6,rush+.05);
}
// the one button: press and release do different things depending on the mode
function press(){
  if(state==='ready'){state='run';say('')}
  else if(state==='run'){
    if(gm==='hop'){if(air<=0){air=JUMP;trail.push({x:p.x,y:p.y})}}
    else if(gm==='brake')braking=true;
    else if(gm==='echo')queue.push(trav+1);
    else{if(gm==='hold')holdArmed=true;corner()}
  }
  else if(performance.now()-endedAt>700){
    if(state==='won'&&idx>=0)idx<9?fade(()=>start(idx+1)):leave();
    else reset();
  }
}
function release(){
  braking=false;
  if(holdArmed&&mode==='play'&&state==='run'&&gm==='hold')corner();
  holdArmed=false;
}
function finish(s,text){
  state=s;endedAt=performance.now();
  if(s==='dead')explode();
  let next=' Tap to restart.';
  if(s==='won'&&idx>=0){
    next=idx<9?' Tap for level '+(idx+2)+'.':' Campaign complete! Tap for the menu.';
  }
  say(text+next);
}
// closed gates kill the line if it is in the middle of their tile
function gateHit(c){
  if(!c||c.v!==4||air>0||!gateClosed(c))return false;
  const o=grp(c.g),off=p.d%2?p.y-(c.y+o.y+.5):p.x-(c.x+o.x+.5);
  if(Math.abs(off)>=.3)return false;
  finish('dead','The gate caught you.');return true;
}
// in Hop and Brake, corners turn by themselves. Returns how far the line moved to reach the corner, or null
function autoCorner(m){
  const c=at(p.x,p.y);if(!c)return null;
  const o=grp(c.g),cx=c.x+o.x+.5,cy=c.y+o.y+.5,[vx,vy]=V[p.d];
  const ahead=(cx-p.x)*vx+(cy-p.y)*vy;
  if(ahead<-1e-6||ahead>m||at(cx+vx,cy+vy))return null;
  const open=[(p.d+1)%4,(p.d+3)%4].filter(d=>at(cx+V[d][0],cy+V[d][1]));
  if(!open.length)return null; // a gap or the end of the road, not a corner
  p.x=cx;p.y=cy;trav+=ahead;p.d=open[0];trail.push({x:cx,y:cy});
  return Math.max(0,ahead);
}
function step(dt){
  clock+=dt;
  let dist=spd*dt;
  if(gm==='brake'&&braking)dist=0;
  else if(gm==='rush')dist*=rush;
  else if(gm==='beat'){
    // one tile per beat: a quick hop, then a rest on the tile centre
    const period=1/(spd*.75);
    beatT+=dt;
    if(beatT>=period){
      beatT%=period;
      const s=p.d<2?1:-1,u=p.d%2?p.y:p.x;
      budget=(((.5-u)*s)%1+1)%1;if(budget<.15)budget+=1;
    }
    dist=Math.min(budget,spd*.75/.45*dt);budget-=dist;
  }
  while(dist>1e-9&&state==='run'){
    let m=Math.min(dist,.1);
    if(autoTurns()){
      const used=autoCorner(m);
      if(used!==null){dist-=used;animate(used/spd);m=Math.min(Math.max(dist,0),.1)}
    }
    dist-=m;
    p.x+=V[p.d][0]*m;p.y+=V[p.d][1]*m;trav+=m;
    if(air>0){air-=m;if(air<=0){air=0;trail.push({x:p.x,y:p.y,gap:true})}}
    animate(m/spd);
    let c=at(p.x,p.y);
    // campaign triggers fire by distance, editor triggers when the line reaches their tile
    for(const r of trigs)if(!done.has(r)&&(r.at!==undefined?trav>=r.at:c&&c.x===r.x&&c.y===r.y)){done.add(r);fire(r)}
    if(queue.length&&trav>=queue[0]){queue.shift();corner();c=at(p.x,p.y)}
    if(!c){if(air<=0)finish('dead','You fell off.')}
    else if(c.v===3)finish('won','You made it!');
    else gateHit(c);
  }
  // a gate can also close on a line that is standing still
  if(state==='run')gateHit(at(p.x,p.y));
}

try{const k=JSON.parse(localStorage.getItem('skin'));if(k&&/^#[0-9a-f]{6}$/i.test(k.c))skin={...skin,...k}}catch(e){}
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
function explode(){
  parts=Array.from({length:70},(_,i)=>{
    const a=Math.random()*7,v=2+Math.random()*7;
    return{x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1,r:.07+Math.random()*.18,c:[skin.c,'#ff6f3c','#fff2b0'][i%3]};
  });
}
// pts are pixel positions, u is the tile size in pixels
function drawLine(x,pts,u){
  x.save();x.lineWidth=u*skin.w;x.lineCap='square';x.lineJoin='miter';x.strokeStyle=skin.c;
  if(skin.s==='glow'){x.shadowColor=skin.c;x.shadowBlur=u*.6}
  if(skin.s==='dashed'){x.setLineDash([u*.35,u*.3]);x.lineCap='butt'}
  if(skin.s==='rainbow'){
    for(let i=1;i<pts.length;i++){x.strokeStyle='hsl('+i*47%360+' 90% 55%)';x.beginPath();x.moveTo(...pts[i-1]);x.lineTo(...pts[i]);x.stroke()}
  }else{x.beginPath();for(const q of pts)x.lineTo(...q);x.stroke()}
  x.restore();
}
function drawHead(x,a,b,u){
  const r=u*(skin.w*.5+.05);x.fillStyle=skin.c;x.strokeStyle='#101a36';x.lineWidth=2;x.beginPath();
  if(skin.h==='circle')x.arc(a,b,r*1.15,0,7);
  else if(skin.h==='diamond'){x.moveTo(a,b-r*1.5);x.lineTo(a+r*1.5,b);x.lineTo(a,b+r*1.5);x.lineTo(a-r*1.5,b);x.closePath()}
  else x.rect(a-r,b-r,r*2,r*2);
  x.fill();x.stroke();
}
function preview(){
  const x=$('pv').getContext('2d'),pts=[[20,65],[110,65],[110,28],[200,28],[200,65],[285,65]];
  x.clearRect(0,0,320,90);drawLine(x,pts,40);drawHead(x,285,65,40);
}
for(const [id,k] of [['lc','c'],['ls','s'],['lh','h'],['lw','w']]){
  $(id).value=skin[k];
  $(id).oninput=()=>{skin[k]=k==='w'?+$(id).value:$(id).value;try{localStorage.setItem('skin',JSON.stringify(skin))}catch(e){}preview()};
}
// which way the path runs through a portal tile
const portalDir=(r,tiles)=>r.dir??(tiles.some(c=>c.y===r.y&&Math.abs(c.x-r.x)===1)?0:1);
function speedPortal(r,i,j,dir){
  const [col,n]=look(r.m);
  g.save();g.translate(i,j);g.rotate(-dir*Math.PI/2);
  g.strokeStyle=col;g.lineWidth=size*.08;g.lineCap='round';g.lineJoin='round';
  g.beginPath();g.ellipse(0,0,size*.55,size*.8,0,0,7);g.stroke();
  g.lineWidth=size*.1;
  for(let q=0;q<n;q++){
    const a=(q-(n-1)/2)*size*.22,w=r.m<1?-size*.14:size*.14;
    g.beginPath();g.moveTo(a-w/2,-size*.25);g.lineTo(a+w/2,0);g.lineTo(a-w/2,size*.25);g.stroke();
  }
  g.restore();
}
// gamemode portal: a hexagon arch with the mode's icon on a sign above it
function modePortal(r,i,j,dir){
  const d=MODES[r.m],t=calm?0:performance.now()/1000;
  g.save();g.translate(i,j);g.lineJoin='round';g.lineCap='round';
  g.save();g.rotate(-dir*Math.PI/2);
  const hex=s=>{g.beginPath();for(let q=0;q<6;q++){const a=q*Math.PI/3+Math.PI/2;g.lineTo(Math.cos(a)*size*.55*s,Math.sin(a)*size*s)}g.closePath()};
  hex(1);g.fillStyle=d.c;g.globalAlpha*=.25;g.fill();g.globalAlpha/=.25;
  g.strokeStyle='#101a36';g.lineWidth=size*.2;g.stroke();
  g.strokeStyle=d.c;g.lineWidth=size*.11;g.stroke();
  hex(1.28);g.lineWidth=size*.05;g.setLineDash([size*.2,size*.25]);g.lineDashOffset=-t*size;g.stroke();
  g.restore();
  const y=-size*(dir%2?1.15:1.8),s=size*.9;
  g.translate(0,y);
  g.fillStyle='#101a36';g.strokeStyle=d.c;g.lineWidth=2.5;g.setLineDash([]);
  g.beginPath();g.arc(0,0,s*.52,0,7);g.fill();g.stroke();
  g.font='900 '+Math.round(size*.34)+'px Rubik,system-ui';g.textAlign='center';
  g.lineWidth=4;g.strokeStyle='#101a36';g.strokeText(d.n.toUpperCase(),0,-s*.68);g.fillStyle=d.c;g.fillText(d.n.toUpperCase(),0,-s*.68);
  g.scale(s/34,s/34);g.translate(-12,-12);g.lineWidth=2.6;g.stroke(new Path2D(d.i));
  g.restore();
}
function gate(c,i,j){
  const shut=gateClosed(c),soon=!shut&&(clock+(c.x+c.y)*.37)%2>1.65;
  g.fillStyle=shut?'#ff2f55':soon?'#ffb02e':'#2fbf71';
  if(shut){g.fillRect(i+size*.08,j+size*.08,size*.84,size*.84);g.fillStyle='#101a36';for(let q=0;q<3;q++)g.fillRect(i+size*(.2+q*.24),j+size*.08,size*.1,size*.84)}
  else for(const [a,b] of [[0,0],[.78,0],[0,.78],[.78,.78]])g.fillRect(i+size*a,j+size*b,size*.22,size*.22);
}
function draw(){
  g.fillStyle=css(tint('bg',fx.bg));g.fillRect(0,0,W,H);
  const sx=x=>W/2+(x-cam.x)*size, sy=y=>H/2-(y-cam.y)*size;
  const edit=mode==='edit',playing=mode==='play';
  g.save();
  if(tilt){g.translate(W/2,H/2);g.rotate(tilt);g.translate(-W/2,-H/2)}
  if(edit){
    g.strokeStyle='#ffffff1c';g.lineWidth=1;g.beginPath();
    for(let x=Math.floor(cam.x-W/size/2);sx(x)<W;x++){g.moveTo(sx(x),0);g.lineTo(sx(x),H)}
    for(let y=Math.floor(cam.y-H/size/2);sy(y)>0;y++){g.moveTo(0,sy(y));g.lineTo(W,sy(y))}
    g.stroke();
  }
  const tiles=(edit?list(level):cells).map(c=>{const o=grp(c.g);return{...c,X:c.x+o.x,Y:c.y+o.y,o}});
  // side faces first, then tops
  for(const side of [true,false])for(const c of tiles){
    const col=c.v===3?rgb('#ff6f61'):tint(c.g,tint('floor',c.o.c||fx.floor));
    g.globalAlpha=Math.max(0,Math.min(1,c.o.a));
    g.fillStyle=css(col,side?.6:1);
    g.fillRect(sx(c.X),sy(c.Y+1)+(side?size*.25:0),size+.5,size+.5);
    if(side)continue;
    if(c.v===4)gate(c,sx(c.X),sy(c.Y+1));
    if(edit&&c.g){g.fillStyle='#17324d';g.font='bold 12px system-ui';g.fillText(c.g,sx(c.X)+3,sy(c.Y+1)+12)}
  }
  g.globalAlpha=1;
  if(edit){
    const seen={};g.font='bold 12px system-ui';
    for(const r of level.tr||[]){
      if(r.k==='mode'||r.k==='speed')continue;
      const k=key(r.x,r.y),n=seen[k]=(seen[k]||0)+1,i=sx(r.x)+(n-1)*11,j=sy(r.y)-14;
      g.fillStyle='#a8326e';g.fillRect(i,j,11,13);g.fillStyle='#fff';g.fillText(r.k[0].toUpperCase(),i+1,j+11);
    }
  }
  const portals=(edit?level.tr||[]:trigs).filter(r=>r.k==='speed'||r.k==='mode');
  const drawPortal=r=>(r.k==='speed'?speedPortal:modePortal)(r,sx(r.x+.5),sy(r.y+.5),portalDir(r,tiles));
  portals.forEach(drawPortal);
  // echo: show where each queued turn will happen
  if(playing&&state==='run')for(const q of queue){
    const i=sx(p.x+V[p.d][0]*(q-trav)),j=sy(p.y+V[p.d][1]*(q-trav));
    g.strokeStyle=MODES.echo.c;g.lineWidth=3;g.beginPath();g.arc(i,j,size*.3,0,7);g.stroke();
  }
  const head=playing?p:{x:.5,y:.5};
  const lift=air>0?Math.sin(Math.PI*(1-air/JUMP))*.7:0;
  if(playing){
    // the trail breaks wherever the line hopped
    let run=[];
    const flush=()=>{if(run.length>1)drawLine(g,run,size);run=[]};
    for(const q of trail){if(q.gap)flush();run.push([sx(q.x),sy(q.y)])}
    if(air<=0)run.push([sx(p.x),sy(p.y)]);
    flush();
  }
  if(!(playing&&state==='dead')){
    if(lift){g.fillStyle='#0006';g.beginPath();g.arc(sx(head.x),sy(head.y),size*.2,0,7);g.fill()}
    const beat=playing&&gm==='beat'&&state==='run'?Math.max(0,1-beatT*spd*3)*.25:0;
    drawHead(g,sx(head.x),sy(head.y)-lift*size,size*(1+lift*.5+beat));
    if(playing&&gm!=='classic'){
      g.strokeStyle=MODES[gm].c;g.lineWidth=2.5;g.beginPath();g.arc(sx(head.x),sy(head.y)-lift*size,size*(.48+lift*.2+beat),0,7);g.stroke();
    }
  }
  else for(const q of parts){
    if(q.life<=0)continue;
    g.globalAlpha=q.life;g.fillStyle=q.c;
    const r=q.r*size;g.fillRect(sx(q.x)-r/2,sy(q.y)-r/2,r,r);
  }
  g.globalAlpha=1;
  if(playing&&gm==='dark'&&state!=='won'){
    const i=sx(p.x),j=sy(p.y),shade=g.createRadialGradient(i,j,size*2,i,j,size*4.2);
    shade.addColorStop(0,'#03061000');shade.addColorStop(1,'#030610f7');
    g.fillStyle=shade;g.fillRect(-W,-H,W*3,H*3);
    // portals glow through the dark
    g.globalAlpha=.8;portals.filter(r=>r.k==='mode'&&!done.has(r)).forEach(drawPortal);g.globalAlpha=1;
  }
  // shockwave ring right after the crash
  const age=(performance.now()-endedAt)/400;
  if(playing&&state==='dead'&&age<1&&!calm){
    g.globalAlpha=1-age;g.strokeStyle='#fff';g.lineWidth=4;
    g.beginPath();g.arc(sx(p.x),sy(p.y),size*(.3+age*2.5),0,7);g.stroke();
  }
  g.restore();
  // switching mode: a ring bursts from the line and the screen edge lights up
  if(playing&&flash>0){
    g.strokeStyle=MODES[gm].c;
    g.globalAlpha=flash;g.lineWidth=14;g.strokeRect(7,7,W-14,H-14);
    if(!calm){g.lineWidth=2+flash*8;g.beginPath();g.arc(sx(p.x),sy(p.y),size*(.5+(1-flash)*5),0,7);g.stroke()}
    g.globalAlpha=1;
  }
}
function frame(t){
  const dt=Math.max(0,Math.min((t-last)/1000,.05));last=t;
  if(mode==='play'){
    if(state==='run')step(dt);
    const ease=Math.exp(-dt*18);slip.x*=ease;slip.y*=ease;cam.x=p.x+slip.x;cam.y=p.y+slip.y;
    flash=Math.max(0,flash-dt*1.6);
  }
  const swing=mode==='play'&&gm==='spin'&&state!=='won'?(calm?.25:Math.sin(clock*1.1)*.6):0;
  tilt+=(swing-tilt)*Math.min(1,dt*3);if(Math.abs(tilt)<.001)tilt=0;
  for(const q of parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.vx*=.96;q.vy*=.96;q.life-=dt*1.1}
  draw();hud();requestAnimationFrame(frame);
}
function resize(){
  const r=cv.getBoundingClientRect(),d=devicePixelRatio||1;
  W=r.width;H=r.height;cv.width=W*d;cv.height=H*d;g.setTransform(d,0,0,d,0,0);
  size=Math.max(28,Math.min(48,W/11));
}
new ResizeObserver(resize).observe(cv);

function paint(e){
  const r=cv.getBoundingClientRect();
  const x=Math.floor(cam.x+(e.clientX-r.left-W/2)/size), y=Math.floor(cam.y-(e.clientY-r.top-H/2)/size), k=key(x,y);
  level.gr=level.gr||{};level.tr=level.tr||[];
  if(tool==='trig'){
    const kind=$('k').value,v=$('tg').value,n=id=>+$(id).value||0;
    const t={x,y,k:kind,g:kind==='move'||kind==='alpha'?+$('gn').value:isNaN(v)?v:+v,d:Math.max(0,n('du'))};
    level.tr=level.tr.filter(q=>q.x!==x||q.y!==y||(kind!=='none'&&q.k!==kind));
    if(kind==='speed')t.m=+$('sm').value;
    if(kind==='mode'){t.m=$('md').value;t.d=0}
    if(kind==='move'){t.dx=n('dx');t.dy=n('dy')}
    if(kind==='alpha')t.a=n('al')/100;
    if(kind==='color'||kind==='pulse')t.c=$('col').value;
    if(kind!=='none')level.tr.push(t);
  }
  else if(tool==='group'){
    const n=+$('gn').value;
    if(level.t[k]&&k!=='0,0')n?level.gr[k]=n:delete level.gr[k];
  }
  else if(k==='0,0'){level.t[k]=1}
  else if(tool==='erase'){delete level.t[k];delete level.gr[k];level.tr=level.tr.filter(q=>q.x!==x||q.y!==y)}
  else if(tool==='end'){
    for(const o in level.t)if(level.t[o]===3)level.t[o]=1;
    level.t[k]=3;
  }else level.t[k]=tool==='gate'?4:1;
  save();
}
cv.onpointerdown=e=>{
  if(mode==='play'){if(e.button===0)press();return}
  cv.setPointerCapture(e.pointerId);
  drag={x:e.clientX,y:e.clientY,pan:tool==='pan'||e.button>0};
  if(!drag.pan)paint(e);
};
cv.onpointermove=e=>{
  if(!drag)return;
  if(drag.pan){cam.x-=(e.clientX-drag.x)/size;cam.y+=(e.clientY-drag.y)/size;drag.x=e.clientX;drag.y=e.clientY}
  else if(tool!=="trig")paint(e);
};
cv.onpointerup=cv.onpointercancel=()=>drag=null;
addEventListener('pointerup',release);
addEventListener('pointercancel',release);
addEventListener('blur',release);
addEventListener('keyup',e=>{if(e.code==='Space')release()});
cv.oncontextmenu=e=>e.preventDefault();
cv.addEventListener('wheel',e=>{
  if(mode==='edit'){e.preventDefault();cam.x+=e.deltaX/size;cam.y-=e.deltaY/size}
},{passive:false});
addEventListener('keydown',e=>{
  if(/TEXTAREA|INPUT|SELECT/.test(e.target.tagName))return;
  if(mode==='play'&&e.code==='Space'){e.preventDefault();if(!e.repeat)press()}
  const m={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.code];
  if(mode==='edit'&&m){e.preventDefault();cam.x+=m[0];cam.y+=m[1]}
});
function setMode(m){
  mode=m;$('tools').hidden=m!=='edit';$('box').hidden=true;
  $('menu').hidden=m!=='menu';$('home').hidden=m==='menu';
  $('play').hidden=m!=='edit';$('edit').hidden=!(m==='play'&&idx<0);
  const badge=$('badge');badge.hidden=!(m==='play'&&idx>=0);
  if(!badge.hidden){badge.src=ART[tier(idx)];badge.alt='Difficulty: '+NAMES[tier(idx)]}
  panel();reset();
  if(m==='menu'){say('');showLevels();setSplash()}
  if(m==='edit'){cam={x:4,y:2};say('Drag to build. The line starts at the square and heads right. Taps turn toward the floor.')}
  document.activeElement.blur();
}
const opt=(v,t)=>new Option(t,v);
$('gn').append(opt(0,'None'),...Array.from({length:9},(_,i)=>opt(i+1,i+1)));$('gn').value=1;
$('tg').append(opt('bg','Background'),opt('floor','Floor'),...Array.from({length:9},(_,i)=>opt(i+1,'Group '+(i+1))));
$('md').append(...Object.entries(MODES).map(([id,d])=>opt(id,d.n)));$('md').value='hop';
function panel(){
  const k=$('k').value,t=tool==='trig',col=t&&(k==='color'||k==='pulse');
  $('opts').hidden=mode!=='edit'||!(t||tool==='group');
  const vis={fk:t,ftg:col,fg:tool==='group'||t&&(k==='move'||k==='alpha'),fdx:t&&k==='move',fdy:t&&k==='move',fa:t&&k==='alpha',fc:col,fm:t&&k==='speed',fmd:t&&k==='mode',fd:t&&!['none','speed','mode'].includes(k)};
  for(const id in vis)$(id).hidden=!vis[id];
}
$('k').onchange=panel;
function setTool(t){
  tool=t;document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.t===t));
  panel();
  if(mode==='edit')say(t==='trig'?'Tap a tile to place a trigger or portal. It fires when the line reaches that tile.':t==='group'?'Paint floor tiles to add them to a group.':t==='gate'?'Gates open and close. Pair them with a Brake portal.':'');
}
document.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>setTool(b.dataset.t));
$('play').onclick=()=>fade(()=>start(-1));
$('edit').onclick=$('make').onclick=()=>fade(()=>setMode('edit'));
$('go').onclick=()=>fade(()=>{show('sel');showLevels()});
$('custom').onclick=()=>fade(()=>show('style'));
for(const b of document.querySelectorAll('.back'))b.onclick=()=>fade(()=>show('hm'));
$('prev').onclick=()=>turnPage(-1);$('next-level').onclick=()=>turnPage(1);
$('card').onclick=()=>fade(()=>start(page===10?-1:page));
// leaving a level goes back to its card, leaving the editor goes home
function leave(){
  if(mode==='menu'){if(screen!=='hm')fade(()=>show('hm'));return}
  const to=mode==='play'?'sel':'hm';if(mode==='play')page=idx<0?10:idx;
  fade(()=>{show(to);setMode('menu')});
}
$('home').onclick=leave;
addEventListener('keydown',e=>{
  if(e.code==='Escape')leave();
  if(mode==='menu'&&screen==='sel'&&(e.code==='ArrowLeft'||e.code==='ArrowRight'))turnPage(e.code==='ArrowLeft'?-1:1);
});
$('speed').oninput=e=>{level.s=+e.target.value;save();say('Speed '+level.s+' tiles per second')};
$('share').onclick=()=>{$('box').hidden=!$('box').hidden;$('code').value=JSON.stringify(level);$('code').select()};
$('load').onclick=()=>{
  try{const l=JSON.parse($('code').value);if(!valid(l))throw 0;l.t['0,0']=1;level=l;save();$('speed').value=l.s;$('box').hidden=true;say('Level loaded.')}
  catch(e){say('That code is incomplete or damaged. Paste the whole code and try again.')}
};
let armed=0;
$('clear').onclick=()=>{
  if(Date.now()-armed>3000){armed=Date.now();say('Press Clear again to erase the whole level.');return}
  level.t={'0,0':1};level.gr={};level.tr=[];save();armed=0;say('Level cleared.');
};
$('demo').onclick=()=>{
  if(Date.now()-armed>3000){armed=Date.now();say('Press Load demo again to replace your level.');return}
  level=demo();save();armed=0;$('speed').value=level.s;say('Demo loaded.');
};
$('speed').value=level.s;setTool('floor');setMode('menu');requestAnimationFrame(frame);
}
