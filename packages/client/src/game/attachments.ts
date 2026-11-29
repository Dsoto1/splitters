import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { WeaponDefinition, WeaponHold } from '@tiletrigger/shared';
import { ATTACHMENT_KINDS, WEAPON_ATTACHMENTS, attachmentKeyOf, attachmentMods, attachmentsOn, type AttachmentKind, type AttachmentMods } from '@tiletrigger/shared/attachments';
import { picksFor } from './optics.ts';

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
export const attachmentsFor = (def: Pick<WeaponDefinition, 'id'>, slot?: number): Partial<Record<'muzzle' | 'underbarrel', Carried>> => attachmentsOn(def.id, picksFor(slot));

/** Their mods (the flash's size, the shot's loudness and muffling, how far it is heard). */
export const attachmentModsFor = (def: Pick<WeaponDefinition, 'id'>, slot?: number): AttachmentMods => attachmentMods(def.id, picksFor(slot));

/** The models of the attachments you picked (warmed with the match's view, so they are on your guns at once). */
export function pickedAttachmentModels(): string[] {
  const out = new Set<string>();
  for (const [key, kind] of Object.entries(picksFor())) if (attachmentKeyOf(key) && ATTACHMENT_KINDS[kind]) out.add(ATTACHMENT_KINDS[kind]!.model);
  return [...out];
}

/** A key naming what `def` carries (the view rebuilds a gun when it changes). */
export function attachmentSig(def: Pick<WeaponDefinition, 'id'>, slot?: number): string {
  const a = attachmentsFor(def, slot);
  return `${a.muzzle?.id ?? ''}/${a.underbarrel?.id ?? ''}`;
}

/** How far (model m) a muzzle attachment moves the muzzle forward: its length at the gun's scale. */
export function muzzleReach(def: Pick<WeaponDefinition, 'id'>, slot?: number): number {
  const m = attachmentsFor(def, slot).muzzle;
  const g = WEAPON_ATTACHMENTS[def.id]?.muzzle;
  return m && g ? m.half[2] * 2 * g.scale : 0;
}

/**
 * The hold on `def` with its attachments: a foregrip takes the support hand (its `hand` point under the handguard's
 * anchor, at the gun's scale); anything else, its own.
 */
export function holdWith(def: WeaponDefinition, hold: WeaponHold, slot?: number): WeaponHold {
  const u = attachmentsFor(def, slot).underbarrel;
  const g = WEAPON_ATTACHMENTS[def.id]?.underbarrel;
  if (!u || !g || hold.style !== 'long') return hold;
  const h = u.hand ?? [0, -u.half[1], 0];
  return { ...hold, support: [g.at[0] + h[0] * g.scale, g.at[1] + h[1] * g.scale, g.at[2] + h[2] * g.scale] };
}

/**
 * Put `def`'s attachments on its model `gun` (a node in the model's own space): each kind's model, its rear end at the
 * muzzle point or its top at the underbarrel anchor, at the gun's scale. `own`: your first-person gun (drawn in the
 * gun's rendering group). Returns their root (disposed with the gun), or null when it carries none.
 */
export function attachAttachments(gun: TransformNode, def: WeaponDefinition, own: boolean, carried: ReturnType<typeof attachmentsFor>, load: AttachmentModelLoader): TransformNode | null {
  const slots = WEAPON_ATTACHMENTS[def.id];
  if (!slots || (!carried.muzzle && !carried.underbarrel)) return null;
  const scene = gun.getScene();
  const root = new TransformNode(`attachments_${def.id}`, scene);
  root.parent = gun;
  for (const slot of ['muzzle', 'underbarrel'] as const) {
    const k = carried[slot];
    const g = slots[slot];
    if (!k || !g) continue;
    const holder = new TransformNode(`attachment_${slot}`, scene);
    holder.parent = root;
    // Its rear end at the muzzle point, or its top at the underbarrel anchor (models are built centred on their bounds).
    holder.position.set(g.at[0], g.at[1] + (slot === 'underbarrel' ? -k.half[1] * g.scale : 0), g.at[2] + (slot === 'muzzle' ? k.half[2] * g.scale : 0));
    holder.scaling.setAll(g.scale);
    void load(k.model).then(
      (node) => {
        if (holder.isDisposed()) return node.dispose();
        node.parent = holder;
        for (const m of node.getChildMeshes()) {
          m.isPickable = false;
          if (own) m.renderingGroupId = 1;
        }
      },
      () => undefined,
    );
  }
  return root;
}
