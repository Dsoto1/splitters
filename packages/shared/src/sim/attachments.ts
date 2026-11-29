import { ATTACHMENT_KINDS, ATTACHMENT_SLOT_CODES, ATTACHMENTS_PER_GUN, WEAPON_ATTACHMENTS, type AttachmentKind, type AttachmentMods, type AttachmentSlot } from '../content/attachments.generated.ts';

/**
 * Weapon attachments (QUEUE Features "Weapon attachments"; content/attachments.json; docs/GUNPLAY_SPEC.md §15,
 * "Attachments"): a suppressor, compensator, muzzle brake or flash hider on the muzzle, a foregrip under the barrel,
 * picked per gun in the loadout and the Armory like its optic.
 *
 * A pick rides the optic picks (sim/opticChoice.ts): the same list (weapon ID → optic kind) also holds
 * `<weapon id>-<slot code>` → attachment kind, so it travels in `hello`, the `optics` message and the roster's `op`
 * and is kept with the account as they are, and older hosts and clients simply ignore the keys they don't know.
 * Bots carry none (they have no loadout).
 *
 * What an attachment changes is small and arcade (docs/GUNPLAY_DIRECTION.md): multiples of the gun's own kick, time
 * to aim and falloff distances (gunplayWith), how far its shots are heard (bots' hearing, the sound's distance), and
 * its muzzle flash and loudness (client). Damage, rate of fire and magazines are the gun's own.
 */

const SLOTS = Object.keys(ATTACHMENT_SLOT_CODES) as AttachmentSlot[];

/** The key a pick for `weapon`'s `slot` is kept under in the picks list. */
export const attachmentKey = (weapon: string, slot: AttachmentSlot): string => `${weapon}-${ATTACHMENT_SLOT_CODES[slot]}`;

/** Whether a picks-list key is an attachment's (`<weapon id>-<slot code>`): its weapon and slot, or null. */
export function attachmentKeyOf(key: string): { weapon: string; slot: AttachmentSlot } | null {
  const i = key.lastIndexOf('-');
  if (i <= 0) return null;
  const slot = SLOTS.find((s) => ATTACHMENT_SLOT_CODES[s] === key.slice(i + 1));
  return slot ? { weapon: key.slice(0, i), slot } : null;
}

/** Whether `kind` may go in `weapon`'s `slot`. */
export function attachmentAllowed(weapon: string, slot: AttachmentSlot, kind: string): boolean {
  const g = Object.prototype.hasOwnProperty.call(WEAPON_ATTACHMENTS, weapon) ? WEAPON_ATTACHMENTS[weapon]?.[slot] : undefined;
  return !!g && g.allowed.includes(kind);
}

/**
 * The attachment entries of a picks list, made valid: kinds the gun's slot allows, at most ATTACHMENTS_PER_GUN on a
 * gun (the first ones kept). Keys that are not attachments' are left out (the optic picks are cleaned on their own).
 */
export function cleanAttachmentPicks(raw: Readonly<Record<string, unknown>>): Record<string, string> {
  const out: Record<string, string> = {};
  const perGun = new Map<string, number>();
  for (const [key, kind] of Object.entries(raw)) {
    const k = attachmentKeyOf(key);
    if (!k || typeof kind !== 'string' || !attachmentAllowed(k.weapon, k.slot, kind)) continue;
    const n = perGun.get(k.weapon) ?? 0;
    if (n >= ATTACHMENTS_PER_GUN) continue;
    perGun.set(k.weapon, n + 1);
    out[key] = kind;
  }
  return out;
}

/** The attachments `weapon` carries under `picks` (slot → kind); none for a gun with no slots or no picks. */
export function attachmentsOn(weapon: string, picks?: Readonly<Record<string, string>>): Partial<Record<AttachmentSlot, AttachmentKind & { id: string }>> {
  const out: Partial<Record<AttachmentSlot, AttachmentKind & { id: string }>> = {};
  if (!picks) return out;
  for (const slot of SLOTS) {
    const id = picks[attachmentKey(weapon, slot)];
    if (id && attachmentAllowed(weapon, slot, id)) out[slot] = { id, ...ATTACHMENT_KINDS[id]! };
  }
  return out;
}

/** The mods `weapon` carries under `picks`, multiplied together (an empty object: none). */
export function attachmentMods(weapon: string, picks?: Readonly<Record<string, string>>): AttachmentMods {
  const out: AttachmentMods = {};
  for (const a of Object.values(attachmentsOn(weapon, picks))) {
    for (const [m, v] of Object.entries(a!.mods) as [keyof AttachmentMods, number | boolean][]) {
      if (m === 'muffled') out.muffled = out.muffled || (v as boolean);
      else out[m] = (out[m] ?? 1) * (v as number);
    }
  }
  return out;
}

/** A key naming a set of mods (gunplayWith's cache). */
export const modsKey = (m: AttachmentMods): string => `${m.climb ?? 1}/${m.sway ?? 1}/${m.ads ?? 1}/${m.range ?? 1}`;

/** The choices a gun may pick in each slot it has, for the loadout and the Armory (slot → kinds' ids and names). */
export function attachmentChoices(weapon: string): { slot: AttachmentSlot; kinds: { id: string; name: string }[] }[] {
  const g = Object.prototype.hasOwnProperty.call(WEAPON_ATTACHMENTS, weapon) ? WEAPON_ATTACHMENTS[weapon]! : {};
  return SLOTS.filter((s) => g[s]).map((slot) => ({ slot, kinds: g[slot]!.allowed.map((id) => ({ id, name: ATTACHMENT_KINDS[id]!.name })) }));
}

export { ATTACHMENT_KINDS, ATTACHMENT_SLOT_CODES, ATTACHMENTS_PER_GUN, WEAPON_ATTACHMENTS, type AttachmentKind, type AttachmentMods, type AttachmentSlot, type GunAttachmentSlot } from '../content/attachments.generated.ts';
