import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import { onlyBuilding, bayRects, copiesThatDiffer, isBuilding, placePoint, structureDatum, type BuildingData, type SetPieceDefinition, type SetPiecePlacement } from '@tiletrigger/shared';
import { reduceFlashing } from '../game/reduceFlashing.ts';
import { DIFFERS } from './copyCard.ts';
import type { EditorApp } from './editorApp.ts';
import { linkedCopiesShown } from './viewLabels.ts';

/** How long a changed copy's outline stays lit after an edit or a Save, easing out (s): a steady outline, never a flash. */
export const CHANGED_GLOW_SECONDS = 1.5;
/** Dashes of the other copies' outlines (m): dash, gap. */
const DASH = [0.9, 0.6] as const;
const SOLID = new Color4(1, 0.78, 0.3, 1);
const DASHED = new Color4(1, 0.78, 0.3, 0.85);

type Seg = [Vector3, Vector3];

/**
 * Linked copies on the map (docs/STRUCTURE_DESIGNER.md section 6): selecting or hovering a copy of a structure that has
 * more than one outlines every copy of it (the selected one solid, the others dashed) with a tag over each,
 * "⛓ Gatehouse 2/3" (with a steady ● on a copy that has something of its own; a tag never sits over the tool bar or the
 * level strip: viewLabels.ts); after an edit (to all of them, to one, or a Save) the changed copies' outlines stay lit for about CHANGED_GLOW_SECONDS and ease out. Under
 * Reduce flashing as without it: no flash, no blink; with it on the glow is dimmer and eases in (CLAUDE.md,
 * "Accessibility"; docs/LOOK.md "Reduce flashing").
 */
export class StructureOutlines {
  private lines: LinesMesh | null = null;
  private glow: LinesMesh | null = null;
  private key = '';
  private tags: HTMLElement[] = [];
  private anchors: Vector3[] = [];
  /** Each structure's definition as last seen, to tell an edit (the definition changed) from anything else. */
  private seen = new Map<string, SetPieceDefinition>();
  /** What each building's copy held of its own then (a change for one copy: that one lights up), and the placements it was read from. */
  private held = new Map<string, Pick<SetPiecePlacement, 'pack' | 'overrides'>>();
  private heldFor: readonly SetPiecePlacement[] | undefined;
  /** Copies lit after a change: when, and their outline. */
  private lit: { at: number; segs: Seg[] } | null = null;
  /** How many times changed copies have lit up (the e2e flow reads it: on a slow runner the glow is gone before a check). */
  litCount = 0;

  constructor(readonly app: EditorApp) {}

  /** Whether an outline is easing out (the view renders every frame meanwhile). */
  get animating(): boolean {
    return !!this.lit;
  }

  /** The copy to show the copies of: the one selected (alone), else the one under the pointer. */
  private focus(): SetPiecePlacement | null {
    const sel = this.app.selection.setPieces ?? [];
    const id = (!this.app.selection.tiles.length && !this.app.selection.entities.length && onlyBuilding(this.app.doc, sel, this.app.placeLib)) || this.app.hover.hoveredPiece;
    const p = id ? this.app.placementOf(id) : undefined;
    return p && isBuilding(this.app.pieceDef(p.piece)) ? p : null;
  }

  /** A copy's outline: its storeys' bay rectangles as boxes, from each storey's floor to the next level. */
  private outline(p: SetPiecePlacement, def: SetPieceDefinition & { building: BuildingData }): { segs: Seg[]; top: Vector3 } {
    const B = 4;
    const datum = structureDatum(p);
    const segs: Seg[] = [];
    let top = new Vector3(0, -Infinity, 0);
    let cx = 0;
    let cz = 0;
    let n = 0;
    for (const s of def.building.storeys) {
      if (!s.bays.length) continue;
      const y0 = datum + s.z * 4 + 0.08;
      const y1 = datum + (s.z + 1) * 4;
      for (const [x0, z0, x1, z1] of bayRects(s.bays)) {
        const a = placePoint({ ...p, lift: 0, z: 0 }, def, [(x0 - 1) * B, 0, (z0 - 1) * B]);
        const b = placePoint({ ...p, lift: 0, z: 0 }, def, [x1 * B, 0, z1 * B]);
        const [ax, bx] = [Math.min(a[0], b[0]), Math.max(a[0], b[0])];
        const [az, bz] = [Math.min(a[2], b[2]), Math.max(a[2], b[2])];
        const c = [new Vector3(ax, 0, az), new Vector3(bx, 0, az), new Vector3(bx, 0, bz), new Vector3(ax, 0, bz)];
        for (let i = 0; i < 4; i++) {
          const u = c[i]!;
          const v = c[(i + 1) % 4]!;
          for (const y of [y0, y1]) segs.push([new Vector3(u.x, y, u.z), new Vector3(v.x, y, v.z)]);
          segs.push([new Vector3(u.x, y0, u.z), new Vector3(u.x, y1, u.z)]);
        }
        cx += ax + bx;
        cz += az + bz;
        n += 2;
        if (y1 > top.y) top = new Vector3(0, y1, 0);
      }
    }
    return { segs, top: new Vector3(cx / Math.max(1, n), top.y + 1, cz / Math.max(1, n)) };
  }

  private static dashed(segs: readonly Seg[]): Vector3[][] {
    const out: Vector3[][] = [];
    for (const [a, b] of segs) {
      const len = Vector3.Distance(a, b);
      for (let t = 0; t < len; t += DASH[0] + DASH[1]) out.push([Vector3.Lerp(a, b, t / len), Vector3.Lerp(a, b, Math.min(len, t + DASH[0]) / len)]);
    }
    return out;
  }

  private clear(): void {
    this.lines?.dispose();
    this.lines = null;
    for (const t of this.tags) t.remove();
    this.tags = [];
    this.anchors = [];
  }

  /** Once a frame: the outlines and tags of the focused structure's copies, and a changed copy's easing glow. */
  frame(): void {
    // (A building in sections is outlined whole.)
    const doc = this.app.oneDoc;
    // An edit to a structure (its definition changed, the same id): its copies light up and ease out.
    const now = performance.now() / 1000;
    const changed: SetPiecePlacement[] = [];
    const defs = new Map<string, SetPieceDefinition>();
    for (const d of doc.setPieceDefs ?? []) if (d.building) defs.set(d.id, d);
    for (const [id, d] of defs) {
      const was = this.seen.get(id);
      if (was && was !== d) changed.push(...(doc.setPieces ?? []).filter((p) => p.piece === id));
    }
    this.seen = defs;
    if (doc.setPieces !== this.heldFor) {
      this.heldFor = doc.setPieces;
      const held = new Map<string, Pick<SetPiecePlacement, 'pack' | 'overrides'>>();
      for (const p of doc.setPieces ?? []) {
        if (!defs.has(p.piece)) continue;
        const was = this.held.get(p.id);
        if (was && (was.pack !== p.pack || was.overrides !== p.overrides) && !changed.includes(p)) changed.push(p);
        held.set(p.id, p);
      }
      this.held = held;
    }
    if (changed.length) {
      const segs = changed.flatMap((p) => {
        const def = this.app.pieceDef(p.piece);
        return isBuilding(def) ? this.outline(p, def).segs : [];
      });
      this.lit = { at: now, segs };
      this.litCount++;
      this.glow?.dispose();
      this.glow = CreateLineSystem('structGlow', { lines: segs.map(([a, b]) => [a, b]), updatable: false }, this.app.view.scene);
      this.glow.isPickable = false;
      this.glow.renderingGroupId = 1;
    }
    if (this.lit && this.glow) {
      const t = now - this.lit.at;
      if (t >= CHANGED_GLOW_SECONDS) {
        this.glow.dispose();
        this.glow = null;
        this.lit = null;
      } else {
        // A steady glow easing out (Reduce flashing: dimmer, and eased in over 0.25 s too); never a step up after the start.
        const calm = reduceFlashing();
        const k = 1 - t / CHANGED_GLOW_SECONDS;
        const fadeIn = calm ? Math.min(1, t / 0.25) : 1;
        this.glow.color.set(0.55, 0.9, 1);
        this.glow.alpha = (calm ? 0.55 : 0.85) * k * k * fadeIn;
      }
    }
    const p = this.focus();
    const def = p ? this.app.pieceDef(p.piece) : undefined;
    // (A structure with one copy has nothing linked to show: the selection's own outline marks it.)
    const all = p && isBuilding(def) ? (doc.setPieces ?? []).filter((q) => q.piece === p.piece) : [];
    const copies = linkedCopiesShown(all.length) ? all : [];
    const key = p ? `${p.id}|${copies.map((q) => `${q.id}:${q.x},${q.y},${q.z},${q.lift ?? 0},${q.rotation},${q.bay ?? ''}`).join(';')}|${this.app.history.revision}` : '';
    if (key !== this.key) {
      this.key = key;
      this.clear();
      if (p && isBuilding(def) && copies.length) {
        const lines: Vector3[][] = [];
        const colors: Color4[][] = [];
        const differ = copiesThatDiffer(doc, this.app.placeLib);
        copies.forEach((q, i) => {
          const o = this.outline(q, def);
          const parts = q.id === p.id ? o.segs.map(([a, b]) => [a, b]) : StructureOutlines.dashed(o.segs);
          for (const l of parts) {
            lines.push(l);
            colors.push(l.map(() => (q.id === p.id ? SOLID : DASHED)));
          }
          const tag = document.createElement('div');
          tag.className = `ed-struct-tag${q.id === p.id ? ' sel' : ''}`;
          tag.dataset.copy = q.id;
          tag.textContent = `⛓ ${def.displayName} ${i + 1}/${copies.length}${differ.has(q.id) ? ` ${DIFFERS}` : ''}`;
          document.getElementById('editor')?.append(tag);
          this.tags.push(tag);
          this.anchors.push(o.top);
        });
        this.lines = CreateLineSystem('structCopies', { lines, colors, useVertexAlpha: true }, this.app.view.scene);
        this.lines.isPickable = false;
        this.lines.renderingGroupId = 1;
      }
    }
    // The tags follow the view.
    for (let i = 0; i < this.tags.length; i++) {
      const el = this.tags[i]!;
      // (A tag is centred over its anchor and stands above it: all of it inside the view, or hidden.)
      const s = this.app.view.projectOnView(this.anchors[i]!, (el.offsetWidth || 120) / 2, el.offsetHeight || 22);
      el.hidden = !s;
      if (s) el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -100%)`;
    }
  }
}
