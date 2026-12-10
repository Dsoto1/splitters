import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { freshWorld } from './freshWorld.ts';

/**
 * The skin between a hand's fingers, kept from tearing into shards when one finger is posed away from the others
 * (docs/CHARACTERS.md, "A pistol in first person", "Skin between the fingers"; owner, 2026-12-06: "the off hand's
 * fingers cut through the grip as jagged skin-coloured shards").
 *
 * A Meshy hand's fingers are often one surface at the tips (the simplifier joins them, or the download never split
 * them), so triangles run from one finger's last joint to the next one's. Posed together (a fist, a handguard) they
 * stay small; the first-person pistol hold lays the index along the frame as a trigger finger while the middle finger
 * closes round the grip, and lays each thumb along the frame, and those triangles stretched four times over into
 * 8-11 cm needles through the gun (Cai's, Honest Abe's, the Axolotl's index and middle fingers; Boxduck's and
 * Barnaby's thumbs; a quarter of the roster had some).
 *
 * `handSeams` finds, once per mesh and hand, the edges whose two ends are held by different fingers (or a finger and
 * the palm or forearm); `easeChains` measures them as drawn after a pose and, where one has stretched into a needle, eases the
 * fingers that moved back toward where they were before, only as far as needed. A hand with separate fingers keeps
 * the whole pose.
 */

/**
 * A finger chain's name by its joints (`index_02_r`), the palm's (`hand_r`) or the forearm's (`lowerarm_r`: a thumb's
 * skin is often joined to the wrist's); null for anything else.
 */
function partOf(name: string, side: 'l' | 'r'): string | null {
  const m = new RegExp(`^(index|middle|ring|pinky|thumb)_0\\d_${side}$`).exec(name);
  if (m) return m[1]!;
  return name === `hand_${side}` ? 'palm' : name === `lowerarm_${side}` ? 'arm' : null;
}

/**
 * Skin points, packed: each point's influences (a joint, the point's bind place in that joint's space, the weight),
 * flat, with the joints listed once. Where they are drawn is worked out from each joint's world matrix read once per
 * measure (`drawnInto`), not per point and influence: the pistol hold measures the hand's seams a few dozen times a
 * frame, and reading the matrices per influence cost your own first-person pistol 9 ms a frame on an M1 Pro (owner's
 * recording, 2026-12-07; docs/perf/2026-12-07-hands-cost.md).
 */
export interface SkinSet {
  /** The joints holding the points, each once. */
  joints: TransformNode[];
  /** How many points. */
  count: number;
  /** Point i's influences are start[i] .. start[i + 1] - 1. */
  start: Uint32Array;
  /** Each influence's joint (an index into `joints`). */
  joint: Uint16Array;
  /** Each influence's bind place in its joint's space (x, y, z). */
  local: Float64Array;
  /** Each influence's weight (a point's sum to 1). */
  weight: Float64Array;
  /** The points as drawn by the last `drawnInto` (x, y, z; world), reused. */
  drawn: Float64Array;
  /** The joints' world matrices as last read (16 each), reused. */
  mats: Float64Array;
}

/**
 * How much work the guard did (tests: the cost's shape; the perf notes). `worldReads`: joints' world matrices read
 * (one per joint per measure); `measures`: skin sets worked out as drawn; `builds`: meshes' vertices read (once per
 * mesh and hand or pattern, never per frame).
 */
export const skinGuardWork = { worldReads: 0, measures: 0, builds: 0 };

/** Packs influences gathered per point ([joint node, bind place in its space, weight][]) into a SkinSet. */
function pack(points: readonly (readonly [TransformNode, Vector3, number][])[]): SkinSet {
  const joints: TransformNode[] = [];
  const jointOf = new Map<TransformNode, number>();
  let n = 0;
  for (const p of points) n += p.length;
  const start = new Uint32Array(points.length + 1);
  const joint = new Uint16Array(n);
  const local = new Float64Array(n * 3);
  const weight = new Float64Array(n);
  let k = 0;
  points.forEach((p, i) => {
    start[i] = k;
    const sum = p.reduce((s, [, , w]) => s + w, 0) || 1;
    for (const [node, at, w] of p) {
      let j = jointOf.get(node);
      if (j === undefined) {
        j = joints.length;
        joints.push(node);
        jointOf.set(node, j);
      }
      joint[k] = j;
      local[k * 3] = at.x;
      local[k * 3 + 1] = at.y;
      local[k * 3 + 2] = at.z;
      weight[k] = w / sum;
      k++;
    }
  });
  start[points.length] = k;
  return { joints, count: points.length, start, joint, local, weight, drawn: new Float64Array(points.length * 3), mats: new Float64Array(joints.length * 16) };
}

/** Where the set's points are drawn now (world), into `set.drawn`: each joint's world matrix read once. */
export function drawnInto(set: SkinSet): Float64Array {
  const { joints, mats, start, joint, local, weight, drawn } = set;
  for (let j = 0; j < joints.length; j++) mats.set(freshWorld(joints[j]!).m, j * 16);
  skinGuardWork.worldReads += joints.length;
  skinGuardWork.measures++;
  for (let i = 0; i < set.count; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    for (let k = start[i]!; k < start[i + 1]!; k++) {
      const o = joint[k]! * 16;
      const lx = local[k * 3]!;
      const ly = local[k * 3 + 1]!;
      const lz = local[k * 3 + 2]!;
      const w = weight[k]!;
      // (Babylon's TransformCoordinates: row vectors, the translation in 12-14, divided by the w row.)
      const rw = lx * mats[o + 3]! + ly * mats[o + 7]! + lz * mats[o + 11]! + mats[o + 15]!;
      const s = w / (rw || 1);
      x += (lx * mats[o]! + ly * mats[o + 4]! + lz * mats[o + 8]! + mats[o + 12]!) * s;
      y += (lx * mats[o + 1]! + ly * mats[o + 5]! + lz * mats[o + 9]! + mats[o + 13]!) * s;
      z += (lx * mats[o + 2]! + ly * mats[o + 6]! + lz * mats[o + 10]! + mats[o + 14]!) * s;
    }
    drawn[i * 3] = x;
    drawn[i * 3 + 1] = y;
    drawn[i * 3 + 2] = z;
  }
  return drawn;
}

/** One hand's seams: edges between parts, with their bind lengths (the mesh's space). */
export interface HandSeams {
  edges: { a: number; b: number; parts: [string, string]; bind: number }[];
  /** The edges' ends (`a`, `b` index these). */
  points: SkinSet;
  /** Two joints in the hand (its wrist and middle knuckle) and their bind distance: the drawn scale of the hand. */
  scale: { from: TransformNode; to: TransformNode; bind: number };
}

const cache = new WeakMap<AbstractMesh, Partial<Record<'l' | 'r', HandSeams | null>>>();

/** Whether a mesh's skeleton has this hand's fingers (looked up once per mesh and hand: asked a few times a frame). */
const fingered = new WeakMap<AbstractMesh, { l?: boolean; r?: boolean; skeleton: unknown }>();

/** The first mesh in `meshes` with a skeleton and skin on this hand's fingers (the full-detail one, not a stand-in). */
export function handMesh(meshes: readonly AbstractMesh[], side: 'l' | 'r'): AbstractMesh | null {
  for (const m of meshes) {
    if (!m.skeleton || m.isDisposed()) continue;
    let k = fingered.get(m);
    if (!k || k.skeleton !== m.skeleton) fingered.set(m, (k = { skeleton: m.skeleton }));
    let has = k[side];
    if (has === undefined) {
      const sk = m.skeleton;
      has = k[side] = !/_lod/.test(m.name) && sk.bones.some((b) => {
        const name = b.getTransformNode()?.name ?? b.name;
        return /^(index|middle)_0\d_/.test(name) && name.endsWith(`_${side}`);
      });
    }
    if (has) return m;
  }
  return null;
}

/** The parts no finger pose moves. */
const FIXED = new Set(['palm', 'arm']);

/** Above this share of a vertex's weight, its part is the one holding it. */
const HELD = 0.5;

export function handSeams(mesh: AbstractMesh, side: 'l' | 'r'): HandSeams | null {
  const kept = cache.get(mesh) ?? {};
  if (side in kept) return kept[side] ?? null;
  const out = buildSeams(mesh, side);
  kept[side] = out;
  cache.set(mesh, kept);
  return out;
}

function buildSeams(mesh: AbstractMesh, side: 'l' | 'r'): HandSeams | null {
  skinGuardWork.builds++;
  const sk = mesh.skeleton;
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const bi = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
  const biX = mesh.getVerticesData(VertexBuffer.MatricesIndicesExtraKind);
  const bwX = mesh.getVerticesData(VertexBuffer.MatricesWeightsExtraKind);
  const idx = mesh.getIndices();
  if (!sk || !pos || !bi || !bw || !idx) return null;
  const bones = sk.bones;
  const nodes = bones.map((b) => b.getTransformNode());
  const names = bones.map((b, i) => nodes[i]?.name ?? b.name);
  const parts = names.map((n) => partOf(n, side));
  const find = (name: string) => names.indexOf(name);
  const wrist = find(`hand_${side}`);
  const knuckle = [`middle_01_${side}`, `index_01_${side}`, `ring_01_${side}`].map(find).find((i) => i >= 0) ?? -1;
  if (wrist < 0 || knuckle < 0 || !nodes[wrist] || !nodes[knuckle]) return null;
  const bindAt = (i: number) => bones[i]!.getAbsoluteInverseBindMatrix().clone().invert().getTranslation();
  const n = pos.length / 3;
  // Each vertex's part: the part of the hand holding the most of it, if that is over HELD.
  const part: (string | null)[] = new Array(n).fill(null);
  const influences = (v: number): [number, number][] => {
    const out: [number, number][] = [];
    for (let k = 0; k < 4; k++) if (bw[v * 4 + k]! > 0) out.push([bi[v * 4 + k]!, bw[v * 4 + k]!]);
    if (biX && bwX) for (let k = 0; k < 4; k++) if (bwX[v * 4 + k]! > 0) out.push([biX[v * 4 + k]!, bwX[v * 4 + k]!]);
    return out;
  };
  for (let v = 0; v < n; v++) {
    const share = new Map<string, number>();
    for (const [b, w] of influences(v)) {
      const p = parts[b];
      if (p) share.set(p, (share.get(p) ?? 0) + w);
    }
    for (const [p, w] of share) if (w > HELD) part[v] = p;
  }
  const edges: HandSeams['edges'] = [];
  const seen = new Set<number>();
  const vertOf = new Map<number, number>();
  const verts: [TransformNode, Vector3, number][][] = [];
  const keep = (v: number) => {
    let k = vertOf.get(v);
    if (k !== undefined) return k;
    const p = new Vector3(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!);
    verts.push(influences(v).filter(([b]) => nodes[b]).map(([b, w]) => [nodes[b]!, Vector3.TransformCoordinates(p, bones[b]!.getAbsoluteInverseBindMatrix()), w]));
    k = verts.length - 1;
    vertOf.set(v, k);
    return k;
  };
  for (let t = 0; t + 2 < idx.length; t += 3) {
    for (const [a, b] of [[idx[t]!, idx[t + 1]!], [idx[t + 1]!, idx[t + 2]!], [idx[t + 2]!, idx[t]!]] as const) {
      const pa = part[a];
      const pb = part[b];
      // (Between two fingers, or a finger and the palm or forearm: the palm's own skin over the wrist is not a seam.)
      if (!pa || !pb || pa === pb || (FIXED.has(pa) && FIXED.has(pb))) continue;
      const key = Math.min(a, b) * n + Math.max(a, b);
      if (seen.has(key)) continue;
      seen.add(key);
      const bind = Math.hypot(pos[a * 3]! - pos[b * 3]!, pos[a * 3 + 1]! - pos[b * 3 + 1]!, pos[a * 3 + 2]! - pos[b * 3 + 2]!);
      if (bind < 1e-6) continue;
      edges.push({ a: keep(a), b: keep(b), parts: [pa, pb], bind });
    }
  }
  if (!edges.length) return null;
  return { edges, points: pack(verts), scale: { from: nodes[wrist]!, to: nodes[knuckle]!, bind: Vector3.Distance(bindAt(wrist), bindAt(knuckle)) } };
}

/**
 * A seam edge is a needle when it is drawn this many times its bind length (the hand's drawn scale counted)...
 * Skin round a bent knuckle or between spread fingers stretches up to about twice; the needles were four times.
 */
export const SEAM_STRETCH = 2.2;
/** ...and longer than its bind length by this share of the hand (wrist to middle knuckle): a fine edge doubled is not seen. */
export const SEAM_EXTRA = 0.12;

/** A seam measure: each edge's stretch (drawn length over bind length at the hand's drawn scale), how much longer (world), and the hand's drawn scale. */
export interface SeamMeasure {
  stretch: Float32Array;
  extra: Float32Array;
  hand: number;
}

/** Each seam edge's stretch as drawn now (drawn length over bind length at the hand's drawn scale), and how much longer (world). */
export function seamStretch(seams: HandSeams, only?: ReadonlySet<string>, into?: SeamMeasure): SeamMeasure {
  const s0 = seams.scale;
  const hand = Vector3.Distance(freshWorld(s0.from).getTranslation(), freshWorld(s0.to).getTranslation());
  const k = s0.bind > 1e-9 ? hand / s0.bind : 1;
  const p = drawnInto(seams.points);
  const out = into ?? { stretch: new Float32Array(seams.edges.length), extra: new Float32Array(seams.edges.length), hand };
  out.hand = hand;
  const { stretch, extra } = out;
  const edges = seams.edges;
  for (let i = 0; i < edges.length; i++) {
    const e = edges[i]!;
    if (only && !only.has(e.parts[0]) && !only.has(e.parts[1])) {
      stretch[i] = 0;
      extra[i] = 0;
      continue;
    }
    const d = Math.hypot(p[e.a * 3]! - p[e.b * 3]!, p[e.a * 3 + 1]! - p[e.b * 3 + 1]!, p[e.a * 3 + 2]! - p[e.b * 3 + 2]!);
    stretch[i] = d / (e.bind * k);
    extra[i] = d - e.bind * k;
  }
  return out;
}

/** Whether a seam is a needle now that wasn't (or is a worse one than) before. */
function torn(now: SeamMeasure, before: SeamMeasure, i: number): boolean {
  return now.stretch[i]! > SEAM_STRETCH && now.extra[i]! > SEAM_EXTRA * now.hand && now.stretch[i]! > before.stretch[i]! + 0.2;
}

/**
 * After a pose of some finger chains (`chains`, each knuckle first, with their joints' local turns `before` it), ease
 * those whose seams tore back toward `before`, as little as keeps every seam whole: the largest share of the pose
 * (0..1, in sixteenths) with no needle. Returns the share kept for each chain (1: the whole pose).
 */
export function easeChains(seams: HandSeams | null, chains: readonly { name: string; joints: readonly TransformNode[]; before: readonly Quaternion[] }[]): number[] {
  const kept = chains.map(() => 1);
  if (!seams || !chains.length) return kept;
  const after = chains.map((c) => c.joints.map((j) => (j.rotationQuaternion ?? Quaternion.Identity()).clone()));
  const names = new Set(chains.map((c) => c.name));
  const set = (c: number, t: number) => {
    const ch = chains[c]!;
    ch.joints.forEach((j, i) => {
      j.rotationQuaternion = Quaternion.Slerp(ch.before[i]!, after[c]![i]!, t);
      j.markAsDirty();
    });
  };
  // (Two measures kept for the call: where the seams were before the pose, and the one being tried.)
  const n = seams.edges.length;
  const cur: SeamMeasure = { stretch: new Float32Array(n), extra: new Float32Array(n), hand: 0 };
  const measure = () => seamStretch(seams, names, cur);
  // Where the seams were before the pose.
  chains.forEach((_, c) => set(c, 0));
  const start = seamStretch(seams, names);
  chains.forEach((_, c) => set(c, 1));
  let now = measure();
  const tornParts = (m: SeamMeasure) => {
    const out = new Set<string>();
    seams.edges.forEach((e, i) => {
      if (torn(m, start, i)) (out.add(e.parts[0]), out.add(e.parts[1]));
    });
    return out;
  };
  let bad = tornParts(now);
  // The chains on a torn seam ease back together, the fewest steps that mend it (a binary search on the share kept).
  for (let round = 0; round < 3 && bad.size; round++) {
    const which = chains.map((c, i) => (bad.has(c.name) ? i : -1)).filter((i) => i >= 0);
    if (!which.length) break;
    let lo = 0;
    let hi = Math.min(...which.map((i) => kept[i]!));
    for (let step = 0; step < 4; step++) {
      const t = (lo + hi) / 2;
      for (const i of which) set(i, t);
      if (tornParts(measure()).size) hi = t;
      else lo = t;
    }
    for (const i of which) {
      kept[i] = lo;
      set(i, lo);
    }
    now = measure();
    bad = tornParts(now);
  }
  return kept;
}

/** The local turns of these joints now (to ease back to: easeChains' `before`). */
export function turnsOf(joints: readonly TransformNode[]): Quaternion[] {
  return joints.map((j) => (j.rotationQuaternion ?? Quaternion.Identity()).clone());
}


/** A finger chain's name (index, middle, ring, pinky, thumb) from its knuckle joint. */
export function chainName(knuckle: TransformNode): string {
  return /^(index|middle|ring|pinky|thumb)_/.exec(knuckle.name)?.[1] ?? knuckle.name;
}

const pointsCache = new WeakMap<AbstractMesh, Map<string, SkinSet>>();

/**
 * The vertices of `mesh` held most by a joint whose name matches `joints` (as skinGuard's seams keep them: each
 * influence's bone-space place and weight), found once per mesh and pattern.
 */
export function skinPoints(mesh: AbstractMesh, joints: RegExp): SkinSet {
  const kept = pointsCache.get(mesh) ?? new Map<string, SkinSet>();
  pointsCache.set(mesh, kept);
  const had = kept.get(joints.source);
  if (had) return had;
  skinGuardWork.builds++;
  const points: [TransformNode, Vector3, number][][] = [];
  const sk = mesh.skeleton;
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const bi = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
  if (sk && pos && bi && bw) {
    const bones = sk.bones;
    const nodes = bones.map((b) => b.getTransformNode());
    const names = bones.map((b, i) => nodes[i]?.name ?? b.name);
    for (let v = 0; v < pos.length / 3; v++) {
      let top = -1;
      for (let k = 0; k < 4; k++) if (bw[v * 4 + k]! > 0 && (top < 0 || bw[v * 4 + k]! > bw[v * 4 + top]!)) top = k;
      if (top < 0 || !joints.test(names[bi[v * 4 + top]!]!)) continue;
      const p = new Vector3(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!);
      const inf: [TransformNode, Vector3, number][] = [];
      for (let k = 0; k < 4; k++) if (bw[v * 4 + k]! > 0 && nodes[bi[v * 4 + k]!]) inf.push([nodes[bi[v * 4 + k]!]!, Vector3.TransformCoordinates(p, bones[bi[v * 4 + k]!]!.getAbsoluteInverseBindMatrix()), bw[v * 4 + k]!]);
      points.push(inf);
    }
  }
  const out = pack(points);
  kept.set(joints.source, out);
  return out;
}

/** Chosen vertices of `mesh` as a SkinSet (each influence's bone-space place and weight), in the order given. */
export function skinSetOf(mesh: AbstractMesh, verts: readonly number[]): SkinSet {
  skinGuardWork.builds++;
  const sk = mesh.skeleton;
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const bi = mesh.getVerticesData(VertexBuffer.MatricesIndicesKind);
  const bw = mesh.getVerticesData(VertexBuffer.MatricesWeightsKind);
  const points: [TransformNode, Vector3, number][][] = [];
  if (sk && pos && bi && bw) {
    const bones = sk.bones;
    const nodes = bones.map((b) => b.getTransformNode());
    for (const v of verts) {
      const p = new Vector3(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!);
      const inf: [TransformNode, Vector3, number][] = [];
      for (let k = 0; k < 4; k++) if (bw[v * 4 + k]! > 0 && nodes[bi[v * 4 + k]!]) inf.push([nodes[bi[v * 4 + k]!]!, Vector3.TransformCoordinates(p, bones[bi[v * 4 + k]!]!.getAbsoluteInverseBindMatrix()), bw[v * 4 + k]!]);
      points.push(inf);
    }
  }
  return pack(points);
}

/** How far the skin reaches along `dir` from `from` as drawn now (world): the most (`most`) or the least of its points. Null with none. */
export function skinReach(points: SkinSet, from: Vector3, dir: Vector3, most: boolean): number | null {
  if (!points.count) return null;
  const p = drawnInto(points);
  let best: number | null = null;
  for (let i = 0; i < points.count; i++) {
    const d = (p[i * 3]! - from.x) * dir.x + (p[i * 3 + 1]! - from.y) * dir.y + (p[i * 3 + 2]! - from.z) * dir.z;
    if (best === null || (most ? d > best : d < best)) best = d;
  }
  return best;
}
