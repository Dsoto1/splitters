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

/** One vertex of a seam edge: its bind position in each influence's bone space, and the weights. */
interface SeamVertex {
  nodes: TransformNode[];
  local: Vector3[];
  weights: number[];
}

/** One hand's seams: edges between parts, with their bind lengths (the mesh's space). */
export interface HandSeams {
  edges: { a: number; b: number; parts: [string, string]; bind: number }[];
  verts: SeamVertex[];
  /** Two joints in the hand (its wrist and middle knuckle) and their bind distance: the drawn scale of the hand. */
  scale: { from: TransformNode; to: TransformNode; bind: number };
}

const cache = new WeakMap<AbstractMesh, Partial<Record<'l' | 'r', HandSeams | null>>>();

/** The first mesh in `meshes` with a skeleton and skin on this hand's fingers (the full-detail one, not a stand-in). */
export function handMesh(meshes: readonly AbstractMesh[], side: 'l' | 'r'): AbstractMesh | null {
  for (const m of meshes) {
    if (!m.skeleton || m.isDisposed() || /_lod/.test(m.name)) continue;
    if (m.skeleton.bones.some((b) => /^(index|middle)_0\d_/.test(b.getTransformNode()?.name ?? b.name) && (b.getTransformNode()?.name ?? b.name).endsWith(`_${side}`))) return m;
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
  const verts: SeamVertex[] = [];
  const keep = (v: number) => {
    let k = vertOf.get(v);
    if (k !== undefined) return k;
    const p = new Vector3(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!);
    const inf = influences(v).filter(([b]) => nodes[b]);
    const sum = inf.reduce((s, [, w]) => s + w, 0) || 1;
    verts.push({ nodes: inf.map(([b]) => nodes[b]!), local: inf.map(([b]) => Vector3.TransformCoordinates(p, bones[b]!.getAbsoluteInverseBindMatrix())), weights: inf.map(([, w]) => w / sum) });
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
  return { edges, verts, scale: { from: nodes[wrist]!, to: nodes[knuckle]!, bind: Vector3.Distance(bindAt(wrist), bindAt(knuckle)) } };
}

/** A seam vertex where it is drawn now (world). */
function drawnAt(v: SeamVertex): Vector3 {
  const out = Vector3.Zero();
  for (let i = 0; i < v.nodes.length; i++) out.addInPlace(Vector3.TransformCoordinates(v.local[i]!, freshWorld(v.nodes[i]!)).scaleInPlace(v.weights[i]!));
  return out;
}

/**
 * A seam edge is a needle when it is drawn this many times its bind length (the hand's drawn scale counted)...
 * Skin round a bent knuckle or between spread fingers stretches up to about twice; the needles were four times.
 */
export const SEAM_STRETCH = 2.2;
/** ...and longer than its bind length by this share of the hand (wrist to middle knuckle): a fine edge doubled is not seen. */
export const SEAM_EXTRA = 0.12;

/** Each seam edge's stretch as drawn now (drawn length over bind length at the hand's drawn scale), and how much longer (world). */
export function seamStretch(seams: HandSeams, only?: ReadonlySet<string>): { stretch: Float32Array; extra: Float32Array; hand: number } {
  const s0 = seams.scale;
  const hand = Vector3.Distance(freshWorld(s0.from).getTranslation(), freshWorld(s0.to).getTranslation());
  const k = s0.bind > 1e-9 ? hand / s0.bind : 1;
  const at = new Map<number, Vector3>();
  const p = (i: number) => at.get(i) ?? at.set(i, drawnAt(seams.verts[i]!)).get(i)!;
  const stretch = new Float32Array(seams.edges.length);
  const extra = new Float32Array(seams.edges.length);
  seams.edges.forEach((e, i) => {
    if (only && !only.has(e.parts[0]) && !only.has(e.parts[1])) return;
    const d = Vector3.Distance(p(e.a), p(e.b));
    stretch[i] = d / (e.bind * k);
    extra[i] = d - e.bind * k;
  });
  return { stretch, extra, hand };
}

/** Whether a seam is a needle now that wasn't (or is a worse one than) before. */
function torn(now: ReturnType<typeof seamStretch>, before: ReturnType<typeof seamStretch>, i: number): boolean {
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
  const measure = () => seamStretch(seams, names);
  // Where the seams were before the pose.
  chains.forEach((_, c) => set(c, 0));
  const start = measure();
  chains.forEach((_, c) => set(c, 1));
  let now = measure();
  const tornParts = (m: ReturnType<typeof seamStretch>) => {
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

const pointsCache = new WeakMap<AbstractMesh, Map<string, SeamVertex[]>>();

/**
 * The vertices of `mesh` held most by a joint whose name matches `joints` (as skinGuard's seams keep them: each
 * influence's bone-space place and weight), found once per mesh and pattern.
 */
export function skinPoints(mesh: AbstractMesh, joints: RegExp): SeamVertex[] {
  const kept = pointsCache.get(mesh) ?? new Map<string, SeamVertex[]>();
  pointsCache.set(mesh, kept);
  const had = kept.get(joints.source);
  if (had) return had;
  const out: SeamVertex[] = [];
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
      const inf: [number, number][] = [];
      for (let k = 0; k < 4; k++) if (bw[v * 4 + k]! > 0 && nodes[bi[v * 4 + k]!]) inf.push([bi[v * 4 + k]!, bw[v * 4 + k]!]);
      const sum = inf.reduce((s, [, w]) => s + w, 0) || 1;
      out.push({ nodes: inf.map(([b]) => nodes[b]!), local: inf.map(([b]) => Vector3.TransformCoordinates(p, bones[b]!.getAbsoluteInverseBindMatrix())), weights: inf.map(([, w]) => w / sum) });
    }
  }
  kept.set(joints.source, out);
  return out;
}

/** How far the skin reaches along `dir` from `from` as drawn now (world): the most (`most`) or the least of its points. Null with none. */
export function skinReach(points: readonly SeamVertex[], from: Vector3, dir: Vector3, most: boolean): number | null {
  let best: number | null = null;
  for (const v of points) {
    const d = Vector3.Dot(drawnAt(v).subtractInPlace(from), dir);
    if (best === null || (most ? d > best : d < best)) best = d;
  }
  return best;
}
