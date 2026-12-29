import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { SubMesh } from '@babylonjs/core/Meshes/subMesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3, type Matrix } from '@babylonjs/core/Maths/math.vector';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import type { Scene } from '@babylonjs/core/scene';
import { WEAPON_ATTACHMENTS } from '@tiletrigger/shared/attachments';
import { ownPart } from './attachments.ts';
import { cloudReady } from './cloudShadows.ts';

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

/**
 * The triangles of `m` in two, cut clean along the height `s.y` between z `s.from` and `s.to`: the gun's, and the
 * magazine's under it. Triangles across the cut are divided there, and both ends are closed. `min` and `max` grow by
 * the magazine's points (gun's model space). Null: nothing of the magazine in it.
 */
function cutAt(m: Mesh, idx: ArrayLike<number>, toModel: Matrix, s: { y: number; from: number; to: number }, min: Vector3, max: Vector3): { points: [string, Float32Array][]; order: Uint32Array; body: number; count: number } | null {
  const streams: { kind: string; size: number; data: ArrayLike<number>; more: number[] }[] = [];
  for (const kind of KINDS) {
    const data = m.getVerticesData(kind);
    if (data) streams.push({ kind, size: Math.round(data.length / m.getTotalVertices()), data, more: [] });
  }
  const had = m.getTotalVertices();
  let count = had;
  const y = new Float32Array(count);
  const near = new Uint8Array(count);
  const p = new Vector3();
  const pos = streams[0]!.data;
  let any = false;
  const w = toModel.m;
  for (let i = 0; i < count; i++) {
    const px = pos[i * 3]!;
    const py = pos[i * 3 + 1]!;
    const pz = pos[i * 3 + 2]!;
    const z = px * w[2]! + py * w[6]! + pz * w[10]! + w[14]!;
    y[i] = px * w[1]! + py * w[5]! + pz * w[9]! + w[13]! - s.y;
    if (y[i]! >= 0 || z < s.from || z > s.to) continue;
    near[i] = 1;
    Vector3.TransformCoordinatesFromFloatsToRef(px, py, pz, toModel, p);
    any = true;
    min.minimizeInPlace(p);
    max.maximizeInPlace(p);
  }
  if (!any) return null;
  /** A new point, `k` of the way from point `a` to point `b`. */
  const between = (a: number, b: number, k: number): number => {
    for (const { data, size, more } of streams) for (let c = 0; c < size; c++) more.push(data[a * size + c]! + (data[b * size + c]! - data[a * size + c]!) * k);
    return count++;
  };
  // (Most triangles are the gun's, whole: those go straight into the new order.)
  const whole = new Uint32Array(idx.length);
  let n = 0;
  const body: number[] = [];
  const loose: number[] = [];
  /** The cut's edges, as pairs of points. */
  const rim: number[] = [];
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const i0 = idx[t]!;
    const i1 = idx[t + 1]!;
    const i2 = idx[t + 2]!;
    // (A triangle that reaches beyond the magazine's length is cut too, as long as what is under the cut is the magazine's.)
    const [l0, l1, l2] = [y[i0]! < 0, y[i1]! < 0, y[i2]! < 0];
    const low = (l0 && !near[i0]) || (l1 && !near[i1]) || (l2 && !near[i2]) ? 0 : (l0 ? 1 : 0) + (l1 ? 1 : 0) + (l2 ? 1 : 0);
    if (!low) {
      whole[n++] = i0;
      whole[n++] = i1;
      whole[n++] = i2;
      continue;
    }
    const v = [i0, i1, i2];
    if (low === 3) {
      loose.push(...v);
      continue;
    }
    // The point alone on its side first, the order (the side that is seen) kept.
    const alone = v.findIndex((i) => (y[i]! < 0 ? 1 : 0) === (low === 1 ? 1 : 0));
    const [a, b, c] = [v[alone]!, v[(alone + 1) % 3]!, v[(alone + 2) % 3]!];
    const ab = between(a, b, y[a]! / (y[a]! - y[b]!));
    const ac = between(a, c, y[a]! / (y[a]! - y[c]!));
    (low === 1 ? loose : body).push(a, ab, ac);
    (low === 1 ? body : loose).push(ab, b, c, ab, c, ac);
    rim.push(ab, ac);
  }
  if (!loose.length || !n) return null;
  // Both ends closed: from the middle of the cut to each of its edges, seen from either side.
  if (rim.length) {
    for (const { size, more } of streams) {
      for (let c = 0; c < size; c++) {
        let sum = 0;
        for (const i of rim) sum += more[(i - had) * size + c]!;
        more.push(sum / rim.length);
      }
    }
    const middle = count++;
    for (let i = 0; i < rim.length; i += 2) for (const part of [body, loose]) part.push(middle, rim[i]!, rim[i + 1]!, middle, rim[i + 1]!, rim[i]!);
  }
  const order = new Uint32Array(n + body.length + loose.length);
  order.set(whole.subarray(0, n));
  order.set(body, n);
  order.set(loose, n + body.length);
  const points = streams.map(({ kind, data, more }): [string, Float32Array] => {
    const all = new Float32Array(data.length + more.length);
    all.set(data);
    all.set(more, data.length);
    return [kind, all];
  });
  return { points, order, body: n + body.length, count };
}

/**
 * Free the magazine of `gun` (your own first-person copy of weapon `id`, after its attachments are on: an extended
 * magazine is drawn longer first). Which part of the model is the magazine is measured with the attachments
 * (gun-top.mjs magazineCut: under `y`, between z `from` and `to`); a gun without that measure keeps its model whole.
 * At rest the gun is drawn as before, in one go: its triangles are put in the order gun, magazine, and only while the
 * magazine is out are the two drawn apart, from the same points.
 */
export function freeMagazine(gun: TransformNode, id: string): void {
  const s = WEAPON_ATTACHMENTS[id]?.magazine?.stretch;
  if (!s) return;
  gun.computeWorldMatrix(true);
  const toGun = gun.getWorldMatrix().clone().invert();
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  const parts: { gun: SubMesh; rest: number; whole: number }[] = [];
  let holder: TransformNode | null = null;
  for (const m of gun.getChildMeshes(false)) {
    if (!(m instanceof Mesh) || !m.getTotalVertices() || !ownPart(m, gun) || m.subMeshes?.length !== 1) continue;
    const idx = m.getIndices();
    if (!idx || !m.getVerticesData(VertexBuffer.PositionKind)) continue;
    m.computeWorldMatrix(true);
    const toModel = m.getWorldMatrix().multiply(toGun);
    const cut = cutAt(m, idx, toModel, s, min, max);
    if (!cut) continue;
    // The gun's own copy of the points and triangles (other copies of the model share theirs).
    m.makeGeometryUnique();
    for (const [kind, data] of cut.points) m.setVerticesData(kind, data);
    m.setIndices(cut.order, cut.count);
    m.refreshBoundingInfo();
    if (!holder) {
      holder = new TransformNode(`magazine_${id}`, gun.getScene());
      holder.parent = gun;
      holder.setEnabled(false);
    }
    const out = m.clone(`${m.name}_magazine`, null, true);
    out.parent = holder;
    // (Where it stood on the gun: the holder is the gun's own frame.)
    toModel.decompose(out.scaling, (out.rotationQuaternion ??= m.absoluteRotationQuaternion.clone()), out.position);
    out.renderingGroupId = m.renderingGroupId;
    out.isPickable = false;
    out.subMeshes = [];
    new SubMesh(0, 0, m.getTotalVertices(), cut.body, cut.order.length - cut.body, out);
    parts.push({ gun: m.subMeshes[0]!, rest: cut.body, whole: cut.order.length });
  }
  if (!holder) return;
  const node = holder;
  made.set(gun, {
    at: [(min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2],
    move: (down, right = 0, ahead = 0) => {
      const away = down > 0;
      if (node.isEnabled(false) !== away) {
        node.setEnabled(away);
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
