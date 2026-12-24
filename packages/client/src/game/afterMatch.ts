/**
 * After the match (P5, docs/EXPERIENCE_REVIEW.md 7.2): what the post-match card offers and where Next map goes. Plain
 * logic, so it is tested without a page (test/afterMatch.test.ts); session.ts draws the card and does the choice.
 */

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
}

/**
 * Offline: Play again · Next map (Vote while the vote is open) · Edit a copy in MapMaker · Menu; a Story match:
 * Play again · Back to Story · Edit a copy. Online: Ready · Vote
 * (while open) · Edit a copy · Menu, the host's rotation as before. Edit shows only for a map MapMaker can take.
 */
export function afterChoices(s: AfterChoiceState): AfterChoice[] {
  const out: AfterChoice[] = s.offline
    ? [
        { id: 'am-again', label: 'Play again', primary: true },
        s.story ? { id: 'am-story', label: 'Back to Story' } : { id: 'am-next', label: s.vote ? 'Vote' : 'Next map' },
      ]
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
