import { PATH_LOOKS, drawnLine, kerbStops, mouthGrounds, pathBaseLift, pathDrawLevels, pathGeometry, pathJoins, pathTunnels, racePath, type MapPath, type PathTunnel, type TerrainData, type Vec3 } from '@tiletrigger/shared';
import { pathSurfaceY } from './pathMeshes.ts';
import type { FloorsOverWalks } from './underFloors.ts';

/** A place this far (m) over or under a walk's ground still lies on it (a round's end, the ground's folds). */
const ON_GROUND = 0.3;
/** An asphalt road's paint lies this much (m) over the road (pathMeshes.ts, roadMeshes.ts), along its middle and its edges. */
const PAINT_LIFT = 0.02;
/** A race track's kerbs (roadMeshes.ts): this much over the road, from just inside its edge to this far outside. */
const KERB_LIFT = 0.06;
const KERB = 1.1;
/** A race track's chequered start and finish line (roadMeshes.ts), one square to each side of its gate: this much over the road. */
const CHEQUER_LIFT = 0.04;

/**
 * How high over its ground a walk or road is drawn at a place on it (pathDrawLevels: the highest where they overlap), and
 * 0 anywhere else, on the hill over its tunnel and on a floor it runs in under (`floors`) too. For a mark that lies on
 * what is seen (a bullet hole): a match knows only the bare ground, and a walk lies 4 cm and more over that, so the mark
 * lay hidden under it until it was seen from far off.
 */
export function pathLifts(paths: readonly MapPath[] | null | undefined, terrain: TerrainData | null | undefined, floors?: FloorsOverWalks): (at: Vec3) => number {
  const levels = pathDrawLevels(paths);
  const joins = pathJoins(paths);
  const race = racePath({ paths: paths ?? [] });
  const strips = (paths ?? []).flatMap((p) => {
    const level = levels.get(p.id);
    if (!level) return [];
    const g = pathGeometry(p);
    // (Round the bend, where it is drawn as one with another; it may be wider there.)
    const pts = drawnLine(p, joins);
    const half = p.width / 2;
    const kerb = p === race && g.track.curbs ? KERB : 0;
    const reach = Math.max(half, ...pts.map((q) => q.half ?? half)) + kerb;
    // (Where it opens into another it is wider, and comes to that one's height.)
    const mouths = mouthGrounds(p, joins).map((m) => ({ ...m, lift: Math.max(level.lift, levels.get(m.on)!.lift) }));
    const all = [...pts, ...mouths.flatMap((m) => m.ring)];
    const [xs, zs] = [all.map((q) => q.x), all.map((q) => q.z)];
    const box = [Math.min(...xs) - reach, Math.min(...zs) - reach, Math.max(...xs) + reach, Math.max(...zs) + reach] as const;
    return [{ lift: level.lift, paint: PATH_LOOKS[p.style].lines ? PAINT_LIFT : 0, half, kerb, stops: (s: number, side: number) => kerbStops(p, joins, s, side), loop: g.loop, pts, mouths, tunnels: pathTunnels(pts, terrain ?? null), box }];
  });
  // The start and finish line are drawn where the track itself isn't, too.
  const track = race && pathGeometry(race);
  const chequers = track ? [track.gates[0]!, ...(track.loop ? [] : [track.gates.at(-1)!])] : [];
  const square = track ? track.width / Math.max(6, Math.round(track.width)) : 0;
  const chequer = race ? (levels.get(race.id)?.lift ?? pathBaseLift(race)) + CHEQUER_LIFT : 0;
  return (at) => {
    let up = 0;
    for (const s of strips) {
      if (at.x < s.box[0] || at.z < s.box[1] || at.x > s.box[2] || at.z > s.box[3]) continue;
      for (const m of s.mouths) {
        const ground = within(m.ring, at) ? pathSurfaceY(terrain ?? null, m.y, at.x, at.z) : Infinity;
        if (Math.abs(at.y - ground) <= ON_GROUND && !floors?.over(at.x, ground + m.lift, at.z)) up = Math.max(up, m.lift + (m.ring.some((q) => Math.hypot(q.x - at.x, q.z - at.z) < 0.6) ? s.paint : 0));
      }
      // How far from its middle line the place is, and how high that runs there; how far along it, and to which side.
      let [off, y, part, half, far, side] = [Infinity, 0, 0, s.half, 0, 0];
      for (let i = 0; i + 1 < s.pts.length; i++) {
        const [a, b] = [s.pts[i]!, s.pts[i + 1]!];
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const along = ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz || 1);
        // Past its first or last point there is no walk any more.
        if (!s.loop && ((i === 0 && along < 0) || (i === s.pts.length - 2 && along > 1))) continue;
        const t = Math.max(0, Math.min(1, along));
        const d = Math.hypot(a.x + dx * t - at.x, a.z + dz * t - at.z);
        if (d < off) [off, y, part, half, far, side] = [d, a.y + (b.y - a.y) * t, i, (a.half ?? s.half) + ((b.half ?? s.half) - (a.half ?? s.half)) * t, a.s + (b.s - a.s) * t, Math.sign((at.x - a.x) * dz - (at.z - a.z) * dx)];
      }
      const kerb = s.kerb && off > half - 0.1 && !s.stops(far, side) ? s.kerb : 0;
      // (A roof over the road, or a room under it, isn't on it.)
      const ground = off > half + kerb ? Infinity : pathSurfaceY(terrain ?? null, y, at.x, at.z);
      if (Math.abs(at.y - ground) > ON_GROUND) continue;
      if (s.tunnels.some((t) => inTunnel(t, part, at)) || floors?.over(at.x, ground + s.lift, at.z)) continue;
      up = Math.max(up, s.lift + (kerb ? KERB_LIFT : off < 0.25 || off > half - 0.9 ? s.paint : 0));
    }
    for (const g of chequers) {
      const [dx, dz] = [at.x - g.x, at.z - g.z];
      if (Math.abs(dx * g.dx + dz * g.dz) > square || Math.abs(dx * g.dz - dz * g.dx) > g.half) continue;
      const ground = pathSurfaceY(terrain ?? null, g.y, at.x, at.z);
      if (Math.abs(at.y - ground) <= ON_GROUND && !floors?.over(at.x, ground + chequer, at.z)) up = Math.max(up, chequer);
    }
    return up;
  };
}

/** Whether a place lies within an outline. (Asked for every mark on the ground, every mouth of every walk: a plain loop, which throws nothing away.) */
function within(ring: readonly { x: number; z: number }[], at: Vec3): boolean {
  let odd = false;
  let a = ring[ring.length - 1]!;
  for (let i = 0; i < ring.length; i++) {
    const b = ring[i]!;
    if (a.z > at.z !== b.z > at.z && at.x < a.x + ((b.x - a.x) * (at.z - a.z)) / (b.z - a.z)) odd = !odd;
    a = b;
  }
  return odd;
}

/** Whether a place beside part `i` of a path's line (between its points i and i + 1) lies in that tunnel, between its mouths: no road is drawn there. */
function inTunnel(t: PathTunnel, i: number, at: Vec3): boolean {
  return i >= t.first - 1 && i <= t.last && [t.in, t.out].every((m) => !m || (at.x - m.x) * m.dx + (at.z - m.z) * m.dz > 0);
}
