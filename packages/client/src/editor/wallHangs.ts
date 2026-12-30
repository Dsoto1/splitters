import { MAP_MAX_ENTITIES, getProp, ghostRefuses, hangAt, hangRow, newId, tiltedHere, wallPiece, type HungRow, type MapEntity, type PropRoll } from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { plural } from './editorDom.ts';
import { snap } from './editorParts.ts';

/**
 * (DYERS-TOOLS E) Hang on walls, a tick beside Stand against walls (shared editor/wallHang.ts): a wall piece held at a wall
 * shows there, at the pointer's height; a click hangs it, a drag along the wall a row, one undo step on letting go.
 * Pointed at anything but a wall, and for a prop that is no wall piece, placing is as ever.
 */
export class WallHangs {
  constructor(private readonly app: EditorApp) {}

  /** The row under way: what it hangs, from where. */
  private drag: { model: string; roll: PropRoll; row: HungRow } | null = null;

  private snapping(): (v: number) => number {
    const free = this.app.freePlacing();
    const step = this.app.snapStep(0.25);
    return (v) => (free ? Math.round(v * 100) / 100 : snap(v, step));
  }

  private roll(model: string): PropRoll {
    return this.app.propOpts.next(model, this.app.propYaw);
  }

  /** Where the piece in hand hangs now, and with a drag the whole row; null: it is placed as ever. */
  row(): HungRow | null {
    const t = this.app.tool;
    if (t.kind !== 'prop' || !this.app.propOpts.hang || !wallPiece(t.model)) return (this.drag = null);
    const { ray, placing } = this.app;
    if (this.drag && this.drag.model !== t.model) this.drag = null;
    if (!ray) return this.drag?.row ?? null;
    const roll = this.drag?.roll ?? this.roll(t.model);
    const prop = { model: t.model, scale: roll.scale, turn: roll.yaw };
    const boxes = placing.surfaceBoxes();
    if (this.drag) return (this.drag.row = hangRow(this.drag.row.at[0]!, ray.origin, ray.dir, boxes, prop, MAP_MAX_ENTITIES - this.app.doc.entities.length));
    const one = placing.here(`hang:${t.model}:${roll.yaw}:${roll.scale}`, () => hangAt(ray.origin, ray.dir, boxes, this.app.shownGround, prop, this.snapping()));
    return one && { at: [one], stopped: null };
  }

  private things(row: HungRow, id: (i: number) => string): MapEntity[] {
    const model = this.app.tool.kind === 'prop' ? this.app.tool.model : '';
    const roll = this.drag?.roll ?? this.roll(model);
    return row.at.map((h, i) => ({ id: id(i), kind: 'prop', position: h.position, model, yaw: h.yaw, scale: roll.scale, solid: true, tint: null, ...(roll.variant !== undefined ? { variant: roll.variant } : {}) }) as MapEntity);
  }

  /** The see-through preview: the piece, or the row so far. */
  ghost(): { key: string; entities: MapEntity[] } | null {
    const row = this.app.looking ? null : this.row();
    if (!row) return null;
    const entities = this.things(row, (i) => `hang_ghost_${i}`);
    const first = entities[0] as Extract<MapEntity, { kind: 'prop' }>;
    return { key: `hang:${first.model}:${first.scale}:${first.variant ?? 0}:${entities.length}`, entities };
  }

  /** The press: whether it takes hold of a wall. */
  start(): boolean {
    const row = this.row();
    if (!row || this.app.tool.kind !== 'prop' || ghostRefuses(this.app.hover.entityGhost()?.note)) return false;
    this.drag = { model: this.app.tool.model, roll: this.roll(this.app.tool.model), row };
    return true;
  }

  /** Letting go: what the preview shows, one undo step. */
  end(): void {
    if (!this.drag) return;
    const row = this.row();
    if (!row || !this.drag) return void (this.drag = null);
    if (this.app.doc.entities.length >= MAP_MAX_ENTITIES) {
      this.drag = null;
      return this.app.toast('The map is full: take something out first', true);
    }
    const entities = this.things(row, () => newId('prop'));
    const name = getProp(this.drag.model)?.displayName ?? 'prop';
    this.drag = null;
    if (!this.app.run(entities.length === 1 ? `Hang ${name}` : `Hang a row of ${entities.length} × ${name}`, { kind: 'addEntities', entities })) return;
    this.app.propOpts.placed();
    this.app.setSelection({ tiles: [], entities: entities.map((e) => e.id) });
    if (row.stopped) this.app.toast(`Hung ${entities.length}: ${row.stopped}`);
  }

  /** The status line, or null: nothing to say about walls. */
  says(): string | null {
    const t = this.app.tool;
    if (t.kind !== 'prop') return null;
    const name = this.app.toolName(t);
    const row = this.row();
    if (row) return `${name} · ${row.at.length === 1 ? 'hangs here: click, or drag along the wall for a row' : `a row of ${plural(row.at.length, 'piece')}`}${row.stopped ? ` · ${row.stopped}` : ''}`;
    if (!this.app.propOpts.hang) return null;
    if (!wallPiece(t.model)) return `${name} is no wall piece: it goes on what is under the pointer`;
    const { ray, placing } = this.app;
    return ray && tiltedHere(ray.origin, ray.dir, placing.surfaceBoxes(), this.app.shownGround) ? `${name} can't hang on a tilted face: a click stands it there, then set its height and turn by hand` : null;
  }
}
