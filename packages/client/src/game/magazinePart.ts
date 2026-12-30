import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Geometry } from '@babylonjs/core/Meshes/geometry';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Quaternion, Vector3, type Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { WEAPON_ATTACHMENTS } from '@tiletrigger/shared/attachments';
import { ownPart } from './attachments.ts';
import { cloudReady } from './cloudShadows.ts';
import { nextFrame } from './sliced.ts';

/** A gun's own magazine, free to come out of it (RELOAD-FEEL): the triangles of its model that are the magazine alone. */
export interface LooseMagazine {
  /** Its middle, in the gun's model space. */
  at: [number, number, number];
  /** Draw it `down` (model m) out of its seat; 0: home, drawn with the gun as ever (no draw of its own). */
  move(down: number, right?: number, ahead?: number): void;
}

const made = new WeakMap<TransformNode, LooseMagazine>();

/** The magazine freed on this gun (freeMagazine), if its model has one that comes away cleanly. */
export const magazineOf = (gun: TransformNode | null | undefined): LooseMagazine | undefined => (gun ? made.get(gun) : undefined);

/** What the points of a gun's mesh carry, as far as it has them. */
const KINDS = [VertexBuffer.PositionKind, VertexBuffer.NormalKind, VertexBuffer.UVKind, VertexBuffer.UV2Kind, VertexBuffer.TangentKind, VertexBuffer.ColorKind];

/** A few points and triangles of their own, with what the gun's mesh carries. */
interface Small {
  points: [string, Float32Array][];
  order: Uint32Array;
}

/** One mesh of a gun's model, cut: worked out once a model (`cuts`), for every copy of it. */
interface Cut {
  /** All its triangles, those with nothing of the magazine first (`rest` indices). */
  order: Uint32Array;
  rest: number;
  /** What of the others stays with the gun, its end closed; and the magazine, closed too. */
  stays: Small | null;
  loose: Small;
  /** The magazine's bounds, in the gun's model space. */
  min: Vector3;
  max: Vector3;
}

/** By the model's own geometry (all copies of a file share it), and by where the cut goes. */
const cuts = new WeakMap<Geometry, Map<string, Cut | null>>();
/** How many meshes were cut so far (tests). */
export const magazineWork = { cuts: 0 };

/** Points or triangles gone through before the cut may pause (cutAt), and how long it works on it a picture (ms). */
const STEP = 8192;
const SLICE_MS = 2;

/**
 * The triangles of `m` in two, cut clean along the height `s.y` between z `s.from` and `s.to`: the gun's, and the
 * magazine's under it. Triangles across the cut are divided there, and both ends are closed. Null: nothing of the
 * magazine in it. The mesh itself isn't touched. It pauses (yields) now and then, for whoever spreads it over pictures.
 */
function* cutAt(m: Mesh, idx: ArrayLike<number>, toModel: Matrix, s: { y: number; from: number; to: number }): Generator<void, Cut | null> {
  const pos = m.getVerticesData(VertexBuffer.PositionKind)!;
  const had = m.getTotalVertices();
  const y = new Float32Array(had);
  const near = new Uint8Array(had);
  const p = new Vector3();
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  let any = false;
  const w = toModel.m;
  for (let i = 0; i < had; i++) {
    if (i % STEP === STEP - 1) yield;
    const px = pos[i * 3]!;
    const py = pos[i * 3 + 1]!;
    const pz = pos[i * 3 + 2]!;
    y[i] = px * w[1]! + py * w[5]! + pz * w[9]! + w[13]! - s.y;
    if (y[i]! >= 0) continue;
    const z = px * w[2]! + py * w[6]! + pz * w[10]! + w[14]!;
    if (z < s.from || z > s.to) continue;
    near[i] = 1;
    Vector3.TransformCoordinatesFromFloatsToRef(px, py, pz, toModel, p);
    any = true;
    min.minimizeInPlace(p);
    max.maximizeInPlace(p);
  }
  if (!any) return null;
  const order = new Uint32Array(idx.length);
  let rest = 0;
  /** The other triangles, as points of the mesh. */
  const others: number[] = [];
  for (let t = 0; t + 2 < idx.length; t += 3) {
    if (t % (3 * STEP) === 3 * (STEP - 1)) yield;
    const i0 = idx[t]!;
    const i1 = idx[t + 1]!;
    const i2 = idx[t + 2]!;
    // (A triangle that reaches beyond the magazine's length is cut too, as long as what is under the cut is the magazine's.)
    const l0 = y[i0]! < 0;
    const l1 = y[i1]! < 0;
    const l2 = y[i2]! < 0;
    if ((l0 || l1 || l2) && (!l0 || near[i0]) && (!l1 || near[i1]) && (!l2 || near[i2])) others.push(i0, i1, i2);
    else {
      order[rest++] = i0;
      order[rest++] = i1;
      order[rest++] = i2;
    }
  }
  if (!others.length || !rest) return null;
  order.set(others, rest);
  yield;
  const streams = KINDS.flatMap((kind) => {
    const data = kind === VertexBuffer.PositionKind ? pos : m.getVerticesData(kind);
    return data ? [{ kind, data, size: Math.round(data.length / had), out: [] as number[] }] : [];
  });
  let count = 0;
  /** The mesh's point `i`, among the few of the pieces. */
  const taken = new Map<number, number>();
  const take = (i: number): number => {
    let n = taken.get(i);
    if (n === undefined) {
      for (const { data, size, out } of streams) for (let c = 0; c < size; c++) out.push(data[i * size + c]!);
      taken.set(i, (n = count++));
    }
    return n;
  };
  /** A new point, `k` of the way from the mesh's point `a` to its point `b`. */
  const between = (a: number, b: number, k: number): number => {
    for (const { data, size, out } of streams) for (let c = 0; c < size; c++) out.push(data[a * size + c]! + (data[b * size + c]! - data[a * size + c]!) * k);
    return count++;
  };
  const body: number[] = [];
  const loose: number[] = [];
  /** The cut's edges, as pairs of points. */
  const rim: number[] = [];
  for (let t = 0; t < others.length; t += 3) {
    const v = [others[t]!, others[t + 1]!, others[t + 2]!];
    const low = v.filter((i) => y[i]! < 0).length;
    if (low === 3) {
      loose.push(...v.map(take));
      continue;
    }
    // The point alone on its side first, the order (the side that is seen) kept.
    const alone = v.findIndex((i) => y[i]! < 0 === (low === 1));
    const [a, b, c] = [v[alone]!, v[(alone + 1) % 3]!, v[(alone + 2) % 3]!];
    const ab = between(a, b, y[a]! / (y[a]! - y[b]!));
    const ac = between(a, c, y[a]! / (y[a]! - y[c]!));
    (low === 1 ? loose : body).push(take(a), ab, ac);
    (low === 1 ? body : loose).push(ab, take(b), take(c), ab, take(c), ac);
    rim.push(ab, ac);
  }
  // Both ends closed: from the middle of the cut to each of its edges, seen from either side.
  if (rim.length) {
    for (const { size, out } of streams) {
      for (let c = 0; c < size; c++) {
        let sum = 0;
        for (const i of rim) sum += out[i * size + c]!;
        out.push(sum / rim.length);
      }
    }
    const middle = count++;
    for (let i = 0; i < rim.length; i += 2) for (const part of [body, loose]) part.push(middle, rim[i]!, rim[i + 1]!, middle, rim[i + 1]!, rim[i]!);
  }
  yield;
  /** Only the points `list` uses. */
  const small = (list: number[]): Small => {
    const at = new Map<number, number>();
    const small = new Uint32Array(list.length);
    list.forEach((i, k) => {
      if (!at.has(i)) at.set(i, at.size);
      small[k] = at.get(i)!;
    });
    const points = streams.map(({ kind, size, out }): [string, Float32Array] => {
      const data = new Float32Array(at.size * size);
      for (const [i, n] of at) for (let c = 0; c < size; c++) data[n * size + c] = out[i * size + c]!;
      return [kind, data];
    });
    return { points, order: small };
  };
  return { order, rest, stays: body.length ? small(body) : null, loose: small(loose), min, max };
}

/** `from`'s points (the same ones on the graphics card, not a copy) under another order of its triangles. */
function reordered(from: Geometry, order: Uint32Array): Geometry {
  const scene = from.getScene();
  const g = new Geometry(`${from.id}_magazine`, scene);
  // (Its bounds are known: not looked through again.)
  g.useBoundingInfoFromGeometry = true;
  g._boundingInfo = new BoundingInfo(from.extend.minimum, from.extend.maximum);
  for (const kind of from.getVerticesDataKinds()) {
    const vb = from.getVertexBuffer(kind)!;
    const { type, byteOffset: offset, byteStride: stride, normalized } = vb;
    g.setVerticesBuffer(new VertexBuffer(scene.getEngine(), vb._buffer, kind, { useBytes: true, size: vb.getSize(), type, offset, stride, normalized, instanced: vb.getIsInstanced(), takeBufferOwnership: true }), from.getTotalVertices());
  }
  g.setIndices(order, from.getTotalVertices());
  return g;
}

/** The meshes of `gun` a magazine may be cut from, each with where it stands on the gun, its cuts so far and this one's key. */
function* cuttable(gun: TransformNode, id: string): Generator<{ m: Mesh; geometry: Geometry; idx: ArrayLike<number>; toModel: Matrix; known: Map<string, Cut | null>; key: string }> {
  gun.computeWorldMatrix(true);
  const toGun = gun.getWorldMatrix().clone().invert();
  for (const m of gun.getChildMeshes(false)) {
    if (!(m instanceof Mesh) || !m.getTotalVertices() || !ownPart(m, gun) || m.subMeshes?.length !== 1) continue;
    const geometry = m.geometry;
    const idx = m.getIndices();
    if (!geometry || !idx || !geometry.isVerticesDataPresent(VertexBuffer.PositionKind)) continue;
    m.computeWorldMatrix(true);
    const toModel = m.getWorldMatrix().multiply(toGun);
    let known = cuts.get(geometry);
    if (!known) cuts.set(geometry, (known = new Map()));
    // (Rounded to whole numbers, and `+ 0`: a second player's copy has -0 where the first has 0.)
    yield { m, geometry, idx, toModel, known, key: `${id} ${Array.from(toModel.m, (v) => Math.round(v * 1e4) + 0).join(' ')}` };
  }
}

/**
 * Work out the cut of `gun`'s magazine (freeMagazine) a little each picture, before the gun is shown: the sharper copy
 * for your own hands has three times the points, and cut at once it cost the picture it came in up to 30 ms. Done, or
 * `stop()`: the gun is gone.
 */
export async function cutMagazineAhead(gun: TransformNode, id: string, stop: () => boolean): Promise<void> {
  const s = WEAPON_ATTACHMENTS[id]?.magazine?.stretch;
  if (!s) return;
  for (const { m, idx, toModel, known, key } of [...cuttable(gun, id)]) {
    if (known.has(key)) continue;
    const work = cutAt(m, idx, toModel, s);
    for (let t0 = performance.now(); ; ) {
      const { done, value } = work.next();
      if (done) {
        magazineWork.cuts++;
        known.set(key, value);
        break;
      }
      if (performance.now() - t0 < SLICE_MS) continue;
      await nextFrame();
      if (stop()) return;
      t0 = performance.now();
    }
  }
}

/** Whether `gun`'s cut is worked out already (another copy of its model had it), or there is none to make. */
export function magazineKnown(gun: TransformNode, id: string): boolean {
  if (!WEAPON_ATTACHMENTS[id]?.magazine?.stretch) return true;
  for (const { known, key } of cuttable(gun, id)) if (!known.has(key)) return false;
  return true;
}

/**
 * freeMagazine for a gun that must be drawn at once (one just picked up): at once if its cut is known, else worked out a
 * little each picture while the gun is drawn whole, and freed then. A reload begun before that moves without it.
 */
export function freeMagazineSoon(gun: TransformNode, id: string, gone: () => boolean): void {
  if (magazineKnown(gun, id)) return freeMagazine(gun, id);
  void cutMagazineAhead(gun, id, gone).then(() => {
    if (!gone()) freeMagazine(gun, id);
  });
}

/**
 * Free the magazine of `gun` (your own first-person copy of weapon `id`, after its attachments are on: an extended
 * magazine is drawn longer first). Which part of the model is the magazine is measured with the attachments
 * (gun-top.mjs magazineCut: under `y`, between z `from` and `to`); a gun without that measure keeps its model whole.
 * At rest the gun is drawn as before, every triangle of it in one go, those with the magazine last; while the magazine
 * is out they are left off, and two small pieces are drawn instead: what of them is the gun's, and the magazine. The
 * cut is worked out once a model: another copy of it (a second player's, one drawn again) shares it.
 */
export function freeMagazine(gun: TransformNode, id: string): void {
  const s = WEAPON_ATTACHMENTS[id]?.magazine?.stretch;
  if (!s) return;
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const parts: { gun: SubMesh; rest: number; whole: number }[] = [];
  let holder: TransformNode | null = null;
  let still: TransformNode | null = null;
  // (All of them first: the pieces hung on the gun below are its children too.)
  for (const { m, geometry, idx, toModel, known, key } of [...cuttable(gun, id)]) {
    let cut = known.get(key);
    if (cut === undefined) {
      const work = cutAt(m, idx, toModel, s);
      let step = work.next();
      while (!step.done) step = work.next();
      magazineWork.cuts++;
      known.set(key, (cut = step.value));
    }
    if (!cut) continue;
    reordered(geometry, cut.order).applyToMesh(m);
    if (!holder || !still) {
      holder = new TransformNode(`magazine_${id}`, gun.getScene());
      still = new TransformNode(`magazine_well_${id}`, gun.getScene());
      for (const n of [holder, still]) {
        n.parent = gun;
        n.setEnabled(false);
      }
    }
    for (const [piece, parent, name] of [[cut.loose, holder, 'magazine'], [cut.stays, still, 'well']] as const) {
      if (!piece) continue;
      // (Not a clone of the mesh: that one's deep copy took longer than all the rest.)
      const out = new Mesh(`${m.name}_${name}`, m.getScene());
      out.material = m.material;
      out.layerMask = m.layerMask;
      out.receiveShadows = m.receiveShadows;
      out.hasVertexAlpha = m.hasVertexAlpha;
      out.alwaysSelectAsActiveMesh = m.alwaysSelectAsActiveMesh;
      out.sideOrientation = m.sideOrientation;
      out.parent = parent;
      // (Where it stood on the gun: its parent is the gun's own frame.)
      toModel.decompose(out.scaling, (out.rotationQuaternion = Quaternion.Identity()), out.position);
      out.renderingGroupId = m.renderingGroupId;
      out.isPickable = false;
      const g = new Geometry(out.name, m.getScene());
      for (const [kind, data] of piece.points) g.setVerticesData(kind, data);
      g.setIndices(piece.order);
      g.applyToMesh(out);
      out.subMeshes = [];
      new SubMesh(0, 0, out.getTotalVertices(), 0, piece.order.length, out);
    }
    min.minimizeInPlace(cut.min);
    max.maximizeInPlace(cut.max);
    parts.push({ gun: m.subMeshes[0]!, rest: cut.rest, whole: cut.order.length });
  }
  if (!holder || !still) return;
  const [node, well] = [holder, still];
  made.set(gun, {
    at: [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2],
    move: (down, right = 0, ahead = 0) => {
      const away = down > 0;
      if (node.isEnabled(false) !== away) {
        node.setEnabled(away);
        well.setEnabled(away);
        for (const x of parts) x.gun.indexCount = away ? x.rest : x.whole;
      }
      if (away) node.position.set(right, -down, ahead);
    },
  });
}

/** What the off hand brings to a gun whose own model has no loose magazine (reloadView.ts `carry`). */
export type Carried = 'shell' | 'round' | 'magazine';

const pieces = new WeakMap<TransformNode, Map<Carried, Mesh>>();

/** Draw `what` in the off hand of `gun` at `at` (its model space), or nothing: made the first time it is needed. */
export function carry(gun: TransformNode | undefined, what: Carried | null, at: readonly [number, number, number]): void {
  if (!gun) return;
  let mine = pieces.get(gun);
  if (!what && !mine) return;
  if (!mine) pieces.set(gun, (mine = new Map()));
  for (const [k, m] of mine) if (k !== what && m.isEnabled(false)) m.setEnabled(false);
  if (!what) return;
  let m = mine.get(what);
  if (!m) mine.set(what, (m = build(gun, what)));
  if (!m.isEnabled(false)) m.setEnabled(true);
  m.position.set(at[0], at[1], at[2]);
}

function build(gun: TransformNode, what: Carried): Mesh {
  const scene = gun.getScene();
  const m = what === 'magazine' ? CreateBox('carried_magazine', { width: 0.022, height: 0.11, depth: 0.034 }, scene) : CreateCylinder(`carried_${what}`, what === 'shell' ? { height: 0.066, diameter: 0.02, tessellation: 10 } : { height: 0.034, diameter: 0.011, tessellation: 8 }, scene);
  m.material = finish(scene, what);
  if (what !== 'magazine') m.rotation.x = Math.PI / 2;
  else m.rotation.x = 0.2;
  m.parent = gun;
  m.renderingGroupId = 1;
  m.isPickable = false;
  return m;
}

const COLORS: Record<Carried, [string, number]> = { shell: ['#8e2a22', 0.12], round: ['#b08a3c', 0.4], magazine: ['#24262a', 0.25] };

function finish(scene: Scene, what: Carried): StandardMaterial {
  const name = `carried_${what}`;
  const known = scene.getMaterialByName(name);
  if (known instanceof StandardMaterial) return known;
  const made = new StandardMaterial(name, scene);
  const [color, shine] = COLORS[what];
  made.diffuseColor = Color3.FromHexString(color);
  made.specularColor = new Color3(shine, shine, shine);
  cloudReady(made); // (Made at the first reload, mid-match: with the clouds' shadow at once, or it compiles twice.)
  return made;
}
