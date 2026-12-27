import { blockBox, blockBoxes, propBoxes, yawXZ, type MapDocument, type MapEntity, type WorldBox } from '@tiletrigger/shared';

/**
 * What props and the measure tool land on (surfaceSnap.ts): the map's boxes as drawn (the tiles shown, barriers left
 * out) with blocks and solid props, the levels above the one being edited left out unless every level is shown.
 * Worked out once per document version and view, not per pointer move.
 */
export class SurfaceBoxes {
  private key: { doc: MapDocument; tiles: readonly WorldBox[]; level: number; all: boolean } | null = null;
  private boxes: WorldBox[] = [];
  /** The ids of things (blocks, props) among them: the measure tool snaps to their tops' middles. */
  objects = new Set<string>();

  get(doc: MapDocument, tiles: readonly WorldBox[], level: number, showAll: boolean): WorldBox[] {
    const k = this.key;
    if (k && k.doc === doc && k.tiles === tiles && k.level === level && k.all === showAll) return this.boxes;
    this.key = { doc, tiles, level, all: showAll };
    const top = (level + 1) * doc.classicStructure.levelHeight;
    const levelOf = boxLevels(doc);
    // A set piece's parts (blocks here: the view's document has them expanded) on the levels above stay out like the
    // tiles there (a building's upper storeys and roof are drawn see-through): a prop placed on a storey lands on its
    // floor, not on the roof over it (MapMaker 1d).
    const above = (b: WorldBox) => !showAll && !!b.sourceId?.startsWith('sp_') && levelOf(b) > level;
    const things = [...blockBoxes(doc), ...blockBoxes(doc, true), ...propBoxes(doc), ...propBoxes(doc, true)].filter((b) => showAll || (b.min[1] < top && !above(b)));
    this.objects = new Set(things.map((b) => b.sourceId));
    this.boxes = [...tiles.filter((b) => b.kind !== 'barrier' && !above(b)), ...things];
    return this.boxes;
  }
}

/** A level's floor reaches this far under its line (m): half a metre as built, a thick one a little more. */
const FLOOR_DEPTH = 0.6;

/**
 * The level a drawn box is on by its height: a slab (a floor box up to a metre thick) by its top, anything else by its
 * middle. A strip higher than it is wide or deep isn't a slab (the wall over a window, a beam: they stand under the
 * next floor, not in it), unless it lies within that floor's own depth: a round floor is cut in strips.
 */
export function boxLevel(b: Pick<WorldBox, 'kind' | 'min' | 'max'>, levelHeight: number): number {
  const high = b.max[1] - b.min[1];
  const above = Math.round(b.max[1] / levelHeight);
  const strip = high > Math.min(b.max[0] - b.min[0], b.max[2] - b.min[2]) + 1e-6 && b.min[1] < above * levelHeight - FLOOR_DEPTH - 1e-3;
  return b.kind === 'floor' && high <= 1 && !strip ? above : Math.floor((b.min[1] + b.max[1]) / 2 / levelHeight);
}

/** Per map version, what `boxLevels` gives. */
const levels = new WeakMap<MapDocument, (b: WorldBox) => number>();

/**
 * The level each drawn box of a map (its set pieces expanded) belongs to: `boxLevel`, but what an opening leaves of a
 * wall never goes over that wall's own level (over a door it is as wide as the door and half a metre high: by itself a
 * slab). The view cuts away what is on the levels above the one being edited; picks and placing go by it too.
 */
export function boxLevels(doc: MapDocument): (b: WorldBox) => number {
  let of = levels.get(doc);
  if (!of) {
    const h = doc.classicStructure.levelHeight;
    const walls = new Map(doc.entities.flatMap((e) => (e.kind === 'block' && e.doorways?.length ? [[e.id, boxLevel(blockBox(e), h)] as const] : [])));
    levels.set(doc, (of = (b) => Math.min(boxLevel(b, h), walls.get(b.sourceId) ?? Infinity)));
  }
  return of;
}

/**
 * Whether a building's part (a block of a set piece) lies on a level cut away above the one being edited: it isn't drawn,
 * so a click goes through it to what is seen in the room (a prop under a roof couldn't be picked). `decks`: the storeys
 * buildings' decks stand on, however high the deck (editorView.ts setMap draws them by those too).
 */
export function isCutAway(doc: MapDocument, part: MapEntity, level: number, decks: ReadonlyMap<string, number> = new Map()): boolean {
  return part.kind === 'block' && (decks.get(part.id) ?? boxLevels(doc)(blockBox(part))) > level;
}

/** A level's boxes by how a plan seen from above draws them (`planBoxes`). */
export interface PlanBoxes {
  floors: WorldBox[];
  /** What stands in the way on them: cover, columns, crates, stairs, solid masses, props. */
  solids: WorldBox[];
  walls: WorldBox[];
}

/** A free block is a wall on a plan up to this thickness (m), and at least three times as long as thick. */
const WALL_THICK = 2;
/** A block up to this thick (m), not long, that touches a wall is part of it (a building's corner post, a pilaster). */
const POST_THICK = 0.75;

/**
 * A level's boxes sorted for a plan seen from above (MapMaker's minimap and Tile View; nothing of MapMaker's own is
 * used here, so the match's minimap can take it over). `boxes` is the map as drawn, its set pieces expanded; `decks`
 * the storeys buildings' decks stand on (`deckPartLevels`).
 *
 * Every free block is a 'floor' box, so a drawn building is nothing but floor boxes: what one is goes by its shape.
 * - Lying (no higher than it is thick, or tilted): a floor on the level its top is nearest to, as in the 3D view (half
 *   way between two, on the lower). A solid mass stands in the way on the levels it goes up through; so does a low
 *   crate (up to 2 m wide) on its floor.
 * - Upright (higher than it is thick, over 0.6 m): a wall when it is long, else a column or a crate, in the cover's
 *   colour. Three or more long ones side by side, each a step higher than the last, are a stair, in that colour too.
 *
 * What stands upright (a tile's walls as well) is on every level whose middle height it goes up through; one too low
 * for any (a garden wall, a railing, a crate) is on the level it rises from. One that begins in the upper half of a
 * level and ends there (a beam, the wall over a door) is on none: people walk under it.
 */
export function planBoxes(doc: MapDocument, boxes: readonly WorldBox[], level: number, decks: ReadonlyMap<string, number> = new Map()): PlanBoxes {
  const h = doc.classicStructure.levelHeight;
  const line = level * h;
  const middle = line + h / 2;
  const standsHere = (b: WorldBox) => (b.max[1] >= middle ? b.min[1] <= middle : b.max[1] > line + 0.1 && b.min[1] > middle - h);
  // The level a floor's top (a slope's middle) is nearest to; half way between two, the lower.
  const floorLevel = (b: WorldBox) => decks.get(b.sourceId) ?? Math.ceil((b.pitch || b.roll ? (b.min[1] + b.max[1]) / 2 : b.max[1]) / h - 0.5 - 1e-6);
  const openWalls = new Map(doc.entities.flatMap((e) => (e.kind === 'block' && e.doorways?.length ? [[e.id, blockBox(e)] as const] : [])));
  // Floors half a storey up count to the level over them (a house on a hillside): what stands on one goes with it.
  const raised = boxes.filter((b) => b.kind === 'floor' && isLying(b) && b.max[1] < floorLevel(b) * h - 0.5 && !openWalls.has(b.sourceId)).map(fromAbove);
  const out: PlanBoxes = { floors: [], solids: [], walls: [] };
  const long: Strip[] = [];
  const posts: Seen[] = [];
  for (const b of boxes) {
    if (b.kind === 'barrier' || b.kind === 'trim') continue;
    if (b.kind === 'wall') {
      if (standsHere(b)) out.walls.push(b);
      continue;
    }
    if (b.kind !== 'floor') {
      const foot = b.min[1];
      const own = Math.floor((foot + 0.5) / h);
      if (own !== level && own !== level - 1) continue;
      const up = foot > own * h + h / 2 - 0.1 && raised.some((f) => Math.abs(f.top - foot) < 0.1 && isOver(f, fromAbove(b), 0));
      if ((up ? own + 1 : own) === level) out.solids.push(b);
      continue;
    }
    // A wall with openings comes as what they leave of it: all but what is over a door.
    const wall = openWalls.get(b.sourceId);
    if (wall) {
      const floor = wall.min[1] > middle - h ? wall.min[1] : line;
      if (standsHere(wall) && b.min[1] < floor + h / 2 && b.max[1] > floor + 0.1) out.walls.push(b);
      continue;
    }
    const lying = isLying(b);
    const tilted = !!(b.pitch || b.roll);
    const floor = lying && floorLevel(b) === level;
    const deck = decks.get(b.sourceId);
    if (!floor && (deck === undefined ? tilted || !standsHere(b) : lying || deck !== level)) continue;
    const s = fromAbove(b);
    const thick = 2 * Math.min(s.w, s.d);
    const isLong = thick <= WALL_THICK && Math.max(s.w, s.d) >= 1.5 * thick;
    if (!lying && !isLong && thick <= POST_THICK) {
      posts.push(s);
      continue;
    }
    const crate = !tilted && thick <= WALL_THICK && b.max[1] - b.min[1] > FLOOR_DEPTH && b.min[1] > line - FLOOR_DEPTH;
    const into = !lying && isLong ? out.walls : floor && !crate ? out.floors : out.solids;
    if (isLong && !tilted) long.push({ ...s, thick, into, beside: [] });
    else into.push(b);
  }
  const steps = stairSteps(long);
  for (const s of long) (steps.has(s) ? out.solids : s.into).push(s.b);
  const walls = posts.length ? out.walls.map(fromAbove) : [];
  for (const p of posts) (walls.some((w) => isOver(w, p, POST_THICK)) ? out.walls : out.solids).push(p.b);
  return out;
}

const isLying = (b: WorldBox): boolean => {
  const high = b.max[1] - b.min[1];
  return !!(b.pitch || b.roll) || high <= FLOOR_DEPTH || high <= Math.min(b.max[0] - b.min[0], b.max[2] - b.min[2]) + 1e-6;
};

/** A box seen from above: its middle, half its size across and along, its top. */
interface Seen {
  b: WorldBox;
  x: number;
  z: number;
  w: number;
  d: number;
  top: number;
}
const fromAbove = (b: WorldBox): Seen => ({ b, x: (b.min[0] + b.max[0]) / 2, z: (b.min[2] + b.max[2]) / 2, w: (b.max[0] - b.min[0]) / 2, d: (b.max[2] - b.min[2]) / 2, top: b.max[1] });

/** Whether the middle of `s` lies over `on`, or at most `near` (m) beside it. */
function isOver(on: Seen, s: Seen, near: number): boolean {
  const dx = s.x - on.x;
  const dz = s.z - on.z;
  const reach = on.w + on.d + 2 * near;
  if (Math.abs(dx) > reach || Math.abs(dz) > reach) return false;
  const [x, z] = yawXZ(dx, dz, -(on.b.yaw ?? 0));
  return Math.abs(x) <= on.w + near && Math.abs(z) <= on.d + near;
}

/** A long narrow block on a plan's level, and the list it goes to unless it is a step of a stair. */
interface Strip extends Seen {
  thick: number;
  into: WorldBox[];
  /** The ones right beside it, as thick, whose tops are one step higher or lower. */
  beside: Strip[];
}

/** The steps among long blocks: three or more side by side, each a step higher than the last (a stair, a stand's rows). */
function stairSteps(long: Strip[]): Set<Strip> {
  long.sort((p, q) => p.x - q.x);
  for (const [i, p] of long.entries())
    for (let j = i + 1; j < long.length && long[j]!.x - p.x < 1.5 * p.thick; j++) {
      const q = long[j]!;
      const apart = Math.hypot(q.x - p.x, q.z - p.z);
      const step = Math.abs(q.top - p.top);
      if (apart < 0.3 * p.thick || apart > 1.5 * p.thick || Math.abs(q.thick - p.thick) > 0.1 || step < 0.04 || step > 0.8) continue;
      p.beside.push(q);
      q.beside.push(p);
    }
  const steps = new Set<Strip>();
  for (const s of long) if (s.beside.length > 1) for (const t of [s, ...s.beside]) steps.add(t);
  return steps;
}
