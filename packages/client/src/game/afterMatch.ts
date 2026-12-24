import type { MatchSummary } from '@tiletrigger/shared';
import type { BoardData } from './scoreBoard.ts';

/**
 * After the match (P5, docs/EXPERIENCE_REVIEW.md 7.2): what the post-match card offers and where Next map goes. Plain
 * logic, so it is tested without a page (test/afterMatch.test.ts); session.ts draws the card and does the choice.
 */

/** Whether every match's card says how it ended, not a Story match's alone (the owner's to decide). */
export const RESULT_ON_EVERY_CARD = false;

/** How the match ended, at the card's top: the words, and the score as the scoreboard has it. */
export interface CardResult {
  title: string;
  kind: 'win' | 'loss' | 'draw';
  score: { name: string; n: number; color: string }[];
}

/**
 * The card's first line ("Mission won", 150 : 134), for a Story match: the scoreboard with the result gives way to the
 * card after a few seconds, and the card alone didn't say. `board`: the final scoreboard's own data, so the two agree:
 * the teams in its order; everyone for themselves, you and the best of the others.
 */
export function cardResult(result: MatchSummary['result'], board: Pick<BoardData, 'kind' | 'groups'>, story: boolean, every = RESULT_ON_EVERY_CARD): CardResult | null {
  if (result === 'none' || !(story || every)) return null;
  const title = `${story ? 'Mission' : 'Match'} ${result === 'win' ? 'won' : result === 'loss' ? 'lost' : 'drawn'}`;
  if (board.kind === 'teams') return { title, kind: result, score: board.groups.map((g) => ({ name: g.name, n: g.score, color: g.color })) };
  if (board.kind === 'coop') return { title, kind: result, score: [] };
  const rows = board.groups.flatMap((g) => g.rows);
  const best = rows.find((r) => !r.me);
  return { title, kind: result, score: rows.filter((r) => r.me || r === best).map((r) => ({ name: r.me ? 'You' : r.name, n: r.k, color: r.color })) };
}

/** A choice on the card, by id (the button's) and its words. */
export interface AfterChoice {
  id: 'am-again' | 'am-next' | 'am-story' | 'am-ready' | 'am-vote' | 'am-edit' | 'am-menu';
  label: string;
  primary?: boolean;
}

export interface AfterChoiceState {
  /** This browser runs the match for you alone (offline): you choose what comes next. Else the host's rotation goes on. */
  offline: boolean;
  /** The next-map vote is open. */
  vote: boolean;
  /** What MapMaker can do with the map played: ours a copy of your own, yours itself, else nothing. */
  edit: 'copy' | 'edit' | null;
  /** A Story match: back to its sector's page, and no ordinary map after it. */
  story?: boolean;
  /** How it ended for you: a won mission goes on with one press (Back to Story first), else it is played again. */
  result?: MatchSummary['result'];
}

/**
 * Offline: Play again · Next map (Vote while the vote is open) · Edit a copy in MapMaker · Menu; a Story match:
 * Play again · Back to Story · Edit a copy, the first two the other way round once it is won. Online: Ready · Vote
 * (while open) · Edit a copy · Menu, the host's rotation as before. Edit shows only for a map MapMaker can take.
 */
export function afterChoices(s: AfterChoiceState): AfterChoice[] {
  const again: AfterChoice = { id: 'am-again', label: 'Play again' };
  const on: AfterChoice = s.story ? { id: 'am-story', label: 'Back to Story' } : { id: 'am-next', label: s.vote ? 'Vote' : 'Next map' };
  const [first, second] = s.story && s.result === 'win' ? [on, again] : [again, on];
  const out: AfterChoice[] = s.offline
    ? [{ ...first, primary: true }, second]
    : [{ id: 'am-ready', label: 'Ready', primary: true }, ...(s.vote ? [{ id: 'am-vote', label: 'Vote' } as const] : [])];
  if (s.edit) out.push({ id: 'am-edit', label: s.edit === 'edit' ? 'Edit in MapMaker' : 'Edit a copy in MapMaker' });
  if (!s.offline || !s.story) out.push({ id: 'am-menu', label: 'Menu' });
  return out;
}

/** A map the next-map ballot could take (the rotation's pool for a mode): its id and the most players it takes. */
export interface PoolMap {
  map: string;
  max: number;
}

/**
 * Next map with nothing in the rotation: the map after this one in the pool (our maps that play the mode, in the
 * ballot's order) that takes the people here, round to the start; null when no other map fits (this one again then).
 */
export function nextPoolMap(pool: readonly PoolMap[], current: string, people: number): string | null {
  const fits = pool.filter((c) => c.max >= people || c.map === current);
  const at = fits.findIndex((c) => c.map === current);
  for (let i = 1; i <= fits.length; i++) {
    const c = fits[(at + i + fits.length) % fits.length]!;
    if (c.map !== current && c.max >= people) return c.map;
  }
  return null;
}
