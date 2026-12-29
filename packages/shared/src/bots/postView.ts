import { STANCES } from '../sim/constants.ts';
import type { Vec3 } from '../math.ts';
import type { VantageSpot } from './vantage.ts';

/**
 * What a bot sees from a vantage spot at the height it really has there (POST-SEES-NOTHING; docs/bots/2026-12-24-post-view.md).
 * Spots are found and turned from 1.5 m up (vantage.ts); a sniper then lies down, its eyes at 0.42 m, less for a small body:
 * one sniper spot in eight had no walkable ground in view its way. Such a spot is turned to where it sees most, or held
 * crouched (standing at last) facing as it did, whichever has more in view: the match's lanes first, then ground. Only one
 * that sees nothing from any height is left out. A spot that sees ground as it is stays exactly as it is.
 */
export interface PostLook {
  yaw: number;
  /** The lowest stance it sees from. */
  stance: 0 | 1 | 2;
  /** How far it looks that way (m). */
  reach: number;
  /** Its lanes bonus that way (VantageBoard.lanes), when it is turned. */
  bonus?: number;
}

/** Nothing in view from any height. */
export const BLIND: PostLook = { yaw: 0, stance: 0, reach: 0 };

/** Half the sector watched (35°, as sniper.ts laneCover), and what counts: this near and this far (m; the sniper rifle's range). */
const SIDE = Math.cos((35 * Math.PI) / 180);
const NEAR = 3;
const FAR = 120;
/** Ways tried, places of ground and of lanes looked at (spread out), and a chest's height over them. */
const WAYS = 16;
const PLACES = 400;
const CHEST = 1.2;

type Sees = (a: Vec3, b: Vec3) => boolean;

/** At most PLACES of them, spread out. */
export function some(places: readonly Vec3[]): Vec3[] {
  const n = Math.min(PLACES, places.length);
  return Array.from({ length: n }, (_, i) => places[Math.floor((i * places.length) / n)]!);
}

/**
 * The directions (yaw) of the places in sight from `eye`; only those within SIDE of `yaw`, and only the first, when it is
 * given. Yields after each sight line, so the work can be spread over ticks (VantageBoard.step).
 */
function* inSight(eye: Vec3, places: readonly Vec3[], sees: Sees, yaw?: number): Generator<void, number[]> {
  const out: number[] = [];
  for (const p of places) {
    const dx = p.x - eye.x;
    const dz = p.z - eye.z;
    const d = Math.hypot(dx, dz);
    if (d < NEAR || d > FAR) continue;
    if (yaw !== undefined && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d < SIDE) continue;
    const seen = sees(eye, { x: p.x, y: p.y + CHEST, z: p.z });
    yield;
    if (!seen) continue;
    out.push(Math.atan2(dx, dz));
    if (yaw !== undefined) break;
  }
  return out;
}

const within = (ways: readonly number[], yaw: number) => ways.reduce((n, w) => n + (Math.cos(w - yaw) >= SIDE ? 1 : 0), 0);

/**
 * How a bot of `size` watches from `spot`: null as it was found, BLIND when it sees nothing from there. `land` and `lanes`:
 * places of the main area's ground and of the match's lanes (`some`). A step a sight line.
 */
export function* postLook(spot: VantageSpot, size: number, land: readonly Vec3[], lanes: readonly Vec3[], sees: Sees): Generator<void, PostLook | null> {
  const eye = (stance: 0 | 1 | 2) => ({ x: spot.pos.x, y: spot.pos.y + STANCES[stance].eye * size, z: spot.pos.z });
  const own = spot.kind === 'sniper' ? 2 : 1;
  if (!land.length || (yield* inSight(eye(own), land, sees, spot.yaw)).length) return null;
  let best: PostLook | null = null;
  let most: [number, number] = [0, 0];
  /** The best of `ways` ways from `stance` (the first: the way it faces), if it beats what there is. */
  const look = function* (stance: 0 | 1 | 2, ways: number): Generator<void, void> {
    const l = yield* inSight(eye(stance), lanes, sees);
    const g = yield* inSight(eye(stance), land, sees);
    for (let k = 0; k < ways; k++) {
      const yaw = spot.yaw + (k / WAYS) * Math.PI * 2;
      const n: [number, number] = [within(l, yaw), within(g, yaw)];
      if (n[0] > most[0] || (n[0] === most[0] && n[1] > most[1])) {
        most = n;
        best = { yaw, stance, reach: k ? FAR : spot.reach };
      }
    }
  };
  // Down as it goes there, turned; or, a sniper, crouched and facing as it did.
  yield* look(own, WAYS);
  if (own === 2) yield* look(1, 1);
  // Else whichever way sees something, crouched, then standing.
  if (!best && own === 2) yield* look(1, WAYS);
  if (!best) yield* look(0, WAYS);
  return best ?? BLIND;
}

/**
 * How a bot of `size` watches from a spot the map maker placed (a bot hint): where and which way are the maker's word; only
 * how low it watches is worked out. The lowest stance that has at least half in view of what the best one has that way (the
 * match's lanes first, then ground): behind a window sill or a parapet it crouches or stands instead of lying down in front
 * of the wall. Null: as it was found (lying down sees as much, or no stance sees anything).
 */
export function* placedLook(spot: VantageSpot, size: number, land: readonly Vec3[], lanes: readonly Vec3[], sees: Sees): Generator<void, PostLook | null> {
  const own = spot.kind === 'sniper' ? 2 : 1;
  const [sin, cos] = [Math.sin(spot.yaw), Math.cos(spot.yaw)];
  const ahead = (places: readonly Vec3[]) => places.filter((p) => (p.x - spot.pos.x) * sin + (p.z - spot.pos.z) * cos >= SIDE * Math.hypot(p.x - spot.pos.x, p.z - spot.pos.z));
  const [l, g] = [ahead(lanes), ahead(land)];
  const seen: { stance: 0 | 1 | 2; lanes: number; land: number }[] = [];
  for (let stance = own; stance >= 0; stance--) {
    const eye = { x: spot.pos.x, y: spot.pos.y + STANCES[stance]!.eye * size, z: spot.pos.z };
    seen.push({ stance: stance as 0 | 1 | 2, lanes: (yield* inSight(eye, l, sees)).length, land: (yield* inSight(eye, g, sees)).length });
  }
  const by = seen.some((s) => s.lanes) ? 'lanes' : 'land';
  const most = Math.max(...seen.map((s) => s[by]));
  const low = seen.find((s) => most > 0 && s[by] * 2 >= most);
  return !low || low.stance === own ? null : { yaw: spot.yaw, stance: low.stance, reach: spot.reach };
}
