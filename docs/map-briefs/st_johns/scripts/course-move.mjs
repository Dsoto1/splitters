// Writes the move's step list from what steps 41 and 42 laid (before41 / after42 maps): a quarter turn of the whole course, the tower as it stands.
import {readFileSync,writeFileSync} from 'node:fs';
const [before,after,out,opt='{}']=process.argv.slice(2);const o={X0:-160,Z0:78.7,y1:-1.5,y2:-1.05,cell:[-23,9],turn:90,cut:0,plateaus:null,...JSON.parse(opt)};
const A=JSON.parse(readFileSync(before)),B=JSON.parse(readFileSync(after));const old=new Map(A.entities.map(e=>[e.id,e]));
const added=B.entities.filter(e=>!old.has(e.id)),moved=B.entities.filter(e=>old.has(e.id)&&JSON.stringify(old.get(e.id))!==JSON.stringify(e));
const tower=B.setPieces.find(p=>p.piece==='setpiece.rappel_tower');
const th=Math.PI/180,u=[Math.sin(th),Math.cos(th)],v=[Math.cos(th),-Math.sin(th)],O=[-177.55,-22.9];const r2=n=>Math.round(n*100)/100;
const steps=[];const note=text=>steps.push({op:'note',text});
note('The drill course and the red tower move from the field\'s west sideline to the grass between the field and the north road: the same pieces, turned by a quarter as one, the tower by the road junction. First the field gets back what stood there before steps 41 and 42');
for(const e of moved){const p=old.get(e.id);steps.push({op:'move',what:p.kind==='pickup'?'the grenades back to their old place':'an oak back to its place on the field',id:e.id,to:p.position});}
note('Level ground for the tower with the first half of the course, and for the second half; the footpath passes between them');
const PL=o.plateaus??[[[-185,67.5],[-172.5,75],o.y1],[[-177.5,75],[-145,82.5],o.y1],[[-132.5,75],[-100,82.5],o.y2]];
for(const [from,to,y] of PL)steps.push({op:'plateau',from,to,y,blend:3,snap:false});
note('The tower: red wall and pebbles to the campus, its back to the boundary, its door to the course');
steps.push({op:'spmove',id:tower.id,to:[o.cell[0],o.cell[1],null]});
steps.push({op:'seat',id:tower.id,at:'free',y:r2((o.yt??o.y1)-0.01)});
note('The course, west to east, in its own order and at its own distances');
for(const e of added){const d=[e.position[0]-O[0],e.position[2]-O[1]],s=d[0]*u[0]+d[1]*u[1],r=d[0]*v[0]+d[1]*v[1];const T=o.turn*Math.PI/180,a=s-(s>20?o.cut:0);const dy=(s<20?o.y1:o.y2)+1.09;const deg=Math.round(e.yaw/th)+o.turn-1;
 steps.push({op:'move',id:e.id,to:[r2(o.X0+a*Math.sin(T)+r*Math.cos(T)),Math.round((e.position[1]+dy)*1000)/1000,r2(o.Z0+a*Math.cos(T)-r*Math.sin(T))],facing:((deg%360)+360)%360});}
note('Their heights last: moving a thing beds it on the ground, and the upper logs lie on the lower ones');
for(const q of steps.filter(q=>q.op==='move'&&/^(prop|block)_/.test(q.id)&&q.facing!==undefined))steps.push({op:'move',id:q.id,to:[null,q.to[1],null]});
writeFileSync(out,JSON.stringify({$comment:'DRAFT on a copy only (SEED=238): the move of the drill course and the red tower.',steps},null,1)+'\n');console.log(steps.length,'steps,',added.length,'things,',moved.length,'put back');
