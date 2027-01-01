import { MODE_LABELS, type GameMode } from '@tiletrigger/shared';

/**
 * Two modes that are one game played two ways (owner, 2026-12-30): Deathmatch and Elimination, each Free-for-All or in Teams.
 * Only how the menu lists them: each stays the mode it is, with its own rules, picture, stats and saved id.
 */
export interface ModeFamily {
  id: 'deathmatch' | 'elimination';
  label: string;
  short: string;
  /** What it is, whichever way it is played. */
  tip: string;
  ffa: GameMode;
  teams: GameMode;
}
export const MODE_FAMILIES: readonly ModeFamily[] = [
  { id: 'deathmatch', label: 'Deathmatch', short: 'DM', tip: 'Kills decide: Free-for-All or in Teams.', ffa: 'core.deathmatch', teams: 'core.tdm' },
  { id: 'elimination', label: 'Elimination', short: 'Elim', tip: 'Rounds with one life each: Free-for-All or in Teams.', ffa: 'core.lastman', teams: 'core.elim' },
];

export const familyOf = (mode: GameMode): ModeFamily | undefined => MODE_FAMILIES.find((f) => f.ffa === mode || f.teams === mode);

/** What the menu calls a mode: its family's name and how it is played, or its own name. */
export function modeWords(mode: GameMode): { name: string; form: string | null } {
  const f = familyOf(mode);
  return f ? { name: f.label, form: f.ffa === mode ? 'Free-for-All' : 'Teams' } : { name: MODE_LABELS[mode], form: null };
}

/** The same in one line: "Deathmatch: Teams". */
export const modeName = (mode: GameMode): string => ((w) => (w.form ? `${w.name}: ${w.form}` : w.name))(modeWords(mode));

/** The mode a change between teams and free-for-all goes to: the other half of the family one is in, and nothing else; outside a family Deathmatch's, else the first there is. */
export function otherSide(from: GameMode, to: 'ffa' | 'teams', pool: readonly GameMode[]): GameMode | null {
  const own = familyOf(from);
  if (own) return pool.includes(own[to]) ? own[to] : null;
  const usual = MODE_FAMILIES[0]![to];
  return pool.includes(usual) ? usual : (pool[0] ?? null);
}
