import { DOORWAY_SIZES, doorMake, doorPartsOf, doorwayOf } from './doorMakes.ts';
import type { WorldBox } from './geometry.ts';
import { dressingOf } from './materials.ts';
import type { DoorParts, MapDocument, MapEntity } from './schema.ts';

type Door = Extract<MapEntity, { kind: 'door' }>;
type Block = Extract<MapEntity, { kind: 'block' }>;
type Surface = NonNullable<WorldBox['surface']>;

/** How deep the lining of a doorway is where its wall isn't of blocks, metres: a tile's wall is as thick (catalog.ts TILE_DIMENSIONS). One in blocks is as deep as they are. */
const LINING_DEPTH = 0.5;
/** A Room doorway's frame is oak whatever the wall is made of (content/tiles/edges.json `door_room`), and so is its lining. */
const ROOM_FRAME: Surface = { material: 'core.oak_beam', tint: null };
/** Each threshold: what it is made of, how high it stands and how deep it is, metres. */
const THRESHOLDS: Readonly<Record<Exclude<NonNullable<DoorParts['threshold']>, 'none'>, { surface: Surface; height: number; depth: number }>> = {
  wood: { surface: { material: 'core.oak_beam', tint: null }, height: 0.02, depth: 0.3 },
  stone: { surface: { material: 'core.stone_trim', tint: null }, height: 0.03, depth: 0.42 },
  metal: { surface: { material: 'core.pbr_steel', tint: null }, height: 0.012, depth: 0.2 },
};

/** A box in a door's own frame as one of the map: on the grid where the door is, else turned with it. */
function boxAt(e: Door, [x0, x1]: readonly [number, number], [y0, y1]: readonly [number, number], depth: number, surface: Surface | undefined): WorldBox {
  const [c, s] = [Math.cos(e.yaw), Math.sin(e.yaw)];
  const mid = (x0 + x1) / 2;
  const at = [e.position[0] + mid * c, e.position[2] - mid * s] as const;
  const quarter = Math.abs(c) < 1e-6 ? 1 : Math.abs(s) < 1e-6 ? 0 : null;
  const [hx, hz] = quarter === 1 ? [depth / 2, (x1 - x0) / 2] : [(x1 - x0) / 2, depth / 2];
  return { min: [at[0] - hx, e.position[1] + y0, at[1] - hz], max: [at[0] + hx, e.position[1] + y1, at[1] + hz], kind: 'trim', sourceId: e.id, ...(quarter === null ? { yaw: e.yaw } : {}), ...(surface ? { surface } : {}) };
}

/** The blocks with a doorway in them, in the map's order: what a door can hang in. */
const wallsWithDoorways = (map: MapDocument): Block[] => map.entities.filter((b): b is Block => b.kind === 'block' && !!b.doorways?.length);

/** The block of a wall `e` hangs in, if it is one. */
function wallOf(walls: readonly Block[], e: Door): Block | undefined {
  const [x, y, z] = e.position;
  return walls.find((b) => {
    if (y < b.position[1] - 0.05 || y > b.position[1] + b.size[1]) return false;
    const [dx, dz] = [x - b.position[0], z - b.position[2]];
    const [c, s] = [Math.cos(b.yaw), Math.sin(b.yaw)];
    return Math.abs(dx * c - dz * s) <= b.size[0] / 2 && Math.abs(dx * s + dz * c) <= b.size[2] / 2;
  });
}

/**
 * What stands still of the doors made of parts (doorMakes.ts), as trim of the walls they hang in, drawn and never in the way:
 * the lining that brings the doorway in round the leaves, in what the doorway's frame is of (as geometry.ts
 * blockDoorwayTrim has it), and the threshold. The leaves are the door's own (sim/scenarioDefs.ts doorMotion).
 */
export function doorTrim(map: MapDocument): WorldBox[] {
  const out: WorldBox[] = [];
  // (Listed once, not looked for among all the map's things door by door: on St. Jasper's that was a tenth of every edit in MapMaker.)
  let walls: Block[] | null = null;
  for (const e of map.entities) {
    const make = e.kind === 'door' ? doorMake(e.style) : null;
    if (e.kind !== 'door' || !make) continue;
    const { width, height } = DOORWAY_SIZES[doorwayOf(e.style, e.size, e.parts)];
    const half = width / 2;
    const l = make.lining;
    const room = make.doorway === 'door_room';
    if (l) {
      const wall = wallOf((walls ??= wallsWithDoorways(map)), e);
      const depth = wall ? Math.min(wall.size[0], wall.size[2]) : LINING_DEPTH;
      const surface = room ? ROOM_FRAME : (dressingOf(wall?.material) ?? wall?.frames);
      for (const side of [-1, 1] as const) out.push(boxAt(e, side < 0 ? [-half, l - half] : [half - l, half], [0, height], depth, surface));
      out.push(boxAt(e, [l - half, half - l], [height - l, height], depth, surface));
    }
    const { threshold } = doorPartsOf(e)!;
    if (threshold !== 'none') {
      const t = THRESHOLDS[threshold];
      out.push(boxAt(e, [l - half, half - l], [0, t.height], t.depth, t.surface));
    }
  }
  return out;
}
