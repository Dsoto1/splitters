// Pieces of the two asset packs that are to leave the game (content/props/kenney-*, quaternius-*), kind by kind, set pieces laid out:
//   node --experimental-transform-types --no-warnings old-packs.mts <today's map.json> <copy.json> …
// Ends with 1 if a copy holds more of a kind than the first map does (owner: not one more of them).
import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
const s: any = await import('../../../packages/shared/src/index.ts');
const packs = new URL('../../../content/props/', import.meta.url), old = new Set<string>();
for (const f of readdirSync(packs)) if (/^(kenney|quaternius)-/.test(f)) for (const p of JSON.parse(readFileSync(new URL(f, packs), 'utf8')).props) old.add(`prop.${p.id}`);
const count = (f: string) => {
  const m = new Map<string, number>();
  for (const e of s.loadMap(readFileSync(f, 'utf8')).map.entities) if (e.kind === 'prop' && old.has(e.model)) m.set(e.model, (m.get(e.model) ?? 0) + 1);
  return { name: basename(f, '.json'), m, all: [...m.values()].reduce((a, b) => a + b, 0) };
};
const [first, ...copies] = process.argv.slice(2).map(count);
if (!old.size || !first) throw new Error('no packs or no map');
let more = 0;
for (const c of copies) {
  const up = [...c.m].filter(([k, n]) => n > (first.m.get(k) ?? 0));
  more += up.length;
  console.log(`${c.name}: ${c.all} pieces of the two old packs (${first.name}: ${first.all})${up.length ? `, MORE than there: ${up.map(([k, n]) => `${k} ${n} (${first.m.get(k) ?? 0})`).join(', ')}` : ', none more of any kind'}; left: ${[...c.m].map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}`);
}
process.exit(more ? 1 : 0);
