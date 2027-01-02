import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Observer } from '@babylonjs/core/Misc/observable';
import type { Scene } from '@babylonjs/core/scene';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3, type Matrix } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';

/**
 * The Swarm Launcher's rockets as they fly and as they leave (owner, 2026-12-29; docs/ARSENAL.md, "Swarm Launcher"):
 * behind each a narrow flame, white-hot at the nozzle and orange to its tip, and a thin grey trail that follows its
 * turns and is gone in 0.15 s; at the tubes four short flames of their own, one a rocket.
 *
 * All of it is one mesh and one draw: flat pieces turned to the eye, written anew for each camera from fixed lists, no
 * mesh, material, light or emitter a rocket. Past the limits a rocket has its flame alone, then nothing but its body.
 * Nothing here blinks: a flame is steady while it lasts, and with Reduce flashing on the tubes' ease in, smaller and dim.
 */
export const SWARM_FX = {
  /** Rockets with a flame, and of those with a trail (the first ones in the air keep theirs). */
  flames: 64,
  trails: 32,
  /** Volleys whose tubes burn at once. */
  volleys: 6,
  /** Trails and flames only this near an eye (m). */
  trailFar: 45,
  flameFar: 90,
  /** How long a trail stands (ms), and how often it takes a point (ms). */
  trailMs: 150,
  stepMs: 22,
  /** How long the tubes burn (ms); with Reduce flashing, eased in over the first part. */
  tubeMs: 110,
  calmMs: 220,
} as const;

/** The four tubes that fire, across and up from the muzzle (m; the launcher's own model). */
export const SWARM_TUBES = [[-0.045, 0.035], [0.045, 0.035], [-0.045, -0.035], [0.045, -0.035]] as const;

/** How far out the tubes' flames lean, for each metre their tube is off the middle, and how long they are (m): others', and your own, seen from behind the launcher. */
const SPLAY = [3, 3] as const;
const LONG = [0.24, 0.28] as const;
/** The round glow at a tube, in flame widths: your own reaches past the launcher's edge, which hides the tubes from you. */
const GLOW = [1.8, 3.4] as const;
/** The same on Low, whose picture has no soft bloom to melt a flat edge: smaller, and thinner toward the rim. */
const GLOW_LOW = [1.5, 2.6] as const;

const TRAIL_POINTS = 8;
/** The launcher's rockets as drawn, beside their model's own 32 cm: 36 cm (owner, 2027-01-02). A picture only: what they hit and how they fly stays. */
export const SWARM_SIZE = 36 / 32;
/** The nozzle, behind the middle of the model in its own size (m). */
const NOZZLE = 0.15;
const ROUND = 10;

type Rgb = readonly [number, number, number];
const HOT: Rgb = [1, 0.96, 0.86];
const WARM: Rgb = [1, 0.66, 0.24];
const TIP: Rgb = [1, 0.36, 0.08];
const GREY: Rgb = [0.62, 0.63, 0.65];

interface Rocket {
  id: number;
  at: Vector3;
  dir: Vector3;
  aimed: boolean;
  /** Flying still; else only its trail stands, until it has gone. */
  flying: boolean;
  /** The trail's points, newest first: x, y, z, when. */
  past: Float64Array;
  points: number;
  trail: boolean;
}

interface Volley {
  /** The gun's own frame in the world as it is drawn now, or null while it isn't. */
  frame: () => Matrix | null;
  tubes: readonly (readonly [number, number, number])[];
  /** The middle of the tubes. */
  mid: readonly [number, number];
  /** On your own gun, seen from behind it: a little longer. */
  own: boolean;
  start: number;
  calm: boolean;
}

/** How strongly the tubes burn `ms` after the shot (0..1). */
export function tubeBurn(ms: number, calm: boolean): number {
  const life = calm ? SWARM_FX.calmMs : SWARM_FX.tubeMs;
  if (ms < 0 || ms >= life) return 0;
  const t = ms / life;
  // Reduce flashing: up over the first half and down again, never past a third of its light.
  if (calm) return 0.34 * Math.sin(Math.PI * t);
  return 1 - t * t;
}

/** A flame's points and triangles: two blades of six and five rows, three points across each, and the round glow. */
const FLAME = [ROUND * 2 + 1 + 33, ROUND * 3 + 36] as const;
const FLAMES = SWARM_FX.flames + SWARM_FX.volleys * SWARM_TUBES.length;
const VERTS = FLAMES * FLAME[0] + SWARM_FX.trails * (TRAIL_POINTS + 1) * 3;
const TRIS = FLAMES * FLAME[1] + SWARM_FX.trails * TRAIL_POINTS * 4;

export class SwarmFx {
  private readonly mesh: Mesh;
  private readonly positions = new Float32Array(VERTS * 3);
  private readonly colors = new Float32Array(VERTS * 4);
  private readonly indices = new Uint16Array(TRIS * 3);
  private v = 0;
  private i = 0;
  private readonly rockets = new Map<number, Rocket>();
  private readonly spare: Rocket[] = [];
  private readonly volleys: Volley[] = [];
  private readonly observer: Observer<Camera>;
  private now = 0;
  private warming = false;
  private trails = true;
  /** How large the rockets are drawn: their bodies (view.ts) and where their flames and trails begin. */
  size = SWARM_SIZE;

  constructor(private readonly scene: Scene) {
    const mesh = (this.mesh = new Mesh('swarmFx', scene));
    const data = new VertexData();
    data.positions = this.positions;
    data.colors = this.colors;
    data.indices = this.indices;
    data.applyToMesh(mesh, true);
    mesh.hasVertexAlpha = true;
    mesh.isPickable = false;
    mesh.applyFog = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.doNotSyncBoundingInfo = true;
    mesh.metadata = { effect: true };
    const mat = new StandardMaterial('swarmFx', scene);
    mat.disableLighting = true;
    mat.diffuseColor = Color3.Black();
    mat.specularColor = Color3.Black();
    mat.emissiveColor = Color3.White();
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    mesh.material = mat;
    mesh.setEnabled(false);
    this.observer = scene.onBeforeCameraRenderObservable.add((camera) => {
      if (mesh.isEnabled(false)) this.write(camera);
    });
  }

  /** A rocket where it is drawn now, `dir` its heading (nothing until it has one). */
  fly(id: number, at: Vector3, dir: Vector3, now: number): void {
    let r = this.rockets.get(id);
    if (!r) {
      if (this.rockets.size >= SWARM_FX.flames) return;
      r = this.spare.pop() ?? { id, at: new Vector3(), dir: new Vector3(), aimed: false, flying: true, past: new Float64Array(TRAIL_POINTS * 4), points: 0, trail: false };
      r.id = id;
      r.aimed = false;
      r.flying = true;
      r.points = 0;
      r.trail = this.trailing() < SWARM_FX.trails;
      this.rockets.set(id, r);
    }
    r.at.copyFrom(at);
    this.mesh.setEnabled(true);
    const far = dir.length();
    if (far > 1e-3) {
      dir.scaleToRef(1 / far, r.dir);
      r.aimed = true;
    }
    if (r.trail && r.aimed && this.trails && (r.points === 0 || now - r.past[3]! >= SWARM_FX.stepMs)) {
      const p = r.past;
      p.copyWithin(4, 0, (TRAIL_POINTS - 1) * 4);
      p[0] = at.x - r.dir.x * NOZZLE * this.size;
      p[1] = at.y - r.dir.y * NOZZLE * this.size;
      p[2] = at.z - r.dir.z * NOZZLE * this.size;
      p[3] = now;
      r.points = Math.min(TRAIL_POINTS, r.points + 1);
    }
  }

  /** A rocket has ended: no flame from here on, its trail thins out where it is. */
  gone(id: number): void {
    const r = this.rockets.get(id);
    if (r) r.flying = false;
  }

  /** A volley leaves: a flame at each tube, on the gun as it is drawn for as long as they burn. */
  leave(frame: () => Matrix | null, tubes: Volley['tubes'], now: number, calm: boolean, own = false): void {
    if (this.volleys.length >= SWARM_FX.volleys) this.volleys.shift();
    const mid = [tubes.reduce((n, t) => n + t[0], 0) / tubes.length, tubes.reduce((n, t) => n + t[1], 0) / tubes.length] as const;
    this.volleys.push({ frame, tubes, mid, own, start: now, calm });
  }

  /** Once a picture, after the rockets have been placed (`trails` false, on Low: flames alone). */
  update(now: number, trails = true): void {
    this.trails = trails;
    this.now = now;
    for (let k = this.volleys.length - 1; k >= 0; k--) {
      const s = this.volleys[k]!;
      if (now - s.start >= (s.calm ? SWARM_FX.calmMs : SWARM_FX.tubeMs)) this.volleys.splice(k, 1);
    }
    for (const [id, r] of this.rockets) {
      while (r.points && now - r.past[(r.points - 1) * 4 + 3]! >= SWARM_FX.trailMs) r.points--;
      if (!r.flying && !r.points) {
        this.rockets.delete(id);
        this.spare.push(r);
      }
    }
    this.mesh.setEnabled(this.warming || this.rockets.size > 0 || this.volleys.length > 0);
  }

  /** The loading gate's warm-up (GameView.prewarm): in the picture with nothing to show, so its shader is built before the first volley. */
  warmDraw(): () => void {
    this.warming = true;
    this.mesh.setEnabled(true);
    return () => void (this.warming = false);
  }

  /** What is drawn now (tests, a recording's figures). */
  counts(): { rockets: number; trails: number; volleys: number; triangles: number } {
    return { rockets: [...this.rockets.values()].filter((r) => r.flying).length, trails: this.trailing(), volleys: this.volleys.length, triangles: this.i / 3 };
  }

  dispose(): void {
    this.scene.onBeforeCameraRenderObservable.remove(this.observer);
    this.mesh.dispose(false, true);
  }

  private trailing(): number {
    let n = 0;
    for (const r of this.rockets.values()) if (r.trail && (r.flying || r.points)) n++;
    return n;
  }

  /** Everything as `camera` sees it. */
  private write(camera: Camera): void {
    this.v = this.i = 0;
    const eye = camera.globalPosition;
    for (const r of this.rockets.values()) {
      const d = Vector3.DistanceSquared(r.at, eye);
      if (d < SWARM_FX.trailFar ** 2 && r.points > 1) this.trail(r, eye);

      if (r.flying && r.aimed && d < SWARM_FX.flameFar ** 2) {
        const p = AT.copyFrom(r.dir).scaleInPlace(-NOZZLE * this.size).addInPlace(r.at);
        this.flame(p, BACK.copyFrom(r.dir).scaleInPlace(-1), eye, 0.3, 0.034, 1);
      }
    }
    for (const s of this.volleys) {
      const m = s.frame();
      const burn = tubeBurn(this.now - s.start, s.calm);
      if (!m || burn <= 0) continue;
      for (const t of s.tubes) {
        Vector3.TransformCoordinatesFromFloatsToRef(t[0], t[1], t[2], m, AT);
        // (Each a little outward, away from the others: four, and past the launcher's own edge for who holds it.)
        const lean = SPLAY[s.own ? 1 : 0];
        Vector3.TransformNormalFromFloatsToRef((t[0] - s.mid[0]) * lean, (t[1] - s.mid[1]) * lean, 1, m, WAY);
        WAY.normalize();
        this.flame(AT, WAY, eye, LONG[s.own ? 1 : 0] * (0.55 + 0.45 * burn), 0.042, s.calm ? burn : 0.35 + 0.65 * burn, (this.trails ? GLOW : GLOW_LOW)[s.own ? 1 : 0]);
      }
    }
    // Only what this picture holds goes to the card (nothing to show: one triangle of no size, for the warm-up's draw).
    if (!this.i) this.tri(0, 0, 0);
    this.mesh.getVertexBuffer(VertexBuffer.PositionKind)!.updateDirectly(this.positions.subarray(0, Math.max(1, this.v) * 3), 0);
    this.mesh.getVertexBuffer(VertexBuffer.ColorKind)!.updateDirectly(this.colors.subarray(0, Math.max(1, this.v) * 4), 0);
    this.mesh.updateIndices(this.indices, 0, true);
    // (A part of the mesh has to have bounds of its own: the engine sorts see-through things by them.)
    const part = this.mesh.subMeshes[0]!;
    part.indexCount = this.i;
    part.setBoundingInfo(this.mesh.getBoundingInfo());
  }

  private point(x: number, y: number, z: number, c: Rgb, a: number): number {
    const { v, positions: p, colors: k } = this;
    p[v * 3] = x;
    p[v * 3 + 1] = y;
    p[v * 3 + 2] = z;
    k[v * 4] = c[0];
    k[v * 4 + 1] = c[1];
    k[v * 4 + 2] = c[2];
    k[v * 4 + 3] = a;
    return this.v++;
  }

  /** One step of a blade or a trail, `wide` to either side (SIDE): solid down its middle, nothing at its edges; joined to the row `last`. */
  private row(last: number, x: number, y: number, z: number, wide: number, c: Rgb, a: number): number {
    const p = this.point(x, y, z, c, a);
    for (const w of [wide, -wide]) {
      const q = this.point(x + SIDE.x * w, y + SIDE.y * w, z + SIDE.z * w, c, 0);
      if (last < 0) continue;
      const l = last + (q - p);
      this.tri(last, l, p);
      this.tri(l, q, p);
    }
    return p;
  }

  private tri(a: number, b: number, c: number): void {
    this.indices[this.i++] = a;
    this.indices[this.i++] = b;
    this.indices[this.i++] = c;
  }

  /** A flame at `at` along `way`: a tapered blade turned to the eye, and a round glow at its root for who looks along it. */
  private flame(at: Vector3, way: Vector3, eye: Vector3, long: number, wide: number, a: number, glow = 1.1): void {
    at.subtractToRef(eye, SEE);
    Vector3.CrossToRef(way, SEE, SIDE);
    const s = SIDE.length();
    if (s > 1e-4) {
      SIDE.scaleInPlace(1 / s);
      for (const blade of BLADES) {
        let l = -1;
        for (const [t, w, c, o] of blade) {
          const x = at.x + way.x * long * t;
          const y = at.y + way.y * long * t;
          const z = at.z + way.z * long * t;
          const k = wide * w;
          l = this.row(l, x, y, z, k, c, a * o);
        }
      }
    }
    // The glow, square to the eye.
    SEE.normalize();
    Vector3.CrossToRef(SEE, Math.abs(SEE.y) > 0.95 ? X : Y, SIDE);
    SIDE.normalize();
    Vector3.CrossToRef(SIDE, SEE, UP);
    // (White-hot in the middle, still full well out, then softly nothing: two rings.)
    const mid = this.point(at.x, at.y, at.z, HOT, a);
    for (let k = 0; k < ROUND; k++) {
      const c = COS[k]! * wide * glow;
      const n = SIN[k]! * wide * glow;
      const x = SIDE.x * c + UP.x * n;
      const y = SIDE.y * c + UP.y * n;
      const z = SIDE.z * c + UP.z * n;
      const p = this.point(at.x + x * 0.6, at.y + y * 0.6, at.z + z * 0.6, WARM, a * (this.trails ? 0.7 : 0.42));
      this.point(at.x + x, at.y + y, at.z + z, TIP, 0);
      const q = mid + 1 + ((k + 1) % ROUND) * 2;
      this.tri(mid, p, q);
      this.tri(p, p + 1, q);
      this.tri(p + 1, q + 1, q);
    }
  }

  /** The way it came, thin and grey, from the nozzle back: wider and paler the older. */
  private trail(r: Rocket, eye: Vector3): void {
    let l = -1;
    let px = r.at.x - r.dir.x * NOZZLE * this.size;
    let py = r.at.y - r.dir.y * NOZZLE * this.size;
    let pz = r.at.z - r.dir.z * NOZZLE * this.size;
    for (let k = r.flying ? -1 : 0; k < r.points; k++) {
      const x = k < 0 ? px : r.past[k * 4]!;
      const y = k < 0 ? py : r.past[k * 4 + 1]!;
      const z = k < 0 ? pz : r.past[k * 4 + 2]!;
      const old = k < 0 ? 0 : Math.min(1, (this.now - r.past[k * 4 + 3]!) / SWARM_FX.trailMs);
      // Across the way it went here and the way it is seen.
      WAY.set(x - px, y - py, z - pz);
      if (WAY.lengthSquared() < 1e-8) WAY.copyFrom(r.dir);
      SEE.set(x - eye.x, y - eye.y, z - eye.z);
      Vector3.CrossToRef(WAY, SEE, SIDE);
      const s = SIDE.length();
      if (s > 1e-6) SIDE.scaleInPlace(1 / s);
      // Thinnest at the nozzle and where it ends; right by the eye it gives way.
      const wide = 0.014 + 0.05 * old * (1 - old) - 0.006 * old;
      l = this.row(l, x, y, z, wide, GREY, 0.5 * (1 - old) * Math.min(1, Math.max(0, SEE.length() - 0.3)));
      px = x;
      py = y;
      pz = z;
    }
  }
}

/**
 * A flame's two blades, the orange one and the white-hot core over it: how far along, how wide, its colour and how solid
 * down the middle (nothing at either side, so neither shows an edge from anywhere).
 */
const BLADES: readonly (readonly (readonly [number, number, Rgb, number])[])[] = [
  [
    [-0.1, 0.5, WARM, 0],
    [0.02, 0.95, WARM, 1],
    [0.22, 1.1, WARM, 1],
    [0.5, 0.8, TIP, 0.75],
    [0.78, 0.45, TIP, 0.3],
    [1, 0.12, TIP, 0],
  ],
  [
    [-0.08, 0.3, HOT, 0],
    [0.02, 0.62, HOT, 1],
    [0.2, 0.7, HOT, 1],
    [0.45, 0.42, HOT, 0.75],
    [0.7, 0.08, HOT, 0],
  ],
];
const COS = Array.from({ length: ROUND }, (_, k) => Math.cos((k / ROUND) * 2 * Math.PI));
const SIN = Array.from({ length: ROUND }, (_, k) => Math.sin((k / ROUND) * 2 * Math.PI));
const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const AT = new Vector3();
const BACK = new Vector3();
const SEE = new Vector3();
const SIDE = new Vector3();
const UP = new Vector3();
const WAY = new Vector3();
