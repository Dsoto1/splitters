// Do two copies have the same solid boxes? Size, place, turn and what each is made of; order and ids don't count.
//   node --experimental-transform-types --no-warnings same-boxes.ts <a.json> <b.json>
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const load = (f: string) => {
  const m = s.loadMap(readFileSync(f, 'utf8')).map;
  return [...s.buildMapGeometry(m), ...s.propBoxes(m, true), ...s.blockBoxes(m, true)];
};
// (A box turned by quarter turns is the unturned one with its sides changed: the same space.)
const flat = (b: any) => {
  const q = (b.yaw ?? 0) / (Math.PI / 2);
  if (b.pitch || b.roll || Math.abs(q - Math.round(q)) > 1e-4) return b;
  if (!(Math.round(q) & 1)) return { ...b, yaw: 0 };
  const [cx, cz, hx, hz] = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2, (b.max[0] - b.min[0]) / 2, (b.max[2] - b.min[2]) / 2];
  return { ...b, yaw: 0, min: [cx - hz, b.min[1], cz - hx], max: [cx + hz, b.max[1], cz + hx] };
};
const key = (b0: any, b = flat(b0)) => JSON.stringify([...b.min, ...b.max, b.yaw ?? 0, b.pitch ?? 0, b.roll ?? 0].map((v: number) => Math.round(v * 500) || 0)) + [b.kind, b.surface ?? b.material ?? '', !!b.lattice, !!b.bodyOnly, b.thick ?? ''].join();
const [a, b] = process.argv.slice(2).map(load) as [any[], any[]];
const bag = new Map<string, number>();
for (const x of a) bag.set(key(x), (bag.get(key(x)) ?? 0) + 1);
const extra: string[] = [];
for (const x of b) { const k = key(x); const n = bag.get(k) ?? 0; if (n) bag.set(k, n - 1); else extra.push(k); }
const gone = [...bag].filter(([, n]) => n > 0);
console.log(`${a.length} and ${b.length} boxes; ${gone.reduce((n, [, k]) => n + k, 0)} only in the first, ${extra.length} only in the second (to 2 mm)`);
for (const [k] of gone.slice(0, 4)) console.log('  first ', k);
for (const k of extra.slice(0, 4)) console.log('  second', k);
console.log('what a box carries:', Object.keys(a.find((x) => x.kind === 'prop') ?? {}).join(', '));
