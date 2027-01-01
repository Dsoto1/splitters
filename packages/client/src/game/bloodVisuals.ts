import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { DEFAULT_BLOOD, type BloodAmount, type BloodKind, type EffectsWorld, type Vec3 } from '@tiletrigger/shared';
import { MeshPool } from './meshPool.ts';
import { DEFAULT_MASK } from './viewSeats.ts';

const dropStep = new Vector3();
const dropDir = { x: 0, y: 0, z: 0 };
import type { SplatLook, Splats } from './splatDecals.ts';

/** The player's own switch (pause menu); the map's setting decides the rest. */
export const BLOOD_PREF_KEY = 'cs.blood';
export function bloodPreference(): boolean {
  try {
    return localStorage.getItem(BLOOD_PREF_KEY) !== 'off';
  } catch {
    return true;
  }
}

/**
 * How a character's blood is drawn (its `blood` kind; docs/CHARACTERS.md, "Blood"; null: the map's). `color` null is
 * the map's colour; `drops` scales the spray; `splats` leaves splats and a pool (liquids only); `puff` is the cloud at
 * the hit (a quick mist, a bone-dust cloud that drifts, a pale wisp that rises and lingers); `fx` a pack effect played
 * with it (content/vfx.json map.gameplay: oil's Electric FX sparks, a spirit's wisp); `wet` the splat sound on a kill.
 */
export interface BloodStyle {
  color: string | null;
  drops: number;
  splats: boolean;
  puff: PuffKind;
  fx?: 'blood.oil' | 'blood.spirit';
  wet: boolean;
}
type PuffKind = 'mist' | 'dust' | 'wisp';
const LIQUID = { drops: 1, splats: true, puff: 'mist', wet: true } as const;
const STYLES: Readonly<Record<BloodKind | 'map', BloodStyle>> = {
  map: { color: null, ...LIQUID },
  red: { color: DEFAULT_BLOOD.color, ...LIQUID },
  // MapMaker's quick picks (Alien, Coolant, Oil).
  green: { color: '#3f9b1f', ...LIQUID },
  blue: { color: '#2a7fd0', ...LIQUID },
  oil: { color: '#1b1b1f', ...LIQUID, drops: 0.8, fx: 'blood.oil' },
  // Bone dust: a few pale chips and a dusty cloud, no splats.
  bone: { color: '#d4c8aa', drops: 0.5, splats: false, puff: 'dust', wet: false },
  // Stone dust (a statue: Bronzer; owner, 2026-11-18): bone's chips and cloud, in grey.
  stone: { color: '#a6a39b', drops: 0.5, splats: false, puff: 'dust', wet: false },
  // A ghost: no drops, no splats; a white-grey wisp that rises and fades (and the pack's, tinted so; owner, 2026-11-18: softer, not a pure white burst).
  spirit: { color: '#c4c6ca', drops: 0, splats: false, puff: 'wisp', fx: 'blood.spirit', wet: false },
};
export const bloodStyle = (kind: BloodKind | null | undefined): BloodStyle => STYLES[kind ?? 'map'];

/** Each puff's start size (m), growth (m/s), rise (m/s), life (s) and how many: a quick mist, a drifting dust cloud, a wisp. */
const PUFFS: Readonly<Record<PuffKind, { size: number; grow: number; rise: number; life: number; count: number; easeIn: number }>> = {
  mist: { size: 0.15, grow: 2.2, rise: 0, life: 0.25, count: 1, easeIn: 0 },
  dust: { size: 0.22, grow: 1.1, rise: 0.35, life: 0.7, count: 2, easeIn: 0 },
  // Eased in over a fifth of a second (no pop, Reduce flashing or not), then fading as it rises.
  wisp: { size: 0.18, grow: 0.8, rise: 0.8, life: 0.9, count: 2, easeIn: 0.2 },
};

/** What a drop's landing leaves: a splat look and its colour. */
interface SplatKind {
  look: SplatLook;
  color: string;
}

interface Drop {
  mesh: Mesh;
  pos: Vector3;
  vel: Vector3;
  age: number;
  /** The splat its landing leaves (its kind's look and colour); null: none (bone chips). */
  splats: SplatKind | null;
  /** A flung drop's speck (m across, always laid: goo and acid, `fling`); 0: blood's (small, now and then). */
  speck: number;
}

interface Puff {
  mesh: InstancedMesh;
  age: number;
  kind: PuffKind;
}

/** A puff's opacity `age` seconds in: eased in (a wisp), then fading out over its life. */
export function puffAlpha(kind: PuffKind, age: number): number {
  const p = PUFFS[kind];
  const fade = Math.max(0, 1 - age / p.life);
  return p.easeIn > 0 ? Math.min(1, age / p.easeIn) * fade : fade;
}

const GRAVITY = 16;
const DROP_LIFE = 0.9;
/** Drops in the air at once at most (a 96-player brawl threw more than its pool held; past this nobody sees more). */
const MAX_DROPS = 500;
const MAX_MIST = 64;
/** Drops and mist are effects: no shadows from them or on them (see Atmosphere). */
const EFFECT = { effect: true };

/**
 * Light blood: a quick spray of droplets on a hit, a puff of mist, and small
 * splats where drops land (on floors and walls, along the shot), fading
 * after a few seconds. Colour and amount come from the map (green for
 * aliens, oil for robots, off for a clean map); players can switch it off.
 */
export class BloodVisuals {
  private drops: Drop[] = [];
  private mist: Puff[] = [];
  private readonly dropBase: Mesh;
  private readonly dropPool: MeshPool<Mesh>;
  /** Mist: GPU instances of one sphere, faded by their instance colour's alpha (one draw for them all). */
  private readonly mistBase: Mesh;
  private readonly mistPool: MeshPool<InstancedMesh>;
  private readonly dropMat: StandardMaterial;
  private readonly mistMat: StandardMaterial;
  private amount: BloodAmount = DEFAULT_BLOOD.amount;
  /** The map's colour: blood for anyone whose character has no `blood` of its own. */
  private mapColor = Color3.FromHexString(DEFAULT_BLOOD.color);
  private mapHex: string = DEFAULT_BLOOD.color;
  private readonly kindColors = new Map<string, Color3>();
  enabled = true;
  /** Plays a pack effect at a hit (content/vfx.json map.gameplay `blood.oil`, `blood.spirit`); View sets it (and calms it with Reduce flashing). */
  onFx: ((key: 'blood.oil' | 'blood.spirit', at: Vec3) => void) | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly physics: () => EffectsWorld | null,
    /** Where its splats are laid (wrapped decals, shared with the hazards' patches: splatDecals.ts). */
    private readonly splats: Splats | null = null,
  ) {
    this.dropMat = new StandardMaterial('bloodDrop', scene);
    this.mistMat = new StandardMaterial('bloodMist', scene);
    this.mistMat.alpha = 0.35;
    for (const m of [this.dropMat, this.mistMat]) m.specularColor = new Color3(0.25, 0.25, 0.25);
    // White materials, coloured per drop and puff (their instance colours multiply the lit colour and the emissive
    // alike, so a drop is lit as it was when the material carried the map's colour).
    this.dropMat.diffuseColor = Color3.White();
    this.dropMat.emissiveColor = new Color3(0.15, 0.15, 0.15);
    this.mistMat.diffuseColor = Color3.White();
    this.mistMat.emissiveColor = new Color3(0.2, 0.2, 0.2);
    this.dropBase = CreateSphere('bloodDropBase', { diameter: 1, segments: 3 }, scene);
    this.dropBase.material = this.dropMat;
    this.dropBase.isPickable = false;
    // Instances only draw while their source is enabled, so the source stays on, shrunk to nothing.
    this.dropBase.scaling.setAll(0);
    this.dropBase.alwaysSelectAsActiveMesh = true;
    this.dropBase.metadata = EFFECT;
    this.dropBase.registerInstancedBuffer('color', 4);
    this.dropBase.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.dropPool = new MeshPool(() => {
      const m = this.dropBase.createInstance('bloodDrop') as unknown as Mesh;
      m.isPickable = false;
      m.metadata = EFFECT;
      (m as unknown as InstancedMesh).instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_DROPS);
    this.mistBase = CreateSphere('bloodMistBase', { diameter: 1, segments: 4 }, scene);
    this.mistBase.material = this.mistMat;
    this.mistBase.isPickable = false;
    this.mistBase.metadata = EFFECT;
    this.mistBase.registerInstancedBuffer('color', 4);
    this.mistBase.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.mistBase.hasVertexAlpha = true;
    this.mistBase.scaling.setAll(0);
    this.mistBase.alwaysSelectAsActiveMesh = true;
    this.mistPool = new MeshPool(() => {
      const m = this.mistBase.createInstance('bloodMist');
      m.isPickable = false;
      m.metadata = EFFECT;
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_MIST);
    this.setLook(DEFAULT_BLOOD.color, DEFAULT_BLOOD.amount);
  }

  /** Build blood's shaders while the match loads (see MeshPool.warm): a drop and mist (the splats' are Splats.warm's). */
  warm(): void {
    this.dropPool.warm((m) => m.scaling.setAll(0.05));
    this.mistPool.warm((m) => m.scaling.setAll(0.3));
  }

  setLook(color: string, amount: BloodAmount): void {
    this.amount = amount;
    this.mapColor = Color3.FromHexString(color);
    this.mapHex = color;
  }

  /** The splat a style leaves: oil's own look for oil, else blood in its colour (the map's when it has none). */
  private splatOf(style: BloodStyle, kind: BloodKind | null): SplatKind {
    return { look: kind === 'oil' ? 'oil' : 'blood', color: style.color ?? this.mapHex };
  }

  /** Blood is drawn (the map allows it and the player hasn't switched it off). */
  get on(): boolean {
    return this.enabled && this.amount !== 'off';
  }

  /** A kill of a character of this kind makes the wet splat sound (blood is on and it bleeds a liquid). */
  wet(kind: BloodKind | null = null): boolean {
    return this.on && bloodStyle(kind).wet;
  }

  private colorOf(style: BloodStyle): Color3 {
    if (!style.color) return this.mapColor;
    let c = this.kindColors.get(style.color);
    if (!c) this.kindColors.set(style.color, (c = Color3.FromHexString(style.color)));
    return c;
  }

  /**
   * A hit at `at`, the shot travelling along `dir`; `strength` 1 for a bullet, more for big hits; `kind` what the
   * character hit bleeds (its `blood`; null: the map's); `mask` which views draw its drops and mist (view.ts bloodMask;
   * the splats they leave are everyone's).
   */
  hit(at: Vec3, dir: Vec3, strength = 1, kind: BloodKind | null = null, mask = DEFAULT_MASK): void {
    if (!this.on) return;
    const style = bloodStyle(kind);
    const color = this.colorOf(style);
    const heavy = this.amount === 'heavy';
    const n = Math.round((heavy ? 14 : 6) * Math.min(2.5, strength) * style.drops);
    const splats = style.splats ? this.splatOf(style, kind) : null;
    const d = new Vector3(dir.x, dir.y, dir.z).normalize();
    for (let i = 0; i < n; i++) {
      const v = d.scale(2 + Math.random() * 3 * strength).add(new Vector3((Math.random() - 0.5) * 3, Math.random() * 2.2, (Math.random() - 0.5) * 3));
      this.drop(new Vector3(at.x, at.y, at.z), v, color, splats, mask);
    }
    const puff = PUFFS[style.puff];
    for (let i = 0; i < puff.count && this.mist.length < MAX_MIST; i++) {
      const m = this.mistPool.take();
      m.scaling.setAll(puff.size);
      m.layerMask = mask;
      const c = m.instancedBuffers.color as Color4;
      c.set(color.r, color.g, color.b, puff.easeIn ? 0 : 1);
      // Further puffs of a cloud a little off the first, along the shot.
      const k = i * 0.12;
      m.position.set(at.x + d.x * k + (Math.random() - 0.5) * k, at.y + d.y * k + Math.random() * k, at.z + d.z * k + (Math.random() - 0.5) * k);
      this.mist.push({ mesh: m, age: 0, kind: style.puff });
    }
    if (style.fx) this.onFx?.(style.fx, at);
    if (!splats) return;
    // A splat on whatever is right behind the target, along the shot.
    const wall = this.physics()?.raycast(at, { x: d.x, y: d.y, z: d.z }, heavy ? 3 : 1.8);
    if (wall) this.splat(new Vector3(at.x + d.x * wall.dist, at.y + d.y * wall.dist, at.z + d.z * wall.dist), wall.normal, 0.25 + Math.random() * 0.2 * strength, splats, d);
  }

  /** A kill: a bigger burst, and a small pool on the ground under the body (liquids only). */
  kill(at: Vec3, kind: BloodKind | null = null): void {
    if (!this.on) return;
    this.hit(at, { x: 0, y: 0.4, z: 0 }, 1.6, kind);
    const style = bloodStyle(kind);
    if (!style.splats) return;
    const ground = this.physics()?.raycast(at, { x: 0, y: -1, z: 0 }, 3);
    if (ground) this.splat(new Vector3(at.x, at.y - ground.dist, at.z), ground.normal, this.amount === 'heavy' ? 0.9 : 0.55, this.splatOf(style, kind), null, true);
  }

  /**
   * Drops of another fluid flung out all round from a burst (chemBurst.ts: the Goo Gun's goo, the Acid Blaster's acid),
   * drawn whether or not blood is (they are the weapon's, not a body's): `n` drops at up to `speed` m/s, mostly outward
   * and up, each landing as a speck of `look` about `speck` m across (optional: a busy frame skips some, Splats.land).
   * `rnd`: their spread (seeded, so a burst looks the same each time).
   */
  fling(at: Vec3, color: string, look: SplatLook, n: number, speed: number, speck: number, rnd: () => number = Math.random): number {
    const c = this.colorOf({ color } as BloodStyle);
    let flung = 0;
    for (let i = 0; i < n && this.drops.length < MAX_DROPS; i++) {
      const a = rnd() * Math.PI * 2;
      const s = speed * (0.45 + 0.55 * rnd());
      const up = 0.25 + rnd() * 0.85;
      this.drop(new Vector3(at.x, at.y, at.z), new Vector3(Math.sin(a) * s, up * s, Math.cos(a) * s), c, { look, color }, DEFAULT_MASK, speck, 0.05 + rnd() * 0.05);
      flung++;
    }
    return flung;
  }

  private drop(pos: Vector3, vel: Vector3, color: Color3, splats: SplatKind | null, mask: number, speck = 0, size = 0.03 + Math.random() * 0.05): void {
    if (this.drops.length >= MAX_DROPS) return;
    const mesh = this.dropPool.take();
    mesh.scaling.setAll(size);
    mesh.layerMask = mask;
    mesh.position.copyFrom(pos);
    ((mesh as unknown as InstancedMesh).instancedBuffers.color as Color4).set(color.r, color.g, color.b, 1);
    this.drops.push({ mesh, pos, vel, age: 0, splats, speck });
  }

  /**
   * A splat (a wrapped decal: splatDecals.ts) of `radius` at `at` on a surface facing `normal`; `from` the way the
   * fluid was going (a splash runs on to a wall that way first). A kill's pool always lands (in a later frame when this one's splat time is spent); a hit's splats and the
   * drops' specks are skipped when the frame already built a few (a spray throws many).
   */
  private splat(at: Vector3, normal: Vec3, radius: number, kind: SplatKind, from: Vec3 | null = null, pool = false): void {
    // A decal's square is about 2.6 radii across for the old disc's spread (its blob and droplets inside).
    this.splats?.land(kind.look, at, normal, radius * 2.6, { color: kind.color, from, optional: !pool, later: pool, wall: radius > 0.2 });
  }

  /** Splats lying now (tests). */
  get splatCount(): number {
    return this.splats?.count ?? 0;
  }

  /** Move drops, fade mist and old splats. Call every frame. */
  update(dt: number): void {
    const physics = this.physics();
    // In place, with scratch for each drop's step (no new vectors or arrays a drop a frame: big battles step 4).
    const drops = this.drops;
    let kept = 0;
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i]!;
      d.age += dt;
      d.vel.y -= GRAVITY * dt;
      const step = d.vel.scaleToRef(dt, dropStep);
      const len = step.length();
      let hit = null;
      if (len > 0 && physics) {
        dropDir.x = step.x / len;
        dropDir.y = step.y / len;
        dropDir.z = step.z / len;
        hit = physics.raycast(d.pos, dropDir, len);
      }
      if (hit || d.age > DROP_LIFE) {
        if (hit && d.splats && (d.speck > 0 || Math.random() < 0.6)) this.splat(d.pos.add(step.scale(hit.dist / len)), hit.normal, d.speck > 0 ? (d.speck / 2.6) * (0.7 + 0.6 * Math.random()) : 0.05 + Math.random() * 0.09, d.splats, step.clone());
        this.dropPool.give(d.mesh);
        continue;
      }
      d.pos.addInPlace(step);
      d.mesh.position.copyFrom(d.pos);
      drops[kept++] = d;
    }
    drops.length = kept;
    const mist = this.mist;
    kept = 0;
    for (let i = 0; i < mist.length; i++) {
      const m = mist[i]!;
      m.age += dt;
      const p = PUFFS[m.kind];
      m.mesh.scaling.setAll(p.size + m.age * p.grow);
      m.mesh.position.y += p.rise * dt;
      (m.mesh.instancedBuffers.color as Color4).a = puffAlpha(m.kind, m.age);
      if (m.age < p.life) mist[kept++] = m;
      else this.mistPool.give(m.mesh);
    }
    mist.length = kept;
  }

  dispose(): void {
    for (const d of this.drops) d.mesh.dispose();
    for (const m of this.mist) m.mesh.dispose();
    for (const p of [this.dropPool, this.mistPool]) p.dispose();
    this.mistBase.dispose();
    this.dropBase.dispose();
    for (const m of [this.dropMat, this.mistMat]) m.dispose();
  }
}
