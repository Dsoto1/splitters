// What a fence or wall does to sight and to rounds, on two copies of a map: who sees whom across a piece of ground, and what a round meets on
// the same lines.
//   node --experimental-transform-types --no-warnings fence.mts <before.json> <after.json> <x0> <z0> <x1> <z1> [model of the fence, on after] [step, 3 m]
// Bodies stand on every free spot of a grid over the rectangle and 45 m round it. Each pair up to 90 m apart, one of them inside the rectangle
// or the line between them crossing it: eye (1.62 m) to chest (1.2 m), by the game's own sight line (bots; no leaves of plants that hide). On the
// pairs that see each other on <after>, a sample of rounds is followed as a match does it, on both copies: through up to four things, the energy each
// takes (sim/gunplay.ts), against the props' real triangles. Prints counts, the longest new lines and what stops or slows the rounds.
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
const G: any = await import('../../../packages/shared/src/sim/gunplay.ts');
await s.initPhysics();
await M.initNavigation();
const [fa, fb, ...rest] = process.argv.slice(2) as string[];
const [x0, z0, x1, z1] = rest.slice(0, 4).map(Number) as [number, number, number, number], model = rest[4], step = Number(rest[5] ?? 3);
const reader = (f: string) => { try { return new Uint8Array(readFileSync(new URL(`../../../packages/client/public/${f}`, import.meta.url))); } catch { return null; } };
const play = (f: string) => {
  const map = s.loadMap(readFileSync(f, 'utf8')).map;
  return { map, m: new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 }, 7, { propMeshes: reader }) };
};
const [A, B] = [play(fa!), play(fb!)];
const WIDE = 45, FAR = 90, down = { x: 0, y: -1, z: 0 };
/** The ground a standard body stands on there on both copies, from 2.2 m up; none in a wall, on a roof or off the map. */
const stand = (P: any, x: number, z: number) => {
  const d = P.m.physics.moveRay({ x, y: 2.2, z }, down, 5);
  if (d === null) return null;
  const y = 2.2 - d;
  return y > 1.2 || !P.m.physics.moveClear({ x: x - 0.3, y: y + 0.35, z: z - 0.3 }, { x: x + 0.3, y: y + 1.7, z: z + 0.3 }) ? null : y;
};
const spots: { x: number; y: number; z: number; in: boolean }[] = [];
for (let x = x0 - WIDE; x <= x1 + WIDE; x += step) for (let z = z0 - WIDE; z <= z1 + WIDE; z += step) {
  const [a, b] = [stand(A, x, z), stand(B, x, z)];
  if (a !== null && b !== null && Math.abs(a - b) < 0.4) spots.push({ x, y: b, z, in: x > x0 && x < x1 && z > z0 && z < z1 });
}
/** Whether the line from p to q crosses the rectangle. */
const crosses = (p: any, q: any) => {
  let [t0, t1] = [0, 1];
  for (const [o, d, lo, hi] of [[p.x, q.x - p.x, x0, x1], [p.z, q.z - p.z, z0, z1]] as const) {
    if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) return false; continue; }
    const [a, b] = [(lo - o) / d, (hi - o) / d].sort((m, n) => m - n) as [number, number];
    [t0, t1] = [Math.max(t0, a), Math.min(t1, b)];
  }
  return t0 < t1;
};
const eye = (p: any) => ({ x: p.x, y: p.y + 1.62, z: p.z }), chest = (p: any) => ({ x: p.x, y: p.y + 1.2, z: p.z });
const kinds = { 'into it or out of it': (p: any, q: any) => p.in !== q.in, 'both inside': (p: any, q: any) => p.in && q.in, 'right across it': (p: any, q: any) => !p.in && !q.in };
const seen: Record<string, any> = Object.fromEntries(Object.keys(kinds).map((k) => [k, { pairs: 0, before: 0, after: 0, gone: 0, far: [0, 0], fresh: [] }]));
const lines: [any, any][] = [];
for (const p of spots) for (const q of spots) {
  if (p === q) continue;
  const d = Math.hypot(p.x - q.x, p.z - q.z);
  if (d > FAR || !crosses(p, q)) continue;
  const k = seen[Object.entries(kinds).find(([, f]) => f(p, q))![0]], [a, b] = [A, B].map((P) => P.m.physics.lineOfSight(eye(p), chest(q)));
  k.pairs++; k.before += +a; k.after += +b; k.gone += +(a && !b); k.far[0] += +(a && d > 50); k.far[1] += +(b && d > 50);
  if (b && !a) k.fresh.push([d, p, q]);
  if (b) lines.push([p, q]);
}
const at = (p: any) => `(${p.x.toFixed(0)}, ${p.z.toFixed(0)})`, pct = (n: number, of: number) => `${((100 * n) / Math.max(1, of)).toFixed(1)} %`;
console.log(`${spots.length} spots, ${spots.filter((p) => p.in).length} of them inside`);
for (const [name, k] of Object.entries(seen)) {
  k.fresh.sort((a: any, b: any) => b[0] - a[0]);
  console.log(`${name}: ${k.pairs} lines; one sees the other on ${pct(k.before, k.pairs)} before, ${pct(k.after, k.pairs)} after (${k.fresh.length} new, ${k.gone} gone); over 50 m ${k.far[0]} before, ${k.far[1]} after; longest new ${k.fresh.slice(0, 3).map((f: any) => `${f[0].toFixed(0)} m ${at(f[1])} to ${at(f[2])}`).join(', ') || 'none'}`);
}
// Starts, flags and hills: whoever comes into the match there, whom does he see now that he didn't before?
const marks = B.map.entities.filter((e: any) => ['spawn', 'flag', 'hill'].includes(e.kind) && A.map.entities.some((x: any) => x.id === e.id)).map((e: any) => ({ x: e.position[0], y: e.position[1], z: e.position[2], who: `${e.kind}${e.faction ? ` of ${e.faction}` : ''} ${e.id}`, start: e.kind === 'spawn' }));
const fresh: string[] = [], shut: string[] = [];
let starts = 0;
for (const [i, p] of marks.entries()) for (const q of marks.slice(i + 1)) {
  if (!p.start && !q.start) continue;
  const [a, b] = [A, B].map((P) => P.m.physics.lineOfSight(eye(p), chest(q)) || P.m.physics.lineOfSight(eye(q), chest(p)));
  starts += +b;
  if (a !== b) (b ? fresh : shut).push(`${p.who} ${at(p)} and ${q.who} ${at(q)}, ${Math.hypot(p.x - q.x, p.z - q.z).toFixed(0)} m`);
}
console.log(`starts, flags and hills (${marks.length}): ${starts} pairs see each other after; new: ${fresh.length}${fresh.length ? ` (${fresh.slice(0, 12).join('; ')})` : ''}; gone: ${shut.length}${shut.length ? ` (${shut.slice(0, 6).join('; ')})` : ''}`);
// The rounds: eye to chest on lines both copies' sight allows, or (new ones) this one's.
const rnd = s.createRng(5), r = typeof rnd === 'function' ? rnd : () => rnd.next();
const own = (P: any, h: number, p: any) => { const b = P.m.physics.boxAt(h); return b ? `${b.kind}${b.sourceId ? ` ${P.map.entities.find((e: any) => e.id === b.sourceId)?.model ?? b.sourceId}` : ''}` : 'other'; };
const GUNS: [string, number][] = [...new Map((s.WEAPONS ? Object.values(s.WEAPONS) : []).map((w: any) => [w.id, w])).values()].map((w: any) => [w.id, G.gunplayOf(w).ballistic?.energy ?? 0] as [string, number]).filter(([, e]) => e > 0).sort((a, b) => a[1] - b[1]);
const pick = GUNS.length ? [GUNS[0]!, GUNS[GUNS.length >> 1]!, GUNS.at(-1)!] : [['a weak round', 500], ['a rifle round', 1500], ['a strong round', 3000]] as [string, number][];
const ROUNDS = 6000;
for (const P of [A, B]) {
  let free = 0, slowed = 0;
  const stops: Record<string, number> = {}, met: Record<string, number> = {}, kept: Record<string, number> = {};
  for (let i = 0; i < ROUNDS; i++) {
    const [p, q] = lines[Math.floor(r() * lines.length)]!;
    const [a, b] = [eye(p), chest(q)], j = { x: b.x + (r() - 0.5) * 0.4, y: b.y + (r() - 0.5) * 0.6, z: b.z + (r() - 0.5) * 0.4 };
    const len = Math.hypot(j.x - a.x, j.y - a.y, j.z - a.z), u = { x: (j.x - a.x) / len, y: (j.y - a.y) / len, z: (j.z - a.z) / len };
    let o = a, left = len - 0.3, things = 0;
    const energy = pick.map(([, e]) => e as number | null);
    for (let n = 0; n < 5 && left > 0; n++) {
      const h = P.m.physics.raycastNormal(o, u, left);
      if (!h) break;
      const w = { x: o.x + u.x * h.dist, y: o.y + u.y * h.dist, z: o.z + u.z * h.dist }, e = n < 4 ? P.m.exitPoint(w, u) : null, thick = e ? Math.hypot(e.x - w.x, e.y - w.y, e.z - w.z) : Infinity;
      const mat = P.m.materialAt(h.handle, w), name = own(P, h.handle, w);
      met[name] = (met[name] ?? 0) + 1;
      things++;
      for (const [g, v] of energy.entries()) if (v !== null) energy[g] = e ? G.penetrate(v, mat, Math.max(thick, P.m.physics.boxAt(h.handle)?.thick ?? 0)) : null;
      if (energy.every((v) => v === null)) { stops[name] = (stops[name] ?? 0) + 1; break; }
      left -= h.dist + thick;
      o = { x: e!.x + u.x * 0.01, y: e!.y + u.y * 0.01, z: e!.z + u.z * 0.01 };
    }
    if (!things) free++; else slowed++;
    for (const [g, [name, e]] of pick.entries()) kept[name] = (kept[name] ?? 0) + (energy[g] === null ? 0 : (energy[g] as number) / e);
  }
  const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} ${pct(n, ROUNDS)}`).join(', ');
  console.log(`${P === A ? 'before' : 'after'}: ${ROUNDS} rounds on lines open to sight after: ${pct(free, ROUNDS)} meet nothing; of a round's energy arrives on average ${pick.map(([n, e]) => `${pct(kept[n]!, ROUNDS)} (${n}, ${e})`).join(', ')}; they meet ${top(met) || 'nothing'}; stopped for good by ${top(stops) || 'nothing'}`);
}
if (model) {
  const e = B.map.entities.find((x: any) => x.model === model), n = B.m.physics.propShotColliders;
  console.log(`${model}: ${e ? `stands at ${e.position.map((v: number) => v.toFixed(1)).join(', ')}` : 'not on the map'}; colliders tested by triangles on the whole map: ${A.m.physics.propShotColliders} before, ${n} after`);
}
process.exit(0);
