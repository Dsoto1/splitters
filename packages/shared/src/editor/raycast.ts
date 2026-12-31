import type { Vec3 } from '../math.ts';
import { outranks } from '../map/faces.ts';
import { yawXZ, type WorldBox } from '../map/geometry.ts';

export interface BoxHit {
  box: WorldBox;
  /** Outward normal of the face that was hit (world space). */
  normal: [number, number, number];
  /** The same normal in the box's own (unturned) frame. */
  localNormal: [number, number, number];
  distance: number;
}

/** Two faces this near one another (m, along the ray) lie in one plane. */
const LEVEL = 1e-6;
/** Whether of two faces in one plane it is `b`'s that is drawn, not `a`'s (map/faces.ts outranks). A prop is drawn from its model: its box gives way to none and takes no place. */
const drawnOver = (b: WorldBox, a: WorldBox, top: boolean): boolean => [a, b].every((x) => x.kind !== 'prop' || x.surface) && outranks([a, b], 1, 0, top);

/** Nearest box face hit by a ray (slab test); of two in one plane, facing the same way, the one that is drawn. MapMaker picks paintable surfaces with it, and props and the measure tool land on what it hits (surfaceSnap.ts). */
export function raycastBoxes(origin: Vec3, dir: Vec3, boxes: readonly WorldBox[]): BoxHit | null {
  let best: BoxHit | null = null;
  for (const box of boxes) {
    // Turned boxes: test the ray in the box's own frame.
    let o = [origin.x, origin.y, origin.z];
    let d = [dir.x, dir.y, dir.z];
    const cx = (box.min[0] + box.max[0]) / 2;
    const cz = (box.min[2] + box.max[2]) / 2;
    if (box.yaw) {
      const [ox, oz] = yawXZ(origin.x - cx, origin.z - cz, -box.yaw);
      const [dx, dz] = yawXZ(dir.x, dir.z, -box.yaw);
      o = [cx + ox, origin.y, cz + oz];
      d = [dx, dir.y, dz];
    }
    let tmin = -Infinity;
    let tmax = Infinity;
    let axis = -1;
    let sign = 0;
    let miss = false;
    for (let i = 0; i < 3; i++) {
      const di = d[i]!;
      const oi = o[i]!;
      if (Math.abs(di) < 1e-12) {
        if (oi < box.min[i]! || oi > box.max[i]!) {
          miss = true;
          break;
        }
        continue;
      }
      let t1 = (box.min[i]! - oi) / di;
      let t2 = (box.max[i]! - oi) / di;
      // Entering through the min face means the face normal points to -axis.
      let s = -1;
      if (t1 > t2) {
        [t1, t2] = [t2, t1];
        s = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        axis = i;
        sign = s;
      }
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) {
        miss = true;
        break;
      }
    }
    if (miss || axis < 0 || tmin < 0) continue;
    if (best && tmin > best.distance + LEVEL) continue;
    const localNormal: [number, number, number] = [0, 0, 0];
    localNormal[axis] = sign;
    const [nx, nz] = box.yaw ? yawXZ(localNormal[0], localNormal[2], box.yaw) : [localNormal[0], localNormal[2]];
    const hit: BoxHit = { box, normal: [nx, localNormal[1], nz], localNormal, distance: tmin };
    if (best && Math.abs(tmin - best.distance) <= LEVEL && hit.normal.every((v, i) => Math.abs(v - best!.normal[i]!) < LEVEL)) {
      if (drawnOver(box, best.box, localNormal[1] === 1)) best = hit;
    } else if (!best || tmin < best.distance) best = hit;
  }
  return best;
}
