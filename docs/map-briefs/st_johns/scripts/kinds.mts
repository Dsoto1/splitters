// kinds.mts <tree> <map> [pattern]: how often each kind of prop stands on the map (set pieces expanded, plants left out); with a pattern, where each one stands
import { readFileSync } from 'node:fs';
const T = process.argv[2]!; const S: any = await import(T + '/packages/shared/src/index.ts');
const r = S.loadMap(readFileSync(process.argv[3]!, 'utf8')); const m = new Map<string, any[]>();
for (const e of r.map.entities) if (e.kind === 'prop' && !String(e.model).startsWith('env.')) { const a = m.get(e.model) ?? []; a.push(e); m.set(e.model, a); }
const want = process.argv[4] ? new RegExp(process.argv[4]) : null;
if (!want) console.log([...m].sort((a, b) => a[1].length - b[1].length).map(([k, v]) => `${k} ${v.length}`).join(' · '));
else for (const [k, v] of m) if (want.test(k)) for (const e of v) console.log(k, e.id, (e.position ?? []).map((x: number) => +x.toFixed(2)).join(','), 'v', e.variant ?? '', String(e.id).startsWith('sp_') ? 'in a piece' : 'free');
