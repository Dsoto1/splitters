import type { GameEvent } from '@tiletrigger/shared';
import type { Match } from '@tiletrigger/shared/match';
import { describe, expect, it } from 'vitest';
import { Behaviour } from '../src/tools/botMeasures';

/** The least of a match the counters ask for: two bots on opposite sides and an empty map. */
const match = {
  tick: 100,
  nav: { places: () => [] },
  actor: (slot: number) => ({ slot, kind: 'bot', faction: slot === 1 ? 'team.a' : 'team.b', spawnedAt: 0 }),
} as unknown as Match;

const shot = (w: string, to: [number, number, number][], hit: (number | null)[], more: object = {}): GameEvent => ({ e: 'shot', s: 1, w, from: [0, 0, 0], to, hit, ...more });

describe('bots’ accuracy by weapon', () => {
  it('counts a round and the enemy it hit', () => {
    const b = new Behaviour(match);
    b.events(match, [shot('core.pistol', [[10, 0, 0]], [2]), shot('core.pistol', [[50, 0, 0]], [null])]);
    expect(b.weaponUse()).toEqual({ 'core.pistol': [2, 1, 10] });
  });

  it('leaves out a shot with no rounds of its own: a blast wave, a launched second trigger', () => {
    const b = new Behaviour(match);
    b.events(match, [shot('core.repulsion_cannon', [], []), shot('core.assault_rifle', [], [], { alt: 1 }), shot('core.assault_rifle', [[4, 0, 3]], [2])]);
    expect(b.weaponUse()).toEqual({ 'core.assault_rifle': [1, 1, 5] });
  });
});
