// course-move.mjs <map before step 41> <map after step 42> <list out> ['{options}']: writes step 79 from what steps 41 and 42 laid: the drill course turned by
// a quarter as one, the red tower as it stands, the oaks and grenades back. X0, Z0: where the course's middle goes; y1: the level ground of the first half and
// the tower; line: the ground under the second half, from [x, y] to [x, y] (one degree: MapMaker tilts a block in whole degrees); each obstacle stands level at
// its own middle on it. A strip is given 1.76 m smaller than it shall be: MapMaker brings every grid point within 2.5 m of it to its height.
import {readFileSync,writeFileSync} from 'node:fs';
const [before,after,out,opt='{}']=process.argv.slice(2);const o={X0:-160,Z0:78.7,y1:-1.5,y2:-1.05,cell:[-23,9],turn:90,cut:0,plateaus:null,line:[[-132.5,-1.39],[-100,-0.8227]],blend:1,comment:"St. Jasper's step 79 (SEED=238): the drill course and the red tower move to the grass between the field and the north road. The owner chose the place (26 December 2026, 18:51 UTC).",...JSON.parse(opt)};
const A=JSON.parse(readFileSync(before)),B=JSON.parse(readFileSync(after));const old=new Map(A.entities.map(e=>[e.id,e]));
const added=B.entities.filter(e=>!old.has(e.id)),moved=B.entities.filter(e=>old.has(e.id)&&JSON.stringify(old.get(e.id))!==JSON.stringify(e));
const tower=B.setPieces.find(p=>p.piece==='setpiece.rappel_tower');
const th=Math.PI/180,u=[Math.sin(th),Math.cos(th)],v=[Math.cos(th),-Math.sin(th)],O=[-177.55,-22.9];const r2=n=>Math.round(n*100)/100;
const [[xa,ya],[xb,yb]]=o.line,rise=(yb-ya)/(xb-xa),line=x=>ya+(x-xa)*rise;const MID=[30.3,36.3,43.3,42.7,45.9,50.9,55.7];const mid=(e,s)=>e.kind==='block'&&e.size[2]>20?s:MID.filter(m=>m!==43.3).reduce((b,m)=>Math.abs(m-s)<Math.abs(b-s)?m:b,30.3);
const steps=[];const note=text=>steps.push({op:'note',text});
note('The drill course and the red tower move from the field\'s west sideline to the grass between the field and the north road: the same pieces, turned by a quarter as one, the tower by the road junction. First the field gets back what stood there before steps 41 and 42');
for(const e of moved){const p=old.get(e.id);steps.push({op:'move',what:p.kind==='pickup'?'the grenades back to their old place':'an oak back to its place on the field',id:e.id,to:p.position});}
note('Level ground for the tower with the first half of the course; under the second half the lawn keeps its own gentle rise, only evened out; the footpath passes between them');
const PL=o.plateaus??[[[-183.24,69.26],[-174.26,73.24],o.y1],[[-175.74,76.76],[-146.76,80.74],o.y1]];
for(const [from,to,y] of PL)steps.push({op:'plateau',from,to,y,blend:o.blend,snap:false});
steps.push({op:'ramp',from:[xa+1.76,78.75],to:[xb-1.76,78.75],width:3.98,fromY:Math.round(line(xa+1.76)*100)/100,toY:Math.round(line(xb-1.76)*100)/100,blend:o.blend});
note('The tower: red wall and pebbles to the campus, its back to the boundary, its door to the course');
steps.push({op:'spmove',id:tower.id,to:[o.cell[0],o.cell[1],null]});
steps.push({op:'seat',id:tower.id,at:'free',y:r2((o.yt??o.y1)-0.01)});
note('The course, west to east, in its own order and at its own distances');
for(const e of added){const d=[e.position[0]-O[0],e.position[2]-O[1]],s=d[0]*u[0]+d[1]*u[1],r=d[0]*v[0]+d[1]*v[1];const T=o.turn*Math.PI/180,a=s-(s>20?o.cut:0);const X=o.X0+a;const long=e.kind==='block'&&e.size[2]>20&&s>20;const dy=(s<20?o.y1:line(o.X0+mid(e,s)))+1.09;const deg=Math.round(e.yaw/th)+o.turn-1;
 steps.push({op:'move',id:e.id,to:[r2(o.X0+a*Math.sin(T)+r*Math.cos(T)),Math.round((e.position[1]+dy)*1000)/1000,r2(o.Z0+a*Math.cos(T)-r*Math.sin(T))],facing:((deg%360)+360)%360,...(long?{fields:{Pitch:1}}:{})});}
note('Their heights last: moving a thing beds it on the ground, and the upper logs lie on the lower ones');
for(const q of steps.filter(q=>q.op==='move'&&/^(prop|block)_/.test(q.id)&&q.facing!==undefined))steps.push({op:'move',id:q.id,to:[null,q.to[1],null]});
writeFileSync(out,JSON.stringify({$comment:o.comment,steps},null,1)+'\n');console.log(steps.length,'steps,',added.length,'things,',moved.length,'put back');
