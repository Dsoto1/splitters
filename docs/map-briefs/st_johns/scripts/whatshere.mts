// whatshere.mts <tree> <map> x0 x1 y0 y1 z0 z1: every solid box (blocks, props, terrain pieces) meeting the region, with its source
import { readFileSync } from 'node:fs'; const [tree, f, ...n] = process.argv.slice(2) as string[]; const [x0,x1,y0,y1,z0,z1] = n.map(Number) as number[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const m = S.loadMap(readFileSync(f!, 'utf8')).map; const E = new Map(m.entities.map((e: any) => [e.id, e]));
for (const [t, L] of [['geo', S.buildMapGeometry(m)], ['props', S.propBoxes(m, true)], ['blocks', S.blockBoxes(m, true)]] as any) for (const b of L) { const B = S.boxBounds(b); const lo = B.min ?? B[0], hi = B.max ?? B[1]; const g = (v: any, i: number) => Array.isArray(v) ? v[i] : [v.x, v.y, v.z][i];
  if (g(hi,0) > x0! && g(lo,0) < x1! && g(hi,1) > y0! && g(lo,1) < y1! && g(hi,2) > z0! && g(lo,2) < z1!) { const e: any = E.get(b.sourceId); console.log(t, b.kind, [0,1,2].map((i) => `${g(lo,i).toFixed(2)}..${g(hi,i).toFixed(2)}`).join(' '), b.sourceId, e ? `${e.kind} ${e.model ?? e.shape ?? ''} ${e.material ?? ''}` : ''); } }
process.exit(0);
