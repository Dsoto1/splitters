/**
 * Random characters (MatchRules.randomCharacters, default off): everyone, people and bots, plays a random look each
 * life. Only core looks on the roster (PICKABLE_LOOKS: playable, not retired, not experimental; NPC-only bodies and
 * NPC skins are not on it).
 * The pick is a hash of the match seed, the slot and the life, so a match replays the same and host and clients
 * agree; the look travels in the `spawn` event (and the roster for anyone joining later).
 */
import { PICKABLE_LOOKS, lookBase } from '../content/looks.ts';

/** The looks a random character may be: every core look on the roster (never an experimental one). */
export const RANDOM_LOOK_POOL: readonly string[] = PICKABLE_LOOKS.map((l) => l.id);

/** A 32-bit mix of the inputs (the same everywhere: integer arithmetic only; Roulette's decks and rolls use it too). */
export function lookMix(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  h = Math.imul(h, 0x297a2d39);
  h ^= h >>> 15;
  return h >>> 0;
}

const NOBODY: ReadonlySet<string> = new Set();

/**
 * The look `slot` plays in its `life`-th life (from 1) of a match seeded `seed`: none of the characters in `taken` (the
 * living play them: sim/oneOfEach.ts), nor `avoid`, while there is another. With all of them taken, one somebody plays.
 */
export function randomLook(seed: number, slot: number, life: number, avoid?: string, pool: readonly string[] = RANDOM_LOOK_POOL, taken: ReadonlySet<string> = NOBODY): string {
  const i = lookMix(seed | 0, slot | 0, life | 0) % pool.length;
  // A new life shows a new face: not the character just played.
  const last = avoid === undefined ? undefined : lookBase(avoid);
  const at = (k: number): string => pool[(i + k) % pool.length]!;
  if (at(0) !== last && !taken.has(at(0))) return at(0);
  if (!taken.size) return at(1);
  // Another roll over the free ones (the next in the list would deal the taken one's neighbours too often).
  const free = pool.filter((l) => l !== last && !taken.has(l));
  if (free.length) return free[lookMix((seed ^ 0x5441) | 0, slot | 0, life | 0) % free.length]!;
  return at(0) === last ? at(1) : at(0);
}
