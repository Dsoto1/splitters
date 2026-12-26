import { hypot, type Vec3 } from '../math.ts';
import { TICK_DT, TICK_RATE } from '../sim/constants.ts';
import type { LiquidBox } from '../sim/liquids.ts';
import { emptyInput, stepMovement, type MoveState } from '../sim/movement.ts';
import type { PhysicsWorld } from '../sim/physics.ts';
import { components, edgesOf, mainOf, reachSet, reverseOf } from './audit.ts';
import type { NavWorld } from './index.ts';

/** A walk up a bank: this long at most (s), and it has made no headway once it gains less than BANK_STEP m in a second. */
const BANK_SECONDS = 12;
const BANK_STEP = 0.3;
/** One way out every this many metres along a bed's edge, and this many on a map at most. */
const BANK_SPACING = 16;
const MAX_BANKS = 100;

/**
 * Ways out of a lake whose bed no route leaves: its banks are too steep for the navmesh (about 37°), though a body walks
 * up them (50°). From the bed's edge straight out, walked with the real movement as the parkour links are played: a
 * one-way link to the first dry ground that routes on to the main area. Only up and out: nothing gets a route into the
 * lake by it. Maps without such a bed get none.
 */
export function bedExits(nav: NavWorld, physics: PhysicsWorld, liquids: readonly LiquidBox[], spawns: readonly Vec3[], links: readonly { start: Vec3; end: Vec3 }[], gravity: number, deadly?: (p: Vec3) => boolean): { start: Vec3; end: Vec3 }[] {
  const deep = nav.deepPolys();
  if (!deep.size) return [];
  const g = nav.graph();
  const poly = (p: Vec3, r: number) => nav.nearestPoly(p, { x: r, y: 1, z: r })?.index ?? -1;
  const pairs = links.map((l) => [poly(l.start, 0.5), poly(l.end, 0.5)] as const).filter(([a, b]) => a >= 0 && b >= 0 && a !== b);
  const routes = edgesOf(g, pairs);
  const comps = components(routes, g.count);
  const main = mainOf(g, comps, spawns.map((p) => poly(p, 1)).filter((i) => i >= 0), routes);
  const back = reverseOf(routes, g.count);
  const toMain = reachSet(back.start, back.to, g.count, [...comps.of.keys()].filter((i) => comps.of[i] === main));
  const beds = new Set([...deep].filter((i) => !toMain[i]).map((i) => comps.of[i]!));
  if (!beds.size) return [];
  const collider = physics.createPlayerCollider();
  // Walked straight along `yaw`, or steering for `to` until it is there.
  const walk = (from: Vec3, yaw: number, to?: Vec3): Vec3 | null => {
    let s: MoveState = { pos: { x: from.x, y: from.y + 0.1, z: from.z }, velY: 0, grounded: true };
    let last = s.pos;
    for (let t = 1; t <= TICK_RATE * BANK_SECONDS; t++) {
      s = stepMovement(physics, collider, s, { ...emptyInput(t), yaw: to ? Math.atan2(to.x - s.pos.x, to.z - s.pos.z) : yaw, forward: 1 }, 1, TICK_DT, 1, { liquids, gravity });
      if (t % TICK_RATE === 0) {
        if (hypot(s.pos.x - last.x, s.pos.z - last.z) < BANK_STEP) return null;
        last = s.pos;
      }
      if (to) {
        if (hypot(s.pos.x - to.x, s.pos.z - to.z) < 0.5) return { ...s.pos };
        continue;
      }
      if (!s.grounded || t % 6) continue;
      const at = nav.nearestPoly(s.pos, { x: 0.3, y: 0.6, z: 0.3 });
      if (at && toMain[at.index] && !deep.has(at.index)) return { ...s.pos };
    }
    return null;
  };
  const out: { start: Vec3; end: Vec3 }[] = [];
  const failed: Vec3[] = [];
  const near = (list: readonly Vec3[], p: Vec3, r: number) => list.some((q) => hypot(q.x - p.x, q.z - p.z) < r);
  for (let i = 0; i < g.count; i++) {
    if (g.type[i] !== 0 || !g.open[i] || !beds.has(comps.of[i]!)) continue;
    const at = g.vstart[i]!;
    const n = g.vstart[i + 1]! - at;
    const corner = (j: number): Vec3 => ({ x: g.vxyz[(at + (j % n)) * 3]!, y: g.vxyz[(at + (j % n)) * 3 + 1]!, z: g.vxyz[(at + (j % n)) * 3 + 2]! });
    const mid = { x: 0, z: 0 };
    for (let j = 0; j < n; j++) {
      mid.x += corner(j).x / n;
      mid.z += corner(j).z / n;
    }
    for (let j = 0; j < n; j++) {
      if (!(g.open[i]! & (1 << j))) continue;
      const [a, b] = [corner(j), corner(j + 1)];
      const long = hypot(b.x - a.x, b.z - a.z);
      if (long < 0.2) continue;
      // Square out from the edge, away from the polygon's middle.
      let [ox, oz] = [(b.z - a.z) / long, -(b.x - a.x) / long];
      if (ox * (a.x - mid.x) + oz * (a.z - mid.z) < 0) [ox, oz] = [-ox, -oz];
      for (let k = 0, steps = Math.max(1, Math.round(long / BANK_SPACING)); k < steps && out.length < MAX_BANKS; k++) {
        const f = (k + 0.5) / steps;
        const start = { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f };
        if (near(out.map((l) => l.start), start, BANK_SPACING * 0.75) || near(failed, start, BANK_SPACING / 4)) continue;
        // (Not out of lava: nobody walks on its bed.)
        if (deadly?.(start)) continue;
        // (A body that slid along the bank got out far off to one side: only if one that steers for that place gets there too.)
        const end = walk(start, Math.atan2(ox, oz));
        if (end && walk(start, 0, end)) out.push({ start, end });
        else failed.push(start);
      }
    }
  }
  physics.removeCollider(collider);
  return out;
}
