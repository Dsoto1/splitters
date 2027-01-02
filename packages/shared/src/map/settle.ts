import { getProp } from '../content/props.ts';
import { envTilts, envVariant, getEnvSpecies, isEnvModel, type EnvSpeciesData, type EnvVariantData } from '../content/environment.ts';
import type { Vec3 } from '../math.ts';
import { coreCatalog, type TileCatalog } from './catalog.ts';
import { environmentPlacements, placementShapes } from './environment.ts';
import { blockBoxes, boxFootprint, buildMapGeometry, propBoxes, worldBoxBounds, yawXZ, type WorldBox } from './geometry.ts';
import { pathLiftNear, withPathsLaid } from './paths.ts';
import { PLAYER, WALK_SLOPE } from '../sim/constants.ts';
import type { LightEntity, LightFixture, MapDocument, MapEntity, PropEntity } from './schema.ts';
import { terrainHeightAt, type TerrainData } from './terrain.ts';
import { groundCutAt, mapGroundBores, rememberTerrainCuts, shapeGroundAtBores, terrainCuts } from './groundBore.ts';

/** What an environment tree stands on when settled on a slope: its trunk, not its crown's spread. */
const TRUNK_FOOTPRINT = [0.6, 0, 0.6] as const;

/**
 * Props on sloping ground. A prop is "settled" when its base sits at the
 * lowest ground under its footprint, so no corner hangs in the air (the
 * uphill side is sunk a little instead, the way a rock or a crate beds into a
 * hillside). Rocks, logs, stumps and plants also lean with the slope when
 * drawn; trees, buildings and furniture stay upright.
 */

/** Categories drawn leaning with the ground under them. */
export const TILTED_PROP_CATEGORIES: ReadonlySet<string> = new Set(['Plants & Flowers', 'Rocks & Wood']);
/** The most a natural prop leans (radians): steeper ground just beds it deeper. */
export const MAX_PROP_TILT = (25 * Math.PI) / 180;
/** How far above the ground under it a prop may sit before the validator calls it floating (metres). */
export const FLOAT_TOLERANCE = 0.2;
/** How far a prop's base may be sunk into what it stands on (metres). */
const SUNK = 0.1;
/** How far over a prop's bed what carries it ends at least (metres): a floor level with the ground does (settledPropY beds 3 cm under that). */
export const OVER_BED = 0.02;

/** The centre and the four corners of a prop's footprint (corners pulled in a little: models rarely fill their box). */
export function propFootprint(e: Pick<PropEntity, 'model' | 'position' | 'yaw' | 'scale'>): [number, number][] {
  const def = getProp(e.model);
  const [x, , z] = e.position;
  if (!def) return [[x, z]];
  // Trees stand on their trunk, not the spread of their crown.
  const env = getEnvSpecies(e.model);
  const box = env?.category === 'tree' ? TRUNK_FOOTPRINT : def.category === 'Trees' && def.collision ? def.collision : def.size;
  const hx = (box[0] * e.scale * 0.85) / 2;
  const hz = (box[2] * e.scale * 0.85) / 2;
  const c = Math.cos(e.yaw);
  const s = Math.sin(e.yaw);
  const pts: [number, number][] = [[x, z]];
  for (const [dx, dz] of [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ] as const) {
    pts.push([x + dx * c + dz * s, z - dx * s + dz * c]);
  }
  return pts;
}

/** Base height that beds a prop into the terrain at its X/Z (the lowest ground under its footprint), or null off the terrain. */
export function settledPropY(t: TerrainData, e: Pick<PropEntity, 'model' | 'position' | 'yaw' | 'scale'>): number | null {
  if (terrainHeightAt(t, e.position[0], e.position[2]) === null) return null;
  let low = Infinity;
  for (const [x, z] of propFootprint(e)) {
    const h = terrainHeightAt(t, x, z);
    if (h !== null) low = Math.min(low, h);
  }
  return bedded(low);
}

/** The base of a thing bedded into ground at `y`: a hair lower still, so the edge never shows a gap on bumpy ground. */
const bedded = (y: number): number => Math.round((y - 0.03) * 100) / 100;

/** Where a prop beds at its x and z (its base's height), or null off the terrain. */
export type Beds = (e: Pick<PropEntity, 'model' | 'position' | 'yaw' | 'scale'>) => number | null;
const bedsKept = new WeakMap<MapDocument, { catalog: TileCatalog; beds: Beds }>();

/**
 * Where props bed on a map with its set pieces expanded (MapMaker's view of it), as its document keeps their heights:
 * on the ground with the pads its buildings level round them in it (a crate set down beside a house on a hill sank half
 * a metre into the pad), and where the ground as made comes up through a floor and play keeps it under that floor
 * (terrainUnderFloors), just under the floor's top: the floor carries them, as any other does (an armchair dragged
 * across its room climbed onto ground nobody sees). The paths stay out: rebedProps moves props with those at every load.
 */
export function bedsOn(map: MapDocument, catalog: TileCatalog = coreCatalog): Beds {
  const kept = bedsKept.get(map);
  if (kept?.catalog === catalog) return kept.beds;
  const t = map.terrain;
  let play: { floors: BoxesByPlace; ground: TerrainData } | null = null;
  const beds: Beds = (e) => {
    const bed = t && settledPropY(t, e);
    if (!t || bed === null) return null;
    if (!play) {
      const boxes = buildMapGeometry(map, catalog);
      play = { floors: new BoxesByPlace(floorsOverGround(boxes, mapGroundBores(map, catalog).tiles)), ground: terrainUnderFloors(map, boxes, catalog)! };
    }
    // What is higher there in play: the ground, or the floor it was kept under. (A slab too small to hold a point of the
    // terrain pulls no ground down: it lies buried, and things stand on the lawn over it.)
    const shown = settledPropY(play.ground, e)!;
    if (shown >= bed) return bed;
    const [x, , z] = e.position;
    const made = terrainHeightAt(t, x, z)!;
    let top = -Infinity;
    for (const b of play.floors.at(x, z)) if (b.max[1] > shown + OVER_BED && b.max[1] < made + FLOOR_GAP && isOver(b, x, z)) top = Math.max(top, b.max[1]);
    return top === -Infinity ? bed : Math.min(bed, bedded(top - FLOOR_GAP));
  };
  bedsKept.set(map, { catalog, beds });
  return beds;
}

/** Ground normal under a point (from the slope across `span` metres), leaning at most `maxTilt`; null off the terrain. */
export function groundNormal(t: TerrainData, x: number, z: number, span = 0.6, maxTilt = MAX_PROP_TILT): Vec3 | null {
  const h = terrainHeightAt(t, x, z);
  if (h === null) return null;
  const hx0 = terrainHeightAt(t, x - span, z) ?? h;
  const hx1 = terrainHeightAt(t, x + span, z) ?? h;
  const hz0 = terrainHeightAt(t, x, z - span) ?? h;
  const hz1 = terrainHeightAt(t, x, z + span) ?? h;
  let n = { x: -(hx1 - hx0) / (2 * span), y: 1, z: -(hz1 - hz0) / (2 * span) };
  const flat = Math.hypot(n.x, n.z);
  const tilt = Math.atan(flat);
  if (tilt > maxTilt && flat > 0) {
    const k = Math.tan(maxTilt) / flat;
    n = { x: n.x * k, y: 1, z: n.z * k };
  }
  const len = Math.hypot(n.x, n.y, n.z);
  return { x: n.x / len, y: n.y / len, z: n.z / len };
}

/** Whether a prop leans with the ground when drawn. */
export function propTilts(model: string): boolean {
  const def = getProp(model);
  if (isEnvModel(model)) return envTilts(model);
  return !!def && TILTED_PROP_CATEGORIES.has(def.category);
}

/** Whether a point is over a box (5 cm to spare; a turned box by its own sides). */
export function isOver(b: WorldBox, x: number, z: number): boolean {
  let px = x;
  let pz = z;
  if (b.yaw) {
    const cx = (b.min[0] + b.max[0]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;
    const c = Math.cos(-b.yaw);
    const s = Math.sin(-b.yaw);
    const dx = x - cx;
    const dz = z - cz;
    px = cx + dx * c + dz * s;
    pz = cz - dx * s + dz * c;
  }
  return px >= b.min[0] - 0.05 && px <= b.max[0] + 0.05 && pz >= b.min[2] - 0.05 && pz <= b.max[2] + 0.05;
}

/** Top of whatever stands under (x, z) no higher than `y` + a little: floors, blocks, other props (`may`: only those it lets). */
export function supportUnder(boxes: readonly WorldBox[], x: number, z: number, y: number, skip: string, may?: (b: WorldBox) => boolean): number {
  let best = -Infinity;
  for (const b of boxes) {
    const top = b.max[1];
    if (top > y + SUNK || top <= best || b.kind === 'barrier' || b.sourceId === skip) continue;
    if (isOver(b, x, z) && (!may || may(b))) best = top;
  }
  return best;
}

/**
 * The top of what carries a prop: the highest floor, block or other prop under it that stands above the ground there
 * (`bed`, where the prop would settle) and no more than FLOAT_TOLERANCE below its base (`may`: only what it lets carry it).
 * Null on the ground, or on nothing.
 */
export function carriedOn(boxes: readonly WorldBox[], e: Pick<PropEntity, 'id' | 'position'>, bed: number, may?: (b: WorldBox) => boolean): number | null {
  const top = supportUnder(boxes, e.position[0], e.position[2], e.position[1], e.id, may);
  return top > bed + OVER_BED && top >= e.position[1] - FLOAT_TOLERANCE ? top : null;
}

/**
 * All that is under a prop by the same measures (or that it is sunk into a little), the top nearest its base first: a
 * parasol stands on the terrace, not on its table's foot.
 */
export function underfoot(boxes: readonly WorldBox[], e: Pick<PropEntity, 'id' | 'position'>, bed: number): WorldBox[] {
  const [x, y, z] = e.position;
  const off = (b: WorldBox) => Math.abs(b.max[1] - y);
  return boxes
    .filter((b) => b.sourceId !== e.id && b.kind !== 'barrier' && b.max[1] <= y + SUNK && b.max[1] >= y - FLOAT_TOLERANCE && b.max[1] > bed + OVER_BED && isOver(b, x, z))
    .sort((a, b) => off(a) - off(b));
}

/** Everything a prop can stand on: floors, blocks, other props and solid plants (a set piece's floors: only of the map with its set pieces expanded). */
export function supportBoxes(map: MapDocument): WorldBox[] {
  return [...buildMapGeometry(map), ...blockBoxes(map), ...blockBoxes(map, true), ...propBoxes(map), ...propBoxes(map, true), ...plantBoxes(map)];
}

/** A box about a plant's own place, before its scale and turn. */
type Stand = Pick<WorldBox, 'min' | 'max'>;
const stands = new WeakMap<EnvVariantData, readonly Stand[]>();

/** How high a round-shaped body of these corners (flat xyz) is over a place: the highest triangle between any three of them there. */
function heightOver(p: readonly number[], x: number, z: number): number {
  let best = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    for (let j = i + 3; j < p.length; j += 3) {
      for (let k = j + 3; k < p.length; k += 3) {
        const [ax, az, bx, bz] = [p[j]! - p[i]!, p[j + 2]! - p[i + 2]!, p[k]! - p[i]!, p[k + 2]! - p[i + 2]!];
        const area = ax * bz - bx * az;
        if (Math.abs(area) < 1e-9) continue;
        const u = ((x - p[i]!) * bz - bx * (z - p[i + 2]!)) / area;
        const v = (ax * (z - p[i + 2]!) - (x - p[i]!) * az) / area;
        if (u >= 0 && v >= 0 && u + v <= 1) best = Math.max(best, p[i + 1]! + u * (p[j + 1]! - p[i + 1]!) + v * (p[k + 1]! - p[i + 1]!));
      }
    }
  }
  return best;
}

/**
 * What a species' solid shapes (map/environment.ts) offer to stand on: a box round each, as high as the shape is over the
 * box's middle, for a log is thicker at one end and a boulder is round. Not limbs, which only stop shots, nor a cliff.
 */
function plantStands(species: EnvSpeciesData, v: EnvVariantData): readonly Stand[] {
  const kept = stands.get(v);
  if (kept) return kept;
  const out: Stand[] = [];
  for (const sh of placementShapes({ id: '', kind: 'prop', model: species.id, variant: v.index, position: [0, 0, 0], yaw: 0, scale: 1, solid: true, tint: null }, species)) {
    if (sh.blocks !== 'all' || sh.kind === 'mesh') continue;
    const points = sh.kind === 'hull' ? sh.points : [sh.a, sh.b].flatMap(([x, y, z]) => [x - sh.r, y - sh.r, z - sh.r, x + sh.r, y + sh.r, z + sh.r]);
    const along = (axis: number) => points.filter((_, i) => i % 3 === axis);
    const [xs, ys, zs] = [along(0), along(1), along(2)];
    const min: Stand['min'] = [Math.min(...xs), Math.min(...ys), Math.min(...zs)];
    const max: Stand['max'] = [Math.max(...xs), Math.max(...ys), Math.max(...zs)];
    if (sh.kind === 'hull') max[1] = Math.max(min[1], heightOver(points, (min[0] + max[0]) / 2, (min[2] + max[2]) / 2));
    out.push({ min, max });
  }
  stands.set(v, out);
  return out;
}

/** The solid plants of a map as boxes, scaled and turned with them. */
function plantBoxes(map: MapDocument): WorldBox[] {
  return environmentPlacements(map).flatMap(({ e, species }) =>
    plantStands(species, envVariant(species, e.variant)).map(({ min, max }): WorldBox => {
      const [px, py, pz] = e.position;
      const s = e.scale;
      const [x, z] = yawXZ(((min[0] + max[0]) / 2) * s, ((min[2] + max[2]) / 2) * s, e.yaw);
      const hw = ((max[0] - min[0]) / 2) * s;
      const hd = ((max[2] - min[2]) / 2) * s;
      return { min: [px + x - hw, py + min[1] * s, pz + z - hd], max: [px + x + hw, py + max[1] * s, pz + z + hd], kind: 'prop', sourceId: e.id, yaw: e.yaw };
    }),
  );
}

/** Side of a cell of the lookup below (metres). */
const PLACE = 8;
const placeKey = (i: number, j: number) => (i + 4096) * 8192 + j + 4096;

/** Boxes by where they stand: those that can be over a point, without a look at every box of the map (a drag asks for each prop at every step). */
export class BoxesByPlace {
  private asked = 0;
  private cells: Map<number, WorldBox[]> | null = null;
  constructor(private readonly boxes: readonly WorldBox[]) {}

  at(x: number, z: number): readonly WorldBox[] {
    // (A look or two, as an arrow key's press asks for: all of them, sooner than sorting them.)
    if (!this.cells && ++this.asked <= 8) return this.boxes;
    this.cells ??= this.sorted();
    return this.cells.get(placeKey(Math.floor(x / PLACE), Math.floor(z / PLACE))) ?? [];
  }

  /** Those that can be within `r` of a point; one may come twice. (Sorted at once: who asks for them goes over them again and again.) */
  round(x: number, z: number, r: number): readonly WorldBox[] {
    const cells = (this.cells ??= this.sorted());
    const out: WorldBox[] = [];
    for (let i = Math.floor((x - r) / PLACE); i <= Math.floor((x + r) / PLACE); i++) {
      for (let j = Math.floor((z - r) / PLACE); j <= Math.floor((z + r) / PLACE); j++) out.push(...(cells.get(placeKey(i, j)) ?? []));
    }
    return out;
  }

  private sorted(): Map<number, WorldBox[]> {
    const cells = new Map<number, WorldBox[]>();
    for (const b of this.boxes) {
      if (b.kind === 'barrier') continue;
      const w = (b.max[0] - b.min[0]) / 2;
      const d = (b.max[2] - b.min[2]) / 2;
      const rx = (b.yaw ? Math.hypot(w, d) : w) + 0.05;
      const rz = (b.yaw ? Math.hypot(w, d) : d) + 0.05;
      const x = (b.min[0] + b.max[0]) / 2;
      const z = (b.min[2] + b.max[2]) / 2;
      for (let i = Math.floor((x - rx) / PLACE); i <= Math.floor((x + rx) / PLACE); i++) {
        for (let j = Math.floor((z - rz) / PLACE); j <= Math.floor((z + rz) / PLACE); j++) {
          const key = placeKey(i, j);
          const cell = cells.get(key);
          if (cell) cell.push(b);
          else cells.set(key, [b]);
        }
      }
    }
    return cells;
  }
}

/** The part two outlines on the ground share (both convex, corners in order; `into`'s sides cut `shape`), as its corners. */
function shared(shape: readonly [number, number][], into: readonly [number, number][]): [number, number][] {
  let out = [...shape];
  // (Which way round `into` goes.)
  const turn = Math.sign(into.reduce((sum, [x, z], i) => sum + x * into[(i + 1) % into.length]![1] - into[(i + 1) % into.length]![0] * z, 0)) || 1;
  into.forEach(([ax, az], i) => {
    const [bx, bz] = into[(i + 1) % into.length]!;
    const inside = ([x, z]: [number, number]) => turn * ((bx - ax) * (z - az) - (bz - az) * (x - ax));
    out = out.flatMap((p, k) => {
      const q = out[(k + 1) % out.length]!;
      const [d, f] = [inside(p), inside(q)];
      const cut: [number, number][] = d * f < 0 ? [[p[0] + ((q[0] - p[0]) * d) / (d - f), p[1] + ((q[1] - p[1]) * d) / (d - f)]] : [];
      return d >= 0 ? [p, ...cut] : cut;
    });
  });
  return out;
}

/**
 * What a prop rests on to either side of it with nothing under its middle (a roof on two walls, a plank on two crates):
 * places where its own boxes lie on another's top (`within` so much; more than the ground: over `bed`) all round its middle,
 * so that it can't tip. On one side only it would: null.
 */
export function restsAcross(places: BoxesByPlace, e: Pick<PropEntity, 'id' | 'model' | 'position' | 'scale'>, bed: number, within = FLOAT_TOLERANCE): WorldBox[] | null {
  const def = getProp(e.model);
  if (!def || (!def.collision && !isEnvModel(e.model))) return null;
  const [x, , z] = e.position;
  const boxes = places.round(x, z, (Math.hypot(def.size[0], def.size[2]) * e.scale) / 2 + 0.1);
  // (What slopes carries nothing here: a box's top and underside are read as if it lay level.)
  const own = boxes.filter((b) => b.sourceId === e.id && !b.pitch && !b.roll);
  const round: number[] = [];
  const on = new Set<WorldBox>();
  for (const o of own) {
    const under = boxFootprint(o);
    const reach = Math.hypot(o.max[0] - o.min[0], o.max[2] - o.min[2]) / 2;
    for (const b of boxes) {
      const top = b.max[1];
      if (Math.abs(top - o.min[1]) > within || top <= bed + OVER_BED || b.kind === 'barrier' || b.sourceId === e.id || b.pitch || b.roll) continue;
      const far = reach + Math.hypot(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2;
      if (Math.hypot((b.min[0] + b.max[0] - o.min[0] - o.max[0]) / 2, (b.min[2] + b.max[2] - o.min[2] - o.max[2]) / 2) > far) continue;
      for (const [px, pz] of shared(under, boxFootprint(b))) {
        round.push(Math.atan2(pz - z, px - x));
        on.add(b);
      }
    }
  }
  // Its middle lies among those places if no half of what is round it is without one.
  round.sort((a, b) => a - b);
  return round.length > 2 && round.every((a, i) => (i ? a - round[i - 1]! : a + 2 * Math.PI - round[round.length - 1]!) < Math.PI - 1e-6) ? [...on] : null;
}

/** What is fastened to a wall lies this close to it or closer; what hangs from a ceiling, its top (metres). */
const WALL_REACH = 0.1;
const CEILING_REACH = 0.3;
/** What has a body of its own hangs only if it is as flat as a board (metres). */
const FLAT = 0.2;

/**
 * Whether a prop is fastened where it is, by its place alone: its back or its face against something upright (a banner, a
 * board, a lamp on a wall), both its ends (a window in its opening), or its top at a ceiling. Only what is walked through or
 * flat, and upright: a crate, a bed or a bush with its back to a wall stands there, a rug beside one lies there. (Counted
 * 2026-12-25 on copies of the 49 maps with ground: "Settle all" moves none of the 113 props that hang; each of 3,542
 * standing ones lifted by half a metre comes down again but 112: rails under a train, wall shelves, fences, some plants.)
 */
export function hangsThere(boxes: readonly WorldBox[], e: Pick<PropEntity, 'id' | 'model' | 'position' | 'yaw' | 'scale'>): boolean {
  const def = getProp(e.model);
  if (!def || isEnvModel(e.model) || (def.collision && Math.min(def.size[0], def.size[2]) * e.scale > FLAT)) return false;
  const [x, y, z] = e.position;
  const top = y + def.size[1] * e.scale;
  if (ceilingOver(boxes, x, z, top - 0.05, HANGING_PROPS.has(e.model) ? HANG_REACH : CEILING_REACH, e.id) !== null) return true;
  // What lies flat (a rug, a grave) hangs on no wall.
  if (def.size[1] < Math.min(def.size[0], def.size[2]) / 5) return false;
  // (isOver has 5 cm to spare of its own.)
  const out = WALL_REACH - 0.05;
  const hx = (def.size[0] * e.scale) / 2 + out;
  const hz = (def.size[2] * e.scale) / 2 + out;
  const c = Math.cos(e.yaw);
  const s = Math.sin(e.yaw);
  const mid = (y + top) / 2;
  let left = false;
  let right = false;
  for (const b of boxes) {
    if (b.min[1] > mid || b.max[1] < mid || b.kind === 'barrier' || b.sourceId === e.id) continue;
    if (isOver(b, x - hz * s, z - hz * c) || isOver(b, x + hz * s, z + hz * c)) return true;
    // Between two walls, not between two others of its kind (a row of rails).
    if (b.kind === 'prop') continue;
    left ||= isOver(b, x - hx * c, z + hx * s);
    right ||= isOver(b, x + hx * c, z - hx * s);
    if (left && right) return true;
  }
  return false;
}

/**
 * Props standing over terrain with a visible gap under them: nothing below
 * (floor, block, another prop) or to either side (restsAcross) holds them up
 * and they sit more than FLOAT_TOLERANCE above the lowest ground under their
 * footprint. Props well above the ground (more than 3 m) are taken to be
 * deliberate (hung lamps, signs) and left alone, and so is what hangs on
 * something (`hung`: that too).
 */
export function floatingProps(map: MapDocument, boxes: readonly WorldBox[] = supportBoxes(map), hung = false, beds: Beds = bedsOn(map)): { id: string; gap: number }[] {
  if (!map.terrain) return [];
  const places = new BoxesByPlace(boxes);
  const out: { id: string; gap: number }[] = [];
  for (const e of map.entities) {
    if (e.kind !== 'prop') continue;
    // A set piece's parts stand where the piece puts them (a board hung on a classroom's wall); MapMaker can't settle them.
    if (e.id.startsWith('sp_')) continue;
    const ground = beds(e);
    if (ground === null) continue;
    const gap = e.position[1] - (ground + 0.03);
    if (gap <= FLOAT_TOLERANCE || gap > 3) continue;
    if (supportUnder(boxes, e.position[0], e.position[2], e.position[1], e.id) > e.position[1] - FLOAT_TOLERANCE) continue;
    if (restsAcross(places, e, ground) || (!hung && hangsThere(boxes, e))) continue;
    out.push({ id: e.id, gap: Math.round(gap * 100) / 100 });
  }
  return out;
}

/**
 * Props bedded on the ground stay bedded when the ground changes under them.
 * MapMaker settles props on the map's own ground, but the game plays it with
 * the paths laid in (paths.ts: the ground under a walk is levelled to the
 * walk, its shoulders blended), so a bush or a lamp post beside a walk sat
 * sunk into it or stood off it by up to a quarter of a metre. A prop resting
 * on the ground before (its base within REBED_TOLERANCE of where settling
 * puts it) is moved by as much as its settled height moves; one held up by a
 * floor, block or another prop, or placed off the ground, stays put.
 */
export const REBED_TOLERANCE = 0.06;
export function rebedShift(before: TerrainData, after: TerrainData, e: Pick<PropEntity, 'model' | 'position' | 'yaw' | 'scale'>): number {
  const was = settledPropY(before, e);
  if (was === null || Math.abs(e.position[1] - was) > REBED_TOLERANCE) return 0;
  const now = settledPropY(after, e);
  return now === null ? 0 : Math.round((now - was) * 100) / 100;
}

/** Where rebedProps puts one prop's base when the ground goes from `before` to `after`, or null where it stays (held up by what's in `boxes`, or not on the ground). */
export function rebeddedY(before: TerrainData, after: TerrainData, boxes: readonly WorldBox[], e: Pick<PropEntity, 'id' | 'model' | 'position' | 'yaw' | 'scale'>): number | null {
  // A prop bedded on ground a buried tunnel cut away (a rock on the hillside where a portal's apron now is) has no
  // ground to stand on: it goes down onto what is built under it (the apron's floor), as plants there go altogether.
  const cuts = terrainCuts(after);
  if (cuts.length) {
    const [x, y, z] = e.position;
    const was = settledPropY(before, e);
    const now = terrainHeightAt(after, x, z);
    if (was !== null && now !== null && Math.abs(y - was) <= REBED_TOLERANCE && groundCutAt(cuts, x, now, z)) {
      const floor = supportUnder(boxes, x, z, Math.max(y, now), e.id);
      return Number.isFinite(floor) && Math.abs(floor - y) > 0.001 ? Math.round(floor * 1000) / 1000 : null;
    }
  }
  const dy = rebedShift(before, after, e);
  if (!dy) return null;
  if (supportUnder(boxes, e.position[0], e.position[2], e.position[1], e.id) > e.position[1] - FLOAT_TOLERANCE) return null;
  return Math.round((e.position[1] + dy) * 1000) / 1000;
}

/**
 * The same for anything the map holds: a prop, or a start point, a pickup or a mount, which stand on the ground at one
 * point (left behind, a start point is lifted out of the ground as the match begins, a pickup's disc is buried and a parked
 * bike stands in the sand). Flags, hills, sites and the rest stay where their author put them.
 */
export function rebeddedEntityY(before: TerrainData, after: TerrainData, boxes: readonly WorldBox[], e: MapEntity): number | null {
  if (e.kind === 'prop') return rebeddedY(before, after, boxes, e);
  if (e.kind !== 'spawn' && e.kind !== 'pickup' && e.kind !== 'mount') return null;
  const [x, y, z] = e.position;
  const was = terrainHeightAt(before, x, z);
  const now = terrainHeightAt(after, x, z);
  if (was === null || now === null || Math.abs(y - was) > REBED_TOLERANCE || groundCutAt(terrainCuts(after), x, now, z)) return null;
  const dy = Math.round((now - was) * 100) / 100;
  if (!dy || supportUnder(boxes, x, z, y, e.id) > y - FLOAT_TOLERANCE) return null;
  return Math.round((y + dy) * 1000) / 1000;
}

/** The map's props, start points, pickups and mounts on the ground re-bedded on `after` (the same map when none moves). `boxes`: what could hold them up instead. */
export function rebedProps(map: MapDocument, before: TerrainData, after: TerrainData, boxes: readonly WorldBox[]): MapDocument {
  let entities: MapDocument['entities'] | null = null;
  map.entities.forEach((e, i) => {
    const y = rebeddedEntityY(before, after, boxes, e);
    if (y === null) return;
    entities ??= [...map.entities];
    entities[i] = { ...e, position: [e.position[0], y, e.position[2]] } as MapEntity;
  });
  return entities ? { ...map, entities } : map;
}

/**
 * Hung fixtures. Ceiling panels, strip lights, hanging bulbs and chandelier
 * lights, and props that hang (chandeliers, a ceiling light panel, a hanging
 * brazier), are drawn fastened to the underside of whatever is over them: a
 * panel placed a little under a ceiling is drawn flush against it, a bulb's
 * cord and a chandelier's chain reach up to it, and a hung prop is drawn
 * with its top against it. Only a ceiling within HANG_REACH counts: further
 * up there is nothing to hang from and the fixture stays where it was put.
 * The light itself (where it shines from) and the map data never change.
 */
export const HANG_REACH = 1.5;
/** Props drawn hanging from the ceiling over them. */
export const HANGING_PROPS: ReadonlySet<string> = new Set(['prop.hm_chandelier', 'kit.house.chandelier_glass', 'prop.ge_chandelier', 'prop.hp_ceiling_light', 'prop.jt_hanging_brazier']);
/** How far above a light's position each fixture's top is (where it fastens to a ceiling). */
const FIXTURE_TOP: Partial<Record<LightFixture, number>> = { ceiling: 0.065, strip: 0.035, bulb: 0.6, chandelier: 0 };

/** The underside of the lowest box over (x, z) whose bottom is between `y` (less a hair) and `y` + `reach`, or null. */
export function ceilingOver(boxes: readonly WorldBox[], x: number, z: number, y: number, reach = HANG_REACH, skip = ''): number | null {
  let best: number | null = null;
  for (const b of boxes) {
    if (b.sourceId === skip || b.kind === 'barrier' || b.pitch || b.roll) continue;
    const bottom = b.min[1];
    if (bottom < y - 0.02 || bottom > y + reach || (best !== null && bottom >= best)) continue;
    let px = x;
    let pz = z;
    if (b.yaw) {
      const cx = (b.min[0] + b.max[0]) / 2;
      const cz = (b.min[2] + b.max[2]) / 2;
      const c = Math.cos(-b.yaw);
      const s = Math.sin(-b.yaw);
      const dx = x - cx;
      const dz = z - cz;
      px = cx + dx * c + dz * s;
      pz = cz - dx * s + dz * c;
    }
    if (px >= b.min[0] && px <= b.max[0] && pz >= b.min[2] && pz <= b.max[2]) best = bottom;
  }
  return best;
}

/** How far a light's fixture is drawn raised (ceiling panels, strips) or its cord/chain lengthened (bulbs, chandeliers) to reach the ceiling over it; 0 when there's none in reach or it already touches. */
export function fixtureGap(boxes: readonly WorldBox[], e: Pick<LightEntity, 'position' | 'fixture'>): number {
  const top = FIXTURE_TOP[e.fixture];
  if (top === undefined) return 0;
  const [x, y, z] = e.position;
  const ceiling = ceilingOver(boxes, x, z, y + top);
  const gap = ceiling === null ? 0 : ceiling - (y + top);
  return gap > 0.01 ? Math.round(gap * 1000) / 1000 : 0;
}

/** How far a hanging prop is drawn raised so its top meets the ceiling over it (0: not a hanging prop, no ceiling in reach, or touching). */
export function hungPropLift(boxes: readonly WorldBox[], e: Pick<PropEntity, 'id' | 'model' | 'position' | 'scale'>): number {
  if (!HANGING_PROPS.has(e.model)) return 0;
  const def = getProp(e.model);
  if (!def) return 0;
  const [x, y, z] = e.position;
  const top = y + def.size[1] * e.scale;
  const ceiling = ceilingOver(boxes, x, z, top, HANG_REACH, e.id);
  const gap = ceiling === null ? 0 : ceiling - top;
  return gap > 0.01 ? Math.round(gap * 1000) / 1000 : 0;
}

/**
 * Terrain kept under floors: wherever a floor lies over the ground, the
 * terrain beneath it is lowered so it never shows through (terrain a few
 * centimetres above or below a floor's top fights with it and shows as
 * streaks and patches, and terrain above a floor would be walked on). Inside
 * a floor the ground goes just under the slab; on the floor's edges just under
 * its top, so open ground outside meets the floor without a step. Only ground
 * near a floor is touched (within FLOOR_REACH of its top): a hill a floor is
 * buried in, or a valley far below a bridge, stays as it is.
 *
 * Why not deeper (measured 2026-11-09, docs/BUILDING_KIT.md "Ground and floors"): the shipped maps hold floors the
 * hill is meant to cover deeper than that: Sandfall's hypogeum rooms, the top of every flight cut into a terrace
 * (Sunken Kingdom, Iron Coast, Whiteout Station: the ground the flight arrives on is 4 m over its floor), Eagle
 * Spires' stepped blocks under its hills. A height grid can't tell those from a tunnel's cut, and a hill over a
 * tunnel always crosses its mouth. A deep cut is the map maker's to make: MapMaker's Cut ground to floors (the
 * selection menu) lowers the ground as made over the selected floors, however deep, in one undo step.
 *
 * Stair feet (stepFeet): open ground a little under the foot of a flight, a kerb or any step (a solid no taller than
 * a player steps, standing on a floor or the ground) comes up to just under the step's base, so a flight rising from
 * the ground (new terrain sits 0.15 m under a level, a flight's first step is 0.25 m up) is climbed as a step, not a
 * 0.4 m lip bots and players can't take.
 *
 * Returns the same terrain when nothing changed. It is worked out from the ground as made every time
 * (withGroundAsPlayed: every load as played, and MapMaker's view) and never stored: the map's file and MapMaker's
 * document keep the ground as made, and the ground under a floor (or by a step) that moves or goes comes back as it
 * was.
 */
export const FLOOR_REACH = 3;
/** The lowest a map's ground goes (cm over its base: map/schema.ts Terrain `heights`). */
const LOWEST_GROUND = -5000;
/** How far under a floor's top the ground stays along its edges (under the rest of it: under the slab). */
const FLOOR_GAP = 0.05;
/**
 * The floors play keeps the ground under, highest first: ground lowered under an upper floor may then reach a lower
 * one, and goes under that too in the same pass (so a second pass changes nothing). `buried`: a buried tunnel's own
 * floors pull no ground down (the hill stays over them).
 */
function floorsOverGround(boxes: readonly WorldBox[], buried: ReadonlySet<string>): WorldBox[] {
  return boxes.filter((b) => b.kind === 'floor' && !b.yaw && !b.pitch && !b.roll && !buried.has(b.sourceId)).sort((a, b) => b.max[1] - a.max[1]);
}

export function terrainUnderFloors(map: MapDocument, boxes: readonly WorldBox[] = buildMapGeometry(map), catalog: TileCatalog = coreCatalog): TerrainData | null {
  if (!map.terrain) return map.terrain;
  // Buried tunnels (groundBore.ts): the ground comes down at their mouths, and their own floors pull no ground under
  // them (the hill stays on top; what crosses the bore is cut out of the surface instead).
  const bores = mapGroundBores(map, catalog);
  const t = bores.tiles.size ? shapeGroundAtBores(map.terrain, bores) : map.terrain;
  let heights: number[] | null = null;
  const s = t.spacing;
  // (No deeper than a map's ground goes: under the lowest basements it stops there, and their rooms are cut out of it.)
  const cm = (y: number) => Math.max(LOWEST_GROUND, Math.floor((y - t.baseY) * 100));
  const floors = floorsOverGround(boxes, bores.tiles);
  // (A buried piece's own low parts are no steps to bring the ground up to.)
  const foot = stepFootVertices(t, bores.tiles.size ? boxes.filter((b) => !bores.tiles.has(b.sourceId)) : boxes);
  // What the walks need under a floor's top: at the floor's edge, and anywhere on the ground's squares round a point under it.
  const walk = walkRoom(map.paths, s / 2);
  const around = walkRoom(map.paths, s);
  // (The most any of them needs: ground further under a floor's top than this is left without asking for the walks there.)
  const room = Math.max(UNDER_TOP, walk.most);
  for (const b of floors) {
    const top = b.max[1];
    const c0 = Math.max(0, Math.ceil((b.min[0] - 0.01 - t.origin[0]) / s));
    const c1 = Math.min(t.cols - 1, Math.floor((b.max[0] + 0.01 - t.origin[0]) / s));
    const r0 = Math.max(0, Math.ceil((b.min[2] - 0.01 - t.origin[1]) / s));
    const r1 = Math.min(t.rows - 1, Math.floor((b.max[2] + 0.01 - t.origin[1]) / s));
    for (let r = r0; r <= r1; r++) {
      const z = t.origin[1] + r * s;
      const zEdge = z <= b.min[2] + 0.01 || z >= b.max[2] - 0.01;
      for (let c = c0; c <= c1; c++) {
        const x = t.origin[0] + c * s;
        const edge = zEdge || x <= b.min[0] + 0.01 || x >= b.max[0] - 0.01;
        const i = r * t.cols + c;
        const h = (heights ?? t.heights)[i]!;
        const y = t.baseY + h / 100;
        if (y <= top - room || y > top + FLOOR_REACH) continue;
        // The edge at a step's foot (a flight starting on the floor's edge) stays only STEP_GAP under the top.
        const footBase = edge ? foot.get(i) : undefined;
        const gap = footBase !== undefined && Math.abs(top - footBase) < 0.06 ? STEP_GAP : edge ? Math.max(UNDER_TOP, walk(x, z)) : UNDER_TOP;
        if (y <= top - gap + 1e-6) continue;
        const want = cm(edge ? top - gap : Math.min(top - FLOOR_GAP, b.min[1] - 0.02));
        if (h > want) {
          heights ??= [...t.heights];
          heights[i] = want;
        }
      }
    }
  }
  let out = heights ? { ...t, heights } : t;
  // The ground outside a floor's edge may be a step's foot, and come up itself: until neither moves (twice, at most three times).
  // (After the first turn only where the last one moved something: a point's answer hangs on its own height and those
  // round it, so elsewhere it is the one it has.)
  let near: Uint8Array | null = null;
  for (let turn = 0; turn < 4; turn++) {
    const met = meetFloors(out, floors, walk, around, near) ?? out;
    const next = stepFeet(met, foot, floors) ?? met;
    if (next === out) break;
    near = pointsNear(out, next, 2);
    out = next;
  }
  // The same terrain when the passes together changed nothing (a rim's pin undone by a neighbour's step foot is two
  // changes and no difference: the ground as played stays the object it was).
  if (out !== map.terrain && out.heights.length === map.terrain.heights.length && out.heights.every((h, i) => h === map.terrain!.heights[i])) out = map.terrain;
  rememberTerrainCuts(out, bores.cuts);
  return out;
}

/** The ground under a map's floors as last worked out, and all it was worked out from (terrainUnderFloorsAgain). */
export interface GroundUnderFloors {
  readonly ground: TerrainData;
  readonly from: TerrainData;
  readonly paths: MapDocument['paths'];
  readonly bores: string;
  readonly parts: readonly WorldBox[];
}
/**
 * How many of the ground's points a changed floor or step can reach: a turn looks one point round itself and there are
 * four (what gives way beside a lower floor passes a little further). Twice that is worked out again and the outer part
 * only compared: where anything moved out there after all, everything is worked out.
 */
const GROUND_REACH = 10;

/**
 * terrainUnderFloors after an edit (MapMaker works the ground out with every one): the very same heights, but only the
 * ground round the floors and steps that changed is worked out again. `was`: the last answer (null: from nothing). All of
 * it again when the ground as made, the paths or the tunnels changed, or the edit was a wide one.
 */
export function terrainUnderFloorsAgain(was: GroundUnderFloors | null, map: MapDocument & { terrain: TerrainData }, boxes: readonly WorldBox[], catalog: TileCatalog = coreCatalog): GroundUnderFloors {
  const from = map.terrain;
  const tunnels = mapGroundBores(map, catalog);
  const bores = tunnels.tiles.size || tunnels.cuts.length ? JSON.stringify({ ...tunnels, tiles: [...tunnels.tiles] }) : '';
  const parts = boxes.filter((b) => !b.pitch && !b.roll && !tunnels.tiles.has(b.sourceId) && ((b.kind === 'floor' && !b.yaw) || (b.kind === 'solid' && b.max[1] - b.min[1] <= STEP_RISE)));
  const all = (): GroundUnderFloors => ({ ground: terrainUnderFloors(map, boxes, catalog)!, from, paths: map.paths, bores, parts });
  if (!was || was.from !== from || was.paths !== map.paths || was.bores !== bores) return all();
  // The stretch of the list that isn't as it was; in it, what an edit changed (changedParts).
  let a = 0;
  let b = parts.length;
  let e = was.parts.length;
  while (a < b && a < e && samePart(parts[a]!, was.parts[a]!)) a++;
  while (b > a && e > a && samePart(parts[b - 1]!, was.parts[e - 1]!)) b--, e--;
  if (a === b && a === e) return { ...was, parts };
  const { cols, rows, spacing: s, origin } = from;
  let [c0, c1, r0, r1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const x of changedParts(parts.slice(a, b), was.parts.slice(a, e))) {
    const w = worldBoxBounds(x);
    c0 = Math.min(c0, Math.floor((w.min[0]! - origin[0]) / s) - 1);
    c1 = Math.max(c1, Math.ceil((w.max[0]! - origin[0]) / s) + 1);
    r0 = Math.min(r0, Math.floor((w.min[2]! - origin[1]) / s) - 1);
    r1 = Math.max(r1, Math.ceil((w.max[2]! - origin[1]) / s) + 1);
  }
  if ((c1 - c0 + 6 * GROUND_REACH) * (r1 - r0 + 6 * GROUND_REACH) > (cols * rows) / 3) return all();
  // What stands within three reaches of it, so that two reaches come out right.
  const wide = 3 * GROUND_REACH;
  const [x0, x1, z0, z1] = [origin[0] + (c0 - wide) * s, origin[0] + (c1 + wide) * s, origin[1] + (r0 - wide) * s, origin[1] + (r1 + wide) * s];
  const near = parts.filter((x) => {
    const w = worldBoxBounds(x);
    return w.max[0]! >= x0 && w.min[0]! <= x1 && w.max[2]! >= z0 && w.min[2]! <= z1;
  });
  const again = terrainUnderFloors(map, near, catalog)!.heights;
  let heights: number[] | null = null;
  const own = GROUND_REACH;
  for (let r = Math.max(0, r0 - 2 * own); r <= Math.min(rows - 1, r1 + 2 * own); r++) {
    for (let c = Math.max(0, c0 - 2 * own); c <= Math.min(cols - 1, c1 + 2 * own); c++) {
      const i = r * cols + c;
      if (again[i] === was.ground.heights[i]) continue;
      if (c < c0 - own || c > c1 + own || r < r0 - own || r > r1 + own) return all();
      heights ??= [...was.ground.heights];
      heights[i] = again[i]!;
    }
  }
  if (!heights) return { ...was, parts };
  // (As terrainUnderFloors: the same terrain as made where nothing differs from it.)
  const ground = heights.every((h, i) => h === from.heights[i]) ? from : { ...was.ground, heights };
  rememberTerrainCuts(ground, tunnels.cuts);
  return { ground, from, paths: map.paths, bores, parts };
}

/**
 * The boxes of two stretches that aren't in both. A set piece's stand apart (its tiles among the tiles, its blocks among the
 * blocks), so with it in or out most of the list lies between two changes. What is left without the sources only one side has must
 * match one to one, in the same order (the order decides where floors overlap); where it doesn't, all of it counts as changed.
 */
function changedParts(now: readonly WorldBox[], was: readonly WorldBox[]): WorldBox[] {
  const [inNow, inWas] = [new Set(now.map((x) => x.sourceId)), new Set(was.map((x) => x.sourceId))];
  const [here, there] = [now.filter((x) => inWas.has(x.sourceId)), was.filter((x) => inNow.has(x.sourceId))];
  if (here.length !== there.length) return [...now, ...was];
  const out = [...now.filter((x) => !inWas.has(x.sourceId)), ...was.filter((x) => !inNow.has(x.sourceId))];
  here.forEach((x, i) => samePart(x, there[i]!) || out.push(x, there[i]!));
  return out;
}

function samePart(a: WorldBox, b: WorldBox): boolean {
  if (a === b) return true;
  const [p, q, v, w] = [a.min, a.max, b.min, b.max];
  return a.kind === b.kind && p[0] === v[0] && p[1] === v[1] && p[2] === v[2] && q[0] === w[0] && q[1] === w[1] && q[2] === w[2] && (a.yaw ?? 0) === (b.yaw ?? 0);
}

/** How far under a floor's top the ground's points under it stay at least (as terrainUnderFloors leaves them). */
const UNDER_TOP = 0.05;
/**
 * How far under a floor's top a walk drawn over the ground ends. Walks are drawn pulled towards the camera (the client's
 * pathMeshes.ts), so one just under a floor shows through it from further off: a centimetre under from 5 m, three from 14.
 */
const WALK_UNDER = 0.03;
/** Ground no further than this under a slab has nothing between it and the slab (terrainUnderFloors leaves 2 cm; older maps keep up to 14 cm in their file). */
const UNDER_SLAB = 0.2;
/** The deepest a point under a floor goes, below the floor's top, to bring higher ground outside down to its edge. */
const EDGE_DEPTH = 1.5;
/** How far the ground along one edge may lie off for the sake of another: under the lower of the floor's rim and the ground outside, or over the ground outside. */
const EDGE_SLACK = 0.1;
/** The steepest the open ground may be made to fall towards a floor (metres a metre: 35 degrees): what players and bots both walk, and a little less (heights are whole centimetres). */
const EDGE_FALL = WALK_SLOPE - 0.05;

/**
 * Open ground meets a floor whose edge runs between two rows of the ground's points (terrainUnderFloors). The row inside
 * lies under the slab, so the ground outside fell away towards the floor (a ditch as deep as the slab, with the slab's
 * side showing), or, where the ground outside is higher than the floor, ran on over the floor's edge (grass indoors).
 * Each such point moves, unseen under the floor: up until the ground along the floor's edge is level with the ground's
 * next points outside, and down until it is STEP_GAP under the floor's top all along the edge (EDGE_DEPTH at most), or
 * further where a walk crosses it (walkRoom), so the walk ends at the floor. On a hillside, where its edges want different
 * things, no edge gets a bank or a ditch of more than EDGE_SLACK for another (but for a ditch no deeper than the slab). No
 * ground is brought down so far that the open ground beside the floor gets too steep to walk (EDGE_FALL). Only ground right
 * under a slab moves (UNDER_SLAB): never into a room, a pit or the air under a bridge. Null when nothing changed.
 * `only`: the points asked for (1), all when null.
 */
function meetFloors(t: TerrainData, all: readonly WorldBox[], walk: (x: number, z: number) => number, around: (x: number, z: number) => number, only: Uint8Array | null): TerrainData | null {
  const { cols, rows, baseY, spacing: s } = t;
  const [x0, z0] = t.origin;
  const span = (b: WorldBox) => [
    Math.max(0, Math.ceil((b.min[0] - 0.01 - x0) / s)), Math.min(cols - 1, Math.floor((b.max[0] + 0.01 - x0) / s)),
    Math.max(0, Math.ceil((b.min[2] - 0.01 - z0) / s)), Math.min(rows - 1, Math.floor((b.max[2] + 0.01 - z0) / s)),
  ] as const;
  // (Its neighbours' ground is looked at too, so the floors over those count.)
  const asked = only && spread(only, cols, rows, 1);
  const floors = !asked ? all : all.filter((b) => {
    const [c0, c1, r0, r1] = span(b);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (asked[r * cols + c]) return true;
    return false;
  });
  // The points right under a floor, and on which of a point's four sides (a bit for each): the ground there isn't open
  // (under a deck or an upper storey it is). A point on a seam between floors has one on all four, as if it were one floor.
  const covered = new Uint8Array(cols * rows);
  for (const b of floors) {
    const [c0, c1, r0, r1] = span(b);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const y = baseY + t.heights[r * cols + c]! / 100;
        if (y > b.max[1] || y < b.min[1] - UNDER_SLAB) continue;
        const sides = (x0 + c * s > b.min[0] + 0.01 ? 5 : 0) | (x0 + c * s < b.max[0] - 0.01 ? 10 : 0);
        covered[r * cols + c]! |= sides & ((z0 + r * s > b.min[2] + 0.01 ? 3 : 0) | (z0 + r * s < b.max[2] - 0.01 ? 12 : 0));
      }
    }
  }
  // Only a point with open ground beside it has anything to meet (most lie in the middle of a floor).
  const open = (c: number, r: number) => c >= 0 && r >= 0 && c < cols && r < rows && !covered[r * cols + c];
  const byOpen = (c: number, r: number) => open(c - 1, r) || open(c + 1, r) || open(c, r - 1) || open(c, r + 1) || open(c - 1, r - 1) || open(c + 1, r + 1);
  // Heights for each point, over every floor it is under: under the lowest top (`lowest`; by UNDER_TOP, or what a walk on one of the
  // squares round it needs); just under the slab; the highest ground outside; the most it may come up without a bank, and
  // the least without a ditch; the most for the floors' edges; the least that leaves the open ground beside it walkable.
  type Reach = { slab: number; out: number; bank: number; ditch: number; edge: number; fall: number };
  const points = new Map<number, Reach>();
  const lowest = new Float64Array(cols * rows).fill(Infinity);
  for (const b of floors) {
    const top = b.max[1] - UNDER_TOP;
    const [c0, c1, r0, r1] = span(b);
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const i = r * cols + c;
        if ((only && !only[i]) || !byOpen(c, r)) continue;
        const y = baseY + t.heights[i]! / 100;
        if (y > b.max[1] + FLOOR_REACH) continue;
        lowest[i] = Math.min(lowest[i]!, b.max[1]);
        if (y < b.min[1] - UNDER_SLAB) continue;
        const west = (x0 + c * s - b.min[0]) / s;
        const east = (b.max[0] - x0 - c * s) / s;
        const south = (z0 + r * s - b.min[2]) / s;
        const north = (b.max[2] - z0 - r * s) / s;
        // A point on the edge itself is in the open: it moves only where it went under the slab, as older maps have it.
        if (y >= b.min[1] && covered[i] !== 15) continue;
        let p = points.get(i);
        if (!p) points.set(i, p = { slab: Infinity, out: -Infinity, bank: Infinity, ditch: -Infinity, edge: Infinity, fall: -Infinity });
        p.slab = Math.min(p.slab, top, b.min[1] - 0.02);
        // The ground's next point outside, `share` of the way to which the floor ends.
        const look = (dc: number, dr: number, share: number) => {
          if (share >= 1 || !open(c + dc, r + dr)) return;
          const out = baseY + t.heights[(r + dr) * cols + c + dc]! / 100;
          if (out > b.max[1] + FLOOR_REACH) return;
          const part = Math.max(0, share);
          // How far under the floor's top the ground meets this edge.
          const gap = Math.max(STEP_GAP, walk(x0 + (c + dc * part) * s, z0 + (r + dr * part) * s));
          // This point's height for the ground to pass the floor's edge at `y`.
          const at = (y: number) => (y - out * part) / (1 - part);
          p.out = Math.max(p.out, out);
          p.bank = Math.min(p.bank, at(out + EDGE_SLACK));
          p.ditch = Math.max(p.ditch, at(Math.min(b.max[1] - STEP_GAP, out) - EDGE_SLACK));
          p.edge = Math.min(p.edge, Math.max(at(b.max[1] - gap), b.max[1] - EDGE_DEPTH));
          p.fall = Math.max(p.fall, out - EDGE_FALL * s * Math.hypot(dc, dr));
        };
        look(-1, 0, west);
        look(1, 0, east);
        look(0, -1, south);
        look(0, 1, north);
        // (Each of the ground's squares is two triangles, split from its low corner to its high one.)
        look(-1, -1, Math.min(west, south));
        look(1, 1, Math.min(east, north));
      }
    }
  }
  let heights: number[] | null = null;
  const moved: number[] = [];
  const cm = (y: number) => Math.max(LOWEST_GROUND, Math.floor((y - baseY) * 100 + 1e-6));
  for (const [i, p] of points) {
    if (p.out === -Infinity) continue;
    const h = t.heights[i]!;
    const lid = lowest[i]! - Math.max(UNDER_TOP, around(x0 + (i % cols) * s, z0 + Math.floor(i / cols) * s));
    const cap = Math.min(lid, Math.max(p.edge, Math.min(p.slab, p.ditch), Math.min(baseY + h / 100, p.fall)));
    const to = Math.min(Math.max(h, cm(Math.min(p.out, p.bank))), cm(cap));
    if (to === h) continue;
    heights ??= [...t.heights];
    heights[i] = to;
    moved.push(i);
  }
  if (!heights) return null;
  // (Every floor: one between the ground's points holds none of those asked for.)
  keepUnder(t, heights, moved.filter((i) => heights![i]! > t.heights[i]!), all);
  return moved.some((i) => heights![i] !== t.heights[i]) ? { ...t, heights } : null;
}

/**
 * What came up to meet one floor's edge (meetFloors; `raised`: those points) goes back down as far as it would run over a lower floor beside it
 * (LAWN-UNDER-FLOORS): a planted bed along a house's wall has the house's floor half a metre on, a stair's upper slab the
 * slab below it. Never lower than the ground was. Points under a floor were measured against its own edges, so only
 * those beside it give way to it. A floor the ground lay over before (a cellar's) isn't looked at, nor the part of one
 * that another floor lies on.
 */
function keepUnder(t: TerrainData, heights: number[], raised: readonly number[], floors: readonly WorldBox[]): void {
  const { cols, rows, baseY, spacing: s } = t;
  const [ox, oz] = t.origin;
  // The ground's squares with a corner that came up.
  const came = new Uint8Array(cols * rows);
  // (The highest corner of those squares, one that didn't come up too: which floors are looked at hangs on the ground
  // beside them, never on what came up elsewhere on the map.)
  let highest = -Infinity;
  for (const i of raised) {
    const c = i % cols;
    const r = (i - c) / cols;
    for (let q = Math.max(0, r - 1); q <= Math.min(rows - 1, r + 1); q++) {
      for (let p = Math.max(0, c - 1); p <= Math.min(cols - 1, c + 1); p++) highest = Math.max(highest, heights[q * cols + p]!);
    }
    came[i] = 1;
    if (i % cols) came[i - 1] = 1;
    if (i >= cols) came[i - cols] = 1;
    if (i % cols && i >= cols) came[i - cols - 1] = 1;
  }
  const hidden = (b: WorldBox, x0: number, x1: number, z0: number, z1: number) =>
    floors.some((a) => a.max[1] > b.max[1] && a.min[1] <= b.max[1] + STEP_GAP && a.min[0] <= x0 + 0.01 && a.max[0] >= x1 - 0.01 && a.min[2] <= z0 + 0.01 && a.max[2] >= z1 - 0.01);
  const near = 0.01 / s;
  for (const b of floors) {
    // The floor on the ground's squares, counted in squares.
    const [fx0, fx1, fz0, fz1] = [(b.min[0] - ox) / s, (b.max[0] - ox) / s, (b.min[2] - oz) / s, (b.max[2] - oz) / s];
    const [c0, c1] = [Math.max(0, Math.floor(fx0)), Math.min(cols - 2, Math.ceil(fx1) - 1)];
    const [r0, r1] = [Math.max(0, Math.floor(fz0)), Math.min(rows - 2, Math.ceil(fz1) - 1)];
    const top = (b.max[1] - baseY) * 100;
    if (highest <= top - STEP_GAP * 100) continue;
    for (let r = r0; r <= r1; r++) {
      // (This runs after every edit in MapMaker: the squares on a floor's edge alone, those inside have all corners under it.)
      const step = r === r0 || r === r1 ? 1 : Math.max(1, c1 - c0);
      for (let c = c0; c <= c1; c += step) {
        const i = r * cols + c;
        if (!came[i]) continue;
        const corners = [i, i + 1, i + cols, i + cols + 1] as const;
        // (Only what lies over the floor's height can carry the ground over it.)
        if (Math.max(heights[i]!, heights[i + 1]!, heights[i + cols]!, heights[i + cols + 1]!) <= top - STEP_GAP * 100) continue;
        const under = (n: number) => c + (n & 1) >= fx0 - near && c + (n & 1) <= fx1 + near && r + (n >> 1) >= fz0 - near && r + (n >> 1) <= fz1 + near;
        const gives = corners.map((k, n) => heights[k]! > t.heights[k]! && !under(n));
        if (!gives.includes(true)) continue;
        const [u0, u1, v0, v1] = [Math.max(0, fx0 - c), Math.min(1, fx1 - c), Math.max(0, fz0 - r), Math.min(1, fz1 - r)];
        // Where the ground can be highest on the floor's part of the square: its corners, and where the square's fold
        // (two triangles, split from the low corner to the high one) enters and leaves it.
        const places: [number, number][] = [[u0, v0], [u1, v0], [u0, v1], [u1, v1]];
        const [d0, d1] = [Math.max(u0, v0), Math.min(u1, v1)];
        if (d0 < d1) places.push([d0, d0], [d1, d1]);
        let seen: boolean | null = null;
        for (const [u, v] of places) {
          const share = u >= v ? [1 - u, u - v, 0, v] : [1 - v, 0, v - u, u];
          const at = (h: readonly number[]) => corners.reduce((sum, k, n) => sum + share[n]! * h[k]!, 0);
          if (at(t.heights) > top) continue;
          // (Again where a corner had less to give back than its part.)
          for (let turn = 0; turn < 4; turn++) {
            const over = at(heights) - (top - STEP_GAP * 100);
            const parts = corners.map((k, n) => (gives[n] && heights[k]! > t.heights[k]! ? share[n]! : 0));
            const sum = parts.reduce((q, x) => q + x, 0);
            if (over <= 1e-6 || sum < 1e-6) break;
            // (Asked last: it goes through every floor.)
            if (!(seen ??= !hidden(b, ox + (c + u0) * s, ox + (c + u1) * s, oz + (r + v0) * s, oz + (r + v1) * s))) break;
            corners.forEach((k, n) => { if (parts[n]! > 0) heights[k] = Math.max(t.heights[k]!, Math.floor(heights[k]! - over / sum)); });
          }
        }
      }
    }
  }
}

/** `points` (1 each) and those up to `d` rows and columns from one. */
function spread(points: Uint8Array, cols: number, rows: number, d: number): Uint8Array {
  const out = new Uint8Array(points.length);
  for (let i = 0; i < points.length; i++) {
    if (!points[i]) continue;
    const c = i % cols;
    const r = (i - c) / cols;
    for (let q = Math.max(0, r - d); q <= Math.min(rows - 1, r + d); q++) out.fill(1, q * cols + Math.max(0, c - d), q * cols + Math.min(cols - 1, c + d) + 1);
  }
  return out;
}

/** The points of `b` that lie at another height than in `a`, and those up to `d` rows and columns from one. */
function pointsNear(a: TerrainData, b: TerrainData, d: number): Uint8Array {
  const moved = new Uint8Array(b.heights.length);
  for (let i = 0; i < moved.length; i++) if (b.heights[i] !== a.heights[i]) moved[i] = 1;
  return spread(moved, b.cols, b.rows, d);
}

/** How far under a floor's top the ground has to be for the walks drawn over it at (x, z) and up to `margin` beside them to end under the floor (WALK_UNDER): 0 where there is none, `most` anywhere. */
function walkRoom(paths: MapDocument['paths'], margin: number): ((x: number, z: number) => number) & { readonly most: number } {
  const lift = pathLiftNear(paths, margin);
  const room = (x: number, z: number) => {
    const up = lift(x, z);
    return up && up + WALK_UNDER;
  };
  return Object.assign(room, { most: lift.most && lift.most + WALK_UNDER });
}

/** Whether (x, z) is within `d` metres of a box's footprint (a turned box by its turn). */
function within(b: WorldBox, x: number, z: number, d: number): boolean {
  let px = x;
  let pz = z;
  if (b.yaw) {
    const cx = (b.min[0] + b.max[0]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;
    const c = Math.cos(-b.yaw);
    const sn = Math.sin(-b.yaw);
    px = cx + (x - cx) * c + (z - cz) * sn;
    pz = cz - (x - cx) * sn + (z - cz) * c;
  }
  return Math.max(b.min[0] - px, 0, px - b.max[0]) <= d + 1e-6 && Math.max(b.min[2] - pz, 0, pz - b.max[2]) <= d + 1e-6;
}

/** The tallest a box is and still a step (a flight's step, a kerb): what a player steps up. */
const STEP_RISE = PLAYER.maxStepHeight + 0.01;
/** Ground at most this far under a step's base comes up to it; lower ground (a drop, a ditch) is left. */
const STEP_REACH = 0.6;
/** How far under a step's base the ground at its foot comes up to (a floor's edge there too, not its usual 5 cm). */
const STEP_GAP = 0.02;

/** The terrain vertices at the foot of a step (within one grid spacing of a solid no taller than a player steps up), each with the highest such step's base. */
function stepFootVertices(t: TerrainData, boxes: readonly WorldBox[]): Map<number, number> {
  const s = t.spacing;
  const out = new Map<number, number>();
  for (const b of boxes) {
    if (b.kind !== 'solid' || b.pitch || b.roll || b.max[1] - b.min[1] > STEP_RISE) continue;
    const base = b.min[1];
    // The box's footprint (a turned one by the circle round it), one spacing out.
    const rad = b.yaw ? Math.hypot(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2 : 0;
    const cx = (b.min[0] + b.max[0]) / 2;
    const cz = (b.min[2] + b.max[2]) / 2;
    const [x0, x1, z0, z1] = b.yaw ? [cx - rad, cx + rad, cz - rad, cz + rad] : [b.min[0], b.max[0], b.min[2], b.max[2]];
    const c0 = Math.max(0, Math.ceil((x0 - s - t.origin[0]) / s));
    const c1 = Math.min(t.cols - 1, Math.floor((x1 + s - t.origin[0]) / s));
    const r0 = Math.max(0, Math.ceil((z0 - s - t.origin[1]) / s));
    const r1 = Math.min(t.rows - 1, Math.floor((z1 + s - t.origin[1]) / s));
    for (let r = r0; r <= r1; r++) {
      const z = t.origin[1] + r * s;
      for (let c = c0; c <= c1; c++) {
        const i = r * t.cols + c;
        if ((out.get(i) ?? -Infinity) >= base) continue;
        if (within(b, t.origin[0] + c * s, z, s)) out.set(i, base);
      }
    }
  }
  return out;
}

/**
 * Open ground at the foot of a step brought up to just under the step's base (terrainUnderFloors), where it lies a
 * little under it (STEP_REACH). A vertex a floor keeps lower is left as the floors put it (all but the edge of a floor
 * at the step's own height, which terrainUnderFloors leaves STEP_GAP under its top). Null when nothing changed.
 */
function stepFeet(t: TerrainData, foot: ReadonlyMap<number, number>, floors: readonly WorldBox[]): TerrainData | null {
  const s = t.spacing;
  let heights: number[] | null = null;
  for (const [i, base] of foot) {
    const h = (heights ?? t.heights)[i]!;
    const want = Math.max(LOWEST_GROUND, Math.floor((base - STEP_GAP - t.baseY) * 100));
    if (h >= want || h < (base - STEP_REACH - t.baseY) * 100) continue;
    const x = t.origin[0] + (i % t.cols) * s;
    const z = t.origin[1] + Math.floor(i / t.cols) * s;
    const y = t.baseY + want / 100;
    const kept = floors.some((f) => {
      const top = f.max[1];
      if (y <= top - 0.05 || y > top + FLOOR_REACH) return false;
      if (x < f.min[0] - 0.01 || x > f.max[0] + 0.01 || z < f.min[2] - 0.01 || z > f.max[2] + 0.01) return false;
      const edge = x <= f.min[0] + 0.01 || x >= f.max[0] - 0.01 || z <= f.min[2] + 0.01 || z >= f.max[2] - 0.01;
      return !(edge && Math.abs(top - base) < 0.06);
    });
    if (kept) continue;
    heights ??= [...t.heights];
    heights[i] = want;
  }
  return heights ? { ...t, heights } : null;
}

/**
 * The map on its ground as played (loadMap plays every map so; MapMaker's view draws the same, from the same
 * pieces): its paths laid into the terrain (paths.ts withPathsLaid), the terrain kept under every floor
 * (terrainUnderFloors), and the props bedded on the map's own ground re-bedded on that (rebedProps). `map` has its
 * set pieces expanded and its ground as made, which is what the map's file and MapMaker's document keep: this ground
 * is worked out from it, never stored, so it follows the paths and the floors (a floor that moves or goes takes its
 * dip with it), and a map loads as MapMaker showed it. The floors, and what holds a prop up, are the map's geometry as
 * made (the laid ground changes none of them); `boxes` is that geometry when the caller has it.
 */
export function withGroundAsPlayed(map: MapDocument, catalog: TileCatalog = coreCatalog, boxes?: readonly WorldBox[]): MapDocument {
  const laid = withPathsLaid(map, mapGroundBores(map, catalog).cuts);
  const made = map.terrain;
  if (!laid.terrain || !made) return laid;
  const geometry = boxes ?? buildMapGeometry(map, catalog);
  const ground = terrainUnderFloors(laid, geometry, catalog)!;
  const out = ground === made ? laid : rebedProps(laid, made, ground, geometry);
  return out.terrain === ground ? out : { ...out, terrain: ground };
}
