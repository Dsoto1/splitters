import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { SHIELD_ARM_TURN, SHIELD_FACE_YAW, type WeaponHold } from '@tiletrigger/shared';
import { freshWorld } from './freshWorld.ts';
import { PAIR_AWAY_DROP } from './pairView.ts';
import { cloudReady } from './cloudShadows.ts';

// The first-person shield's place, raise and bash: only a match draws them, so they stay out of the menu's first load
// (docs/LOADING.md, "The budget": pairView.ts is on the menu's path through the character animator).

/**
 * The shield arm (docs/ARSENAL.md, "The shield arm"): where a shield worn on the left arm sits, worked out as a
 * right-hand item under the mirror (x out to the side): at the shield's `viewOffset`, its face to the front as a held
 * shield's is, a little out from the body (SHIELD_ARM_TURN), the middle clear by where it sits; `up` (0..1)
 * brings it from below. `raise` (0..1: the second trigger, docs/GUNPLAY_SPEC.md "Shields that block") brings it up and
 * across in front, square to the front (SHIELD_RAISED_VIEW); `bash` (shieldBash) drives it out and in toward the middle;
 * `tuck` (0..1, shieldTuck: a blade's swing beside it) takes it down and out of the cut's way, turned edge-on.
 */
export function shieldPlace(offset: readonly [number, number, number], up: number, raise = 0, bash: ShieldBash = NO_BASH, tuck = 0): { x: number; y: number; z: number; yaw: number; pitch: number; roll: number } {
  const r = raise;
  const v = SHIELD_RAISED_VIEW;
  const k = SHIELD_TUCK;
  const x = offset[0] + (v.offset[0] - offset[0]) * r - bash.across + k.offset[0] * tuck;
  const y = offset[1] + (v.offset[1] - offset[1]) * r - (1 - up) * PAIR_AWAY_DROP + k.offset[1] * tuck;
  const z = offset[2] + (v.offset[2] - offset[2]) * r + bash.out + k.offset[2] * tuck;
  const yaw = SHIELD_ARM_TURN.yaw + (v.yaw - SHIELD_ARM_TURN.yaw) * r + k.yaw * tuck;
  const pitch = SHIELD_ARM_TURN.pitch + (v.pitch - SHIELD_ARM_TURN.pitch) * r + k.pitch * tuck;
  const roll = SHIELD_ARM_TURN.roll + (v.roll - SHIELD_ARM_TURN.roll) * r;
  // The bash squares the face to the front (SHIELD_FACE_YAW); coming up from below, the top tipped back toward you.
  return { x, y, z, yaw: SHIELD_FACE_YAW + (yaw - SHIELD_FACE_YAW) * (1 - bash.face), pitch: pitch * (1 - bash.face) - (1 - up) * 0.5, roll: roll * (1 - bash.face) };
}

/** The shield raised in front, first person (as a right-hand item under the mirror): low across the middle, square on. */
export const SHIELD_RAISED_VIEW = { offset: [0.2, -0.34, 0.6] as const, yaw: SHIELD_FACE_YAW, pitch: 0.05, roll: 0 };

/** A shield bash's motion at a moment of it: out along the view (m), in toward the middle (m), squared to the front (0..1). */
export interface ShieldBash {
  out: number;
  across: number;
  face: number;
}
const NO_BASH: ShieldBash = { out: 0, across: 0, face: 0 };
/** How long a shield bash's motion takes in first person (s): a short wind back, the drive out, the hold and the return. */
export const SHIELD_BASH_SECONDS = 0.5;

/**
 * A shield bash (the shield in hand's melee: owner's lead 2026-11-30, it barely moved): `t` 0..1 through
 * SHIELD_BASH_SECONDS. Pulled back a little (to 0.12), driven out 0.36 m and 0.14 m in toward the middle, squared to the
 * front (to 0.32, when the blow lands), held a moment, then back by the end. Zero outside 0..1.
 */
export function shieldBash(t: number): ShieldBash {
  if (!(t > 0 && t < 1)) return NO_BASH;
  const smooth = (k: number) => k * k * (3 - 2 * k);
  if (t < 0.12) return { out: -0.05 * smooth(t / 0.12), across: 0, face: 0 };
  if (t < 0.32) {
    const k = smooth((t - 0.12) / 0.2);
    return { out: -0.05 + 0.41 * k, across: 0.14 * k, face: k };
  }
  if (t < 0.45) return { out: 0.36, across: 0.14, face: 1 };
  const k = smooth((t - 0.45) / 0.55);
  return { out: 0.36 * (1 - k), across: 0.14 * (1 - k), face: 1 - k };
}

/**
 * The shield tucked out of a blade's swing, first person (owner, 2026-12-04: the sword's swing passed over the shield):
 * at a full tuck it is this far down and out to the side (m, as a right-hand item under the mirror: +x out) and turned
 * this much further edge-on to the eye and tipped back (rad), so the cut down and across to the lower left passes in
 * front of it, never through it. The shield's guard in the match doesn't move (view only).
 */
export const SHIELD_TUCK = { offset: [0.16, -0.22, -0.06] as const, yaw: -0.4, pitch: -0.25 };

/**
 * How far the shield is tucked (0..1) at `u` (0..1) through a blade's swing (meleeView's swing curve; null or outside
 * 0..1: none): out of the way during the wind-up, before the cut comes down (by 0.2), kept through the cut, and back
 * as the blade returns (by 0.9).
 */
export function shieldTuck(u: number | null): number {
  if (u === null || !(u > 0 && u < 1)) return 0;
  const smooth = (k: number) => k * k * (3 - 2 * k);
  if (u < 0.2) return smooth(u / 0.2);
  if (u < 0.6) return 1;
  if (u < 0.9) return 1 - smooth((u - 0.6) / 0.3);
  return 0;
}

/** The hand's hold on a shield's grip, first person: a fist round an upright bar behind its face (WeaponHold `handle`). */
export function shieldHold(hold: WeaponHold): WeaponHold {
  return { ...hold, handle: 'y' };
}

/** How far (model m) a shield's inside lining sits behind its own back (addShieldInside). */
export const SHIELD_INSIDE_BACK = 0.006;
/** How far (model m) a shield window's depth-only copy sits nearer you than the shield's back (in front of its inside). */
export const SHIELD_WINDOW_BACK = 0.014;
/** The name of a shield window's depth-only copy (view.ts draws it first in the view's rendering group). */
export const SHIELD_WINDOW_MASK = 'shieldWindowMask';
/** The inside's colours: leather or hide on a wooden or bronze shield, dark polymer behind a riot shield's window. */
const INSIDE_LEATHER = new Color3(0.13, 0.08, 0.045);
const INSIDE_POLYMER = new Color3(0.05, 0.055, 0.06);
/** The riot shield's inside over its own colour map: darker and a little cooler than its face. */
export const INSIDE_POLYMER_TINT = new Color3(0.5, 0.52, 0.56);

/**
 * A shield's inside, first person (owner, 2026-12-04: the shield read backwards). The shield models (Meshy
 * image-to-3D) are textured alike on both sides, the back a mirror of the face, so from behind the shield you saw its
 * face, mirrored. Each opaque part of the model is drawn again in a plain colour SHIELD_INSIDE_BACK nearer you (model
 * -z, toward the holder): its back covers the copied face with a plain inside and grip, while the face in front still
 * hides it from the front. A shield with glass (the Riot Shield's window) has a polymer inside (its own maps, tinted
 * dark) and keeps its window clear. The copies are the shield node's children (gone with it). Returns how many parts were lined.
 */
export function addShieldInside(node: TransformNode, scene: Scene): number {
  const meshes = node.getChildMeshes(false).filter((m): m is Mesh => m instanceof Mesh);
  const lods = new Set<unknown>();
  for (const m of meshes) for (const l of m.getLODLevels()) if (l.mesh) lods.add(l.mesh);
  const glass = meshes.some((m) => m.material && (m.material.needAlphaBlending() || /glass/i.test(m.material.name)));
  // The model's own material, untextured, in the inside's colour: lit as the shield is (the view's lights and its
  // environment), so the inside shades with it rather than standing out flat.
  const colour = glass ? INSIDE_POLYMER : INSIDE_LEATHER;
  const source = meshes.find((m) => m.material && !m.material.needAlphaBlending())?.material;
  const mat = insideMaterial(source, `${node.name}_inside`, colour, scene, glass);
  let lined = 0;
  // A window (the Riot Shield's): the model's back has no hole there, so a depth-only cover nearer you still goes first
  // in the view's rendering group (view.ts) and the back and the inside behind it never draw: you see out through it.
  // The cover is the window's outline (windowOutline: its convex hull, flat, nearer than all of it), not a copy of its
  // glass: the glass is the triangles the build found painted as window, so its edge is a saw of whole triangles, and
  // the inside's lining showed that saw as dark teeth round the view (owner, 2026-12-06: "looks jagged"). Specks of
  // glass the build found elsewhere on the face (scuffs the window's colour) are filled with the inside instead of
  // being pinholes.
  const mask = new StandardMaterial(`${node.name}_window`, scene);
  mask.disableColorWrite = true;
  mask.disableLighting = true;
  mask.backFaceCulling = false;
  let covers = 0;
  for (const m of meshes) {
    if (lods.has(m) || !m.material || !(m.material.needAlphaBlending() || /glass/i.test(m.material.name))) continue;
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    const idx = m.getIndices();
    const outline = pos && idx ? windowOutline(pos, idx) : null;
    if (!pos || !idx || !outline) continue;
    const { hull, zNear } = outline;
    const [cx, cy] = hull.reduce(([x, y], p) => [x + p[0] / hull.length, y + p[1] / hull.length], [0, 0]);
    const positions = [cx, cy, zNear, ...hull.flatMap(([x, y]) => [x, y, zNear])];
    const indices = hull.flatMap((_, i) => [0, 1 + i, 1 + ((i + 1) % hull.length)]);
    const w = partBeside(m, SHIELD_WINDOW_MASK, scene, { positions, indices });
    w.material = mask;
    nearer(w, node, SHIELD_WINDOW_BACK);
    covers++;
    const stray: number[] = [];
    for (let t = 0; t < outline.window.length; t++) if (!outline.window[t]) stray.push(idx[t * 3]!, idx[t * 3 + 1]!, idx[t * 3 + 2]!);
    if (stray.length) {
      const normals = m.getVerticesData(VertexBuffer.NormalKind);
      const plug = partBeside(m, `${m.name}_plug`, scene, { positions: Array.from(pos), indices: stray, ...(normals ? { normals: Array.from(normals) } : {}) });
      plug.material = mat;
      lined++;
    }
  }
  if (!covers) mask.dispose();
  for (const m of meshes) {
    if (lods.has(m) || m.getTotalVertices() === 0 || !m.material || m.material.needAlphaBlending() || /glass/i.test(m.material.name)) continue;
    const c = m.clone(`${m.name}_inside`, m.parent, true);
    if (!c) continue;
    for (const l of c.getLODLevels().slice()) c.removeLODLevel(l.mesh as Mesh);
    c.material = mat;
    nearer(c, node, SHIELD_INSIDE_BACK);
    c.isPickable = false;
    lined++;
  }
  if (!lined) mat.dispose();
  return lined;
}

/** A new part of the shield made from `data` in `beside`'s own space (its parent and place), not pickable. */
function partBeside(beside: Mesh, name: string, scene: Scene, data: { positions: number[]; indices: number[]; normals?: number[] }): Mesh {
  const part = new Mesh(name, scene);
  part.parent = beside.parent;
  part.position.copyFrom(beside.position);
  if (beside.rotationQuaternion) part.rotationQuaternion = beside.rotationQuaternion.clone();
  else part.rotation.copyFrom(beside.rotation);
  part.scaling.copyFrom(beside.scaling);
  const vd = new VertexData();
  vd.positions = data.positions;
  vd.indices = data.indices;
  if (data.normals) vd.normals = data.normals;
  vd.applyToMesh(part);
  part.renderingGroupId = beside.renderingGroupId;
  part.isPickable = false;
  return part;
}

/** A shield's window as the view covers it (windowOutline). */
export interface WindowOutline {
  /** The window's outline across the face (model x, y), convex, in order round it. */
  hull: [number, number][];
  /** The window's nearest depth toward the holder (model z: the least). */
  zNear: number;
  /** Per glass triangle: part of the window (true) or a speck elsewhere on the face (false). */
  window: boolean[];
}

/**
 * The window among a shield's glass triangles (`pos` its vertex positions, `glass` the glass triangles' indices):
 * triangles that share a corner are one pane, and the panes of at least `share` of the biggest one's area are the
 * window (front and back); the rest are specks. Its outline is the convex hull of the window's corners across the face
 * (a riot shield's window is a rounded box: convex), so its edge is straight where the glass's is a saw. Null: no glass.
 */
export function windowOutline(pos: ArrayLike<number>, glass: ArrayLike<number>, share = 0.3): WindowOutline | null {
  const tris = Math.floor(glass.length / 3);
  if (!tris) return null;
  const parent = Array.from({ length: tris }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  const byCorner = new Map<string, number>();
  const area = new Float64Array(tris);
  const v = (i: number, k: number) => pos[glass[i]! * 3 + k]!;
  for (let t = 0; t < tris; t++) {
    const a = t * 3;
    const [ux, uy, uz] = [v(a + 1, 0) - v(a, 0), v(a + 1, 1) - v(a, 1), v(a + 1, 2) - v(a, 2)];
    const [wx, wy, wz] = [v(a + 2, 0) - v(a, 0), v(a + 2, 1) - v(a, 1), v(a + 2, 2) - v(a, 2)];
    area[t] = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
    for (let k = 0; k < 3; k++) {
      const key = `${Math.round(v(a + k, 0) * 1e4)},${Math.round(v(a + k, 1) * 1e4)},${Math.round(v(a + k, 2) * 1e4)}`;
      const o = byCorner.get(key);
      if (o === undefined) byCorner.set(key, t);
      else parent[find(t)] = find(o);
    }
  }
  const sums = new Map<number, number>();
  for (let t = 0; t < tris; t++) sums.set(find(t), (sums.get(find(t)) ?? 0) + area[t]!);
  const biggest = Math.max(...sums.values());
  const window = Array.from({ length: tris }, (_, t) => sums.get(find(t))! >= biggest * share);
  const pts: [number, number][] = [];
  let zNear = Infinity;
  for (let t = 0; t < tris; t++) {
    if (!window[t]) continue;
    for (let k = 0; k < 3; k++) {
      pts.push([v(t * 3 + k, 0), v(t * 3 + k, 1)]);
      zNear = Math.min(zNear, v(t * 3 + k, 2));
    }
  }
  return { hull: convexHull(pts), zNear, window };
}

/** The convex hull of points (monotone chain), counter-clockwise, no repeated or in-line corners. */
export function convexHull(points: [number, number][]): [number, number][] {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return pts;
  const cross = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  const upper: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Move a copy of a shield's part `by` (model m) nearer the holder, along the shield node's -z, in its parent's space (a glTF root turns it). */
function nearer(c: Mesh, node: TransformNode, by: number): void {
  const parent = c.parent as TransformNode | null;
  const back = Vector3.TransformNormal(new Vector3(0, 0, -by), freshWorld(node));
  c.position.addInPlace(parent ? Vector3.TransformNormal(back, freshWorld(parent).clone().invert()) : back);
}

/**
 * The inside's material: PBR, rough and not metal, as the shield's own (lit as it is), in `colour`. `textured` (a
 * polymer riot shield): its own colour and normal maps under a dark tint instead of a flat colour, so the inside reads
 * as moulded polymer with its wear (owner, 2026-12-06: held alone it "draws with no textures"), without the face's lit
 * lines (no glow map).
 */
function insideMaterial(source: Material | null | undefined, name: string, colour: Color3, scene: Scene, textured = false): Material {
  if (source instanceof PBRMaterial) {
    const m = new PBRMaterial(name, scene);
    m.albedoColor = colour;
    if (textured && source.albedoTexture) {
      m.albedoTexture = source.albedoTexture;
      m.albedoColor = INSIDE_POLYMER_TINT;
      if (source.bumpTexture) m.bumpTexture = source.bumpTexture;
    }
    m.metallic = 0;
    m.roughness = 0.75;
    m.environmentIntensity = source.environmentIntensity;
    m.directIntensity = source.directIntensity;
    // WARM-CLOUD-2: made when a shield is first held, mid-match: the cloud shadow at once.
    cloudReady(m);
    return m;
  }
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = colour;
  m.emissiveColor = colour.scale(0.5);
  m.specularColor = new Color3(0.04, 0.04, 0.04);
  cloudReady(m);
  return m;
}

/** For test/cloudReadyWeapons.test.ts. */
export { insideMaterial as shieldInsideMaterial };
