// gym-roof.mts <tree> <map>…: how many shots straight down fall through the gym's curved roof, and how many level shots go through its high windows
const T=process.argv[2];
const S:any = await import(T+'/packages/shared/src/index.ts');
import {readFileSync} from 'node:fs';
await S.initPhysics();
for(const f of process.argv.slice(3)){
 const m=S.loadMap(readFileSync(f,'utf8')).map; const g:any=S.buildMapGeometry(m); const W=new S.PhysicsWorld(g.boxes??g,S.mapTerrainMesh(m),S.environmentShapes(m));
 let n=0,thru=0,lo=99,hi=-99; const bad:string[]=[]; let off=0;
 const R=32.4543478,YC=-22.1543478;
 for(let x=108.07;x<156;x+=0.31) for(let z=4.03;z<28;z+=0.071){ n++; const d=W.raycastWorld({x,y:30,z},{x:0,y:-1,z:0},60); const y=30-(d??99); if(y<7.9){thru++; if(bad.length<6) bad.push(`${x.toFixed(2)},${z.toFixed(2)}→${y.toFixed(2)}`);} else {lo=Math.min(lo,y);hi=Math.max(hi,y); const arc=YC+Math.sqrt(R*R-(z-16)**2)+0.06; if(z>4.4&&z<27.6) off=Math.max(off,Math.abs(y-arc));}}
 let w=0,open=0; for(let x=116.2;x<148;x+=0.13) for(const y of [5.2,6.0,6.6,7.0]) for(const [z0,dz] of [[8,-1],[24,1]] as const){ w++; const d=W.raycastWorld({x,y,z:z0},{x:0,y:0,z:dz},12); if(d==null||d>4.6) open++; }
 console.log(f.split('/').pop(),'down',n,'through the roof',thru,'heights',lo.toFixed(2),hi.toFixed(2),'farthest from the drawn curve',off.toFixed(3),bad.join(' '),'| level at the windows',w,'through',open,'| boxes',(g.boxes??g).length);
}
