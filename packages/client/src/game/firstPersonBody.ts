import type { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PLAYER } from '@tiletrigger/shared';
import type { CharacterInstance } from '../content/characters.ts';
import { freshDown, freshWorld } from './freshWorld.ts';
import type { CharacterAnimator } from './characterAnimator.ts';
import { keepSplatsOff } from './splatPlace.ts';
import { markNeverStill } from './shadowCache.ts';

/**
 * Full-body first person: where the base of your neck sits from the eye (m),
 * looking level: behind it (along your facing) and below it. Natural
 * proportions (the eyes are in front of the neck, a head's height above its
 * base). Looking down, the neck goes further back, as a head tipping forward
 * carries the eyes out over the chest: you see your chest and feet from in
 * front of the collar, never down into it.
 */
export const FP_NECK_BACK = 0.1;
export const FP_NECK_DROP = 0.17;
/** Looking up, the head tips back by this share of the pitch, up to the most (radians) a neck tips. */
const FP_HEAD_TIP = 0.75;
const FP_HEAD_TIP_MAX = 0.9;
/** How far (m) the body may be moved to put the neck there: across (prone lies a body's length ahead), and down / up. */
const PIN_ACROSS = 1.6;
const PIN_DOWN = 0.25;
/** A gliding body (`roll`) stays upright lying down while the eye goes to the ground: it goes down with it, into the floor, or you look out from inside its chest. */
const PIN_DOWN_ROLL = 1.4;
const PIN_UP = 0.08;
/** Joints whose skin is drawn over the world with the gun (rendering group 1): forearms, hands and fingers. */
const FOREARM = /^(lowerarm|hand|index|middle|ring|pinky|thumb)_/;

/**
 * Your own whole character seen from its eyes (Options -> Display -> First
 * person: Full body). The body stands in the world (rendering group 0, so
 * walls and water hide it as they hide anyone), its neck just behind and
 * below the camera; the head and neck are shrunk away (CharacterAnimator
 * setFirstPerson) and a ball drawn only into the shadow map casts the head's
 * shadow. The forearms and hands are also drawn in group 1 with the viewmodel
 * (after the depth clear), so the hands on the gun never clip into a wall the
 * gun is drawn over. The game's view and the grip tool (tools/gripSheet.ts)
 * both build it here; each frame they set `base`, `yaw`, `eye` and `pitch`
 * before the scene renders.
 */
export class FirstPersonBodyRig {
  /** Where the feet go this frame (world), before the neck is pinned under the eye. */
  readonly base = new Vector3();
  /** Facing (radians, the game's yaw). */
  yaw = 0;
  /** The camera's position (world) and pitch (radians, the game's: + looks up). */
  readonly eye = new Vector3();
  pitch = 0;
  private readonly forearms: Mesh[];
  /** The head taken off (cutHead): meshes not drawn while seen from inside, and the headless copies drawn instead (the ball casts the head's shadow). */
  private readonly headless: { hidden: AbstractMesh[]; cuts: Mesh[]; shrink: boolean };
  /** The shapes the copies wear, kept for your next life (keptCut). */
  private readonly cut: BodyCut;
  private readonly headShadow: Mesh;
  private readonly neck?: TransformNode;
  private readonly headSize: number;
  private readonly pinDown: number;
  private enabled = true;

  constructor(
    scene: Scene,
    ch: CharacterInstance,
    private readonly anim: CharacterAnimator,
    /** The node the character hangs from (placed and turned by the rig). */
    private readonly holder: TransformNode,
    /** How many bodies' cut shapes stay for a next life: one a player at this screen. */
    private readonly keep = 1,
  ) {
    this.neck = ch.joints.get('neck_01') ?? ch.joints.get('Head');
    this.headSize = 0.24;
    this.pinDown = ch.locomotion === 'roll' ? PIN_DOWN_ROLL : PIN_DOWN;
    this.cut = keptCut(scene, ch, this.neck, keep);
    this.cut.users++;
    this.forearms = this.cut.shapes.flatMap((c) => (c.arms ? [wearing(ch.meshes[c.index] as Mesh, c.arms, 'fpForearms', true)] : []));
    this.headless = this.neck ? headless(ch, this.neck, this.cut) : { hidden: [], cuts: [], shrink: true };
    for (const m of this.headless.hidden) m.setEnabled(false);
    // The head's shadow: a ball drawn into the shadow map only (no camera draws layer mask 0, shadowSelf.ts; writing no
    // colour and no depth it was still drawn every frame, with shaders of its own).
    const ball = CreateSphere(`${ch.root.name}_fpHead`, { diameter: 1, segments: 6 }, scene);
    ball.material = new StandardMaterial(`${ch.root.name}_fpHeadMat`, scene);
    ball.layerMask = 0;
    ball.isPickable = false;
    keepSplatsOff(ball);
    // It follows your head every frame: never a still caster (shadowCache.ts markNeverStill).
    markNeverStill(ball);
    ball.scaling.set(this.headSize * 0.8, this.headSize, this.headSize * 0.9);
    this.headShadow = ball;
    anim.setFirstPerson({ place: () => this.place(), shrinkHead: this.headless.shrink });
  }

  /** What is drawn of the body in place of its own meshes (the headless copies), for measuring where it is drawn. */
  get drawnMeshes(): readonly Mesh[] {
    return this.headless.cuts;
  }

  /** The head's stand-in for shadows. */
  get shadowMesh(): Mesh {
    return this.headShadow;
  }

  /** Show it (or not: arms-only first person, third person, dead). */
  setEnabled(on: boolean): void {
    if (on === this.enabled) return;
    this.enabled = on;
    for (const m of this.forearms) m.setEnabled(on);
    for (const m of this.headless.cuts) m.setEnabled(on);
    this.headShadow.setEnabled(on);
  }

  /** After the clips and the aim: move the body (a little) so the base of its neck is just behind and below the eye. */
  private place(): void {
    const h = this.holder;
    h.position.copyFrom(this.base);
    h.rotation.y = this.yaw;
    const neck = this.neck;
    if (!neck) return;
    freshWorld(neck);
    const at = neck.getAbsolutePosition();
    const look = Math.max(0, Math.min(Math.PI / 2, -this.pitch));
    // Looking up, the head tips back over the neck: the eyes go back and the neck's base comes forward under them,
    // so the coat's collar and back stay behind and below the view (from the old place they crossed it).
    const tip = Math.min(FP_HEAD_TIP_MAX, Math.max(0, this.pitch) * FP_HEAD_TIP);
    const back = look > 0 ? FP_NECK_BACK * Math.cos(look) + FP_NECK_DROP * Math.sin(look) : FP_NECK_BACK * Math.cos(tip) - FP_NECK_DROP * Math.sin(tip);
    const drop = FP_NECK_DROP * Math.cos(tip) + FP_NECK_BACK * Math.sin(tip);
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    const dx = clamp(this.eye.x - fx * back - at.x, -PIN_ACROSS, PIN_ACROSS);
    const dz = clamp(this.eye.z - fz * back - at.z, -PIN_ACROSS, PIN_ACROSS);
    const dy = clamp(this.eye.y - drop - at.y, -this.pinDown, PIN_UP);
    this.headShadow.position.set(at.x + dx, at.y + dy + this.headSize * 0.7, at.z + dz);
    this.headShadow.rotation.y = this.yaw;
    h.position.set(h.position.x + dx, h.position.y + dy, h.position.z + dz);
    // Everything under the holder: the grip that follows measures the joints where they now are.
    freshDown(h);
  }

  dispose(): void {
    this.anim.setFirstPerson(null);
    for (const m of [...this.forearms, ...this.headless.cuts]) {
      // (Its shape stays: a mesh thrown away takes a shape nobody else wears with it.)
      m.geometry?.releaseForMesh(m, false);
      m.dispose();
    }
    this.cut.users--;
    keepCuts(this.headShadow.getScene(), this.keep);
    for (const m of this.headless.hidden) if (!m.isDisposed()) m.setEnabled(true);
    this.headShadow.material?.dispose();
    this.headShadow.dispose();
  }
}

/** Hang a whole character under `holder` at the player's height, as the match draws everyone (the grip tool's full-body view). */
export function fitFirstPersonBody(ch: CharacterInstance, holder: TransformNode): void {
  ch.root.parent = holder;
  ch.root.rotation.y = 0;
  const { min, max } = ch.root.getHierarchyBoundingVectors(true);
  const h = max.y - min.y;
  if (h > 0.5) ch.root.scaling.scaleInPlace((PLAYER.height * ch.root.scaling.y) / h);
}

/** Per vertex: the share of its skin on the joints `on` picks (0..1). */
function boneShares(m: Mesh, on: (joint: TransformNode | null, name: string) => boolean): Float32Array | null {
  const bi = m.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
  if (!bi || !bw || !m.skeleton) return null;
  const bix = m.getVerticesData(VertexBuffer.MatricesIndicesExtraKind);
  const bwx = m.getVerticesData(VertexBuffer.MatricesWeightsExtraKind);
  const pick = m.skeleton.bones.map((b) => on(b.getTransformNode(), b.getTransformNode()?.name ?? b.name));
  const n = m.getTotalVertices();
  const share = new Float32Array(n);
  for (let v = 0; v < n; v++) {
    let w = 0;
    for (let k = 0; k < 4; k++) {
      if (pick[bi[v * 4 + k]!]) w += bw[v * 4 + k]!;
      if (bix && bwx && pick[bix[v * 4 + k]!]) w += bwx[v * 4 + k]!;
    }
    share[v] = w;
  }
  return share;
}

/** A mesh on the same skeleton and material as `m`, in its place, wearing `shape` (some of its triangles). */
function wearing(m: Mesh, shape: Geometry, suffix: string, overWorld: boolean): Mesh {
  const fm = new Mesh(`${m.name}_${suffix}`, m.getScene());
  shape.applyToMesh(fm);
  fm.parent = m.parent;
  fm.position.copyFrom(m.position);
  if (m.rotationQuaternion) fm.rotationQuaternion = m.rotationQuaternion.clone();
  else fm.rotation.copyFrom(m.rotation);
  fm.scaling.copyFrom(m.scaling);
  fm.skeleton = m.skeleton;
  fm.numBoneInfluencers = m.numBoneInfluencers;
  fm.material = m.material;
  fm.sideOrientation = m.sideOrientation;
  fm.hasVertexAlpha = m.hasVertexAlpha;
  fm.useVertexColors = m.useVertexColors;
  fm.receiveShadows = m.receiveShadows;
  fm.isPickable = false;
  fm.alwaysSelectAsActiveMesh = true;
  fm.renderingGroupId = overWorld ? 1 : m.renderingGroupId;
  if (overWorld) fm.metadata = { castsNoShadow: true };
  return fm;
}

/**
 * The same triangles seen from behind, then the triangles: skin with a lining. A sleeve that folds as the arm reaches, or
 * a robe or a pair of trousers open at its end, shows its inner side to your eye, and a side the game doesn't draw is a
 * hole with the ground in it. In one mesh, so nothing more is drawn a frame; the lining first, so where the two lie on
 * each other the outer side is what you see.
 */
function lined(kept: readonly number[]): Uint32Array {
  const n = kept.length;
  const out = new Uint32Array(n * 2);
  for (let t = 0; t < n; t += 3) {
    out[t] = kept[t]!;
    out[t + 1] = kept[t + 2]!;
    out[t + 2] = kept[t + 1]!;
  }
  out.set(kept, n);
  return out;
}

/** A skinned mesh's shape with only the triangles `indices`. */
function shapeOf(m: Mesh, indices: ArrayLike<number>, change?: (vd: VertexData) => void): Geometry {
  const vd = VertexData.ExtractFromMesh(m, false, true);
  vd.indices = Uint32Array.from(indices);
  change?.(vd);
  const shape = new Geometry(`${m.name}_cut`, m.getScene());
  vd.applyToGeometry(shape);
  // The scene's from the start, worn or not: it goes with it.
  m.getScene().pushGeometry(shape);
  return shape;
}

const usable = (m: AbstractMesh): m is Mesh => m instanceof Mesh && !m.isDisposed() && !m.isBlocked && !!m.skeleton && !m.morphTargetManager && m.getTotalVertices() > 0 && !!m.getIndices();

/**
 * A mesh's forearm, hand and finger triangles (the skin mostly on those joints), drawn on the same skeleton and
 * material in rendering group 1 (over the world, with the viewmodel). The body keeps its own copy in group 0: where
 * both draw they are the same pixels. Not lined: it is cut open at the elbow, and its inner side would be drawn over the
 * sleeve there; where it folds, the body's own lined copy is seen through it.
 */
function forearmShape(m: Mesh): Geometry | null {
  const share = boneShares(m, (_j, name) => FOREARM.test(name));
  if (!share) return null;
  const indices = m.getIndices()!;
  const kept: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    if (share[a]! + share[b]! + share[c]! > 1.5) kept.push(a, b, c);
  }
  return kept.length ? shapeOf(m, kept) : null;
}

/** A vertex this much on the neck and head goes with the head (a collar's top edge, a hat brim). */
const HEAD_SHARE = 0.3;

/** How far above the base of the neck (a share of the hips-to-neck length) the body is cut: a hat's brim, a tall collar, a hood. */
const ABOVE_NECK = 0.12;

/**
 * Per vertex, 1 where the bind pose has it above the base of the neck (along
 * the spine, from the hips), except on the arms: a wide hat brim or a tall
 * collar a Meshy character's skin puts on the spine still rings the eye.
 */
function aboveNeck(m: Mesh): Uint8Array | null {
  const bones = m.skeleton?.bones ?? [];
  const find = (re: RegExp) => bones.find((b) => re.test(b.getTransformNode()?.name ?? b.name));
  const neck = find(/^(neck_01|Head)$/);
  const hips = find(/^pelvis$/);
  const pos = m.getVerticesData(VertexBuffer.PositionKind);
  if (!neck || !hips || !pos) return null;
  const at = (b: typeof neck) => {
    const inv = b.getAbsoluteInverseBindMatrix();
    return inv.clone().invert().getTranslation();
  };
  const n0 = at(neck);
  const spine = n0.subtract(at(hips));
  const len = spine.length();
  if (len < 1e-6) return null;
  const up = spine.scale(1 / len);
  const arms = boneShares(m, (_j, name) => /^(upperarm|lowerarm|hand|index|middle|ring|pinky|thumb)_/.test(name));
  const out = new Uint8Array(pos.length / 3);
  for (let v = 0; v < out.length; v++) {
    const h = (pos[v * 3]! - n0.x) * up.x + (pos[v * 3 + 1]! - n0.y) * up.y + (pos[v * 3 + 2]! - n0.z) * up.z;
    if (h > ABOVE_NECK * len && (!arms || arms[v]! < 0.5)) out[v] = 1;
  }
  return out;
}

/** A pauldron: skin on the shoulder this far (a share of the upper arm's length) out from the upper arm's bone, on its upper part. */
const PAD_OUT = 0.33;
const PAD_ALONG = 0.45;

/**
 * Where the skin of a shoulder pad goes (a pauldron, a big puffed shoulder), by vertex: skin on the clavicle or upper
 * arm well out from the upper arm's bone, near the shoulder, drawn in to PAD_OUT from the bone. Out there it is a wall
 * beside the face (the knight's left pauldron filled the lower left of the view as that arm reached the handguard).
 * Drawn in, not cut off: a sleeve is often that thick, and the cut left a jagged hole you saw the ground through
 * (the owner's report, 2027-01-01).
 */
function shoulderPads(m: Mesh): Map<number, [number, number, number]> | null {
  const bones = m.skeleton?.bones ?? [];
  const pos = m.getVerticesData(VertexBuffer.PositionKind);
  if (!pos) return null;
  const at = (name: string) => {
    const b = bones.find((x) => (x.getTransformNode()?.name ?? x.name) === name);
    return b ? b.getAbsoluteInverseBindMatrix().clone().invert().getTranslation() : null;
  };
  const sides = (['l', 'r'] as const).map((side) => {
    const a = at(`upperarm_${side}`);
    const e = at(`lowerarm_${side}`);
    const share = boneShares(m, (_j, name) => name === `upperarm_${side}` || name === `clavicle_${side}`);
    return a && e && share ? { a, axis: e.subtract(a), share } : null;
  });
  if (!sides.some((x) => x)) return null;
  const out = new Map<number, [number, number, number]>();
  for (let v = 0; v < pos.length / 3; v++) {
    for (const sd of sides) {
      if (!sd || sd.share[v]! < 0.5) continue;
      const len2 = sd.axis.lengthSquared();
      const dx = pos[v * 3]! - sd.a.x;
      const dy = pos[v * 3 + 1]! - sd.a.y;
      const dz = pos[v * 3 + 2]! - sd.a.z;
      const t = (dx * sd.axis.x + dy * sd.axis.y + dz * sd.axis.z) / len2;
      if (t > PAD_ALONG) continue;
      const px = dx - sd.axis.x * t;
      const py = dy - sd.axis.y * t;
      const pz = dz - sd.axis.z * t;
      const off = Math.sqrt((px * px + py * py + pz * pz) / len2);
      if (off <= PAD_OUT) continue;
      const k = 1 - PAD_OUT / off;
      out.set(v, [pos[v * 3]! - px * k, pos[v * 3 + 1]! - py * k, pos[v * 3 + 2]! - pz * k]);
    }
  }
  return out;
}

/** How much of its own patch of the picture a triangle that closes the collar shows, round the corner that stays (the far corners were face and hair). */
const CLOTH = 0.1;

/** The joints of the neck and head. */
function headJoints(neck: TransformNode): Set<TransformNode> {
  return new Set<TransformNode>([neck, ...neck.getDescendants(false).filter((n): n is TransformNode => n instanceof TransformNode && !(n instanceof AbstractMesh))]);
}

/** What a shape holds for each of its vertices, with how many numbers. */
const PER_VERTEX = [
  ['positions', 3],
  ['normals', 3],
  ['tangents', 4],
  ['uvs', 2],
  ['uvs2', 2],
  ['colors', 4],
  ['matricesIndices', 4],
  ['matricesWeights', 4],
  ['matricesIndicesExtra', 4],
  ['matricesWeightsExtra', 4],
] as const;

/**
 * A mesh without its head: 'whole' if none of it is there, null if all of it is or nothing is left. The skin that ran
 * from the body up to the head runs in to the base of the neck instead, so the collar is closed: looking straight down
 * you see cloth there, not through the empty body to the ground.
 */
function headlessShape(m: Mesh, onHead: ReadonlySet<TransformNode>): Geometry | 'whole' | null {
  const share = boneShares(m, (j) => !!j && onHead.has(j))!;
  const high = aboveNeck(m);
  const pads = shoulderPads(m);
  const off = (v: number) => share[v]! >= HEAD_SHARE || (!!high && high[v] === 1);
  const bone = m.skeleton!.bones.findIndex((b) => /^(neck_01|Head)$/.test(b.getTransformNode()?.name ?? b.name));
  const indices = m.getIndices()!;
  const n = m.getTotalVertices();
  const kept: number[] = [];
  /**
   * The corners of the triangles that run in there, each its own: the vertex it is a copy of, whether it goes to the
   * neck, and the corner that stays, whose cloth the whole triangle shows (stretched across, it was streaks).
   */
  const closing: { from: number; inward: boolean; cloth: number }[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const tri = [indices[t]!, indices[t + 1]!, indices[t + 2]!];
    const stays = tri.find((v) => !off(v));
    if (stays === undefined || (bone < 0 && tri.some(off))) continue;
    if (tri.some(off)) kept.push(...tri.map((v) => n + closing.push({ from: v, inward: off(v), cloth: stays }) - 1));
    else kept.push(...tri);
  }
  if (!kept.length) return null;
  if (kept.length === indices.length && !closing.length && !pads?.size) return 'whole';
  return shapeOf(m, lined(kept), (vd) => {
    for (const [v, at] of pads ?? []) at.forEach((x, k) => (vd.positions![v * 3 + k] = x));
    if (!closing.length) return;
    const base = m.skeleton!.bones[bone]!.getAbsoluteInverseBindMatrix().clone().invert().getTranslation();
    const there: Partial<Record<keyof VertexData, readonly number[]>> = {
      positions: [base.x, base.y, base.z],
      matricesIndices: [bone, 0, 0, 0],
      matricesWeights: [1, 0, 0, 0],
      matricesWeightsExtra: [0, 0, 0, 0],
    };
    for (const [key, size] of PER_VERTEX) {
      const was = vd[key];
      if (!was) continue;
      const uv = key === 'uvs' || key === 'uvs2';
      const now = new Float32Array((n + closing.length) * size);
      now.set(was);
      closing.forEach((c, i) => {
        for (let k = 0; k < size; k++) {
          const cloth = was[c.cloth * size + k]!;
          const own = was[c.from * size + k]!;
          now[(n + i) * size + k] = uv ? cloth + (own - cloth) * CLOTH : c.inward ? (there[key]?.[k] ?? cloth) : own;
        }
      });
      vd[key] = now;
    }
  });
}

/**
 * Take the head off a character seen from inside it: meshes wholly on the
 * neck and head (or hung from them) are hidden; a mesh partly on them is
 * hidden and drawn instead as a copy without them (Meshy characters are one
 * mesh). `shrink`: a mesh that couldn't be
 * cut (morph targets, no skin weights) touches the head, so the neck is
 * shrunk away as well.
 */
function headless(ch: CharacterInstance, neck: TransformNode, cut: BodyCut): { hidden: AbstractMesh[]; cuts: Mesh[]; shrink: boolean } {
  const onHead = headJoints(neck);
  const hidden: AbstractMesh[] = [];
  const cuts: Mesh[] = [];
  let shrink = false;
  for (const [i, m] of ch.meshes.entries()) {
    if (m.isDisposed() || (m instanceof Mesh && m.isBlocked)) continue;
    if (!m.skeleton) {
      if (m.parent && onHead.has(m.parent as TransformNode)) hidden.push(m);
      continue;
    }
    const body = cut.shapes.find((c) => c.index === i)?.body;
    if (body === undefined) {
      shrink = true;
      continue;
    }
    if (body === 'whole') continue;
    hidden.push(m);
    if (body) cuts.push(wearing(m as Mesh, body, 'fpBody', false));
  }
  return { hidden, cuts, shrink };
}

/** What one of a character's meshes was cut into, and what it looked like then. */
interface MeshCut {
  /** Which of the character's meshes. */
  readonly index: number;
  /** Its own shape as it was cut: another shape, or this one with other triangles or vertices, is cut afresh. */
  readonly from: Geometry;
  readonly drawn: readonly unknown[];
  readonly arms: Geometry | null;
  readonly body: Geometry | 'whole' | null;
}

/** A character's shapes for full-body first person. Only shapes: materials, skeleton and places are the body's of the moment. */
interface BodyCut {
  readonly bones: string;
  readonly shapes: readonly MeshCut[];
  /** Bodies wearing them now. */
  users: number;
}

/**
 * The cut shapes kept from one life to the next, the last used first. Reading a character's skin and picking its
 * triangles took 24 to 58 ms, in one frame, each time you came back (docs/perf/2026-12-26-first-minute); every body of a
 * look is one shape (content/characters.ts), so the next one wears what the last one did.
 */
const kept = new WeakMap<Scene, BodyCut[]>();

/** What is drawn of a shape: its buffers and its triangles, new objects whenever they are changed. */
const drawnOf = (g: Geometry): unknown[] => [g.getIndices(), ...g.getVerticesDataKinds().map((k) => g.getVertexBuffer(k))];
const sameDrawn = (a: readonly unknown[], b: readonly unknown[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Everything about a skeleton the cut reads: which joints are the head's, and where the neck, hips and arms rest. */
function bonesOf(m: Mesh, onHead: ReadonlySet<TransformNode>): string {
  return m.skeleton!.bones
    .map((b) => {
      const node = b.getTransformNode();
      const name = node?.name ?? b.name;
      const rest = /^(neck_01|Head|pelvis|(upper|lower)arm_[lr])$/.test(name) ? Array.from(b.getAbsoluteInverseBindMatrix().asArray(), (x) => x.toFixed(4)).join() : '';
      return `${name}${node && onHead.has(node) ? '^' : ''}${rest}`;
    })
    .join('|');
}

const cuttable = (m: AbstractMesh): m is Mesh => usable(m) && !!m.getVertexBuffer(VertexBuffer.MatricesIndicesKind) && !!m.getVertexBuffer(VertexBuffer.MatricesWeightsKind);

/** A character's cut shapes: the ones kept from before if it is the same shape still, else cut now. */
function keptCut(scene: Scene, ch: CharacterInstance, neck: TransformNode | undefined, keep: number): BodyCut {
  let list = kept.get(scene);
  if (!list) {
    list = [];
    kept.set(scene, list);
    // A lost graphics context takes every buffer along. Babylon brings back a shape's triangles only while something
    // wears it, so the ones nobody wears are let go, and cut again for the next life.
    const engine = scene.getEngine();
    const lost = engine.onContextLostObservable.add(() => keepCuts(scene, 0));
    scene.onDisposeObservable.addOnce(() => engine.onContextLostObservable.remove(lost));
  }
  const onHead = neck ? headJoints(neck) : new Set<TransformNode>();
  const meshes = ch.meshes.flatMap((m, index) => (cuttable(m) ? [{ m, index }] : []));
  const bones = [...new Set(meshes.map((x) => x.m.skeleton!))].map((sk) => bonesOf(meshes.find((x) => x.m.skeleton === sk)!.m, onHead)).join('/');
  const same = (c: BodyCut) =>
    c.bones === bones &&
    c.shapes.length === meshes.length &&
    c.shapes.every((x, i) => {
      const { m, index } = meshes[i]!;
      return x.index === index && x.from === m.geometry && sameDrawn(x.drawn, drawnOf(x.from)) && ![x.arms, x.body].some((g) => g instanceof Geometry && g.isDisposed());
    });
  let cut = list.find(same);
  if (cut) list.splice(list.indexOf(cut), 1);
  else
    cut = {
      bones,
      users: 0,
      shapes: meshes.map(({ m, index }) => ({ index, from: m.geometry!, drawn: drawnOf(m.geometry!), arms: forearmShape(m), body: neck ? headlessShape(m, onHead) : 'whole' })),
    };
  list.unshift(cut);
  keepCuts(scene, keep);
  return cut;
}

/** Let go of the shapes nobody wears past the last `keep`, and of those whose character is gone. */
function keepCuts(scene: Scene, keep: number): void {
  const list = kept.get(scene) ?? [];
  let n = 0;
  for (const c of [...list]) {
    const gone = c.shapes.some((x) => x.from.isDisposed());
    if (!gone) n++;
    if (c.users > 0 || (!gone && n <= keep)) continue;
    list.splice(list.indexOf(c), 1);
    for (const x of c.shapes) for (const g of [x.arms, x.body]) if (g instanceof Geometry) g.dispose();
  }
}

/**
 * Your own body's shapes cut ahead, behind the loading screen, so your first life costs what the next ones do. Only for a
 * character whose bodies are all one shape (its file's own still wears it): a body put together from parts is a new one
 * each time.
 */
export function cutAhead(scene: Scene, ch: CharacterInstance, keep: number): void {
  const meshes = ch.meshes.filter(cuttable);
  if (meshes.length && meshes.every((m) => (m.geometry?.meshes.length ?? 0) > 1)) keptCut(scene, ch, ch.joints.get('neck_01') ?? ch.joints.get('Head'), keep);
}
