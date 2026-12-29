import { boxQuat, type WorldBox } from '../map/geometry.ts';
import { hypot, type Vec3 } from '../math.ts';
import { BODY_SIZES, PLAYER, TICK_DT } from '../sim/constants.ts';
import { stepMovement, type MoveState } from '../sim/movement.ts';
import type { PhysicsWorld } from '../sim/physics.ts';
import type { OBox } from '../sim/scenarioDefs.ts';

/** The widest body there is: what it walks away from, every other one does. */
const LARGE = BODY_SIZES.large;
const RADIUS = PLAYER.radius * LARGE.scale;

/** How a body that doesn't fit is tried: so many ways round, each walked this long (ticks); this far off (m) is away. */
const WAYS = 16;
const TICKS = 90;
const AWAY = 1;
/** One that gets less far than this (m) in so many ticks has met what holds it. */
const STILL = 0.05;
const STILL_TICKS = 15;
/** Fewer ways off than this and the start holds a body: bots try the way their route begins, not all sixteen. */
export const WAYS_OFF_NEEDED = 3;
/** What the match adds to the level stands in for a trial when it is this near (m). */
const NEAR = 2;

interface Solid extends OBox {
  /** From its centre to its farthest corner (m). */
  reach: number;
}

const solidOf = (b: WorldBox): Solid => {
  const half = { x: (b.max[0] - b.min[0]) / 2, y: (b.max[1] - b.min[1]) / 2, z: (b.max[2] - b.min[2]) / 2 };
  return {
    center: { x: b.min[0] + half.x, y: b.min[1] + half.y, z: b.min[2] + half.z },
    half,
    yaw: b.yaw ?? 0,
    ...(b.pitch || b.roll ? { rot: boxQuat(b.yaw, b.pitch, b.roll) } : {}),
    reach: Math.hypot(half.x, half.y, half.z),
  };
};

/**
 * How many of sixteen ways lead a large body off a start point where it doesn't fit, or null where it does. The check
 * for a start inside something solid (`spawn.blocked`) asks for a core half a metre wide; a body that stands with its
 * side in a wall or a desk is held just as well (Reactor's `spawn_065`, half a metre from a control desk: a bot stood
 * there for 109 s). Walked, not measured: a body that only touches something slides off it. Stops counting at `enough`.
 */
export function waysOff(physics: PhysicsWorld, feet: Vec3, enough = WAYS): number | null {
  if (physics.headroom(feet, PLAYER.height * LARGE.scale, RADIUS)) return null;
  const collider = physics.createPlayerCollider();
  let off = 0;
  try {
    for (let i = 0; i < WAYS && off < enough; i++) {
      const yaw = (i / WAYS) * 2 * Math.PI;
      // (As the match sets a player down.)
      let s: MoveState = { pos: { ...feet }, velY: 0, grounded: false };
      let from = s.pos;
      for (let t = 1; t <= TICKS; t++) {
        s = stepMovement(physics, collider, s, { seq: t, forward: 1, right: 0, yaw, pitch: 0, buttons: 0 }, LARGE.speed, TICK_DT, 1, { scale: LARGE.scale });
        if (hypot(s.pos.x - feet.x, s.pos.z - feet.z) > AWAY) {
          off++;
          break;
        }
        if (t % STILL_TICKS) continue;
        // Up against it. (From a start sunk in a low step, Pantry Raid's spawn_357, the body comes up first, then walks.)
        if (hypot(s.pos.x - from.x, s.pos.y - from.y, s.pos.z - from.z) < STILL) break;
        from = s.pos;
      }
    }
  } finally {
    physics.removeCollider(collider);
  }
  return off;
}

/**
 * The start points (of `starts`) that hold a large body, with how many of sixteen ways lead off. `solids`, `blockers`:
 * what the match adds to the level and `physics` doesn't hold (breakable props, moving and breaking blocks; panes, door
 * panels, breakable walls); they stand in it while the starts beside them are tried.
 */
export function tightStarts(physics: PhysicsWorld, starts: readonly { id: string; position: readonly [number, number, number] }[], solids: readonly WorldBox[] = [], blockers: readonly OBox[] = []): { id: string; off: number }[] {
  const all: Solid[] = [...solids.map(solidOf), ...blockers.map((b) => ({ ...b, reach: Math.hypot(b.half.x, b.half.y, b.half.z) }))];
  const out: { id: string; off: number }[] = [];
  for (const s of starts) {
    const feet = { x: s.position[0], y: s.position[1], z: s.position[2] };
    const near = all.filter((b) => Math.abs(b.center.y - feet.y - 1) < b.reach + NEAR && hypot(b.center.x - feet.x, b.center.z - feet.z) < b.reach + NEAR);
    const added = near.map((b) => physics.createBox(b.center, b.half, b.yaw, b.rot));
    if (added.length) physics.commit();
    try {
      const off = waysOff(physics, feet, WAYS_OFF_NEEDED);
      if (off !== null && off < WAYS_OFF_NEEDED) out.push({ id: s.id, off });
    } finally {
      for (const c of added) physics.removeCollider(c);
      if (added.length) physics.commit();
    }
  }
  return out;
}
