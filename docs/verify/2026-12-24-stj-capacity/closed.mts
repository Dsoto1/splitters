// Which floors do the bots never get to? Every building's floors on a grid of half a metre: where a usual body can stand, and whether the
// bots have a way there from the first start and back. Spots without one are put together to places, and for each of them:
//   - does a player get out of it on foot? (The smallest body, 10 cm at a time over the floor, steps and all, until it stands where the
//     bots do.) If so it is a room a player is safe from bots in. The bots keep 0.8 m from everything, so 1.5 m between two chairs is
//     shut to them. If not, the room is shut to all, and may be meant so.
//   - is it the same on the other maps given? Ends with 1 if a place is not without a way on the last of them.
//   node --experimental-transform-types --no-warnings closed.mts <map.json> <folder of buildings.mts> [other maps …]
import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [file, boxes, ...others] = process.argv.slice(2) as string[];
type P = { x: number; y: number; z: number };
const ends = (w: P[] | null, p: P) => !!w?.length && Math.hypot(w.at(-1)!.x - p.x, w.at(-1)!.z - p.z) < 0.6 && Math.abs(w.at(-1)!.y - p.y) < 0.8;
const open = (f: string) => {
  const map = s.loadMap(readFileSync(f, 'utf8')).map;
  const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
  const start = match.nav.closestPoint(match.spawnPoints[0].pos, { x: 1, y: 1, z: 1 }), known = new Map<string, boolean>();
  const way = (a: P, b: P) => ends(match.nav.findPath(a, b, 0, false, 0, false, true), b);
  /** The bots' floor at a spot: do they get there and back? null: none of their floor there. */
  const bots = (p: P): boolean | null => {
    const q = match.nav.closestPoint(p, { x: 0.45, y: 0.5, z: 0.45 });
    if (!q) return null;
    const k = `${Math.round(q.x)},${Math.round(q.y)},${Math.round(q.z)}`;
    if (!known.has(k)) known.set(k, way(start, q) && way(q, start));
    return known.get(k)!;
  };
  return { name: basename(f, '.json'), match, bots };
};
const here = open(file!), there = others.map(open), { physics } = here.match, G = 0.5, STEP = 0.1, SMALL = Math.min(...Object.values<any>(s.BODY_SIZES).map((b) => b.scale));
/** The floor under a point the smallest body can stand on, at most `down` below it. */
const floor = (x: number, y: number, z: number, down: number): P | null => {
  const d = physics.raycastWorld({ x, y, z }, { x: 0, y: -1, z: 0 }, down);
  if (d === null || d === undefined || d < 0.02) return null;
  return physics.headroom({ x, y: y - d + 0.03, z }, s.PLAYER.height * SMALL, s.PLAYER.radius * SMALL) ? { x, y: y - d, z } : null;
};
/** On foot from these spots, step by step: where does a body first stand where the bots get to? */
const wayOut = (from: P[]): P | null => {
  const key = (x: number, y: number, z: number) => `${Math.round(x / STEP)},${Math.round(z / STEP)},${Math.round(y)}`;
  const next = [...from], seen = new Set(from.map((p) => key(p.x, p.y, p.z)));
  for (let i = 0; i < next.length && i < 60000; i++) {
    const p = next[i]!;
    if (here.bots(p)) return p;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = p.x + dx * STEP, z = p.z + dz * STEP, k = key(x, p.y, z);
      if (seen.has(k)) continue;
      seen.add(k);
      const q = floor(x, p.y + 0.6, z, 1.4);
      if (q && Math.abs(q.y - p.y) <= 0.35) next.push(q);
    }
  }
  return null;
};
let all = 0, shut = 0, safe = 0, worse = 0;
const f1 = (n: number) => n.toFixed(1);
console.log(`${here.name}: floors without a way for the bots${there.length ? `, beside ${there.map((t) => t.name).join(' and ')}` : ''}`);
for (const f of readdirSync(boxes!).filter((f) => f.endsWith('.json')).sort()) {
  const b = JSON.parse(readFileSync(`${boxes}/${f}`, 'utf8')).box, closed: P[] = [];
  for (let x = b.x0 + G / 2; x < b.x1; x += G) for (let z = b.z0 + G / 2; z < b.z1; z += G) for (let y = b.y1; y > b.y0; ) {
    // Down from the box's top, floor by floor; only floors with a roof over them (indoors).
    const d = physics.raycastWorld({ x, y, z }, { x: 0, y: -1, z: 0 }, y - b.y0);
    if (d === null || d === undefined) break;
    const p = { x, y: y - d, z };
    y = p.y - 0.3;
    if (d < 0.05 || physics.raycastWorld({ x, y: p.y + 0.1, z }, { x: 0, y: 1, z: 0 }, 9) === null || !physics.headroom({ x, y: p.y + 0.03, z }, s.PLAYER.height, s.PLAYER.radius)) continue;
    const got = here.bots(p);
    if (got === null) continue;
    all++;
    if (!got) closed.push(p);
  }
  shut += closed.length;
  while (closed.length) {
    const room = [closed.pop()!];
    for (const p of room) for (let i = closed.length - 1; i >= 0; i--) if (Math.abs(closed[i]!.x - p.x) < G * 1.6 && Math.abs(closed[i]!.z - p.z) < G * 1.6 && Math.abs(closed[i]!.y - p.y) < 0.6) room.push(...closed.splice(i, 1));
    if (room.length * G * G < 1.5) continue;
    const out = wayOut(room), mid = (k: keyof P) => room.reduce((a, q) => a + q[k], 0) / room.length;
    const as = there.map((t) => {
      const r = room.map(t.bots), n = (v: boolean | null) => r.filter((x) => x === v).length;
      return n(true) > room.length / 2 ? 'the bots get there' : n(false) > room.length / 2 ? 'the same' : 'no such floor';
    });
    if (out) safe++;
    if (as.length && as.at(-1) !== 'the same') worse++;
    console.log(`${f.slice(0, -5)}: about (${f1(mid('x'))}, ${f1(mid('y'))}, ${f1(mid('z'))}), ${(room.length * G * G).toFixed(0)} m²: ${out ? `a player gets in and out, past (${f1(out.x)}, ${f1(out.z)})` : 'shut to players too'}${as.map((v, i) => `; on ${there[i]!.name}: ${v}`).join('')}`);
  }
}
console.log(`${(all * G * G).toFixed(0)} m² of floor indoors, ${(shut * G * G).toFixed(0)} m² of it without a way for the bots; ${safe} places where a player is out of their reach${there.length ? `; ${worse} not so on ${there.at(-1)!.name}` : ''}`);
process.exit(worse ? 1 : 0);
