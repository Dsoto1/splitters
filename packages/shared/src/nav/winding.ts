import { isTilted, yawXZ, type WorldBox } from '../map/geometry.ts';
import { hypot } from '../math.ts';

/** A box that is part of a tread of a winding flight (a spiral stair). */
export interface WindingTread {
  box: WorldBox;
  /** The tread's number from the flight's foot (from 0). */
  step: number;
  /** The middle the flight winds round (x, z). */
  newel: readonly [number, number];
  /** The angle from one tread to the next (radians). */
  angle: number;
}

/** From one tread's top to the next (m): what a body steps up (PLAYER.maxStepHeight) at most. */
const RISER = [0.08, 0.31] as const;
/** From one tread to the next round the newel (radians). */
const TURN = [Math.PI / 24, Math.PI / 3] as const;
/** From the newel to the middle of a tread's box (m), and from that to the next tread's. */
const REACH = 6;
const APART = 2.5;
/** Fewer treads than this one after the other are a few turned blocks, no flight. */
const FEWEST = 5;
/** A tread lies where the ones before it lead within this (m; MapMaker keeps places and turns to three decimals). */
const NEAR = 0.03;

/** Boxes by where their middles lie. */
class Places {
  private readonly cells = new Map<string, { box: WorldBox; x: number; z: number }[]>();
  constructor(boxes: readonly WorldBox[]) {
    for (const box of boxes) {
      const [x, z] = middle(box);
      const k = `${Math.floor(x / APART)},${Math.floor(z / APART)}`;
      const there = this.cells.get(k);
      if (there) there.push({ box, x, z });
      else this.cells.set(k, [{ box, x, z }]);
    }
  }
  /** Those within `r` (m, APART at most) of a place, their tops from `low` to `high`. */
  *within(x: number, z: number, r: number, low: number, high: number): Generator<WorldBox> {
    for (let gx = Math.floor((x - r) / APART); gx <= Math.floor((x + r) / APART); gx++)
      for (let gz = Math.floor((z - r) / APART); gz <= Math.floor((z + r) / APART); gz++)
        for (const t of this.cells.get(`${gx},${gz}`) ?? []) if (t.box.max[1] >= low && t.box.max[1] <= high && hypot(t.x - x, t.z - z) <= r) yield t.box;
  }
}

const middle = (b: WorldBox): [number, number] => [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];

/**
 * The treads of a level's winding flights, told by their shape: boxes that follow each other up by equal risers, each the
 * one below it turned by the same angle round one middle, the newel, which their own middle lines run through. The kit's
 * spiral stairs, MapMaker's (ordinary blocks) and those built by hand come out alike, and a map needs no mark for them. A
 * tread in several rings is as many boxes, each ring a row of its own.
 */
export function windingTreads(boxes: readonly WorldBox[]): WindingTread[] {
  const level = boxes.filter((b) => !isTilted(b) && !b.navThrough);
  const turned = level.filter((b) => b.yaw);
  const found = new Map<WorldBox, WindingTread>();
  if (turned.length < FEWEST - 1) return [];
  const near = new Places(turned);
  // (A tread that lies straight on the axes has no turn of its own: looked for among all boxes, once there is a row.)
  let all: Places | null = null;
  for (const a of turned) {
    const [ax, az] = middle(a);
    for (const b of near.within(ax, az, APART, a.max[1] + RISER[0], a.max[1] + RISER[1])) {
      if (found.has(a) && found.has(b)) continue;
      const [bx, bz] = middle(b);
      const riser = b.max[1] - a.max[1];
      for (const [u, v] of [[0, 1], [1, 0]] as const) {
        // Where a middle line of the one meets the same line of the other, as far from both: the newel.
        const [ux, uz] = yawXZ(u, v, a.yaw!);
        const [vx, vz] = yawXZ(u, v, b.yaw!);
        const cross = ux * vz - uz * vx;
        if (Math.abs(cross) < Math.sin(TURN[0])) continue;
        const s = ((bx - ax) * vz - (bz - az) * vx) / cross;
        const newel = [ax + ux * s, az + uz * s] as const;
        if (Math.abs(s) > REACH || Math.abs(hypot(bx - newel[0], bz - newel[1]) - Math.abs(s)) > NEAR) continue;
        const [px, pz, qx, qz] = [ax - newel[0], az - newel[1], bx - newel[0], bz - newel[1]];
        const turn = Math.atan2(px * qz - pz * qx, px * qx + pz * qz);
        if (Math.abs(turn) < TURN[0] || Math.abs(turn) > TURN[1]) continue;
        // On from the two, up and down, as long as a box lies where the next tread belongs.
        const row = [a, b];
        for (const way of [1, -1] as const) {
          for (let n = 1; ; n++) {
            const [cos, sin] = [Math.cos(turn * (way > 0 ? n + 1 : -n)), Math.sin(turn * (way > 0 ? n + 1 : -n))];
            const top = way > 0 ? b.max[1] + riser * n : a.max[1] - riser * n;
            const [next] = (all ??= new Places(level)).within(newel[0] + px * cos - pz * sin, newel[1] + px * sin + pz * cos, NEAR, top - NEAR, top + NEAR);
            if (!next) break;
            if (way > 0) row.push(next);
            else row.unshift(next);
          }
        }
        if (row.length < FEWEST) continue;
        row.forEach((box, step) => found.set(box, { box, step, newel, angle: Math.abs(turn) }));
      }
    }
  }
  return [...found.values()];
}
