import {
  applyCommand,
  emptySelection,
  floorsInBox,
  groupName,
  groupOf,
  groupThings,
  outerGroupOf,
  levelName,
  matchEditorKey,
  coreCatalog,
  transformCommand,
  moveCarriers,
  moveEntitiesCommand,
  moverGroupOf,
  partTargetName,
  placementCells,
  selectionGroup,
  withMoverGroups,
  type KeyAction,
  type Vec3
} from '@tiletrigger/shared';
import { readClipboard } from './clipboardStore.ts';
import type { EditorApp } from './editorApp.ts';
import { openCommandSearch } from './commandSearch.ts';
import { PART_AGAIN_PX, cyclePick, partKey, partsUnderPointer, stepPartCycle, type PartCycle, type PartPick } from './partPick.ts';
import { $, escapeHtml, isTyping } from './editorDom.ts';
import { LOOK_SENSITIVITY, snap, type DragState, type Hit } from './editorParts.ts';
import { settleNames } from './groundFitPanel.ts';
import { keepPresses, nothingTyped } from './inspectorKeep.ts';

/** How near the move gizmo's handle a press grabs it (CSS pixels). */
const GIZMO_GRAB_PX = 16;
/** How near the last click a click counts as at the same spot, to step through what is there (CSS pixels). */
const CYCLE_SAME_PX = 5;

/** The small list by the pointer of what is under it, the one picked marked (a click again there picks the next). */
function showCycleList(names: readonly string[], index: number, x: number, y: number): void {
  let el = document.getElementById('ed-cycle');
  if (!el) {
    el = document.createElement('div');
    el.id = 'ed-cycle';
    el.setAttribute('role', 'status');
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="ed-cycle-head">Here (click again for the next)</div>${names.map((n, i) => `<div class="ed-cycle-row${i === index ? ' on' : ''}">${escapeHtml(n)}</div>`).join('')}`;
  el.style.left = `${x + 18}px`;
  el.style.top = `${y + 12}px`;
  el.hidden = false;
}

function hideCycleList(): void {
  const el = document.getElementById('ed-cycle');
  if (el) el.hidden = true;
}

/** MapMaker's input: the pointer on the view (pick, drag, box select, brushes, fly-look), right-click and its menu, and the keys through the key table (keymap.ts) (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class EditorInput {
  constructor(readonly app: EditorApp) {}

  /** Box select (Select tool, drag on empty ground): the rectangle on screen. */
  /** `parts`: drawn with Ctrl/Cmd (anywhere, over tiles too): a building only partly in it gives its floors in it. */
  marquee: { x0: number; y0: number; x1: number; y1: number; add: boolean; moved: boolean; parts?: boolean } | null = null;
  drag: DragState | null = null;

  /**
   * Right-click, one rule for every tool: it takes back what that tool does, where you click.
   * Paint resets the surface, Walls resets the wall, Scatter clears its plants, Road and Paths remove
   * a point or path, and a placing tool removes a thing of its own kind (Erase removes anything).
   * With Select it opens the selection menu.
   */
  secondaryClick(x: number, y: number, alt: boolean): void {
    const tool = this.app.tool;
    switch (tool.kind) {
      case 'select':
        return this.openContextMenu(x, y);
      case 'paint':
        return this.app.paint.paintAtHover(true);
      case 'edge':
        return this.app.paint.edgeAtHover('auto');
      case 'envbrush':
        return this.app.hoverPoint ? this.app.env.dab(this.app.hoverPoint.x, this.app.hoverPoint.z, true) : undefined;
      case 'path':
        return this.app.paths.erase(this.app.hoverPoint);
      case 'route':
        return this.app.routes.erase(this.app.hoverPoint);
      case 'playarea':
        return this.app.playArea.erase(this.app.hoverPoint);
      case 'measure':
        this.app.measure.back();
        return this.app.hover.updateHover();
      case 'dressroom':
        return this.app.dress.clearAtHover();
      case 'breakwalls':
        return this.app.breakWalls.click('off');
      case 'terrain':
        return this.app.toast('Terrain: Shift-drag does the opposite (lower, or raise)');
      case 'build':
        // Right-click takes back what the Build tool does there (as Shift+click).
        return this.app.build.pointerDown(true);
      case 'erase':
      case 'note':
      case 'bothint':
        return;
    }
    const hit = this.app.hover.pick();
    const e = hit?.kind === 'entity' ? this.app.doc.entities.find((x) => x.id === hit.id) : undefined;
    const mine =
      !!hit &&
      (tool.kind === 'tile'
        ? hit.kind === 'tile'
        : tool.kind === 'setpiece'
          ? hit.kind === 'setpiece'
          : tool.kind === 'spawn' || tool.kind === 'pickup' || tool.kind === 'prop' || tool.kind === 'mount'
            ? e?.kind === tool.kind
            : hit.kind === 'entity');
    if (!hit) return this.app.toast(`Nothing to remove here on ${levelName(this.app.level)}`, true);
    if (!mine) return this.app.toast(`Right-click removes what this tool places; ${this.app.hover.targetName(hit)} is something else (Erase, X, removes anything)`, true);
    this.app.placing.eraseAtHover(alt);
  }

  /** The selection menu (right-click with Select): picks what is under the pointer first if it isn't selected. */
  openContextMenu(x: number, y: number): void {
    const hit = this.app.hover.pick();
    if (hit) {
      const ids = (hit.kind === 'entity' && moverGroupOf(this.app.doc, hit.id)) || [hit.id];
      const now = hit.kind === 'tile' ? this.app.selection.tiles : hit.kind === 'setpiece' ? this.app.selPieces() : this.app.selection.entities;
      if (!ids.every((id) => now.includes(id))) this.app.setSelection(hit.kind === 'tile' ? { tiles: [hit.id], entities: [] } : hit.kind === 'setpiece' ? { tiles: [], entities: [], setPieces: [hit.id] } : { tiles: [], entities: ids });
    }
    const has = this.app.selCount() > 0;
    const pieces = this.app.selWhole();
    document.getElementById('ed-ctx')?.remove();
    const menu = document.createElement('div');
    menu.id = 'ed-ctx';
    menu.className = 'ed-ctx';
    menu.setAttribute('role', 'menu');
    const item = (label: string, keys: string, run: () => void, enabled = has) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.disabled = !enabled;
      b.innerHTML = `<span>${escapeHtml(label)}</span>${keys && `<kbd>${escapeHtml(keys)}</kbd>`}`;
      b.addEventListener('click', () => {
        close();
        run();
      });
      menu.append(b);
    };
    const close = () => {
      menu.remove();
      window.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('keydown', onKey, true);
    };
    const outside = (ev: PointerEvent) => {
      if (!menu.contains(ev.target as Node)) close();
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        close();
      }
    };
    item('Rotate', 'R', () => this.app.edits.rotate());
    item('Rotate a little', 'Shift+R', () => this.app.edits.rotate(true));
    item(pieces.length && pieces.length === this.app.selCount() ? 'Mirror' : 'Flip east ↔ west', 'M', () => this.app.edits.mirror());
    item('Mirror…', 'Shift+M', () => this.app.edits.mirrorDialog(), true);
    item('Duplicate', 'Ctrl+D', () => this.app.edits.duplicate());
    item('Copy', 'Ctrl+C', () => this.app.edits.copy());
    item('Paste here', 'Ctrl+V', () => this.app.edits.paste(), !!readClipboard());
    const grouped = selectionGroup(this.app.doc, this.app.selection);
    item('Group', 'Ctrl+G', () => this.app.edits.group(), this.app.selCount() > 1 && !grouped);
    item(grouped ? `Ungroup “${groupName(grouped)}”` : 'Ungroup', 'Ctrl+Shift+G', () => this.app.edits.ungroup(), this.app.selCount() > 0 && [...this.app.selection.tiles, ...this.app.selection.entities, ...pieces].some((id) => groupOf(this.app.doc, id)));
    item('Focus', 'F', () => this.app.focusSelection());
    // (A part picked with Alt-click: Delete takes out just that part.)
    const part = this.app.partPick;
    const boxed = this.app.boxParts.length;
    item(part ? `Delete ${partTargetName(part.target, part.style).toLowerCase()}` : boxed ? `Delete ${boxed} floor${boxed === 1 ? '' : 's'}` : 'Delete', 'Del', () => this.app.edits.deleteSelection());
    if (pieces.length === 1 && this.app.selCount() === 1) item('Explode to tiles', '', () => this.app.pieces.explode(pieces[0]!));
    item('Save as set piece…', '', () => this.app.pieces.saveSelectionDialog());
    item('Add supports…', '', () => this.app.edits.addSupports());
    item('Add ceiling…', '', () => this.app.edits.addCeiling());
    item('Build up', '', () => this.app.edits.buildUp(), this.app.selection.tiles.length > 0);
    if (this.app.doc.terrain) {
      item('Fit ground to this', '', () => this.app.edits.fitGround());
      const { entities } = this.app.selection;
      const names = settleNames(this.app.selCount());
      if (entities.some((id) => this.app.doc.entities.find((e) => e.id === id)?.kind === 'prop')) item(names.props, '', () => this.app.edits.settleProps(entities));
      item(names.all, '', () => this.app.edits.settleOnGround());
      item('Cut ground to floors', '', () => this.app.edits.cutGround());
    }
    item('Select none', 'Esc', () => this.app.setSelection(emptySelection()));
    $('editor').append(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = `${Math.min(x, innerWidth - r.width - 8)}px`;
    menu.style.top = `${Math.min(y, innerHeight - r.height - 8)}px`;
    window.addEventListener('pointerdown', outside, true);
    window.addEventListener('keydown', onKey, true);
    (menu.querySelector('button:not([disabled])') as HTMLButtonElement | null)?.focus();
  }

  /** A drag with Paint, Walls, Scatter or Erase: what it last touched, so each surface, wall or thing is done once. */
  brush: { invert: boolean; alt: boolean; key: string | null; at: { x: number; z: number } | null } | null = null;

  /** Apply the brush tool under the pointer if it has moved onto something new (always on the first press). */
  brushAtHover(first: boolean): void {
    const b = this.brush;
    const tool = this.app.tool;
    if (!b) return;
    if (tool.kind === 'paint') {
      // Structure paint: each surface once a stroke; over the ground (or a prop) nothing, said once.
      const t = this.app.paint.paintTarget();
      const key = t.kind === 'tile' ? `${t.tile.id}:${t.slot}` : t.kind === 'block' ? t.block.id : t.kind === 'part' ? `${t.placement.id}:${t.index}:${t.slot}` : `refused:${t.reason}`;
      if (key === b.key) return;
      const said = b.key !== null && b.key.startsWith('refused:');
      b.key = key;
      return this.app.paint.paintAtHover(b.invert, first || (t.kind === 'refused' && !said));
    }
    if (tool.kind === 'edge') {
      // Build up (editor/buildUp.ts): on a level with nothing at the pointer over a piece that can take a storey, the
      // press adds that storey (the stroke goes on over its sides).
      if (first && this.app.buildUpHover) {
        this.app.edits.buildUp([this.app.buildUpHover.below.id]);
        b.key = 'build-up';
        return;
      }
      const key = this.app.paint.hoverEdge ? JSON.stringify(this.app.paint.hoverEdge) : null;
      if (!key || key === b.key) return;
      b.key = key;
      return this.app.paint.edgeAtHover(b.invert ? 'auto' : tool.style);
    }
    if (tool.kind === 'envbrush') return this.app.env.drag(this.app.hoverPoint, b.invert || b.alt, first);
    if (tool.kind === 'erase') {
      const hit = this.app.hover.pick();
      if (!hit && !first) return;
      if (hit && hit.id === b.key) return;
      b.key = hit?.id ?? null;
      this.app.placing.eraseAtHover(b.alt);
    }
  }

  updateDrag(): void {
    const d = this.drag;
    if (!d || !this.app.hoverPoint || !this.app.hoverCell) return;
    const cellOffset: [number, number] = [this.app.hoverCell[0] - d.startCell[0], this.app.hoverCell[1] - d.startCell[1]];
    const freeOffset: [number, number] = [snap(this.app.hoverPoint.x - d.startPoint.x, this.app.snapStep(0.5)), snap(this.app.hoverPoint.z - d.startPoint.z, this.app.snapStep(0.5))];
    d.cellOffset = cellOffset;
    d.freeOffset = freeOffset;
    // Tiles and set pieces move cell by cell (their outlines show where they'd land, red where they can't).
    const byCell = this.app.selection.tiles.length > 0 || this.app.selPieces().length > 0;
    if (byCell) {
      // Red where the release would be refused: the same command (and set-piece library) the release runs.
      const preview = cellOffset[0] || cellOffset[1] ? transformCommand(this.app.doc, this.app.selection, { by: { cells: [cellOffset[0], cellOffset[1], 0] } }, coreCatalog, this.app.placeLib) : null;
      this.app.view.setOutlines(this.app.doc, this.app.selection.tiles, [cellOffset[0], cellOffset[1], 0], !!preview && 'error' in preview, this.app.selectedPieceOutlines());
    }
    // Things follow the pointer as you drag (with tiles, cell by cell), so every kind previews where it lands.
    if (this.app.selection.entities.length) {
      const cs = this.app.doc.classicStructure.cellSize;
      const [ex, ez] = byCell ? [cellOffset[0] * cs, cellOffset[1] * cs] : freeOffset;
      const carriers = () => (d.carriers ??= moveCarriers(this.app.doc, this.app.selection, coreCatalog, this.app.setPieceLib));
      const moved = applyCommand(this.app.viewDoc, moveEntitiesCommand(this.app.viewDoc, this.app.selection.entities, ex, 0, ez, carriers));
      this.app.view.setEntities(moved, this.app.level, this.app.showAll, new Set(this.app.selection.entities));
    }
  }

  /**
   * Click again to cycle (MapMaker: picking things inside others): the last click on the view and everything that was
   * under it (Hover.pickAll), with the one picked. A press at the same spot (a few pixels) on what that click picked
   * waits for the button to come up: a click then picks the next thing there, a drag moves the selection as before.
   */
  cycle: { x: number; y: number; list: Hit[]; index: number; again: boolean } | null = null;
  /** Alt-click again (partPick.ts): the last Alt-click's spot and the parts of the building under it. */
  partCycle: PartCycle | null = null;

  /** A press at the spot last clicked, on what that click picked: true, and the click (if no drag follows) steps on. */
  private markAgain(e: PointerEvent): boolean {
    const c = this.cycle;
    const current = c?.list[c.index];
    if (!c || !current || e.shiftKey || e.altKey || Math.hypot(c.x - e.clientX, c.y - e.clientY) > CYCLE_SAME_PX || !this.isSelected(current)) return false;
    // The same things still under the pointer (the view may have moved since: then it is a new click).
    const top = this.app.hover.pick();
    if (!top || top.kind !== c.list[0]!.kind || top.id !== c.list[0]!.id) return false;
    c.again = true;
    return true;
  }

  private noteClick(e: PointerEvent, hit: Hit | null): void {
    if (this.markAgain(e)) return;
    hideCycleList();
    if (!hit || e.shiftKey || e.altKey) {
      this.cycle = null;
      return;
    }
    const list = this.app.hover.pickAll();
    this.cycle = { x: e.clientX, y: e.clientY, list, index: Math.max(0, list.findIndex((h) => h.kind === hit.kind && h.id === hit.id)), again: false };
  }

  /** Whether a pick target is what is selected now. */
  private isSelected(h: Hit): boolean {
    const sel = this.app.selection;
    if (h.kind === 'tile') return sel.tiles.includes(h.id);
    if (h.kind === 'setpiece') return this.app.selPieces().includes(h.id);
    return sel.entities.includes(h.id);
  }

  /** The button came up from a click: on a click again at the same spot, the next thing under the pointer. */
  private stepCycle(): void {
    const c = this.cycle;
    if (!c?.again) return;
    c.again = false;
    if (c.list.length < 2) return;
    c.index = (c.index + 1) % c.list.length;
    const h = c.list[c.index]!;
    this.app.setSelection(h.kind === 'tile' ? { tiles: [h.id], entities: [] } : h.kind === 'setpiece' ? { tiles: [], entities: [], setPieces: [h.id] } : { tiles: [], entities: [h.id] }, true);
    showCycleList(c.list.map((x) => this.app.hover.targetName(x)), c.index, c.x, c.y);
  }

  endDrag(): void {
    const d = this.drag;
    this.drag = null;
    if (!d || !d.moved) return;
    // One undo step, through the shared transform command (as a nudge or a typed X/Z would move it).
    if (this.app.selection.tiles.length || this.app.selPieces().length) {
      const [dx, dy] = d.cellOffset;
      if (dx || dy) this.app.transform('Move', { by: { cells: [dx, dy, 0] } });
    } else {
      const [dx, dz] = d.freeOffset;
      if (dx || dz) this.app.transform('Move', { by: { metres: [dx, 0, dz] } });
    }
    this.app.updateSelectionVisuals();
  }

  /** The box select's rectangle on screen (hidden while there is none, or it is still a click). */
  drawMarquee(): void {
    const el = $('ed-marquee');
    const m = this.marquee;
    el.hidden = !m?.moved;
    if (!m?.moved) return;
    const r = $('editor').getBoundingClientRect();
    el.style.left = `${Math.min(m.x0, m.x1) - r.left}px`;
    el.style.top = `${Math.min(m.y0, m.y1) - r.top}px`;
    el.style.width = `${Math.abs(m.x1 - m.x0)}px`;
    el.style.height = `${Math.abs(m.y1 - m.y0)}px`;
  }

  /**
   * Box select (Select tool, drag on empty ground, or Ctrl/Cmd+drag anywhere): everything whose middle is inside the box
   * on screen, on the level being edited: tiles, set pieces (whole) and things (a moving build whole). Shift adds to the
   * selection. A click that didn't drag selects nothing. Drawn with Ctrl/Cmd (owner, 2026-12-14: a second floor's middle
   * out, its edge kept), a building only partly in the box gives the floors of its bays in it (`boxParts`, for Delete),
   * one wholly in it is picked whole as before.
   */
  endMarquee(): void {
    const m = this.marquee!;
    this.marquee = null;
    this.drawMarquee();
    if (!m.moved) {
      // (A Ctrl/Cmd click without a drag: nothing selected, as on empty ground; it opens no path.)
      if (!m.add) this.app.setSelection(emptySelection());
      if (m.parts) return;
      // A plain click on a road, trail, track or route with nothing else under the pointer: that path, opened in
      // the Paths tool (its points to drag, add and remove; its length and look in the pane).
      const path = m.add ? null : this.app.paths.pathUnder(this.app.hoverPoint);
      if (path) this.app.editPath(path);
      return;
    }
    const [x0, x1] = [Math.min(m.x0, m.x1), Math.max(m.x0, m.x1)];
    const [y0, y1] = [Math.min(m.y0, m.y1), Math.max(m.y0, m.y1)];
    const inside = (p: Vec3) => {
      const s = this.app.view.projectInView(p);
      return !!s && s.x >= x0 && s.x <= x1 && s.y >= y0 && s.y <= y1;
    };
    const { cellSize, levelHeight } = this.app.doc.classicStructure;
    /** The middle of the cells on this level, a metre up. */
    const middle = (cells: readonly (readonly number[])[]): Vec3 | null => {
      const here = cells.filter((c) => c[2] === this.app.level);
      if (!here.length) return null;
      return { x: (here.reduce((s, c) => s + c[0]!, 0) / here.length) * cellSize, y: this.app.level * levelHeight + 1, z: (here.reduce((s, c) => s + c[1]!, 0) / here.length) * cellSize };
    };
    const tiles = this.app.doc.classicStructure.tiles.filter((t) => !this.app.outliner.blocked.has(t.id) && ((c) => !!c && inside(c))(middle(placementCells(t) ?? []))).map((t) => t.id);
    const boxed: PartPick[] = [];
    const asked = new Map<string, boolean>();
    const pieces = [...this.app.expansion.footprints]
      .filter(([id, cells]) => {
        if (this.app.outliner.blocked.has(id)) return false;
        if (m.parts && this.app.pieceDef(this.app.placementOf(id)?.piece ?? '')?.building) {
          // (A building in sections is asked once, whole.)
          id = this.app.placementOf(id)!.id;
          const before = asked.get(id);
          if (before !== undefined) return before;
          const says = (yes: boolean) => (asked.set(id, yes), yes);
          const y = this.app.level * levelHeight + 1;
          const r = floorsInBox(this.app.doc, id, this.app.level, (x, z) => inside({ x, y, z }), this.app.placeLib);
          if (r && !r.all) {
            boxed.push(...r.parts.map((p) => ({ ...p, style: null })));
            // (The building is selected, as with Alt-click on one part; Delete takes out only the parts.)
            return says(r.parts.length > 0);
          }
          if (r) return says(true);
          return says(((c) => !!c && inside(c))(middle(this.app.cellsOf(id))));
        }
        return ((c) => !!c && inside(c))(middle(cells));
      })
      .map(([id]) => id);
    const things = this.app.doc.entities.filter((e) => !this.app.outliner.blocked.has(e.id) && this.app.hover.reachable(e) && this.app.view.entityShown(e.id) && inside({ x: e.position[0], y: e.position[1] + 0.5, z: e.position[2] }));
    const entities = withMoverGroups(this.app.doc, things.map((e) => e.id));
    const union = (a: readonly string[], b: readonly string[]) => [...new Set([...a, ...b])];
    const setPieces = m.add ? union(this.app.selPieces(), pieces) : pieces;
    // (Shift: the floors a box picked before stay picked, with these.)
    const before = m.add ? this.app.boxParts : [];
    this.app.setSelection({ tiles: m.add ? union(this.app.selection.tiles, tiles) : tiles, entities: m.add ? union(this.app.selection.entities, entities) : entities, ...(setPieces.length ? { setPieces } : {}) });
    const seen = new Set<string>();
    const parts = [...before, ...boxed].filter((p) => {
      const k = `${p.placement}|${partKey(p)}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    if (parts.length) {
      this.app.setBoxParts(parts);
      const whole = this.app.selCount() - new Set(parts.map((p) => p.placement)).size;
      return this.app.toast(`${parts.length} floor${parts.length === 1 ? '' : 's'} picked${whole > 0 ? ` and ${whole} more selected` : ''} · Delete takes them out, the rest of the building stays`);
    }
    const n = this.app.selCount();
    this.app.toast(n ? `${n} selected · Save as set piece… (inspector) makes a piece of them` : `Nothing in the box on ${levelName(this.app.level)}`);
  }

  // ---------------------------------------------------------------- input

  /**
   * The pointer is no longer over the view (over a panel, or out of the window): its hover card and the level's tag
   * go, and Select and Erase light nothing (the house walkthrough, 2026-12-12: a building's hover frame stayed lit
   * where the pointer had left the map). A placing tool's ghost stays where it was.
   */
  private pointerOff(): void {
    if (!this.app.pointerAt) return;
    this.app.pointerAt = null;
    $('ed-tip').hidden = true;
    this.app.view.levelPointer(null, 0, 0, this.app.level);
    this.app.paths.hover(null);
    this.app.hover.updateHover();
  }

  bindInput(): void {
    keepPresses();
    const canvas = () => this.app.host.canvas;
    window.addEventListener('pointermove', (e) => {
      if (!this.app.active) return;
      // The pointer left the spot: the list of what was there goes (a click elsewhere starts afresh).
      if (this.cycle && Math.hypot(this.cycle.x - e.clientX, this.cycle.y - e.clientY) > 12) hideCycleList();
      // (Alt-click again: the pointer moved away from the spot, so the next Alt-click starts from the first part there.)
      if (this.partCycle && Math.hypot(this.partCycle.x - e.clientX, this.partCycle.y - e.clientY) > PART_AGAIN_PX) this.partCycle = null;
      if (this.app.looking) {
        const dx = e.movementX;
        const dy = e.movementY;
        // A right-click that wobbles a few pixels is still a click (secondaryClick), not a look.
        this.app.looking.travel += Math.abs(dx) + Math.abs(dy);
        if (this.app.looking.travel > 6) this.app.looking.moved = true;
        // The plan view: a drag pans (the ground follows the pointer).
        if (this.app.plan.on) this.app.plan.pan(dx, dy);
        else if (this.app.looking.button === 2) this.app.view.look(dx * LOOK_SENSITIVITY, -dy * LOOK_SENSITIVITY);
        else this.app.view.fly(0, -dx * 0.05, dy * 0.05);
        return;
      }
      if (this.app.ring.drag) {
        this.app.hover.updatePointer(e.clientX, e.clientY);
        this.app.ring.move({ x: e.clientX, y: e.clientY }, e.shiftKey);
        return this.app.hover.updateHover();
      }
      if (this.marquee) {
        const m = this.marquee;
        m.x1 = e.clientX;
        m.y1 = e.clientY;
        if (Math.hypot(m.x1 - m.x0, m.y1 - m.y0) > 4) m.moved = true;
        this.drawMarquee();
        return;
      }
      if (e.target !== canvas() && !this.drag) {
        // Off the view (over a panel): no hover card, and nothing lit as under the pointer.
        this.pointerOff();
        return;
      }
      this.app.hover.updatePointer(e.clientX, e.clientY);
      if (this.app.routes.dragging) this.app.routes.pointerMove(this.app.hoverPoint);
      if (this.brush && e.buttons & 1) this.brushAtHover(false);
      if (this.drag) {
        if (Math.hypot(e.clientX - this.drag.pointerX, e.clientY - this.drag.pointerY) > 4) this.drag.moved = true;
        if (this.drag.moved) this.updateDrag();
      }
    });
    // Out of the window altogether (no pointer move says so): the same.
    document.documentElement.addEventListener('pointerleave', () => {
      if (this.app.active && !this.drag && !this.marquee && !this.app.looking && !this.app.ring.drag) this.pointerOff();
    });
    // Double-click with Select: Tile View on what was clicked (UI spec Phase 4a; owner answer 1). The first click
    // has selected it.
    window.addEventListener('dblclick', (e) => {
      if (!this.app.active || e.target !== canvas() || e.button !== 0 || this.app.tool.kind !== 'select' || !this.app.selCount()) return;
      this.app.openTileView();
    });
    window.addEventListener('pointerdown', (e) => {
      if (!this.app.active || e.target !== canvas()) return;
      (document.activeElement as HTMLElement | null)?.blur?.();
      this.app.hover.updatePointer(e.clientX, e.clientY);
      if (e.button === 2 || e.button === 1) {
        this.app.looking = { x: e.clientX, y: e.clientY, moved: false, travel: 0, button: e.button };
        canvas().setPointerCapture(e.pointerId);
        return;
      }
      if (e.button !== 0) return;
      if (this.app.tool.kind === 'paint' && e.altKey) return this.app.paint.pickStyleAtHover();
      // Change style (MapMaker 3.2): a click dresses the building or set piece under the pointer; Alt-click picks its style up.
      if (this.app.tool.kind === 'style') {
        const hit = this.app.hover.pick();
        const id = hit?.kind === 'setpiece' ? hit.id : null;
        if (e.altKey) return this.app.styles.pickUp(id);
        if (!id) return this.app.toast('Change style: click a building or set piece', true);
        this.app.styles.applyAt(id);
        return this.app.hover.updateHover();
      }
      // A Terrain brush: Alt-click takes what is under the pointer (the height, the ground, the plants); else a stroke.
      if (this.app.tool.kind === 'terrain') return this.app.terrain.shape ? this.app.terrain.startShape() : e.altKey ? this.app.terrain.pickAtHover() : this.app.terrain.startStroke(e.shiftKey);
      // Paint, Walls, Scatter and Erase paint as you drag (one undo step); Shift does the opposite.
      if (this.app.tool.kind === 'paint' || this.app.tool.kind === 'edge' || this.app.tool.kind === 'envbrush' || this.app.tool.kind === 'erase') {
        this.app.history.beginStroke();
        this.brush = { invert: e.shiftKey, alt: e.altKey, key: null, at: null };
        this.brushAtHover(true);
        return;
      }
      // The Build tool (MapMaker phase 1): Room, Floor and Wall drag; Opening, Stair and Erase click; Shift erases.
      if (this.app.tool.kind === 'build') {
        canvas().setPointerCapture(e.pointerId);
        return this.app.build.pointerDown(e.shiftKey);
      }
      if (this.app.tool.kind === 'path') return this.app.paths.pointerDown(this.app.hoverPoint, e.shiftKey);
      if (this.app.tool.kind === 'route') return this.app.routes.pointerDown(this.app.hoverPoint, e.shiftKey);
      if (this.app.tool.kind === 'playarea') return this.app.playArea.pointerDown(this.app.hoverPoint, e.pointerType === 'touch');
      if (this.app.tool.kind === 'measure') {
        if (this.app.measure.hover) this.app.measure.click(this.app.measure.hover);
        return this.app.hover.updateHover();
      }
      if (this.app.tool.kind === 'dressroom') {
        canvas().setPointerCapture(e.pointerId);
        return this.app.dress.pointerDown();
      }
      if (this.app.tool.kind === 'breakwalls') return this.app.breakWalls.click();
      if (this.app.tool.kind === 'note') return this.app.notes.place(this.app.hoverPoint);
      if (this.app.tool.kind === 'bothint') return this.app.hints.place(this.app.placing.hintPointAtHover());
      // A wall piece held at a wall, Hang on walls ticked: it hangs on letting go, a row of them after a drag.
      if (this.app.wallHangs.start()) {
        canvas().setPointerCapture(e.pointerId);
        return this.app.hover.updateHover();
      }
      if (this.app.tool.kind !== 'select') return this.app.placing.placeAtHover();
      // Ctrl/Cmd+drag (owner, 2026-12-14): a selection box from anywhere, over tiles and buildings too, on the level
      // being edited; no move, no part pick, no stepping through what is under the pointer. Shift adds.
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        hideCycleList();
        this.cycle = null;
        this.marquee = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, add: e.shiftKey, moved: false, parts: true };
        return;
      }
      // A click (not Alt-click) lets a part picked with Alt-click go.
      if (!e.altKey) this.app.setPartPick(null);
      // The rotate ring round the selection: a drag turns it.
      if (this.app.ring.begin({ x: e.clientX, y: e.clientY })) {
        // (A click on it, not a turn, at the spot last clicked still steps through what is there.)
        this.markAgain(e);
        canvas().setPointerCapture(e.pointerId);
        return this.app.hover.updateHover();
      }
      // The move gizmo's handle (drawn over everything): a drag on it moves the selection, even one inside a wall or
      // a set piece, where a click would pick what stands in front of it.
      const handle = !e.shiftKey && !e.altKey && this.app.view.gizmoAt ? this.app.view.projectInView(this.app.view.gizmoAt) : null;
      if (handle && Math.hypot(handle.x - e.clientX, handle.y - e.clientY) < GIZMO_GRAB_PX && this.app.hoverPoint && this.app.hoverCell) {
        // (A click on it, not a drag, at the spot last clicked still steps through what is there.)
        this.markAgain(e);
        this.drag = { startCell: [this.app.hoverCell[0], this.app.hoverCell[1]], startPoint: { ...this.app.hoverPoint }, pointerX: e.clientX, pointerY: e.clientY, moved: false, cellOffset: [0, 0], freeOffset: [0, 0] };
        return;
      }
      const hit = this.app.hover.pick();
      // Alt-click (Option-click on a Mac) on a building: the one part under the pointer (a floor, a ceiling, a wall or
      // opening, a stair, a post), for Delete to take out alone (partPick.ts). A plain click still selects it whole.
      if (e.altKey && !e.shiftKey && hit?.kind === 'setpiece' && this.app.pieceDef(this.app.placementOf(hit.id)?.piece ?? '')?.building) {
        e.preventDefault();
        hideCycleList();
        this.cycle = null;
        // Alt-click again on the same spot: the next part under the pointer there (a wall under a ceiling's edge).
        const placement = this.app.placementOf(hit.id)!.id;
        this.partCycle = stepPartCycle(this.partCycle, this.app.partPick, { x: e.clientX, y: e.clientY, placement }, () => partsUnderPointer(this.app, placement));
        this.app.wallPick = null;
        this.app.setSelection({ tiles: [], entities: [], setPieces: [hit.id] }, true);
        if (!this.partCycle) return this.app.toast('No part of the building under the pointer here', true);
        return this.app.setPartPick(cyclePick(this.partCycle));
      }
      // (MapMaker 2c) The wall clicked, for the wall's card (a building's bay edge or a tile's side); shown again when it changed.
      if (!e.shiftKey) {
        const wall = this.app.hover.wallUnderPointer(hit);
        const changed = JSON.stringify(wall) !== JSON.stringify(this.app.wallPick);
        this.app.wallPick = wall;
        if (changed) queueMicrotask(() => this.app.inspector.renderInspector());
      }
      // A click again at the same spot steps through everything under the pointer (decided when the button comes up
      // without a drag: a press on the selection may be the start of moving it).
      this.noteClick(e, hit);
      if (this.cycle?.again) {
        // (What the last click stepped to stays selected: a drag moves it, a click steps on when the button comes up.)
        if (this.app.hoverPoint && this.app.hoverCell) this.drag = { startCell: [this.app.hoverCell[0], this.app.hoverCell[1]], startPoint: { ...this.app.hoverPoint }, pointerX: e.clientX, pointerY: e.clientY, moved: false, cellOffset: [0, 0], freeOffset: [0, 0] };
        return;
      }
      if (!hit) {
        // Empty ground: drag a box to select what's in it (Shift adds to the selection); a plain click selects nothing.
        this.marquee = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY, add: e.shiftKey, moved: false };
        return;
      }
      const key = hit.kind === 'tile' ? 'tiles' : hit.kind === 'setpiece' ? 'setPieces' : 'entities';
      // A moving build (a mover and every block and prop it carries) is picked whole; Alt-click picks one part.
      // A set piece is picked whole too: any of its parts selects the placement.
      const ids = (hit.kind === 'entity' && !e.altKey && moverGroupOf(this.app.doc, hit.id)) || [hit.id];
      const now = this.app.selection[key] ?? [];
      const already = ids.every((id) => now.includes(id));
      // A group is picked whole too (Alt-click: one of it); Shift+click on a selected group's member takes the group out.
      const inGroup = !e.altKey && outerGroupOf(this.app.doc, hit.id);
      if (e.shiftKey) {
        if (already && inGroup) {
          const out = new Set(groupThings(this.app.doc, inGroup));
          const keep = (list: readonly string[]) => list.filter((id) => !out.has(id));
          const pieces = keep(this.app.selPieces());
          this.app.setSelection({ tiles: keep(this.app.selection.tiles), entities: keep(this.app.selection.entities), ...(pieces.length ? { setPieces: pieces } : {}) }, true);
          return;
        }
        const next = { ...this.app.selection, [key]: already ? now.filter((id) => !ids.includes(id) && !(hit.kind === 'setpiece' && this.app.sectionsOf(hit.id).includes(id))) : [...new Set([...now, ...ids])] };
        this.app.setSelection(next, e.altKey);
        return;
      }
      if (!already) this.app.setSelection(hit.kind === 'tile' ? { tiles: [hit.id], entities: [] } : hit.kind === 'setpiece' ? { tiles: [], entities: [], setPieces: [hit.id] } : { tiles: [], entities: ids }, e.altKey);
      if (this.app.hoverPoint && this.app.hoverCell) {
        this.drag = { startCell: [this.app.hoverCell[0], this.app.hoverCell[1]], startPoint: { ...this.app.hoverPoint }, pointerX: e.clientX, pointerY: e.clientY, moved: false, cellOffset: [0, 0], freeOffset: [0, 0] };
      }
    });
    window.addEventListener('pointerup', (e) => {
      if (!this.app.active) return;
      if (this.app.looking && (e.button === 2 || e.button === 1)) {
        const wasClick = !this.app.looking.moved && e.button === 2;
        this.app.looking = null;
        if (wasClick) {
          this.app.hover.updatePointer(e.clientX, e.clientY);
          this.secondaryClick(e.clientX, e.clientY, e.altKey);
        }
        return;
      }
      if (e.button === 0) {
        if (this.app.ring.drag) {
          const turned = !!this.app.ring.drag.turn;
          this.app.ring.end();
          if (!turned) this.stepCycle();
          else if (this.cycle) this.cycle.again = false;
          return this.app.hover.updateHover();
        }
        if (this.brush) {
          this.brush = null;
          this.app.history.endStroke();
          this.app.env.strokeEnd();
        }
        if (this.marquee) this.endMarquee();
        if (this.app.build.drag) this.app.build.pointerUp();
        this.app.wallHangs.end();
        if (this.app.dress.drag) {
          this.app.dress.pointerUp();
          this.app.hover.updateHover();
        }
        this.app.terrain.endStroke();
        const clicked = !this.drag?.moved;
        this.endDrag();
        if (clicked) this.stepCycle();
        else if (this.cycle) this.cycle.again = false;
        this.app.paths.pointerUp();
        this.app.routes.pointerUp();
        this.app.playArea.pointerUp();
      }
    });
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.app.active || e.target !== canvas()) return;
        e.preventDefault();
        // Mouse wheels send big steps, touchpads many small ones: move by how far it scrolled.
        const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        if (this.app.plan.on) this.app.plan.zoom(px * (e.shiftKey ? 3 : 1), e.clientX, e.clientY);
        else this.app.view.dolly(Math.max(-3, Math.min(3, -px * 0.03)) * (e.shiftKey ? 3 : 1));
        this.app.hover.updatePointer(e.clientX, e.clientY);
      },
      { passive: false },
    );
    window.addEventListener('contextmenu', (e) => {
      if (this.app.active && e.target === canvas()) e.preventDefault();
    });
    window.addEventListener('blur', () => {
      this.app.ring.cancel();
      this.app.keys.clear();
      this.app.looking = null;
      this.marquee = null;
      this.drawMarquee();
    });
    /** Alt and Shift with the Paths tool, the pointer where it was: an end goes elsewhere (Alt alone would open the browser's menu). */
    const heldInPaths = (e: KeyboardEvent) => {
      if (this.app.tool.kind !== 'path' || (e.key !== 'Alt' && e.key !== 'Shift')) return;
      if (e.key === 'Alt') e.preventDefault();
      this.app.paths.keysChanged();
      this.app.hover.updateHover();
    };
    window.addEventListener('keyup', (e) => {
      this.app.keys.delete(e.code);
      if (this.app.active) heldInPaths(e);
    });
    // Every key comes from the one key table (keymap.ts): it finds the binding, `keyActions` runs it. The `?` overlay
    // lists the same table.
    window.addEventListener('keydown', (e) => {
      if (!this.app.active) return;
      const b = matchEditorKey(e);
      if (b?.always) {
        e.preventDefault();
        this.keyActions[b.action](e);
        return;
      }
      // Undo and Redo are the map's in a field you only went to (by Tab or a click, after typing in another), and in a list.
      const undoes = (b?.action === 'undo' || b?.action === 'redo') && nothingTyped();
      if ((isTyping() && !undoes) || document.querySelector('#editor dialog[open]')) return;
      // Enter on a focused button, tab or panel is theirs: Tile View is Enter with nothing else focused.
      const focused = document.activeElement;
      if (b?.action === 'tileView' && focused && focused !== document.body && focused !== this.app.host.canvas) return;
      this.app.keys.add(e.code);
      if (!b) return heldInPaths(e);
      this.keyActions[b.action](e);
      e.preventDefault();
    });
  }

  /** What each key in the table does (one handler per action: a Record, so none is left out). */
  readonly keyActions: Record<KeyAction, (e: KeyboardEvent) => void> = {
    test: () => (this.app.designer.on ? this.app.designer.test() : this.app.test()),
    // MapMaker overhaul Phase 3 items 1 and 2.
    playFromHere: () => this.app.playFromHere(),
    planView: () => this.app.plan.toggle(),
    undo: () => this.app.undo(),
    redo: () => this.app.redo(),
    // Ctrl+S in the Structure Designer saves the structure (docs/STRUCTURE_DESIGNER.md section 3).
    save: () => (this.app.designer.on ? this.app.designer.save() : this.app.saving.saveAsked()),
    duplicate: () => this.app.edits.duplicate(),
    // The left rail's collapse (\) and the right dock's three states (Shift+\): MapMaker UI spec Phase 1.
    togglePalette: () => this.app.rail.toggle(),
    toggleSidePanel: () => this.app.dock.cycle(),
    rotate: () => (this.app.tool.kind === 'build' ? this.app.build.turn() : this.app.edits.rotate(false)),
    rotateFine: () => this.app.edits.rotate(true),
    // (v67) With an L, U or spiral stair in hand, M turns it the other hand.
    mirror: () => void ((this.app.tool.kind === 'build' && this.app.build.mirror()) || this.app.edits.mirror()),
    // MapMaker overhaul Phase 3 part B: Mirror…, groups, copy and paste, note pins.
    mirrorDialog: () => this.app.edits.mirrorDialog(),
    group: () => this.app.edits.group(),
    ungroup: () => this.app.edits.ungroup(),
    copy: () => this.app.edits.copy(),
    paste: () => this.app.edits.paste(),
    notes: () => this.app.setTool({ kind: 'note' }),
    // MapMaker overhaul Phase 4 item 3: bot hints (the last kind picked).
    botHints: () => this.app.setTool({ kind: 'bothint', hint: this.app.lastHint }),
    focus: () => this.app.focusSelection(),
    // Enter: Tile View on the selection (UI spec Phase 4a; owner answer 1).
    tileView: () => this.app.openTileView(),
    resetView: () => this.app.resetView(),
    logic: () => this.app.logic.toggle(),
    paint: () => this.app.setTool({ kind: 'paint' }),
    // C: Change style (MapMaker 3.2), with the style last picked.
    changeStyle: () => this.app.styles.styleTool(),
    // Shift+B: Ground paint, the Terrain tool's Paint brush (painting plan Phase 1).
    groundPaint: () => this.app.terrain.setTerrainBrush('paint'),
    // T cycles the sculpt brushes (Ground paint has its own key).
    terrain: () => this.app.terrain.terrainTool(this.app.tool.kind === 'terrain'),
    // Shift+O: the Build tool (MapMaker phase 1), the last part used.
    build: () => this.app.buildTool(),
    erase: () => this.app.setTool({ kind: 'erase' }),
    // U: the measure tool (MapMaker overhaul Phase 1 item 3).
    measure: () => this.app.setTool({ kind: 'measure' }),
    // G: Paths (Shift+G: Paths on the track, NPC traffic), N: the Environment brush (the Scatter Brush sets it replaced are retired).
    paths: () => this.app.setTool({ kind: 'path' }),
    raceTrack: () => {
      this.app.paths.preset('race');
      this.app.setTool({ kind: 'path' });
    },
    envBrush: () => this.app.setTool({ kind: 'envbrush' }),
    place: () => this.app.placeTool(),
    pickStyle: () => {
      if (this.app.tool.kind === 'paint') this.app.paint.pickStyleAtHover();
      if (this.app.tool.kind === 'style') {
        const hit = this.app.hover.pick();
        this.app.styles.pickUp(hit?.kind === 'setpiece' ? hit.id : null);
      }
    },
    select: () => this.selectTool(),
    escape: () => {
      // Esc drops a turn by the ring mid-drag (nothing turns), and a Build tool drag.
      if (this.app.ring.cancel()) return this.app.hover.updateHover();
      if (this.app.build.cancel()) return this.app.hover.updateHover();
      // Esc closes the Logic panel (it covers half the view; the experience review 2026-12-07).
      if (this.app.logic.isOpen) return this.app.logic.close();
      // Esc ends editing a structure in place (docs/STRUCTURE_DESIGNER.md section 5).
      if (this.app.inPlace) return this.app.editInPlace(null);
      // Esc clears a measurement first (the measure tool stays in hand).
      if (this.app.measure.clear() && this.app.tool.kind === 'measure') return this.app.hover.updateHover();
      // Esc lets go of the rectangle being drawn, then of the room picked (Dress a room).
      if (this.app.dress.cancel()) return this.app.hover.updateHover();
      // Esc drops a jump link half placed, else lets the selected bot hint go.
      if (this.app.hints.escape()) return this.app.hover.updateHover();
      if (this.app.playArea.escape()) return this.app.hover.updateHover();
      // Esc in Tile View: the picked thing let go, then back to the minimap (UI spec Phase 4a).
      if (this.app.tileView.escape()) return;
      this.selectTool();
    },
    showAll: () => this.app.setShowAll(!this.app.showAll),
    search: () => {
      $<HTMLInputElement>('ed-search').focus();
      $<HTMLInputElement>('ed-search').select();
    },
    // Ctrl+K: command search over the tool bar's table, Map settings and the palette (commandSearch.ts).
    commandSearch: (e) => {
      e.preventDefault();
      openCommandSearch(this.app);
    },
    keys: () => this.app.keyOverlay.open(),
    delete: () => {
      if (this.app.tool.kind === 'path' && this.app.paths.deleteSelected()) return;
      if (this.app.tool.kind === 'route' && this.app.routes.deleteSelected()) return;
      if (this.app.tool.kind === 'playarea') return void this.app.playArea.deleteSelected();
      if (!this.app.selCount() && this.app.hints.deleteSelected()) return;
      this.app.edits.deleteSelection();
    },
    // One meaning per key: PgUp/PgDn change the level (Shift: move the selection a level), [ ] the brush size.
    // (While placing a structure Free, PgUp/PgDn move its height 4 m: docs/STRUCTURE_DESIGNER.md section 11.)
    levelUp: () => (this.app.pieces.freeStep(4) ? undefined : this.app.setLevel(this.app.level + 1)),
    levelDown: () => (this.app.pieces.freeStep(-4) ? undefined : this.app.setLevel(this.app.level - 1)),
    liftSelection: () => this.app.edits.nudge(0, 0, 1),
    lowerSelection: () => this.app.edits.nudge(0, 0, -1),
    brushBigger: () => {
      if (this.app.tool.kind === 'terrain' || this.app.tool.kind === 'envbrush') this.app.terrain.setBrushRadius(this.app.terrain.brushRadius + 2);
      else if (this.app.view.groundGlass) this.app.toast(`See-through circle ${this.app.view.resizeGroundCut(2)} m`);
    },
    brushSmaller: () => {
      if (this.app.tool.kind === 'terrain' || this.app.tool.kind === 'envbrush') this.app.terrain.setBrushRadius(this.app.terrain.brushRadius - 2);
      else if (this.app.view.groundGlass) this.app.toast(`See-through circle ${this.app.view.resizeGroundCut(-2)} m`);
    },
    nudgeNorth: () => this.app.edits.nudge(0, 1, 0),
    nudgeSouth: () => this.app.edits.nudge(0, -1, 0),
    nudgeWest: () => this.app.edits.nudge(-1, 0, 0),
    nudgeEast: () => this.app.edits.nudge(1, 0, 0),
  };

  /** V (and Esc, once nothing else wants it): the Select tool; with Select in hand, select none. */
  selectTool(): void {
    if (this.app.tool.kind === 'select') this.app.setSelection(emptySelection());
    this.app.setTool({ kind: 'select' });
  }
}
