import { PATH_LOOKS, pathBaseLift, pathDrawLevels, pathGeometry, racePath, type MapPath, type TerrainData, type Vec3 } from '@tiletrigger/shared';
import { pathSurfaceY } from './pathMeshes.ts';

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
 * 0 anywhere else. For a mark that lies on what is seen (a bullet hole): a match knows only the bare ground, and a walk
 * lies 4 cm and more over that, so the mark lay hidden under it until it was seen from far off.
 */
export function pathLifts(paths: readonly MapPath[] | null | undefined, terrain: TerrainData | null | undefined): (at: Vec3) => number {
  const levels = pathDrawLevels(paths);
  const race = racePath({ paths: paths ?? [] });
  const strips = (paths ?? []).flatMap((p) => {
    const level = levels.get(p.id);
    if (!level) return [];
    const g = pathGeometry(p);
    const pts = g.loop ? [...g.samples, g.samples[0]!] : g.samples;
    const half = p.width / 2;
    const kerbs = p === race && g.track.curbs;
    const reach = half + (kerbs ? KERB : 0);
    const [xs, zs] = [pts.map((q) => q.x), pts.map((q) => q.z)];
    const box = [Math.min(...xs) - reach, Math.min(...zs) - reach, Math.max(...xs) + reach, Math.max(...zs) + reach] as const;
    return [{ lift: level.lift, paint: PATH_LOOKS[p.style].lines ? PAINT_LIFT : 0, half, kerbs, reach, loop: g.loop, pts, box }];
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
      // How far from its middle line the place is, and how high that runs there.
      let [off, y] = [Infinity, 0];
      for (let i = 0; i + 1 < s.pts.length; i++) {
        const [a, b] = [s.pts[i]!, s.pts[i + 1]!];
        const [dx, dz] = [b.x - a.x, b.z - a.z];
        const along = ((at.x - a.x) * dx + (at.z - a.z) * dz) / (dx * dx + dz * dz || 1);
        // Past its first or last point there is no walk any more.
        if (!s.loop && ((i === 0 && along < 0) || (i === s.pts.length - 2 && along > 1))) continue;
        const t = Math.max(0, Math.min(1, along));
        const d = Math.hypot(a.x + dx * t - at.x, a.z + dz * t - at.z);
        if (d < off) [off, y] = [d, a.y + (b.y - a.y) * t];
      }
      // (A roof over the road, or a room under it, isn't on it.)
      if (off > s.reach || Math.abs(at.y - pathSurfaceY(terrain ?? null, y, at.x, at.z)) > ON_GROUND) continue;
      up = Math.max(up, s.lift + (s.kerbs && off > s.half - 0.1 ? KERB_LIFT : off < 0.25 || off > s.half - 0.9 ? s.paint : 0));
    }
    for (const g of chequers) {
      const [dx, dz] = [at.x - g.x, at.z - g.z];
      if (Math.abs(dx * g.dx + dz * g.dz) > square || Math.abs(dx * g.dz - dz * g.dx) > g.half) continue;
      if (Math.abs(at.y - pathSurfaceY(terrain ?? null, g.y, at.x, at.z)) <= ON_GROUND) up = Math.max(up, chequer);
    }
    return up;
  };
}
