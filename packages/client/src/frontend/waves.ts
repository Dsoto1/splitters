import type { MatchSetup } from '@tiletrigger/shared';
import type { SetupKit } from './setupControls.ts';

/**
 * Zombies' two choices in Match Setup (docs/GAME_MODES.md, "Zombies"): who comes, and what becomes of whoever falls. Not offered
 * yet: the owner tries them with `?holdout=1` in the address. Without it nothing of them shows, and a setup that names one opens
 * as plain Zombies.
 */
export const wavesOffered = (search = globalThis.location?.search ?? ''): boolean => new URLSearchParams(search).get('holdout') === '1';

/** The setup as it can be played here: without the two choices while they aren't offered. */
export function offeredSetup<T extends MatchSetup | null>(s: T, offered = wavesOffered()): T {
  if (!s || offered || (s.enemies === undefined && s.fall === undefined)) return s;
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

/** The two rows of Zombies' own settings; none for another mode, or while they aren't offered. Turned has no waves: who comes isn't asked then. */
export function waveRows(s: MatchSetup, ui: Pick<SetupKit, 'choice'>, change: (f: (x: MatchSetup) => void) => void, offered = wavesOffered()): { label: string; tip: string; control: HTMLElement }[] {
  if (!offered || s.mode !== 'core.zombies') return [];
  const turned = s.fall === 'turn';
  const enemies = {
    label: 'Enemies',
    tip: `Who comes in the waves. ${wavesWords({ enemies: s.enemies }).line}`,
    control: ui.choice([['zombies', 'Zombies'], ['soldiers', 'Soldiers'], ['mixed', 'Mixed']], s.enemies ?? 'zombies', (v) => change((x) => (x.enemies = v === 'zombies' ? undefined : v)), 'arcade-enemies'),
  };
  const fall = {
    label: 'When you fall',
    tip: turned ? wavesWords(s).line : 'You are back with the next wave, once this one is beaten.',
    control: ui.choice([['wave', 'Come back next wave'], ['turn', 'Turn and join them']], turned ? 'turn' : 'wave', (v) => change((x) => (x.fall = v === 'turn' ? 'turn' : undefined)), 'arcade-fall'),
  };
  return turned ? [fall] : [enemies, fall];
}
