import { offersEnemies, type MapDocument, type MatchSetup } from '@tiletrigger/shared';
import { el } from './setupControls.ts';
import type { SetupKit } from './setupControls.ts';

/**
 * Zombies' two choices in Match Setup (docs/GAME_MODES.md, "Zombies"): who comes, and what becomes of whoever falls. Not offered
 * yet: the owner tries them with `?holdout=1` in the address. Without it nothing of them shows, and a setup that names one opens
 * as plain Zombies.
 */
export const wavesOffered = (search = globalThis.location?.search ?? ''): boolean => new URLSearchParams(search).get('holdout') === '1';

/** What of a map says whether it may offer them (shared sim/holdout.ts offersEnemies). */
type Waved = Pick<MapDocument, 'entities' | 'logic'>;
/** Why a map with enemies of its own offers neither choice. */
export const NO_WAVES = 'This map has enemies of its own, so only zombies come in its waves, and whoever falls is back with the next one.';

/** The setup as it can be played here: without the two choices while they aren't offered, and on a `map` (once it has loaded) that may not offer them. */
export function offeredSetup<T extends MatchSetup | null>(s: T, offered = wavesOffered(), map?: Waved): T {
  if (!s || (offered && (!map || offersEnemies(map))) || (s.enemies === undefined && s.fall === undefined)) return s;
  const out = { ...s };
  delete out.enemies;
  delete out.fall;
  return out;
}

/** What a setup plays, in a word and in a line (docs/design/2026-12-31-holdout/step-c.md). */
export function wavesWords(s: Pick<MatchSetup, 'enemies' | 'fall'>): { name: string; line: string } {
  if (s.fall === 'turn') return { name: 'Turned', line: 'Whoever falls rises as a zombie and hunts the rest. Last four minutes to win.' };
  if (s.enemies === 'soldiers') return { name: 'Soldiers', line: 'Hold out against waves of armed soldiers. They shoot back. A squad of eight at most.' };
  if (s.enemies === 'mixed') return { name: 'Mixed', line: 'Waves of zombies, with a few soldiers among them.' };
  return { name: 'Zombies', line: 'Hold out with your squad against endless waves of zombies.' };
}

/** How a match of the mode `label` against the game ends. */
export const endWords = (s: Pick<MatchSetup, 'mode' | 'fall'>, label: string): string =>
  s.mode === 'core.zombies' && s.fall === 'turn' ? 'The living win if anyone is still standing after four minutes.' : `${label} ends through the mission, not a score or a clock.`;

/** The two rows of Zombies' own settings; none for another mode, or while they aren't offered; on a map that may not offer them, why not. Turned has no waves: who comes isn't asked then. */
export function waveRows(s: MatchSetup, map: Waved, ui: Pick<SetupKit, 'choice'>, change: (f: (x: MatchSetup) => void) => void, offered = wavesOffered()): { label: string; tip: string; control: HTMLElement; whole: true }[] {
  if (!offered || s.mode !== 'core.zombies') return [];
  if (!offersEnemies(map)) return [{ label: 'Enemies', tip: wavesWords({}).line, control: el('p', { class: 'd-note setup-hint', id: 'arcade-enemies-why', textContent: NO_WAVES }), whole: true }];
  const turned = s.fall === 'turn';
  const enemies = {
    label: 'Enemies',
    tip: `Who comes in the waves. ${wavesWords({ enemies: s.enemies }).line}`,
    control: ui.choice([['zombies', 'Zombies'], ['soldiers', 'Soldiers'], ['mixed', 'Mixed']], s.enemies ?? 'zombies', (v) => change((x) => (x.enemies = v === 'zombies' ? undefined : v)), 'arcade-enemies'),
    whole: true as const,
  };
  const fall = {
    label: 'When you fall',
    tip: turned ? wavesWords(s).line : 'You are back with the next wave, once this one is beaten.',
    control: ui.choice([['wave', 'Come back next wave'], ['turn', 'Turn and join them']], turned ? 'turn' : 'wave', (v) => change((x) => (x.fall = v === 'turn' ? 'turn' : undefined)), 'arcade-fall'),
    whole: true as const,
  };
  return turned ? [fall] : [enemies, fall];
}
