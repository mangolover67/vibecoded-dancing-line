export const key = (x, y) => x + ',' + y;
export const V = [[1,0],[0,1],[-1,0],[0,-1]]; // right, up, left, down

// gamemodes: name, portal color, how the button works, 24x24 icon path
export const MODES = {
  classic:{n:'Classic',c:'#ffffff',h:'Tap to turn',i:'M4 19H12V5H20'},
  hop:{n:'Hop',c:'#ffd23f',h:'Corners turn themselves. Tap to jump gaps',i:'M3 19Q12 -3 21 19M2 19H6M18 19H22'},
  hold:{n:'Hold',c:'#ff7a59',h:'Press turns, letting go turns again',i:'M12 3V15M7 10L12 15L17 10M5 20H19'},
  brake:{n:'Brake',c:'#ff4d6d',h:'Corners turn themselves. Hold to stop at gates',i:'M8 5V19M16 5V19'},
  beat:{n:'Beat',c:'#4dd6ff',h:'Moves on the beat. Tap to turn',i:'M2 12H7L10 5L14 19L17 12H22'},
  spin:{n:'Spin',c:'#7cf27c',h:'The world swings. Tap to turn',i:'M20 12A8 8 0 1 1 15 4.6M13 1L16 5L12 8'},
  echo:{n:'Echo',c:'#b388ff',h:'Tap early: you turn one tile later',i:'M5 12H6M10 8Q14 12 10 16M14 5Q21 12 14 19'},
  rush:{n:'Rush',c:'#ff9f1c',h:'Every turn makes you faster',i:'M4 6L10 12L4 18M13 6L19 12L13 18'},
  dark:{n:'Blackout',c:'#8c9eff',h:'Lights out. Tap to turn',i:'M15 3A9 9 0 1 0 21 15A7 7 0 0 1 15 3Z'}
};
export const JUMP = 2.2; // tiles covered by one hop

// which modes each campaign level visits, in order
export const PLAN = [['hop'],['hold'],['brake'],['beat'],['spin'],['echo','hop'],['dark','hold'],['rush','brake'],['beat','echo','spin'],
  ['hop','hold','brake','beat','spin','echo','rush','dark']];

// level: t maps "x,y" to 1 floor, 3 finish, 4 gate
export function demo(){
  const t={'0,0':1};let x=0,y=0;
  const lens=[7,4,3,3,2,5,6,2,2,2,2,4,8,3,3,6];
  lens.forEach((n,i)=>{
    for(let k=0;k<n;k++){i%2?y++:x++;t[key(x,y)]=1}
  });
  t[key(x,y)]=3;
  const gr={};
  for(let i=8;i<=10;i++){delete t[key(i,4)];t[key(i,1)]=1;gr[key(i,1)]=1}
  delete t['26,20'];
  const portal=(x,y,m,dir)=>({x,y,k:'mode',m,dir,d:0});
  const tr=[{x:3,y:0,k:'color',g:'bg',c:'#4b2a63',d:1},{x:7,y:1,k:'move',g:1,dx:0,dy:3,d:.5},
    {x:10,y:5,k:'alpha',g:1,a:.2,d:.6},{x:10,y:7,k:'pulse',g:'floor',c:'#ffd84a',d:.6},
    {x:14,y:12,k:'color',g:'floor',c:'#9fe0c4',d:1},
    portal(12,8,'hold',1),portal(19,14,'classic',0),portal(23,20,'hop',0),portal(31,23,'classic',0)];
  return{t,s:5,gr,tr,total:lens.reduce((a,b)=>a+b,0)};
}

// a winding path that never touches itself, found by backtracking
function route(turns,spread,rand,extra){
  const used=new Set(['0,0']),segs=[];let budget=90000;
  const free=(x,y,own)=>{
    for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const k=key(x+a,y+b);if(used.has(k)&&!own.has(k))return false}
    return true;
  };
  function grow(n,x,y,d,tail){
    if(n>turns)return true;
    const dirs=n?[(d+1)%4,(d+3)%4]:[0];if(rand()<.5)dirs.reverse();
    const first=Math.floor(rand()*spread);
    for(const nd of dirs)for(let l=0;l<spread;l++){
      if(--budget<0)return false;
      const len=2+(first+l)%spread+(n?0:4)+extra(n),[vx,vy]=V[nd],own=new Set(tail),added=[];
      let ok=true,off=null;
      for(let k=1;k<=len&&ok;k++){
        const cx=x+vx*k,cy=y+vy*k,id=key(cx,cy);
        if(used.has(id)||!free(cx,cy,own))ok=false;else{own.add(id);added.push(id)}
      }
      // bridges also need empty room three tiles to one side
      if(ok&&n%4===2){
        const inner=added.slice(0,-1).map(id=>id.split(',').map(Number));
        off=[3,-3].map(q=>[vy*q,vx*q]).find(([ox,oy])=>inner.every(([cx,cy])=>free(cx+ox,cy+oy,new Set())));
        if(off)inner.forEach(([cx,cy])=>added.push(key(cx+off[0],cy+off[1])));else ok=false;
      }
      if(!ok)continue;
      added.forEach(id=>used.add(id));segs.push({x,y,d:nd,len,off});
      if(grow(n+1,x+vx*len,y+vy*len,nd,[key(x+vx*len,y+vy*len),key(x+vx*(len-1),y+vy*(len-1))]))return true;
      added.forEach(id=>used.delete(id));segs.pop();
    }
    return false;
  }
  return grow(0,0,0,0,['0,0'])?segs:null;
}

// campaign: much denser turns, shorter straights, faster ramps, more switches, gates and gaps
export function campaignLevel(i){
  let seed=1234+i*977;
  const rand=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const turns=Math.round(64*Math.pow(1.3,i)),spread=Math.max(2,Math.round(4*Math.pow(.78,i)));
  // mode portals are spread evenly, alternating a new mode with a return to classic; later levels repeat the set
  const baseModes=PLAN[i],reps=2+Math.floor(i/3);
  const modes=Array.from({length:baseModes.length*reps},(_,j)=>baseModes[j%baseModes.length]);
  const starts=new Map();
  for(let j=1;j<=modes.length*2;j++)starts.set(Math.round(turns*j/(modes.length*2+1)),j%2?modes[(j-1)/2]:'classic');
  const modeOf=[];
  for(let n=0,m='classic';n<=turns;n++)modeOf.push(m=starts.get(n)||m);
  // short breather after portals; gaps and gates need room too
  const extra=n=>starts.has(n)?2:(modeOf[n]==='hop'||modeOf[n]==='brake')?1:0;
  let segs=null;while(!segs||new Set(segs.map(q=>q.d)).size<4)segs=route(turns,spread,rand,extra);
  const t={'0,0':1},s=4,peak=5*Math.pow(1.12,i),gr={},tr=[];
  const speedPts=new Set();
  for(const f of [0.16,0.34,0.52,0.7,0.86]){
    let n=Math.ceil(turns*f);
    while(n%3===0||starts.has(n)||speedPts.has(n))n++;
    speedPts.add(n);
  }
  const bgs=['#17324d','#3b2358','#123f3a','#4d2438','#252a63'];
  const floors=['#d5e5ec','#e6d6f5','#c9eedb','#f7d9d0','#d9defa'];
  // at is the distance along the path, in tiles, where a trigger fires
  const add=(at,o)=>tr.push({x:0,y:0,at:Math.max(0,at),...o});
  const theme=(at,j)=>{add(at,{k:'color',g:'bg',c:bgs[j%5],d:1});add(at,{k:'color',g:'floor',c:floors[j%5],d:1})};
  theme(0,i);
  let from=0,cur=s,end;
  segs.forEach((q,n)=>{
    const [vx,vy]=V[q.d],mode=modeOf[n],plain=!['hop','brake','dark'].includes(mode);
    const bridge=!!q.off&&plain,fade=n>0&&n%4===0&&plain,group=10+n;
    for(let k=0;k<q.len;k++){
      const x=q.x+vx*(k+1),y=q.y+vy*(k+1),inner=k<q.len-1;
      if(k===0&&speedPts.has(n)){
        cur=s+(peak-s)*(n/turns);
        add(from+1,{x,y,k:'speed',m:cur/s,d:0,dir:q.d});
      }
      if(k===0&&starts.has(n))add(from+1,{x,y,k:'mode',m:mode,d:0,dir:q.d});
      const id=bridge&&inner?key(x+q.off[0],y+q.off[1]):key(x,y);
      const mid=k===Math.floor(q.len/2);
      const hazard=q.len>=9&&(k===Math.floor(q.len/3)||k===Math.floor(2*q.len/3));
      end=id;
      if(mode==='hop'&&(mid||hazard))continue; // gaps to jump
      t[id]=(mode==='brake'&&(mid||hazard))?4:1;
      if((bridge||fade)&&inner)gr[id]=group;
    }
    // bridges start three tiles to the side and slide in before the line arrives
    if(bridge)add(from-Math.ceil(cur*.6)-1,{k:'move',g:group,dx:-q.off[0],dy:-q.off[1],d:.4});
    if(fade)add(from-2,{k:'alpha',g:group,a:Math.max(.1,.55-i*.04),d:.5});
    from+=q.len;
    if(n%4===3)add(from,{k:'pulse',g:n%8===3?'floor':'bg',c:'#ffd84a',d:.5});
    if(n===Math.floor(turns/2))theme(from,i+2);
  });
  t[end]=3;return{t,s,gr,tr,total:from};
}
