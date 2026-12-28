import { breakWallAt, breakWallCount, breakWallOnRay, breakWallSlabs, breakWallView, cellKey, coreCatalog, terrainRaycast, raycastBoxes, toggleBreakWallCommand, type BreakWallView, type EdgeTarget, type WorldBox } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';

const SIDE_WORDS = { N: 'North', E: 'East', S: 'South', W: 'West' } as const;

/**
 * Choose breakable walls (NEXT-FORMAT 1; the owner, 2026-11-29: "select only one wall on set pieces such as classroom
 * walls"): with the tool in hand a click or a tap on a wall marks that one wall breakable, or takes the mark off, on the
 * room or the set piece's copy that has it (shared editor/breakWallEdit.ts). A window or doorway counts as its wall. The
 * orange mark (breakWallMarks.ts) shows what is marked, the status line how many of the map's most are.
 */
export class BreakWallTool {
  private active = false;
  /** The wall under the pointer. */
  private at: { target: EdgeTarget; box: WorldBox; normal: [number, number, number] } | null = null;
  private seen: { map: unknown; view: BreakWallView; count?: ReturnType<typeof breakWallCount> } | null = null;
  private slabs: { view: BreakWallView; level: number; list: ReturnType<typeof breakWallSlabs> } | null = null;

  private solids: { from: readonly WorldBox[]; boxes: WorldBox[] } = { from: [], boxes: [] };

  constructor(private readonly app: EditorApp) {}

  get on(): boolean {
    return this.active;
  }

  setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    this.at = null;
    // (Put down, the walls it was asked about needn't be kept.)
    if (!on) this.slabs = null;
    else if (this.app.view.hiddenLayers.has('tile')) this.app.toast('Tiles are hidden (View): show them to see the walls', true);
    this.app.updateSelectionVisuals();
    this.app.inspector.renderInspector();
  }

  /** The map as played, read once for as long as it is the same. */
  private view(): BreakWallView {
    const ex = this.app.expansion;
    if (this.seen?.map !== ex.map) this.seen = { map: ex.map, view: breakWallView(ex, this.app.placeLib) };
    return this.seen!.view;
  }

  /** How many of the walls a map plays are marked. */
  count(): ReturnType<typeof breakWallCount> {
    const view = this.view();
    return (this.seen!.count ??= breakWallCount(view));
  }

  /** The pointer moved: the wall under it, through its own windows and doorways, unless something else stands before it. */
  hover(): void {
    const { app } = this;
    this.at = null;
    if (!this.active || !app.ray) return;
    const view = this.view();
    const level = app.showAll ? Infinity : app.level;
    if (this.slabs?.view !== view || this.slabs.level !== level) this.slabs = { view, level, list: breakWallSlabs(view, level) };
    const { origin, dir } = app.ray;
    // (Not the invisible walls round the map, 60 m high.)
    if (this.solids.from !== app.visibleBoxes) this.solids = { from: app.visibleBoxes, boxes: app.visibleBoxes.filter((b) => b.kind !== 'barrier') };
    const solid = raycastBoxes(origin, dir, this.solids.boxes);
    const ground = app.shownGround && terrainRaycast(app.shownGround, origin, dir);
    const before = Math.min(solid?.distance ?? Infinity, ground ? Math.hypot(ground.x - origin.x, ground.y - origin.y, ground.z - origin.z) : Infinity);
    this.at = breakWallOnRay(view, this.slabs.list, origin, dir, before);
  }

  /** The wall under the pointer, to light. */
  lit(): { box: WorldBox; normal: [number, number, number] } | null {
    return this.at;
  }

  /** The status line. */
  says(): string {
    const { marked, most } = this.count();
    const tally = `${marked} of the ${most} walls a map plays`;
    if (!this.at) return `Click a wall to mark it breakable · ${tally}`;
    const { target } = this.at;
    const pick = breakWallAt(this.view(), target);
    const occ = this.view().cells.get(cellKey(...target.cell));
    const copy = occ && this.app.expansion.partOf.get(occ.placement.id);
    const piece = copy && this.app.placementOf(copy)?.piece;
    const name = (piece && this.app.pieceDef(piece)?.displayName) || (occ && coreCatalog.get(occ.placement.tile)?.displayName) || 'Wall';
    return `${SIDE_WORDS[target.side]} wall · ${name} · ${'why' in pick ? `stays solid: ${pick.why}` : pick.on ? 'breakable · click: solid again' : 'solid · click: breakable'} · ${tally}`;
  }

  /** A click or tap: the wall under it marked, or its mark taken off (`only`: just the one or the other). One undo step. */
  click(only?: 'off'): void {
    const { app } = this;
    if (!this.at) return app.toast('Click a wall of a room or a set piece (walls built of blocks stay solid)', true);
    const { target } = this.at;
    const pick = breakWallAt(this.view(), target);
    if (only === 'off' && 'on' in pick && !pick.on) return app.toast('That wall is solid already', true);
    const r = toggleBreakWallCommand(app.doc, this.view(), target);
    if ('error' in r) return app.toast(`That wall stays solid: ${r.error}`, true);
    const { marked, most } = this.count();
    if (r.on && marked >= most) return app.toast(`The map has ${marked} breakable walls marked, and ${most} are the most that break: take a mark off another first`, true);
    app.run(r.on ? 'Make wall breakable' : 'Make wall solid', r.command);
    this.hover();
    app.hover.updateHover();
  }
}
