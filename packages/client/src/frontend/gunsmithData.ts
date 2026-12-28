import { COMPACT_SCOPE, GUN_ITEMS, getWeapon, type WeaponDefinition } from '@tiletrigger/shared';
import { ATTACHMENT_KINDS, ATTACHMENT_SLOT_NAMES, attachmentChoices, attachmentKey, attachmentMods, type AttachmentSlot } from '@tiletrigger/shared/attachments';
import { gunPieceKey, gunPieceKinds, takesCompact, type GunPieceSlot } from '@tiletrigger/shared/gunPieces';
import { opticChoices, opticOf } from '../game/optics.ts';
import { gunItemsOn } from '../opticPrefs.ts';
import { armoryStats, type ArmoryStat } from './armoryData.ts';

/**
 * The Gunsmith (owner, 2026-11-29; docs/ARSENAL.md, "Gunsmith"): one screen per gun for what goes on it, the gun turning
 * on the plinth as it changes. Its slots are the gun's sights (its optic choices), each attachment slot it has
 * (content/attachments.json), then the stock, the charm and the finish it takes (shared sim/gunPieces.ts; while those are
 * switched off, opticPrefs.ts gunItemsOn, camo to come stands there). What is picked is your loadout's (opticPrefs.ts: the same picks as
 * the Armory's selects and the Profile's loadout), so nothing new is stored. The page is a mode of
 * design/armoryPage.ts; this is its data, kept free of the page so it can be tested.
 */

/** A slot on the Gunsmith's page. */
export type GunsmithSlotId = 'sights' | AttachmentSlot | GunPieceSlot | 'camo';

export interface GunsmithChoice {
  /** The pick's id ('' for none). */
  id: string;
  name: string;
  /** On its slot's own button, where less of it is enough (else its name, or None). */
  short?: string;
  /** What it changes, in a few words. */
  effect: string;
}

export interface GunsmithSlot {
  id: GunsmithSlotId;
  name: string;
  /** The key its pick is kept under in your loadout's picks (opticPrefs.ts), null for one to come. */
  key: string | null;
  choices: GunsmithChoice[];
  /** Not there yet (camo, while finishes are off): shown, not picked. */
  later?: true;
}

const itemName = (id: string): string => GUN_ITEMS.find((i) => i.id === id)?.name ?? id;
/** A piece's slot by name, and what stands there with none picked. */
const PIECE_SLOTS: Readonly<Record<GunPieceSlot, readonly [name: string, none: string, short: string]>> = { stock: ['Stock', 'Its own stock', 'Its own'], charm: ['Charm', 'No charm', 'None'], finish: ['Finish', 'Its own finish', 'Its own'] };

/** The slots `def` has on the Gunsmith: its sights where it has a choice, each attachment slot, then its stock, charm and finish. */
export function gunsmithSlots(def: WeaponDefinition): GunsmithSlot[] {
  const out: GunsmithSlot[] = [];
  const sights = opticChoices(def);
  if (sights.length) {
    const choices: GunsmithChoice[] = sights.map((c, i) => ({ id: c.id, name: i === 0 ? `${c.name} (its own)` : c.name, short: c.name, effect: opticEffect(c.id) }));
    // (Beside the 2x sight, which it is in a body of its own.)
    if (gunItemsOn() && takesCompact(def.id, COMPACT_SCOPE)) choices.splice(choices.findIndex((c) => c.id === 'x2') + 1, 0, { id: COMPACT_SCOPE, name: itemName(COMPACT_SCOPE), effect: 'the 2x view in a smaller body' });
    out.push({ id: 'sights', name: 'Sights', key: def.id, choices });
  }
  for (const { slot, kinds } of attachmentChoices(def.id))
    out.push({ id: slot, name: ATTACHMENT_SLOT_NAMES[slot], key: attachmentKey(def.id, slot), choices: [{ id: '', name: `No ${ATTACHMENT_SLOT_NAMES[slot].toLowerCase()} attachment`, effect: 'as the gun comes' }, ...kinds.map((k) => ({ id: k.id, name: k.name, effect: attachmentEffect(ATTACHMENT_KINDS[k.id]!.mods) }))] });
  if (gunItemsOn()) {
    for (const [slot, [name, none, short]] of Object.entries(PIECE_SLOTS) as [GunPieceSlot, (typeof PIECE_SLOTS)[GunPieceSlot]][]) {
      const kinds = gunPieceKinds(def.id, slot);
      if (kinds.length) out.push({ id: slot, name, key: gunPieceKey(def.id, slot), choices: [{ id: '', name: none, short, effect: 'as the gun comes' }, ...kinds.map((id) => ({ id, name: itemName(id), effect: 'looks only' }))] });
    }
  } else if (def.kind !== 'melee' && def.slot > 0) out.push({ id: 'camo', name: 'Camo', key: null, choices: [], later: true });
  return out;
}

/** Whether `def` has anything to change on the Gunsmith. */
export const hasGunsmith = (def: WeaponDefinition): boolean => gunsmithSlots(def).some((s) => !s.later);

/** The pick in a slot under `picks` (the sights: the carried optic, its own when none is picked; '' for none). */
export function gunsmithPick(def: WeaponDefinition, slot: GunsmithSlot, picks: Readonly<Record<string, string>>): string {
  if (slot.later || !slot.key) return '';
  if (slot.id === 'sights') {
    const on = opticOf(def, picks[def.id]);
    return on?.compact ? COMPACT_SCOPE : (on?.id ?? slot.choices[0]?.id ?? '');
  }
  const id = picks[slot.key] ?? '';
  return slot.choices.some((c) => c.id === id) ? id : '';
}

/** A stat on the Gunsmith: the gun as it comes and with your picks, and which way it moved (longer bars are better). */
export interface GunsmithStat extends ArmoryStat {
  base: ArmoryStat;
  /** 1 better, -1 worse, 0 the same. */
  change: 1 | -1 | 0;
}

/** The gun's stat bars with your attachments on (armoryStats with their mods) beside its own. */
export function gunsmithStats(def: WeaponDefinition, picks: Readonly<Record<string, string>>): GunsmithStat[] {
  const base = armoryStats(def);
  const now = armoryStats(def, attachmentMods(def.id, picks));
  return now.map((s) => {
    const b = base.find((x) => x.key === s.key) ?? s;
    const d = s.share - b.share;
    return { ...s, base: b, change: Math.abs(d) < 0.005 ? 0 : d > 0 ? 1 : -1 };
  });
}

/** A sight's trade-off in words. */
function opticEffect(id: string): string {
  if (id === 'irons') return 'no glass, the widest view';
  if (id === 'reddot') return 'a dot, quick to find';
  if (id === 'holo') return 'a ring and dot, quick up close';
  return 'magnified, for range';
}

/** An attachment's trade-offs in words (small, arcade: docs/GUNPLAY_DIRECTION.md). */
export function attachmentEffect(m: (typeof ATTACHMENT_KINDS)[string]['mods']): string {
  const out: string[] = [];
  if (m.muffled) out.push('quiet, heard closer');
  else if ((m.heard ?? 1) > 1) out.push('louder');
  if ((m.flash ?? 1) === 0) out.push('no flash');
  else if ((m.flash ?? 1) < 1) out.push('small flash');
  else if ((m.flash ?? 1) > 1) out.push('bigger flash');
  if ((m.climb ?? 1) < 1) out.push('less climb');
  if ((m.sway ?? 1) < 1) out.push('steadier');
  if ((m.ads ?? 1) < 1) out.push('faster aim');
  if ((m.ads ?? 1) > 1) out.push('a touch slower aim');
  if ((m.range ?? 1) < 1) out.push('slightly less range');
  if ((m.hip ?? 1) < 1) out.push('tighter hip-fire, a visible beam');
  if (m.braced !== undefined) out.push('steady crouched or prone');
  if ((m.mag ?? 1) > 1) out.push('more rounds, slower reload');
  return out.join(', ') || 'a steady light beam';
}

/** The weapon a Gunsmith link names, when it has one (`?w=`), else null. */
export function gunsmithWeapon(id: string | null): WeaponDefinition | null {
  if (!id) return null;
  try {
    const d = getWeapon(id);
    return hasGunsmith(d) ? d : null;
  } catch {
    return null;
  }
}
