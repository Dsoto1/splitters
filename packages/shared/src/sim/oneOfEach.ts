/**
 * One of each character at a time (owner, 2026-11-30 and 2026-12-30; docs/GAME_MODES.md, "One of each character"): in a
 * match nobody plays a character somebody else plays, on either side, people and bots alike, and an outfit counts as the
 * character it dresses (lookBase). Who has which is read from the match's own slots whenever a look is chosen (joining, a
 * spawn, a Roulette card), never kept beside them and never asked per frame.
 *
 * Nobody changes body in the middle of a life: whoever has to give way does it at their next spawn.
 */
import { lookBase } from '../content/looks.ts';
import { RANDOM_LOOK_POOL, lookMix } from './randomLooks.ts';

/**
 * How a look came to be worn, and so who gives way: `auto`, dealt to a bot; `host`, a hand pick in the host's bot set;
 * `map`, as the map's own bots are written; `own`, a person's; `story`, as a co-op mission's bots are written, whom
 * nothing changes. The later in this list wins; between equals whoever has it keeps it, but a map's cast stays as it is
 * written among itself, twice in it or not.
 */
export type LookPick = 'auto' | 'host' | 'map' | 'own' | 'story';
const RANK: Record<LookPick, number> = { auto: 0, host: 1, map: 2, own: 3, story: 4 };

/** Whether a look come by as `a` gives way to one come by as `b`. */
export const givesWay = (a: LookPick | undefined, b: LookPick): boolean => a !== undefined && RANK[a] < RANK[b];

/** What this needs of a player or bot (sim/match.ts Combatant). `pick` is absent until its look is chosen. */
export interface Wearer {
  slot: number;
  look: string;
  /** The look it chose while it plays another (random characters, or the character is somebody else's just now). */
  ownLook?: string | undefined;
  alive: boolean;
  pick?: LookPick | undefined;
}

type Slots = readonly (Wearer | null)[];

/**
 * The characters an automatic draw for `self` leaves alone. While the match deals the characters (`dealt`: random
 * characters, Roulette) those of the living; else everybody's, down or not, the picks they wait for, and `kept`: the
 * looks of people who watch or may be back.
 */
export function charactersTaken(slots: Slots, self: number, dealt: boolean, kept: Iterable<string> = []): Set<string> {
  const out = new Set<string>();
  for (const o of slots) {
    if (!o || o.slot === self) continue;
    if (o.alive || !dealt) out.add(lookBase(o.look));
    if (!dealt && o.ownLook) out.add(lookBase(o.ownLook));
  }
  if (!dealt) for (const look of kept) if (look) out.add(lookBase(look));
  return out;
}

/** Whether `c`, starting a life, may wear `look`, its pick, where players keep their own characters. `watching`: the looks of those who watch. */
export function mayWear(slots: Slots, c: Wearer, look: string, watching: Iterable<string> = []): boolean {
  const rank = RANK[c.pick ?? 'auto'];
  if (rank === RANK.story) return true;
  const base = lookBase(look);
  const has = !c.ownLook && lookBase(c.look) === base;
  for (const o of slots) {
    if (!o || o.slot === c.slot || o.pick === undefined) continue;
    const theirs = RANK[o.pick];
    // (Two of a map's cast written alike.)
    if (theirs === RANK.map && rank === RANK.map) continue;
    // Somebody plays it: until they are down whatever they are, and after it too unless their pick counts for less.
    if (lookBase(o.look) === base && (o.alive || (!o.ownLook && theirs >= rank))) return false;
    // Somebody waits for it.
    if (o.ownLook && lookBase(o.ownLook) === base && (theirs > rank || (theirs === rank && !has && o.slot < c.slot))) return false;
  }
  // (Whoever only watches takes nobody out of the map's cast: that bot gives way once they play.)
  if (rank !== RANK.map) for (const w of watching) if (w && lookBase(w) === base) return false;
  return true;
}

/** A free look for `slot` (the same for the same seed, slot and life), one of `like` when it can be; null when every character is taken. */
export function freeLook(seed: number, slot: number, life: number, taken: ReadonlySet<string>, like: (look: string) => boolean, pool: readonly string[] = RANDOM_LOOK_POOL): string | null {
  const free = pool.filter((l) => !taken.has(lookBase(l)));
  const alike = free.filter(like);
  const from = alike.length ? alike : free;
  return from.length ? from[lookMix(seed ^ 0x4f_4e_45, slot, life) % from.length]! : null;
}
