import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; const T=new URL('../../..', import.meta.url).pathname.replace(/\/$/, ''); const S:any=await import(T+'/packages/shared/src/index.ts');
const old:any={}; for(const f of readdirSync(T+'/content/props')) if(/^(kenney|quaternius)-/.test(f)) for(const p of JSON.parse(readFileSync(T+'/content/props/'+f,'utf8')).props) old['prop.'+p.id]={pack:f.slice(0,-5),name:p.displayName??p.name??p.id};
const al=new Map(S.KIT_ALIASES.map((a:any)=>[a.from,a.model])); const ours:any={};
for(const f of readdirSync(T+'/content/kitprops').filter(f=>f.endsWith('.json'))) for(const p of JSON.parse(readFileSync(T+'/content/kitprops/'+f,'utf8')).props??[]) for(const m of JSON.stringify(p.notes??{}).matchAll(/`?(prop\.[a-z0-9_]+)`?/g)) (ours[m[1]!]??=new Set()).add(p.id);
const cnt:any={}, set:any={}; let maps=0; const files=readdirSync(T+'/maps').filter(f=>f.endsWith('.json')&&f!=='index.json');
for(const f of files){ const r=S.loadMap(readFileSync(T+'/maps/'+f,'utf8')); if(!r.ok){console.log('not loaded',f);continue;} maps++; const n=f.slice(0,-5); for(const e of r.map.entities) if(e.kind==='prop'&&old[e.model]) { (cnt[e.model]??={})[n]=(cnt[e.model][n]??0)+1; if(String(e.id).startsWith('sp_')) set[e.model]=(set[e.model]??0)+1; } }
const sum=(o:any)=>Object.values(o).reduce((a:any,b:any)=>a+b,0);
const rows=Object.entries(cnt).map(([id,m]:any)=>{ const p=S.getProp(id); return {id,pack:old[id].pack,name:p?.displayName,cat:p?.category,size:p?.size,n:sum(m),maps:m,set:set[id]??0,ours:[...(ours[id]??[])],alias:al.get(id)??null,col:!!p?.collision,brk:p?.breakable??null}; }).sort((a:any,b:any)=>b.n-a.n);
writeFileSync(process.argv[2] ?? '/dev/null',JSON.stringify(rows,null,1)); console.log(maps,'maps',rows.length,'kinds',rows.reduce((a:any,r:any)=>a+r.n,0),'placements; with ours',rows.filter((r:any)=>r.ours.length).length,rows.filter((r:any)=>r.ours.length).reduce((a:any,r:any)=>a+r.n,0));
for(const r of rows) console.log(r.n,Object.keys(r.maps).length,r.id.slice(5),'|',r.name,'|',r.size.map((v:number)=>+v.toFixed(1)).join('x'),'|',r.pack.replace('quaternius','Q').replace('kenney','K'),'|',r.ours.join(' '));
process.exit(0);
