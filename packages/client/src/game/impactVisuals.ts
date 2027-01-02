import type { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { cloudReady } from './cloudShadows.ts';
import type { InstancedMesh } from '@babylonjs/core/Meshes/instancedMesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SURFACE_TYPES, type EffectsWorld, type SurfaceTypeId, type Vec3, type WorldBox } from '@tiletrigger/shared';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { governedBits } from './frameGovernor.ts';
import { MeshPool } from './meshPool.ts';
import { hidesShading } from './shadingVeil.ts';
import { mapLight, smokeTexture } from './smokeTexture.ts';
import { MARK_CELL, MARK_SIZE, MarkSheetPlugin, markPivot, pickMark, type MarkHit } from './bulletMarks.ts';
import { MARK_TONES, MARKS_PER_ROW, PLAIN_CELL } from './impactMarks.generated.ts';
import { perfOn } from './perfSwitches.ts';
import { versioned } from '../assetUrl.ts';
import { HoleBook, PROP_HOLE_CAP, PROP_HOLED_MAX, holeLook, type HoleLook } from './propHoles.ts';

const BASE = `${import.meta.env.BASE_URL}marks/`;

/** One object's holes on a block or a prop: a disc, a thin instance for each, and each one's tint and cell of the marks' picture (bulletMarks.ts; none with the plain holes). */
interface OwnHoles {
  mesh: Mesh;
  buf: Float32Array;
  stamps: Uint32Array;
  colors: Float32Array | null;
  cells: Float32Array | null;
}

/** How fast drawn rounds fly (m/s): slow enough to see leave the muzzle and land, fast enough to feel like bullets. */
export const BULLET_SPEED = 260;
/** Bullet holes kept on one block the scenario drives (holeOn; the oldest reused first). */
const MAX_BLOCK_HOLES = 48;

/** Bullet holes kept per match (oldest reused first). */
const MAX_HOLES = 700;

/**
 * One bullet hole as made (wallImpact, holeOn, holeOnProp), to take it away again or move it along its face (your own
 * round's predicted hole once the match has said where the round went: ownRounds.ts). Stale once its slot is reused or
 * its block or prop loses its holes: then removing or moving it does nothing.
 */
export interface HoleRef {
  readonly mesh: Mesh;
  readonly buf: Float32Array;
  readonly stamps: Uint32Array;
  readonly slot: number;
  readonly stamp: number;
  /** The level's holes (in world space, uploaded once a frame); else a block's or a prop's (in its own frame). */
  readonly level: boolean;
  /** The face's normal, world space (level holes) or the owner's frame. */
  readonly normal: Vec3;
}
let holeStamp = 0;
const STREAK_LENGTH = 2.2;
/** Dust with no surface given: the grey-brown it always was. */
const DUST = new Color3(0.55, 0.52, 0.47);
const dustColours = new Map<string, Color3>();
function dustColour(hex: string | undefined): Color3 {
  if (!hex) return DUST;
  let c = dustColours.get(hex);
  if (!c) dustColours.set(hex, (c = Color3.FromHexString(hex)));
  return c;
}

interface Bullet {
  /** Null for rounds that fly without a tracer (they still land). */
  mesh: InstancedMesh | null;
  from: Vector3;
  dir: Vector3;
  dist: number;
  travelled: number;
  /** m/s: real muzzle velocity for bullets (GUNPLAY_SPEC §4), BULLET_SPEED for everything else. */
  speed: number;
  /** Streak length (m): faster rounds draw longer streaks so they still read. */
  length: number;
  onArrive?: () => void;
  /** Where it flies to (world). */
  to: Vector3;
  /** The gun it leaves, asked once when the frame it first shows is drawn (settleStarts): its start goes on the muzzle as drawn. */
  start?: () => Vec3 | null;
}

/** Streak instances kept for reuse (pooled: automatic fire would otherwise create and dispose one per round). */
const MAX_POOLED_STREAKS = 256;
/** Sparks alive at once at most: a 96-player brawl threw 1,500, and past a few hundred more add nothing to see. */
const MAX_SPARKS = 600;
/** Chips (splinters, leaves, grit) from wall hits alive at once at most. */
const MAX_CHIPS = 300;
/** Dust puffs from wall hits, and smoke puffs, alive at once at most. */
const MAX_DUST = 200;
const MAX_PUFFS = 120;
/** A smoke puff's card against the width of the smoke in it: its picture fades to nothing well inside its edge. */
const SMOKE_CARD = 1.5;
/** A damaged vehicle's light smoke. */
export const VEHICLE_SMOKE = '#8c8884';
/** No shadows from effects or on them (see Atmosphere). */
const EFFECT = { effect: true };

interface Dust {
  mesh: InstancedMesh;
  age: number;
  life: number;
  grow: number;
}

interface Spark {
  mesh: InstancedMesh;
  pos: Vector3;
  vel: Vector3;
  age: number;
  life: number;
  /** Chips: how hard they fall (m/s²) and how fast the air slows them (per second): leaves flutter, grit drops. */
  fall: number;
  drag: number;
  /** Chips: how fast they tumble (rad/s about x and z). */
  spinX: number;
  spinZ: number;
}

/** How a surface's chips are shaped and fly, by the debris its type lists (content/surface-types.json). */
interface ChipKind {
  /** Scale on each axis against the chip box (1 × 0.35 × 0.5). */
  sx: number;
  sy: number;
  sz: number;
  fall: number;
  drag: number;
  spin: number;
  /** Throw speed against the default. */
  speed: number;
}
const CHIP_KINDS: Record<'splinters' | 'leaves' | 'grit' | 'clods' | 'shards', ChipKind> = {
  // Long thin slivers that spin fast.
  splinters: { sx: 1.25, sy: 0.4, sz: 0.3, fall: 9.8, drag: 1.5, spin: 14, speed: 1.1 },
  // Flat flakes that drift down slowly.
  leaves: { sx: 1.3, sy: 0.25, sz: 1.4, fall: 3.2, drag: 3.5, spin: 5, speed: 0.8 },
  // Chunky stone and brick grit that drops hard.
  grit: { sx: 0.75, sy: 1.6, sz: 1.1, fall: 12, drag: 1, spin: 8, speed: 1 },
  // Clods of earth, sand or snow thrown up and falling back.
  clods: { sx: 0.8, sy: 1.8, sz: 1.2, fall: 11, drag: 1.2, spin: 4, speed: 0.75 },
  // Thin bright slivers of glass or ice.
  shards: { sx: 1.2, sy: 0.2, sz: 0.8, fall: 10, drag: 1.2, spin: 16, speed: 1.2 },
};
function chipKind(surface: SurfaceTypeId | undefined): ChipKind {
  const t = surface ? SURFACE_TYPES[surface] : undefined;
  if (!t) return CHIP_KINDS.grit;
  const debris = t.impact.debris;
  if (debris.includes('splinters')) return CHIP_KINDS.splinters;
  if (debris.includes('leaves')) return CHIP_KINDS.leaves;
  if (t.impact.sound === 'glass' || t.impact.sound === 'ice') return CHIP_KINDS.shards;
  if (t.impact.sound === 'soft') return CHIP_KINDS.clods;
  return CHIP_KINDS.grit;
}
/** Under Reduce flashing a hit throws a third of its sparks (at least one where it had any), smaller and shorter-lived. */
export const calmSparks = (n: number): number => (n <= 0 ? 0 : Math.max(1, Math.round(n / 3)));
const scratchA = new Vector3();
const scratchB = new Vector3();

interface Puff {
  mesh: Mesh;
  age: number;
  life: number;
  grow: number;
  rise?: number;
  base?: number;
  /** Drift (m/s) that dies away over the puff's life (a muzzle's smoke rolling out). */
  drift?: Vector3;
  /** A soft picture turned to the camera (smoke), not a ball. */
  soft?: boolean;
}

/**
 * Drawn-only shot feedback: each round is a bright streak that flies from
 * the muzzle to where the shot landed, then the surface reacts: a bullet
 * hole that stays for the whole match, sparks and a puff of dust. Bodies
 * are handled by the caller (blood) through `onArrive`.
 */
export class ImpactVisuals {
  private bullets: Bullet[] = [];
  private readonly streakPool: MeshPool<InstancedMesh>;
  private sparks: Spark[] = [];
  /** Splinters, leaves and grit: lit flakes tinted per instance (the surface type's chip colour), falling like sparks. */
  private chips: Spark[] = [];
  private readonly chip: Mesh;
  private readonly chipPool: MeshPool<InstancedMesh>;
  private puffs: Puff[] = [];
  private readonly streak: Mesh;
  private readonly spark: Mesh;
  private readonly sparkPool: MeshPool<InstancedMesh>;
  /** Wall-hit dust: GPU instances of one sphere, faded by their instance colour's alpha (one draw for them all). */
  private readonly dust: Mesh;
  private readonly dustPool: MeshPool<InstancedMesh>;
  private dusts: Dust[] = [];
  /** Dust and smoke puffs (each its own mesh: they fade one by one). */
  private readonly puffPool: MeshPool<Mesh>;
  /** Soft smoke puffs (`smoke`): a card each, turned to whichever camera draws it. */
  private readonly smokePool: MeshPool<Mesh>;
  private readonly holes: Mesh;
  private readonly dustMat: StandardMaterial;
  private holeCount = 0;
  private holeNext = 0;
  /** Holes made since the last upload (first and last index): sent to the GPU once a frame, not the whole buffer per hit. */
  private holeDirty: [number, number] | null = null;
  private readonly holeMatrices = new Float32Array(MAX_HOLES * 16);
  /** Each level hole's tint (its surface's look, propHoles.ts holeLook): wood warm, metal bright, glass and ice frosted, soft ground dark. */
  private readonly holeColors = new Float32Array(MAX_HOLES * 4).fill(1);
  /** Which hole each level slot holds now (HoleRef.stamp). */
  private readonly holeStamps = new Uint32Array(MAX_HOLES);
  /** Each level hole's cell of the marks' picture (bulletMarks.ts). */
  private readonly holeCells = new Float32Array(MAX_HOLES).fill(PLAIN_CELL);
  /** The marks' material: every surface's marks and the plain hole on one picture; null: the plain hole alone, drawn in code. */
  private marks: StandardMaterial | null = null;
  private plain: StandardMaterial | null = null;
  /** How high what is drawn lies over the ground at a place (a walk or road, pathLift.ts; the level sets it): a hole in the ground lies on that. */
  drawnOver: ((at: Vec3) => number) | null = null;
  /** Holes taken away again (removeHole; tests). */
  holesRemoved = 0;
  /** Spent spark and chip records, reused (automatic fire into a wall would otherwise make objects every round). */
  private readonly sparkFree: Spark[] = [];
  private readonly dustFree: Dust[] = [];
  /** Holes on blocks the scenario drives, by the block's body (holeOn); they go with the block's meshes. */
  private readonly blockHoles = new WeakMap<Mesh, OwnHoles & { count: number; next: number }>();
  /** Holes on breakable props (propHoles.ts): which props have how many (a cap each, a budget of props), and their meshes. */
  private readonly propBook = new HoleBook<TransformNode>(PROP_HOLE_CAP, PROP_HOLED_MAX);
  private readonly propHoleMeshes = new Map<TransformNode, OwnHoles>();
  /** The hole decal tinted for a surface (wood, metal, stone), made once each. */
  private readonly holeLookMats = new Map<string, StandardMaterial>();

  constructor(
    private readonly scene: Scene,
    private readonly physics: () => EffectsWorld | null,
    /** Low graphics: the marks' picture at half the size. */
    private readonly small = false,
  ) {
    // Streaks: unit-length boxes along +z, tinted per instance.
    this.streak = CreateBox('bulletStreak', { width: 0.025, height: 0.025, depth: 1 }, scene);
    this.streak.bakeTransformIntoVertices(Matrix.Translation(0, 0, -0.5));
    const streakMat = new StandardMaterial('bulletStreakMat', scene);
    streakMat.disableLighting = true;
    streakMat.emissiveColor = Color3.White();
    this.streak.material = streakMat;
    this.streak.registerInstancedBuffer('color', 4);
    this.streak.instancedBuffers.color = new Color4(1, 0.9, 0.6, 1);
    this.prepareSource(this.streak);
    this.streakPool = new MeshPool(() => {
      const m = this.streak.createInstance('bullet');
      m.isPickable = false;
      return m;
    }, MAX_POOLED_STREAKS);

    this.spark = CreateSphere('impactSpark', { diameter: 1, segments: 2 }, scene);
    const sparkMat = new StandardMaterial('impactSparkMat', scene);
    sparkMat.disableLighting = true;
    sparkMat.emissiveColor = new Color3(1, 0.78, 0.35);
    this.spark.material = sparkMat;
    this.prepareSource(this.spark);
    this.sparkPool = new MeshPool(() => {
      const m = this.spark.createInstance('spark');
      m.isPickable = false;
      return m;
    }, MAX_SPARKS);
    this.chip = CreateBox('impactChip', { width: 1, height: 0.35, depth: 0.5 }, scene);
    const chipMat = new StandardMaterial('impactChipMat', scene);
    // White: each chip takes its colour from its instance (the surface type's `chip` colour, content/vfx.json).
    chipMat.diffuseColor = new Color3(1, 1, 1);
    chipMat.specularColor = Color3.Black();
    this.chip.material = chipMat;
    this.chip.metadata = EFFECT;
    this.chip.registerInstancedBuffer('color', 4);
    this.chip.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.prepareSource(this.chip);
    this.chipPool = new MeshPool(() => {
      const m = this.chip.createInstance('chip');
      m.isPickable = false;
      m.metadata = EFFECT;
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_CHIPS);
    this.puffPool = new MeshPool(() => {
      const m = CreateSphere('puff', { diameter: 1, segments: 4 }, scene);
      m.isPickable = false;
      m.metadata = EFFECT;
      return m;
    }, MAX_PUFFS);
    this.smokePool = new MeshPool(() => {
      const m = CreatePlane('smokePuff', { size: 1 }, scene);
      m.billboardMode = Mesh.BILLBOARDMODE_ALL;
      m.isPickable = false;
      m.metadata = EFFECT;
      return m;
    }, MAX_PUFFS);

    this.dustMat = new StandardMaterial('impactDustMat', scene);
    // White: each puff takes its colour from its instance (the surface it rose from: impactVisuals' DUST).
    this.dustMat.diffuseColor = new Color3(1, 1, 1);
    this.dustMat.specularColor = Color3.Black();
    this.dustMat.alpha = 0.5;
    this.dust = CreateSphere('impactDust', { diameter: 1, segments: 4 }, scene);
    this.dust.material = this.dustMat;
    this.dust.metadata = EFFECT;
    this.dust.registerInstancedBuffer('color', 4);
    this.dust.instancedBuffers.color = new Color4(1, 1, 1, 1);
    this.dust.hasVertexAlpha = true;
    this.prepareSource(this.dust);
    this.dustPool = new MeshPool(() => {
      const m = this.dust.createInstance('dust');
      m.isPickable = false;
      m.metadata = EFFECT;
      m.instancedBuffers.color = new Color4(1, 1, 1, 1);
      return m;
    }, MAX_DUST);

    // Bullet holes: one mesh, one thin instance per hole.
    this.holes = CreateDisc('bulletHoles', { radius: 0.05, tessellation: 10 }, scene);
    if (perfOn('surfacemarks')) this.marks = this.marksMaterial();
    this.holes.material = this.marks ?? this.plainMaterial();
    this.holes.isPickable = false;
    this.holes.alwaysSelectAsActiveMesh = true;
    this.holes.thinInstanceSetBuffer('matrix', this.holeMatrices, 16, false);
    this.holes.thinInstanceSetBuffer('color', this.holeColors, 4, false);
    this.holes.thinInstanceSetBuffer(MARK_CELL, this.holeCells, 1, false);
    this.drawHoles(0);
  }

  /** A hole's material on its picture: see-through as the picture is, hardly any shine, drawn over the face it lies on. */
  private decal(name: string, picture: Texture): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.diffuseTexture = picture;
    picture.hasAlpha = true;
    m.useAlphaFromDiffuseTexture = true;
    m.specularColor = new Color3(0.05, 0.05, 0.05);
    m.zOffset = -3;
    m.backFaceCulling = false;
    return m;
  }

  /** The plain hole, drawn in code. */
  private plainMaterial(): StandardMaterial {
    return (this.plain ??= this.decal('bulletHoleMat', holeTexture(this.scene)));
  }

  /** Every surface's marks. A picture that doesn't come: the plain hole, in every cell. */
  private marksMaterial(): StandardMaterial {
    const url = versioned(`${BASE}bullets${this.small ? '.low' : ''}.webp`);
    const failed = () => {
      if (this.holes.isDisposed() || !this.marks) return;
      this.useMarks(false);
    };
    const picture = new Texture(url, this.scene, false, false, Texture.TRILINEAR_SAMPLINGMODE, null, failed);
    picture.wrapU = picture.wrapV = Texture.CLAMP_ADDRESSMODE;
    const m = this.decal('bulletMarkMat', picture);
    new MarkSheetPlugin(m);
    return m;
  }

  /** The marks by surface, or the plain hole on every one; the level's holes go (the picture didn't come; a before and after). */
  useMarks(on: boolean): void {
    this.holeCount = 0;
    this.holeNext = 0;
    this.holeDirty = null;
    this.holeStamps.fill(0);
    this.drawHoles(0);
    for (const node of [...this.propHoleMeshes.keys()]) this.clearPropHoles(node);
    const was = this.marks;
    this.marks = on ? (was ?? this.marksMaterial()) : null;
    this.holes.material = this.marks ?? this.plainMaterial();
    if (!on) was?.dispose(false, true);
  }

  /** The level's mesh draws `n` holes. With none it is off: at a count of 0 Babylon draws the disc itself, a hole at the map's middle. */
  private drawHoles(n: number): void {
    this.holes.thinInstanceCount = n;
    this.holes.isVisible = n > 0;
  }

  /** Sources stay enabled (instances draw only while their source does) but shrunk away. */
  private prepareSource(m: Mesh): void {
    m.isPickable = false;
    m.alwaysSelectAsActiveMesh = true;
    m.scaling.setAll(0);
  }

  /**
   * A round flying from `from` to `to`; `onArrive` runs when it gets there.
   * `speed` is its real velocity (bullets) and `tracer: false` flies it
   * without a streak (tracer intervals, GUNPLAY_SPEC §31): it still lands.
   */
  fire(from: Vec3, to: Vec3, color: string, onArrive?: () => void, startAt = 0, opts: { speed?: number; tracer?: boolean; start?: (() => Vec3 | null) | null } = {}): void {
    const a = new Vector3(from.x, from.y, from.z);
    const d = new Vector3(to.x - from.x, to.y - from.y, to.z - from.z);
    const dist = d.length();
    if (dist < 0.05) {
      onArrive?.();
      return;
    }
    d.scaleInPlace(1 / dist);
    const speed = opts.speed ?? BULLET_SPEED;
    const length = Math.min(12, STREAK_LENGTH * Math.max(1, speed / BULLET_SPEED));
    if (opts.tracer === false) {
      this.bullets.push({ mesh: null, from: a, dir: d, dist, travelled: Math.min(startAt, dist * 0.5), speed, length, onArrive, to: new Vector3(to.x, to.y, to.z), ...(opts.start ? { start: opts.start } : {}) });
      return;
    }
    const mesh = this.streakPool.take();
    mesh.scaling.set(1, 1, 0.01);
    const c = Color3.FromHexString(color);
    // Brighter than the team colour, so rounds read against any background.
    mesh.instancedBuffers.color = new Color4(Math.min(1, c.r * 0.6 + 0.5), Math.min(1, c.g * 0.6 + 0.5), Math.min(1, c.b * 0.6 + 0.45), 1);
    // From +z to the flight direction directly: a look-at with an "up" breaks for shots fired
    // nearly straight up or down, which turned the streak sideways into a flat disc.
    mesh.rotationQuaternion = new Quaternion();
    Quaternion.FromUnitVectorsToRef(Vector3.Forward(), d, mesh.rotationQuaternion);
    mesh.position.copyFrom(a);
    // Your own rounds start a little out from the muzzle: right at the gun they'd smear across the view.
    this.bullets.push({ mesh, from: a, dir: d, dist, travelled: Math.min(startAt, dist * 0.5), speed, length, onArrive, to: new Vector3(to.x, to.y, to.z), ...(opts.start ? { start: opts.start } : {}) });
  }

  /** The last rounds' starts as settled, tracer or not (tests: the start against the muzzle as drawn that frame), newest last. */
  readonly settled: { from: Vec3; frame: number; n: number; tracer: boolean }[] = [];
  private settledCount = 0;

  /**
   * Tracers that leave a gun start on its muzzle as drawn (grips auto-fit, owner 2026-11-18: bullets out of the gun,
   * especially in third person). A shot is fired before the frame places the guns (your character's in third person
   * moves with you, everyone's with their aim), so the muzzle known then is the frame before's, up to 10 cm behind a
   * running gun. Run once the guns are placed (view.ts followMuzzles): each new tracer's start moves onto its gun's
   * muzzle, still flying to the same point (the hit comes from the aim, as before), the part already flown kept.
   */
  settleStarts(frame: number): void {
    for (const b of this.bullets) {
      if (!b.start) continue;
      const p = b.start();
      b.start = undefined;
      if (!p) continue;
      b.from.set(p.x, p.y, p.z);
      b.to.subtractToRef(b.from, b.dir);
      const dist = b.dir.length();
      if (dist < 0.05) continue;
      b.dir.scaleInPlace(1 / dist);
      b.dist = dist;
      b.travelled = Math.min(b.travelled, dist * 0.5);
      if (b.mesh) {
        Quaternion.FromUnitVectorsToRef(Vector3.Forward(), b.dir, b.mesh.rotationQuaternion ??= new Quaternion());
        const head = Math.min(b.travelled, b.dist);
        b.mesh.position.copyFrom(b.from.add(b.dir.scale(head)));
        b.mesh.scaling.z = Math.max(0.01, head - Math.max(0, head - b.length));
      }
      this.settled.push({ from: { x: p.x, y: p.y, z: p.z }, frame, n: ++this.settledCount, tracer: !!b.mesh });
      if (this.settled.length > 32) this.settled.shift();
    }
  }

  /** Where a shot ending at `to` (coming from `from`) hits the level, if it does: point and surface normal. */
  surfaceHit(from: Vec3, to: Vec3): { point: Vec3; normal: Vec3; box?: WorldBox; surface?: SurfaceTypeId } | null {
    const world = this.physics();
    if (!world) return null;
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const len = Math.hypot(d.x, d.y, d.z);
    if (len < 0.05) return null;
    const dir = { x: d.x / len, y: d.y / len, z: d.z / len };
    const hit = world.raycast(from, dir, len + 0.15);
    // Shots that ran out of range in the open, or stopped on something dynamic, leave no hole.
    if (!hit || Math.abs(hit.dist - len) > 0.35) return null;
    return { point: { x: from.x + dir.x * hit.dist, y: from.y + dir.y * hit.dist, z: from.z + dir.z * hit.dist }, normal: hit.normal, ...(hit.box ? { box: hit.box } : {}), ...(hit.surface ? { surface: hit.surface } : {}) };
  }

  /**
   * A round hitting a wall or floor: a hole that stays (not in foliage), sparks, chips and dust, as the surface type's
   * `style` says (content/vfx.json map.impacts and content/surface-types.json, game/fxMap.ts: metal throws sparks, wood
   * and bark long splinters, foliage leaves that flutter, stone and brick grit, soil clods, glass and ice shards, each
   * its own dust; `mark`: the marks of its surface, bulletMarks.ts; without, the plain hole tinted and sized for the
   * surface, propHoles.ts holeLook). `calm` (Reduce flashing) thins the
   * sparks to a third, smaller and shorter-lived. No allocation per hit: records and meshes come from pools.
   */
  wallImpact(point: Vec3, normal: Vec3, size = 1, style?: { surface?: SurfaceTypeId; sparks: number; dust: string | null; dustSize: number; chips?: number; chip?: string; hole?: boolean; calm?: boolean }, mark?: MarkHit | null): HoleRef | null {
    const n = scratchA.set(normal.x, normal.y, normal.z).normalize();
    const made = style?.hole !== false ? this.hole(point, n, size, style?.surface, mark) : null;
    this.impactBits(point, n, size, style);
    return made;
  }

  /** A wall impact's sparks, chips and dust (wallImpact). */
  private impactBits(point: Vec3, n: Vector3, size: number, style?: { surface?: SurfaceTypeId; sparks: number; dust: string | null; dustSize: number; chips?: number; chip?: string; calm?: boolean }): void {
    const calm = !!style?.calm;
    // While the frame governor cuts (frameGovernor.ts), a hit away from the camera throws fewer sparks and chips (at
    // most 60 % fewer); within GOVERN_NEAR every bit is thrown: near combat feedback is never cut.
    const thin = governedBits(this.scene.activeCamera?.globalPosition, point);
    const sparks = Math.round((calm ? calmSparks(style?.sparks ?? 5) : (style?.sparks ?? 5)) * thin);
    for (let i = 0; i < sparks && this.sparks.length < MAX_SPARKS; i++) {
      const mesh = this.sparkPool.take();
      mesh.scaling.setAll((0.025 + Math.random() * 0.02) * (calm ? 0.7 : 1));
      const s = this.sparkRecord(mesh, point.x + n.x * 0.03, point.y + n.y * 0.03, point.z + n.z * 0.03, (calm ? 0.12 : 0.18) + Math.random() * (calm ? 0.08 : 0.15));
      const k = 2 + Math.random() * 3;
      s.vel.set(n.x * k + (Math.random() - 0.5) * 4, n.y * k + Math.random() * 3, n.z * k + (Math.random() - 0.5) * 4);
      mesh.position.copyFrom(s.pos);
      this.sparks.push(s);
    }
    const chips = Math.round((style?.chips ?? 0) * thin);
    if (chips > 0) {
      const chipColour = dustColour(style?.chip);
      const kind = chipKind(style?.surface);
      for (let i = 0; i < chips && this.chips.length < MAX_CHIPS; i++) {
        const mesh = this.chipPool.take();
        const c = (0.035 + Math.random() * 0.035) * Math.min(1.4, size);
        mesh.scaling.set(c * kind.sx, c * kind.sy, c * kind.sz);
        mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        (mesh.instancedBuffers.color as Color4).set(chipColour.r, chipColour.g, chipColour.b, 1);
        const s = this.sparkRecord(mesh, point.x + n.x * 0.04, point.y + n.y * 0.04, point.z + n.z * 0.04, 0.45 + Math.random() * 0.35);
        const k = (1.5 + Math.random() * 2.5) * kind.speed;
        s.vel.set(n.x * k + (Math.random() - 0.5) * 3 * kind.speed, n.y * k + Math.random() * 2.5 * kind.speed, n.z * k + (Math.random() - 0.5) * 3 * kind.speed);
        s.fall = kind.fall;
        s.drag = kind.drag;
        s.spinX = kind.spin * (0.6 + Math.random() * 0.8);
        s.spinZ = kind.spin * 0.6 * (Math.random() - 0.5) * 2;
        if (kind === CHIP_KINDS.leaves) s.life += 0.5;
        mesh.position.copyFrom(s.pos);
        this.chips.push(s);
      }
    }
    if (style?.dust === null || this.dusts.length >= MAX_DUST) return;
    const dust = this.dustPool.take();
    dust.position.set(point.x + n.x * 0.12, point.y + n.y * 0.12, point.z + n.z * 0.12);
    dust.scaling.setAll(0.05);
    const c = dustColour(style?.dust);
    (dust.instancedBuffers.color as Color4).set(c.r, c.g, c.b, 1);
    const d = this.dustFree.pop() ?? { mesh: dust, age: 0, life: 0, grow: 0 };
    d.mesh = dust;
    d.age = 0;
    d.life = 0.45;
    d.grow = 0.5 * size * (style?.dustSize ?? 1);
    this.dusts.push(d);
  }

  /** A spark or chip record from the free list (or a new one while the list fills), at x, y, z, still. */
  private sparkRecord(mesh: InstancedMesh, x: number, y: number, z: number, life: number): Spark {
    const s = this.sparkFree.pop() ?? { mesh, pos: new Vector3(), vel: new Vector3(), age: 0, life: 0, fall: 14, drag: 0, spinX: 0, spinZ: 0 };
    s.mesh = mesh;
    s.pos.set(x, y, z);
    s.vel.set(0, 0, 0);
    s.age = 0;
    s.life = life;
    s.fall = 14;
    s.drag = 0;
    s.spinX = 9;
    s.spinZ = 6;
    return s;
  }

  /** Bits of glass off a pane that stopped a round (bulletproof glass, a pane about to break): pale shards, no hot sparks. */
  glassChips(point: Vec3, normal: Vec3, count = 4): void {
    this.wallImpact(point, normal, 0.8, { surface: 'glass', sparks: 0, dust: null, dustSize: 0, chips: count, chip: '#e4f0f4', hole: false });
  }

  /** A bullet hole that stays for the match (the oldest reused past MAX_HOLES), tinted and sized for its surface. */
  private hole(point: Vec3, n: Vector3, size: number, surface?: SurfaceTypeId, mark?: MarkHit | null): HoleRef {
    const look = holeLook(surface);
    const slot = this.holeNext;
    // A round ends on the bare ground, also where a walk or road is drawn over it.
    const up = n.y > 0.5 ? (this.drawnOver?.(point) ?? 0) : 0;
    const at = { x: point.x, y: point.y + up, z: point.z };
    if (mark && this.marks) markInto(this.holeMatrices, this.holeColors, this.holeCells, slot, at, n, size, mark, UP);
    else plainInto(this.holeMatrices, this.holeColors, this.holeCells, slot, at, n, size, look);
    const stamp = (this.holeStamps[slot] = ++holeStamp);
    this.holeDirty = this.holeDirty ? [Math.min(this.holeDirty[0], this.holeNext), Math.max(this.holeDirty[1], this.holeNext)] : [this.holeNext, this.holeNext];
    this.holeNext = (this.holeNext + 1) % MAX_HOLES;
    this.holeCount = Math.min(MAX_HOLES, this.holeCount + 1);
    this.drawHoles(this.holeCount);
    return { mesh: this.holes, buf: this.holeMatrices, stamps: this.holeStamps, slot, stamp, level: true, normal: { x: n.x, y: n.y, z: n.z } };
  }

  /** Whether a hole is still the one made (its slot not reused, its block or prop still holed). */
  holeLive(ref: HoleRef): boolean {
    return !ref.mesh.isDisposed() && ref.stamps[ref.slot] === ref.stamp;
  }

  /** Take a hole away (nothing if it is gone already). */
  removeHole(ref: HoleRef): void {
    if (!this.holeLive(ref)) return;
    ref.buf.fill(0, ref.slot * 16, ref.slot * 16 + 16);
    ref.stamps[ref.slot] = 0;
    this.holesRemoved++;
    this.holeUpdated(ref);
  }

  /** Slide a level hole along its face by `by` (world metres); false when it can't (gone, not the level's, or off its face). */
  moveHole(ref: HoleRef, by: Vec3): boolean {
    if (!ref.level || !this.holeLive(ref)) return false;
    const n = ref.normal;
    if (Math.abs(by.x * n.x + by.y * n.y + by.z * n.z) > 0.02) return false;
    const o = ref.slot * 16;
    ref.buf[o + 12]! += by.x;
    ref.buf[o + 13]! += by.y;
    ref.buf[o + 14]! += by.z;
    this.holeUpdated(ref);
    return true;
  }

  /** A disc for the holes on a block or a prop, `cap` of them at most, in its own frame. */
  private ownHoles(name: string, parent: TransformNode, cap: number, look: HoleLook): OwnHoles {
    const mesh = CreateDisc(name, { radius: 0.05, tessellation: 10 }, this.scene);
    mesh.material = this.marks ?? this.holeMaterial(look.key, look.tint);
    mesh.isPickable = false;
    // It catches shadows from its first frame: the atmosphere marks new meshes a frame later, and that one frame drew
    // it sunlit in the shade, with a program of its own, built in the middle of the fight.
    mesh.receiveShadows = true;
    mesh.parent = parent;
    const buf = new Float32Array(cap * 16);
    mesh.thinInstanceSetBuffer('matrix', buf, 16, false);
    const colors = this.marks ? new Float32Array(cap * 4).fill(1) : null;
    const cells = this.marks ? new Float32Array(cap).fill(PLAIN_CELL) : null;
    if (colors && cells) {
      mesh.thinInstanceSetBuffer('color', colors, 4, false);
      mesh.thinInstanceSetBuffer(MARK_CELL, cells, 1, false);
    }
    return { mesh, buf, stamps: new Uint32Array(cap), colors, cells };
  }

  /** One hole of a block's or a prop's: `k` its size against the world's, `mark` as in the world. */
  private ownHole(h: OwnHoles, slot: number, point: Vec3, normal: Vector3, size: number, k: number, look: HoleLook, mark: MarkHit | null | undefined, parent: TransformNode): void {
    if (!h.colors || !h.cells) {
      holeMatrix(point, normal, size * look.scale * k, 0.01 * k).copyToArray(h.buf, slot * 16);
      return;
    }
    if (mark) {
      // The round's way, the boards' and the level, in the owner's frame.
      const inv = parent.getWorldMatrix().clone().invert();
      const own = (v: Vec3) => Vector3.TransformNormal(new Vector3(v.x, v.y, v.z), inv).normalize();
      markInto(h.buf, h.colors, h.cells, slot, point, normal, size * k, { row: mark.row, dir: own(mark.dir), ...(mark.along ? { along: own(mark.along) } : {}) }, own(UP), 0.01 * k);
    } else plainInto(h.buf, h.colors, h.cells, slot, point, normal, size * k, look, 0.01 * k);
    h.mesh.thinInstanceBufferUpdated('color');
    h.mesh.thinInstanceBufferUpdated(MARK_CELL);
  }

  /** Where a hole is now (its matrix's translation: in its owner's frame for a block's or prop's), for tests. */
  holeAt(ref: HoleRef): Vec3 | null {
    if (!this.holeLive(ref)) return null;
    const o = ref.slot * 16;
    return { x: ref.buf[o + 12]!, y: ref.buf[o + 13]!, z: ref.buf[o + 14]! };
  }

  private holeUpdated(ref: HoleRef): void {
    if (ref.level) this.holeDirty = this.holeDirty ? [Math.min(this.holeDirty[0], ref.slot), Math.max(this.holeDirty[1], ref.slot)] : [ref.slot, ref.slot];
    else ref.mesh.thinInstanceBufferUpdated('matrix');
  }

  /**
   * A bullet hole on a block the scenario drives (blockHoles.ts): `point` and `normal` in the block body's own frame.
   * The holes are thin instances of a disc parented to the body, so they ride a mover and break away with the block;
   * up to MAX_BLOCK_HOLES a block (the oldest reused). Cleared when the block comes back (clearHolesOn).
   */
  holeOn(body: Mesh, point: Vec3, normal: Vec3, size: number, surface?: SurfaceTypeId | null, mark?: MarkHit | null): HoleRef {
    let h = this.blockHoles.get(body);
    const look = holeLook(surface);
    if (!h || h.mesh.isDisposed()) {
      h = { ...this.ownHoles(`${body.name}_holes`, body, MAX_BLOCK_HOLES, look), count: 0, next: 0 };
      this.blockHoles.set(body, h);
    }
    const n = new Vector3(normal.x, normal.y, normal.z).normalize();
    const slot = h.next;
    this.ownHole(h, slot, point, n, size, 1, look, mark, body);
    const stamp = (h.stamps[slot] = ++holeStamp);
    h.next = (h.next + 1) % MAX_BLOCK_HOLES;
    h.count = Math.min(MAX_BLOCK_HOLES, h.count + 1);
    h.mesh.thinInstanceCount = h.count;
    h.mesh.isVisible = true;
    h.mesh.thinInstanceBufferUpdated('matrix');
    return { mesh: h.mesh, buf: h.buf, stamps: h.stamps, slot, stamp, level: false, normal: { x: n.x, y: n.y, z: n.z } };
  }

  /** A block came back (respawned, shown again): it is whole, with no holes. */
  clearHolesOn(body: Mesh): void {
    const h = this.blockHoles.get(body);
    if (!h || h.count === 0) return;
    h.count = 0;
    h.next = 0;
    h.stamps.fill(0);
    if (h.mesh.isDisposed()) return;
    h.mesh.thinInstanceCount = 0;
    // (At a count of 0 Babylon draws the disc itself.)
    h.mesh.isVisible = false;
  }

  /** Bullet holes on a block the scenario drives (for tests). */
  holesOn(body: Mesh): number {
    return this.blockHoles.get(body)?.count ?? 0;
  }

  /**
   * A bullet hole on a breakable prop (propHoles.ts): `point` and `normal` in the prop root's own frame. Thin instances
   * of the wall decal under the root, so they ride the prop and go when it breaks (its root switched off); up to
   * PROP_HOLE_CAP a prop (the oldest reused) and PROP_HOLED_MAX props holed at once (the one holed longest ago gives
   * its holes up). The decal is tinted and sized by the prop's surface where it is known (holeLook).
   */
  holeOnProp(node: TransformNode, point: Vec3, normal: Vec3, size: number, surface: SurfaceTypeId | null, mark?: MarkHit | null): HoleRef {
    const { slot, count, evicted } = this.propBook.add(node);
    if (evicted) this.dropPropHoles(evicted);
    let h = this.propHoleMeshes.get(node);
    if (h && h.mesh.isDisposed()) {
      this.propHoleMeshes.delete(node);
      h = undefined;
    }
    const look = holeLook(surface);
    if (!h) {
      h = this.ownHoles(`${node.name}_holes`, node, PROP_HOLE_CAP, look);
      // Holes on a prop cast no shadow and stay out of the merged shadow proxies (a broken prop's would stay).
      h.mesh.metadata = { castsNoShadow: true, breakable: true };
      this.propHoleMeshes.set(node, h);
    }
    // The root is scaled with the prop: the hole is drawn its own size, a touch off the face, whatever the prop's scale.
    const k = 1 / (Math.abs(node.scaling.x) || 1);
    const n = new Vector3(normal.x, normal.y, normal.z).normalize();
    this.ownHole(h, slot, point, n, size, k, look, mark, node);
    const stamp = (h.stamps[slot] = ++holeStamp);
    h.mesh.thinInstanceCount = count;
    h.mesh.thinInstanceBufferUpdated('matrix');
    return { mesh: h.mesh, buf: h.buf, stamps: h.stamps, slot, stamp, level: false, normal: { x: n.x, y: n.y, z: n.z } };
  }

  /** A breakable prop broke or came back: no holes on it (its decal mesh goes, so the budget is free). */
  clearPropHoles(node: TransformNode): void {
    if (this.propBook.clear(node)) this.dropPropHoles(node);
  }

  /** Bullet holes on a breakable prop (for tests). */
  propHolesOn(node: TransformNode): number {
    return this.propBook.count(node);
  }

  /** Breakable props with holes now (for tests). */
  get holedProps(): number {
    return this.propBook.size;
  }

  private dropPropHoles(node: TransformNode): void {
    const h = this.propHoleMeshes.get(node);
    if (!h) return;
    this.propHoleMeshes.delete(node);
    if (!h.mesh.isDisposed()) h.mesh.dispose(false, false);
  }

  /** The wall decal's material, tinted for a surface look (shared by every prop of that look). */
  private holeMaterial(key: string, tint: readonly [number, number, number]): StandardMaterial {
    const base = this.plainMaterial();
    if (key === 'plain') return base;
    let m = this.holeLookMats.get(key);
    if (!m) {
      // The same decal texture (a clone would copy the texture too, as a blank canvas), tinted.
      m = new StandardMaterial(`bulletHoleMat_${key}`, this.scene);
      m.diffuseTexture = base.diffuseTexture;
      m.useAlphaFromDiffuseTexture = true;
      m.specularColor = base.specularColor.clone();
      m.zOffset = base.zOffset;
      m.backFaceCulling = false;
      m.diffuseColor = new Color3(tint[0], tint[1], tint[2]);
      this.holeLookMats.set(key, m);
      cloudReady(m);
    }
    return m;
  }

  /** A spray of hot sparks from a point (a badly damaged vehicle shorting out, a crash). */
  sparkBurst(at: Vec3, count: number, speed = 3): void {
    for (let i = 0; i < count && this.sparks.length < MAX_SPARKS; i++) {
      const mesh = this.sparkPool.take();
      mesh.scaling.setAll(0.03 + Math.random() * 0.03);
      const s = this.sparkRecord(mesh, at.x, at.y, at.z, 0.25 + Math.random() * 0.3);
      s.vel.set((Math.random() - 0.5) * speed * 2, Math.random() * speed * 1.4, (Math.random() - 0.5) * speed * 2);
      mesh.position.copyFrom(s.pos);
      this.sparks.push(s);
    }
  }

  private readonly puffMats = new Map<string, StandardMaterial>();

  /** A soft puff that grows, rises and fades (vehicle smoke and fire). */
  puff(at: Vec3, hex: string, size: number, life: number, rise: number, glow = false, drift?: Vec3): void {
    if (this.puffs.length >= MAX_PUFFS) return;
    let mat = this.puffMats.get(hex);
    if (!mat) {
      mat = this.puffMaterial(`puff_${hex}`, hex, glow);
      this.puffMats.set(hex, mat);
    }
    const mesh = this.takePuff(mat);
    mesh.position.set(at.x, at.y, at.z);
    mesh.scaling.setAll(size * 0.3);
    this.puffs.push({ mesh, age: 0, life, grow: size, rise, base: size * 0.3, ...(drift ? { drift: new Vector3(drift.x, drift.y, drift.z) } : {}) });
  }

  private readonly smokeMats = new Map<string, StandardMaterial>();

  /**
   * A puff of a damaged vehicle's light smoke: grows, rises and fades as `puff`'s, with the smoke grenade's soft picture
   * (smokePuff.ts) instead of a ball. It rises past the crew's own camera, where a ball showed as a see-through octagon
   * filling the sky (SEAT-SMOKE-BALLS, 2026-12-23).
   */
  smoke(at: Vec3, hex: string, size: number, life: number, rise: number): void {
    if (this.puffs.length >= MAX_PUFFS) return;
    const mat = this.smokeMaterial(hex);
    // Unlit, as bright as the map's light now (a running day), as the smoke grenade's cloud is.
    dustColour(hex).scaleToRef(mapLight(this.scene), mat.emissiveColor);
    const mesh = this.smokePool.take();
    mesh.material = mat;
    // (A card's picture is empty at its edge: drawn larger, its smoke is as wide as the ball was.)
    const across = size * SMOKE_CARD;
    mesh.position.set(at.x, at.y, at.z);
    mesh.scaling.setAll(across * 0.3);
    mesh.visibility = 0;
    this.puffs.push({ mesh, age: 0, life, grow: across, rise, base: across * 0.3, soft: true });
  }

  private smokeMaterial(hex: string): StandardMaterial {
    let mat = this.smokeMats.get(hex);
    if (mat) return mat;
    mat = new StandardMaterial(`smoke_${hex}`, this.scene);
    this.smokeMats.set(hex, hidesShading(mat));
    mat.disableLighting = true;
    mat.diffuseTexture = smokeTexture(this.scene);
    mat.useAlphaFromDiffuseTexture = true;
    mat.alpha = 0.75;
    mat.backFaceCulling = false;
    // (Cards over each other in any order cut no holes.)
    mat.disableDepthWrite = true;
    return mat;
  }

  /** A puff's material: its colour, lit, see-through (glowing ones in their own colour too). */
  private puffMaterial(name: string, hex: string, glow: boolean): StandardMaterial {
    const mat = new StandardMaterial(name, this.scene);
    mat.diffuseColor = Color3.FromHexString(hex);
    mat.specularColor = Color3.Black();
    if (glow) mat.emissiveColor = Color3.FromHexString(hex);
    mat.alpha = glow ? 0.85 : 0.55;
    cloudReady(mat);
    return mat;
  }

  private takePuff(mat: StandardMaterial): Mesh {
    const m = this.puffPool.take();
    m.material = mat;
    m.visibility = 1;
    return m;
  }

  /** Build the sparks' and dust's shaders while the match loads (see MeshPool.warm). */
  warm(): void {
    // (A streak's tint is in its shader from its second frame on: the first rounds of a match built that one.)
    this.streakPool.warm((m) => m.scaling.set(1, 1, 0.01));
    this.sparkPool.warm((m) => m.scaling.setAll(0.03));
    this.chipPool.warm((m) => m.scaling.setAll(0.03));
    this.dustPool.warm((m) => {
      m.scaling.setAll(0.3);
      (m.instancedBuffers.color as Color4).a = 0.5;
    });
    this.puffPool.warm((m) => {
      m.material = this.dustMat;
      m.scaling.setAll(0.3);
      m.visibility = 0.5;
    });
    this.smokePool.warm((m) => {
      m.material = this.smokeMaterial(VEHICLE_SMOKE);
      m.scaling.setAll(0.3);
      m.visibility = 0.5;
    });
  }

  /**
   * The loading gate's warm-up (GameView.prewarm): the holes' programs as a fight draws them, thin-instanced, the
   * level's material and a prop look's (docs/perf/2026-12-18-r03-shaders-after-gate.md: with no hole yet the level's
   * mesh had only been drawn without its instances, and a prop's holes not at all, so the first shots built both). Each
   * draws one hole of zero size (an all-zero matrix: nothing on screen) until the returned end. And a puff in a puff's
   * own material (its pool's warm-up drew it in the dust's, instance-coloured: St. Jasper's first smoking blast built
   * the plain one), a speck at the stage.
   */
  warmDraw(): () => void {
    if (this.holes.isDisposed()) return () => undefined;
    // (Slot 0 of the level's matrices is all zeros while there is no hole.)
    if (this.holeCount === 0) this.drawHoles(1);
    const prop = CreateDisc('bulletHolesWarm', { radius: 0.05, tessellation: 10 }, this.scene);
    const wood = holeLook('wood');
    prop.material = this.marks ?? this.holeMaterial(wood.key, wood.tint);
    prop.isPickable = false;
    prop.receiveShadows = true;
    prop.alwaysSelectAsActiveMesh = true;
    prop.metadata = { castsNoShadow: true };
    prop.thinInstanceSetBuffer('matrix', new Float32Array(16), 16, true);
    if (this.marks) {
      prop.thinInstanceSetBuffer('color', new Float32Array(4), 4, true);
      prop.thinInstanceSetBuffer(MARK_CELL, new Float32Array(1), 1, true);
    }
    const puffMat = this.puffMaterial('puff_warm', '#808080', false);
    const puff = this.takePuff(puffMat);
    puff.position.set(0, 0, 0);
    puff.scaling.setAll(0.001);
    puff.alwaysSelectAsActiveMesh = true;
    return () => {
      if (!this.holes.isDisposed() && this.holeCount === 0) this.drawHoles(0);
      prop.dispose();
      puff.alwaysSelectAsActiveMesh = false;
      puff.material = null;
      if (!puff.isDisposed()) this.puffPool.give(puff);
      puffMat.dispose();
    };
  }

  /**
   * A lost WebGL context came back (GameView): Babylon rebuilds each buffer from the last data it was handed, and
   * for a partial update (the level's holes: update) that is only the part updated (a buffer two holes long, which
   * the next hole overflowed) or nothing at all. The holes' buffers are set again, whole.
   */
  restored(): void {
    if (this.holes.isDisposed()) return;
    this.holes.thinInstanceSetBuffer('matrix', this.holeMatrices, 16, false);
    this.holes.thinInstanceSetBuffer('color', this.holeColors, 4, false);
    this.holes.thinInstanceSetBuffer(MARK_CELL, this.holeCells, 1, false);
    this.drawHoles(this.holeCount);
    this.holeDirty = null;
  }

  /** Bullet holes currently in the level (for tests). */
  get holesInLevel(): number {
    return this.holeCount;
  }

  /** Sparks, chips and dust puffs alive now, and records waiting for reuse (tests, the perf probe). */
  get live(): { sparks: number; chips: number; dust: number; spare: number } {
    return { sparks: this.sparks.length, chips: this.chips.length, dust: this.dusts.length, spare: this.sparkFree.length };
  }

  /** The tint of the level hole made `back` holes ago (0: the newest), for tests. */
  holeTint(back = 0): [number, number, number] {
    const i = (((this.holeNext - 1 - back) % MAX_HOLES) + MAX_HOLES) % MAX_HOLES;
    return [this.holeColors[i * 4]!, this.holeColors[i * 4 + 1]!, this.holeColors[i * 4 + 2]!];
  }

  /** The cell of the marks' picture the level hole made `back` holes ago shows (bulletMarks.ts), for tests. */
  holeCell(back = 0): number {
    return this.holeCells[(((this.holeNext - 1 - back) % MAX_HOLES) + MAX_HOLES) % MAX_HOLES]!;
  }

  /** The chips alive now: their scale (shape) and how they fall (tests). */
  chipShapes(): { x: number; y: number; z: number; fall: number }[] {
    return this.chips.map((c) => ({ x: c.mesh.scaling.x, y: c.mesh.scaling.y, z: c.mesh.scaling.z, fall: c.fall }));
  }

  update(dt: number): void {
    if (this.holeDirty) {
      const [first, last] = this.holeDirty;
      this.holes.thinInstancePartialBufferUpdate('matrix', last - first + 1, first);
      this.holes.thinInstancePartialBufferUpdate('color', last - first + 1, first);
      this.holes.thinInstancePartialBufferUpdate(MARK_CELL, last - first + 1, first);
      this.holeDirty = null;
    }
    // Tracers and puffs moved in place (no new vectors or arrays a frame: big battles step 4).
    const bullets = this.bullets;
    const nb = bullets.length;
    let kept = 0;
    for (let i = 0; i < nb; i++) {
      const b = bullets[i]!;
      b.travelled += b.speed * dt;
      const head = Math.min(b.travelled, b.dist);
      const tail = Math.max(0, head - b.length);
      if (b.mesh) {
        b.mesh.position.set(b.from.x + b.dir.x * head, b.from.y + b.dir.y * head, b.from.z + b.dir.z * head);
        b.mesh.scaling.z = Math.max(0.01, head - tail);
      }
      if (b.travelled < b.dist) {
        bullets[kept++] = b;
        continue;
      }
      if (b.mesh) this.streakPool.give(b.mesh);
      b.onArrive?.();
    }
    // (Any an arrival started go on after the kept ones.)
    for (let i = nb; i < bullets.length; i++) bullets[kept++] = bullets[i]!;
    bullets.length = kept;
    // Sparks and chips: moved in place, spent ones swapped out and their records kept for the next hit.
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i]!;
      s.age += dt;
      s.vel.y -= s.fall * dt;
      s.pos.addInPlace(s.vel.scaleToRef(dt, scratchB));
      s.mesh.position.copyFrom(s.pos);
      if (s.age < s.life) continue;
      this.sparkPool.give(s.mesh);
      this.sparks[i] = this.sparks[this.sparks.length - 1]!;
      this.sparks.pop();
      this.sparkFree.push(s);
    }
    for (let i = this.chips.length - 1; i >= 0; i--) {
      const s = this.chips[i]!;
      s.age += dt;
      s.vel.y -= s.fall * dt;
      s.vel.scaleInPlace(Math.max(0, 1 - s.drag * dt));
      s.pos.addInPlace(s.vel.scaleToRef(dt, scratchB));
      s.mesh.position.copyFrom(s.pos);
      s.mesh.rotation.x += s.spinX * dt;
      s.mesh.rotation.z += s.spinZ * dt;
      if (s.age < s.life) continue;
      this.chipPool.give(s.mesh);
      this.chips[i] = this.chips[this.chips.length - 1]!;
      this.chips.pop();
      this.sparkFree.push(s);
    }
    const puffs = this.puffs;
    kept = 0;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i]!;
      p.age += dt;
      const f = p.age / p.life;
      p.mesh.scaling.setAll((p.base ?? 0.05) + p.grow * f);
      if (p.rise) p.mesh.position.y += p.rise * dt;
      if (p.drift) {
        const k = dt * (1 - f) * (1 - f);
        p.mesh.position.addInPlaceFromFloats(p.drift.x * k, p.drift.y * k, p.drift.z * k);
      }
      // (Smoke comes up over its first tenth: a card appearing whole beside the crew's camera popped.)
      p.mesh.visibility = Math.max(0, 1 - f) * (p.soft ? Math.min(1, f * 10) : 1);
      if (f < 1) puffs[kept++] = p;
      else (p.soft ? this.smokePool : this.puffPool).give(p.mesh);
    }
    puffs.length = kept;
    for (let i = this.dusts.length - 1; i >= 0; i--) {
      const d = this.dusts[i]!;
      d.age += dt;
      const f = d.age / d.life;
      d.mesh.scaling.setAll(0.05 + d.grow * f);
      (d.mesh.instancedBuffers.color as Color4).a = Math.max(0, 1 - f);
      if (f < 1) continue;
      this.dustPool.give(d.mesh);
      this.dusts[i] = this.dusts[this.dusts.length - 1]!;
      this.dusts.pop();
      this.dustFree.push(d);
    }
  }

  dispose(): void {
    for (const b of this.bullets) b.mesh?.dispose();
    this.streakPool.dispose();
    for (const s of this.sparks) s.mesh.dispose();
    for (const s of this.chips) s.mesh.dispose();
    for (const p of this.puffs) p.mesh.dispose();
    for (const d of this.dusts) d.mesh.dispose();
    this.sparkPool.dispose();
    this.chipPool.dispose();
    this.chip.dispose();
    this.dustPool.dispose();
    this.dust.dispose();
    this.puffPool.dispose();
    this.smokePool.dispose();
    this.streak.dispose();
    this.spark.dispose();
    for (const node of [...this.propHoleMeshes.keys()]) this.dropPropHoles(node);
    for (const m of this.holeLookMats.values()) m.dispose();
    this.holeLookMats.clear();
    this.holes.dispose();
    this.plain?.dispose(false, true);
    this.marks?.dispose(false, true);
    this.marks = null;
  }
}

const UP: Vec3 = { x: 0, y: 1, z: 0 };
const along = new Vector3();

/** A plain hole into slot `slot` of these buffers: tinted and sized for its surface (propHoles.ts holeLook). */
function plainInto(buf: Float32Array, colors: Float32Array, cells: Float32Array, slot: number, point: Vec3, n: Vector3, size: number, look: HoleLook, lift = 0.01): void {
  holeMatrix(point, n, size * look.scale, lift).copyToArray(buf, slot * 16);
  colors.set(look.tint, slot * 4);
  colors[slot * 4 + 3] = 1;
  cells[slot] = PLAIN_CELL;
}

/** A surface's mark into slot `slot` of these buffers (bulletMarks.ts): its contact on `point`, turned as the round and the boards say; `up`: the world's, in the same frame. */
function markInto(buf: Float32Array, colors: Float32Array, cells: Float32Array, slot: number, point: Vec3, n: Vector3, size: number, hit: MarkHit, up: Vec3, lift = 0.01): void {
  const cell = pickMark(hit, n, up, along);
  const s = size * MARK_SIZE * (0.8 + Math.random() * 0.4);
  // The disc's own right (x), up (y) and back (z, away from whoever looks at the face).
  const x = along;
  const c = markPivot(cell) * s * 0.05;
  const o = slot * 16;
  buf.set([x.x * s, x.y * s, x.z * s, 0], o);
  buf.set([(x.y * n.z - x.z * n.y) * s, (x.z * n.x - x.x * n.z) * s, (x.x * n.y - x.y * n.x) * s, 0], o + 4);
  buf.set([-n.x * s, -n.y * s, -n.z * s, 0], o + 8);
  buf.set([point.x + n.x * lift + x.x * c, point.y + n.y * lift + x.y * c, point.z + n.z * lift + x.z * c, 1], o + 12);
  colors.fill(MARK_TONES[Math.floor(cell / MARKS_PER_ROW)] ?? 1, slot * 4, slot * 4 + 3);
  colors[slot * 4 + 3] = 1;
  cells[slot] = cell;
}

/** A hole's matrix: the disc facing out along `n` (unit), turned at random, a touch off the face. */
function holeMatrix(point: Vec3, n: Vector3, size: number, lift = 0.01): Matrix {
  const q = new Quaternion();
  Quaternion.FromUnitVectorsToRef(new Vector3(0, 0, -1), n, q);
  const twist = Quaternion.RotationAxis(new Vector3(0, 0, 1), Math.random() * Math.PI * 2);
  const s = size * (0.8 + Math.random() * 0.4);
  return Matrix.Compose(new Vector3(s, s, s), q.multiply(twist), new Vector3(point.x + n.x * lift, point.y + n.y * lift, point.z + n.z * lift));
}

/** A dark, ragged hole with a lighter chipped rim (drawn once, in code). */
function holeTexture(scene: Scene): DynamicTexture {
  const size = 64;
  const tex = new DynamicTexture('bulletHoleTex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  const rim = ctx.createRadialGradient(c, c, 4, c, c, c);
  rim.addColorStop(0, 'rgba(20,18,16,1)');
  rim.addColorStop(0.3, 'rgba(35,32,28,0.95)');
  rim.addColorStop(0.55, 'rgba(120,112,100,0.55)');
  rim.addColorStop(1, 'rgba(120,112,100,0)');
  ctx.fillStyle = rim;
  ctx.beginPath();
  ctx.arc(c, c, c, 0, Math.PI * 2);
  ctx.fill();
  // A few cracks radiating out.
  ctx.strokeStyle = 'rgba(30,27,24,0.6)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + i * 0.7;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 7, c + Math.sin(a) * 7);
    ctx.lineTo(c + Math.cos(a) * (14 + (i % 3) * 5), c + Math.sin(a) * (14 + (i % 3) * 5));
    ctx.stroke();
  }
  tex.update();
  return tex;
}
