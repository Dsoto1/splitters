// A copy to measure on, not to land: every prop that can be shot apart is marked unbreakable, so the game may merge it with its
// neighbours (client game/propBatches.ts merges only what can't break). Shows what those pieces cost in draws; play changes with it.
//   node --experimental-transform-types --no-warnings merge-copy.ts <map.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const [from, to] = process.argv.slice(2) as [string, string];
const doc = JSON.parse(readFileSync(from, 'utf8'));
const map = s.loadMap(readFileSync(from, 'utf8')).map;
const free = new Map(doc.entities.map((e: any) => [e.id, e]));
let own = 0, parts = 0;
for (const e of map.entities) {
  if (e.kind !== 'prop' || !s.isBreakableProp(e, !!map.metadata.destruction) || e.model.startsWith('env.')) continue;
  const raw: any = free.get(e.id);
  if (raw) { raw.unbreakable = true; own++; continue; }
  // (A set piece's part: hidden there, and the same prop free in its place.)
  const p = doc.setPieces.find((q: any) => e.id.startsWith(`sp_${q.id}_`));
  const o = (p.overrides ??= {});
  o.hide = [...new Set([...(o.hide ?? []), Number(e.id.slice(`sp_${p.id}_`.length))])].sort((a: any, b: any) => a - b);
  const { health, ...same } = e;
  doc.entities.push({ ...same, id: `still_${parts++}`, unbreakable: true });
}
writeFileSync(to, JSON.stringify(doc, null, 2));
console.log(`${own} free props and ${parts} parts of set pieces can't break here`);
