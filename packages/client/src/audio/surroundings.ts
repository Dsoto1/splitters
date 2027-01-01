import type { SceneryId, Vec3 } from '@tiletrigger/shared';
import type { LevelRay } from './roomEcho.ts';

/**
 * What a gun outdoors echoes off (docs/AUDIO.md "Gunfire from afar"; sound pass 3): a street's house fronts, hills, or
 * nothing much. Pure logic here; the view casts the rays (game/view.ts outsideRay), AudioSystem owns the echoes.
 */
export type Outside = 'open' | 'street' | 'hills';

export const OUTSIDE = {
  /** Metres a place is looked up on: a street is one place, not a hundred. */
  cell: 8,
  /** Places kept (a map of 250 by 250 m). */
  most: 1024,
  /** At most one place is probed in this time (ms). */
  every: 8,
  /** A wall counts this high over the gun (a house front, not a fence or a crate) and this near, on this many of eight sides. */
  wallUp: 2.2,
  wallReach: 45,
  walls: 4,
  /** Ground counts as a hillside between these distances (a bank close by doesn't roll), seen from this high over the gun along rays this steep, on this many of eight sides. */
  hillFrom: 30,
  hillReach: 160,
  hillUp: 0.5,
  hillSlope: 0.07,
  hills: 3,
} as const;

/** The scenery round a map that throws a shot back (the backdrop's: map/backdrop.ts). */
const HILLY: ReadonlySet<SceneryId> = new Set<SceneryId>(['hills', 'mountains', 'peaks', 'mesas', 'volcano']);
export const hillyScenery = (scenery: SceneryId | undefined): boolean => !!scenery && HILLY.has(scenery);

/** Eight ways round: level, and rising by the hillsides' slope. */
const ring = (slope: number): readonly Vec3[] =>
  Array.from({ length: 8 }, (_, i) => {
    const n = Math.hypot(1, slope);
    return { x: Math.cos((i * Math.PI) / 4) / n, y: slope / n, z: Math.sin((i * Math.PI) / 4) / n };
  });
const LEVEL = ring(0);
const RISING = ring(OUTSIDE.hillSlope);

/** What stands round `at` (a muzzle outdoors): house fronts on most sides, else hillsides, in the map or round it (`hilly`). At most sixteen rays. */
export function probeOutside(cast: LevelRay, at: Vec3, hilly: boolean): Outside {
  const from = { x: at.x, y: at.y + OUTSIDE.wallUp, z: at.z };
  let n = 0;
  for (const d of LEVEL) if (cast(from, d, OUTSIDE.wallReach)?.box) n++;
  if (n >= OUTSIDE.walls) return 'street';
  if (hilly) return 'hills';
  from.y = at.y + OUTSIDE.hillUp;
  n = 0;
  for (const d of RISING) {
    const hit = cast(from, d, OUTSIDE.hillReach);
    // (Ground: not a level box, nor a tree or a rock, which have a surface of their own.)
    if (hit && hit.dist >= OUTSIDE.hillFrom && !hit.box && !hit.surface) n++;
  }
  return n >= OUTSIDE.hills ? 'hills' : 'open';
}

/** Every place a gun has gone off outdoors in this map, probed once each, one at a time: until its turn comes a place is what the scenery says. */
export class Surroundings {
  private readonly places = new Map<number, Outside>();
  private last = -Infinity;
  /** The scenery round the map (a new map: `clear`). */
  hilly = false;
  probes = 0;
  constructor(private readonly cast: LevelRay) {}

  at(p: Vec3, now: number): Outside {
    const c = OUTSIDE.cell;
    const key = ((Math.round(p.x / c) + 1024) * 2048 + (Math.round(p.z / c) + 1024)) * 256 + (Math.round(p.y / c) + 128);
    const known = this.places.get(key);
    if (known) return known;
    if (now - this.last < OUTSIDE.every) return this.hilly ? 'hills' : 'open';
    this.last = now;
    if (this.places.size >= OUTSIDE.most) this.places.clear();
    const what = probeOutside(this.cast, p, this.hilly);
    this.probes++;
    this.places.set(key, what);
    return what;
  }

  clear(scenery?: SceneryId): void {
    this.places.clear();
    this.hilly = hillyScenery(scenery);
  }
}
