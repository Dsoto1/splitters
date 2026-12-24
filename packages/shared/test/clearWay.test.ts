/**
 * The way between mines' blasts (nav/clearWay.ts): its quick look for "none at all" and its search for the shortest way
 * give one answer, and the polygons a mine touches are the same found by their boxes as by measuring every one.
 * The large run (docs/BOTS.md): CLEARWAY_N=600 CLEARWAY_MAPS=riot_junction,runway_nine,iron_compound,iron_coast,sandfall_colosseum
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, loadMap, rulesForMap, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { clearWay } from '../src/nav/clearWay.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const N = Number(process.env.CLEARWAY_N ?? 40);
const MAPS = (process.env.CLEARWAY_MAPS ?? 'riot_junction').split(',');
const R = 4.4;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
/** Every polygon within `r` of `p` on its level, each one's edges measured. */
function measured(g: Any, p: Vec3, r: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < g.count; i++) {
    const v0 = g.vstart[i], n = g.vstart[i + 1] - v0;
    let inside = n > 2, near = false, sign = 0, low = Infinity, high = -Infinity;
    for (let j = 0; j < n; j++) {
      const a = (v0 + j) * 3, b = (v0 + ((j + 1) % n)) * 3;
      const ax = g.vxyz[a], az = g.vxyz[a + 2], dx = g.vxyz[b] - ax, dz = g.vxyz[b + 2] - az;
      low = Math.min(low, g.vxyz[a + 1]);
      high = Math.max(high, g.vxyz[a + 1]);
      const side = Math.sign(dx * (p.z - az) - dz * (p.x - ax));
      if (side && sign && side !== sign) inside = false;
      if (side) sign = side;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1e-9)));
      if (Math.hypot(ax + dx * t - p.x, az + dz * t - p.z) < r) near = true;
    }
    if ((near || inside) && p.y > low - 1.55 && p.y < high + 1.55) out.push(g.base + i);
  }
  return out;
}
describe.each(MAPS)('ways between mines on %s', (id) => {
  it('the quick look and the search agree, and so do the polygons near a mine', { timeout: 600_000 }, () => {
    const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    const m: Any = new Match(r.map, rulesForMap(r.map), 1);
    m.step();
    const nav = m.nav, g = nav.graph(), places: Vec3[] = nav.mainPlaces();
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    const pick = () => places[Math.floor(rnd() * places.length)]!;
    const poly = (p: Vec3) => nav.query.findNearestPoly(p, { halfExtents: { x: 2, y: 3, z: 2 } });
    const beside = (p: Vec3, by: number): Vec3 => nav.closestPoint({ x: p.x + (rnd() - 0.5) * by, y: p.y, z: p.z + (rnd() - 0.5) * by }) ?? p;
    const count: Record<string, [number, number]> = {};
    const agree = (what: string, a: Vec3, b: Vec3, mines: Vec3[]) => {
      const s = poly(a), e = poly(b), discs = mines.map((pos) => ({ pos, r: R }));
      const near = (d: Any) => {
        const got = nav.polysNear(d.pos, d.r);
        expect(got).toEqual(measured(g, d.pos, d.r));
        return got.map((x: number) => x - g.base);
      };
      const at = [g, s.nearestRef - g.base, { ...s.nearestPoint }, e.nearestRef - g.base, { ...e.nearestPoint }, discs, 0] as const;
      const way = clearWay(...at, near, false);
      expect(clearWay(...at, near), `${what} ${JSON.stringify({ a, b, mines })}`).toEqual(way);
      (count[what] ??= [0, 0])[way ? 0 : 1]++;
    };
    /** Mines on and beside the plain way from a to b. */
    const along = (a: Vec3, b: Vec3, n: number): Vec3[] => {
      const found: Vec3[] | null = nav.findPath(a, b);
      const p = found && found.length > 1 ? found : [a, b];
      return Array.from({ length: n }, () => {
        const i = 1 + Math.floor(rnd() * (p.length - 1)), t = rnd(), u = p[i - 1]!, v = p[i]!;
        return beside({ x: u.x + (v.x - u.x) * t, y: u.y + (v.y - u.y) * t, z: u.z + (v.z - u.z) * t }, 8);
      });
    };
    const links = [...g.type.keys()].filter((i: number) => g.type[i] !== 0 && g.flags[i]).map((i: number) => {
      const v = g.vstart[i] * 3;
      return [0, 3].map((o) => ({ x: g.vxyz[v + o], y: g.vxyz[v + o + 1], z: g.vxyz[v + o + 2] })) as [Vec3, Vec3];
    });
    const steep = (down: boolean) => links.filter(([u, v]) => (down ? u.y - v.y : v.y - u.y) > 2);
    for (let k = 0; k < N; k++) {
      const a = pick(), b = pick();
      agree('5 mines', a, b, along(a, b, 5));
      agree('14 mines', a, b, along(a, b, 14));
      agree('start in a blast', a, b, [beside(a, 5), ...along(a, b, 4)]);
      agree('goal in a blast', a, b, [beside(b, 5), ...along(a, b, 4)]);
      agree('one polygon', a, beside(a, 2), [beside(a, 12), beside(a, 12)]);
      for (const [what, ls] of [['drop', steep(true)], ['up a link', steep(false)]] as const) {
        const l = ls[Math.floor(rnd() * ls.length)];
        if (l) agree(what, beside(l[0], 6), beside(l[1], 6), [beside(l[1], 8), beside(l[0], 8)]);
      }
    }
    if (process.env.CLEARWAY_N) console.log(id, 'found / none', JSON.stringify(count));
    expect(count['5 mines']![0]).toBeGreaterThan(0);
    expect(count['14 mines']![1]).toBeGreaterThan(0);
  });
});
