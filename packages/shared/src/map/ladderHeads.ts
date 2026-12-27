import { PLAYER } from '../sim/constants.ts';
import type { WorldBox } from './geometry.ts';
import type { MapDocument } from './schema.ts';
import { BoxesByPlace, isOver, supportBoxes, supportUnder } from './settle.ts';

/** Where the floor at a ladder's head is looked for: this far behind its face (m; one climbs over the edge that way), and to its sides. */
const BEHIND = [0.5, 0.7, 0.9, 1.1];
const ASIDE = [-0.3, 0, 0.3];
/** That floor lies from this far under the head to this far over it (m). */
const UNDER_HEAD = 0.8;
const OVER_HEAD = 0.4;
/** The way from the floor to the rungs: from this far behind the face to this far before it (m). */
const WAY = { from: -1, to: 0.3 };
/** What stands between these heights over the floor stops a body: over a step, under its chest (a beam higher up is ducked, or passed under). */
const LOW = PLAYER.maxStepHeight + 0.05;
const HIGH = 1.25;
/** Somebody may come this far beside the ladder's middle and still be taken by its rungs (m). */
const BESIDE = 0.6;
const STEP = 0.1;
/** Half a body's width (m), less the 5 cm isOver has to spare. */
const HALF = PLAYER.radius - 0.05;

export interface RailedLadder {
  id: string;
  /** What stands in the way: its id. */
  by: string;
}

/**
 * The ladders nobody can step onto from above: between their head and the floor there stands a rail, a rim or a wall, with
 * no opening a body fits through. Climbing up one gets over it; coming from above one has to hop it, and flies past the
 * rungs. `map` with its set pieces expanded; `boxes`: what stands on it (settle.ts supportBoxes), if already known.
 */
export function railedLadders(map: MapDocument, boxes?: readonly WorldBox[]): RailedLadder[] {
  const ladders = map.entities.filter((e) => e.kind === 'ladder');
  if (!ladders.length) return [];
  const places = new BoxesByPlace(boxes ?? supportBoxes(map));
  const out: RailedLadder[] = [];
  for (const l of ladders) {
    const [x, foot, z] = l.position;
    const head = foot + l.height;
    const [fx, fz] = [Math.sin(l.yaw), Math.cos(l.yaw)];
    /** A place so far before the ladder's face and to its side. */
    const at = (before: number, side: number): [number, number] => [x + fx * before + fz * side, z + fz * before - fx * side];
    let floor = -Infinity;
    for (const d of BEHIND) {
      for (const s of ASIDE) {
        const [px, pz] = at(-d, s);
        floor = Math.max(floor, supportUnder(places.at(px, pz), px, pz, head + OVER_HEAD, l.id));
      }
    }
    if (floor < head - UNDER_HEAD) continue;
    const near = [...new Set(places.round(x, z, 2))].filter((b) => b.max[1] > floor + LOW && b.min[1] < floor + HIGH);
    if (!near.length) continue;
    /** The first thing a body meets that goes by this side of the ladder's middle, or null. */
    const meets = (side: number): WorldBox | null => {
      for (let d = WAY.from; d <= WAY.to + 1e-6; d += STEP) {
        for (let s = -HALF; s <= HALF + 1e-6; s += HALF / 2) {
          const [px, pz] = at(d, side + s);
          const hit = near.find((b) => isOver(b, px, pz));
          if (hit) return hit;
        }
      }
      return null;
    };
    const straight = meets(0);
    if (!straight) continue;
    let way = false;
    for (let side = -BESIDE; side <= BESIDE + 1e-6 && !way; side += STEP) way = !meets(side);
    if (!way) out.push({ id: l.id, by: straight.sourceId });
  }
  return out;
}
