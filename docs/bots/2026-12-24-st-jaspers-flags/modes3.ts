// modes2.ts with the third trial's starts: node modes3.ts <mode> <0|T|H|J>[h = middle hill first][x = sides swapped] <seed>...
import fs from 'node:fs'; const W='/home/user/wt/creep/packages/shared/src/'; const s:any=await import(W+'index.ts'),M:any=await import(W+'match.ts'),P:any=await import(W+'bots/profile.ts'); await M.initNavigation(); await s.initPhysics();
const S='/tmp/claude-0/s/944716166288/scratchpad/stj/'; const raw=fs.readFileSync(S+'m6.json','utf8'); const ALL:any=JSON.parse(fs.readFileSync(S+'moves3.json','utf8')); // T = Tide's seven at the gym, H and J = those and Embers' at Harlan Pryce in two strengths
const MOVES:any={0:{},T:ALL.T7,H:{...ALL.T7,...ALL.E1},J:{...ALL.T7,...ALL.E2}};
const [mode,lay,...seeds]=process.argv.slice(2) as string[]; const X=lay!.endsWith('x'), mv=MOVES[lay![0]!]??{}, SWAP=lay!.includes('h'); const full=`core.${mode}`;
for(const seed of seeds.map(Number)){ const f=`${S}out-modes/${mode}-${lay}-${seed}.json`; if(fs.existsSync(f))continue; const t0=Date.now();
 const r=s.loadMap(raw); for(const x of r.map.entities){ if(x.kind==='spawn'&&mv[x.id]){const [a,b,c,w]=mv[x.id]; x.position=[a,b,c]; x.yaw=w;} if(X&&x.kind==='spawn'&&x.faction) x.faction=x.faction==='embers'?'tide':'embers'; if(X&&x.kind==='flag') x.team=x.team==='embers'?'tide':'embers'; }
 if(SWAP){ const h=r.map.entities.filter((e:any)=>e.kind==='hill'), a=h[0], b=h[2]; [a.position,b.position]=[b.position,a.position]; [a.radius,b.radius]=[b.radius,a.radius]; } // the middle hill first, Tide's last
 const rules=s.rulesForMode(r.map,full), m=new M.Match(r.map,rules,seed), dealer=new P.ProfileDealer(), total=rules.teamSizes?rules.teamSizes[0]+rules.teamSizes[1]:24;
 for(let i=0;i<total;i++) m.addBot(`bot${i}`,dealer.deal(m.nextBotTeam?.()),s.BOT_DIFFICULTIES.normal,true);
 const HZ=s.TICK_RATE; const o:any={mode,lay,seed,n:total,rounds:[],kills:{},arr:[],end:null,secs:0}; const lives=new Map<number,any>();
 const at=(p:any)=>{let n=0.6,b='';for(const e of r.map.entities)if(e.kind==='spawn'){const d=Math.hypot(e.position[0]-p.x,e.position[2]-p.z)+Math.abs(e.position[1]-p.y)/3;if(d<n){n=d;b=e.id;}}return b;};
 const dmg=m.damage.bind(m); m.damage=(v:any,a:number,by:any,...q:any[])=>{ if(by&&by!==v&&a>0){const l=lives.get(v.slot),k=lives.get(by.slot); if(l&&l.hit===null)l.hit=+(o.secs-l.t).toFixed(2); if(k&&k.deals===null)k.deals=+(o.secs-k.t).toFixed(2);} return dmg(v,a,by,...q); };
 let last:any=null, cur=0, since=0, base=[0,0]; o.hills=[]; for(let k=1;k<=1100*HZ;k++){ const ev=m.step(); const t=k/HZ; o.secs=t; let done=false;
  for(const e of ev){
   if(e.e==='spawn'){const c=m.actor(e.s); if(c){const p=c.move.pos,l={s:e.s,side:c.faction,t:+t.toFixed(2),at:at(p),p:[p.x,p.y,p.z].map((n:number)=>+n.toFixed(1)),hit:null,deals:null,life:null}; lives.set(e.s,l); o.arr.push(l);}}
   else if(e.e==='kill'){const L=lives.get(e.victim); if(L){L.life=+(t-L.t).toFixed(2);lives.delete(e.victim);} const a=e.killer===null||e.killer===undefined?null:m.actor(e.killer); if(a&&e.killer!==e.victim)o.kills[a.faction]=(o.kills[a.faction]??0)+1;}
   else if(e.e==='round_end'){done=true; last={t,team:e.team??null,why:e.why??null,score:[...m.teamScores()]};} }
  if(k%60===0&&m.mode?.teamScores){const q=[...m.teamScores()].map((x:any)=>x[1]); const j=JSON.stringify(q); if(mode==='elim'&&j!==o.lastScore){o.lastScore=j;o.rounds.push([+t.toFixed(0),...q]);}}
  if(mode==='koth'){ const q=m.mode as any, now=q.teamScores(); if(done||q.active!==cur){ o.hills.push([cur,+(t-since).toFixed(1),now.get('embers')-base[0],now.get('tide')-base[1]]); cur=q.active; since=t; base=[now.get('embers'),now.get('tide')]; } }
  if(done){o.end=last;break;} }
 o.wall=(Date.now()-t0)/1000; fs.writeFileSync(f,JSON.stringify(o)); console.log(mode,lay,seed,o.n,JSON.stringify(o.end),`${o.wall.toFixed(0)}s wall for ${o.secs.toFixed(0)}`,'arrivals',o.arr.length); }
