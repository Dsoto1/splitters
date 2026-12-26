import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { THROWABLE_DEFS, type Vec3 } from '@tiletrigger/shared';
import { cloudReady } from './cloudShadows.ts';
import { reduceFlashing } from './reduceFlashing.ts';

/**
 * The Rewind Mine's moving parts and moments (docs/GUNPLAY_SPEC.md, "Rewind Mine"): the clock that runs the wrong way.
 * Its body is a model (guns/rewind_mine.glb: a brass disc, a violet glass dial with three marks, a second each). Drawn
 * here, as they move: the iris over the glass (shut while it arms, open once armed), the hand that steps back one mark a
 * second, an hourglass of grains running upwards over it, and, only while it arms and for a second after, three
 * arrows on the ground at its reach, turning the wrong way round. Everything it says is said by a shape: open or shut, which way, how many.
 *
 * Its moments (RewindFx): somebody sent back (the hand whips one turn back, chevrons and three shapes of them along the
 * way to the old place), nobody could be (the hand judders, the iris shuts), shot (cogs and a spring fly off), and taken
 * up or run out (it shuts and sinks). None makes light: no flash, and nothing that blinks. Reduce flashing holds the
 * grains still and leaves out the judder.
 */
const SPEC = THROWABLE_DEFS.rewind.projectile;
const REACH = SPEC.mine!.triggerRadius;
export const REWIND_ARM_MS = SPEC.mine!.armSeconds * 1000;

const MARKS = SPEC.rewind!.seconds;
/** The glass's radius, and the top of the glass over the point the host has the mine at (m; the body stands 6 cm lower). */
const GLASS = 0.097;
const TOP = -0.017;
const BLADES = 6;
/** How far the iris opens, as a share of the glass. */
const OPEN = 0.93;
const IRIS_MS = 260;
/** The hourglass: grains pale and dark by turns (one of them shows on any ground), its height, its half width and a grain's size (m). */
const GRAINS = 28;
const GLASS_TALL = 0.48;
const GLASS_WIDE = 0.12;
const GRAIN = 0.028;
/** The arrows at its reach are a cue, not a standing ring: in as it comes to rest, gone this long after it has armed (ms). */
const CUE_MS = 1000;
const CUE_IN_MS = 200;
const CUE_OUT_MS = 500;
/** Pale and violet: told apart from the ground by lightness, not by colour. */
const PALE = '#e9e0ff';
const GHOST = '#8c6fd0';
const BRASS = '#b88d3c';
const DARK = '#1d1428';
/** The glow on its two gold rims once it is armed: steady, and just enough to be found as easily as a Proximity Mine. */
const RIM = '#ae7c28';
const RIMS = [[0.108, 0.006], [0.148, -0.021]] as const;
const RIM_THICK = 0.018;
/** The dark foot under it, slid out as it arms: on pale ground by day no glow shows, a dark edge does. As wide as a Proximity Mine. */
const FOOT = 0.185;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

const materials = new WeakMap<Scene, Map<string, StandardMaterial>>();
/** One material a look for the scene. Exported for the start of a match, which readies them (RewindFx.warm). */
export function rewindMaterial(scene: Scene, name: 'brass' | 'dark' | 'pale' | 'ghost' | 'rim'): StandardMaterial {
  let of = materials.get(scene);
  if (!of) materials.set(scene, (of = new Map()));
  let m = of.get(name);
  if (!m) {
    m = new StandardMaterial(`rewind_${name}`, scene);
    m.diffuseColor = Color3.FromHexString(name === 'brass' ? BRASS : name === 'dark' ? DARK : name === 'ghost' ? GHOST : PALE);
    m.specularColor = name === 'brass' ? new Color3(0.35, 0.28, 0.14) : Color3.Black();
    // (Some light of their own, steady and under the ground's in daylight, so the marks read at night.)
    m.emissiveColor = name === 'dark' ? Color3.Black() : m.diffuseColor.scale(name === 'brass' ? 0.12 : 0.4);
    // (The rims' glow is all their own light: the same by day and by night, and it lights nothing round it.)
    if (name === 'rim') {
      m.diffuseColor = Color3.Black();
      m.specularColor = Color3.Black();
      m.emissiveColor = Color3.FromHexString(RIM);
    }
    m.backFaceCulling = false;
    // (The shapes are parts run together: only their nearest side is drawn, or the joints show through.)
    m.needDepthPrePass = name === 'ghost';
    cloudReady(m);
    of.set(name, m);
  }
  return m;
}

// ---------------------------------------------------------------- the dial

/** How far the hand has turned (radians, against the clock) `armed` seconds after arming: a mark a second, each step quick and eased. */
export function handAngle(armed: number): number {
  if (armed <= 0) return 0;
  const whole = Math.floor(armed);
  return ((whole + smooth((armed - whole) / 0.18) - 1) * Math.PI * 2) / MARKS;
}

/** The iris's corners at `open` (0 shut to 1): per blade, its two outer corners on the rim and its two on the hole's edge. */
export function irisPoints(open: number, into: Float32Array = new Float32Array(BLADES * 4 * 3)): Float32Array {
  const hole = GLASS * OPEN * clamp(open);
  // The hole turns as it opens, as an iris's does.
  const twist = (1 - clamp(open)) * 0.9;
  let o = 0;
  for (let i = 0; i < BLADES; i++) {
    for (const [r, k, y] of [[GLASS * 1.04, 0, 0.004], [GLASS * 1.04, 1, 0.0015], [hole, 1, 0.0015], [hole, 0, 0.004]] as const) {
      const a = ((i + k) / BLADES) * Math.PI * 2 + (r === hole ? twist : 0);
      into[o++] = Math.sin(a) * r;
      into[o++] = y;
      into[o++] = Math.cos(a) * r;
    }
  }
  return into;
}

/** How much the arrows at its reach show, `still` ms after it came to rest (0 to 1): while it arms and a second more. */
export function reachCue(still: number): number {
  return Math.min(smooth((still - 60) / CUE_IN_MS), 1 - smooth((still - REWIND_ARM_MS - CUE_MS) / CUE_OUT_MS));
}

interface Dial {
  root: TransformNode;
  iris: Mesh;
  hand: TransformNode;
  rims: Mesh;
  foot: Mesh;
  open: number;
}

function buildDial(scene: Scene, name: string, parent: TransformNode): Dial {
  const root = new TransformNode(`${name}_dial`, scene);
  root.parent = parent;
  root.position.y = TOP;
  const iris = new Mesh(`${name}_iris`, scene);
  const data = new VertexData();
  data.positions = irisPoints(0);
  const indices: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < BLADES; i++) {
    const v = i * 4;
    indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
    // Each blade leans a little its own way, so their edges show.
    const a = ((i + 0.5) / BLADES) * Math.PI * 2;
    for (let k = 0; k < 4; k++) normals.push(Math.sin(a) * 0.45, 0.89, Math.cos(a) * 0.45);
  }
  data.indices = indices;
  data.normals = normals;
  data.applyToMesh(iris, true);
  iris.material = rewindMaterial(scene, 'brass');
  iris.parent = root;
  const hand = new TransformNode(`${name}_hand`, scene);
  hand.parent = root;
  const bar = CreateBox(`${name}_handBar`, { width: 0.012, height: 0.003, depth: 0.086 }, scene);
  bar.position.set(0, 0.0065, 0.03);
  const tip = CreateCylinder(`${name}_handTip`, { diameter: 0.034, height: 0.003, tessellation: 3 }, scene);
  tip.position.set(0, 0.0065, 0.066);
  tip.rotation.y = -Math.PI / 2;
  const hub = CreateCylinder(`${name}_handHub`, { diameter: 0.026, height: 0.005, tessellation: 12 }, scene);
  hub.position.y = 0.0065;
  for (const m of [bar, tip, hub]) {
    m.material = rewindMaterial(scene, 'pale');
    m.parent = hand;
  }
  const rims = Mesh.MergeMeshes(RIMS.map(([r, y]) => {
    const m = CreateTorus(`${name}_rim`, { diameter: r * 2, thickness: RIM_THICK, tessellation: 24 }, scene);
    m.position.y = y;
    return m;
  }), true)!;
  rims.name = `${name}_rims`;
  rims.material = rewindMaterial(scene, 'rim');
  rims.parent = root;
  rims.setEnabled(false);
  const foot = CreateCylinder(`${name}_foot`, { diameter: FOOT * 2, height: 0.012, tessellation: 24 }, scene);
  foot.position.y = -0.034;
  foot.material = rewindMaterial(scene, 'dark');
  foot.parent = root;
  foot.setEnabled(false);
  for (const m of [iris, bar, tip, hub, rims, foot]) {
    m.isPickable = false;
    m.metadata = { castsNoShadow: true };
  }
  return { root, iris, hand, rims, foot, open: 0 };
}

function openIris(d: Dial, open: number): void {
  if (Math.abs(open - d.open) < 0.002) return;
  d.open = open;
  d.iris.updateVerticesData('position', irisPoints(open));
}

const M = new Matrix();
const Q = new Quaternion();
const P = new Vector3();
const S = new Vector3();

function thin(mesh: Mesh, n: number): Float32Array {
  const matrices = new Float32Array(16 * n);
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.metadata = { castsNoShadow: true };
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, false);
  return matrices;
}

/** One arrow on the ground bent along a circle of radius `r`, `turn` radians long, its head at the end against the clock. */
function arcArrow(scene: Scene, name: string, r: number, turn: number, width: number, head: number): Mesh {
  const pos: number[] = [];
  const idx: number[] = [];
  const steps = 12;
  const at = (a: number, d: number) => pos.push(Math.sin(a) * (r + d), 0, Math.cos(a) * (r + d));
  // (Seen from above, +x right and +z up, the angle here grows with the clock: against it is downwards.)
  for (let i = 0; i <= steps; i++) {
    const a = -(i / steps) * turn;
    at(a, -width / 2);
    at(a, width / 2);
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  }
  const b = pos.length / 3;
  at(-turn, -head / 2);
  at(-turn, head / 2);
  at(-turn - (head * 1.1) / r, 0);
  idx.push(b, b + 1, b + 2);
  const m = new Mesh(name, scene);
  const data = new VertexData();
  data.positions = pos;
  data.indices = idx;
  data.normals = pos.map((_, i) => (i % 3 === 1 ? 1 : 0));
  data.applyToMesh(m);
  return m;
}

/** What is drawn on one lying mine besides its body. */
export class RewindDial {
  private readonly dial: Dial;
  private readonly grains: { mesh: Mesh; matrices: Float32Array }[];
  private readonly arrows: Mesh[] = [];

  constructor(scene: Scene, id: number, parent: TransformNode) {
    const name = `rewind_${id}`;
    this.dial = buildDial(scene, name, parent);
    this.grains = (['pale', 'dark'] as const).map((what) => {
      const mesh = CreateSphere(`${name}_grains${what === 'pale' ? '' : '_dark'}`, { diameter: 1, segments: 2 }, scene);
      mesh.material = rewindMaterial(scene, what);
      const matrices = thin(mesh, GRAINS / 2);
      mesh.parent = this.dial.root;
      mesh.setEnabled(false);
      return { mesh, matrices };
    });
    // Its reach: three arrows round it, the wrong way round the clock; a dark edge under each, for pale ground.
    for (const [what, width, head, y] of [['dark', 0.09, 0.27, -0.05], ['pale', 0.045, 0.19, -0.043]] as const) {
      const m = arcArrow(scene, `${name}_reach_${what}`, REACH, 1.35, width, head);
      m.material = rewindMaterial(scene, what);
      const of = thin(m, MARKS);
      for (let i = 0; i < MARKS; i++) {
        Matrix.RotationYToRef((i / MARKS) * Math.PI * 2, M);
        M.copyToArray(of, i * 16);
      }
      m.thinInstanceBufferUpdated('matrix');
      m.position.y = y;
      m.parent = parent;
      m.visibility = 0;
      m.setEnabled(false);
      this.arrows.push(m);
    }
  }

  /** `still`: how long it has lain (ms); `now` the clock (ms). In flight (`still` under a few frames) it is shut. */
  update(still: number, now: number, calm: boolean): void {
    const armed = (still - REWIND_ARM_MS) / 1000;
    openIris(this.dial, smooth((still - REWIND_ARM_MS) / IRIS_MS));
    // One turn of the ratchet as it arms (iris and hand together), then a mark a second.
    this.dial.root.rotation.y = armed < 0 ? -smooth(still / REWIND_ARM_MS) * Math.PI * 2 : 0;
    this.dial.hand.setEnabled(armed > 0);
    this.dial.rims.setEnabled(armed > 0);
    this.dial.foot.setEnabled(armed > 0);
    this.dial.foot.scaling.x = this.dial.foot.scaling.z = 0.75 + 0.25 * smooth((armed * 1000) / IRIS_MS);
    this.dial.hand.rotation.y = -handAngle(armed);
    const shown = clamp(armed / 0.5);
    const cue = reachCue(still);
    for (const m of this.arrows) {
      m.setEnabled(cue > 0);
      m.visibility = 0.5 * cue;
    }
    for (const g of this.grains) g.mesh.setEnabled(shown > 0);
    if (shown > 0) this.pour(calm ? 0 : now / 1000, shown);
  }

  /** The hourglass over the glass: grains running upwards, drawn in at the waist. */
  private pour(t: number, shown: number): void {
    for (let i = 0; i < GRAINS; i++) {
      const u = i / GRAINS;
      const h = (u + t * 0.22) % 1;
      const a = i * 2.39996 - h * 2.4;
      const r = 0.012 + (GLASS_WIDE - 0.012) * Math.abs(2 * h - 1) ** 1.3;
      const d = GRAIN * shown * smooth(Math.min(h, 1 - h) * 7);
      P.set(Math.cos(a) * r, 0.02 + h * GLASS_TALL, Math.sin(a) * r);
      S.set(d, d, d);
      Matrix.ComposeToRef(S, Quaternion.Identity(), P, M);
      M.copyToArray(this.grains[i % 2]!.matrices, (i >> 1) * 16);
    }
    for (const g of this.grains) g.mesh.thinInstanceBufferUpdated('matrix');
  }
}

// ---------------------------------------------------------------- its moments

interface Moment {
  node: TransformNode;
  born: number;
  ms: number;
  update: (f: number, ms: number) => void;
}

/** One sent back, for the trail: from where they stood to where they stand. */
export interface Trip {
  from: Vec3;
  to: Vec3;
  /** Whose own view it is: the layers of a shape near them, which their camera does not draw (0: nobody else is on this screen). */
  own?: number;
}

/** The shapes left along the way: how far along each stands. */
const GHOSTS = [0, 0.33, 0.66] as const;
const GHOST_MS = 620;
const TRAIL_MS = 450;
/** Under this far (m) nobody saw them jump: no trail. */
const TRAIL_MIN = 0.8;
const CHEVRON_GAP = 1.1;
/** No arrowhead this near who went back (m). */
const CLEAR = 1.8;
/** In their own view no shape nearer than this either (m): it would stand where the enemy does. */
const OWN_CLEAR = 4;
const MAX_CHEVRONS = 28;

/** Where the shapes and chevrons of a trip stand (for the tests too). Straight from place to place, `up` over the feet. */
export function trailOf({ from, to }: Trip): { yaw: number; pitch: number; ghosts: (Vec3 & { near: boolean })[]; chevrons: Vec3[] } | null {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  const far = Math.hypot(d.x, d.y, d.z);
  if (far < TRAIL_MIN) return null;
  const along = (f: number, up = 0): Vec3 => ({ x: from.x + d.x * f, y: from.y + d.y * f + up, z: from.z + d.z * f });
  const ghosts = GHOSTS.map((f) => ({ ...along(f), near: (1 - f) * far < OWN_CLEAR }));
  const n = Math.min(MAX_CHEVRONS, Math.max(2, Math.round(far / CHEVRON_GAP)));
  const chevrons = Array.from({ length: n }, (_, i) => along((i + 0.5) / n, 1)).filter((_, i) => (1 - (i + 0.5) / n) * far > Math.min(CLEAR, far / 2));
  return { yaw: Math.atan2(d.x, d.z), pitch: -Math.atan2(d.y, Math.hypot(d.x, d.z)), ghosts, chevrons };
}

/** An arrowhead's arms, turned back from the way it points (yaw, pitch). */
const ARMS = [[2.4, 0], [-2.4, 0], [0, 2.4], [0, -2.4]] as const;
const FACE = new Quaternion();

/** Shot: what flies off. Cogs, plates and a spring. */
const PIECES = 9;

export class RewindFx {
  private moments: Moment[] = [];
  private figure: Mesh | null = null;
  /** Where the mines that said how they ended lay, for a moment: one that goes without a word was taken up or ran out. */
  private readonly spent: { at: Vec3; t: number }[] = [];
  /** Counted for the browser tests and the flicker check. */
  readonly counts = { back: 0, none: 0, pop: 0, down: 0, trails: 0 };

  constructor(private readonly scene: Scene) {}

  get active(): number {
    return this.moments.length;
  }

  /** Its materials and shapes made with the match, not by the first mine of a fight. */
  warm(): void {
    for (const n of ['brass', 'dark', 'pale', 'ghost', 'rim'] as const) rewindMaterial(this.scene, n);
    this.person();
  }

  /**
   * The loading gate's warm-up (GameView.prewarm): an afterimage as `trail` leaves it. Its depth pass (`rewindMaterial`'s
   * ghost) is a program nothing else draws with, so the first one sent back in a fight built it (e2e warmvariants). At
   * near-zero visibility on `parent` (the warm-up's stage, under the loading screen); gone at the returned end.
   */
  warmDraw(parent: TransformNode): () => void {
    const g = this.person().clone('rewindGhost_warm', parent);
    g.setEnabled(true);
    g.visibility = 0.01;
    g.alwaysSelectAsActiveMesh = true;
    return () => g.dispose();
  }

  private add(node: TransformNode, ms: number, update: Moment['update'], delay = 0): void {
    for (const m of [node, ...node.getChildMeshes()]) if (m instanceof Mesh) {
      m.isPickable = false;
      m.metadata = { ...(m.metadata as object | null), castsNoShadow: true };
    }
    update(0, 0);
    this.moments.push({ node, born: performance.now() + delay, ms, update });
  }

  /** The mine went off under somebody (`trips`: who went back; `none`: how many couldn't), or was shot (`pop`). */
  went(at: Vec3, trips: readonly Trip[], none: number, pop: boolean): void {
    this.spent.push({ at, t: performance.now() });
    if (pop) {
      this.counts.pop++;
      this.pieces(at);
      return;
    }
    if (trips.length) this.counts.back++;
    else if (none) this.counts.none++;
    this.husk(at, trips.length ? 'back' : none ? 'none' : 'down');
    for (const t of trips) this.trail(t);
  }

  /** The mine at `at` is gone from the match. */
  gone(at: Vec3): void {
    const now = performance.now();
    for (let i = this.spent.length; i--; ) if (now - this.spent[i]!.t > 3000) this.spent.splice(i, 1);
    const i = this.spent.findIndex((s) => Math.hypot(s.at.x - at.x, s.at.y - at.y, s.at.z - at.z) < 0.3);
    if (i >= 0) {
      this.spent.splice(i, 1);
      return;
    }
    this.counts.down++;
    this.husk(at, 'down');
  }

  /** Its last moment: the hand whips one turn back, judders, or just stops; the iris shuts and it sinks into the ground. */
  private husk(at: Vec3, how: 'back' | 'none' | 'down'): void {
    const node = new TransformNode('rewindHusk', this.scene);
    plainDisc(this.scene, 'rewindHusk', node);
    const dial = buildDial(this.scene, 'rewindHusk', node);
    openIris(dial, 1);
    const calm = reduceFlashing();
    this.add(node, how === 'down' ? 700 : 1000, (f, ms) => {
      if (how === 'back') dial.hand.rotation.y = -smooth(ms / 380) * Math.PI * 2;
      else if (how === 'none' && !calm) dial.hand.rotation.y = Math.sin((clamp(ms / 480) * Math.PI * 6)) * 0.3 * (1 - clamp(ms / 480));
      const shut = how === 'down' ? 0 : 0.42;
      openIris(dial, 1 - smooth((f - shut) / 0.3));
      node.position.set(at.x, at.y - smooth((f - shut - 0.25) / (0.75 - shut)) * 0.1, at.z);
    });
  }

  /** Arrowheads and three shapes of them from where they stood towards where they stand, the first to go first. */
  private trail(trip: Trip): void {
    const way = trailOf(trip);
    if (!way) return;
    this.counts.trails++;
    const arm = 0.13;
    // Which way they went, by shape: each head has four arms swept back (left, right, up, down), so it reads from the side,
    // from above and from behind alike.
    Quaternion.RotationYawPitchRollToRef(way.yaw, way.pitch, 0, FACE);
    for (const [what, thick] of [['dark', 0.06], ['pale', 0.034]] as const) {
      const c = CreateBox('rewindChevrons', { size: 1 }, this.scene);
      c.material = rewindMaterial(this.scene, what);
      const of = thin(c, way.chevrons.length * ARMS.length);
      way.chevrons.forEach((p, i) => {
        ARMS.forEach(([yaw, pitch], k) => {
          Quaternion.RotationYawPitchRollToRef(yaw, pitch, 0, Q);
          FACE.multiplyToRef(Q, Q);
          P.set(0, 0, arm).applyRotationQuaternionInPlace(Q).addInPlaceFromFloats(p.x, p.y, p.z);
          S.set(thick, thick, arm * 2 + (what === 'dark' ? 0.03 : 0));
          Matrix.ComposeToRef(S, Q, P, M);
          M.copyToArray(of, (i * ARMS.length + k) * 16);
        });
      });
      c.thinInstanceBufferUpdated('matrix');
      const most = what === 'dark' ? 0.4 : 0.75;
      this.add(c, TRAIL_MS, (f) => (c.visibility = most * (1 - f)));
    }
    way.ghosts.forEach((p, i) => {
      if (p.near && trip.own === 0) return;
      const g = this.person().clone('rewindGhost', null);
      g.setEnabled(true);
      if (p.near && trip.own) g.layerMask = trip.own;
      g.position.set(p.x, p.y, p.z);
      // They ran from there to here: their face stays towards where they stood.
      g.rotation.y = way.yaw + Math.PI;
      const hold = 0.25 + i * 0.18;
      this.add(g, GHOST_MS, (f) => (g.visibility = 0.4 * (1 - clamp((f - hold) / (1 - hold)))));
    });
  }

  /** Somebody running, as a plain shape: one mesh, cloned. */
  private person(): Mesh {
    if (this.figure && !this.figure.isDisposed()) return this.figure;
    const parts: Mesh[] = [];
    const limb = (from: readonly [number, number, number], to: readonly [number, number, number], d: number, end = d * 0.8) => {
      const a = new Vector3(...from);
      const b = new Vector3(...to);
      const m = CreateCylinder('rewindLimb', { diameterBottom: d, diameterTop: end, height: Vector3.Distance(a, b), tessellation: 8 }, this.scene);
      m.position.copyFrom(a.add(b).scale(0.5));
      m.rotationQuaternion = Quaternion.FromUnitVectorsToRef(Vector3.Up(), b.subtract(a).normalize(), new Quaternion());
      parts.push(m);
    };
    limb([0, 0.92, 0], [0, 1.46, 0.09], 0.3, 0.4);
    limb([0.1, 0.95, 0], [0.11, 0.5, 0.26], 0.18);
    limb([0.11, 0.52, 0.26], [0.11, 0.06, 0.12], 0.14);
    limb([-0.1, 0.95, 0], [-0.11, 0.52, -0.1], 0.18);
    limb([-0.11, 0.54, -0.1], [-0.11, 0.3, -0.5], 0.14);
    limb([0.24, 1.4, 0.07], [0.28, 1.12, -0.14], 0.12);
    limb([0.28, 1.14, -0.14], [0.26, 1.06, 0.12], 0.1);
    limb([-0.24, 1.4, 0.07], [-0.28, 1.14, 0.24], 0.12);
    limb([-0.28, 1.14, 0.22], [-0.24, 1.34, 0.42], 0.1);
    const head = CreateSphere('rewindHead', { diameterX: 0.21, diameterY: 0.26, diameterZ: 0.24, segments: 8 }, this.scene);
    head.position.set(0, 1.64, 0.13);
    parts.push(head);
    const m = Mesh.MergeMeshes(parts, true)!;
    m.name = 'rewindFigure';
    m.material = rewindMaterial(this.scene, 'ghost');
    m.isPickable = false;
    m.metadata = { castsNoShadow: true };
    m.setEnabled(false);
    return (this.figure = m);
  }

  /** Shot: cogs, plates and a spring thrown up, falling back and gone. */
  private pieces(at: Vec3): void {
    let seed = (Math.round(at.x * 100) * 73856093) ^ (Math.round(at.z * 100) * 19349663);
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < PIECES; i++) {
      const m = i % 3 === 0 ? CreateTorus('rewindCog', { diameter: 0.07 + rnd() * 0.04, thickness: 0.018, tessellation: 9 }, this.scene) : i % 3 === 1 ? CreateBox('rewindPlate', { width: 0.07, height: 0.008, depth: 0.045 }, this.scene) : CreateCylinder('rewindSpring', { diameter: 0.014, height: 0.11, tessellation: 5 }, this.scene);
      m.material = rewindMaterial(this.scene, i % 4 === 3 ? 'dark' : 'brass');
      const a = (i / PIECES) * Math.PI * 2 + rnd();
      const out = 0.7 + rnd() * 1.3;
      const up = 2.2 + rnd() * 1.6;
      const spin = 6 + rnd() * 8;
      this.add(m, 900, (f, ms) => {
        const t = ms / 1000;
        const y = Math.max(-0.04, up * t - 4.9 * t * t);
        const slide = Math.min(t, (up / 4.9) * 1.02);
        m.position.set(at.x + Math.sin(a) * out * slide, at.y + y, at.z + Math.cos(a) * out * slide);
        m.rotation.set(slide * spin, a, slide * spin * 0.6);
        m.visibility = 1 - clamp((f - 0.7) / 0.3);
      });
    }
  }

  update(now: number): void {
    this.moments = this.moments.filter((m) => {
      const ms = now - m.born;
      if (ms >= m.ms) {
        m.node.dispose();
        return false;
      }
      m.update(clamp(ms / m.ms), Math.max(0, ms));
      return true;
    });
  }

  dispose(): void {
    for (const m of this.moments) m.node.dispose();
    this.moments = [];
    this.figure?.dispose();
    this.figure = null;
  }
}

/**
 * The flag dropped at the mine, for the one who dropped it while they still stand at it (choices page, F12): a dashed ring
 * at the reach that would take it, to step out of first. `mask`: only their own view draws it.
 */
export function retakeRing(scene: Scene, radius: number, mask: number): Mesh {
  const root = new Mesh('retakeRing', scene);
  for (const [what, width, y] of [['dark', 0.1, 0.03], ['pale', 0.055, 0.04]] as const) {
    const dash = CreateBox(`retakeRing_${what}`, { width, height: 0.012, depth: 0.32 + (what === 'dark' ? 0.05 : 0) }, scene);
    dash.material = rewindMaterial(scene, what);
    const n = 14;
    const of = thin(dash, n);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      Quaternion.RotationYawPitchRollToRef(a + Math.PI / 2, 0, 0, Q);
      P.set(Math.sin(a) * radius, y, Math.cos(a) * radius);
      Matrix.ComposeToRef(Vector3.OneReadOnly, Q, P, M);
      M.copyToArray(of, i * 16);
    }
    dash.thinInstanceBufferUpdated('matrix');
    dash.layerMask = mask;
    dash.visibility = 0.85;
    dash.parent = root;
  }
  return root;
}

/** The mine's body without its model (view.ts, until that is in; the husk it leaves): a brass disc, its glass dark. */
export function plainDisc(scene: Scene, name: string, node: TransformNode): void {
  const body = CreateCylinder(`${name}_body`, { diameter: 0.29, height: 0.036, tessellation: 24 }, scene);
  body.material = rewindMaterial(scene, 'brass');
  body.parent = node;
  body.position.y = -0.04;
  const glass = CreateCylinder(`${name}_glass`, { diameter: GLASS * 2, height: 0.004, tessellation: 24 }, scene);
  glass.material = rewindMaterial(scene, 'dark');
  glass.parent = node;
  glass.position.y = -0.02;
}
