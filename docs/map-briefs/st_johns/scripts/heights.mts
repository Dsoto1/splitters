// heights.mts <tree> <map> <list.json>: what each thing placed by a list stands on: its own height, the highest floor under its middle and corners, the lawn there
import { readFileSync } from 'node:fs';
const S: any = await import(process.argv[2] + '/packages/shared/src/index.ts');
const r = S.loadMap(readFileSync(process.argv[3]!, 'utf8')); const list = JSON.parse(readFileSync(process.argv[4]!, 'utf8')).steps;
const boxes = S.buildMapGeometry(r.map);
for (const s of list) if (s.op === 'place' && s.pick.startsWith('prop:')) {
  const m = s.pick.slice(5); const e = r.map.entities.find((q: any) => q.kind === 'prop' && q.model === m && Math.hypot(q.position[0] - s.pos[0], q.position[2] - s.pos[2]) < 0.35 && Math.abs(q.position[1] - s.pos[1]) < 1.5);
  if (!e) { console.log('MISSING', m, s.pos); continue; }
  const [x, y, z] = e.position; let top = -99, who = '';
  for (const b of boxes) { const q = S.boxBounds(b); if (q.min[0] <= x && q.max[0] >= x && q.min[2] <= z && q.max[2] >= z && q.max[1] <= y + 0.6 && q.max[1] > top) { top = q.max[1]; who = String(b.sourceId ?? b.kind); } }
  const g = S.terrainHeightAt(r.map.terrain, x, z);
  console.log(Math.abs(y - top) > 0.02 ? '**' : '  ', m.padEnd(24), [x, y, z].map((v) => +v.toFixed(3)).join(', ').padEnd(24), 'floor', top.toFixed(3), who.slice(0, 34).padEnd(34), 'lawn', g?.toFixed(3), 'wanted', s.pos[1]);
}
