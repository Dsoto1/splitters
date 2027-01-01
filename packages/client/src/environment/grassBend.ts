import type { Scene } from '@babylonjs/core/scene';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';

/**
 * Grass that bends round players and vehicles, and away from blasts (docs/LOOK.md, "Grass that bends"): one small
 * texture of bends round the camera, read by the environment's wind shader (envMaterials.ts EnvWindPlugin). Players,
 * bots and vehicles' wheels press spots into it (`tread`), blasts a ring rolling out (`blast`, the blast pass's grass
 * push: game/blastMarks.ts through EnvMaterials.blast); every bend then springs back over a few seconds. Cosmetic only,
 * on each machine; nothing in the sim. One field a scene, shared by all its environment materials (the map's placed
 * plants and the ground's grass).
 *
 * Each texel holds two bends as vectors along the ground, -1..1 (RGBA, 128 = none): the trample's (RG: low plants lean
 * away from it, rotating about their base) and the blast's (BA: everything that sways is pushed, as the blast pass did).
 */

/** Per graphics tier: texels a side, metres a texel, and whether players and wheels tread (Low: blasts only). */
export interface BendTier {
  size: number;
  cell: number;
  treads: boolean;
}

export const BEND_TIERS: Record<string, BendTier> = {
  low: { size: 64, cell: 1, treads: false },
  medium: { size: 120, cell: 0.4, treads: true },
  high: { size: 160, cell: 0.4, treads: true },
};

export const BEND = {
  /** A trampled bend falls to 1/e in this many seconds (mostly back up in 3 s, all of it in about 5). */
  springBack: 0.9,
  /** A blast's front rolls out this fast (m/s) and its bend eases back at this rate (1/s), as the blast pass's did. */
  blastFront: 7,
  blastEase: 2.5,
  /** How far a blast's push reaches at its strongest (m): the blast channel's 1. */
  blastMax: 1,
  /** Below this (in the texture's steps) a bend counts as gone. */
  gone: 1 / 255,
} as const;

/** A blast's ring still rolling out. */
interface Wave {
  x: number;
  z: number;
  age: number;
  /** How far its front has stamped (m). */
  done: number;
  reach: number;
  strength: number;
}

/** The bends round the camera, on the CPU (no Babylon: unit tests drive it). */
export class BendField {
  /** Four numbers a texel: trample x, z; blast x, z (each -1..1). */
  readonly data: Float32Array;
  /** World position of texel (0, 0)'s corner. */
  ox = 0;
  oz = 0;
  private waves: Wave[] = [];
  /**
   * The columns of each row that hold a bend (lo > hi: none); everything outside them is 0. Stepping, moving and writing
   * out go through these alone: the whole field is 102,400 numbers on High, worked through twice a frame while anyone
   * near you walked on grass (docs/perf/2026-12-28-grass-rows).
   */
  private readonly lo: Int16Array;
  private readonly hi: Int16Array;
  /** The same for the bytes last written out, and whose bytes they are. */
  private readonly outLo: Int16Array;
  private readonly outHi: Int16Array;
  private written: Uint8Array | null = null;
  /** The largest bend anywhere (decays with them): 0 means the field is flat and needs no upload. */
  private most = 0;
  /** Changed since the last `encode`. */
  dirty = true;

  constructor(
    readonly size: number,
    readonly cell: number,
  ) {
    this.data = new Float32Array(size * size * 4);
    this.lo = new Int16Array(size).fill(size);
    this.hi = new Int16Array(size).fill(-1);
    this.outLo = new Int16Array(size).fill(size);
    this.outHi = new Int16Array(size).fill(-1);
  }

  /** Row `j`'s columns from `a` to `b` back to no bend. */
  private wipe(j: number, a: number, b: number): void {
    if (a <= b) this.data.fill(0, (j * this.size + a) * 4, (j * this.size + b + 1) * 4);
  }

  private wipeAll(): void {
    for (let j = 0; j < this.size; j++) {
      this.wipe(j, this.lo[j]!, this.hi[j]!);
      this.lo[j] = this.size;
      this.hi[j] = -1;
    }
  }

  /** Whether anything is bent (or a blast's ring is still rolling out). */
  get active(): boolean {
    return this.most > 0 || this.waves.length > 0;
  }

  /** The field's width (m). */
  get span(): number {
    return this.size * this.cell;
  }

  /** Keep the camera in the middle: moved by whole texels, the bends staying where they are in the world. */
  follow(x: number, z: number): void {
    const half = this.size / 2;
    const ox = (Math.floor(x / this.cell) - half) * this.cell;
    const oz = (Math.floor(z / this.cell) - half) * this.cell;
    if (ox === this.ox && oz === this.oz) return;
    const dx = Math.round((ox - this.ox) / this.cell);
    const dz = Math.round((oz - this.oz) / this.cell);
    this.ox = ox;
    this.oz = oz;
    if (!this.most) return;
    this.dirty = true;
    const n = this.size;
    const d = this.data;
    if (Math.abs(dx) >= n || Math.abs(dz) >= n) {
      this.wipeAll();
      this.most = 0;
      return;
    }
    // Row j of the new field is row j + dz of the old (texel i: i + dx); walk so nothing is read after it is written.
    const { lo, hi } = this;
    for (let k = 0; k < n; k++) {
      const j = dz >= 0 ? k : n - 1 - k;
      const sj = j + dz;
      const was = lo[j]!;
      const wasTo = hi[j]!;
      let a = n;
      let b = -1;
      if (sj >= 0 && sj < n && lo[sj]! <= hi[sj]!) {
        a = Math.max(0, lo[sj]! - dx);
        b = Math.min(n - 1, hi[sj]! - dx);
        if (a <= b) d.copyWithin((j * n + a) * 4, (sj * n + a + dx) * 4, (sj * n + b + dx + 1) * 4);
      }
      if (a > b) {
        a = n;
        b = -1;
        this.wipe(j, was, wasTo);
      } else {
        this.wipe(j, was, Math.min(wasTo, a - 1));
        this.wipe(j, Math.max(was, b + 1), wasTo);
      }
      lo[j] = a;
      hi[j] = b;
    }
  }

  /**
   * Something pressing the grass at (x, z): plants within `radius` m lean away from it, fully (`strength` 1) at its
   * middle. A spot only deepens a bend (the stronger one at each texel wins), so standing still holds the grass down.
   */
  tread(x: number, z: number, radius: number, strength = 1): void {
    this.stamp(x, z, radius, 0, (d) => strength * (1 - (d / radius) ** 2));
  }

  /** A blast at (x, z): plants within `reach` m bent away from it by up to `strength` m as its front rolls out. */
  blast(x: number, z: number, reach: number, strength: number): void {
    this.waves.push({ x, z, age: 0, done: 0, reach: Math.max(0.5, reach), strength: Math.min(1, strength / BEND.blastMax) });
    // At most a few rings at once: a barrage's oldest go.
    if (this.waves.length > 8) this.waves.shift();
  }

  /** `dt` s on: the blasts' fronts roll on, every bend springs back a little. */
  step(dt: number): void {
    if (dt <= 0) return;
    for (const w of this.waves) {
      w.age += dt;
      const front = Math.min(w.reach + 1.5, w.age * BEND.blastFront);
      const from = w.done;
      // The ring the front passed this step (soft over its last 1.5 m, as the blast pass's shader had it).
      this.stamp(w.x, w.z, front, 2, (d) => (d < from - 1e-6 ? -1 : w.strength * (1 - smoothstep(0, w.reach, d))));
      w.done = front;
    }
    if (this.waves.length) this.waves = this.waves.filter((w) => w.done < w.reach + 1.5);
    if (!this.most) return;
    const kt = Math.exp(-dt / BEND.springBack);
    const kb = Math.exp(-dt * BEND.blastEase);
    const d = this.data;
    const n = this.size;
    let most = 0;
    for (let j = 0; j < n; j++) {
      const from = this.lo[j]!;
      const to = this.hi[j]!;
      if (from > to) continue;
      // The columns that still hold a bend anyone can see: what falls below `gone` at a row's ends is let go (it reads
      // as none in the texture's steps already).
      let first = n;
      let last = -1;
      for (let i = from, k = (j * n + from) * 4; i <= to; i++, k += 4) {
        const tx = (d[k] = d[k]! * kt);
        const tz = (d[k + 1] = d[k + 1]! * kt);
        const bx = (d[k + 2] = d[k + 2]! * kb);
        const bz = (d[k + 3] = d[k + 3]! * kb);
        const m = Math.max(Math.abs(tx), Math.abs(tz), Math.abs(bx), Math.abs(bz));
        if (m < BEND.gone) continue;
        if (first === n) first = i;
        last = i;
        if (m > most) most = m;
      }
      if (last < 0) this.wipe(j, from, to);
      else {
        this.wipe(j, from, first - 1);
        this.wipe(j, last + 1, to);
      }
      this.lo[j] = first;
      this.hi[j] = last;
    }
    this.dirty = true;
    // (0 once it is flat again: then nothing to step or upload until the next spot.)
    this.most = most;
  }

  /** The bend at a world point (texel nearest), for tests: trample [x, z] and blast [x, z]. */
  at(x: number, z: number): { tread: [number, number]; blast: [number, number] } {
    const i = Math.floor((x - this.ox) / this.cell);
    const j = Math.floor((z - this.oz) / this.cell);
    if (i < 0 || j < 0 || i >= this.size || j >= this.size) return { tread: [0, 0], blast: [0, 0] };
    const k = (j * this.size + i) * 4;
    const d = this.data;
    return { tread: [d[k]!, d[k + 1]!], blast: [d[k + 2]!, d[k + 3]!] };
  }

  /** The field as texture bytes (RGBA, 128 + 127 × each, so 128 is exactly none). */
  encode(out: Uint8Array): void {
    const d = this.data;
    const n = this.size;
    if (this.written !== out) {
      out.fill(128);
      this.outLo.fill(n);
      this.outHi.fill(-1);
      this.written = out;
    }
    for (let j = 0; j < n; j++) {
      const a = Math.min(this.lo[j]!, this.outLo[j]!);
      const b = Math.max(this.hi[j]!, this.outHi[j]!);
      for (let k = (j * n + a) * 4, end = (j * n + b + 1) * 4; k < end; k++) out[k] = Math.round(128 + 127 * Math.max(-1, Math.min(1, d[k]!)));
      this.outLo[j] = this.lo[j]!;
      this.outHi[j] = this.hi[j]!;
    }
    this.dirty = false;
  }

  /**
   * Texels within `radius` of (x, z) get a bend of `amount(distance)` (a negative amount: leave that texel) pointing
   * away from (x, z), into channel pair `ch` (0 trample, 2 blast), where it is stronger than what is there.
   */
  private stamp(x: number, z: number, radius: number, ch: 0 | 2, amount: (d: number) => number): void {
    const c = this.cell;
    const i0 = Math.max(0, Math.floor((x - radius - this.ox) / c));
    const i1 = Math.min(this.size - 1, Math.floor((x + radius - this.ox) / c));
    const j0 = Math.max(0, Math.floor((z - radius - this.oz) / c));
    const j1 = Math.min(this.size - 1, Math.floor((z + radius - this.oz) / c));
    if (i0 > i1 || j0 > j1) return;
    const d = this.data;
    for (let j = j0; j <= j1; j++) {
      const wz = this.oz + (j + 0.5) * c - z;
      for (let i = i0; i <= i1; i++) {
        const wx = this.ox + (i + 0.5) * c - x;
        const r = Math.hypot(wx, wz);
        if (r > radius) continue;
        const a = Math.min(1, amount(r));
        if (!(a > 0)) continue;
        const k = (j * this.size + i) * 4 + ch;
        if (a * a <= d[k]! * d[k]! + d[k + 1]! * d[k + 1]!) continue;
        // Away from the spot; right under it, a direction of its own per texel (the blades splay).
        let ux: number;
        let uz: number;
        if (r > c * 0.35) {
          ux = wx / r;
          uz = wz / r;
        } else {
          const t = (i * 12.9898 + j * 78.233) % (Math.PI * 2);
          ux = Math.cos(t);
          uz = Math.sin(t);
        }
        d[k] = ux * a;
        d[k + 1] = uz * a;
        if (i < this.lo[j]!) this.lo[j] = i;
        if (i > this.hi[j]!) this.hi[j] = i;
        if (a > this.most) this.most = a;
        this.dirty = true;
      }
    }
  }
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** How wide a spot presses (m): a character standing, crouched or prone, and a wheel at least. */
export const TREAD = { stand: 0.7, crouch: 0.8, prone: 1.1, wheel: 0.5 } as const;

/** A character's spot by its stance (0 standing, 1 crouched, 2 prone). */
export function treadRadius(stance = 0): number {
  return stance === 2 ? TREAD.prone : stance === 1 ? TREAD.crouch : TREAD.stand;
}

const perScene = new WeakMap<Scene, GrassBend>();

/** The scene's bend field (made by the first environment materials, at their tier). */
export function grassBendFor(scene: Scene, tier: BendTier): GrassBend {
  let b = perScene.get(scene);
  if (!b) perScene.set(scene, (b = new GrassBend(scene, tier)));
  return b;
}

/** The scene's bend field if it has plants that read one (the view treads only then). */
export function grassBendIn(scene: Scene): GrassBend | null {
  return perScene.get(scene) ?? null;
}

/** The bend field of one scene, as a texture the wind shader reads, stepped and uploaded before each frame. */
export class GrassBend {
  readonly field: BendField;
  readonly texture: RawTexture;
  /** What the shader reads: the field's corner (x, z), 1 / its width, and 1 while anything is bent (else 0: no lookup). */
  readonly params: [number, number, number, number] = [0, 0, 1, 0];
  /** Players and wheels tread (not on Low, or with `?perfoff=grassbend`); blasts always do. */
  treads: boolean;
  private readonly bytes: Uint8Array;

  constructor(
    private readonly scene: Scene,
    tier: BendTier,
  ) {
    this.field = new BendField(tier.size, tier.cell);
    this.treads = tier.treads;
    this.bytes = new Uint8Array(tier.size * tier.size * 4).fill(128);
    this.texture = RawTexture.CreateRGBATexture(this.bytes, tier.size, tier.size, scene, false, false, Texture.BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE);
    this.texture.name = 'grassBend';
    this.texture.wrapU = this.texture.wrapV = Texture.CLAMP_ADDRESSMODE;
    const tick = scene.onBeforeRenderObservable.add(() => this.frame(Math.min(0.1, scene.getEngine().getDeltaTime() / 1000)));
    // Browser tests (?test=1) read it: window.__grassBend.stats() (let go with the scene, so it never keeps one alive).
    const g = globalThis as unknown as { __grassBend?: GrassBend };
    // (Not for a scene already disposed: a Test ended while its ground was still loading makes its materials after the
    // scene went, its dispose never comes again, and the handle would keep the ended match in memory.)
    if (!scene.isDisposed && typeof location !== 'undefined' && new URLSearchParams(location.search).has('test')) g.__grassBend = this;
    scene.onDisposeObservable.addOnce(() => {
      scene.onBeforeRenderObservable.remove(tick);
      this.texture.dispose();
      perScene.delete(scene);
      if (g.__grassBend === this) delete g.__grassBend;
    });
  }

  /** What tests read: bent now, treads on, the texture's size, and the strongest bend at a world point (trample, blast). */
  stats(x?: number, z?: number): { active: boolean; treads: boolean; size: number; cell: number; tread: number; blast: number } {
    const f = this.field;
    const at = x !== undefined && z !== undefined ? f.at(x, z) : null;
    return { active: f.active, treads: this.treads, size: f.size, cell: f.cell, tread: at ? Math.hypot(...at.tread) : 0, blast: at ? Math.hypot(...at.blast) : 0 };
  }

  /** A player, bot or wheel at (x, z) (see BendField.tread); nothing on a tier without treads. */
  tread(x: number, z: number, radius: number, strength = 1): void {
    if (this.treads) this.field.tread(x, z, radius, strength);
  }

  blast(x: number, z: number, reach: number, strength: number): void {
    this.field.blast(x, z, reach, strength);
  }

  private frame(dt: number): void {
    const f = this.field;
    const cam = this.scene.activeCamera?.globalPosition;
    if (cam) f.follow(cam.x, cam.z);
    f.step(dt);
    if (f.dirty) {
      f.encode(this.bytes);
      this.texture.update(this.bytes);
    }
    const p = this.params;
    p[0] = f.ox;
    p[1] = f.oz;
    p[2] = 1 / f.span;
    p[3] = f.active ? 1 : 0;
  }
}
