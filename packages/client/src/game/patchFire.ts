import { perfOn } from './perfSwitches.ts';
import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial';
import { Effect } from '@babylonjs/core/Materials/effect';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ClusteredLightContainer } from '@babylonjs/core/Lights/Clustered/clusteredLightContainer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Constants } from '@babylonjs/core/Engines/constants';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { FX_MAP } from './fxMap.generated.ts';
import { reduceFlashing } from './reduceFlashing.ts';
import { loadGraphicsQuality, type GraphicsQuality } from './graphicsSettings.ts';
import { seeded } from './splatShapes.ts';
import { loadVfxPack, noiseTexture } from './godotVfx.ts';
import { fireHidesShading } from './shadingVeil.ts';
import type { Splats } from './splatDecals.ts';
import {
  burningShare,
  catchLevel,
  dyingLevel,
  ease,
  emberHeat,
  emberTexels,
  firesDrawn,
  flameShare,
  ignitionDelays,
  outAt,
  shapeSites,
  surfacePoint,
  swell,
} from './fireSpread.ts';
import { emberFar, emberSheet, type Embers } from './emberGlow.ts';
import { eyeDistance, eyeOf, inTurn, type Eyes } from './viewSeats.ts';

/**
 * Burning patches (owner, 2026-12-05: "oil drops look good, but the fire/ignite part doesnt, can we update that to
 * look better too?"; docs/LOOK.md, "Burning patches"). A fire zone burns over its patch's wrapped decal (the oil's own
 * splat, or the scorch laid under a molotov's fire):
 * - **the glow on the ground** is the decal's own: an ember glow over its shape (Splats.burn: an emissive mask, hot
 *   cracks in the thick middle, wandering slowly), the patch charring dark and matte as it burns, left as a scorch
 *   (Splats.toScorch) when it goes out;
 * - **flames** stand on sites in the patch's shape (fireSpread.ts): upright tongues licking up from their foot (Fire
 *   VFX's flame noise climbing through each, tearing its edge and splitting its tip), a bright yellow core low down,
 *   orange body and dark red tips; a low, see-through glowing bed at their feet over the thickest spots (still, swelling
 *   by a few per cent under 0.6 Hz: owner, 2026-12-10); a dark smoke column drifts with the wind,
 *   lit warm low down; small embers rise;
 * - **it catches** from where the flame or blast reached it, running across the patch over `spread` s, and **dies down
 *   unevenly** over its last `die` s;
 * - **a warm light**: a few pooled point lights (by graphics quality) on the nearest fires, swelling slowly, in the
 *   map's clustered light container (`lightHost`), so no material recompiles when the first fire starts.
 * Reduce flashing: no full-screen brightening (cards fade out near the camera, flames dimmer and slower), the glow and
 * light capped and eased in, their variation under 1 Hz and a few per cent. Cost: one draw per kind of card for every
 * fire together (thin instances), a cap on fires with flames and fewer flames with distance (docs/perf).
 */

interface FireData {
  spread: number;
  die: number;
  sites: { perM2: number; min: number; max: number };
  glow: { color: string; strength: number; calm: number; vary: number; char: number };
  /** The flames' look: a Fire VFX effect's flame and core materials (their noise and mask settings). */
  look: { pack: string; effect: string; flame: string; core: string };
  flames: { max: number; size: [number, number]; stretch: number; rise: [number, number]; tall: number; life: [number, number]; fade: number; calm: { bright: number; speed: number } };
  /** The low see-through glow at the flames' feet over the thickest spots (`width` m, `tall` times that high, at most `alpha`, swelling by `vary`). */
  bed: { count: number; width: number; tall: number; alpha: number; vary: number };
  smoke: { count: number; rise: number; life: [number, number]; size: [number, number]; alpha: number; color: string; lit: string; wind: [number, number] };
  embers: { count: number; life: [number, number]; near: number; calm: number };
  light: { pool: Record<GraphicsQuality, number>; color: string; intensity: number; reach: number; perRadius: number; vary: number; calm: number; ease: number };
  cap: Record<GraphicsQuality, number>;
  lod: { full: number; thin: number; far: number; range: number };
}

export const FIRE = (FX_MAP as unknown as { fire: FireData }).fire;

/** The ember glow's mask, texels across. */
const MASK = 48;

interface Site {
  x: number;
  y: number;
  z: number;
  thick: number;
  delay: number;
  out: number;
}

/** One flame of a fire (Fire VFX's way): a noisy card born on a lit site, rising, shrinking and cooling into smoke. */
interface Flame {
  site: number;
  /** 0..1 through its life (1: due for another site). */
  age: number;
  /** Seconds before its first flame (the slots start out of step). */
  wait: number;
  life: number;
  size: number;
  rise: number;
  vx: number;
  vz: number;
  /** Its noise offset (the pack's COLOR.r: each flame its own shape). */
  seed: number;
}

/** A low glowing bed over one of a fire's thickest spots (owner, 2026-12-10: small, low, see-through, slow). */
interface Core {
  site: number;
  size: number;
  seed: number;
}

interface Puff {
  x: number;
  y: number;
  z: number;
  ground: number;
  age: number;
  life: number;
  size: number;
  rot: number;
  seed: number;
}

/**
 * Smoke or dust that isn't a burning patch's (a blast's: blastMarks.ts): a plume rising off where it went up, warm
 * from below while its fire lasts, or a low ring of dust rolling out. Drawn with the patches' smoke cards.
 */
interface Drift {
  key: string;
  kind: 'plume' | 'ring' | 'fan';
  middle: { x: number; y: number; z: number };
  radius: number;
  k: number;
  born: number;
  /** Seconds it gives off puffs (a plume), or the ring's life. */
  seconds: number;
  /** Seconds its fire lights it from below (and holds a warm light). */
  heat: number;
  count: number;
  size: [number, number];
  life: [number, number];
  alpha: number;
  color: Color3;
  /** A ring's speed out (m/s). */
  speed: number;
  /** A roof over it (m, world): a plume spreads under it instead of rising through. */
  ceiling: number | null;
  puffs: (Puff & { vx: number; vz: number })[];
  debt: number;
  rnd: () => number;
  phase: number;
  level: number;
  ended: number | null;
}

/** What the lights go to: a burning patch, or a blast's fire under its smoke. */
interface Lit {
  key: string;
  middle: { x: number; y: number; z: number };
  radius: number;
  k: number;
  level: number;
  phase: number;
  ended: number | null;
}

interface Ember {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
}

interface Fire {
  key: string;
  splat: number;
  middle: { x: number; y: number; z: number };
  radius: number;
  /** Flames' height scale for its size. */
  k: number;
  born: number;
  /** Seconds left as the match last said. */
  left: number;
  /** When the zone went (ms), or null while it burns. */
  ended: number | null;
  sites: Site[];
  flames: Flame[];
  cores: Core[];
  puffs: Puff[];
  embers: Ember[];
  smokeDebt: number;
  emberDebt: number;
  rnd: () => number;
  phase: number;
  /** Its glow over its shape, the texels uploaded, the time they last were. */
  heat: ReturnType<typeof emberHeat> | null;
  thick: (i: number) => number;
  from: { u: number; v: number };
  mask: RawTexture | null;
  bytes: Uint8Array;
  maskAt: number;
  /** What the card works its glow out from (emberGlow.ts), or null: painted here. */
  glowNow: Embers | null;
  /** Its overall level shown (eased in as it catches, out as it dies). */
  level: number;
  /** Turns its patch to scorch when it is out (its patch was oil, or a scorch it keeps). */
  scorch: boolean;
  /** Counts its own seconds down and goes out by itself (a blast's small patches: no zone in the match). */
  timed: boolean;
  /**
   * How much of it is drawn (0..1), eased toward 1 while it is among the fires drawn (the cap, the range) and 0 when not:
   * a fire passed over by the cap, or one the camera walks past the range of, fades instead of popping in and out.
   */
  shown: number;
}

/** What it costs (the perf note). */
export interface FireStats {
  fires: number;
  drawn: number;
  flames: number;
  puffs: number;
  embers: number;
  lights: number;
  ms: number;
  maxMs: number;
  frames: number;
}

const hex = (h: string) => Color3.FromHexString(h);

/** Every burning patch in the match: started and ended by ZoneVisuals, drawn together every frame. */
/** The most fire lights a map's light container holds (its tile mask is sized with room for them: scenarioVisuals.ts). */
export const FIRE_LIGHTS_MAX = Math.max(0, ...Object.values(FIRE.light.pool));

/**
 * One bed's card this frame (owner, 2026-12-10: "really small/subtle low to the ground surface and have opacity so the
 * other texture shows"): `size` m wide at its spot's level `lv` (0..1), `bed.tall` times that high, at most `bed.alpha`
 * opaque, swelling by `bed.vary` at the calm swell's pace (under 0.6 Hz, with Reduce flashing on or off); null when out.
 */
export function bedCard(size: number, lv: number, shown: number, t: number, seed: number): { width: number; height: number; alpha: number } | null {
  const on = lv * shown;
  if (on <= 0.01) return null;
  const width = size * (0.8 + 0.2 * lv);
  return { width, height: width * FIRE.bed.tall, alpha: FIRE.bed.alpha * on * swell(t, seed * 6.283, FIRE.bed.vary, true) };
}

export class PatchFires {
  private readonly fires = new Map<string, Fire>();
  /** This frame's flame, core, smoke and ember cards (reset each frame, kept between them). */
  private readonly flList = new CardList();
  private readonly coList = new CardList();
  private readonly smList = new CardList();
  private readonly emList = new CardList();
  private flameMesh: Mesh | null = null;
  private coreMesh: Mesh | null = null;
  private smokeMesh: Mesh | null = null;
  private readonly drifts = new Map<string, Drift>();
  private readonly smokeColor = hex(FIRE.smoke.color);
  private emberMesh: Mesh | null = null;
  private readonly lights: { light: PointLight; level: number; fire: string | null }[] = [];
  private lightHostUsed: ClusteredLightContainer | null = null;
  /**
   * The map's clustered light container (scenarioVisuals.ts), where the fire lights go: a light in it changes no
   * material's shader (frozen static materials see it too), where a new scene light recompiles every lit material
   * (a hitch of several frames at the first fire) and a frozen one never sees it. No container (a map without lamps,
   * phones on Low, old GPUs): no fire light; the glow and the lit smoke carry it.
   */
  lightHost: (() => ClusteredLightContainer | null) | null = null;
  private readonly lightsReady = perfOn('firelights');
  private last = 0;
  /** The fires drawn last frame (firesDrawn's hold). */
  private drawnLast = new Set<string>();
  readonly stats: FireStats = { fires: 0, drawn: 0, flames: 0, puffs: 0, embers: 0, lights: 0, ms: 0, maxMs: 0, frames: 0 };
  /** The quality (tests and pictures may set it; else the saved setting). */
  quality: GraphicsQuality | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly splats: Splats | null,
  ) {}

  /** Fires burning now (going out ones too, until their smoke is gone). */
  get count(): number {
    return this.fires.size;
  }

  /** Burning, not yet out (tests). */
  get burning(): number {
    let n = 0;
    for (const f of this.fires.values()) if (f.ended === null) n++;
    return n;
  }

  /**
   * A patch catches fire: `splat` its patch's decal (or 0: a disc of `radius` stands in), `from` where it caught.
   * `scorch`: when it goes out, its patch stays as a scorch.
   */
  start(key: string, o: { splat: number; middle: { x: number; y: number; z: number }; radius: number; from: { x: number; z: number }; left: number; timed?: boolean }): void {
    this.end(key, false);
    const seed = Math.floor(Math.abs(o.middle.x * 73.1 + o.middle.z * 19.7 + o.middle.y * 7.3) * 1000) % 100000;
    const rnd = seeded(seed + 11);
    const surf = o.splat && this.splats ? this.splats.surface(o.splat) : null;
    const size = surf?.size ?? o.radius * 3.4;
    const shape = surf?.shape ?? null;
    // Its sites: inside its shape, on its decal (the road's top, the slope); a plain disc's without one.
    const area = shape ? size * size * burningShare(shape) : Math.PI * o.radius * o.radius;
    const n = Math.round(Math.max(FIRE.sites.min, Math.min(FIRE.sites.max, area * FIRE.sites.perM2)));
    const raw: { x: number; y: number; z: number; thick: number; u: number; v: number }[] = [];
    if (shape && surf) {
      for (const s of shapeSites(shape, n, seed)) {
        const p = surfacePoint(surf.pieces, s.u, s.v);
        if (p) raw.push({ ...p, thick: s.thick, u: s.u, v: s.v });
      }
    }
    if (!raw.length) {
      for (let i = 0; i < n; i++) {
        const a = rnd() * Math.PI * 2;
        const r = Math.sqrt(rnd()) * o.radius * 0.85;
        raw.push({ x: o.middle.x + Math.cos(a) * r, y: o.middle.y + 0.02, z: o.middle.z + Math.sin(a) * r, thick: 0.5 + 0.5 * (1 - r / o.radius), u: 0.5, v: 0.5 });
      }
    }
    const delays = ignitionDelays(raw, o.from, FIRE.spread, seed);
    const sites = raw.map((p, i) => ({ x: p.x, y: p.y, z: p.z, thick: p.thick, delay: delays[i]!, out: outAt(p.thick, rnd()) }));
    // Where it caught, in its decal's texture space (the glow's front runs from there): the nearest site's.
    let from = { u: 0.5, v: 0.5 };
    let bd = Infinity;
    for (const p of raw) {
      const d = Math.hypot(p.x - o.from.x, p.z - o.from.z);
      if (d < bd) {
        bd = d;
        from = { u: p.u, v: p.v };
      }
    }
    const heat = shape ? emberHeat(shape, MASK, seed) : null;
    const thick = shape
      ? (i: number) => {
          const row = Math.floor(i / MASK);
          const col = i % MASK;
          return shape.thick[Math.min(shape.size - 1, Math.floor(((row + 0.5) / MASK) * shape.size)) * shape.size + Math.min(shape.size - 1, Math.floor(((col + 0.5) / MASK) * shape.size))]!;
        }
      : () => 0;
    const k = Math.max(0.7, Math.min(FIRE.flames.tall, o.radius / 1.2));
    // Its flames' slots: as many as it has sites (up to the cap), each starting out of step with the others, all within
    // half the shortest tongue's life: a patch that catches shows its tongues at once (over a whole life, 30 slots
    // left a third of a second's young fire with a handful).
    const flames: Flame[] = Array.from({ length: Math.min(FIRE.flames.max, sites.length * 2) }, () => ({ site: -1, age: 1, wait: rnd() * FIRE.flames.life[0] * 0.5, life: 1, size: 0, rise: 0, vx: 0, vz: 0, seed: rnd() }));
    // Its cores over the thickest sites, apart from each other.
    const cores: Core[] = [];
    const byThick = sites.map((st, i) => ({ st, i })).sort((a, b) => b.st.thick - a.st.thick);
    for (const { st, i } of byThick) {
      if (cores.length >= FIRE.bed.count) break;
      if (cores.some((c) => Math.hypot(sites[c.site]!.x - st.x, sites[c.site]!.z - st.z) < FIRE.bed.width * k * 0.9)) continue;
      cores.push({ site: i, size: FIRE.bed.width * k * (0.65 + 0.35 * st.thick), seed: rnd() });
    }
    this.fires.set(key, {
      key,
      splat: o.splat,
      middle: o.middle,
      radius: o.radius,
      k,
      born: performance.now(),
      left: o.left,
      ended: null,
      sites,
      flames,
      cores,
      puffs: [],
      embers: [],
      smokeDebt: 0,
      emberDebt: 0,
      rnd,
      phase: rnd() * 10,
      heat,
      thick,
      from,
      mask: null,
      glowNow: null,
      bytes: new Uint8Array(MASK * MASK * 4),
      maskAt: -1e9,
      level: 0,
      scorch: true,
      timed: !!o.timed,
      shown: 0,
    });
  }

  /** The match's seconds left for a fire (its dying starts `die` s before the end). */
  set(key: string, left: number): void {
    const f = this.fires.get(key);
    if (f && f.ended === null) f.left = left;
  }

  /**
   * A fire's zone is gone: its flames stop, its smoke and embers finish, and its patch is left a scorch (`scorch`) or
   * let go (a new fire took its place).
   */
  end(key: string, scorch = true): void {
    const f = this.fires.get(key);
    if (!f || f.ended !== null) return;
    f.ended = performance.now();
    f.left = 0;
    f.scorch = scorch;
    if (f.splat && this.splats) {
      if (scorch) this.splats.toScorch(f.splat);
      else this.splats.burn(f.splat, null);
    }
    f.mask?.dispose();
    f.mask = null;
  }

  /** While the match loads: make the cards and build their shaders, so the first fire of a fight doesn't. */
  warm(): void {
    if (this.flameMesh) return;
    this.makeCards();
    for (const m of [this.flameMesh!, this.coreMesh!, this.smokeMesh!, this.emberMesh!]) {
      // (One empty card, still hidden, so the shader built is the thin-instanced one the fires draw with.)
      m.thinInstanceCount = 1;
      void m.material!.forceCompilationAsync(m, { useInstances: true }).catch(() => {});
    }
  }

  /**
   * A blast's smoke (blastMarks.ts): a plume `radius` across rising off `at` for `seconds`, drifting with the wind,
   * lit warm from below for its first `heat` s (with a light while it lasts); or (`kind` 'ring') a low ring of dust
   * rolling out from `at` at `speed` m/s for `seconds`; or (`kind` 'fan') the same dust only across a cone `angle` degrees
   * wide along `dir`, rolling on along it (the Repulsion Cannon's wave).
   */
  drift(key: string, o: { kind: 'plume' | 'ring' | 'fan'; at: { x: number; y: number; z: number }; radius: number; seconds: number; heat?: number; count: number; size: [number, number]; life: [number, number]; alpha: number; color: string; speed?: number; ceiling?: number | null; dir?: { x: number; z: number }; angle?: number }): void {
    const seed = Math.floor(Math.abs(o.at.x * 31.7 + o.at.z * 57.1 + o.at.y * 3.1) * 1000) % 100000;
    const rnd = seeded(seed + 5);
    const d: Drift = {
      key,
      kind: o.kind,
      middle: { ...o.at },
      radius: o.radius,
      k: Math.max(0.6, Math.min(2, o.radius / 1.4)),
      born: performance.now(),
      seconds: o.seconds,
      heat: o.heat ?? 0,
      count: o.count,
      size: o.size,
      life: o.life,
      alpha: o.alpha,
      color: hex(o.color),
      speed: o.speed ?? 0,
      ceiling: o.ceiling ?? null,
      puffs: [],
      debt: 0,
      rnd,
      phase: rnd() * 6.28,
      level: 0,
      ended: null,
    };
    if (o.kind === 'ring') {
      // The whole ring at once, round the blast, each puff rolling out and slowing.
      for (let i = 0; i < o.count; i++) {
        const a = (i / o.count) * Math.PI * 2 + rnd() * 0.3;
        const r = o.radius * (0.3 + rnd() * 0.2);
        const v = d.speed * (0.8 + rnd() * 0.4);
        d.puffs.push({ x: o.at.x + Math.sin(a) * r, y: o.at.y + 0.15, z: o.at.z + Math.cos(a) * r, ground: o.at.y, age: 0, life: o.seconds * (0.7 + rnd() * 0.3), size: 0.8 + rnd() * 0.4, rot: rnd() * 6.28, seed: rnd() * 100, vx: Math.sin(a) * v, vz: Math.cos(a) * v });
      }
    }
    if (o.kind === 'fan' && o.dir) {
      // A fan (the Repulsion Cannon's wave): the puffs across the cone's width at `radius` out, rolling on along it.
      const half = ((o.angle ?? 40) / 2) * (Math.PI / 180);
      const base = Math.atan2(o.dir.x, o.dir.z);
      for (let i = 0; i < o.count; i++) {
        const a = base + (((i + 0.5) / o.count) * 2 - 1) * half + (rnd() - 0.5) * 0.12;
        const r = o.radius * (0.7 + rnd() * 0.5);
        const v = d.speed * (0.8 + rnd() * 0.4);
        d.puffs.push({ x: o.at.x + Math.sin(a) * r, y: o.at.y + 0.15, z: o.at.z + Math.cos(a) * r, ground: o.at.y, age: 0, life: o.seconds * (0.7 + rnd() * 0.3), size: 0.8 + rnd() * 0.4, rot: rnd() * 6.28, seed: rnd() * 100, vx: Math.sin(a) * v, vz: Math.cos(a) * v });
      }
    }
    this.drifts.set(key, d);
  }

  /** Blasts' smoke and dust drifting now (tests). */
  get drifting(): number {
    return this.drifts.size;
  }

  /** Every fire gone at once (a new map). */
  clear(): void {
    for (const f of this.fires.values()) f.mask?.dispose();
    this.fires.clear();
    this.drifts.clear();
  }

  dispose(): void {
    this.clear();
    for (const m of [this.flameMesh, this.coreMesh, this.smokeMesh, this.emberMesh]) m?.dispose();
    const host = this.lightHostUsed;
    for (const l of this.lights) {
      if (host && !host.isDisposed()) host.removeLight(l.light);
      l.light.dispose();
    }
    this.lights.length = 0;
    this.lightHostUsed = null;
  }

  /** Draw every fire this frame: `cam` the camera's position, or every player's on a split screen (the nearest counts). */
  update(cam: Eyes): void {
    // (`?perfoff=firelights`: at the first fire, as before.)
    if (this.lightsReady) this.makeLights(FIRE.light.pool[this.quality ?? loadGraphicsQuality()], true);
    if (!this.fires.size && !this.drifts.size && !this.lights.some((l) => l.level > 0.001)) return;
    const t0 = performance.now();
    const now = t0;
    const dt = Math.min(0.1, Math.max(0, (now - (this.last || now)) / 1000));
    this.last = now;
    const calm = reduceFlashing();
    const quality = this.quality ?? loadGraphicsQuality();
    const list = [...this.fires.values()];
    const dist = list.map((f) => eyeDistance(cam, f.middle));
    const drawn = new Set(firesDrawn(dist.map((d, i) => (list[i]!.ended === null ? d : d + 1e-3)), FIRE.cap[quality], FIRE.lod.range, (i) => this.drawnLast.has(list[i]!.key), (i) => eyeOf(cam, list[i]!.middle)).map((i) => list[i]!.key));
    this.drawnLast = drawn;
    // This frame's cards, in lists kept from frame to frame (no new arrays a frame: big battles step 4).
    const fl = this.flList.reset();
    const co = this.coList.reset();
    const sm = this.smList.reset();
    const em = this.emList.reset();
    const glowCol = hex(FIRE.glow.color);
    let nf = 0;
    let np = 0;
    let ne = 0;
    for (const [i, f] of list.entries()) {
      if (f.timed && f.ended === null && (f.left -= dt) <= 0) this.end(f.key, true);
      const age = (now - f.born) / 1000;
      const dying = f.ended === null && f.left < FIRE.die;
      // Its overall level: up as it catches, down as it dies (each spot by its own moment, below).
      const want = f.ended !== null ? 0 : Math.min(1, catchLevel(age, 0, FIRE.spread + 0.2)) * (dying ? Math.max(0, f.left / FIRE.die) : 1);
      f.level = ease(f.level, want, dt, calm ? 4 : 8);
      if (f.ended === null) this.glow(f, age, now, calm, glowCol);
      const levels = f.sites.map((s) => (f.ended !== null ? 0 : catchLevel(age, s.delay) * dyingLevel(f.left, FIRE.die, s.out)));
      const on = drawn.has(f.key);
      // In and out of the fires drawn by fading, never at once (the cap, the range).
      f.shown = ease(f.shown, on ? 1 : 0, dt, 3 / FIRE.flames.fade);
      const share = on ? flameShare(dist[i]!, FIRE.lod) : 0;
      nf += this.flames(f, levels, share, dt, calm, fl);
      this.cores(f, levels, now, co);
      np += this.smoke(f, levels, on, dt, sm);
      ne += this.embers(f, levels, on && dist[i]! <= FIRE.embers.near ? (calm ? FIRE.embers.calm : 1) : 0, dt, calm, em);
      if (f.ended !== null && !f.puffs.length && !f.embers.length && (now - f.ended) / 1000 > 0.5) this.fires.delete(f.key);
    }
    for (const d of this.drifts.values()) {
      const dd = eyeDistance(cam, d.middle);
      // Thinning out over the last 10 m of the range, not gone at once at its edge.
      np += this.drifted(d, Math.max(0, Math.min(1, (FIRE.lod.range - dd) / 10)), dt, now, calm, sm, cam);
      if (!d.puffs.length && (now - d.born) / 1000 > Math.max(d.seconds, d.heat)) this.drifts.delete(d.key);
    }
    this.draw(fl, co, sm, em, calm);
    const lits: Lit[] = [...list, ...[...this.drifts.values()].filter((d) => d.heat > 0)];
    this.light(lits, lits.map((f) => eyeDistance(cam, f.middle)), cam, quality, calm, dt, now);
    const ms = performance.now() - t0;
    Object.assign(this.stats, { fires: this.fires.size, drawn: drawn.size, flames: nf, puffs: np, embers: ne, ms: this.stats.ms + ms, maxMs: Math.max(this.stats.maxMs, ms), frames: this.stats.frames + 1 });
  }

  /** Its ember glow on its decal: the mask over its shape (the front running from where it caught, then out spot by spot), its colour swelling slowly. */
  private glow(f: Fire, age: number, now: number, calm: boolean, col: Color3): void {
    if (!f.splat || !this.splats) return;
    const dyingK = f.left < FIRE.die ? 1 - f.left / FIRE.die : 0;
    const mix = 0.5 + 0.5 * Math.sin(now / 1000 * 0.35 + f.phase);
    // The card works the glow out: the patch's own picture is painted once (emberGlow.ts).
    if (this.emberShader && f.heat) {
      f.mask ??= this.maskOf(emberSheet(f.heat, f.thick, MASK));
      f.glowNow ??= { age: 0, spread: FIRE.spread, from: f.from, far: emberFar(f.from), mix: 0, dying: 0, color: [0, 0, 0] };
      f.glowNow.age = age;
      f.glowNow.mix = mix;
      f.glowNow.dying = dyingK;
      f.glowNow.color = [col.r, col.g, col.b];
    }
    const changing = age < FIRE.spread + 0.4 || dyingK > 0;
    if (!this.emberShader && f.heat && (changing || now - f.maskAt > 120)) {
      f.maskAt = now;
      emberTexels(f.heat, f.thick, MASK, { age, spread: FIRE.spread, from: f.from, mix, dying: dyingK, color: [col.r, col.g, col.b] }, f.bytes);
      if (!f.mask) f.mask = this.maskOf(f.bytes);
      else f.mask.update(f.bytes);
    }
    const strength = (calm ? FIRE.glow.calm : FIRE.glow.strength) * swell(now / 1000, f.phase, calm ? FIRE.glow.vary * 0.35 : FIRE.glow.vary, calm);
    // (Eased in over the spread: the mask's front brings it up spot by spot; this caps it as a whole.)
    const k = strength * Math.min(1, age / (FIRE.spread + 0.25));
    this.splats.burn(f.splat, { mask: f.mask, glow: k, char: Math.min(1, age / FIRE.glow.char), embers: f.glowNow });
  }

  private readonly emberShader = perfOn('embershader');

  private maskOf(bytes: Uint8Array): RawTexture {
    const t = new RawTexture(bytes, MASK, MASK, Constants.TEXTUREFORMAT_RGBA, this.scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    return t;
  }

  private pickSite(f: Fire, levels: readonly number[]): number {
    let total = 0;
    for (let i = 0; i < levels.length; i++) total += levels[i]! * f.sites[i]!.thick;
    if (total <= 1e-3) return -1;
    let r = f.rnd() * total;
    for (let i = 0; i < levels.length; i++) {
      r -= levels[i]! * f.sites[i]!.thick;
      if (r <= 0) return i;
    }
    return levels.length - 1;
  }

  /**
   * Its flames: each slot stands a tongue on a lit site (the thick ones more often) that grows, licks and dies down
   * over its short life, lifting off its foot at the end, then another; with distance fewer slots go again (a slot past
   * its share finishes its flame and rests: thinning out, never a pop). The flame's licks and sway are the shader's.
   * (Fire VFX's own fires are many small round noise cards filled in by Godot's glow pass; drawn as cards without it
   * they read as soft blobs, owner 2026-12-07, so the patches keep the pack's noise and colours on tongue-shaped cards.)
   */
  private flames(f: Fire, levels: readonly number[], share: number, dt: number, calm: boolean, out: CardList): number {
    const want = f.flames.length * share;
    const speed = calm ? FIRE.flames.calm.speed : 1;
    const [wx, wz] = FIRE.smoke.wind;
    let n = 0;
    for (let j = 0; j < f.flames.length; j++) {
      const fl = f.flames[j]!;
      if (fl.wait > 0) {
        fl.wait -= dt;
        continue;
      }
      fl.age += (dt * speed) / fl.life;
      if (fl.age >= 1) {
        fl.site = f.ended === null && j < want ? this.pickSite(f, levels) : -1;
        fl.age = fl.site < 0 ? 1 : 0;
        if (fl.site < 0) continue;
        const thick = f.sites[fl.site]!.thick;
        const [l0, l1] = FIRE.flames.life;
        const [s0, s1] = FIRE.flames.size;
        const [r0, r1] = FIRE.flames.rise;
        fl.life = (l0 + f.rnd() * (l1 - l0)) * (0.8 + 0.2 * f.k);
        fl.size = (s0 + f.rnd() * (s1 - s0)) * f.k * (0.55 + 0.45 * thick);
        fl.rise = (r0 + f.rnd() * (r1 - r0)) * f.k;
        fl.vx = (f.rnd() - 0.5) * 0.12;
        fl.vz = (f.rnd() - 0.5) * 0.12;
        fl.seed = f.rnd();
      }
      if (fl.site < 0) continue;
      const s = f.sites[fl.site]!;
      const lv = levels[fl.site]!;
      const x = fl.age;
      // Up quickly, a while at its height, down at the end (never a pop: 0 at both ends).
      const env = Math.sin(Math.PI * x) ** 0.6;
      const h = fl.size * FIRE.flames.stretch * (0.55 + 0.45 * env) * (0.5 + 0.5 * lv);
      const wd = fl.size * (0.75 + 0.25 * lv) * (0.85 + 0.15 * env);
      // Its foot on the patch, lifting off as it dies (a tongue torn away), leaning a little with the wind.
      const foot = s.y - 0.02 + fl.rise * x * x;
      const px = s.x + (fl.vx + wx * 0.3) * x;
      const pz = s.z + (fl.vz + wz * 0.3) * x;
      // Its heat (1 young to 0.45 old): the shader cools its colour toward red as it dies down.
      const heat = 1 - 0.55 * x;
      const w = env * Math.min(1, lv * 1.4) * f.shown;
      if (w <= 0.01) continue;
      out.push8(px, foot, pz, wd, h, heat, fl.seed, w);
      n++;
    }
    return n;
  }

  /**
   * Its low glowing beds at the flames' feet over its thickest spots (owner, 2026-12-10: the old hot cores, wide tongues
   * ~1 m across and 0.8 m tall licking at flame speed, read as a fast "pulsating and glowing mound"): a soft band
   * hugging the patch, see-through so the decal shows (at most `bed.alpha`), its edge still, swelling only by `bed.vary`
   * at the calm swell's pace (`bedCard`).
   */
  private cores(f: Fire, levels: readonly number[], now: number, out: CardList): void {
    for (const c of f.cores) {
      const b = bedCard(c.size, levels[c.site]!, f.shown, now / 1000, c.seed);
      if (!b) continue;
      const s = f.sites[c.site]!;
      out.push8(s.x, s.y - 0.01, s.z, b.width, b.height, 1, c.seed, b.alpha);
    }
  }

  /** A blast's plume or dust ring this frame (puffs into the smoke cards); `on` 0 past the distance drawn. */
  private drifted(d: Drift, on: number, dt: number, now: number, calm: boolean, out: CardList, cam: Eyes): number {
    const age = (now - d.born) / 1000;
    // Its fire under it: up over a few frames (calm: eased over 0.4 s), down over its `heat` s.
    const want = d.heat > 0 && age < d.heat ? 1 - age / d.heat : 0;
    d.level = ease(d.level, want, dt, calm ? 6 : 14);
    if (d.kind === 'plume' && age < d.seconds && on > 0) {
      // Puffs given off fast at first, tailing away.
      const rate = d.count / Math.max(0.5, d.seconds * 0.5);
      d.debt += dt * rate * Math.max(0, 1 - age / d.seconds) * 2;
      while (d.debt >= 1) {
        d.debt -= 1;
        const a = d.rnd() * 6.28;
        const r = d.radius * 0.35 * Math.sqrt(d.rnd());
        d.puffs.push({ x: d.middle.x + Math.sin(a) * r, y: d.middle.y + 0.3 + d.rnd() * d.radius * 0.4, z: d.middle.z + Math.cos(a) * r, ground: d.middle.y, age: 0, life: d.life[0] + d.rnd() * (d.life[1] - d.life[0]), size: 0.8 + d.rnd() * 0.4, rot: d.rnd() * 6.28, seed: d.rnd() * 100, vx: 0, vz: 0 });
      }
    }
    const [wx, wz] = FIRE.smoke.wind;
    ageOut(d.puffs, dt);
    for (const p of d.puffs) {
      if (d.kind !== 'plume') {
        // Rolling out low, slowing, lifting a little.
        const slow = Math.exp(-p.age * 2.2);
        p.x += p.vx * slow * dt;
        p.z += p.vz * slow * dt;
        p.y += 0.25 * dt;
      } else {
        const up = FIRE.smoke.rise * 1.2 * (1 - p.age * 0.5);
        const curl = Math.sin(p.seed + p.age * 3) * 0.2;
        p.x += (wx * (0.6 + 1.6 * p.age) + curl) * dt;
        p.z += (wz * (0.6 + 1.6 * p.age) - curl * 0.5) * dt;
        p.y += up * dt;
        if (d.ceiling !== null && p.y > d.ceiling - 0.4) {
          // Under a roof: it spreads along the ceiling.
          p.y = d.ceiling - 0.4;
          p.x += (p.x - d.middle.x) * 0.5 * dt;
          p.z += (p.z - d.middle.z) * 0.5 * dt;
        }
      }
      p.rot += dt * 0.12 * (p.seed > 50 ? 1 : -1);
      if (on <= 0) continue;
      const size = (d.size[0] + (d.size[1] - d.size[0]) * Math.sqrt(p.age)) * p.size;
      const a = d.alpha * Math.min(1, p.age / (d.kind !== 'plume' ? 0.08 : 0.15)) * (1 - p.age) ** 1.4;
      // A big puff thins out as the camera comes into it (the shader's own near fade is for small cards): from inside
      // a blast's smoke the view stays clear (the view's haze darkens it a little instead: blastHaze.ts).
      const dc = eyeDistance(cam, p);
      const k = Math.max(0, Math.min(1, (dc - size * 0.5) / (size * 0.7 + 1.5)));
      const a2 = a * k * k * (3 - 2 * k) * on;
      if (a2 < 0.004) continue;
      const warm = d.kind === 'plume' ? Math.max(0, 1 - (p.y - p.ground) / (1.6 * d.k)) * d.level : 0;
      out.push12(p.x, p.y, p.z, size, size * (d.kind !== 'plume' ? 0.6 : 1), a2, p.rot, warm, d.color.r, d.color.g, d.color.b, p.seed);
    }
    return on > 0 ? d.puffs.length : 0;
  }

  /** Its smoke: puffs off the flames' tops rising and drifting with the wind, growing and thinning. */
  private smoke(f: Fire, levels: readonly number[], on: boolean, dt: number, out: CardList): number {
    const [l0, l1] = FIRE.smoke.life;
    if (f.ended === null && on) {
      const lit = levels.reduce((s, x) => s + x, 0) / Math.max(1, levels.length);
      f.smokeDebt += (dt * FIRE.smoke.count * lit) / ((l0 + l1) / 2);
      while (f.smokeDebt >= 1) {
        f.smokeDebt -= 1;
        const si = this.pickSite(f, levels);
        if (si < 0) break;
        const s = f.sites[si]!;
        f.puffs.push({ x: s.x, y: s.y + 0.55 * f.k, z: s.z, ground: s.y, age: 0, life: l0 + f.rnd() * (l1 - l0), size: 0.8 + f.rnd() * 0.4, rot: f.rnd() * 6.28, seed: f.rnd() * 100 });
      }
    }
    const [wx, wz] = FIRE.smoke.wind;
    const [s0, s1] = FIRE.smoke.size;
    ageOut(f.puffs, dt);
    for (const p of f.puffs) {
      // Rising, slowing as it goes; the wind takes it more the higher it is; a slow curl.
      const up = FIRE.smoke.rise * (1 - p.age * 0.4);
      const curl = Math.sin(p.seed + p.age * 3) * 0.15;
      p.x += (wx * (0.4 + p.age) + curl) * dt;
      p.z += (wz * (0.4 + p.age) - curl * 0.5) * dt;
      p.y += up * dt;
      p.rot += dt * 0.15 * (p.seed > 50 ? 1 : -1);
      if (f.shown <= 0.01) continue;
      const size = (s0 + (s1 - s0) * Math.sqrt(p.age)) * p.size * (0.7 + 0.3 * f.k);
      const a = FIRE.smoke.alpha * Math.min(1, p.age / 0.2) * (1 - p.age) ** 1.3 * f.shown;
      // Warm low down, over the fire; its own dark grey higher up.
      const warm = Math.max(0, 1 - (p.y - p.ground) / (1.1 * f.k)) * f.level;
      out.push12(p.x, p.y, p.z, size, size, a, p.rot, warm, this.smokeColor.r, this.smokeColor.g, this.smokeColor.b, p.seed);
    }
    return f.shown > 0.01 ? f.puffs.length : 0;
  }

  /** Its embers: small sparks rising off lit sites, wobbling, fading. */
  private embers(f: Fire, levels: readonly number[], share: number, dt: number, calm: boolean, out: CardList): number {
    const [l0, l1] = FIRE.embers.life;
    if (f.ended === null && share > 0) {
      const lit = levels.reduce((s, x) => s + x, 0) / Math.max(1, levels.length);
      f.emberDebt += (dt * FIRE.embers.count * share * lit) / ((l0 + l1) / 2);
      while (f.emberDebt >= 1) {
        f.emberDebt -= 1;
        const si = this.pickSite(f, levels);
        if (si < 0) break;
        const s = f.sites[si]!;
        f.embers.push({ x: s.x, y: s.y + 0.2 + f.rnd() * 0.4 * f.k, z: s.z, vx: (f.rnd() - 0.5) * 0.5, vy: 1 + f.rnd() * 1.2, vz: (f.rnd() - 0.5) * 0.5, age: 0, life: l0 + f.rnd() * (l1 - l0) });
      }
    }
    const [wx, wz] = FIRE.smoke.wind;
    ageOut(f.embers, dt);
    let n = 0;
    for (const e of f.embers) {
      e.vy *= 1 - dt * 0.5;
      e.x += (e.vx + wx * 0.6 + Math.sin(e.age * 9 + e.life * 7) * 0.25) * dt;
      e.y += e.vy * dt;
      e.z += (e.vz + wz * 0.6 + Math.cos(e.age * 8 + e.life * 5) * 0.25) * dt;
      if (f.shown <= 0.01) continue;
      out.push8(e.x, e.y, e.z, 0.045, 0.045, (1 - e.age) * (calm ? 0.6 : 1) * f.shown, 0, 0);
      n++;
    }
    return n;
  }

  /** The cards of every fire, one draw for each kind. */
  private draw(fl: CardList, co: CardList, sm: CardList, em: CardList, calm: boolean): void {
    if (!this.flameMesh) {
      if (!fl.n && !co.n && !sm.n && !em.n) return;
      this.makeCards();
    }
    const t = performance.now() / 1000;
    for (const m of [this.flameMesh, this.coreMesh, this.smokeMesh, this.emberMesh]) {
      const mat = m!.material as ShaderMaterial;
      mat.setFloat('u_time', t);
      mat.setFloat('u_gain', calm ? FIRE.flames.calm.bright : 1);
      mat.setFloat('u_speed', calm ? FIRE.flames.calm.speed : 1);
    }
    const lit = hex(FIRE.smoke.lit);
    // flames and cores: x y(foot) z width height heat seed w; smoke: x y z w h a rot warm r g b seed; embers: x y z w h a 0 0
    // (Written straight into the instance buffers at slot `k`.)
    const tongue = (o: Float64Array, i: number, md: CardBuffers, k: number) => {
      // The card's middle half its height above the foot (the shader stands it upright on that foot).
      card(md.matrix, k, o[i]!, o[i + 1]! + o[i + 4]! * 0.5, o[i + 2]!, o[i + 3]!, o[i + 4]!);
      put4(md.color, k, o[i + 6]!, 0, 0, o[i + 5]!);
      put4(md.extra, k, 0, 0, o[i + 7]!, 0);
    };
    this.fill(this.flameMesh!, fl, 8, tongue);
    this.fill(this.coreMesh!, co, 8, tongue);
    // (Each puff's own base colour: a fire's smoke, or a blast's dust; its own shape, kept for its life.)
    this.fill(this.smokeMesh!, sm, 12, (o, i, md, k) => {
      card(md.matrix, k, o[i]!, o[i + 1]!, o[i + 2]!, o[i + 3]!, o[i + 4]!);
      const w = o[i + 7]!;
      const r = o[i + 8]!;
      const g = o[i + 9]!;
      const b = o[i + 10]!;
      put4(md.color, k, r + (lit.r - r) * w, g + (lit.g - g) * w, b + (lit.b - b) * w, o[i + 5]!);
      put4(md.extra, k, o[i + 11]! * 0.37, o[i + 6]!, 0, 0);
    });
    this.fill(this.emberMesh!, em, 8, (o, i, md, k) => {
      card(md.matrix, k, o[i]!, o[i + 1]!, o[i + 2]!, o[i + 3]!, o[i + 4]!);
      put4(md.color, k, 1, 0.55, 0.2, o[i + 5]!);
      put4(md.extra, k, 0, 0, 0, 0);
    });
  }

  private makeCards(): void {
    this.flameMesh = this.cards('patchFlame', 'flame');
    this.coreMesh = this.cards('patchCore', 'core');
    this.smokeMesh = this.cards('patchSmoke', 'smoke');
    this.emberMesh = this.cards('patchEmber', 'ember');
    // The flames' noise and mask: the Fire VFX effect's own (content/vfx.json map.fire.look), once its pack is in.
    const { pack, effect, flame, core } = FIRE.look;
    void loadVfxPack(pack).then((p) => {
      const fx = p?.effects[effect];
      if (!fx || !this.flameMesh || this.flameMesh.isDisposed()) return;
      const mat = (node: string): Record<string, unknown> | null => {
        const n = fx.nodes.find((x) => x.name === node) as Record<string, unknown> | undefined;
        const m = ((n?.draw_pass_1 as Record<string, unknown> | undefined)?.material ?? (n?.mesh as Record<string, unknown> | undefined)?.material) as Record<string, unknown> | undefined;
        return m ?? null;
      };
      const num = (v: unknown, d: number) => (typeof v === 'number' ? v : d);
      const vec = (v: unknown, d: [number, number]): [number, number] => {
        const a = (v as { '@Vector2'?: number[] } | undefined)?.['@Vector2'];
        return a ? [a[0]!, a[1]!] : d;
      };
      const col = (v: unknown, d: [number, number, number]): [number, number, number] => {
        const a = (v as { '@Color'?: number[] } | undefined)?.['@Color'];
        return a ? [a[0]!, a[1]!, a[2]!] : d;
      };
      for (const [mesh, spec] of [[this.flameMesh, mat(flame)], [this.coreMesh, mat(core)]] as const) {
        if (!mesh || !spec) continue;
        const sm = mesh.material as ShaderMaterial;
        sm.setTexture('noise1', noiseTexture(this.scene, (spec['shader_parameter/noise_texture_1'] ?? null) as Record<string, unknown> | null));
        sm.setTexture('noise2', noiseTexture(this.scene, (spec['shader_parameter/noise_texture_2'] ?? null) as Record<string, unknown> | null));
        const ts = vec(spec['shader_parameter/texture_scale'], [1, 1]);
        sm.setFloat('u_tsx', ts[0]);
        sm.setFloat('u_tsy', ts[1]);
        const c = col(spec['shader_parameter/smoke_color'], [0.3, 0.21, 0.21]);
        sm.setColor3('u_smokeCol', new Color3(c[0], c[1], c[2]));
        mesh.metadata.ready = true;
      }
    });
  }

  private fill(mesh: Mesh, src: CardList, stride: number, put: (o: Float64Array, i: number, md: CardBuffers, k: number) => void): void {
    const n = src.n / stride;
    const md = mesh.metadata as CardBuffers;
    if (n > md.cap) {
      md.cap = Math.max(n, md.cap * 2);
      setBuffers(mesh, md);
    }
    const o = src.a;
    for (let k = 0; k < n; k++) put(o, k * stride, md, k);
    mesh.thinInstanceCount = n;
    mesh.isVisible = n > 0;
    if (n) {
      mesh.thinInstanceBufferUpdated('matrix');
      mesh.thinInstanceBufferUpdated('pcolor');
      mesh.thinInstanceBufferUpdated('pextra');
    }
  }

  private cards(name: string, kind: 'flame' | 'core' | 'smoke' | 'ember'): Mesh {
    registerShaders();
    const mesh = new Mesh(name, this.scene);
    const vd = new VertexData();
    // Every card centred on its spot, turned to the camera.
    const y0 = -0.5;
    vd.positions = [-0.5, y0, 0, 0.5, y0, 0, 0.5, y0 + 1, 0, -0.5, y0 + 1, 0];
    vd.uvs = [0, 0, 1, 0, 1, 1, 0, 1];
    vd.normals = [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1];
    vd.indices = [0, 2, 1, 0, 3, 2];
    vd.applyToMesh(mesh);
    const mat = new ShaderMaterial(`${name}Mat`, this.scene, { vertex: 'patchFire', fragment: 'patchFire' }, {
      attributes: ['position', 'uv', 'pcolor', 'pextra'],
      uniforms: ['world', 'view', 'viewProjection', 'eye', 'u_time', 'u_gain', 'u_speed', 'u_tsx', 'u_tsy', 'u_smokeCol'],
      samplers: kind === 'flame' || kind === 'core' ? ['noise1', 'noise2'] : [],
      defines: [`#define ${kind.toUpperCase()}`],
      needAlphaBlending: true,
    });
    mat.backFaceCulling = false;
    mat.disableDepthWrite = true;
    // Flames are drawn over what is behind them (they cool into dark smoke at their tips, Fire VFX's way); embers add light.
    mat.alphaMode = kind === 'ember' ? Constants.ALPHA_ADD : Constants.ALPHA_COMBINE;
    fireHidesShading(mat);
    if (kind === 'flame' || kind === 'core') {
      // Until the pack's own noise is in (makeCards), a plain one of the same kind.
      const plain = noiseTexture(this.scene, { noise: { noise_type: 1, fractal_type: 2, fractal_octaves: 3, seed: 5 } });
      mat.setTexture('noise1', plain);
      mat.setTexture('noise2', plain);
      mat.setFloat('u_tsx', 1);
      mat.setFloat('u_tsy', 1);
      mat.setColor3('u_smokeCol', new Color3(0.3, 0.21, 0.21));
    }
    mat.onBindObservable.add(() => {
      const cam = this.scene.activeCamera;
      if (cam) mat.getEffect()?.setVector3('eye', cam.globalPosition);
    });
    mesh.material = mat;
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    const md: CardBuffers = { effect: true, castsNoShadow: true, cap: 64, ready: false, matrix: new Float32Array(0), color: new Float32Array(0), extra: new Float32Array(0) };
    mesh.metadata = md;
    // After the splats on the ground (alphaIndex 0-1), so the patch never covers its own flames; the cores, then the
    // flames over them, the smoke over the flames it rises from, embers over all.
    mesh.alphaIndex = kind === 'core' ? 10 : kind === 'flame' ? 11 : kind === 'smoke' ? 12 : 13;
    setBuffers(mesh, md);
    mesh.thinInstanceCount = 0;
    mesh.isVisible = false;
    return mesh;
  }

  /**
   * The pool's lights, dark: made as soon as the map's light container is there, under the loading screen. A light made has
   * every surface asked again, and at a match's first fire that was a long picture (docs/perf/2026-12-28-stj-fight).
   */
  private makeLights(pool: number, wanted: boolean): void {
    const host = this.lightHost?.() ?? null;
    if (host !== this.lightHostUsed && this.lightHostUsed) {
      // The container went (a new view): its lights with it.
      for (const l of this.lights) l.light.dispose();
      this.lights.length = 0;
      this.lightHostUsed = null;
    }
    if (!this.lights.length && wanted && host && !host.isDisposed()) {
      // Made once, then kept in the container (intensity 0 when idle).
      this.lightHostUsed = host;
      for (let i = 0; i < pool; i++) {
        const light = new PointLight(`patchFireLight${i}`, new Vector3(0, -1000, 0), this.scene, true);
        light.diffuse = hex(FIRE.light.color);
        light.specular = hex(FIRE.light.color).scale(0.2);
        light.intensity = 0;
        light.range = FIRE.light.reach;
        if (!ClusteredLightContainer.IsLightSupported(light)) {
          light.dispose();
          break;
        }
        host.addLight(light);
        this.lights.push({ light, level: 0, fire: null });
      }
    }
  }

  /** The warm lights: the pool (by graphics quality) on the nearest fires, each swelling slowly, eased in and out. */
  private light(list: readonly Lit[], dist: readonly number[], cam: Eyes, quality: GraphicsQuality, calm: boolean, dt: number, now: number): void {
    const pool = FIRE.light.pool[quality];
    if (!pool) return;
    const near = list.map((f, i) => ({ f, d: dist[i]! })).filter((x) => x.f.ended === null && x.d < FIRE.lod.range).sort((a, b) => a.d - b.d);
    const lit = inTurn(near, (x) => eyeOf(cam, x.f.middle)).slice(0, pool);
    this.makeLights(pool, lit.length > 0);
    for (const l of this.lights) {
      const keep = lit.find((x) => x.f.key === l.fire);
      if (!keep) l.fire = null;
    }
    for (const x of lit) {
      if (this.lights.some((l) => l.fire === x.f.key)) continue;
      // A free light, or one that has faded out.
      const free = this.lights.find((l) => l.fire === null && l.level < 0.05);
      if (free) {
        free.fire = x.f.key;
        free.light.position.set(x.f.middle.x, x.f.middle.y + 0.7 + 0.3 * x.f.k, x.f.middle.z);
        free.light.range = FIRE.light.reach + FIRE.light.perRadius * x.f.radius;
      }
    }
    let n = 0;
    for (const l of this.lights) {
      const f = l.fire ? list.find((x) => x.key === l.fire) : null;
      const want = f ? f.level : 0;
      // Up over `ease` s; never a jump.
      l.level = ease(l.level, want, dt, 3 / FIRE.light.ease);
      const v = swell(now / 1000, f?.phase ?? 0, calm ? FIRE.light.calm : FIRE.light.vary, calm);
      l.light.intensity = FIRE.light.intensity * l.level * v;
      if (l.level > 0.01) n++;
    }
    this.stats.lights = n;
  }
}

interface CardBuffers {
  effect: true;
  castsNoShadow: true;
  cap: number;
  /** The pack's noise is in (flames and cores). */
  ready: boolean;
  matrix: Float32Array;
  color: Float32Array;
  extra: Float32Array;
}

/** A card kind's instance buffers, `cap` of them (grown as more are drawn). */
function setBuffers(mesh: Mesh, md: CardBuffers): void {
  md.matrix = new Float32Array(md.cap * 16);
  md.color = new Float32Array(md.cap * 4);
  md.extra = new Float32Array(md.cap * 4);
  mesh.thinInstanceSetBuffer('matrix', md.matrix, 16, false);
  mesh.thinInstanceSetBuffer('pcolor', md.color, 4, false);
  mesh.thinInstanceSetBuffer('pextra', md.extra, 4, false);
}

/** A card's instance matrix at slot `k`: its scale and where it stands (the shader turns it to the camera). */
function card(out: Float32Array, k: number, x: number, y: number, z: number, w: number, h: number): void {
  const o = k * 16;
  out[o] = w;
  out[o + 1] = 0;
  out[o + 2] = 0;
  out[o + 3] = 0;
  out[o + 4] = 0;
  out[o + 5] = h;
  out[o + 6] = 0;
  out[o + 7] = 0;
  out[o + 8] = 0;
  out[o + 9] = 0;
  out[o + 10] = 1;
  out[o + 11] = 0;
  out[o + 12] = x;
  out[o + 13] = y;
  out[o + 14] = z;
  out[o + 15] = 1;
}

function put4(out: Float32Array, k: number, a: number, b: number, c: number, d: number): void {
  const o = k * 4;
  out[o] = a;
  out[o + 1] = b;
  out[o + 2] = c;
  out[o + 3] = d;
}

/** Ages each by `dt` over its life and drops the finished ones, in place, in order (what a filter did, without a new array a frame). */
export function ageOut<T extends { age: number; life: number }>(list: T[], dt: number): void {
  let kept = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i]!;
    if ((p.age += dt / p.life) < 1) list[kept++] = p;
  }
  list.length = kept;
}

/** A frame's card numbers (float64, as the plain arrays they were), kept and grown from frame to frame. */
export class CardList {
  a = new Float64Array(256);
  n = 0;
  reset(): this {
    this.n = 0;
    return this;
  }
  private room(k: number): number {
    const at = this.n;
    if (at + k > this.a.length) {
      const b = new Float64Array(Math.max(this.a.length * 2, at + k));
      b.set(this.a.subarray(0, at));
      this.a = b;
    }
    this.n = at + k;
    return at;
  }
  push8(a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number): void {
    const i = this.room(8);
    const o = this.a;
    o[i] = a;
    o[i + 1] = b;
    o[i + 2] = c;
    o[i + 3] = d;
    o[i + 4] = e;
    o[i + 5] = f;
    o[i + 6] = g;
    o[i + 7] = h;
  }
  push12(a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i2: number, j: number, k: number, l: number): void {
    const i = this.room(12);
    const o = this.a;
    o[i] = a;
    o[i + 1] = b;
    o[i + 2] = c;
    o[i + 3] = d;
    o[i + 4] = e;
    o[i + 5] = f;
    o[i + 6] = g;
    o[i + 7] = h;
    o[i + 8] = i2;
    o[i + 9] = j;
    o[i + 10] = k;
    o[i + 11] = l;
  }
}

let registered = false;
function registerShaders(): void {
  if (registered) return;
  registered = true;
  Effect.ShadersStore.patchFireVertexShader = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
#ifdef INSTANCES
attribute vec4 world0;
attribute vec4 world1;
attribute vec4 world2;
attribute vec4 world3;
#endif
attribute vec4 pcolor;
attribute vec4 pextra;
uniform mat4 world;
uniform mat4 view;
uniform mat4 viewProjection;
uniform vec3 eye;
varying vec2 vUV;
varying vec4 vColor;
varying vec4 vExtra;
varying float vNear;
void main(void) {
  mat4 fw = world;
#ifdef INSTANCES
  fw = world * mat4(world0, world1, world2, world3);
#endif
  vec3 centre = (fw * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float sx = length(fw[0].xyz);
  float sy = length(fw[1].xyz);
#if defined(FLAME) || defined(CORE)
  // A tongue stands upright on its foot, turned to the camera about the vertical; looked down on, it leans back a
  // little with the view so it never goes edge-on (a line) from above.
  vec3 to = eye - centre;
  vec3 right = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4, 0.0, 0.0));
  vec3 vup = vec3(view[0][1], view[1][1], view[2][1]);
  vec3 up = normalize(vec3(0.0, 1.0, 0.0) + vup * 0.6);
  vec3 foot = centre - vec3(0.0, 0.5 * sy, 0.0);
  vec3 wp = foot + right * position.x * sx + up * (position.y + 0.5) * sy;
#else
  vec3 right = vec3(view[0][0], view[1][0], view[2][0]);
  vec3 up = vec3(view[0][1], view[1][1], view[2][1]);
  float ca = cos(pextra.y);
  float sa = sin(pextra.y);
  vec2 q = vec2(position.x * ca - position.y * sa, position.x * sa + position.y * ca);
  vec3 wp = centre + right * q.x * sx + up * q.y * sy;
#endif
  vUV = uv;
  vColor = pcolor;
  vExtra = pextra;
  // Cards near the camera fade out (never a sheet of fire or smoke across the view).
  vNear = smoothstep(0.6, 2.2, distance(eye, wp));
  gl_Position = viewProjection * vec4(wp, 1.0);
}`;
  Effect.ShadersStore.patchFireFragmentShader = `
precision highp float;
varying vec2 vUV;
varying vec4 vColor;
varying vec4 vExtra;
varying float vNear;
uniform float u_time;
uniform float u_gain;
uniform float u_speed;
uniform float u_tsx;
uniform float u_tsy;
uniform vec3 u_smokeCol;
uniform sampler2D noise1;
uniform sampler2D noise2;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
#if defined(FLAME) || defined(CORE)
/**
 * A tongue of flame on its card (uv 0..1, its foot at v 0): wide at the foot, narrowing to a point, swaying more the
 * higher it is; Fire VFX's flame noise (noise1, the effect's flame texture) climbs through it, eating its edge into
 * licks and splitting its tip, so the shape keeps changing without ever popping. Its colour runs with how deep inside
 * the flame a point is: a yellow-white core low down, an orange body, deep red then the pack's smoke colour at the
 * tips. heat (1 young .. ~0.45 old) cools it; wide: its foot's width; core 1: a low hot bed (stubby, hotter).
 */
vec4 tongue(vec2 uv, float seed, float heat, float t, float wide, float core) {
  float y = uv.y;
  // Two scales of the pack's noise climbing up through it (the second faster and finer: the small licks).
  float n1 = texture2D(noise1, vec2(uv.x * 1.0 * u_tsx + seed * 3.7, y * 0.42 * u_tsy - t * 0.65)).r;
  float n3 = texture2D(noise1, vec2(uv.x * 2.2 * u_tsx - seed * 1.9, y * 1.1 * u_tsy - t * 1.5)).r;
  float n2 = texture2D(noise2, vec2(uv.x * 0.7 - seed * 2.3, y * 0.5 - t * 0.9)).r;
  // It sways more the higher it is, and its sides wobble with the fine noise (never straight).
  float sway = (n2 - 0.5) * 1.4 * y * y + sin(t * 2.3 + seed * 6.283) * 0.08 * y + (n3 - 0.5) * 0.4 * (0.3 + y);
  float x = (uv.x - 0.5) * 2.0 + sway;
  float w = wide * (1.0 - mix(0.88, 0.5, core) * pow(y, 0.6));
  float across = clamp(1.0 - abs(x) / max(w, 1e-3), 0.0, 1.0);
  float n = n1 * 0.55 + n3 * 0.45;
  // Full low down, eaten into licks higher up; its foot ragged and soft on the patch, never a flat edge.
  float field = pow(across, 0.7) * (1.0 - y) - (1.0 - n) * mix(0.3 + 0.8 * y, 0.2 + 0.5 * y, core);
  field *= smoothstep(0.0, 0.2 + 0.16 * n3, y);
  float a = smoothstep(0.0, 0.06, field);
  float hot = clamp(field * mix(2.3, 2.8, core) * (0.55 + 0.45 * heat), 0.0, 1.0);
  // A thin deep red rim, a saturated orange body, a yellow-orange core deep inside it low down.
  vec3 col = mix(vec3(0.5, 0.06, 0.01), vec3(0.86, 0.24, 0.02), smoothstep(0.0, 0.08, hot));
  col = mix(col, vec3(1.0, 0.45, 0.05), smoothstep(0.25, 0.6, hot));
  col = mix(col, vec3(1.0, 0.68, 0.2), smoothstep(0.65, 1.0, hot) * (1.0 - y));
  // Its upper part cools to a deep red, the very tips toward the pack's smoke colour where the flame is thin.
  col = mix(col, vec3(0.62, 0.1, 0.02), smoothstep(0.4, 0.85, y) * (1.0 - smoothstep(0.35, 0.85, hot)) * (1.0 - core));
  col = mix(col, u_smokeCol * 0.35, smoothstep(0.6, 1.0, y) * (1.0 - smoothstep(0.0, 0.3, hot)) * (1.0 - core));
  return vec4(col, a * mix(0.85, 1.0, heat));
}
#endif
void main(void) {
#ifdef FLAME
  float t = u_time * u_speed;
  vec4 f = tongue(vUV, vColor.r, vColor.a, t, 0.92, 0.0);
  gl_FragColor = vec4(f.rgb * u_gain, f.a * vExtra.z * vNear);
#endif
#ifdef CORE
  // The bed (patchFire.cores): a low soft band on the patch, highest in its middle, its top edge ragged from the pack's
  // noise but still (drifting a few hundredths of the noise a second); hotter low down and in the middle. Its swell is
  // the instance's alpha (bedCard), so nothing here moves fast.
  float drift = u_time * u_speed * 0.02;
  float n = texture2D(noise1, vec2(vUV.x * 0.8 * u_tsx + vColor.r * 3.7, vColor.r * 5.3 + drift)).r;
  float x = (vUV.x - 0.5) * 2.0;
  float top = (1.0 - x * x) * (0.6 + 0.4 * n);
  float a = smoothstep(0.0, 0.45, top - vUV.y) * (1.0 - smoothstep(0.75, 1.0, abs(x)));
  float hot = clamp((1.0 - vUV.y / max(top, 1e-3)) * (1.0 - abs(x)), 0.0, 1.0);
  vec3 col = mix(vec3(0.8, 0.22, 0.03), vec3(1.0, 0.55, 0.12), hot);
  gl_FragColor = vec4(col * u_gain, a * vExtra.z * vNear);
#endif
#ifdef SMOKE
  vec2 p = vUV * 2.0 - 1.0;
  float n = noise(p * 2.2 + vExtra.x) * 0.6 + noise(p * 4.5 - vExtra.x) * 0.4;
  float a = 1.0 - smoothstep(0.25, 1.0, length(p) + (n - 0.5) * 0.55);
  gl_FragColor = vec4(vColor.rgb, a * vColor.a * vNear);
#endif
#ifdef EMBER
  vec2 p = vUV * 2.0 - 1.0;
  float a = max(0.0, 1.0 - length(p));
  gl_FragColor = vec4(vColor.rgb * u_gain, a * a * vColor.a * vNear);
#endif
}`;
}
