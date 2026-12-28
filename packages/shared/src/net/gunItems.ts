import { careerXp, levelOf } from './progression.ts';
import { classDowns, type UnlockProgress } from './unlocks.ts';

/**
 * The gun items a player earns (owner, 2026-12-28): stocks, charms, finishes and the compact scope. Each is earned
 * once, for every gun that takes it, and worked out from the career as it is (like net/unlocks.ts): nothing of its own
 * is saved, there is no currency. The sights and attachments from before are all open: what isn't in this table is.
 *
 * It gates only what you pick and what of your own list is used; a host doesn't check it. The items aren't among
 * UNLOCKS (the rewards the results page and MapMaker's prize list show) until those pages are ready for them.
 */
export type GunItemSlot = 'sights' | 'stock' | 'charm' | 'finish';

/** What an item asks: nothing, a level, or a count from the career's totals. */
type Need = { open: true } | { level: number } | { goal: number; of: 'kills' | 'wins' | 'matches' } | { goal: number; downs: string };

export interface GunItem {
  /** Its kind in a picks list: a to z and 0 to 9, 12 at most (the form hosts, the account and the browser take). */
  id: string;
  name: string;
  slot: GunItemSlot;
  need: Need;
}

export const GUN_ITEMS: readonly GunItem[] = [
  { id: 'lightstock', name: 'Light stock', slot: 'stock', need: { level: 4 } },
  { id: 'heavystock', name: 'Heavy stock', slot: 'stock', need: { goal: 100, downs: 'rifle' } },
  { id: 'compact', name: 'Compact scope', slot: 'sights', need: { level: 10 } },
  { id: 'tile', name: 'Tile charm', slot: 'charm', need: { open: true } },
  { id: 'die', name: 'Die charm', slot: 'charm', need: { level: 8 } },
  { id: 'bell', name: 'Bell charm', slot: 'charm', need: { goal: 10, of: 'wins' } },
  { id: 'tower', name: 'Tower charm', slot: 'charm', need: { goal: 25, of: 'wins' } },
  { id: 'lantern', name: 'Lantern charm', slot: 'charm', need: { goal: 100, of: 'wins' } },
  { id: 'idol', name: 'Idol charm', slot: 'charm', need: { goal: 300, of: 'matches' } },
  { id: 'sand', name: 'Sand finish', slot: 'finish', need: { open: true } },
  { id: 'slate', name: 'Slate finish', slot: 'finish', need: { level: 6 } },
  { id: 'forest', name: 'Forest finish', slot: 'finish', need: { goal: 200, of: 'kills' } },
  { id: 'lacquer', name: 'Lacquer finish', slot: 'finish', need: { goal: 500, of: 'kills' } },
  { id: 'snow', name: 'Snow finish', slot: 'finish', need: { goal: 2000, of: 'kills' } },
];
/** The slots' codes in a picks list (`<weapon id>-<code>`, as attachments have theirs); a sight's key is the gun's id alone. */
export const GUN_PIECE_CODES = { stock: 'st', charm: 'ch', finish: 'fi' } as const;
/** The compact scope's kind: a sight that is the 2x optic (its view, its reticle) in a body of its own. */
export const COMPACT_SCOPE = 'compact';

/** Whether an entry of a picks list is one of these items' (by its key's code; the compact scope by its kind). */
export const isGunItemPick = (key: string, kind: string): boolean => kind === COMPACT_SCOPE || /-(st|ch|fi)$/.test(key);

const BY_ID: ReadonlyMap<string, GunItem> = new Map(GUN_ITEMS.map((i) => [i.id, i]));
const WORDS = { kills: 'downs', wins: 'wins', matches: 'matches' } as const;

/** Where an item stands for you. */
export interface GunItemState {
  /** Yours to pick. */
  open: boolean;
  /** What it asks, short ("Level 8", "100 rifle downs"); empty for one open from the start. */
  need: string;
  /** Where it counts something: how far you are (at most `goal`), of how many. */
  count?: number;
  goal?: number;
}

/**
 * Whether the gun item, sight or attachment `id` (its kind in a picks list) is yours, and what it asks. Anything not in
 * GUN_ITEMS (every sight and attachment from before) is open. The rifle downs need the weapon table loaded, as the
 * Armory and a match have it (unlocks.ts classDowns).
 */
export function gunItemState(id: string, p: Pick<UnlockProgress, 'career'>): GunItemState {
  const need = BY_ID.get(id)?.need;
  if (!need || 'open' in need) return { open: true, need: '' };
  if ('level' in need) return { open: levelOf(careerXp(p.career)).level >= need.level, need: `Level ${need.level}` };
  const n = 'of' in need ? p.career[need.of] : classDowns(need.downs, p.career);
  const what = 'of' in need ? WORDS[need.of] : `${need.downs} downs`;
  return { open: n >= need.goal, need: `${need.goal.toLocaleString('en')} ${what}`, count: Math.min(need.goal, Math.max(0, n)), goal: need.goal };
}

/**
 * What of your picks list is used (drawn, sent to a host): without the items you haven't earned, so the gun has its own
 * sight or nothing there. The list you gave isn't changed: a locked item stays in it, takes no other pick's place, and
 * counts again once earned. The same list back when nothing in it is locked.
 */
export function openPicks(picks: Readonly<Record<string, string>>, p: Pick<UnlockProgress, 'career'>): Readonly<Record<string, string>> {
  const all = Object.entries(picks);
  const open = all.filter(([, id]) => gunItemState(id, p).open);
  return open.length === all.length ? picks : Object.fromEntries(open);
}
