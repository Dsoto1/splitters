import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { Effect } from '@babylonjs/core/Materials/effect';
import { Vector4 } from '@babylonjs/core/Maths/math.vector';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import {
  AreaDraft,
  PLAY_RING_POINTS,
  areaOf,
  drawnAreaIssues,
  fitOutline,
  limitsOf,
  nearestRingSide,
  rectRing,
  ringBounds,
  savedArea,
  snapEdges,
  snapPoint,
  terrainHeightAt,
  withRingPoint,
  withRingPointAdded,
  withoutRingPoint,
  type AreaIssue,
  type ClosedArea,
  type EditCommand,
  type MapDocument,
  type PlayEdge,
  type PlayLimits,
  type PlayRing,
  type TerrainData,
  type Vec3,
  type WorldBox,
} from '@tiletrigger/shared';
import { button, numberInput, row, small } from './editorDom.ts';

/** What the tool needs from MapMaker. */
export interface PlayAreaHost {
  /** The map as drawn (set pieces expanded). */
  doc(): MapDocument;
  scene: Scene;
  ground(): TerrainData | null;
  /** The boxes drawn: what points snap to. */
  boxes(): readonly WorldBox[];
  /** The height of the level being edited. */
  floorY(): number;
  /** Plan view: everything is drawn over the map. */
  plan(): boolean;
  screen(p: Vec3): { x: number; y: number } | null;
  pointer(): { x: number; y: number } | null;
  /** Alt: a point stays where the pointer has it. */
  free(): boolean;
  toast(text: string, bad?: boolean): void;
  /** Take the tool up, or put it down. */
  use(on: boolean): void;
  run(label: string, cmd: EditCommand): void;
}

const GRAB_PX = 16;
const GRAB_M = 1;
/** How large a point shows (px), from any distance; never under half a metre. */
const BALL_PX = 13;
/**
 * How near the first point a click closes the line: on the ball itself (a hair past its edge), so a last corner can
 * stand close to the first with the whole map in view. A finger hides what it presses: the wider reach.
 */
const CLOSE_PX = BALL_PX / 2 + 1.5;
const CLOSE_M = 0.3;
/** The walls shown along the outline (m). */
const WALL_SHOWN = 8;
/** The shade outside is whole this far past the outline (m), and gone at the end of it. */
const SHADE_OUT = 160;
const CLOSED_HEIGHTS = { from: 0, to: 4 };

// One flat square per ring: the shader works out which side of the line a place is on, so a drag rebuilds nothing.
Effect.ShadersStore.ttPlayAreaVertexShader = `
precision highp float;
attribute vec3 position;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec2 vXZ;
void main(void) {
  vec4 w = world * vec4(position, 1.0);
  vXZ = w.xz;
  gl_Position = viewProjection * w;
}`;
Effect.ShadersStore.ttPlayAreaFragmentShader = `
precision highp float;
#define POINTS ${PLAY_RING_POINTS.max}
uniform vec4 ring[POINTS];
uniform vec4 look; // how many points, 1: the outside is shaded (0: the inside), the shade's alpha, the line's alpha
uniform vec4 tint;
varying vec2 vXZ;
void main(void) {
  int n = int(look.x + 0.5);
  bool inside = false;
  float near = 1e9;
  float bad = 0.0;
  for (int i = 0; i < POINTS; i++) {
    if (i >= n) break;
    vec4 a = ring[i];
    vec2 b = i + 1 < n ? ring[i + 1].xy : ring[0].xy;
    if ((a.y > vXZ.y) != (b.y > vXZ.y) && vXZ.x < (b.x - a.x) * (vXZ.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    vec2 d = b - a.xy;
    float t = clamp(dot(vXZ - a.xy, d) / max(dot(d, d), 1e-6), 0.0, 1.0);
    float off = distance(vXZ, a.xy + t * d);
    if (off < near) { near = off; bad = a.z; }
  }
  float px = max(length(fwidth(vXZ)), 1e-4);
  float line = (1.0 - smoothstep(1.2, 2.2, near / px)) * look.w;
  float shade = (look.y > 0.5) != inside ? look.z * (1.0 - smoothstep(${SHADE_OUT / 2}.0, ${SHADE_OUT}.0, near)) : 0.0;
  vec3 c = mix(look.y > 0.5 ? vec3(0.03, 0.05, 0.08) : tint.rgb, bad > 0.5 ? vec3(1.0, 0.2, 0.15) : tint.rgb, line);
  float a = max(shade, line);
  if (a < 0.01) discard;
  gl_FragColor = vec4(c, a);
}`;

const KIND_WORDS: Partial<Record<string, [string, string]>> = {
  spawn: ['start', 'starts'], flag: ['flag', 'flags'], pickup: ['pickup', 'pickups'], mount: ['vehicle', 'vehicles'], hill: ['hill', 'hills'], encounter: ['group of NPCs', 'groups of NPCs'], objective: ['objective', 'objectives'], sector: ['sector', 'sectors'], bombsite: ['bomb site', 'bomb sites'], hostage: ['hostage', 'hostages'], rescue: ['rescue zone', 'rescue zones'], prize: ['prize', 'prizes'],
};

/** Without the fields that say nothing (a map keeps none). */
const plain = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

interface RingDrawn {
  sheet: Mesh;
  mat: ShaderMaterial;
}

/**
 * (PLAYABLE-AREA; docs/design/2027-01-01-playable-area.md) MapMaker's outline of the playable area, as a trial: drawn
 * here with its own steps back, and put into the map with a button (one step of the map's own undo). Start from the map's rectangle, fit it round what is
 * built, or click it out; drag a point (it snaps to corners, edges and the half metre; Alt: no snap), press a side to
 * put a point in, right-click or Delete takes one out. Areas closed off inside it have a bottom and a top.
 */
export class PlayAreaTool {
  private draft: AreaDraft | null = null;
  private draftFor = '';
  /** The map's area when the drawing was last the same (JSON): a later undo in the map is followed while nothing more is drawn. */
  private base = '';
  /** The ring in hand: -1 the outline, else a closed area. */
  private target = -1;
  private selected = -1;
  /** Points clicked out so far of a new ring, for the outline (-1) or a new closed area. */
  private clicking: { closed: boolean; points: [number, number][] } | null = null;
  /** The pointer is on the first point: a click closes the line. */
  private closing = false;
  private drag: { index: number; ring: PlayRing } | null = null;
  private at: Vec3 | null = null;
  private hovered: { index: number; side: number } | null = null;
  private active = false;
  private issues: AreaIssue[] = [];
  private pane: HTMLElement | null = null;
  private edges: { from: unknown; of: Float64Array } = { from: null, of: new Float64Array() };
  private readonly rings: RingDrawn[] = [];
  private readonly balls: Mesh[] = [];
  private readonly sizes: number[] = [];
  private sizing: { remove(): void } | null = null;
  private walls: Mesh | null = null;
  private wallsOf = '';
  private mats: Record<'point' | 'other' | 'sel' | 'hover' | 'lost' | 'wall', StandardMaterial> | null = null;

  constructor(private readonly host: PlayAreaHost) {}

  get dragging(): boolean {
    return !!this.drag;
  }

  /** What is drawn, or null (the tests). */
  get area() {
    return this.draft?.now ?? null;
  }

  setActive(on: boolean): void {
    if (on === this.active) return;
    this.active = on;
    this.drag = null;
    this.clicking = null;
    this.hovered = null;
    if (on) this.ensure();
    // (However far off, a point is as large as the hand needs: sized before every picture while the tool is in hand.)
    this.sizing?.remove();
    this.sizing = on ? this.host.scene.onBeforeRenderObservable.add(() => this.sizeBalls()) : null;
    this.changed();
  }

  /** A drawing belongs to one map: another one opened starts its own. */
  private ensure(): AreaDraft {
    const doc = this.host.doc();
    const has = areaOf(doc);
    const saved = JSON.stringify(has);
    if (!this.draft || this.draftFor !== doc.metadata.id || (saved !== this.base && JSON.stringify(this.draft.now) === this.base)) {
      this.draft = new AreaDraft(has ?? { outline: fitOutline(doc) ?? [[-20, -20], [20, -20], [20, 20], [-20, 20]], closed: [] });
      this.draftFor = doc.metadata.id;
      this.target = this.selected = -1;
      this.base = saved;
    }
    return this.draft;
  }

  /** Whether the map plays by what is drawn. */
  private get inMap(): boolean {
    const doc = this.host.doc();
    return !!doc.playArea && !!this.draft && JSON.stringify(savedArea(doc, this.draft.now).playArea) === JSON.stringify(doc.playArea);
  }

  private put(after: PlayLimits, label: string): void {
    this.host.run(label, { kind: 'setPlayArea', before: limitsOf(this.host.doc()), after });
    // (The drawing is the map's now, to the centimetre: what the map has is shown from here on.)
    this.draft = null;
    this.changed();
  }

  private ring(): PlayRing {
    return this.drag?.ring ?? this.ensure().ring(this.target) ?? [];
  }

  /** After every change of the map. */
  refresh(): void {
    if (this.active) this.changed();
  }

  private changed(): void {
    if (this.active) this.check();
    this.draw();
    if (this.pane?.isConnected) this.renderPane(this.pane);
  }

  private check(): void {
    const now = this.ensure().now;
    const shown = this.drag ? this.ensure().withRing(this.target, this.drag.ring) : now;
    this.issues = drawnAreaIssues(this.host.doc(), shown);
  }

  // ---------------------------------------------------------------- the hand

  private spot(p: Vec3): [number, number] {
    if (this.host.free()) return [Math.round(p.x * 100) / 100, Math.round(p.z * 100) / 100];
    const boxes = this.host.boxes();
    if (this.edges.from !== boxes) this.edges = { from: boxes, of: snapEdges(boxes) };
    return snapPoint(this.edges.of, p.x, p.z).at;
  }

  private heightAt(x: number, z: number): number {
    const g = this.host.ground();
    return Math.max(this.host.floorY(), (g && terrainHeightAt(g, x, z)) ?? -Infinity);
  }

  private near(ring: PlayRing | [number, number][], p: Vec3, reach = GRAB_PX, metres = GRAB_M): number {
    const ptr = this.host.pointer();
    let best = -1;
    let least = Infinity;
    ring.forEach(([x, z], i) => {
      const at = ptr && this.host.screen({ x, y: this.heightAt(x, z), z });
      const px = at && ptr ? Math.hypot(at.x - ptr.x, at.y - ptr.y) : Infinity;
      const d = Math.min(px, (Math.hypot(x - p.x, z - p.z) / metres) * reach);
      if (d < reach && d < least) [least, best] = [d, i];
    });
    return best;
  }

  /** Whether a click here closes the line being clicked out. */
  private closes(p: Vec3, touch = false): boolean {
    const c = this.clicking;
    if (!c || c.points.length < PLAY_RING_POINTS.min) return false;
    return this.near([c.points[0]!], p, touch ? GRAB_PX : CLOSE_PX, touch ? GRAB_M : CLOSE_M) === 0;
  }

  /** The point or the side under the pointer. */
  private under(p: Vec3): { index: number; side: number } | null {
    const ring = this.ring();
    const index = this.near(ring, p);
    if (index >= 0) return { index, side: -1 };
    const side = nearestRingSide(ring, p.x, p.z);
    const ptr = this.host.pointer();
    const on = ptr && this.host.screen({ x: side.at[0], y: this.heightAt(side.at[0], side.at[1]), z: side.at[1] });
    const px = on && ptr ? Math.hypot(on.x - ptr.x, on.y - ptr.y) : Infinity;
    return px < GRAB_PX || side.d < GRAB_M / 2 ? { index: -1, side: side.index } : null;
  }

  hover(p: Vec3 | null): void {
    this.at = p;
    if (!this.active) return;
    if (this.drag) return this.pointerMove(p);
    const next = p && !this.clicking ? this.under(p) : null;
    this.closing = !!p && this.closes(p);
    if (!this.clicking && next?.index === this.hovered?.index && next?.side === this.hovered?.side) return;
    this.hovered = next;
    this.draw();
  }

  pointerDown(p: Vec3 | null, touch = false): void {
    if (!p) return;
    const draft = this.ensure();
    if (this.clicking) {
      const c = this.clicking;
      if (this.closes(p, touch)) return this.finishClicking();
      if (c.points.length >= PLAY_RING_POINTS.max) return this.host.toast(`An outline has at most ${PLAY_RING_POINTS.max} points: click the first one to close it`, true);
      c.points.push(this.spot(p));
      return this.changed();
    }
    const hit = this.under(p);
    if (!hit) {
      // Another ring's point or side: that one is taken in hand.
      for (let i = -1; i < draft.now.closed.length; i++) {
        if (i === this.target) continue;
        const kept = this.target;
        this.target = i;
        if (this.under(p)) {
          this.selected = -1;
          return this.changed();
        }
        this.target = kept;
      }
      this.selected = -1;
      return this.changed();
    }
    let ring = this.ring();
    let index = hit.index;
    if (index < 0) {
      if (ring.length >= PLAY_RING_POINTS.max) return this.host.toast(`It has all its ${PLAY_RING_POINTS.max} points: right-click one to take it out first`, true);
      ring = withRingPointAdded(ring, hit.side, this.spot(p));
      index = hit.side + 1;
    }
    this.selected = index;
    this.drag = { index, ring };
    this.changed();
  }

  pointerMove(p: Vec3 | null): void {
    const d = this.drag;
    if (!d || !p) return;
    const at = this.spot(p);
    const was = d.ring[d.index]!;
    if (was[0] === at[0] && was[1] === at[1]) return;
    d.ring = withRingPoint(d.ring, d.index, at);
    this.check();
    this.draw();
    const list = document.getElementById('ed-area-issues');
    if (list) this.fillIssues(list);
  }

  pointerUp(): void {
    const d = this.drag;
    if (!d) return;
    const draft = this.ensure();
    this.drag = null;
    const before = draft.ring(this.target);
    if (before && (before.length !== d.ring.length || before.some((q, i) => q[0] !== d.ring[i]![0] || q[1] !== d.ring[i]![1]))) draft.set(draft.withRing(this.target, d.ring));
    this.changed();
  }

  /** Right-click: the point under the pointer out, or the last one clicked. */
  erase(p: Vec3 | null): void {
    if (this.clicking) {
      this.clicking.points.pop();
      return this.changed();
    }
    const i = p ? this.near(this.ring(), p) : -1;
    if (i >= 0) this.remove(i);
  }

  deleteSelected(): boolean {
    if (this.selected < 0) return false;
    this.remove(this.selected);
    return true;
  }

  private remove(i: number): void {
    const draft = this.ensure();
    const rest = withoutRingPoint(this.ring(), i);
    if (!rest) return this.host.toast('A line round an area needs at least 3 points', true);
    draft.set(draft.withRing(this.target, rest));
    this.selected = -1;
    this.hovered = null;
    this.changed();
  }

  private finishClicking(): void {
    const c = this.clicking;
    const draft = this.ensure();
    this.clicking = null;
    if (!c || c.points.length < PLAY_RING_POINTS.min) return this.changed();
    if (c.closed) {
      const y = Math.round(this.host.floorY() * 10) / 10;
      draft.set({ ...draft.now, closed: [...draft.now.closed, { points: c.points, from: y + CLOSED_HEIGHTS.from, to: y + CLOSED_HEIGHTS.to }] });
      this.target = draft.now.closed.length - 1;
    } else {
      draft.set({ ...draft.now, outline: c.points });
      this.target = -1;
    }
    this.selected = -1;
    this.changed();
  }

  /** Esc: what is being clicked out is dropped first. */
  escape(): boolean {
    if (!this.active || !this.clicking) return false;
    this.clicking = null;
    this.changed();
    return true;
  }

  /** The outline's own steps back and forward, while its tool is in hand. */
  step(back: boolean): string {
    if (this.clicking) {
      if (back) this.clicking.points.pop();
      this.changed();
      return back ? 'Undo: last point' : 'Nothing to redo';
    }
    const draft = this.ensure();
    const done = back ? draft.undo() : draft.redo();
    this.selected = -1;
    if (!draft.ring(this.target)) this.target = -1;
    this.changed();
    return `${done ? '' : 'Nothing to '}${back ? 'undo' : 'redo'}${done ? ': playable area' : ' in the playable area'}`.replace(/^./, (c) => c.toUpperCase());
  }

  /** The line under the pointer's readout. */
  get note(): string {
    if (this.clicking && this.closing) return 'Click to close the line';
    if (this.clicking) return this.clicking.points.length >= PLAY_RING_POINTS.min ? 'Click the first point to close it · right-click takes the last one back' : 'Click the corners one after another · Esc drops it';
    const wrong = this.issues[0];
    if (this.drag) return wrong ? this.says(wrong) : 'Moving the point · Alt: no snap';
    if (this.hovered) return this.hovered.index >= 0 ? 'Drag to move this point · right-click takes it out' : 'Press and drag: a new point here';
    return wrong ? this.says(wrong) : 'The playable area';
  }

  // ---------------------------------------------------------------- the panel

  private says(i: AreaIssue): string {
    const which = (n: number) => (n < 0 ? 'The outline' : `Closed area ${n + 1}`);
    if (i.kind === 'height') return `${which(i.area)}: its top has to be at least 2 m over its bottom`;
    if (i.kind === 'outside') {
      const [one, many] = KIND_WORDS[i.what] ?? [i.what, `${i.what}s`];
      return `${i.ids.length} ${i.ids.length === 1 ? one : many} out of play`;
    }
    const p = i.problem;
    return `${which(i.area)} ${p.why === 'crossing' ? 'crosses itself (the red sides)' : p.why === 'short' ? 'has two points nearly on one spot' : p.why === 'points' ? `needs ${PLAY_RING_POINTS.min} to ${PLAY_RING_POINTS.max} points` : 'is too small to play in'}`;
  }

  /** Hard or soft, and for a hard one whether shots pass: the outline's and each closed area's. */
  private edgeChoice(of: { edge?: PlayEdge; shots?: 'stop' }, id: string, set: (patch: { edge?: PlayEdge; shots?: 'stop' }) => void): HTMLSelectElement {
    const s = document.createElement('select');
    s.id = id;
    for (const [v, label] of [['hard', 'Nobody gets past'], ['stop', 'Nobody, and no shots'], ['soft', 'Warned, then put back']] as const) s.append(new Option(label, v));
    s.value = of.edge === 'soft' ? 'soft' : of.shots ? 'stop' : 'hard';
    s.addEventListener('change', () => set(s.value === 'soft' ? { edge: 'soft', shots: undefined } : { edge: undefined, shots: s.value === 'stop' ? 'stop' : undefined }));
    return s;
  }

  /** In the Boundary panel (Map properties → Rules). */
  renderPane(el: HTMLElement): void {
    this.pane = el;
    el.replaceChildren();
    const act = (id: string, label: string, run: () => void) => {
      const b = button(label, run);
      b.id = id;
      el.append(b);
      return b;
    };
    act('ed-area-draw', this.active ? 'Done drawing' : 'Draw the playable area', () => this.host.use(!this.active));
    const doc = this.host.doc();
    if (doc.playArea) act('ed-area-clear', 'Back to the rectangle', () => this.put({ bounds: doc.bounds }, 'Playable area off'));
    if (!this.active) return void el.append(small(doc.playArea ? 'Matches on this map use the area you drew.' : 'Draw a playable area that follows the map instead of the rectangle, and close areas off inside it.'));
    const draft = this.ensure();
    if (this.clicking) {
      act('ed-area-close', 'Close the line', () => this.finishClicking());
      return void el.append(small(this.note));
    }
    act('ed-area-fit', 'Fit round the buildings', () => {
      const ring = fitOutline(doc);
      if (!ring) return this.host.toast('Build something first: the outline fits round it', true);
      draft.set({ ...draft.now, outline: ring });
      this.target = this.selected = -1;
      this.changed();
    });
    if (doc.bounds) act('ed-area-rect', 'The rectangle again', () => {
      draft.set({ ...draft.now, outline: rectRing(doc.bounds!) });
      this.target = this.selected = -1;
      this.changed();
    });
    act('ed-area-new', 'Click out a new outline', () => this.startClicking(false));
    act('ed-area-closed', 'Close off an area', () => this.startClicking(true));
    draft.now.closed.forEach((c, i) => {
      const set = (patch: Partial<ClosedArea>) => {
        draft.set({ ...draft.now, closed: draft.now.closed.map((q, n) => (n === i ? plain({ ...q, ...patch }) : q)) });
        this.changed();
      };
      const line = document.createElement('div');
      line.className = 'ed-cap-row';
      const out = button('Remove', () => {
        draft.set({ ...draft.now, closed: draft.now.closed.filter((_, n) => n !== i) });
        this.target = this.selected = -1;
        this.changed();
      });
      out.dataset.area = String(i);
      const from = numberInput(c.from, 0.5, (v) => set({ from: v }));
      const to = numberInput(c.to, 0.5, (v) => set({ to: v }));
      from.title = 'Closed from this height (m)';
      to.title = 'Up to this height (m): under and over it stays open';
      line.append(from, document.createTextNode(' to '), to, document.createTextNode(' m '), out);
      el.append(row(`Closed ${i + 1}`, line), row('At its edge', this.edgeChoice(c, `ed-area-edge-${i}`, set)));
    });
    el.append(row('At the outline', this.edgeChoice(draft.now, 'ed-area-edge', (patch) => {
      draft.set(plain({ ...draft.now, ...patch }));
      this.changed();
    })));
    const list = document.createElement('div');
    list.id = 'ed-area-issues';
    this.fillIssues(list);
    el.append(list);
    const save = act('ed-area-save', this.inMap ? 'In the map' : 'Use it in the map', () => this.put(savedArea(this.host.doc(), this.ensure().now), 'Playable area'));
    save.disabled = this.inMap || this.issues.some((i) => i.kind !== 'outside');
    if (!this.inMap) el.append(small(doc.playArea ? 'Not in the map yet: matches use the area as it was.' : 'Not in the map yet: matches use the rectangle.'));
  }

  private fillIssues(list: HTMLElement): void {
    list.replaceChildren();
    for (const i of this.issues) {
      const s = small(this.says(i));
      s.className = 'bad';
      s.style.display = 'block';
      list.append(s);
    }
    if (!this.issues.length) list.append(small(`Nothing of the match is left out. ${this.ensure().now.outline.length} points.`));
  }

  private startClicking(closed: boolean): void {
    this.clicking = { closed, points: [] };
    this.closing = false;
    this.selected = -1;
    this.changed();
  }

  // ---------------------------------------------------------------- what is drawn

  private draw(): void {
    const draft = this.draft;
    if (!this.active || !draft) {
      for (const r of this.rings) r.sheet.setEnabled(false);
      for (const b of this.balls) b.setEnabled(false);
      this.walls?.setEnabled(false);
      return;
    }
    const shown = this.drag ? draft.withRing(this.target, this.drag.ring) : draft.now;
    const all = [{ points: shown.outline, y: this.host.floorY() }, ...shown.closed.map((c) => ({ points: c.points, y: c.from }))];
    const group = this.host.plan() ? 1 : 0;
    all.forEach((r, i) => {
      const drawn = (this.rings[i] ??= this.sheet(i));
      const bad = new Set<number>();
      for (const q of this.issues) {
        if (q.kind !== 'line' || q.area !== i - 1) continue;
        if (q.problem.why === 'crossing') bad.add(q.problem.side).add(q.problem.other);
        if (q.problem.why === 'short') bad.add(q.problem.side);
      }
      const flat = new Array<number>(PLAY_RING_POINTS.max * 4).fill(0);
      r.points.slice(0, PLAY_RING_POINTS.max).forEach(([x, z], n) => {
        flat[n * 4] = x;
        flat[n * 4 + 1] = z;
        flat[n * 4 + 2] = bad.has(n) ? 1 : 0;
      });
      const mine = i - 1 === this.target && !this.clicking;
      drawn.mat.setArray4('ring', flat);
      drawn.mat.setVector4('look', new Vector4(Math.min(r.points.length, PLAY_RING_POINTS.max), i ? 0 : 1, i ? 0.34 : 0.62, mine ? 1 : 0.6));
      const { min, max } = ringBounds(r.points);
      const out = i ? 1 : SHADE_OUT;
      drawn.sheet.position.set((min[0] + max[0]) / 2, r.y + 0.06 + i * 0.002, (min[1] + max[1]) / 2);
      drawn.sheet.scaling.set(max[0] - min[0] + out * 2, 1, max[1] - min[1] + out * 2);
      drawn.sheet.renderingGroupId = group;
      drawn.sheet.setEnabled(true);
    });
    for (let i = all.length; i < this.rings.length; i++) this.rings[i]!.sheet.setEnabled(false);
    this.drawWalls(shown.outline, shown.closed);
    this.drawBalls(shown.outline, shown.closed);
  }

  private sheet(i: number): RingDrawn {
    const scene = this.host.scene;
    const sheet = new Mesh(`playArea${i}`, scene);
    const vd = new VertexData();
    vd.positions = [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5];
    vd.indices = [0, 1, 2, 0, 2, 3];
    vd.applyToMesh(sheet);
    const mat = new ShaderMaterial(`playAreaMat${i}`, scene, { vertex: 'ttPlayArea', fragment: 'ttPlayArea' }, { attributes: ['position'], uniforms: ['world', 'viewProjection', 'ring', 'look', 'tint'], needAlphaBlending: true });
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mat.setVector4('tint', i ? new Vector4(1, 0.35, 0.3, 1) : new Vector4(0.42, 0.94, 1, 1));
    sheet.material = mat;
    sheet.isPickable = false;
    sheet.alwaysSelectAsActiveMesh = true;
    return { sheet, mat };
  }

  private colours() {
    return (this.mats ??= (() => {
      const mat = (name: string, hex: string, alpha = 1) => {
        const m = new StandardMaterial(`playArea_${name}`, this.host.scene);
        m.diffuseColor = Color3.Black();
        m.specularColor = Color3.Black();
        m.emissiveColor = Color3.FromHexString(hex);
        m.disableLighting = true;
        m.alpha = alpha;
        m.backFaceCulling = alpha === 1;
        return m;
      };
      return { point: mat('point', '#6cf0ff'), other: mat('other', '#5b8f99'), sel: mat('sel', '#ffffff'), hover: mat('hover', '#fff27a'), lost: mat('lost', '#ff3b30'), wall: mat('wall', '#6cf0ff', 0.2) };
    })());
  }

  /** The unseen walls, shown see-through in the 3D view: the outline's, and the closed areas' between their heights. */
  private drawWalls(outline: PlayRing, closed: readonly ClosedArea[]): void {
    const as = this.host.plan() || this.clicking ? '' : JSON.stringify([outline, closed, this.host.floorY()]);
    if (!as) return void this.walls?.setEnabled(false);
    const mesh = (this.walls ??= (() => {
      const m = new Mesh('playAreaWalls', this.host.scene);
      m.material = this.colours().wall;
      m.isPickable = false;
      m.alwaysSelectAsActiveMesh = true;
      return m;
    })());
    mesh.setEnabled(true);
    if (as === this.wallsOf) return;
    this.wallsOf = as;
    const positions: number[] = [];
    const indices: number[] = [];
    const wall = (ring: PlayRing, low: (x: number, z: number) => number, high: (x: number, z: number) => number) =>
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length]!;
        const v = positions.length / 3;
        positions.push(ax, low(ax, az), az, bx, low(bx, bz), bz, bx, high(bx, bz), bz, ax, high(ax, az), az);
        indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
      });
    const floor = this.host.floorY();
    wall(outline, (x, z) => Math.min(floor, this.heightAt(x, z)), (x, z) => this.heightAt(x, z) + WALL_SHOWN);
    for (const c of closed) wall(c.points, () => c.from, () => c.to);
    const vd = new VertexData();
    vd.positions = positions;
    vd.indices = indices;
    vd.applyToMesh(mesh, true);
  }

  private sizeBalls(): void {
    this.balls.forEach((b, i) => {
      if (!b.isEnabled()) return;
      const { x, y, z } = b.position;
      const at = this.host.screen({ x, y, z });
      const by = this.host.screen({ x: x + 1, y, z });
      const beside = this.host.screen({ x, y, z: z + 1 });
      const px = at && by && beside ? Math.max(Math.hypot(by.x - at.x, by.y - at.y), Math.hypot(beside.x - at.x, beside.y - at.y)) : 0;
      b.scaling.setAll((this.sizes[i] ?? 1) * Math.max(0.5, px > 0.01 ? BALL_PX / px : 1));
    });
  }

  private drawBalls(outline: PlayRing, closed: readonly ClosedArea[]): void {
    const m = this.colours();
    let n = 0;
    const ball = (x: number, y: number, z: number, size: number, mat: StandardMaterial) => {
      const b = (this.balls[n++] ??= (() => {
        const s = CreateSphere('playAreaPoint', { diameter: 1, segments: 8 }, this.host.scene);
        s.isPickable = false;
        s.renderingGroupId = 1;
        return s;
      })());
      b.position.set(x, y, z);
      this.sizes[n - 1] = size;
      if (b.material !== mat) b.material = mat;
      b.setEnabled(true);
    };
    if (this.clicking) this.clicking.points.forEach(([x, z], i) => ball(x, this.heightAt(x, z) + 0.3, z, !i && this.closing ? 1.5 : 1, i ? m.point : m.hover));
    else
      [outline, ...closed.map((c) => c.points)].forEach((ring, r) => {
        const mine = r - 1 === this.target;
        ring.forEach(([x, z], i) => {
          const y = r ? closed[r - 1]!.from : this.heightAt(x, z);
          const hot = mine && this.hovered?.index === i;
          const sel = mine && this.selected === i;
          ball(x, y + 0.3, z, mine ? (hot || sel ? 1.25 : 1) : 0.6, hot ? m.hover : sel ? m.sel : mine ? m.point : m.other);
        });
      });
    // What the match would lose, where it stands.
    const lost = new Set(this.issues.flatMap((i) => (i.kind === 'outside' ? i.ids : [])));
    if (lost.size) for (const e of this.host.doc().entities) if (lost.has(e.id)) ball(e.position[0], e.position[1] + 1.2, e.position[2], 1.1, m.lost);
    for (let i = n; i < this.balls.length; i++) this.balls[i]!.setEnabled(false);
  }
}
