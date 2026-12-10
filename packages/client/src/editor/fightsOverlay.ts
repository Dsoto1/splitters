import { Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateLineSystem } from '@babylonjs/core/Meshes/Builders/linesBuilder';
import type { LinesMesh } from '@babylonjs/core/Meshes/linesMesh';
import {
  BAND_GUNS,
  EXPOSED_SHARE,
  FIGHT_BANDS,
  bandCounts,
  bandWords,
  buildingArea,
  baysOf,
  coverWords,
  inBays,
  levelSpan,
  lineWords,
  longestFrom,
  mapBayAt,
  type BuildingData,
  type FightBand,
  type MapDocument,
  type SetPiecePlacement,
  type Vec3,
} from '@tiletrigger/shared';
import type { FightsResult } from '@tiletrigger/shared/match';
import type { EditorApp } from './editorApp.ts';
import { row, text } from './editorDom.ts';
import type { FromMapTest, ToMapTest } from './mapTestWorkerCore.ts';

/**
 * View → Fights (MapMaker 2d, "Fights on the grid": docs/MAPMAKER_SHELL.md "MapMaker 2d"; docs/EXPERIENCE_REVIEW.md
 * 7.1): in any workspace, the map's long lines of sight measured in bays and coloured by the range band they suit
 * (from the weapon table: shared editor/fights.ts), the heights of its low cover, and how much of the map sees each
 * spawn; and the fight lines on the wall, building and spawn cards. Bot test's sightline and exposure checks run on the
 * map as it stands, without a bot match.
 *
 * Off the edit path: the measuring runs in a worker of its own (mapTestWorkerCore.ts `fights`) on the navmesh the
 * map's navigation check already built after the edit (mapChecks.ts `prebuilt`), and only once that check has
 * answered; an edit costs the page nothing more. Editor-only (every mesh's name starts `edMapTest`, so photo mode and
 * the card shot leave it out), never in play. Steady colours and labels, nothing blinks (docs/LOOK.md, "Reduce
 * flashing").
 */

/** The bands' colours (none of them the exposed spawn's red). */
const BAND_COLOR: Record<FightBand, [number, number, number]> = {
  close: [0.25, 0.88, 0.69],
  mid: [1, 0.78, 0.25],
  long: [1, 0.42, 0.84],
};
const COVER_COLOR = { crouched: [0.38, 0.78, 1], prone: [0.73, 0.64, 1] } as const;
/** Bay counts labelled on the longest lines of each band, and cover heights labelled (spread out), at most. */
const LINE_LABELS = 6;
const COVER_LABELS = 24;
/**
 * (Owner, 2026-12-10, "2b") A map with more spawns than this is a big one: its spawns' labels and lines hide until
 * the camera comes close (a bay at the spawn at least SPAWN_ZOOM_BAY_PX across on screen: its label shows) or the
 * spawn is selected (its label and its longest lines always show). Up to it, every spawn shows, as before.
 */
export const SPAWNS_ALL_SHOWN = 16;
export const SPAWN_ZOOM_BAY_PX = 40;
/** How often a new navigation check (a new edit's) is looked for (ms). */
const POLL_MS = 1000;

const hex = ([r, g, b]: readonly number[]) => `rgb(${Math.round(r! * 255)}, ${Math.round(g! * 255)}, ${Math.round(b! * 255)})`;

export class FightsOverlay {
  on = false;
  /** The last measurement and the document it is of. */
  result: FightsResult | null = null;
  resultDoc: MapDocument | null = null;
  /** Measurements made (the e2e flow reads it). */
  runs = 0;
  private worker: Worker | null = null;
  private token = 0;
  private busy = false;
  private asked: MapDocument | null = null;
  private seenDoc: MapDocument | null = null;
  private timer: number | undefined;
  private lines?: LinesMesh;
  /** The spawns' lines, a mesh of their own (on a big map only the selected spawn's: drawn again as it changes). */
  private spawnLines?: LinesMesh;
  private spawnLinesFor = '';
  private labels: { el: HTMLElement; at: Vec3; size?: [number, number]; spawn?: string }[] = [];
  private legend: HTMLElement | null = null;
  private failed: string | null = null;

  constructor(private readonly app: EditorApp) {}

  setOn(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    clearInterval(this.timer);
    this.timer = undefined;
    if (!on) {
      this.clear();
      this.legend?.remove();
      this.legend = null;
      // Its worker goes with it (the physics of a big map is memory).
      this.worker?.terminate();
      this.worker = null;
      this.busy = false;
      this.asked = null;
      this.result = null;
      this.resultDoc = null;
      this.refreshRows();
      return;
    }
    this.showLegend();
    this.poll();
    this.timer = window.setInterval(() => this.poll(), POLL_MS);
    this.refreshRows();
  }

  /** The document to measure: the one the navigation check last built a navmesh of, with that navmesh. */
  private source(): { doc: MapDocument; prebuilt: FightsSource } | null {
    const c = this.app.checks;
    if (c.prebuilt && c.prebuiltDoc) return { doc: c.prebuiltDoc, prebuilt: c.prebuilt };
    // No navmesh from the check (its navigation check off, or none yet): the map as it is once edits pause a moment.
    const doc = this.app.doc;
    const settled = this.seenDoc === doc;
    this.seenDoc = doc;
    return settled ? { doc, prebuilt: null } : null;
  }

  private poll(): void {
    if (!this.on || this.busy) return;
    const s = this.source();
    if (!s || s.doc === this.asked) return;
    this.measure(s.doc, s.prebuilt);
  }

  private measure(doc: MapDocument, prebuilt: FightsSource): void {
    let w = this.worker;
    if (!w) {
      try {
        w = this.worker = new Worker(new URL('./mapTestWorker.ts', import.meta.url), { type: 'module', name: 'fights' });
      } catch {
        this.failed = 'no worker here';
        this.showLegend();
        return;
      }
      w.onmessage = (e: MessageEvent<FromMapTest>) => this.answer(e.data);
      w.onerror = (e) => this.answer({ k: 'fightsFailed', token: this.token, error: e.message || 'the worker failed' });
    }
    this.busy = true;
    this.asked = doc;
    const token = ++this.token;
    this.showLegend();
    w.postMessage({ k: 'fights', doc, prebuilt, token } satisfies ToMapTest);
  }

  private answer(m: FromMapTest): void {
    if ((m.k !== 'fights' && m.k !== 'fightsFailed' && m.k !== 'failed') || !this.on) return;
    if (m.k !== 'failed' && m.token !== this.token) return;
    this.busy = false;
    if (m.k === 'fights') {
      this.failed = null;
      this.result = m.result;
      this.resultDoc = this.asked;
      this.runs++;
      this.draw();
      this.refreshRows();
    } else {
      this.failed = m.error;
    }
    this.showLegend();
    // An edit while it measured: the next poll takes it.
  }

  private clear(): void {
    this.lines?.dispose();
    this.lines = undefined;
    this.spawnLines?.dispose();
    this.spawnLines = undefined;
    this.spawnLinesFor = '';
    for (const l of this.labels) l.el.remove();
    this.labels = [];
  }

  private label(cls: string, at: Vec3, html: [string, string], title: string): void {
    const el = document.createElement('div');
    el.className = `ed-fight-label ${cls}`;
    const b = document.createElement('b');
    b.textContent = html[0];
    el.append(b);
    if (html[1]) {
      const s = document.createElement('span');
      s.textContent = html[1];
      el.append(s);
    }
    el.title = title;
    document.getElementById('editor')!.append(el);
    this.labels.push({ el, at });
  }

  /** Lines (by band), cover (a cap along its top and a tick down to the floor) and the labels. */
  private draw(): void {
    this.clear();
    const r = this.result;
    if (!r) return;
    const ls: Vector3[][] = [];
    const cs: Color4[][] = [];
    const v = (p: Vec3) => new Vector3(p.x, p.y, p.z);
    for (const l of r.lines) {
      const [cr, cg, cb] = BAND_COLOR[l.band];
      const c = new Color4(cr, cg, cb, 0.9);
      ls.push([v(l.a), v(l.b)]);
      cs.push([c, c]);
    }
    for (const c of r.cover) {
      const [cr, cg, cb] = COVER_COLOR[c.hides];
      const col = new Color4(cr, cg, cb, 0.95);
      // Across the cover's face, half a metre each way, at its top; and down to the floor in its middle.
      const ax = -c.dir.z * 0.5;
      const az = c.dir.x * 0.5;
      ls.push([v({ x: c.at.x - ax, y: c.at.y + 0.04, z: c.at.z - az }), v({ x: c.at.x + ax, y: c.at.y + 0.04, z: c.at.z + az })]);
      cs.push([col, col]);
      ls.push([v({ x: c.at.x, y: c.at.y + 0.04, z: c.at.z }), v({ x: c.at.x, y: c.at.y - c.height, z: c.at.z })]);
      cs.push([col, col]);
    }
    if (ls.length) {
      this.lines = CreateLineSystem('edMapTest_fights', { lines: ls, colors: cs, useVertexAlpha: true }, this.app.view.scene);
      this.lines.isPickable = false;
      this.lines.renderingGroupId = 1;
    }
    for (const s of r.spawns) {
      const exposed = s.share >= EXPOSED_SHARE;
      this.label(`spawn${exposed ? ' exposed' : ''}`, { x: s.pos.x, y: s.pos.y + 2.2, z: s.pos.z }, [`${Math.round(s.share * 100)}%`, s.seenFrom ? `seen to ${baysOf(s.farthest)} bays` : 'unseen'], `Spawn: seen from ${s.seenFrom} of ${s.of} places on the map (${Math.round(s.share * 100)}%), up to ${baysOf(s.farthest)} bays away${exposed ? ': exposed, give it cover' : ''}`);
      const l = this.labels[this.labels.length - 1]!;
      l.el.dataset.spawn = s.id;
      l.spawn = s.id;
    }
    // The longest lines of each band say their length in bays, by their middle.
    for (const band of FIGHT_BANDS) {
      for (const l of r.lines.filter((x) => x.band === band).slice(0, LINE_LABELS)) {
        const mid = { x: (l.a.x + l.b.x) / 2, y: (l.a.y + l.b.y) / 2 + 0.3, z: (l.a.z + l.b.z) / 2 };
        this.label(`band-${band}`, mid, [`${l.bays} bays`, ''], `A line of sight of ${lineWords(l.length, r.bands)}: ${Math.round(l.length)} m`);
      }
    }
    // Cover heights, spread out: one label in each 8 m square.
    const seen = new Set<string>();
    let n = 0;
    for (const c of r.cover) {
      if (n >= COVER_LABELS) break;
      const k = `${Math.floor(c.at.x / 8)},${Math.floor(c.at.z / 8)},${Math.floor(c.at.y / 3)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      n++;
      this.label(`cover cover-${c.hides}`, { x: c.at.x, y: c.at.y + 0.35, z: c.at.z }, [`${c.height.toFixed(1)} m`, ''], `Low cover ${coverWords(c)}`);
    }
    this.drawSpawnLines();
    this.frame();
  }

  /** A big map (more than SPAWNS_ALL_SHOWN spawns measured): its spawns show only up close or selected. */
  bigMap(): boolean {
    return (this.result?.spawns.length ?? 0) > SPAWNS_ALL_SHOWN;
  }

  /** The spawns selected now. */
  private selectedSpawns(): Set<string> {
    return new Set(this.app.selection.entities);
  }

  /** The spawns' longest lines: every spawn's, or on a big map the selected spawn's (drawn again when that changes). */
  private drawSpawnLines(): void {
    const r = this.result;
    if (!r) return;
    const big = this.bigMap();
    const sel = big ? this.selectedSpawns() : null;
    const spawns = sel ? r.spawns.filter((s) => sel.has(s.id)) : r.spawns;
    const key = sel ? `sel:${spawns.map((s) => s.id).join(',')}` : 'all';
    if (key === this.spawnLinesFor && (this.spawnLines || !spawns.length)) return;
    this.spawnLinesFor = key;
    this.spawnLines?.dispose();
    this.spawnLines = undefined;
    const ls: Vector3[][] = [];
    const cs: Color4[][] = [];
    for (const s of spawns) {
      // (A selected one's at full strength, so they read among the map's lines.)
      const col = s.share >= EXPOSED_SHARE ? new Color4(1, 0.35, 0.3, sel ? 1 : 0.9) : new Color4(0.92, 0.94, 1, sel ? 1 : 0.55);
      for (const [a, b] of s.lines) {
        ls.push([new Vector3(a.x, a.y, a.z), new Vector3(b.x, b.y, b.z)]);
        cs.push([col, col]);
      }
    }
    if (!ls.length) return;
    this.spawnLines = CreateLineSystem('edMapTest_fightsSpawns', { lines: ls, colors: cs, useVertexAlpha: true }, this.app.view.scene);
    this.spawnLines.isPickable = false;
    this.spawnLines.renderingGroupId = 1;
  }

  /** Spawns whose label and lines are on show now (for tests): on a big map, the selected one and those up close. */
  shownSpawns(): { big: boolean; labels: string[]; lines: string[] } {
    const r = this.result;
    const labels = this.labels.filter((l) => l.spawn && !l.el.hidden).map((l) => l.spawn!);
    const lines = !r || !this.spawnLines ? [] : this.spawnLinesFor === 'all' ? r.spawns.map((s) => s.id) : this.spawnLinesFor.slice(4).split(',').filter(Boolean);
    return { big: this.bigMap(), labels, lines };
  }

  /** The key, steady in the view's corner: the three bands with their guns, the cover colours, what it is doing. */
  private showLegend(): void {
    if (!this.on) return;
    if (!this.legend) {
      this.legend = document.createElement('div');
      this.legend.id = 'ed-fights-legend';
      document.getElementById('editor')!.append(this.legend);
    }
    const r = this.result;
    const lg = this.legend;
    lg.replaceChildren();
    const h = document.createElement('b');
    h.textContent = 'Fights';
    lg.append(h);
    const bands = r?.bands;
    const counts = r ? bandCounts(r.lines) : null;
    for (const band of FIGHT_BANDS) {
      const d = document.createElement('div');
      d.className = `ed-fights-key band-${band}`;
      d.dataset.band = band;
      const sw = document.createElement('i');
      sw.style.background = hex(BAND_COLOR[band]);
      d.append(sw, document.createTextNode(`${bands ? bandWords(band, bands) : `${band}: ${BAND_GUNS[band]}`}${counts ? ` · ${counts[band]}` : ''}`));
      lg.append(d);
    }
    for (const hides of ['crouched', 'prone'] as const) {
      const d = document.createElement('div');
      d.className = 'ed-fights-key';
      const sw = document.createElement('i');
      sw.style.background = hex(COVER_COLOR[hides]);
      d.append(sw, document.createTextNode(hides === 'crouched' ? 'low cover: crouch behind it' : 'lower cover: lie down behind it'));
      lg.append(d);
    }
    {
      const d = document.createElement('div');
      d.className = 'ed-fights-key';
      const sw = document.createElement('i');
      sw.style.background = 'linear-gradient(90deg, rgb(235, 240, 255) 50%, rgb(255, 89, 77) 50%)';
      d.append(sw, document.createTextNode("a spawn's longest lines of sight (red: exposed)"));
      lg.append(d);
      if (r && r.spawns.length > SPAWNS_ALL_SHOWN) {
        const n = document.createElement('div');
        n.id = 'ed-fights-spawns-note';
        n.className = 'ed-fights-status';
        n.textContent = `${r.spawns.length} spawns: select one, or come closer, to see its exposure`;
        lg.append(n);
      }
    }
    const st = document.createElement('div');
    st.id = 'ed-fights-status';
    st.className = 'ed-fights-status';
    st.textContent = this.failed
      ? `Could not measure: ${this.failed}`
      : this.busy || !r
        ? 'Measuring the map as it stands…'
        : `${r.lines.length} lines from ${r.places} places · ${r.cover.length} low cover · ${r.spawns.length} spawn${r.spawns.length === 1 ? '' : 's'} · ${r.ms} ms in the background${this.resultDoc !== this.app.doc ? ' · the last edit is measured once its checks are done' : ''}`;
    lg.append(st);
  }

  /** Keep the labels on their places as the camera moves (only over the open view), and the status current. */
  frame(): void {
    if (!this.on) return;
    if (this.legend && this.result && !this.busy) {
      const st = this.legend.querySelector('#ed-fights-status');
      const stale = this.resultDoc !== this.app.doc;
      if (st && st.textContent!.includes('measured once') !== stale) this.showLegend();
    }
    const root = document.getElementById('editor')!;
    const o = root.getBoundingClientRect();
    const edge = (id: string, side: 'left' | 'right' | 'bottom', fallback: number) => {
      const el = document.getElementById(id);
      if (!el || el.hidden || !el.offsetParent) return fallback;
      const r = el.getBoundingClientRect();
      return side === 'bottom' ? r.bottom - o.top : r[side] - o.left;
    };
    const minX = edge('ed-palette', 'right', 0);
    const maxX = edge('ed-right', 'left', o.width);
    const minY = edge('ed-top', 'bottom', 0);
    const maxY = o.height - 36;
    // The key: the view's top right, under the tool hint (clear of the level strip and Plan view's bar at the bottom).
    if (this.legend) {
      const top = Math.max(minY, edge('ed-toolhint', 'bottom', minY)) + 8;
      const left = Math.max(minX + 8, maxX - 8 - this.legend.offsetWidth);
      const at = `${Math.round(left)}px,${Math.round(top)}px`;
      if (this.legend.dataset.at !== at) {
        this.legend.dataset.at = at;
        this.legend.style.left = `${Math.round(left)}px`;
        this.legend.style.top = `${Math.round(top)}px`;
      }
    }
    if (this.result && this.bigMap()) this.drawSpawnLines();
    if (!this.labels.length) return;
    // Not over the tool bar, its hint, the level strip, Plan view's bar or the key; and not over one another: the
    // labels go in order (spawns first, then the lines' bays, then cover) and one that would cover a shown one hides.
    const avoid: { l: number; t: number; r: number; b: number }[] = [];
    for (const id of ['ed-toolbar', 'ed-toolhint', 'ed-levels', 'ed-plan-bar', 'ed-fights-legend']) {
      const el = document.getElementById(id);
      // (getClientRects, not offsetParent: a fixed bar has no offsetParent.)
      if (!el || el.hidden || !el.getClientRects().length) continue;
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      avoid.push({ l: r.left - o.left - 4, t: r.top - o.top - 4, r: r.right - o.left + 4, b: r.bottom - o.top + 4 });
    }
    // Nor over a problem pin on show (MapMaker 2a): the pins come first.
    for (const el of document.querySelectorAll<HTMLElement>('#ed-problem-pins:not([hidden]) .ed-problem-pin:not([hidden])')) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) avoid.push({ l: r.left - o.left - 2, t: r.top - o.top - 2, r: r.right - o.left + 2, b: r.bottom - o.top + 2 });
    }
    const hit = (a: { l: number; t: number; r: number; b: number }) => avoid.some((q) => a.l < q.r && a.r > q.l && a.t < q.b && a.b > q.t);
    // A big map's spawns: the selected one first (always shown where the view has room), the rest only up close.
    const big = this.bigMap();
    const sel = big ? this.selectedSpawns() : null;
    const order = sel?.size ? [...this.labels.filter((l) => l.spawn && sel.has(l.spawn)), ...this.labels.filter((l) => !l.spawn || !sel.has(l.spawn))] : this.labels;
    for (const l of order) {
      const p = this.app.view.projectInView(l.at);
      let s = p && p.x > minX + 24 && p.x < maxX - 24 && p.y > minY + 30 && p.y < maxY ? p : null;
      if (s && sel && l.spawn && !sel.has(l.spawn)) {
        // Up close: a bay at the spawn spans SPAWN_ZOOM_BAY_PX on screen (across the view, so any camera turn reads alike).
        const q = this.app.view.projectInView({ x: l.at.x + 4 * Math.cos(this.app.view.yaw), y: l.at.y, z: l.at.z - 4 * Math.sin(this.app.view.yaw) });
        if (!q || Math.hypot(q.x - s.x, q.y - s.y) < SPAWN_ZOOM_BAY_PX) s = null;
      }
      if (!s) {
        l.el.hidden = true;
        continue;
      }
      if (!l.size) {
        l.el.hidden = false;
        l.size = [l.el.offsetWidth, l.el.offsetHeight];
      }
      const [w, h] = l.size;
      let box = { l: s.x - w / 2, t: s.y - h, r: s.x + w / 2, b: s.y };
      // The selected spawn's label always shows: over what is in its way (a problem pin, another label), it goes up.
      if (sel && l.spawn && sel.has(l.spawn)) {
        for (let k = 1; k <= 6 && hit(box) && box.t - h - 4 > minY + 4; k++) box = { ...box, t: box.t - h - 4, b: box.b - h - 4 };
        s = { x: s.x, y: box.b };
      }
      const shown = !hit(box);
      l.el.hidden = !shown;
      if (!shown) continue;
      avoid.push(box);
      l.el.style.transform = `translate(${Math.round(s.x)}px, ${Math.round(s.y)}px) translate(-50%, -100%)`;
    }
  }

  // ---- The cards' fight lines ----------------------------------------------------------------------------------

  /** The cards' rows on show, each with how to say it again: brought up to date in place when a measurement lands (no redraw of the card, so a field being typed in keeps its place). */
  private rows: { el: HTMLElement; words: () => string }[] = [];

  private refreshRows(): void {
    this.rows = this.rows.filter((r) => r.el.isConnected);
    for (const r of this.rows) r.el.textContent = r.words();
  }

  private cardRow(id: string, words: () => string): HTMLElement {
    const t = text(words());
    t.id = id;
    this.rows = this.rows.filter((r) => r.el.isConnected);
    this.rows.push({ el: t, words });
    return row('In a fight', t);
  }

  /** A card's "In a fight" row: the longest line from these bays (map bays) between two heights, or what to do. */
  private lineRow(id: string, what: string, bays: ReadonlySet<string>, lowY: number, highY: number): HTMLElement {
    return this.cardRow(id, () => {
      const r = this.result;
      if (!this.on) return 'View → Fights measures its lines of sight';
      if (!r) return 'measuring…';
      const best = longestFrom(r.reach, inBays(bays, lowY, highY));
      return best ? `longest line ${what}: ${lineWords(best.length, r.bands)}` : `no line of sight ${what} measured`;
    });
  }

  /**
   * The building card's: its longest line inside (both ends in it: the review's "longest line inside") and its
   * longest line from inside out (through its openings).
   */
  buildingRow(placement: SetPiecePlacement, b: BuildingData): HTMLElement {
    const area = buildingArea(placement, b, this.app.doc.classicStructure.levelHeight);
    return this.cardRow('ed-bld-fight', () => {
      const r = this.result;
      if (!this.on) return 'View → Fights measures its lines of sight';
      if (!r) return 'measuring…';
      const inner = r.inside[placement.id];
      const out = longestFrom(r.reach, inBays(area.bays, area.low, area.high));
      const first = inner === undefined ? 'its line inside is measured once its checks are done' : inner ? `longest line inside: ${lineWords(inner.length, r.bands)}` : 'no line of sight inside a bay long';
      return `${first}${out ? ` · from inside out: ${lineWords(out.length, r.bands)}` : ''}`;
    });
  }

  /** The wall card's: the longest line from the bays on either side of it (its middle, metres), on its storey. */
  wallRow(mx: number, mz: number, side: 'N' | 'S' | 'E' | 'W', level: number): HTMLElement {
    const [nx, nz] = side === 'N' || side === 'S' ? [0, 1] : [1, 0];
    const bays = new Set<string>();
    for (const k of [-1, 1]) {
      const [bx, by] = mapBayAt(mx + nx * k, mz + nz * k);
      bays.add(`${bx},${by}`);
    }
    const [low, high] = levelSpan(level, level, this.app.doc.classicStructure.levelHeight);
    return this.lineRow('ed-wall-fight', 'from its two bays', bays, low, high);
  }

  /** The spawn's card: how much of the map sees it, from how far (spawn exposure, as Bot test said only after a run). */
  spawnRow(id: string): HTMLElement {
    return this.cardRow('ed-spawn-fight', () => {
      const r = this.result;
      if (!this.on) return 'View → Fights measures how much of the map sees it';
      if (!r) return 'measuring…';
      const s = r.spawns.find((x) => x.id === id);
      if (!s) return 'not measured yet (the last edit is measured once its checks are done)';
      if (!s.seenFrom) return 'nowhere on the map sees it';
      return `${Math.round(s.share * 100)}% of the map sees it, from ${baysOf(s.nearest)} to ${baysOf(s.farthest)} bays away${s.share >= EXPOSED_SHARE ? ': exposed, give it cover' : ''}`;
    });
  }
}

type FightsSource = Extract<ToMapTest, { k: 'fights' }>['prebuilt'];
