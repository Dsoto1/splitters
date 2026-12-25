// Where does one copy differ from another? Every thing on the map (set pieces laid out) and every solid box of the match, compared by value, ids
// left out; what stands on one copy only is put down to the buildings of buildings.mts, or to its square of 10 m outside them.
//   node --experimental-transform-types --no-warnings touched.mts <a.json> <b.json> <folder buildings.mts wrote>     from the checkout's root
// check.sh lets bodies loose in just these buildings with BUILDINGS=touched: everywhere else the match is the one it was, box for box.
import { readdirSync, readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const [fa, fb, dir] = process.argv.slice(2) as [string, string, string];
await s.initPhysics();
const things = (file: string) => {
  const r = s.loadMap(readFileSync(file, 'utf8')), out = new Map<string, number[]>();
  if (!r.ok) throw new Error(`${file}: ${r.issues[0]?.message}`);
  const nameless = (e: any) => JSON.stringify({ ...e, id: undefined, setPiece: undefined, sourceId: undefined, entity: undefined, prop: undefined });
  for (const e of r.map.entities) if (e.position) out.set(nameless(e), e.position);
  for (const b of [...s.buildMapGeometry(r.map), ...s.propBoxes(r.map, true), ...s.blockBoxes(r.map, true)]) out.set(`box ${nameless(b)}`, b.min.map((v: number, i: number) => (v + b.max[i]) / 2));
  return out;
};
const a = things(fa), b = things(fb);
const places = [...[...a].filter(([k]) => !b.has(k)), ...[...b].filter(([k]) => !a.has(k))].map(([, p]) => p);
const buildings = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => ({ name: f.slice(0, -5), box: JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')).box }));
const hit = new Map<string, number>(), outside = new Map<string, number>(), count = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
for (const [x, , z] of places as [number, number, number][]) {
  const at = buildings.filter(({ box: q }) => x >= q.x0 - 2 && x <= q.x1 + 2 && z >= q.z0 - 2 && z <= q.z1 + 2);
  if (at.length) for (const { name } of at) count(hit, name);
  else count(outside, `(${Math.floor(x / 10) * 10}, ${Math.floor(z / 10) * 10})`);
}
console.log(`touched: ${[...hit.keys()].join(' ')}`);
console.log(`${a.size} and ${b.size} things and boxes, ${places.length} on one copy only; in and round ${[...hit].map(([k, n]) => `${k} ${n}`).join(', ') || 'no building'}`);
console.log(`outside every building, squares of 10 m from (x, z) on: ${[...outside].map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`);
