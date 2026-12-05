import { blockBoxes, propBoxes, type MapDocument, type WorldBox } from '@tiletrigger/shared';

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
    const h = doc.classicStructure.levelHeight;
    const top = (level + 1) * h;
    // A set piece's parts (blocks here: the view's document has them expanded) on the levels above stay out like the
    // tiles there (a building's upper storeys and roof are drawn see-through): a prop placed on a storey lands on its
    // floor, not on the roof over it (MapMaker 1d).
    const above = (b: WorldBox) => !showAll && !!b.sourceId?.startsWith('sp_') && boxLevel(b, h) > level;
    const things = [...blockBoxes(doc), ...blockBoxes(doc, true), ...propBoxes(doc), ...propBoxes(doc, true)].filter((b) => showAll || (b.min[1] < top && !above(b)));
    this.objects = new Set(things.map((b) => b.sourceId));
    this.boxes = [...tiles.filter((b) => b.kind !== 'barrier' && !above(b)), ...things];
    return this.boxes;
  }
}

/** The level a drawn box belongs to, as EditorView.setMap draws it: a slab by its top, anything else by its middle. */
export function boxLevel(b: WorldBox, levelHeight: number): number {
  const slab = b.kind === 'floor' && b.max[1] - b.min[1] <= 1;
  return slab ? Math.round(b.max[1] / levelHeight) : Math.floor((b.min[1] + b.max[1]) / 2 / levelHeight);
}
