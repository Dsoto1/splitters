import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { SHIELD_ARM_TURN, SHIELD_FACE_YAW, type WeaponHold } from '@tiletrigger/shared';
import { freshWorld } from './freshWorld.ts';
import { PAIR_AWAY_DROP } from './pairView.ts';

// The first-person shield's place, raise and bash: only a match draws them, so they stay out of the menu's first load
// (docs/LOADING.md, "The budget": pairView.ts is on the menu's path through the character animator).

/**
 * The shield arm (docs/ARSENAL.md, "The shield arm"): where a shield worn on the left arm sits, worked out as a
 * right-hand item under the mirror (x out to the side): at the shield's `viewOffset`, its face to the front as a held
 * shield's is, its inner rim edge-on toward the middle of the view (SHIELD_ARM_TURN), the middle clear; `up` (0..1)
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

/**
 * A shield's inside, first person (owner, 2026-12-04: the shield read backwards). The shield models (Meshy
 * image-to-3D) are textured alike on both sides, the back a mirror of the face, so from behind the shield you saw its
 * face, mirrored. Each opaque part of the model is drawn again in a plain colour SHIELD_INSIDE_BACK nearer you (model
 * -z, toward the holder): its back covers the copied face with a plain inside and grip, while the face in front still
 * hides it from the front. A shield with glass (the Riot Shield's window) has a polymer inside and keeps its window
 * clear. The copies are the shield node's children (gone with it). Returns how many parts were lined.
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
  const mat = insideMaterial(source, `${node.name}_inside`, colour, scene);
  let lined = 0;
  // A window (the Riot Shield's): the model's back has no hole there, so a depth-only copy of its glass, nearer you
  // still, goes first in the view's rendering group (view.ts) and the back and the inside behind it never draw: you
  // see out through it.
  for (const m of meshes) {
    if (lods.has(m) || !m.material || !(m.material.needAlphaBlending() || /glass/i.test(m.material.name))) continue;
    const w = m.clone(SHIELD_WINDOW_MASK, m.parent, true);
    if (!w) continue;
    for (const l of w.getLODLevels().slice()) w.removeLODLevel(l.mesh as Mesh);
    const mask = new StandardMaterial(`${node.name}_window`, scene);
    mask.disableColorWrite = true;
    mask.disableLighting = true;
    mask.backFaceCulling = false;
    w.material = mask;
    nearer(w, node, SHIELD_WINDOW_BACK);
    w.isPickable = false;
  }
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

/** Move a copy of a shield's part `by` (model m) nearer the holder, along the shield node's -z, in its parent's space (a glTF root turns it). */
function nearer(c: Mesh, node: TransformNode, by: number): void {
  const parent = c.parent as TransformNode | null;
  const back = Vector3.TransformNormal(new Vector3(0, 0, -by), freshWorld(node));
  c.position.addInPlace(parent ? Vector3.TransformNormal(back, freshWorld(parent).clone().invert()) : back);
}

/** A plain material for the inside: PBR, rough and not metal, as the shield's own (lit as it is), in `colour`. */
function insideMaterial(source: Material | null | undefined, name: string, colour: Color3, scene: Scene): Material {
  if (source instanceof PBRMaterial) {
    const m = new PBRMaterial(name, scene);
    m.albedoColor = colour;
    m.metallic = 0;
    m.roughness = 0.75;
    m.environmentIntensity = source.environmentIntensity;
    m.directIntensity = source.directIntensity;
    return m;
  }
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = colour;
  m.emissiveColor = colour.scale(0.5);
  m.specularColor = new Color3(0.04, 0.04, 0.04);
  return m;
}
