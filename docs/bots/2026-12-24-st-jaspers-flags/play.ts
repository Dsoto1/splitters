// One Capture the Flag match on a copy: node play.ts <layout> <seed>... ; one JSON line each into out/<layout>-<seed>.json
import fs from 'node:fs'; const W='/home/user/wt/creep/packages/shared/src/'; const s: any = await import(W+'index.ts'); const M: any = await import(W+'match.ts'); const P:any = await import(W+'bots/profile.ts');
await M.initNavigation(); await s.initPhysics();
const S='/tmp/claude-0/s/944716166288/scratchpad/stj/'; const COURT=[5,-0.01,-5], PRYCE=[-108,8.05,-76], EMB=[-123.602,-1.068,-2.423], TID=[134.018,-0.386,-7.856];
const GYM=[132,0.05,16]; const LAY:any={B:[EMB,GYM],C:[PRYCE,GYM],Ax:[EMB,TID],Bx:[EMB,GYM],Cx:[PRYCE,GYM],A:[EMB,TID],Be:[COURT,TID],Bt:[EMB,COURT],Ce:[COURT,PRYCE],Ct:[PRYCE,COURT]};
const raw=fs.readFileSync(S+'m6.json','utf8');
const STAIRS=[{n:'west',x0:-140,x1:-132.6,z0:-84,z1:-68.5},{n:'middle',x0:-110,x1:-101,z0:-71,z1:-68.4},{n:'east',x0:-83.6,x1:-76,z0:-84,z1:-68.5}];
const inHall=(p:any)=>p.x>-140.5&&p.x<-75.5&&p.z>-84.5&&p.z<-59.5&&p.y>-1.5;
const stairOf=(p:any)=>STAIRS.find(k=>p.x>k.x0&&p.x<k.x1&&p.z>k.z0&&p.z<k.z1)?.n??null; const floorOf=(y:number)=>y<2?1:y<6?2:3;
export function load(lay:string){const r=s.loadMap(raw); const [e,t]=LAY[lay]; const X=lay.endsWith('x'); const sw=(q:any)=>X?(q==='embers'?'tide':q==='tide'?'embers':q):q; for(const x of r.map.entities) if(x.kind==='spawn'&&x.faction) x.faction=sw(x.faction); for(const x of r.map.entities) if(x.kind==='flag'){const b=x.team==='embers'?e:t; x.position=[...b]; x.team=sw(x.team);} return r.map;}
export function play(lay:string,seed:number,maxS=1100){
 const map=load(lay); const rules=s.rulesForMode(map,'core.ctf'); const m=new M.Match(map,rules,seed); const dealer=new P.ProfileDealer(); const total=rules.teamSizes[0]+rules.teamSizes[1];
 for(let i=0;i<total;i++) m.addBot(`bot${i}`,dealer.deal(m.nextBotTeam()),M.BOT_DIFFICULTIES?.normal??s.BOT_DIFFICULTIES.normal,true);
 const HZ=s.TICK_RATE; const ctf=m.mode; const o:any={lay,seed,hz:HZ,sides:m.teams.map((t:any)=>t.id),flags:[],kills:0,hallDeaths:[],cross:[],reach:{},sizeS:{},takesBySize:{},watch:{any:0,tick:0,own:0,longest:0,byStair:{}},end:null,secs:0};
 const born=new Map<number,number>(), last=new Map<number,any>(), reached=new Set<string>(), carr=new Map<string,any>(); let run=0;
 const cls=(c:any)=>{const z=c.size??c.move.size??1; return z<0.98?'small':z>1.02?'large':'standard'};
 for(let k=1;k<=maxS*HZ;k++){
  const pre=new Map(ctf.flags.map((f:any)=>[f.team,{...f.pos,carrier:f.carrier}])); const ev=m.step(); const t=k/HZ; o.secs=t;
  for(const e of ev){
   if(e.e==='spawn'){born.set(e.s,t);}
   else if(e.e==='flag'){const c=e.s===null?null:m.actor(e.s); const f=ctf.flags.find((q:any)=>q.team===e.team); const pr:any=pre.get(e.team); const at=e.a==='take'&&c?c.move.pos:e.a==='drop'?f.pos:e.a==='capture'&&c?c.move.pos:pr; o.flags.push({t:+t.toFixed(2),a:e.a,team:e.team,s:e.s,size:c?cls(c):null,life:c&&born.has(e.s)?+(t-born.get(e.s)!).toFixed(1):null,home:e.a==='take'?Math.hypot(pr.x-f.base.x,pr.z-f.base.z)<1:undefined,p:[at.x,at.y,at.z].map((n:number)=>+n.toFixed(1))}); if(e.a==='take'&&c)o.takesBySize[cls(c)]=(o.takesBySize[cls(c)]??0)+1;}
   else if(e.e==='kill'){o.kills++; const v=m.actor(e.victim); if(v&&inHall(v.move.pos)){const q=v.move.pos; const up=((q.y%4)+4)%4; o.hallDeaths.push({t:+t.toFixed(1),side:v.faction,p:[q.x,q.y,q.z].map((n:number)=>+n.toFixed(1)),fl:floorOf(q.y),stair:stairOf(q),on:stairOf(q)&&up>0.4&&up<3.6?1:0,own:e.killer===e.victim||e.killer===null?1:0});}}
   else if(e.e==='round_end'){o.end={t,team:e.team??null,why:e.why??null,score:m.teams.map((x:any)=>ctf.captures.get(x.id)??0),ot:ctf.overtimeEnd!==null};}
  }
  if(k%6===0){ const dt=6/HZ; let w=false; const byst=new Set<string>();
   for(const c of m.combatants()){ if(!c.alive) {last.delete(c.slot);continue;} const p=c.move.pos,z=cls(c); o.sizeS[z]=(o.sizeS[z]??0)+dt;
    const ef=ctf.flags.find((f:any)=>f.team!==c.faction); const life=`${c.slot}:${born.get(c.slot)??0}`; if(!reached.has('L'+life)){reached.add('L'+life);(o.reach[z]??={lives:0,near:0,at:0}).lives++;}
    const d=Math.hypot(p.x-ef.base.x,p.z-ef.base.z); if(Math.abs(p.y-ef.base.y)<2.5){ if(d<12&&!reached.has('N'+life)){reached.add('N'+life);o.reach[z].near++;} if(d<2&&!reached.has('T'+life)){reached.add('T'+life);o.reach[z].at++;}}
    const l=last.get(c.slot); if(inHall(p)){ const st=stairOf(p); if(st) (c as any).__st=st; if(l&&l.in){ const a=l.y<6,b=p.y<6; if(a!==b&&(c as any).__st) o.cross.push([c.faction,(c as any).__st,b?'down':'up',+t.toFixed(0)]); }
     // Watching a stair: standing on the third floor, looking at a flight below or at its head with nothing between.
     const v=l?Math.hypot(p.x-l.x,p.z-l.z)/dt:9; if(p.y>7&&v<0.5){const eye={x:p.x,y:p.y+1.55,z:p.z}; const fx=Math.sin(c.yaw??c.move.yaw??0),fz=Math.cos(c.yaw??c.move.yaw??0); for(const [n,x,y,zz] of HEADS){const dx=x-p.x,dz=zz-p.z,D=Math.hypot(dx,dz); if(D>22||D<0.5)continue; if(((dx*fx+dz*fz)/D)*SGN<Math.cos(0.6))continue; if(!m.physics.lineOfSight(eye,{x,y:y+1.2,z:zz}))continue; const own=ctf.flags.find((f:any)=>f.team===c.faction); if(LAY[lay].includes(PRYCE)&&Math.abs(own.base.y-8.05)<0.1){byst.add(n as string); w=true;} else o.watch.own+=dt; break;}} }
    last.set(c.slot,{x:p.x,y:p.y,z:p.z,in:inHall(p)}); }
   o.watch.tick+=dt; if(w){o.watch.any+=dt;run+=dt;o.watch.longest=Math.max(o.watch.longest,run);}else run=0; for(const n of byst)o.watch.byStair[n]=(o.watch.byStair[n]??0)+dt; }
  if(o.end)break;
 }
 return o; }
// Heads of the three stairs on floor three (where a climber's body comes into view)
const HEADS:any[]=[['west',-137.8,7,-72],['middle',-103,7,-69.7],['east',-78.2,7,-81]]; const SGN=Number(process.env.SGN??1);
if(/^[BC][et]$/.test(process.argv[2]??'')){console.log(process.argv[2],process.argv[3],'left out: the owner means the gym');process.exit(0);}
if(process.argv[2]){const seeds=process.argv.slice(3).map(Number); fs.mkdirSync(S+'out',{recursive:true}); for(const seed of seeds){const f=`${S}out/${process.argv[2]}-${seed}.json`; if(fs.existsSync(f))continue; const t0=Date.now(); const r=play(process.argv[2],seed,Number(process.env.MAXS??1300)); r.wall=(Date.now()-t0)/1000; fs.writeFileSync(f,JSON.stringify(r)); console.log(process.argv[2],seed,JSON.stringify(r.end),r.wall.toFixed(0)+'s wall for',r.secs.toFixed(0));}}
