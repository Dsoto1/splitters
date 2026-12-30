import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Bone } from '@babylonjs/core/Bones/bone';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { WeaponHold } from '@tiletrigger/shared';
import { haftFist, meleeFist } from './meleeFist.ts';
import { perfOn } from './perfSwitches.ts';
import { skinSetOf, drawnInto, handMesh, type SkinSet } from './skinGuard.ts';

/**
 * Where a character's hands are DRAWN, for tests and the grip tool: the skin
 * of each hand (its vertices mostly on the hand and finger joints) put through
 * the skeleton's last prepared matrices, as the GPU draws it. The IK's own
 * measure (CharacterAnimator.gripMiss) says where the joints went; a hand whose
 * skin doesn't sit on its joint as the rig's does (a Meshy hand turned away
 * from the grip) passes that and still draws beside the gun. This doesn't.
 */
export interface DrawnHand {
  /** Centre of the hand's skin (world). */
  centre: Vector3;
  /** Wrist joint (world). */
  wrist: Vector3;
  /** From the wrist to the far end of the skin (the fingertips), unit (world). */
  along: Vector3;
  /**
   * Across the hand's flat (its thinnest way), unit (world): out of the palm where the drawn knuckles tell which side
   * that is (`palm`), else out of the palm or the back of the hand.
   */
  flat: Vector3;
  /** `flat` is out of the palm (the hand's handedness read off its drawn knuckles; see skinHandFrame). */
  palm: boolean;
  /** Skin vertices measured. */
  count: number;
  /** The skin's points (world). */
  skin: Vector3[];
}

/** The thinnest direction of a cloud of points (the normal of its best-fit plane). */
function thinnest(pts: readonly Vector3[], centre: Vector3): Vector3 {
  const c = [0, 0, 0, 0, 0, 0]; // xx yy zz xy xz yz
  for (const p of pts) {
    const x = p.x - centre.x;
    const y = p.y - centre.y;
    const z = p.z - centre.z;
    c[0]! += x * x; c[1]! += y * y; c[2]! += z * z; c[3]! += x * y; c[4]! += x * z; c[5]! += y * z;
  }
  const mul = (v: Vector3) => new Vector3(c[0]! * v.x + c[3]! * v.y + c[4]! * v.z, c[3]! * v.x + c[1]! * v.y + c[5]! * v.z, c[4]! * v.x + c[5]! * v.y + c[2]! * v.z);
  const power = (start: Vector3, not?: Vector3) => {
    let v = start.normalize();
    for (let i = 0; i < 40; i++) {
      let next = mul(v);
      if (not) next = next.subtract(not.scale(Vector3.Dot(next, not)));
      if (next.lengthSquared() < 1e-20) break;
      v = next.normalize();
    }
    return v;
  };
  const a = power(new Vector3(0.6, 0.5, 0.62));
  const b = power(new Vector3(-0.3, 0.8, 0.1).subtract(a.scale(Vector3.Dot(new Vector3(-0.3, 0.8, 0.1), a))), a);
  return Vector3.Cross(a, b).normalize();
}

const HAND = (side: 'l' | 'r') => new RegExp(`(?:^|_)(hand|index|middle|ring|pinky|thumb)(_0\\d)?_${side}$`);

export function drawnHand(meshes: readonly AbstractMesh[], hand: TransformNode, side: 'l' | 'r'): DrawnHand | null {
  const re = HAND(side);
  const pts: Vector3[] = [];
  /**
   * Its palm and the fingers' first bones only (not the outer bones that curl round a grip), for the hand's flat: with
   * the whole hand, fingertips curled tight round a pistol's grip made the skin as deep as it was wide, and its
   * thinnest way swung off the palm though the hand hadn't turned (the dapper's, 0.99 to 0.21; 2026-12-09). The
   * shooting hand's only: a support hand's palm-up reading (`palmL`) was set with its fingers in.
   */
  const flatPts: Vector3[] = [];
  const outer = /(index|middle|ring|pinky)_0[23]/;
  /** The same points posed in their mesh's own space (skinned, before its world matrix), for the handedness. */
  const local: Vector3[] = [];
  let world: Matrix | null = null;
  /** The hand's joints as drawn, in that mesh's space. */
  let joints: { wrist?: Vector3; index?: Vector3; little?: Vector3 } = {};
  for (const m of meshes) {
    const sk = m.skeleton;
    if (!sk || m.isDisposed() || !m.isEnabled() || !m.isVisible) continue;
    const bi = m.getVerticesData(VertexBuffer.MatricesIndicesKind);
    const bw = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    if (!bi || !bw || !pos) continue;
    const names = sk.bones.map((b) => b.getTransformNode()?.name ?? b.name);
    const on = names.map((x) => re.test(x));
    if (!on.some(Boolean)) continue;
    const mats = sk.getTransformMatrices(m);
    const wm = m.getWorldMatrix();
    const n = Math.min(pos.length / 3, bw.length / 4);
    for (let v = 0; v < n; v++) {
      let w = 0;
      for (let k = 0; k < 4; k++) if (on[bi[v * 4 + k]!]) w += bw[v * 4 + k]!;
      if (w < 0.5) continue;
      const p = [pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!];
      const acc = [0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const wk = bw[v * 4 + k]!;
        if (!wk) continue;
        const o = bi[v * 4 + k]! * 16;
        for (let c = 0; c < 3; c++) acc[c]! += wk * (mats[o + c]! * p[0]! + mats[o + 4 + c]! * p[1]! + mats[o + 8 + c]! * p[2]! + mats[o + 12 + c]!);
      }
      const q = new Vector3(acc[0], acc[1], acc[2]);
      local.push(q);
      const qw = Vector3.TransformCoordinates(q, wm);
      pts.push(qw);
      let top = 0;
      for (let k = 1; k < 4; k++) if (bw[v * 4 + k]! > bw[v * 4 + top]!) top = k;
      if (!outer.test(names[bi[v * 4 + top]!]!)) flatPts.push(qw);
    }
    if (!pts.length) continue;
    // A joint as drawn: its bind position through its own skin matrix.
    const posed = (name: string): Vector3 | undefined => {
      const i = names.indexOf(name);
      if (i < 0) return undefined;
      return Vector3.TransformCoordinates(sk.bones[i]!.getAbsoluteInverseBindMatrix().clone().invert().getTranslation(), Matrix.FromArray(mats, i * 16));
    };
    world = wm;
    joints = { wrist: posed(`hand_${side}`), index: posed(`index_01_${side}`), little: posed(`pinky_01_${side}`) ?? posed(`ring_01_${side}`) ?? posed(`middle_01_${side}`) };
    // The first mesh with the hand on it is the one drawn near (later ones are its copies or low-detail stand-ins).
    break;
  }
  if (pts.length < 6 || !world) return null;
  hand.computeWorldMatrix(true);
  const wrist = hand.getAbsolutePosition().clone();
  const centre = pts.reduce((a, p) => a.addInPlace(p), Vector3.Zero()).scale(1 / pts.length);
  const far = pts.map((p) => ({ p, d: Vector3.Distance(p, wrist) })).sort((a, b) => b.d - a.d).slice(0, Math.max(3, Math.floor(pts.length * 0.15)));
  const tip = far.reduce((a, x) => a.addInPlace(x.p), Vector3.Zero()).scale(1 / far.length);
  const flatFrom = side === 'r' && flatPts.length >= 6 ? flatPts : pts;
  let flat = thinnest(flatFrom, flatFrom.reduce((a, p) => a.addInPlace(p), Vector3.Zero()).scale(1 / flatFrom.length));
  let palm = false;
  // Which side of the flat is the palm: the hand's handedness from its drawn knuckles, worked out in the mesh's own
  // (glTF, right-handed) space and carried into the world (whose import mirrors it).
  const { wrist: w0, index, little } = joints;
  if (w0 && index && little) {
    const lfar = local.map((p) => ({ p, d: Vector3.Distance(p, w0) })).sort((a, b) => b.d - a.d).slice(0, Math.max(3, Math.floor(local.length * 0.15)));
    const ltip = lfar.reduce((a, x) => a.addInPlace(x.p), Vector3.Zero()).scale(1 / lfar.length);
    const lalong = ltip.subtract(w0).normalize();
    const across = square(index.subtract(little), lalong);
    if (across.length() > 0.1 * Vector3.Distance(ltip, w0)) {
      const handed = Vector3.TransformNormal(handedPalm(lalong, across.normalize(), side), world).normalize();
      const agree = Vector3.Dot(handed, flat);
      if (Math.abs(agree) > 0.2) {
        if (agree < 0) flat = flat.scale(-1);
        palm = true;
      }
    }
  }
  return { centre, wrist, along: tip.subtract(wrist).normalize(), flat, palm, count: pts.length, skin: pts };
}

/** Where the drawn hands are on a held gun (see gripReport). */
export interface GripReport {
  r: number | null;
  l: number | null;
  aheadR: number | null;
  sideR: number | null;
  palmL: number | null;
  /**
   * Where each drawn hand's skin centre is from its point on the gun, in the gun's own axes (model m: right, up,
   * ahead along the barrel). A pistol seated in the shooting hand has it beside the grip point, a little ahead and
   * level or below; a hand pinching the grip's foot has it well below or ahead.
   */
  atR: [number, number, number] | null;
  atL: [number, number, number] | null;
  /**
   * The share of the shooting hand's skin past the grip's middle on the far (left) side: its fingers wrapped round
   * the grip (a pistol held deep in the palm: about 0.15-0.35); near 0, the fingers stay on the near side or point
   * past the grip (pinching it).
   */
  wrapR: number | null;
}

/**
 * How a held gun sits in the drawn hands: for each hand that has a point on
 * the gun, the distance (world m, divided by `scale` for model m) from its
 * skin's centre to that point. A hand on the grip wraps it, so its centre is
 * within a hand's half-thickness of the point; one beside, under or behind the
 * gun is several centimetres off. `aheadR`: how far the shooting hand's
 * fingers point along the barrel (1 straight ahead; a hand turned away from
 * the grip, fingers up or back, is near 0 or below). `sideR`: how squarely
 * the shooting palm faces the grip from its right side (1: palm in against
 * the grip; -1: the back of the hand against it, the palm facing out; near 0:
 * a hand lying palm up or down under or over the gun). `palmL`: how squarely
 * the support palm faces where it holds (a long gun's: up into the handguard;
 * a pistol's: up and in, round the shooting hand; negative: palm down or out).
 * The palm's side comes from the drawn knuckles (drawnHand); a hand without
 * them is read unsigned, as before. A one-handed melee grip is a fist
 * (meleeFist): `aheadR` is then measured along the fist's fingers (across the
 * handle) and `sideR` against its palm, not the gun's barrel and grip side.
 */
export function gripReport(meshes: readonly AbstractMesh[], arms: { r: { hand: TransformNode }; l: { hand: TransformNode } }, weapon: TransformNode, hold: WeaponHold, scale: number): GripReport {
  weapon.computeWorldMatrix(true);
  const wm = weapon.getWorldMatrix();
  const at = (p: readonly number[]) => Vector3.TransformCoordinates(new Vector3(p[0], p[1], p[2]), wm);
  const r = drawnHand(meshes, arms.r.hand, 'r');
  const l = hold.support ? drawnHand(meshes, arms.l.hand, 'l') : null;
  const s = Math.abs(scale) || 1;
  const up = Vector3.TransformNormal(new Vector3(0, 1, 0), wm).normalize();
  const ahead = Vector3.TransformNormal(new Vector3(0, 0, 1), wm).normalize();
  // The gun's right in the world (left-handed), whether or not its node is mirrored (as characterAnimator's gunAxes).
  const right = Vector3.Cross(up, ahead).normalize();
  const facing = (h: DrawnHand, want: Vector3) => (h.palm ? Vector3.Dot(h.flat, want) : Math.abs(Vector3.Dot(h.flat, want)));
  const round = (v: number) => Math.round(v * 1000) / 1000;
  const inGun = (p: Vector3, from: Vector3): [number, number, number] => {
    const d = p.subtract(from);
    return [round(Vector3.Dot(d, right) / s), round(Vector3.Dot(d, up) / s), round(Vector3.Dot(d, ahead) / s)];
  };
  const gripAt = at(hold.grip);
  const supportWant = hold.haft ? haftFist({ up, ahead, right }, 'l').palm : hold.style === 'long' ? up : up.scale(0.95).add(right.scale(0.3)).normalize();
  // A one-handed melee hold is a fist round its handle (meleeFist): its fingers run across the handle, its palm
  // against the handle's side, not along it as on a gun's grip.
  const fist = hold.haft ? haftFist({ up, ahead, right }, 'r') : hold.style === 'melee' && !hold.support ? meleeFist({ up, ahead, right }, hold) : null;
  return {
    r: r ? Vector3.Distance(r.centre, at(hold.grip)) / s : null,
    l: l && hold.support ? Vector3.Distance(l.centre, at(hold.support)) / s : null,
    // The shooting hand's fingers run forward along the gun (round its grip), never back or out to the side.
    aheadR: r ? Vector3.Dot(r.along, fist ? fist.fingers : ahead) : null,
    // ...and its palm lies against the grip's right side, facing in across the gun (1), not out, up or down.
    sideR: r ? facing(r, fist ? fist.palm : right.scale(-1)) : null,
    palmL: l ? facing(l, supportWant) : null,
    atR: r ? inGun(r.centre, gripAt) : null,
    atL: l && hold.support ? inGun(l.centre, at(hold.support)) : null,
    wrapR: r ? round(r.skin.filter((p) => Vector3.Dot(p.subtract(gripAt), right) < 0).length / r.skin.length) : null,
  };
}

/** Which way a hand's palm faces, and what said so (the cue that decided, and every cue's vote: + agrees with the palm chosen). */
export interface PalmCues {
  /** The cue that set the palm's sign. */
  by: 'knuckles' | 'curl' | 'thumb' | 'measured' | 'old';
  /**
   * Each cue's say on the hand's flat (its thinnest way, + out of the palm chosen; null: not there or too weak to
   * count). `knuckles`: the hand's handedness (fingers ahead, index on the thumb's side, a right hand's palm on the
   * one side and a left's on the other); `curl`: the finger joints bend toward the palm; `thumb`: the thumb's tip
   * sits on the palm's side of the hand; `measured`: the import's palm side (hands.mjs `palmSide`); `old`: the
   * thumb's first joint against the wrist joint (what was used before 2026-11-05; it flipped hands).
   */
  votes: { knuckles: number | null; curl: number | null; thumb: number | null; measured: number | null; old: number | null };
}

/** How palms are told apart from the backs of hands: `joints` (the hand's own joints, see skinHandFrame) or `old` (the rule before 2026-11-05; the grip audit's "before"). */
type PalmRule = 'joints' | 'old';
let palmRule: PalmRule = 'joints';
/** The grip tool's before/after switch (`__grips.palmRule`): hands built after this read their palms by `rule`. */
export function setPalmRule(rule: 'joints' | 'old'): void {
  palmRule = rule;
}

/** A hand joint's bind position in its mesh's space (null: not a bone of this skeleton). */
function bindAt(bones: Map<string, Bone>, name: string): Vector3 | null {
  const b = bones.get(name);
  return b ? b.getAbsoluteInverseBindMatrix().clone().invert().getTranslation() : null;
}

/**
 * A hand's handedness as a palm direction: with the fingers running `along` and `across` pointing from the little
 * finger toward the index (the thumb's side), a right hand's palm is across x along and a left's along x across, in
 * a right-handed space (a glTF mesh's own; Babylon's world, which the import mirrors, has them the other way round).
 */
function handedPalm(along: Vector3, across: Vector3, side: 'l' | 'r'): Vector3 {
  return side === 'r' ? Vector3.Cross(across, along) : Vector3.Cross(along, across);
}

/** `v` with its part along unit `axis` taken out. */
function square(v: Vector3, axis: Vector3): Vector3 {
  return v.subtract(axis.scale(Vector3.Dot(v, axis)));
}

/**
 * A hand's own frame from its skin in the bind pose, in the hand joint's space: which way its fingers run (wrist
 * to the far end of the skin) and its palm's normal (the hand's thinnest way, out of the palm). A Meshy
 * character's hand needn't sit on its joint as the rig's hand does: the dapper's lies turned a quarter round it,
 * so the clips' hold (made for the rig's hand) showed his palm to the camera and its edge to the grip.
 *
 * Which side of the flat is the palm comes from the hand's joints, not the mesh: first its handedness (index and
 * little-finger knuckles across the fingers: a right hand's palm is on one side of them, a left's on the other),
 * then the finger joints' bend toward the palm, then the thumb's tip on the palm side, then the import's measured
 * palm side. (It used to be the thumb's first joint against the wrist joint, nearly level with the flat on most
 * hands: on some it said the back, and the grip turn put the shooting palm outward and the support palm down.)
 * `centre`: the middle of the hand's skin off the thumb, in the hand joint's space (across the hand's width it is
 * where a grip running up the knuckle line goes; a measured palm point can sit well toward one edge).
 * Null when the skin has too little on the hand to tell.
 */
export interface HandFrame extends PalmCues {
  along: Vector3;
  palm: Vector3;
  centre: Vector3;
}

export function skinHandFrame(meshes: readonly AbstractMesh[], joint: (name: string) => TransformNode | undefined, side: 'l' | 'r', measuredPalm?: readonly number[]): HandFrame | null {
  const hand = joint(`hand_${side}`);
  if (!hand) return null;
  for (const m of meshes) {
    const sk = m.skeleton;
    if (!sk || m.isDisposed()) continue;
    const at = sk.bones.findIndex((b) => b.getTransformNode() === hand);
    if (at < 0) continue;
    const frame = modelFrame(m, sk.bones, at, side, measuredPalm);
    if (frame !== undefined) return frame;
  }
  return null;
}

/** A character model's hand frames as measured on the first of its bodies, with all they were read from but the skin. */
interface ModelFrame {
  side: 'l' | 'r';
  hand: number;
  rule: PalmRule;
  palm: readonly number[] | undefined;
  bind: Float32Array;
  frame: HandFrame | null;
}
const frameCache = new WeakMap<object, ModelFrame[]>();

/**
 * A body's hand frame from its model's: read off the skin and the bind pose, which every body of a character shares, in
 * the hand joint's own space. Every body built read its whole skin for each hand (280 times in a match's first 70 s for 128
 * hands: STJ-PEAKS, docs/perf/2026-12-28-stj-peaks). Each gets vectors of its own. `?perfoff=handframes`: read for each body.
 */
function modelFrame(m: AbstractMesh, bones: readonly Bone[], hand: number, side: 'l' | 'r', palm: readonly number[] | undefined): HandFrame | null | undefined {
  const geometry = (m as AbstractMesh & { geometry?: object | null }).geometry;
  if (!geometry || !perfOn('handframes')) return measureHandFrame(m, bones, bones[hand]!, side, palm);
  let known = frameCache.get(geometry);
  if (!known) frameCache.set(geometry, (known = []));
  let of = known.find((k) => k.side === side && k.hand === hand && k.rule === palmRule && samePalm(k.palm, palm) && sameBind(k.bind, bones));
  if (!of) {
    const frame = measureHandFrame(m, bones, bones[hand]!, side, palm);
    if (frame === undefined) return undefined;
    const bind = new Float32Array(bones.length * 16);
    bones.forEach((b, i) => bind.set(b.getAbsoluteInverseBindMatrix().m, i * 16));
    of = { side, hand, rule: palmRule, palm: palm && [...palm], bind, frame };
    known.push(of);
  }
  const f = of.frame;
  return f && { ...f, centre: f.centre.clone(), along: f.along.clone(), palm: f.palm.clone(), votes: { ...f.votes } };
}

function samePalm(a: readonly number[] | undefined, b: readonly number[] | undefined): boolean {
  return a === b || (!!a && !!b && a.length === b.length && a.every((x, i) => x === b[i]));
}

function sameBind(bind: Float32Array, bones: readonly Bone[]): boolean {
  if (bind.length !== bones.length * 16) return false;
  for (let i = 0; i < bones.length; i++) {
    const m = bones[i]!.getAbsoluteInverseBindMatrix().m;
    for (let k = 0; k < 16; k++) if (bind[i * 16 + k] !== Math.fround(m[k]!)) return false;
  }
  return true;
}

/** skinHandFrame's work on one mesh (undefined: it has no skin to read; null: too little of it on the hand). */
function measureHandFrame(m: AbstractMesh, skBones: readonly Bone[], handBone: Bone, side: 'l' | 'r', measuredPalm?: readonly number[]): HandFrame | null | undefined {
  const re = HAND(side);
  const bi = m.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
  const pos = m.getVerticesData(VertexBuffer.PositionKind);
  if (!bi || !bw || !pos) return undefined;
  handMarksWork.frames++;
  const bones = new Map(skBones.map((b) => [b.getTransformNode()?.name ?? b.name, b] as const));
  const on = skBones.map((b) => re.test(b.getTransformNode()?.name ?? b.name));
  // Everything in the mesh's own (bind, glTF: right-handed) space, then into the hand joint's.
  const pts: Vector3[] = [];
  const thumbBone = skBones.map((b) => /(?:^|_)thumb_0\d_/.test(b.getTransformNode()?.name ?? b.name));
  /** The skin off the thumb (the hand's middle across its width: the thumb would pull it toward the index). */
  const body = Vector3.Zero();
  let bodyCount = 0;
  const n = Math.min(pos.length / 3, bw.length / 4);
  for (let v = 0; v < n; v++) {
    let w = 0;
    let wt = 0;
    for (let k = 0; k < 4; k++) {
      if (on[bi[v * 4 + k]!]) w += bw[v * 4 + k]!;
      if (thumbBone[bi[v * 4 + k]!]) wt += bw[v * 4 + k]!;
    }
    if (w < 0.5) continue;
    const p = new Vector3(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!);
    pts.push(p);
    if (wt < 0.5) {
      body.addInPlace(p);
      bodyCount++;
    }
  }
  if (pts.length < 24) return null;
  const wrist = bindAt(bones, handBone.getTransformNode()?.name ?? handBone.name) ?? Vector3.Zero();
  const centre = pts.reduce((a, p) => a.addInPlace(p), Vector3.Zero()).scale(1 / pts.length);
  const far = pts.map((p) => ({ p, d: Vector3.Distance(p, wrist) })).sort((a, b) => b.d - a.d).slice(0, Math.max(3, Math.floor(pts.length * 0.15)));
  const tip = far.reduce((a, x) => a.addInPlace(x.p), Vector3.Zero()).scale(1 / far.length);
  const reach = Math.max(1e-4, Vector3.Distance(tip, wrist));
  const along = tip.subtract(wrist).normalize();
  const flat = square(thinnest(pts, centre), along).normalize();
  const at = (f: string) => bindAt(bones, `${f}_${side}`);

  // Handedness: the knuckles across the hand (index to little finger; the ring or middle finger where there's no little one).
  let knuckles: number | null = null;
  const index = at('index_01');
  const little = at('pinky_01') ?? at('ring_01') ?? at('middle_01');
  if (index && little) {
    const across = square(index.subtract(little), along);
    // Knuckles too close together across the fingers to say (under a fifth of the hand's length) don't count.
    if (across.length() > 0.1 * reach) knuckles = Vector3.Dot(handedPalm(along, across.normalize(), side).normalize(), flat);
  }
  // The fingers' bend: each finger chain's turn from one bone to the next, toward the palm.
  let bend = Vector3.Zero();
  let links = 0;
  for (const f of ['index', 'middle', 'ring', 'pinky']) {
    const chain = [at(`${f}_01`), at(`${f}_02`), at(`${f}_03`), bindAt(bones, `${f}_04_leaf_${side}`)].filter((p): p is Vector3 => !!p);
    for (let i = 2; i < chain.length; i++) {
      const a = chain[i - 1]!.subtract(chain[i - 2]!);
      const b = chain[i]!.subtract(chain[i - 1]!);
      if (a.lengthSquared() < 1e-10 || b.lengthSquared() < 1e-10) continue;
      bend = bend.add(square(b.normalize().subtract(a.normalize()), along));
      links++;
    }
  }
  // (A straight finger, as the re-fitted rigs' are, doesn't count: under about 6 degrees a link.)
  const curl = links && bend.length() / links > 0.1 ? Vector3.Dot(bend.normalize(), flat) : null;
  // The thumb's tip on the palm's side of the hand's flat (out of it by a tenth of the hand's length).
  const thumbTip = at('thumb_03') ?? at('thumb_02');
  const thumbOut = thumbTip ? Vector3.Dot(thumbTip.subtract(centre), flat) / reach : 0;
  const thumb = Math.abs(thumbOut) > 0.1 ? Math.sign(thumbOut) : null;
  const inv = handBone.getAbsoluteInverseBindMatrix();
  const bind = inv.clone().invert();
  const measured = measuredPalm ? Vector3.Dot(Vector3.TransformNormal(new Vector3(measuredPalm[0], measuredPalm[1], measuredPalm[2]), bind).normalize(), flat) : null;
  const thumb1 = at('thumb_01');
  const old = thumb1 ? Math.sign(Vector3.Dot(thumb1.subtract(wrist), flat)) || null : null;
  // The first cue that speaks clearly decides.
  const order: [PalmCues['by'], number | null, number][] = [
    ['knuckles', knuckles, 0.5],
    ['curl', curl, 0.3],
    ['thumb', thumb, 0.5],
    ['measured', measured, 0.3],
    ['old', old, 0],
  ];
  const pick = (palmRule === 'old' ? order.slice(4) : order).find(([, v, least]) => v !== null && Math.abs(v) > least) ?? (['old', 1, 0] as const);
  const sign = Math.sign(pick[1]!) || 1;
  const palm = flat.scale(sign);
  const say = (v: number | null) => (v === null ? null : Math.round(v * sign * 100) / 100);
  return {
    centre: Vector3.TransformCoordinates(bodyCount ? body.scale(1 / bodyCount) : centre, inv),
    along: Vector3.TransformNormal(along, inv).normalize(),
    palm: square(Vector3.TransformNormal(palm, inv), Vector3.TransformNormal(along, inv).normalize()).normalize(),
    by: pick[0],
    votes: { knuckles: say(knuckles), curl: say(curl), thumb: say(thumb), measured: say(measured), old: say(old) },
  };
}

/**
 * Where a hand's skinned fingers are, in its mesh's bind space: the finger skin (most of its weight on the index to
 * little fingers' joints), its roots' distance along the hand (`s0`) and its tips' (`s1`), its edges across the hand
 * (`e0` the little finger's, `e1` the index's, along `across`, little finger to index), a finger's width, and the
 * index finger's knuckle on the skin. A Meshy rig's finger joints needn't lie in its skin's fingers: George S.
 * Patton's lie 4 cm toward his thumb, and all four of his skinned fingers follow the middle finger's joints, so a hand
 * seated by its joints put his skinned fingers under the grip (owner, 2026-12-09). Null without enough finger skin.
 */
export interface FingerSkin {
  wrist: Vector3;
  along: Vector3;
  across: Vector3;
  /** Out of the hand's flat (either side). */
  flat: Vector3;
  s0: number;
  s1: number;
  e0: number;
  e1: number;
  width: number;
  indexKnuckle: Vector3;
  /** The finger skin's vertices (mesh indices). */
  verts: number[];
}

const FINGER = (side: 'l' | 'r') => new RegExp(`(?:^|_)(index|middle|ring|pinky)_0\\d_${side}$`);

/** The q-th quantile of `v` (sorted in place). */
function quantile(v: number[], q: number): number {
  v.sort((a, b) => a - b);
  return v[Math.min(v.length - 1, Math.max(0, Math.round(q * (v.length - 1))))]!;
}

/** A hand's finger skin (FingerSkin), its frame given: `along` (wrist to tips) and `flat` (out of the hand), in bind space. */
export function fingerSkin(m: AbstractMesh, bones: Map<string, Bone>, side: 'l' | 'r', wrist: Vector3, along: Vector3, flat: Vector3, index: Vector3 | null, little: Vector3 | null): FingerSkin | null {
  const sk = m.skeleton;
  const bi = m.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
  const pos = m.getVerticesData(VertexBuffer.PositionKind);
  if (!sk || !bi || !bw || !pos || !index || !little) return null;
  const re = FINGER(side);
  const on = sk.bones.map((b) => re.test(b.getTransformNode()?.name ?? b.name));
  const across = square(square(index.subtract(little), along), flat);
  if (across.lengthSquared() < 1e-10) return null;
  across.normalize();
  const verts: number[] = [];
  const n = Math.min(pos.length / 3, bw.length / 4);
  for (let v = 0; v < n; v++) {
    let w = 0;
    for (let k = 0; k < 4; k++) if (on[bi[v * 4 + k]!]) w += bw[v * 4 + k]!;
    if (w >= 0.5) verts.push(v);
  }
  if (verts.length < 12) return null;
  const rel = (v: number) => new Vector3(pos[v * 3]! - wrist.x, pos[v * 3 + 1]! - wrist.y, pos[v * 3 + 2]! - wrist.z);
  const s = verts.map((v) => Vector3.Dot(rel(v), along));
  const s0 = quantile([...s], 0.05);
  const s1 = quantile([...s], 0.98);
  const near = verts.filter((_, i) => s[i]! <= s0 + 0.3 * (s1 - s0));
  if (near.length < 6) return null;
  const c = near.map((v) => Vector3.Dot(rel(v), across));
  const e0 = quantile([...c], 0.03);
  const e1 = quantile([...c], 0.97);
  const width = (e1 - e0) / 4;
  const out = near.reduce((a, v) => a + Vector3.Dot(rel(v), flat), 0) / near.length;
  const indexKnuckle = wrist.add(along.scale(s0)).add(across.scale(e1 - width / 2)).add(flat.scale(out));
  return { wrist, along, across, flat, s0, s1, e0, e1, width, indexKnuckle, verts };
}

/** A posed skinned mesh's vertex positions in the world (tools only: it skins every vertex on the CPU). */
export function skinnedWorld(m: AbstractMesh): Float32Array | null {
  m.computeWorldMatrix(true);
  m.skeleton?.prepare(true);
  const p = m.getPositionData(true, true);
  if (!p) return null;
  const out = new Float32Array(p.length);
  const w = m.getWorldMatrix();
  const v = new Vector3();
  for (let i = 0; i < p.length; i += 3) {
    Vector3.TransformCoordinatesFromFloatsToRef(p[i]!, p[i + 1]!, p[i + 2]!, w, v);
    out[i] = v.x;
    out[i + 1] = v.y;
    out[i + 2] = v.z;
  }
  return out;
}

/**
 * A hand on a pistol, measured on its skin as drawn (the grip page and the trigger check, 2026-12-09), in the gun's
 * own metres: the index finger's skin nearest the trigger and its tip's distance from it, the web's (the skin
 * between thumb and index, behind the index knuckle) nearest the backstrap point, and the middle finger's root
 * against the trigger's height (negative: below it, under the guard). Null without the hand's skin or the gun's points.
 */
export function triggerReach(meshes: readonly AbstractMesh[], joint: (name: string) => TransformNode | undefined, side: 'l' | 'r', gun: TransformNode, hold: WeaponHold): { trigger: number; tip: number; web: number; middle: number } | null {
  if (!hold.trigger || !hold.web) return null;
  const hand = joint(`hand_${side}`);
  if (!hand) return null;
  for (const m of meshes) {
    const sk = m.skeleton;
    if (!sk || m.isDisposed()) continue;
    const handBone = sk.bones.find((b) => b.getTransformNode() === hand);
    if (!handBone) continue;
    const frame = skinHandFrame([m], joint, side);
    if (!frame) return null;
    const bones = new Map(sk.bones.map((b) => [b.getTransformNode()?.name ?? b.name, b] as const));
    const wrist = bindAt(bones, handBone.getTransformNode()?.name ?? handBone.name) ?? Vector3.Zero();
    const bindM = handBone.getAbsoluteInverseBindMatrix().clone().invert();
    const along = Vector3.TransformNormal(frame.along, bindM).normalize();
    const flat = Vector3.TransformNormal(frame.palm, bindM).normalize();
    const fs = fingerSkin(m, bones, side, wrist, along, flat, bindAt(bones, `index_01_${side}`), bindAt(bones, `pinky_01_${side}`) ?? bindAt(bones, `ring_01_${side}`) ?? bindAt(bones, `middle_01_${side}`));
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    const world = skinnedWorld(m);
    if (!fs || !pos || !world) return null;
    gun.computeWorldMatrix(true);
    const toGun = gun.getWorldMatrix().clone().invert();
    const at = (v: number) => Vector3.TransformCoordinates(new Vector3(world[v * 3]!, world[v * 3 + 1]!, world[v * 3 + 2]!), toGun);
    const bindRel = (v: number) => new Vector3(pos[v * 3]! - wrist.x, pos[v * 3 + 1]! - wrist.y, pos[v * 3 + 2]! - wrist.z);
    const len = fs.s1 - fs.s0;
    const T = new Vector3(...hold.trigger);
    const W = new Vector3(...hold.web);
    // The index finger: the finger skin's strip on the index edge, its far half; its tip, the last fifth.
    let trigger = Infinity;
    const tip = Vector3.Zero();
    let tips = 0;
    const middle = Vector3.Zero();
    let mids = 0;
    // (A glove's index finger can be skinned to the hand, its strip of finger skin short: then the next strip in too.)
    const strip = fs.verts.some((v) => Vector3.Dot(bindRel(v), fs.across) > fs.e1 - fs.width && Vector3.Dot(bindRel(v), fs.along) - fs.s0 > 0.8 * len) ? 1 : 2;
    // (A hand whose index finger has its own skin, hands.mjs since 2026-12-09: that skin, by its own length.)
    const bi = m.getVerticesData(VertexBuffer.MatricesIndicesKind)!;
    const bw = m.getVerticesData(VertexBuffer.MatricesWeightsKind)!;
    const indexRe = new RegExp(`(?:^|_)index_0\\d_${side}$`);
    const indexBone = sk.bones.map((b) => indexRe.test(b.getTransformNode()?.name ?? b.name));
    const own = fs.verts.filter((v) => {
      let h = 0;
      for (let k = 0; k < 4; k++) if (indexBone[bi[v * 4 + k]!]) h += bw[v * 4 + k]!;
      return h >= 0.5;
    });
    const ownS = own.map((v) => Vector3.Dot(bindRel(v), fs.along) - fs.s0);
    const ownLen = own.length >= 6 ? Math.max(...ownS) : 0;
    if (ownLen > 0)
      own.forEach((v, i) => {
        if (ownS[i]! > 0.4 * ownLen) trigger = Math.min(trigger, Vector3.Distance(at(v), T));
        if (ownS[i]! > 0.8 * ownLen) {
          tip.addInPlace(at(v));
          tips++;
        }
      });
    for (const v of fs.verts) {
      const r = bindRel(v);
      const s = Vector3.Dot(r, fs.along) - fs.s0;
      const c = Vector3.Dot(r, fs.across);
      if (c > fs.e1 - strip * fs.width && s > 0.4 * len) {
        if (ownLen > 0) continue;
        const p = at(v);
        trigger = Math.min(trigger, Vector3.Distance(p, T));
        if (s > 0.8 * len) {
          tip.addInPlace(p);
          tips++;
        }
      } else if (c > fs.e1 - (strip + 1) * fs.width && c <= fs.e1 - strip * fs.width && s < 0.35 * len) {
        middle.addInPlace(at(v));
        mids++;
      }
    }
    // The web: the hand's skin (not the fingers') on the index edge, from the knuckles back a finger and a half.
    const fingerSet = new Set(fs.verts);
    const thumbBase = bones.get(`thumb_01_${side}`);
    let web = Infinity;
    const n = pos.length / 3;
    for (let v = 0; v < n; v++) {
      if (fingerSet.has(v)) continue;
      const r = bindRel(v);
      const s = Vector3.Dot(r, fs.along);
      const c = Vector3.Dot(r, fs.across);
      if (s > fs.s0 - 1.6 * fs.width && s < fs.s0 && c > fs.e1 - fs.width && c < fs.e1 + fs.width) {
        // Only skin this hand drives (another body part can sit there in the bind pose).
        let w = 0;
        // (The thumb's first joint counts as the hand: the web between thumb and index rides it on a hand whose thumb
        // has its own skin, hands.mjs since 2026-12-09.)
        for (let k = 0; k < 4; k++) if (sk.bones[bi[v * 4 + k]!] === handBone || sk.bones[bi[v * 4 + k]!] === thumbBase) w += bw[v * 4 + k]!;
        if (w >= 0.5) web = Math.min(web, Vector3.Distance(at(v), W));
      }
    }
    // (A low-poly hand with no hand skin there: the index finger's root, its edge, as handMarks takes it.)
    if (!Number.isFinite(web))
      for (const v of fs.verts) {
        const r = bindRel(v);
        if (Vector3.Dot(r, fs.along) - fs.s0 < 0.1 * len && Vector3.Dot(r, fs.across) > fs.e1 - fs.width) web = Math.min(web, Vector3.Distance(at(v), W));
      }
    if (!tips || !mids || !Number.isFinite(trigger) || !Number.isFinite(web)) return null;
    return { trigger, tip: Vector3.Distance(tip.scale(1 / tips), T), web, middle: middle.scale(1 / mids).y - T.y };
  }
  return null;
}

/**
 * A hand's marks on its skin, drawn from its joints each time they're read (skinGuard's SkinSet: a few vertices
 * each): the index finger's root and tip, the middle finger's, the little finger's, and the web between thumb and
 * index. The third-person pistol hold lines the skin's knuckles up along the grip and closes the skin's fingers round
 * it by these: a Meshy rig's finger joints needn't lie in its skin's fingers (George S. Patton's lie 4 cm toward his
 * thumb, his four skinned fingers all on the middle finger's joints), and seated by the joints his fingers hung under
 * the grip (owner, 2026-12-09). `indexOwn`: the index finger's skin follows its own joints (it can be laid on the trigger
 * apart from the others). Measured once per character model and hand (modelMarks); null without finger skin.
 */
export interface HandMarks {
  set: SkinSet;
  /** Each mark's first point in `set` (index root, index tip, middle root, middle tip, little root, little tip, web), and the end. */
  at: number[];
  indexOwn: boolean;
}
export const MARK = { indexRoot: 0, indexTip: 1, middleRoot: 2, middleTip: 3, littleRoot: 4, littleTip: 5, web: 6 } as const;
const marksCache = new WeakMap<AbstractMesh, Partial<Record<'l' | 'r', HandMarks | null>>>();

export function handMarks(meshes: readonly AbstractMesh[], joint: (name: string) => TransformNode | undefined, side: 'l' | 'r'): HandMarks | null {
  const m = handMesh(meshes, side);
  if (!m) return null;
  const kept = marksCache.get(m) ?? {};
  marksCache.set(m, kept);
  if (kept[side] !== undefined) return kept[side]!;
  return (kept[side] = modelMarks(m, joint, side));
}

/** A character model's marks, as measured on the first of its bodies: which bone each of the set's joints is, and the skeleton they were read from. */
interface ModelMarks {
  marks: HandMarks | null;
  bones: number[];
  bind: Float32Array;
}
const modelCache = new WeakMap<object, Partial<Record<'l' | 'r', ModelMarks>>>();

/**
 * A body's marks from its model's. The marks come from the skin and the skeleton's bind pose alone, which every body of
 * a character shares: only the joints they ride on are the body's own. Measured on each body, the first pistol it held
 * cost 5 to 16 usual frames of character work in the fight (R03/R04, docs/perf/2026-12-22-jasper-chrome).
 */
function modelMarks(m: AbstractMesh, joint: (name: string) => TransformNode | undefined, side: 'l' | 'r'): HandMarks | null {
  const geometry = (m as AbstractMesh & { geometry?: object | null }).geometry;
  const bones = m.skeleton?.bones;
  if (!geometry || !bones) return measureHandMarks(m, joint, side);
  const nodes = bones.map((b) => b.getTransformNode());
  const bind = new Float32Array(bones.length * 16);
  bones.forEach((b, i) => bind.set(b.getAbsoluteInverseBindMatrix().m, i * 16));
  const model = modelCache.get(geometry) ?? {};
  modelCache.set(geometry, model);
  const known = model[side];
  if (known && known.bind.length === bind.length && known.bind.every((x, i) => x === bind[i])) {
    const of = known.marks;
    if (!of) return null;
    const joints = known.bones.map((i) => nodes[i]);
    if (joints.every((j): j is TransformNode => !!j)) return { ...of, set: { ...of.set, joints, drawn: new Float64Array(of.set.drawn.length), mats: new Float64Array(of.set.mats.length) } };
  }
  const marks = measureHandMarks(m, joint, side);
  model[side] = { marks, bones: marks ? marks.set.joints.map((j) => nodes.indexOf(j)) : [], bind };
  return marks;
}

/** Hands to measure ahead of the first pistol they hold (handMarksAhead), oldest first. */
const ahead: (() => void)[] = [];
/** Between two measurings ahead (ms): each a piece of work of its own, between pictures. */
const AHEAD_MS = 60;

/**
 * A body has been built: its shooting hand's marks are measured soon, one hand at a time, if no body of its character has had
 * them measured. The marks come from the skin and the bind pose alone, so when they are measured changes nothing in them; a pistol held before
 * its hand's turn has them measured then, as before. (The first pistol each character held cost the fight's picture some
 * 20 to 50 ms in software, docs/perf/2026-12-28-stj-fight.) `?perfoff=handsahead`: measured at the first pistol.
 */
export function handMarksAhead(meshes: readonly AbstractMesh[], joint: (name: string) => TransformNode | undefined): void {
  if (!perfOn('handsahead')) return;
  ahead.push(() => handMarks(meshes, joint, 'r'));
  if (ahead.length === 1) setTimeout(nextAhead, AHEAD_MS);
}

function nextAhead(): void {
  // (Bodies gone meanwhile, and those whose character is known, cost nothing: on to the next.)
  for (const was = handMarksWork.measured; ahead.length && handMarksWork.measured === was; ) {
    try {
      ahead[0]!();
    } catch (e) {
      console.error(e);
    }
    ahead.shift();
  }
  if (ahead.length) setTimeout(nextAhead, AHEAD_MS);
}

/** How often a hand's marks (`measured`) and its frame (`frames`) were read off its whole skin (tests: once a character model and hand). */
export const handMarksWork = { measured: 0, frames: 0 };

export function measureHandMarks(m: AbstractMesh, joint: (name: string) => TransformNode | undefined, side: 'l' | 'r'): HandMarks | null {
  handMarksWork.measured++;
  const sk = m.skeleton;
  const hand = joint(`hand_${side}`);
  const pos = m.getVerticesData(VertexBuffer.PositionKind);
  const bi = m.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = m.getVerticesData(VertexBuffer.MatricesWeightsKind);
  if (!sk || !hand || !pos || !bi || !bw) return null;
  const handBone = sk.bones.find((b) => b.getTransformNode() === hand);
  if (!handBone) return null;
  const frame = skinHandFrame([m], joint, side);
  if (!frame) return null;
  const bones = new Map(sk.bones.map((b) => [b.getTransformNode()?.name ?? b.name, b] as const));
  const wrist = bindAt(bones, handBone.getTransformNode()?.name ?? handBone.name) ?? Vector3.Zero();
  const bindM = handBone.getAbsoluteInverseBindMatrix().clone().invert();
  const along = Vector3.TransformNormal(frame.along, bindM).normalize();
  const flat = Vector3.TransformNormal(frame.palm, bindM).normalize();
  const fs = fingerSkin(m, bones, side, wrist, along, flat, bindAt(bones, `index_01_${side}`), bindAt(bones, `pinky_01_${side}`) ?? bindAt(bones, `ring_01_${side}`) ?? bindAt(bones, `middle_01_${side}`));
  if (!fs) return null;
  const len = fs.s1 - fs.s0;
  const rel = (v: number) => new Vector3(pos[v * 3]! - wrist.x, pos[v * 3 + 1]! - wrist.y, pos[v * 3 + 2]! - wrist.z);
  // Each mark: the vertices nearest its place (along, across) on the skin, up to six, from `pool`.
  const pick = (pool: number[], s: number, c: number): number[] =>
    pool
      .map((v) => {
        const r = rel(v);
        return { v, d: Math.hypot(Vector3.Dot(r, along) - s, Vector3.Dot(r, fs.across) - c) };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, 6)
      .map((x) => x.v);
  const w = fs.width;
  const hb = sk.bones.indexOf(handBone);
  // (With the thumb's first joint: the web between thumb and index rides it on a hand whose thumb has its own skin.)
  const tb = sk.bones.indexOf(bones.get(`thumb_01_${side}`)!);
  const handOnly: number[] = [];
  const n = Math.min(pos.length / 3, bw.length / 4);
  for (let v = 0; v < n; v++) {
    let h = 0;
    for (let k = 0; k < 4; k++) if (bi[v * 4 + k] === hb || (tb >= 0 && bi[v * 4 + k] === tb)) h += bw[v * 4 + k]!;
    if (h < 0.5) continue;
    const r = rel(v);
    const s = Vector3.Dot(r, along);
    // (On the index edge: a low-poly hand's nearest hand skin to the web's place was the thumb's base and the palm's
    // far heel, the Female Pirate's since her thumb has its own skin, and the web pulled the hand off the grip.)
    const c = Vector3.Dot(r, fs.across);
    if (s > fs.s0 - 2.5 * w && s < fs.s0 && c > fs.e1 - 1.5 * w && c < fs.e1 + w) handOnly.push(v);
  }
  // A finger's root mark at its first joint's distance along the hand where the skin's fingers start nearer the wrist
  // (Dale's finger skin starts 4 cm before his finger joints, in the palm): it then stays put as the finger closes.
  const rootAt = (f: string) => {
    const j = bindAt(bones, `${f}_01_${side}`);
    return Math.max(fs.s0 + 0.06 * len, j ? Math.min(fs.s0 + 0.5 * len, Vector3.Dot(j.subtract(wrist), along)) : 0);
  };
  // The index finger's own skin, where it has some (hands.mjs since 2026-12-09): its tip mark on it, at its own end.
  // (Picked at the fingers' far end on the index edge, a short index finger's tip mark was the middle finger's tip:
  // Dale's, and his index never turned onto the trigger.)
  const indexRe = new RegExp(`(?:^|_)index_0\\d_${side}$`);
  const indexBone = sk.bones.map((b) => indexRe.test(b.getTransformNode()?.name ?? b.name));
  const indexVerts = fs.verts.filter((v) => {
    let h = 0;
    for (let k = 0; k < 4; k++) if (indexBone[bi[v * 4 + k]!]) h += bw[v * 4 + k]!;
    return h >= 0.5;
  });
  const indexTip = (() => {
    if (indexVerts.length < 6) return pick(fs.verts, fs.s0 + 0.95 * len, fs.e1 - w / 2);
    const ss = indexVerts.map((v) => Vector3.Dot(rel(v), along));
    const cs = indexVerts.map((v) => Vector3.Dot(rel(v), fs.across));
    return pick(indexVerts, quantile(ss, 0.95), cs.reduce((a, c) => a + c, 0) / cs.length);
  })();
  const groups = [
    pick(fs.verts, rootAt('index'), fs.e1 - w / 2),
    indexTip,
    pick(fs.verts, rootAt('middle'), fs.e1 - 1.5 * w),
    pick(fs.verts, fs.s0 + 0.97 * len, fs.e1 - 1.5 * w),
    pick(fs.verts, rootAt('pinky'), fs.e0 + w / 2),
    pick(fs.verts, fs.s0 + 0.92 * len, fs.e0 + w / 2),
    handOnly.length ? pick(handOnly, fs.s0 - 1.2 * w, fs.e1) : pick(fs.verts, fs.s0, fs.e1),
  ];
  if (groups.some((g) => g.length === 0)) return null;
  const at: number[] = [];
  const verts: number[] = [];
  for (const g of groups) {
    at.push(verts.length);
    verts.push(...g);
  }
  at.push(verts.length);
  // The index finger's skin on its own joints?
  // (Any real share of the finger skin on the index joints: Dale's index skin needn't be where his marks' tip is.)
  let own = 0;
  for (const v of fs.verts) for (let k = 0; k < 4; k++) if (indexRe.test(sk.bones[bi[v * 4 + k]!]?.getTransformNode()?.name ?? '')) own += bw[v * 4 + k]!;
  return { set: skinSetOf(m, verts), at, indexOwn: own / fs.verts.length > 0.05 };
}

/** A mark as drawn now (world): its points averaged. `drawn`: drawnInto(marks.set) already read this pose. */
export function markAt(marks: HandMarks, mark: number, drawn?: Float64Array): Vector3 {
  const p = drawn ?? drawnInto(marks.set);
  const out = Vector3.Zero();
  const a = marks.at[mark]!;
  const b = marks.at[mark + 1]!;
  for (let i = a; i < b; i++) out.addInPlaceFromFloats(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
  return out.scaleInPlace(1 / Math.max(1, b - a));
}
