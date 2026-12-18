import type { Vec3 } from '../math.ts';
import { PLAYER, TICK_DT } from '../sim/constants.ts';
import type { PhysicsWorld } from '../sim/physics.ts';
import { segmentHitsAabb, type Aabb } from '../sim/scenarioDefs.ts';
import type { WeaponDefinition } from '../sim/weapons.ts';

/**
 * Where a blast of force (the Repulsion Cannon, Match.coneBlast) would leave someone (docs/BOTS.md, "The Repulsion
 * Cannon"): its throw is played forward from where they stand (out along the line from the shooter, and up, full at
 * 2 m and a third at the cone's far end; a wall stops the sideways part; gravity) until they land or fall out of the
 * world. `'void'`: below the map's kill height; `'hazard'`: they land in one of `hazards` (a lit trap, a mine's reach);
 * `'fall'`: the drop (fall damage on) and the blast's own damage together would kill them; null: they land and live.
 * It doesn't steer in the air as a person can, so a near thing is a guess.
 */
export type ShoveOutcome = 'void' | 'fall' | 'hazard' | null;

export interface ShoveView {
  physics: Pick<PhysicsWorld, 'raycastNormal'>;
  fall?: { killY: number; gravity: number; damage: boolean };
  hazards?: readonly Aabb[];
}

/** Longest flight played forward (s). */
const FLIGHT = 3;
/** Feet to the ray's start: just clear of the floor they stand on. */
const FOOT = 0.3;
/** A surface at least this flat stops a fall (a floor, not a wall). */
const FLOOR_NORMAL = 0.6;

export function shoveOutcome(view: ShoveView, eye: Vec3, target: { pos: Vec3; health: number; armor: number }, cone: NonNullable<WeaponDefinition['cone']>, damage: number): ShoveOutcome {
  const fall = view.fall;
  if (!fall) return null;
  // As coneBlast: from the eye to their chest.
  const chest = { x: target.pos.x, y: target.pos.y + 1.1, z: target.pos.z };
  const d = Math.hypot(chest.x - eye.x, chest.y - eye.y, chest.z - eye.z);
  if (d > cone.range) return null;
  const k = d <= 2 ? 1 : 1 - (2 / 3) * Math.min(1, (d - 2) / Math.max(0.01, cone.range - 2));
  const hx = chest.x - eye.x;
  const hz = chest.z - eye.z;
  const hn = Math.hypot(hx, hz);
  if (hn < 0.2) return null;
  let vx = (hx / hn) * cone.push * k;
  let vz = (hz / hn) * cone.push * k;
  let vy = cone.lift * k;
  const g = PLAYER.gravity * fall.gravity;
  const p = { x: target.pos.x, y: target.pos.y + FOOT, z: target.pos.z };
  const startY = target.pos.y;
  const dir = { x: 0, y: 0, z: 0 };
  for (let t = 0; t < FLIGHT; t += TICK_DT) {
    vy -= g * TICK_DT;
    const sx = vx * TICK_DT;
    const sy = vy * TICK_DT;
    const sz = vz * TICK_DT;
    const len = Math.hypot(sx, sy, sz);
    if (len < 1e-6) continue;
    dir.x = sx / len;
    dir.y = sy / len;
    dir.z = sz / len;
    const hit = view.physics.raycastNormal(p, dir, len + (vy < 0 ? FOOT : 0));
    if (hit && hit.normal.y >= FLOOR_NORMAL && vy < 0) {
      const land = { x: p.x + dir.x * hit.dist, y: p.y + dir.y * hit.dist, z: p.z + dir.z * hit.dist };
      if (view.hazards?.some((h) => segmentHitsAabb(land, { x: land.x, y: land.y + 1, z: land.z }, h, PLAYER.radius * 0.5))) return 'hazard';
      if (!fall.damage) return null;
      const drop = (startY - land.y) * fall.gravity;
      const hurt = Math.max(0, (drop - 5) * 9) + damage * k;
      return drop > 5 && hurt >= target.health + target.armor ? 'fall' : null;
    }
    if (hit && hit.normal.y < FLOOR_NORMAL) {
      // A wall: the sideways part stops there; they slide down it.
      vx = 0;
      vz = 0;
      continue;
    }
    p.x += sx;
    p.y += sy;
    p.z += sz;
    if (p.y < fall.killY) return 'void';
  }
  return p.y < startY - 20 ? 'void' : null;
}
