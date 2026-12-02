import type { Vec3 } from '../math.ts';
import { leanFrame, useShieldRay, type HitBody, type HitShapes, type ShieldShape } from './hitbox.ts';
import type { WeaponDefinition } from './weapons.ts';

// A worn shield as a hit shape (docs/GUNPLAY_SPEC.md, "Shields that block"): only the match needs it, so it is kept
// apart from sim/offhand.ts and sim/hitbox.ts, which the menu loads (docs/LOADING.md, "The budget"). Loading it puts
// its ray test into hitbox.ts's rayBody (useShieldRay).

/**
 * Where a worn shield is as a hit shape, from the head's centre in the stance (unscaled body frame: +x right, +y up,
 * +z forward), and how far its face is turned outward (rad). Carried: on the left forearm, out to the side and in
 * front of the left half of the body; raised: in front of the chest and face. Matches what is drawn in third person
 * (client characterAnimator SHIELD_HOLD_3P) closely enough to read: the shield you see is what stops the round.
 */
export const SHIELD_PLACE = {
  rest: { x: -0.34, y: -0.46, z: 0.46, turn: 0.35 },
  raised: { x: -0.1, y: -0.3, z: 0.5, turn: 0.05 },
} as const;

const shapeCache = new WeakMap<HitShapes, Map<string, ShieldShape>>();

/** A worn shield's hit shape for a body's shapes in its stance (`raised`: held up in front), cached per shield and place. */
export function shieldShape(def: WeaponDefinition, raised: boolean, shapes: HitShapes): ShieldShape | null {
  const g = def.guard;
  if (!g) return null;
  let byKey = shapeCache.get(shapes);
  if (!byKey) shapeCache.set(shapes, (byKey = new Map()));
  const key = `${def.id}${raised ? '+' : ''}`;
  let shape = byKey.get(key);
  if (!shape) {
    const head = shapes.head ?? { x: 0, y: shapes.torso ? Math.max(shapes.torso.a[0], shapes.torso.b[0]) + 0.15 : 1.6, z: 0 };
    const p = raised ? SHIELD_PLACE.raised : SHIELD_PLACE.rest;
    const hw = g.size[0] / 2;
    const hh = g.size[1] / 2;
    // (Prone, the head is near the ground: the shield stands on it in front of the head rather than below it.)
    shape = { x: head.x + p.x, y: Math.max(head.y + p.y, hh * 0.75), z: head.z + p.z, hw, hh, turn: p.turn, face: Math.cos(((g.arc / 2) * Math.PI) / 180) };
    byKey.set(key, shape);
  }
  return shape;
}

/**
 * A ray in a body's (unlean'd upper) frame against its shield's face: the distance, or null. `ql` is the direction's
 * length (the frame's scale: t stays the world distance); `pad` fattens the oval (a projectile's own thickness).
 */
export function rayShieldLocal(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, ql: number, sh: ShieldShape, pad: number): number | null {
  const nx = -Math.sin(sh.turn), nz = Math.cos(sh.turn);
  const dn = dx * nx + dz * nz;
  // Only at its face, from within its arc of straight on.
  if (-dn < sh.face * ql) return null;
  const t = ((sh.x - ox) * nx + (sh.z - oz) * nz) / dn;
  if (t < 0) return null;
  const px = ox + dx * t - sh.x, py = oy + dy * t - sh.y, pz = oz + dz * t - sh.z;
  // Across the plate (its right, level) and up it.
  const u = px * nz - pz * nx;
  const a = u / (sh.hw + pad), b = py / (sh.hh + pad);
  return a * a + b * b <= 1 ? t : null;
}

/**
 * Whether a ray (world, `d` unit length) meets a body's shield face within `max`: the distance, or null. Melee uses
 * it (its swing reaches the whole capsule, so the shield is asked by itself: rayBody already asks it for rounds).
 */
export function rayShield(o: Vec3, d: Vec3, body: HitBody, max = Infinity, thick = 0): number | null {
  if (!body.shield) return null;
  const k = body.scale;
  const sin = Math.sin(body.yaw);
  const cos = Math.cos(body.yaw);
  const px = o.x - body.feet.x, py = o.y - body.feet.y, pz = o.z - body.feet.z;
  let lx = (px * cos - pz * sin) / k, ly = py / k;
  const lz = (px * sin + pz * cos) / k;
  let qx = (d.x * cos - d.z * sin) / k, qy = d.y / k;
  const qz = (d.x * sin + d.z * cos) / k;
  const tilt = leanFrame(body);
  if (tilt) {
    const [sa, ca, shift, pivot] = tilt;
    const x0 = lx - shift, y0 = ly - pivot;
    lx = x0 * ca - y0 * sa;
    ly = x0 * sa + y0 * ca + pivot;
    const vx = qx * ca - qy * sa;
    qy = qx * sa + qy * ca;
    qx = vx;
  }
  const t = rayShieldLocal(lx, ly, lz, qx, qy, qz, Math.hypot(qx, qy, qz), body.shield, thick / k);
  return t !== null && t <= max ? t : null;
}

useShieldRay(rayShieldLocal);
