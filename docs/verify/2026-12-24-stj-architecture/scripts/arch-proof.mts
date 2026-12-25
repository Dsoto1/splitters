// arch-proof.mts: what a patch to the dressed fronts changes, and what it leaves alone (patches/arch-ring.patch, and front-bands.patch on top
// of it). From a checkout without the patch, then from one with it:
//   node --experimental-transform-types --no-warnings <here>/arch-proof.mts <out.json> [more maps…]
// and then: … arch-proof.mts --compare <before.json> <after.json>
// Every map of maps/ and maps/templates/ (and the maps named), and one room per front and edge style on all four sides, of one and two
// storeys, alone and beside an open yard: hashes and counts of what collides (the walls parapetsOf is given are these) and of what is only drawn.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

type Entry = { collides: string; collidesN: number; drawn: string; drawnN: number };
const args = process.argv.slice(2);
if (args[0] === '--compare') {
  const [before, after] = [args[1]!, args[2]!].map((f) => JSON.parse(readFileSync(f, 'utf8')) as Record<string, Entry>);
  const names = Object.keys(before!);
  const styles: Record<string, number> = {}, fronts: Record<string, number> = {};
  for (const kind of ['map', 'room']) {
    const mine = names.filter((n) => n.startsWith(kind));
    const collides = mine.filter((n) => before![n]!.collides !== after![n]!.collides);
    const drawn = mine.filter((n) => before![n]!.drawn !== after![n]!.drawn);
    console.log(`${mine.length} ${kind}s: collision differs on ${collides.length}, what is drawn on ${drawn.length}`);
    if (kind === 'map') for (const n of drawn) console.log(`  ${n.slice(4)}: ${before![n]!.collidesN} boxes collide; drawn only ${before![n]!.drawnN} -> ${after![n]!.drawnN}`);
    else for (const n of drawn) { const [, front, style] = n.split(' ') as [string, string, string]; styles[style] = (styles[style] ?? 0) + 1; fronts[front] = (fronts[front] ?? 0) + 1; }
  }
  console.log('  rooms drawn otherwise, by edge style:', styles);
  console.log('  and by front:', fronts);
  process.exit(0);
}
const root = process.cwd();
const S = await import(`${root}/packages/shared/src/index.ts`);
const { makeMap } = await import(`${root}/packages/shared/test/helpers.ts`);
const hash = (x: unknown) => createHash('sha256').update(JSON.stringify(x)).digest('hex').slice(0, 16);
const out: Record<string, Entry> = {};
const add = (name: string, map: unknown) => {
  const [solid, drawn] = [S.buildMapGeometry(map), S.buildMapDecor(map)];
  out[name] = { collides: hash(solid), collidesN: solid.length, drawn: hash(drawn), drawnN: drawn.length };
};
const files = ['maps', 'maps/templates'].flatMap((d) => readdirSync(d).filter((f) => f.endsWith('.json')).map((f) => `${d}/${f}`));
for (const f of [...files, ...args.slice(1)]) {
  const loaded = S.loadMap(readFileSync(f, 'utf8'));
  if (loaded.ok) add(`map ${f}`, loaded.map);
  else console.log(`${f} does not load`);
}
for (const facade of S.FACADES) for (const style of S.EDGE_STYLES) for (const storeys of [1, 2]) for (const yard of [false, true]) {
  const edges = Object.fromEntries(['N', 'E', 'S', 'W'].map((side) => [`0,0,0:${side}`, style]));
  const tiles: object[] = Array.from({ length: storeys }, (_, z) => ({ id: `hall${z}`, tile: 'core.room', x: 0, y: 0, z, rotation: 0, options: { facade, ceiling: 'roof' }, edges }));
  if (yard) tiles.push({ id: 'yard', tile: 'core.yard', x: 0, y: 1, z: 0, rotation: 0 });
  add(`room ${facade} ${style} ${storeys}${yard ? ' yard' : ''}`, makeMap(tiles, [[0, 0, 0]]));
}
writeFileSync(args[0]!, JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, 'maps and rooms');
process.exit(0);
