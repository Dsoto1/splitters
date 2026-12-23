import { blockBox, blockBoxes, propBoxes, type MapDocument, type WorldBox } from '@tiletrigger/shared';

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
