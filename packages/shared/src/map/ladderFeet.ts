import { SWIM_DEPTH, mapLiquids } from '../sim/liquids.ts';
import { LADDER_FOOT } from '../sim/movement.ts';
import type { WorldBox } from './geometry.ts';
import type { MapDocument } from './schema.ts';
import { BoxesByPlace, supportBoxes, supportUnder } from './settle.ts';
import { terrainHeightAt } from './terrain.ts';

/** Where one stands to get on: this far out from a ladder's face (sim/movement.ts ladderAt takes feet up to 0.75 m out), and to its sides (shares of its width). */
const OUT = [0.35, 0.55, 0.75];
const ASIDE = [-0.4, 0, 0.4];
/** A floor up to this far over its foot (m) is one to stand on too: a ladder sunk into the ground. */
const SUNK_FOOT = 1;

export interface HangingLadder {
  id: string;
  /** The highest floor in front of its foot (world Y); null: nothing there to stand on. */
  floor: number | null;
  /** How far its foot hangs over that (m). */
  gap: number | null;
}

/**
 * The ladders nobody walks onto from below: their foot hangs more than LADDER_FOOT over the floor in front of it (ground,
 * floors, blocks, props; in deep water a swimmer's feet count for one). A jump may still get one on; a map maker who
 * set one a little too high wonders why it doesn't take them. `map` with its set pieces expanded.
 */
export function hangingLadders(map: MapDocument, boxes?: readonly WorldBox[]): HangingLadder[] {
  const ladders = map.entities.filter((e) => e.kind === 'ladder');
  if (!ladders.length) return [];
  const places = new BoxesByPlace(boxes ?? supportBoxes(map));
  const water = mapLiquids(map.entities, map.terrain, map.paths).filter((l) => l.liquid === 'water' || l.liquid === 'swamp');
  const out: HangingLadder[] = [];
  for (const l of ladders) {
    const [x, foot, z] = l.position;
    const [fx, fz] = [Math.sin(l.yaw), Math.cos(l.yaw)];
    let floor = -Infinity;
    for (const d of OUT) {
      for (const share of ASIDE) {
        const px = x + fx * d + fz * share * l.width;
        const pz = z + fz * d - fx * share * l.width;
        const ground = map.terrain ? terrainHeightAt(map.terrain, px, pz) : null;
        // (Ground over it is a tunnel's roof, not its floor.)
        const on = Math.max(supportUnder(places.at(px, pz), px, pz, foot + SUNK_FOOT, l.id), ground !== null && ground <= foot + SUNK_FOOT ? ground : -Infinity);
        floor = Math.max(floor, on);
        for (const w of water) if (w.max.y > on && w.min.y < foot + SUNK_FOOT && px > w.min.x && px < w.max.x && pz > w.min.z && pz < w.max.z) floor = Math.max(floor, w.max.y - SWIM_DEPTH);
      }
    }
    if (foot - floor <= LADDER_FOOT + 0.005) continue;
    const known = Number.isFinite(floor);
    out.push({ id: l.id, floor: known ? Math.round(floor * 100) / 100 : null, gap: known ? Math.round((foot - floor) * 100) / 100 : null });
  }
  return out;
}
