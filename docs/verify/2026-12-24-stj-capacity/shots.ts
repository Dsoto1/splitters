// Do shots meet the same things on two copies? Rounds at random points in and round placed props of one model, from random
// places within 9 m, each followed through up to five things: how far, what it is made of, how thick, which way its face looks.
//   node --experimental-transform-types --no-warnings shots.ts <a.json> <b.json> <model, on b> <rounds> [seed]
// Both copies are played with the props' real triangles, as a match with the client's models does.
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [fa, fb, model, count, seed = '1'] = process.argv.slice(2) as string[];
const reader = (f: string) => { try { return new Uint8Array(readFileSync(new URL(`../../../packages/client/public/${f}`, import.meta.url))); } catch { return null; } };
const play = (f: string) => {
  const map = s.loadMap(readFileSync(f, 'utf8')).map;
  return { map, m: new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 }, 7, { propMeshes: reader }) };
};
const [A, B] = [play(fa!), play(fb!)];
const at = B.map.entities.filter((e: any) => e.model === model);
const rnd = s.createRng(Number(seed));
const r = typeof rnd === 'function' ? rnd : () => rnd.next();
const follow = (m: any, from: any, u: any) => {
  const out: [number, string, number, number, number, number][] = [];
  let [o, left] = [from, 30];
  for (let k = 0; k < 5 && left > 0; k++) {
    const h = m.physics.raycastNormal(o, u, left);
    if (!h) break;
    const p = { x: o.x + u.x * h.dist, y: o.y + u.y * h.dist, z: o.z + u.z * h.dist };
    const e = m.exitPoint(p, u);
    const thick = e ? Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) : -1;
    out.push([h.dist, String(m.materialAt(h.handle, p)), thick, h.normal.x, h.normal.y, h.normal.z]);
    if (!e) break;
    left -= h.dist + thick;
    o = { x: e.x + u.x * 0.01, y: e.y + u.y * 0.01, z: e.z + u.z * 0.01 };
  }
  return out;
};
// A round that differs only in what a face is made of: do two solid boxes share that face there (either may answer)?
const boxes = s.buildMapGeometry(A.map).map((b: any) => s.boxBounds(b));
const shared = (p: any) => {
  let n = 0;
  for (const b of boxes) {
    const v = [p.x, p.y, p.z];
    if (v.every((q, k) => q > b.min[k] - 0.002 && q < b.max[k] + 0.002) && v.some((q, k) => Math.abs(q - b.min[k]) < 0.002 || Math.abs(q - b.max[k]) < 0.002)) n++;
  }
  return n > 1;
};
let same = 0, things = 0, worst = 0, ties = 0, inside = 0;
const odd: string[] = [], made: Record<string, number> = {};
const n = Number(count);
for (let i = 0; i < n; i++) {
  const e = at[Math.floor(r() * at.length)];
  const p = { x: e.position[0] + (r() - 0.5) * 6, y: e.position[1] + r() * 2.4, z: e.position[2] + (r() - 0.5) * 6 };
  const [a, h, d] = [r() * Math.PI * 2, (r() - 0.5) * 1.2, 1 + r() * 8];
  const u = { x: Math.cos(a) * Math.cos(h), y: Math.sin(h), z: Math.sin(a) * Math.cos(h) };
  const from = { x: p.x - u.x * d, y: p.y - u.y * d, z: p.z - u.z * d };
  const [x, y] = [follow(A.m, from, u), follow(B.m, from, u)];
  if (x[0]?.[0] === 0 && y[0]?.[0] === 0) { inside++; continue; } // (it would begin inside a wall, where no muzzle is)
  things += x.length;
  for (const q of x) made[q[1]] = (made[q[1]] ?? 0) + 1;
  const off = x.length !== y.length || x.some((q, k) => q[1] !== y[k]![1]) ? Infinity : Math.max(0, ...x.flatMap((q, k) => [0, 2, 3, 4, 5].map((j) => Math.abs((q[j] as number) - (y[k]![j] as number)))));
  if (off < 0.003) { same++; worst = Math.max(worst, off); }
  else if (x.length === y.length && x.every((q, k) => [0, 2, 3, 4, 5].every((j) => Math.abs((q[j] as number) - (y[k]![j] as number)) < 0.003)) && (() => {
    let gone = 0;
    return x.every((q, k) => {
      const p = { x: from.x + u.x * (gone + q[0]), y: from.y + u.y * (gone + q[0]), z: from.z + u.z * (gone + q[0]) };
      gone += q[0] + q[2] + 0.01;
      return q[1] === y[k]![1] || shared(p);
    });
  })()) ties++;
  else odd.push(`${JSON.stringify(from)} ${JSON.stringify(u)}\n     ${JSON.stringify(x)}\n     ${JSON.stringify(y)}`);
}
console.log(`${n - inside} rounds at ${at.length} places, ${things} things struck ${JSON.stringify(made)}: ${same} the same (within ${(worst * 1000).toFixed(2)} mm), ${ties} strike at the same places but on a face two boxes share and read as either's material, ${odd.length} differ`);
for (const o of odd.slice(0, 5)) console.log('  ', o.slice(0, 900));
process.exit(0);
