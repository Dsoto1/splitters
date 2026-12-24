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
function some(places: readonly Vec3[]): Vec3[] {
  const n = Math.min(PLACES, places.length);
  return Array.from({ length: n }, (_, i) => places[Math.floor((i * places.length) / n)]!);
}

/** The directions (yaw) of the places in sight from `eye`; only those within SIDE of `yaw`, and only the first, when it is given. */
function inSight(eye: Vec3, places: readonly Vec3[], sees: Sees, yaw?: number): number[] {
  const out: number[] = [];
  for (const p of places) {
    const dx = p.x - eye.x;
    const dz = p.z - eye.z;
    const d = Math.hypot(dx, dz);
    if (d < NEAR || d > FAR) continue;
    if (yaw !== undefined && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d < SIDE) continue;
    if (!sees(eye, { x: p.x, y: p.y + CHEST, z: p.z })) continue;
    out.push(Math.atan2(dx, dz));
    if (yaw !== undefined) break;
  }
  return out;
}

const within = (ways: readonly number[], yaw: number) => ways.reduce((n, w) => n + (Math.cos(w - yaw) >= SIDE ? 1 : 0), 0);

/** How a bot of `size` watches from `spot`: null as it was found, BLIND when it sees nothing from there. */
export function postLook(spot: VantageSpot, size: number, ground: readonly Vec3[], lines: readonly (readonly Vec3[])[], sees: Sees): PostLook | null {
  const eye = (stance: 0 | 1 | 2) => ({ x: spot.pos.x, y: spot.pos.y + STANCES[stance].eye * size, z: spot.pos.z });
  const own = spot.kind === 'sniper' ? 2 : 1;
  const land = some(ground);
  if (!land.length || inSight(eye(own), land, sees, spot.yaw).length) return null;
  const lanes = some(lines.flat());
  let best: PostLook | null = null;
  let most: [number, number] = [0, 0];
  /** The best of the ways `yaws` from `stance`, if it beats what there is. */
  const look = (stance: 0 | 1 | 2, ways: number) => {
    const l = inSight(eye(stance), lanes, sees);
    const g = inSight(eye(stance), land, sees);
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
  look(own, WAYS);
  if (own === 2) look(1, 1);
  // Else whichever way sees something, crouched, then standing.
  if (!best && own === 2) look(1, WAYS);
  if (!best) look(0, WAYS);
  return best ?? BLIND;
}
