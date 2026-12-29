import {
  applyBrush,
  applyCommand,
  plateauCommand,
  rampCommand,
  rampVehicleVerdict,
  rampWalkVerdict,
  blockBox,
  boxFootprint,
  brushCarry,
  brushStepStrength,
  coreMaterials,
  FOLIAGE_LEVELS,
  newTerrain,
  applyTerrainRules,
  MAX_TERRAIN_RULES,
  starterTerrainRules,
  type TerrainRule,
  smoothTerrain,
  TERRAIN_BRUSHES,
  GROUND_MATERIALS,
  MAX_GROUNDS,
  groundIndex,
  groundThemes,
  matchingGroundTheme,
  terrainGroundTheme,
  terrainHeightAt,
  terrainHoldMask,
  terrainPickAt,
  terrainSpacingFor,
  type EditCommand,
  type MapEntity,
  type TerrainBrush,
  type TerrainData,
  type Vec3
} from '@tiletrigger/shared';
import { materialThumbnail } from '../materials/patterns.ts';
import { openChangeGridDialog } from './changeGridDialog.ts';
import { openResizeTerrainDialog } from './resizeTerrainDialog.ts';
import type { EditorApp } from './editorApp.ts';
import { $, plural } from './editorDom.ts';
import { groundThemeLabel } from './editorParts.ts';
import { rebuildKeepingEdit } from './inspectorKeep.ts';
import { type TraceImage } from './editorView.ts';

/** The Terrain tab's tools laid by a drag (terrain T2). */
export type GroundShape = 'ramp' | 'plateau';

/** The Terrain tool: its brush, live sculpting strokes, whole-map smoothing, the trace image and the Terrain palette (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class TerrainTools {
  constructor(readonly app: EditorApp) {}

  terrainBrush: TerrainBrush = 'raise';
  /** Ground paint's ground (a ground material id), or null: the base (cells go back to following the Ground theme). */
  terrainMaterial: string | null = 'core.pbr_forest';
  /** Ground paint's stroke paints the base (Shift held, or the Base chip). */
  private strokeBase = false;
  foliageLevel = 3;
  brushRadius = 8;
  brushStrength = 0.5;
  /** The sculpt brushes' falloff: 1 soft (full strength only in the middle), 0 hard (full strength out to the edge). */
  brushFalloff = 1;
  /** Ground point under the pointer for the terrain tool. */
  terrainHover: Vec3 | null = null;
  /**
   * Live sculpt: the document's ground before the stroke and as it is now (committed as one undo step on release),
   * and that ground kept under the floors (what the view shows and the pointer meets while the brush is dragged).
   */
  stroke: { before: TerrainData; now: TerrainData; shown: TerrainData; target: number; seed: number; carry: Float64Array } | null = null;

  // ---------------------------------------------------------------- terrain

  /** The last brush other than Ground paint (Terrain picks it up again). */
  sculptBrush: TerrainBrush = 'raise';

  /** The Terrain tool (T): its last sculpt brush; `cycle` moves on to the next (Ground paint is Shift+B, not in the cycle). */
  terrainTool(cycle: boolean): void {
    const brushes: TerrainBrush[] = TERRAIN_BRUSHES.filter((b) => b !== 'paint');
    const now = brushes.indexOf(this.sculptBrush);
    this.setTerrainBrush(cycle && this.terrainBrush !== 'paint' ? brushes[(now + 1) % brushes.length]! : this.sculptBrush);
  }

  /**
   * Ramp or Plateau picked in the Terrain tab (terrain T2), or null: a brush. A drag lays it: a ramp from its foot to
   * its top, as wide as the ring; a plateau corner to corner, on bay lines and a storey level.
   */
  shape: GroundShape | null = null;
  /** A ramp or plateau being dragged: where it began, the ground it began on, and what it makes as it stands. */
  shapeDrag: { from: Vec3; before: TerrainData; to: Vec3 | null; made: EditCommand | null; note: string } | null = null;

  setShape(shape: GroundShape): void {
    this.shape = shape;
    this.app.setTool({ kind: 'terrain' });
    this.app.hover.updateHover();
  }

  /** What the status line says for the Ramp and Plateau tools. */
  shapeNote(): string {
    if (this.shapeDrag) return this.shapeDrag.note;
    const y = this.typedHeight();
    return this.shape === 'ramp'
      ? `Ramp · press at the foot, drag to the top · ${this.brushRadius * 2} m wide ([ ] changes it)`
      : `Plateau · drag corner to corner · bay lines, ${y === null ? 'the storey level nearest the ground where you start' : `at ${y} m ("Flatten to")`}`;
  }

  /** The height typed in "Flatten to" (m), or null. */
  private typedHeight(): number | null {
    const typed = $<HTMLInputElement>('ed-tr-flatten-y').value.trim();
    return typed !== '' && Number.isFinite(Number(typed)) ? Number(typed) : null;
  }

  /** Press with Ramp or Plateau: the drag begins on the ground under the pointer. */
  startShape(): void {
    const t = this.app.doc.terrain;
    const h = this.terrainHover;
    if (!t || !h || !this.shape) return;
    this.shapeDrag = { from: { ...h }, before: t, to: null, made: null, note: '' };
    this.shapeStep();
  }

  /** A frame of the drag: what the ramp or plateau would make with the pointer where it is, shown on the ground. */
  shapeStep(): void {
    const d = this.shapeDrag;
    const h = this.terrainHover;
    if (!d || !h || !this.shape) return;
    if (d.to && d.to.x === h.x && d.to.z === h.z) return;
    d.to = { ...h };
    const doc = this.app.doc;
    const from: [number, number] = [d.from.x, d.from.z];
    const to: [number, number] = [h.x, h.z];
    let after: TerrainData = d.before;
    d.made = null;
    if (this.shape === 'ramp') {
      const r = rampCommand(doc, { from, to, width: this.brushRadius * 2 });
      if ('error' in r) d.note = `Ramp · ${r.error}`;
      else {
        const i = r.info;
        d.made = r.command;
        d.note = `Ramp · ${i.length} m long · ${i.rise >= 0 ? 'up' : 'down'} ${Math.abs(i.rise)} m · ${i.slopeDegrees}° · ${rampWalkVerdict(i)} · ${rampVehicleVerdict(i)}`;
      }
    } else {
      const r = plateauCommand(doc, { from, to, y: this.typedHeight() ?? undefined });
      if ('error' in r) d.note = `Plateau · ${r.error}`;
      else {
        const i = r.info;
        d.made = r.command;
        d.note = `Plateau · ${i.max[0] - i.min[0]} × ${i.max[1] - i.min[1]} m at ${i.y} m${i.level === null ? '' : i.level === 0 ? ' (the ground level)' : ` (level ${i.level})`} · ${r.raised} points up, ${r.lowered} down`;
      }
    }
    if (d.made) after = applyCommand(doc, d.made).terrain ?? d.before;
    this.app.view.previewTerrain({ ...this.app.viewDoc, terrain: this.app.groundShownFor(after, false) });
    this.app.hover.updateHover();
  }

  /** Let go: the ramp or plateau is made (one undo step), or nothing where it made none. */
  private endShape(): void {
    const d = this.shapeDrag;
    if (!d) return;
    this.shapeDrag = null;
    if (d.made) this.app.run(this.shape === 'ramp' ? 'Ramp' : 'Plateau', d.made);
    else {
      this.app.view.previewTerrain({ ...this.app.viewDoc, terrain: this.app.groundShownFor(d.before, false) });
      if (d.note) this.app.toast(d.note, true);
    }
    this.app.hover.updateHover();
  }

  setTerrainBrush(brush: TerrainBrush): void {
    this.shape = null;
    this.terrainBrush = brush;
    if (brush !== 'paint') this.sculptBrush = brush;
    this.app.setTool({ kind: 'terrain' });
    for (const b of document.querySelectorAll<HTMLElement>('[data-ground]')) b.classList.toggle('active', brush === 'paint' && b.dataset.ground === (this.terrainMaterial ?? 'base'));
    for (const b of document.querySelectorAll<HTMLElement>('[data-foliage]')) b.classList.toggle('active', brush === 'foliage' && Number(b.dataset.foliage) === this.foliageLevel);
  }

  setBrushRadius(r: number): void {
    this.brushRadius = Math.max(2, Math.min(40, r));
    for (const id of ['ed-tr-radius', 'ed-tr-cover-radius']) {
      $<HTMLInputElement>(id).value = String(this.brushRadius);
      $(`${id}-v`).textContent = `${this.brushRadius} m`;
    }
    this.app.env.syncRadius(this.brushRadius);
    this.app.hover.updateHover();
  }

  /** The Falloff slider (0 hard to 1 soft): the ring redraws to show it. */
  setBrushFalloff(f: number): void {
    this.brushFalloff = Math.max(0, Math.min(1, Number.isFinite(f) ? f : 1));
    const pct = Math.round(this.brushFalloff * 100);
    $<HTMLInputElement>('ed-tr-falloff').value = String(pct);
    $('ed-tr-falloff-v').textContent = pct >= 100 ? 'Soft' : pct <= 0 ? 'Hard' : `${pct}%`;
    this.app.hover.updateHover();
  }

  /**
   * Alt-click with a Terrain brush takes what is under the pointer, on the ground as shown: Ground paint takes the
   * ground there (the base where nothing is painted), Plants the cover, a sculpt brush the height, into "Flatten to".
   */
  pickAtHover(): void {
    const t = this.app.shownGround;
    const h = this.terrainHover;
    const got = t && h ? terrainPickAt(t, h.x, h.z) : null;
    if (!got) return;
    if (this.terrainBrush === 'paint') {
      this.terrainMaterial = got.ground;
      this.setTerrainBrush('paint');
      this.app.toast(`Ground paint: ${this.groundName(got.ground)}`);
    } else if (this.terrainBrush === 'foliage') {
      this.foliageLevel = got.level;
      this.setTerrainBrush('foliage');
      this.app.toast(`Plants: ${FOLIAGE_LEVELS[got.level]}`);
    } else {
      $<HTMLInputElement>('ed-tr-flatten-y').value = String(got.height);
      this.app.toast(`Flatten to ${got.height} m: the height here`);
    }
    this.app.hover.updateHover();
  }

  startStroke(invert: boolean): void {
    const t = this.app.doc.terrain;
    if (!t || !this.terrainHover) return;
    if (invert && (this.terrainBrush === 'raise' || this.terrainBrush === 'lower')) this.terrainBrush = this.terrainBrush === 'raise' ? 'lower' : 'raise';
    // Ground paint with Shift: the cells go back to the base (they follow the Ground theme again).
    this.strokeBase = this.terrainBrush === 'paint' && invert;
    if (this.terrainBrush === 'paint' && !this.strokeBase && this.terrainMaterial && !groundIndex(t, this.terrainMaterial)) {
      this.app.toast(`This terrain already uses ${MAX_GROUNDS} grounds: paint some cells another ground it uses (or back to the base, Shift) to make room for ${this.groundName(this.terrainMaterial)}`, true);
      return;
    }
    // The brush works on the document's own ground; Flatten levels it to the height under the pointer as shown.
    // Flatten to the height typed in the Terrain tab, else to the height where the stroke starts.
    const typed = $<HTMLInputElement>('ed-tr-flatten-y').value.trim();
    const target = typed !== '' && Number.isFinite(Number(typed)) ? Number(typed) : this.terrainHover.y;
    // (`carry`: the fractions rounding to whole centimetres takes each frame, so the brush still reaches its height.)
    this.stroke = { before: t, now: t, shown: this.app.view.ground ?? t, target, seed: (Math.random() * 1e9) | 0, carry: brushCarry(t) };
    this.strokeStep(1 / 30);
  }

  /** Apply the brush for one frame; heights change at a steady rate however fast the pointer moves. */
  strokeStep(dt: number): void {
    const s = this.stroke!;
    const h = this.terrainHover;
    if (!h) return;
    const strength = brushStepStrength(this.terrainBrush, this.brushStrength, dt);
    s.now = applyBrush(s.now, { brush: this.terrainBrush, x: h.x, z: h.z, radius: this.brushRadius, strength, target: s.target, ground: this.strokeBase ? null : this.terrainMaterial, level: this.foliageLevel, seed: s.seed, falloff: this.brushFalloff, carry: s.carry });
    // Shown kept under the floors as it is sculpted (the paths are laid in again on release).
    s.shown = this.app.groundShownFor(s.now, false);
    this.app.view.previewTerrain({ ...this.app.viewDoc, terrain: s.shown });
    if (this.terrainBrush !== 'paint' && this.terrainBrush !== 'foliage') {
      const y = terrainHeightAt(s.shown, h.x, h.z);
      if (y !== null) this.terrainHover = { ...h, y };
    }
    this.app.hover.updateHover();
  }

  endStroke(): void {
    this.endShape();
    const s = this.stroke;
    if (!s) return;
    this.stroke = null;
    const label = this.terrainBrush === 'paint' ? (this.strokeBase || !this.terrainMaterial ? 'Ground back to the base' : `Paint ${this.groundName(this.terrainMaterial)}`) : this.terrainBrush === 'foliage' ? `Plants: ${FOLIAGE_LEVELS[this.foliageLevel]}` : `Terrain ${this.terrainBrush}`;
    if (s.now !== s.before) this.app.run(label, { kind: 'setTerrain', before: s.before, after: s.now });
  }

  /** A ground's name (its material's), or the base's: "Base (Gravel)". */
  groundName(ground: string | null): string {
    if (ground === null) {
      const t = this.app.doc.terrain;
      return `the base${t ? ` (${coreMaterials.get(terrainGroundTheme(t).base)?.displayName ?? ''})` : ''}`;
    }
    return coreMaterials.get(ground)?.displayName ?? ground;
  }

  setTerrain(label: string, after: TerrainData | null): void {
    this.app.run(label, { kind: 'setTerrain', before: this.app.doc.terrain, after });
    // The tab stays where the change was made (Remove terrain in Shape with Ground paint held doesn't jump to Cover).
    const pane = this.app.palettePane;
    this.setTerrainBrush(this.terrainBrush);
    if ((pane === 'terrain' || pane === 'cover') && this.app.palettePane !== pane) this.app.showPane(pane);
  }

  /**
   * Terrain → Smooth all: the whole ground smoothed in one undo step (a Gaussian of `sigma` metres: bumps and
   * pits go, slopes and hills keep their shape). With `keepUnderBlocks`, the ground under every block that
   * stands on it (bottom within 0.5 m of the ground, or below it) and 1.5 m round stays as it is, so halls on
   * levelled pads, walls and kerbs neither float nor sink; the smoothed ground meets it without a step.
   * Spawns, pickups, flags, hills, vehicles and props standing on the ground (within 30 cm over it or 1.5 m
   * into it) move up or down with it, in the same undo step.
   */
  smoothAllTerrain(sigma: number, keepUnderBlocks: boolean): void {
    const t = this.app.doc.terrain;
    if (!t || !(sigma > 0)) return;
    let hold: Uint8Array | undefined;
    if (keepUnderBlocks) {
      const feet: [number, number][][] = [];
      for (const e of this.app.doc.entities) {
        if (e.kind !== 'block') continue;
        const ground = terrainHeightAt(t, e.position[0], e.position[2]);
        if (ground === null || e.position[1] > ground + 0.5) continue;
        feet.push(boxFootprint(blockBox(e)));
      }
      hold = terrainHoldMask(t, feet, 1.5);
    }
    const after = smoothTerrain(t, sigma, hold);
    let moved = 0;
    for (let i = 0; i < t.heights.length; i++) if (after.heights[i] !== t.heights[i]) moved++;
    if (!moved) return this.app.toast('The ground is already smooth');
    const carried = new Set<MapEntity['kind']>(['spawn', 'pickup', 'prop', 'mount', 'flag', 'hill']);
    const before: MapEntity[] = [];
    const moves: MapEntity[] = [];
    // Props are bedded on the document's own ground (and drawn and played re-bedded on the ground as shown); the
    // rest stand on the ground as shown, kept under the floors, so they move as that does.
    const shownBefore = this.app.view.ground ?? t;
    const shownAfter = this.app.groundShownFor(after);
    for (const e of this.app.doc.entities) {
      if (!carried.has(e.kind)) continue;
      const was = terrainHeightAt(e.kind === 'prop' ? t : shownBefore, e.position[0], e.position[2]);
      const now = terrainHeightAt(e.kind === 'prop' ? after : shownAfter, e.position[0], e.position[2]);
      if (was === null || now === null || Math.abs(now - was) < 0.005) continue;
      const above = e.position[1] - was;
      if (above > 0.3 || above < -1.5) continue;
      before.push(e);
      moves.push({ ...e, position: [e.position[0], Math.round((e.position[1] + now - was) * 1000) / 1000, e.position[2]] } as MapEntity);
    }
    const terrainCmd: EditCommand = { kind: 'setTerrain', before: t, after };
    this.app.run('Smooth all terrain', moves.length ? { kind: 'batch', commands: [terrainCmd, { kind: 'updateEntities', before, after: moves }] } : terrainCmd);
    this.setTerrainBrush(this.terrainBrush);
    this.app.toast(`Smoothed the terrain${hold ? ' (ground under blocks kept)' : ''}${moves.length ? `; ${plural(moves.length, 'thing')} on the ground moved with it` : ''} · Ctrl+Z undoes it`);
  }

  /** Paint as I sculpt (the Terrain tab's tick; kept for the session, not saved): moved ground is repainted by the rules. */
  autoPaint = true;

  /**
   * The terrain's auto-paint rules set (an empty list removes them), one undo step; with `repaint`, the whole map
   * repainted by them in that step. Says how many cells changed, or why not.
   */
  setRules(rules: readonly TerrainRule[], label: string, repaint = false): void {
    const t = this.app.doc.terrain;
    if (!t) return;
    const { paintRules: _old, ...rest } = t;
    const set: TerrainData = rules.length ? { ...rest, paintRules: rules.map((r) => ({ ...r })) } : rest;
    const r = repaint ? applyTerrainRules(set) : { terrain: set, changed: 0, noRoom: [] as string[] };
    if (r.noRoom.length) return this.app.toast(`This terrain already uses ${MAX_GROUNDS} grounds: no room for ${this.groundName(r.noRoom[0]!)}`, true);
    if (JSON.stringify(r.terrain.paintRules ?? []) === JSON.stringify(t.paintRules ?? []) && !r.changed) {
      if (repaint) this.app.toast('The ground is already painted as the rules say');
      return;
    }
    this.setTerrain(label, r.terrain);
    if (repaint) this.app.toast(`${r.changed} cell${r.changed === 1 ? '' : 's'} repainted · Ctrl+Z undoes it`);
  }

  /** The rule list as last drawn (the pane is drawn again only when the rules, the theme or the grounds change). */
  private rulesShown = '';

  private syncRules(t: TerrainData): void {
    const rules = t.paintRules ?? [];
    const theme = terrainGroundTheme(t);
    const key = JSON.stringify([rules, theme.id, t.grounds ?? []]);
    if (key === this.rulesShown) return;
    this.rulesShown = key;
    const box = $('ed-tr-rules');
    rebuildKeepingEdit(box, () => this.buildRules(box, t, rules, theme));
  }

  private buildRules(box: HTMLElement, t: TerrainData, rules: TerrainRule[], theme: ReturnType<typeof terrainGroundTheme>): void {
    box.textContent = '';
    if (!rules.length) {
      const note = document.createElement('div');
      note.className = 'ed-note';
      note.textContent = 'No rules: the ground is painted by hand only.';
      box.append(note);
      return;
    }
    // The grounds a rule can paint: the base, the theme's own first, then the map's, then every other ground.
    const ids = [...new Set([...theme.grounds, ...(t.grounds ?? []), ...GROUND_MATERIALS])].filter((g) => g !== theme.base);
    const edit = (i: number, change: Partial<TerrainRule>, label = 'Auto-paint rule') => {
      const next = rules.map((r, j) => (j === i ? { ...r, ...change } : r));
      for (const r of next) for (const k of ['slope', 'height', 'plants'] as const) if (r[k] === undefined) delete r[k];
      this.setRules(next, label);
    };
    rules.forEach((rule, i) => {
      const row = document.createElement('div');
      row.className = 'ed-rule';
      row.dataset.rule = String(i);
      const top = document.createElement('div');
      top.className = 'ed-rule-ground';
      const ground = document.createElement('select');
      ground.title = `Rule ${i + 1}: the ground it paints`;
      ground.append(new Option(`Base (${coreMaterials.get(theme.base)?.displayName ?? theme.base})`, 'base'));
      for (const g of ids) ground.append(new Option(coreMaterials.get(g)?.displayName ?? g, g));
      ground.value = rule.ground;
      ground.addEventListener('change', () => edit(i, { ground: ground.value }));
      const btn = (text: string, title: string, off: boolean, fn: () => void) => {
        const b = document.createElement('button');
        b.textContent = text;
        b.title = title;
        b.disabled = off;
        b.addEventListener('click', fn);
        return b;
      };
      const swap = (a: number, b: number) => {
        const next = rules.slice();
        [next[a], next[b]] = [next[b]!, next[a]!];
        this.setRules(next, 'Order the auto-paint rules');
      };
      top.append(
        ground,
        btn('↑', 'Earlier: the first rule a cell fits paints it', i === 0, () => swap(i, i - 1)),
        btn('↓', 'Later', i === rules.length - 1, () => swap(i, i + 1)),
        btn('✕', 'Remove this rule (what it painted stays until the map is repainted)', false, () => this.setRules(rules.filter((_, j) => j !== i), 'Remove an auto-paint rule')),
      );
      const range = (name: 'slope' | 'height', label: string, title: string, lo: number, hi: number, step: number, whole: [number, number]) => {
        const l = document.createElement('label');
        l.title = title;
        const span = document.createElement('span');
        span.textContent = label;
        const mk = (k: 0 | 1) => {
          const input = document.createElement('input');
          input.type = 'number';
          input.min = String(lo);
          input.max = String(hi);
          input.step = String(step);
          input.placeholder = k ? 'most' : 'least';
          input.dataset.field = `${name}${k}`;
          if (rule[name]) input.value = String(rule[name]![k]);
          return input;
        };
        const a = mk(0), b = mk(1);
        const commit = () => {
          const blank = a.value.trim() === '' && b.value.trim() === '';
          const clamp = (v: string, d: number) => (v.trim() === '' || !Number.isFinite(Number(v)) ? d : Math.max(lo, Math.min(hi, Number(v))));
          const x = clamp(a.value, whole[0]), y = clamp(b.value, whole[1]);
          edit(i, { [name]: blank ? undefined : [Math.min(x, y), Math.max(x, y)] });
        };
        a.addEventListener('change', commit);
        b.addEventListener('change', commit);
        l.append(span, a, b);
        return l;
      };
      const plants = document.createElement('select');
      plants.title = 'The plants it sets with the ground';
      plants.dataset.field = 'plants';
      plants.append(new Option('Plants: as they are', ''));
      FOLIAGE_LEVELS.forEach((name, level) => plants.append(new Option(`Plants: ${name}`, String(level))));
      plants.value = rule.plants === undefined ? '' : String(rule.plants);
      plants.addEventListener('change', () => edit(i, { plants: plants.value === '' ? undefined : Number(plants.value) }));
      row.append(
        top,
        range('slope', 'Slope (°)', 'The slopes it paints, in degrees: 0 flat, 90 a wall. Blank: any slope', 0, 90, 1, [0, 90]),
        range('height', 'Height (m)', 'The heights it paints, in metres. Blank: any height', -50, 200, 0.5, [-50, 200]),
        plants,
      );
      (plants.style as CSSStyleDeclaration).gridColumn = '1 / -1';
      box.append(row);
    });
  }

  syncTerrainUi(): void {
    const t = this.app.doc.terrain;
    $('ed-tr-create').hidden = !!t;
    $('ed-tr-edit').hidden = !t;
    $('ed-tr-cover').hidden = !t;
    $('ed-tr-cover-none').hidden = !!t;
    // Before a terrain is made, its Ground theme follows the Structure theme's match until one is picked.
    const newGround = $<HTMLSelectElement>('ed-tr-new-ground');
    if (!t && !newGround.dataset.picked && newGround.options.length) newGround.value = matchingGroundTheme(this.app.doc.classicStructure.theme);
    if (t) {
      $<HTMLInputElement>('ed-tr-boundary').checked = t.boundary;
      $('ed-tr-size').textContent = `${((t.cols - 1) * t.spacing).toFixed(0)} × ${((t.rows - 1) * t.spacing).toFixed(0)} m · ${t.spacing} m grid`;
      const g = terrainGroundTheme(t);
      const text = `Ground theme: ${groundThemeLabel(g)}`;
      if ($('ed-tr-theme').textContent !== text) $('ed-tr-theme').textContent = text;
      const base = document.querySelector<HTMLElement>('#ed-tr-materials [data-ground="base"] .lbl');
      const baseText = `Base: ${coreMaterials.get(g.base)?.displayName ?? g.base}`;
      if (base && base.textContent !== baseText) base.textContent = baseText;
      this.syncRules(t);
    }
  }

  /** The trace image laid over the ground (owner, editor-only, never saved). */
  trace: TraceImage | null = null;

  setTrace(t: TraceImage | null): void {
    if (this.trace && this.trace.url !== t?.url) URL.revokeObjectURL(this.trace.url);
    this.trace = t;
    this.app.view.setTrace(t);
    const box = document.getElementById('ed-trace-place');
    if (box) box.hidden = !t;
  }

  buildTerrainPalette(): void {
    this.app.palettes.buildRealPlaceTools();
    const icons: Record<TerrainBrush, string> = {
      raise: '<path d="M6 46 Q28 6 50 46Z" fill="#8fbf5a"/><path d="M28 12v-6m-5 5l5-5 5 5" stroke="#ffd34d" stroke-width="3" fill="none"/>',
      lower: '<path d="M6 20 Q28 56 50 20V50H6Z" fill="#8a6a3f"/><path d="M28 8v10m-5-5l5 5 5-5" stroke="#ff7a4d" stroke-width="3" fill="none"/>',
      smooth: '<path d="M6 40 Q18 30 28 34 T50 32V50H6Z" fill="#8fbf5a"/><path d="M8 18 Q18 12 28 18 T48 18" stroke="#7fd8ff" stroke-width="3" fill="none"/>',
      flatten: '<path d="M6 36 L18 30 L38 30 L50 38V50H6Z" fill="#8fbf5a"/><path d="M12 22h32" stroke="#c7a6ff" stroke-width="3"/>',
      roughen: '<path d="M6 40 L12 32 L17 38 L23 26 L29 36 L35 28 L41 37 L50 30V50H6Z" fill="#7d8a5a"/>',
      paint: '<rect x="8" y="30" width="40" height="18" fill="#c9a36b"/><path d="M34 8l10 10-14 14-10-10z" fill="#dfe6ee"/><path d="M20 22l10 10-6 4-8-8z" fill="#8fbf5a"/>',
      foliage: '<rect x="6" y="40" width="44" height="10" fill="#8a6a3f"/><path d="M12 42 Q14 26 18 18 Q18 30 20 42Z M22 42 Q26 22 30 12 Q30 28 31 42Z M33 42 Q37 28 44 22 Q40 32 40 42Z" fill="#6fbf4a"/><circle cx="18" cy="16" r="3" fill="#ff6a8a"/>',
    };
    const brushes = $('ed-tr-brushes');
    for (const brush of TERRAIN_BRUSHES) {
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.dataset.tool = `terrain:${brush}`;
      const label = brush === 'paint' ? 'Ground paint' : `${brush[0]!.toUpperCase()}${brush.slice(1)}`;
      b.innerHTML = `<svg viewBox="0 0 56 56">${icons[brush]}</svg>${label}`;
      b.addEventListener('click', () => this.setTerrainBrush(brush));
      // (Ground paint and the grass brush are Cover's; the sculpt brushes Shape's.)
      (brush === 'paint' || brush === 'foliage' ? $('ed-tr-cover-brushes') : brushes).append(b);
      this.app.palette.register(b, { key: b.dataset.tool, name: `${label} terrain`, tags: 'terrain ground sculpt brush' });
    }
    // Ramp and Plateau (terrain T2): laid by a drag, beside the brushes.
    const shapes: Record<GroundShape, [string, string]> = {
      ramp: ['Ramp', '<path d="M6 48 L50 48 L50 18Z" fill="#8fbf5a"/><path d="M12 40 L42 20m-8 0h8v8" stroke="#ffd34d" stroke-width="3" fill="none"/>'],
      plateau: ['Plateau', '<path d="M4 48 L14 26 L42 26 L52 48Z" fill="#8a6a3f"/><path d="M14 26h28" stroke="#c7a6ff" stroke-width="4"/>'],
    };
    for (const shape of Object.keys(shapes) as GroundShape[]) {
      const b = document.createElement('button');
      b.className = 'tile-btn';
      b.dataset.tool = `terrain:${shape}`;
      b.title = shape === 'ramp' ? 'Ramp: press at the foot, drag to the top. A straight grade as wide as the brush, banked into the ground.' : 'Plateau: drag corner to corner. A level pad on bay lines at a storey level (or the height typed in "Flatten to"), banked into the ground: the site before the building.';
      b.innerHTML = `<svg viewBox="0 0 56 56">${shapes[shape][1]}</svg>${shapes[shape][0]}`;
      b.addEventListener('click', () => this.setShape(shape));
      brushes.append(b);
      this.app.palette.register(b, { key: b.dataset.tool, name: `${shapes[shape][0]} terrain`, tags: 'terrain ground sculpt ramp plateau slope pad' });
    }
    // Ground paint's list (painting Phase 4): every ground material, each drawn as itself (nothing is swapped for a
    // look-alike), and the base (cells back to following the Ground theme). The palette puts the Ground theme's first.
    const grounds = $('ed-tr-materials');
    const base = document.createElement('button');
    base.className = 'mat-btn ground-base';
    base.dataset.ground = 'base';
    base.title = 'Ground paint (Shift+B): back to the base, the Ground theme\'s ground (or Shift+drag with any ground). Base cells change with the Ground theme; painted ones stay';
    base.innerHTML = '<span class="ground-base-icon" aria-hidden="true">⟲</span><span class="lbl">Base</span>';
    base.addEventListener('click', () => {
      this.terrainMaterial = null;
      this.setTerrainBrush('paint');
    });
    grounds.append(base);
    for (const m of GROUND_MATERIALS) {
      const def = coreMaterials.get(m)!;
      const b = document.createElement('button');
      b.className = 'mat-btn';
      b.dataset.ground = m;
      b.title = `Ground paint (Shift+B): ${def.displayName}`;
      b.innerHTML = `<img alt="" src="${materialThumbnail(def)}"><span class="lbl">${def.displayName}</span>`;
      b.addEventListener('click', () => {
        this.terrainMaterial = m;
        this.setTerrainBrush('paint');
      });
      grounds.append(b);
      this.app.palette.register(b, { key: `ground:${m}`, name: `${def.displayName} ground`, tags: 'ground terrain paint material' });
    }
    const levels = $('ed-tr-foliage');
    FOLIAGE_LEVELS.forEach((label, level) => {
      const b = document.createElement('button');
      b.dataset.foliage = String(level);
      b.textContent = label;
      b.title = ['No plants', 'A few tufts of grass', 'Grass and the odd flower', 'Thick grass, flowers and shrubs', 'Long grass, flowers and bushes'][level]!;
      b.addEventListener('click', () => {
        this.foliageLevel = level;
        this.setTerrainBrush('foliage');
      });
      levels.append(b);
    });
    $('ed-tr-foliage-auto').addEventListener('click', () => {
      if (this.app.doc.terrain?.foliage.length) this.setTerrain('Plants follow the ground', { ...this.app.doc.terrain, foliage: [] });
    });
    $('ed-tr-new').addEventListener('click', () => {
      const size = Number($<HTMLSelectElement>('ed-tr-new-size').value);
      const ground = $<HTMLSelectElement>('ed-tr-new-ground').value;
      // Width and depth, when typed, make an oblong terrain (32-400 m each way); the grid widens past 320 m.
      const side = (id: string) => {
        const v = Number($<HTMLInputElement>(id).value);
        return $<HTMLInputElement>(id).value.trim() !== '' && Number.isFinite(v) ? Math.max(32, Math.min(400, v)) : size;
      };
      const width = side('ed-tr-new-w');
      const depth = side('ed-tr-new-d');
      // Just under ground-floor tiles, so the two never fight for the same pixels.
      this.setTerrain('Create terrain', { ...newTerrain(width, terrainSpacingFor(width, depth), [0, 0], ground, depth), baseY: -0.15, paintRules: starterTerrainRules(ground) });
    });
    // A new terrain's Ground theme: the Structure theme's match first (every cell starts as its base).
    const newGround = $<HTMLSelectElement>('ed-tr-new-ground');
    for (const g of groundThemes.all()) newGround.append(new Option(groundThemeLabel(g), g.id));
    newGround.addEventListener('change', () => (newGround.dataset.picked = '1'));
    newGround.value = matchingGroundTheme(this.app.doc.classicStructure.theme);
    $('ed-tr-remove').addEventListener('click', () => {
      // Undoable like every edit (Ctrl+Z), so no question first.
      this.setTerrain('Remove terrain', null);
      this.app.toast('Terrain removed · Ctrl+Z brings it back');
    });
    // The Ground theme is changed in one place, Map settings, through its warning.
    $('ed-tr-theme-set').addEventListener('click', () => this.app.topBar.openGroundTheme());
    $('ed-tr-grid').addEventListener('click', () =>
      openChangeGridDialog({
        doc: () => this.app.doc,
        shownFor: (t) => this.app.groundShownFor(t),
        apply: (label, cmd, moved) => {
          if (!this.app.run(label, cmd)) return;
          this.setTerrainBrush(this.terrainBrush);
          this.app.toast(`${label}${moved ? `; ${plural(moved, 'thing')} on the ground moved with it` : ''} · Ctrl+Z undoes it`);
        },
        root: $('editor'),
      }),
    );
    $('ed-tr-resize').addEventListener('click', () =>
      openResizeTerrainDialog({
        doc: () => this.app.doc,
        apply: (label, cmd, cut) => {
          if (!this.app.run(label, cmd)) return;
          this.setTerrainBrush(this.terrainBrush);
          this.app.toast(`${label}${cut ? `; ${plural(cut, 'thing')} on the cut-off ground went with it` : ''} · Ctrl+Z undoes it`);
        },
        root: $('editor'),
      }),
    );
    $('ed-tr-smooth-all').addEventListener('click', () => this.smoothAllTerrain(Number($<HTMLSelectElement>('ed-tr-smooth-all-amount').value), $<HTMLInputElement>('ed-tr-smooth-hold').checked));
    $('ed-tr-rule-add').addEventListener('click', () => {
      const t = this.app.doc.terrain;
      if (!t) return;
      const rules = t.paintRules ?? [];
      if (rules.length >= MAX_TERRAIN_RULES) return this.app.toast(`A terrain takes at most ${MAX_TERRAIN_RULES} auto-paint rules`, true);
      // A new rule starts as the starter's (steep slopes as rock), or, after it, as a ground for a height band the mapper sets.
      this.setRules(rules.length ? [...rules, { ground: starterTerrainRules(t.groundTheme)[0]!.ground, slope: [20, 35] }] : starterTerrainRules(t.groundTheme), 'Add an auto-paint rule');
    });
    $('ed-tr-rules-starter').addEventListener('click', () => {
      const t = this.app.doc.terrain;
      if (t) this.setRules(starterTerrainRules(t.groundTheme), 'Starter auto-paint rules', true);
    });
    $('ed-tr-repaint').addEventListener('click', () => {
      const t = this.app.doc.terrain;
      if (!t) return;
      if (!t.paintRules?.length) return this.app.toast('This terrain has no auto-paint rules yet: Add rule, or Starter set', true);
      this.setRules(t.paintRules, 'Repaint the map', true);
    });
    $<HTMLInputElement>('ed-tr-autopaint').addEventListener('change', (e) => (this.autoPaint = (e.target as HTMLInputElement).checked));
    $<HTMLInputElement>('ed-tr-boundary').addEventListener('change', (e) => {
      if (this.app.doc.terrain) this.setTerrain('Terrain boundary', { ...this.app.doc.terrain, boundary: (e.target as HTMLInputElement).checked });
    });
    for (const id of ['ed-tr-radius', 'ed-tr-cover-radius']) $<HTMLInputElement>(id).addEventListener('input', (e) => this.setBrushRadius(Number((e.target as HTMLInputElement).value)));
    // Cover's Water: standing water is placed as an object, a river drawn as a path.
    $('ed-cover-water').addEventListener('click', () => {
      this.app.topBar.setWorkspace('props');
      this.app.showPane('lights');
      document.querySelector('#ed-palette [data-tool^="scenario:water:"]')?.scrollIntoView({ block: 'center' });
    });
    $('ed-cover-river').addEventListener('click', () => {
      this.app.setTool({ kind: 'path' });
      this.app.paths.preset('river');
      this.app.showPane('paths');
    });
    $<HTMLInputElement>('ed-tr-strength').addEventListener('input', (e) => {
      this.brushStrength = Number((e.target as HTMLInputElement).value) / 100;
      $('ed-tr-strength-v').textContent = `${Math.round(this.brushStrength * 100)}%`;
    });
    $<HTMLInputElement>('ed-tr-falloff').addEventListener('input', (e) => this.setBrushFalloff(Number((e.target as HTMLInputElement).value) / 100));
    this.syncTerrainUi();
  }
}
