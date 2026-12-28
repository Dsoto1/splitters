import { CHARM_SEATS, FINISH_GUNS, STOCK_SEATS } from '../content/gunPieces.generated.ts';
import { WEAPON_OPTICS } from '../content/optics.generated.ts';
import { COMPACT_SCOPE, GUN_ITEMS, GUN_PIECE_CODES } from '../net/gunItems.ts';

/**
 * Stocks, charms and finishes on a gun (owner, 2026-12-28): looks only, never a shot, a handling number or where the gun
 * is held. They ride the picks list as attachments do (`<weapon id>-<code>` → kind: net/gunItems.ts GUN_PIECE_CODES) but
 * are a list of their own beside sim/attachments.ts: they don't count toward a gun's three attachments. Who has earned
 * which is the player's own page's business (net/gunItems.ts); here is only which gun takes what.
 */
export type GunPieceSlot = keyof typeof GUN_PIECE_CODES;
const SLOTS = Object.keys(GUN_PIECE_CODES) as GunPieceSlot[];
const has = (o: object, k: string): boolean => Object.prototype.hasOwnProperty.call(o, k);

/** The key a pick for `weapon`'s `slot` is kept under in the picks list. */
export const gunPieceKey = (weapon: string, slot: GunPieceSlot): string => `${weapon}-${GUN_PIECE_CODES[slot]}`;

/** The kinds `weapon` takes in `slot`, in the items' order; none: it has no such slot. */
export function gunPieceKinds(weapon: string, slot: GunPieceSlot): string[] {
  const guns = { stock: STOCK_SEATS, charm: CHARM_SEATS, finish: FINISH_GUNS }[slot];
  if (!has(guns, weapon)) return [];
  const only = slot === 'stock' ? STOCK_SEATS[weapon]!.only : undefined;
  return GUN_ITEMS.filter((i) => i.slot === slot && (!only || i.id === only)).map((i) => i.id);
}

/** Whether `weapon` takes any stock, charm or finish. */
export const takesPieces = (weapon: string): boolean => SLOTS.some((s) => gunPieceKinds(weapon, s).length > 0);

/** Whether `kind` is the compact scope and `weapon` takes it: a gun that takes the 2x optic, built on its top. */
export const takesCompact = (weapon: string, kind: string): boolean => kind === COMPACT_SCOPE && has(WEAPON_OPTICS, weapon) && !!WEAPON_OPTICS[weapon]!.mount && !WEAPON_OPTICS[weapon]!.window && (WEAPON_OPTICS[weapon]!.allowed as readonly string[]).includes('x2');

/** The stock, charm and finish `weapon` carries under `picks` (only what it takes). */
export function gunPiecesOn(weapon: string, picks: Readonly<Record<string, unknown>>): Partial<Record<GunPieceSlot, string>> {
  const out: Partial<Record<GunPieceSlot, string>> = {};
  for (const slot of SLOTS) {
    const kind = picks[gunPieceKey(weapon, slot)];
    if (typeof kind === 'string' && gunPieceKinds(weapon, slot).includes(kind)) out[slot] = kind;
  }
  return out;
}

/** The stock, charm and finish entries of a picks list, made valid: each a kind its gun takes. */
export function cleanPiecePicks(raw: Readonly<Record<string, unknown>>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, kind] of Object.entries(raw)) {
    const slot = SLOTS.find((s) => key.endsWith(`-${GUN_PIECE_CODES[s]}`));
    if (slot && typeof kind === 'string' && gunPieceKinds(key.slice(0, -3), slot).includes(kind)) out[key] = kind;
  }
  return out;
}
