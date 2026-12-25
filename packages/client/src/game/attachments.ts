import { Color3 } from '@babylonjs/core/Maths/math.color';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { reduceFlashing } from './reduceFlashing.ts';
import type { WeaponDefinition, WeaponHold } from '@tiletrigger/shared';
import { ATTACHMENT_KINDS, WEAPON_ATTACHMENTS, attachmentKeyOf, attachmentMods, attachmentsOn, type AttachmentKind, type AttachmentMods, type GunAttachmentSlot } from '@tiletrigger/shared/attachments';
import { everyonesPicks, picksFor } from './optics.ts';
import { railLightAt, railLook, type RailOwner } from './railSources.ts';

/**
 * Weapon attachments on the gun as drawn (QUEUE Features "Weapon attachments"; content/attachments.json; shared
 * sim/attachments.ts): the suppressor, compensator, muzzle brake or flash hider at the muzzle, the foregrip under the
 * handguard, each its own model placed on the gun's anchor (measured by tools/content/attachments.mjs) at the gun's
 * scale, for everyone (your own copy in the gun's rendering group). A muzzle attachment moves the muzzle (the flash, the
 * tracers) to its front end; a foregrip takes the support hand. Which a player carries: their picks (yours from your
 * loadout, others' from the roster: optics.ts picksFor).
 */

export type AttachmentModelLoader = (path: string) => Promise<TransformNode>;
type Carried = AttachmentKind & { id: string };

/** The attachments `def` carries in the hands of the player in `slot` (no slot: yours), slot → kind. */
export const attachmentsFor = (def: Pick<WeaponDefinition, 'id'>, slot?: number): Partial<Record<'muzzle' | 'underbarrel' | 'side' | 'magazine', Carried>> => attachmentsOn(def.id, picksFor(slot));

/** Their mods (the flash's size, the shot's loudness and muffling, how far it is heard). */
export const attachmentModsFor = (def: Pick<WeaponDefinition, 'id'>, slot?: number): AttachmentMods => attachmentMods(def.id, picksFor(slot));

/** The models of the attachments you picked (warmed with the match's view, so they are on your guns at once). */
export function pickedAttachmentModels(): string[] {
  const out = new Set<string>();
  for (const [key, kind] of Object.entries(picksFor())) if (attachmentKeyOf(key) && ATTACHMENT_KINDS[kind]?.model) out.add(ATTACHMENT_KINDS[kind]!.model!);
  return [...out];
}

/** A key naming what `def` carries (the view rebuilds a gun when it changes). */
export function attachmentSig(def: Pick<WeaponDefinition, 'id'>, slot?: number): string {
  const a = attachmentsFor(def, slot);
  return `${a.muzzle?.id ?? ''}/${a.underbarrel?.id ?? ''}/${a.side?.id ?? ''}/${a.magazine?.id ?? ''}`;
}

/** How far (model m) a muzzle attachment moves the muzzle forward: its length at the gun's scale. */
export function muzzleReach(def: Pick<WeaponDefinition, 'id'>, slot?: number): number {
  const m = attachmentsFor(def, slot).muzzle;
  const g = WEAPON_ATTACHMENTS[def.id]?.muzzle;
  return m?.half && g ? m.half[2] * 2 * g.scale : 0;
}

/**
 * The hold on `def` with its attachments: a foregrip takes the support hand (its `hand` point under the handguard's
 * anchor, at the gun's scale); anything else, its own.
 */
export function holdWith(def: WeaponDefinition, hold: WeaponHold, slot?: number, carried: ReturnType<typeof attachmentsFor> = attachmentsFor(def, slot)): WeaponHold {
  const u = carried.underbarrel;
  const g = WEAPON_ATTACHMENTS[def.id]?.underbarrel;
  // (A bipod folds under the handguard: the hand stays where it was.)
  if (!u || !g || hold.style !== 'long' || u.deployed) return hold;
  const h = u.hand ?? [0, -(u.half?.[1] ?? 0), 0];
  return { ...hold, support: [g.at[0] + h[0] * g.scale, g.at[1] + h[1] * g.scale, g.at[2] + h[2] * g.scale] };
}

/**
 * Put `def`'s attachments on its model `gun` (a node in the model's own space): each kind's model, its rear end at the
 * muzzle point or its top at the underbarrel anchor, at the gun's scale. `own`: your first-person gun (drawn in the
 * gun's rendering group); `owner`: whose gun it is in a match, for its Rail Light. Returns their root (disposed with the
 * gun), or null when it carries none.
 */
export function attachAttachments(gun: TransformNode, def: WeaponDefinition, own: boolean, carried: ReturnType<typeof attachmentsFor>, load: AttachmentModelLoader, owner?: RailOwner): TransformNode | null {
  const slots = WEAPON_ATTACHMENTS[def.id];
  if (!slots || !Object.values(carried).some(Boolean)) return null;
  const scene = gun.getScene();
  const root = new TransformNode(`attachments_${def.id}`, scene);
  root.parent = gun;
  // How many models are still loading (the sight sheet waits for them before a picture). Kept here too: Babylon clears a
  // disposed node's metadata, and a load can finish after the gun is gone (audit M02: both continuations threw, and a
  // late model stayed in the scene with no parent).
  const loading = { pending: 0 };
  root.metadata = loading;
  const put = (holder: TransformNode, path: string) => {
    const loaded = load(path);
    loading.pending++;
    // Exactly one of the two runs, once; the count goes down first, so nothing after it can leave it up.
    void loaded.then(
      (node) => {
        loading.pending--;
        // Gone (the gun or its attachments disposed, or just this holder): the late model goes too. A hidden holder is
        // live and keeps it (a bipod's deployed legs, a gun not shown yet).
        if (holder.isDisposed() || root.isDisposed()) return node.dispose();
        node.parent = holder;
        for (const m of node.getChildMeshes()) {
          m.isPickable = false;
          if (own) m.renderingGroupId = 1;
        }
      },
      () => {
        loading.pending--;
      },
    );
  };
  for (const slot of ['muzzle', 'underbarrel', 'side', 'magazine'] as const) {
    const k = carried[slot];
    const g = slots[slot];
    if (!k || !g) continue;
    // An extended magazine (owner, 2026-12-10): no model of its own, the gun's own magazine drawn longer where it can be
    // cut out of the model (the slot's `stretch`); put back as it was when the attachments come off.
    if (k.grow) {
      if (g.stretch) root.onDisposeObservable.add(stretchMagazine(gun, g.stretch));
      continue;
    }
    if (!k.model || !k.half) continue;
    const half = k.half;
    const holder = new TransformNode(`attachment_${slot}`, scene);
    holder.parent = root;
    // Its rear end at the muzzle point, its top at the underbarrel or magazine anchor, its right side on the handguard's
    // left (models are built centred on their bounds).
    const s = g.scale;
    holder.position.set(g.at[0] - (slot === 'side' ? half[0] * s : 0), g.at[1] - (slot === 'underbarrel' || slot === 'magazine' ? half[1] * s : 0), g.at[2] + (slot === 'muzzle' ? half[2] * s : 0));
    holder.scaling.setAll(s);
    // A muzzle device narrower than the barrel it ends (the model's own flash hider or brake) is drawn as wide, its
    // length kept (owner, 2026-12-10: attachments that don't fit the gun).
    const fill = slot === 'muzzle' && g.bore ? g.bore / (2 * Math.max(half[0], half[1]) * s) : 1;
    if (fill > 1) holder.scaling.set(s * fill, s * fill, s);
    if (k.turn) holder.rotation.y = (k.turn * Math.PI) / 180;
    put(holder, k.model);
    // A bipod: folded under the handguard, its deployed legs instead crouched or prone (setBraced).
    if (k.deployed && k.deployedHalf) {
      const legs = new TransformNode('attachment_deployed', scene);
      legs.parent = root;
      legs.position.set(g.at[0], g.at[1] - k.deployedHalf[1] * s, g.at[2] + half[2] * s * 0.6);
      legs.scaling.setAll(s);
      legs.setEnabled(false);
      put(legs, k.deployed);
    }
    // (A light in a match lights it: railLight.ts. On a gun nobody holds, in the Armory, it is the pale cone alone.)
    if (k.beam === 'light' && owner && railLook() !== 'cone') railLightAt(holder, k.half[2], own, owner);
    else if (k.beam) beamOn(holder, k, own, scene);
  }
  return root;
}

/** Whether the gun `def` has a Rail Light on it in the hands of the player in `slot` (none: yours). */
export const hasRailLight = (def: Pick<WeaponDefinition, 'id'>, slot?: number): boolean => attachmentsFor(def, slot).side?.beam === 'light';

/** The Rail Light alone on a gun drawn without its attachments (in a crowd), where it would sit: its light, not its model. */
export function attachRailLight(gun: TransformNode, def: WeaponDefinition, carried: ReturnType<typeof attachmentsFor>, owner: RailOwner): void {
  const g = WEAPON_ATTACHMENTS[def.id]?.side;
  const k = carried.side;
  if (!g || !k?.half || k.beam !== 'light') return;
  const holder = new TransformNode('attachment_side', gun.getScene());
  holder.parent = gun;
  holder.position.set(g.at[0] - k.half[0] * g.scale, g.at[1], g.at[2]);
  holder.scaling.setAll(g.scale);
  railLightAt(holder, k.half[2], false, owner);
}

const lightIn = (picks: Readonly<Record<string, string>>): boolean => Object.entries(picks).some(([key, kind]) => ATTACHMENT_KINDS[kind]?.beam === 'light' && !!attachmentKeyOf(key));
/** Whether you have picked a Rail Light for any gun; whether anybody in the match has, you among them (railLight.ts `join`). */
export const pickedRailLight = (): boolean => lightIn(picksFor());
export const railLightAbout = (): boolean => everyonesPicks().some(lightIn);

/** What of a gun is its own model, not built or hung on it (an optic, a scope, attachments, a sight's glass). */
function ownPart(m: Mesh, gun: TransformNode): boolean {
  for (let n: TransformNode | null = m; n && n !== gun; n = n.parent as TransformNode | null) if (/^(optic|scope_|attachment|sight_scope|sight_attachment|beam_)/.test(n.name)) return false;
  return true;
}

/**
 * Draw the gun's own magazine longer (`stretch`, measured by tools/content/gun-top.mjs magazineCut: under `y`, between z
 * `from` and `to`, there is only the magazine): every point of the gun's own meshes there moves down, `y` + (its height
 * - `y`) x `k`, in the gun's model space. The meshes' geometry is made their own first (copies share it). Returns what
 * puts it back.
 */
export function stretchMagazine(gun: TransformNode, s: NonNullable<GunAttachmentSlot['stretch']>): () => void {
  const undo: (() => void)[] = [];
  gun.computeWorldMatrix(true);
  const toGun = gun.getWorldMatrix().clone().invert();
  const p = new Vector3();
  for (const m of gun.getChildMeshes(false)) {
    if (!(m instanceof Mesh) || !m.getTotalVertices() || !ownPart(m, gun)) continue;
    const pos = m.getVerticesData(VertexBuffer.PositionKind);
    if (!pos) continue;
    m.computeWorldMatrix(true);
    const toModel = m.getWorldMatrix().multiply(toGun);
    const back = toModel.clone().invert();
    const out = Float32Array.from(pos);
    let moved = 0;
    for (let i = 0; i < out.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(out[i]!, out[i + 1]!, out[i + 2]!, toModel, p);
      if (p.z < s.from || p.z > s.to || p.y >= s.y) continue;
      p.y = s.y + (p.y - s.y) * s.k;
      Vector3.TransformCoordinatesToRef(p, back, p);
      out[i] = p.x;
      out[i + 1] = p.y;
      out[i + 2] = p.z;
      moved++;
    }
    if (!moved) continue;
    m.makeGeometryUnique();
    const was = Float32Array.from(pos);
    m.setVerticesData(VertexBuffer.PositionKind, out);
    m.refreshBoundingInfo();
    undo.push(() => {
      if (m.isDisposed()) return;
      m.setVerticesData(VertexBuffer.PositionKind, was);
      m.refreshBoundingInfo();
    });
  }
  return () => {
    for (const u of undo) u();
  };
}

/** A bipod's legs down (crouched or prone) or folded under the handguard, on a gun built by attachAttachments. */
export function setBraced(root: TransformNode | null | undefined, braced: boolean): void {
  if (!root) return;
  const legs = root.getChildTransformNodes(true).find((n) => n.name === 'attachment_deployed');
  if (!legs || legs.isEnabled(false) === braced) return;
  legs.setEnabled(braced);
  const folded = root.getChildTransformNodes(true).find((n) => n.name === 'attachment_underbarrel');
  folded?.setEnabled(!braced);
}

/** How far a beam is drawn (m): a laser's line, a rail light's soft cone. */
const LASER_LENGTH = 40;
const LIGHT_LENGTH = 6;

/**
 * A side-rail laser's or light's beam from its front (Reduce flashing: always steady, never blinking; with the setting
 * on, dimmer: the laser's line fainter, the light's cone fainter still): a thin red line or a soft pale cone, unlit
 * and drawn without depth writes, so it neither lights the world nor flickers.
 */
function beamOn(holder: TransformNode, k: AttachmentKind, own: boolean, scene: Scene): void {
  const laser = k.beam === 'laser';
  // A light's cone seen from behind your own gun is only a pale haze over the middle of the view: others see it.
  if (!laser && own) return;
  const calm = reduceFlashing();
  const length = laser ? LASER_LENGTH : LIGHT_LENGTH;
  const mesh: Mesh = CreateCylinder(`beam_${k.beam}`, laser ? { height: length, diameter: 0.004, tessellation: 6 } : { height: length, diameterTop: 1.6, diameterBottom: 0.04, tessellation: 16, cap: 0 }, scene);
  const m = new StandardMaterial(`beamMat_${k.beam}`, scene);
  m.disableLighting = true;
  m.emissiveColor = laser ? new Color3(1, 0.12, 0.08) : new Color3(1, 0.96, 0.85);
  m.alpha = laser ? (calm ? 0.35 : 0.6) : calm ? 0.05 : 0.09;
  m.disableDepthWrite = true;
  m.backFaceCulling = false;
  mesh.material = m;
  mesh.isPickable = false;
  mesh.metadata = { effect: true };
  mesh.parent = holder;
  // Along +z from the front of the attachment (the holder's scale undone: a beam is world-sized).
  mesh.rotation.x = Math.PI / 2;
  mesh.position.z = (k.half?.[2] ?? 0) + length / 2 / (holder.scaling.z || 1);
  mesh.scaling.setAll(1 / (holder.scaling.x || 1));
  // (In the world's rendering group even on your own gun: walls hide it, as they would a real beam.)
}
