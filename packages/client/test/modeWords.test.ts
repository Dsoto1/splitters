import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, type GameEvent } from '@tiletrigger/shared';
import { defeatLine, matchGoal } from '../src/game/matchGoal.ts';
import { killsColumn } from '../src/game/scoreBoard.ts';
import { TIP_TEXT, tipText, waitsForRound } from '../src/game/tips.ts';
import { RouletteHud } from '../src/game/rouletteHud.ts';

/** MODE-SCREEN 5 (docs/QUEUE.md, "Mode review"): the words fit the mode. */
describe('words for each mode', () => {
  it("Disc Arena counts knock-offs and Roulette points, with and without a limit", () => {
    expect(matchGoal({ ...DEFAULT_RULES['core.discs'], scoreLimit: 15 })).toBe('First to 15 knock-offs');
    expect(matchGoal({ ...DEFAULT_RULES['core.discs'], scoreLimit: 0, timeLimitSeconds: 600 })).toBe('Most knock-offs in 10 min');
    expect(matchGoal({ ...DEFAULT_RULES['core.roulette'], scoreLimit: 20 })).toBe('First to 20 points');
    expect(matchGoal({ ...DEFAULT_RULES['core.roulette'], scoreLimit: 0, timeLimitSeconds: 600 })).toBe('Most points in 10 min');
    expect(matchGoal({ ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 20 })).toBe('First to 20 kills');
  });

  it("Roulette's board column says points (its number has the bonuses in it); every other mode's kills", () => {
    expect(killsColumn('core.roulette')).toEqual(['Pts', 'Points: a kill 1, and 1 for each bonus']);
    for (const mode of ['core.deathmatch', 'core.discs', 'core.tdm']) expect(killsColumn(mode)).toEqual(['K', 'Kills']);
  });

  it('the tip on your first death says when you are back, by keyboard and by touch', () => {
    for (const touch of [false, true]) {
      for (const mode of ['core.zombies', 'core.horde', 'core.elim', 'core.bomb', 'core.hostage']) {
        const text = tipText('death', touch, waitsForRound(mode));
        expect(text).toMatch(/^You're out until the next wave or round\. Meanwhile /);
        expect(text.split('Meanwhile')[1]).toBe(TIP_TEXT.death[touch ? 'touch' : 'kb'].split('Meanwhile')[1]);
      }
      for (const mode of ['core.deathmatch', 'core.ctf', 'core.coop']) expect(tipText('death', touch, waitsForRound(mode))).toMatch(/^You respawn in a moment\. Meanwhile /);
      expect(tipText('reload', touch, true)).toBe(TIP_TEXT.reload[touch ? 'touch' : 'kb']);
    }
  });

  it('Zombies and Horde end with the wave that overran you; a co-op mission still fails', () => {
    expect(defeatLine('core.zombies', [7, 3, 0, 9])).toBe('Overrun on wave 7');
    expect(defeatLine('core.horde', [2, 1, 0, 2])).toBe('Overrun on wave 2');
    expect(defeatLine('core.zombies', null)).toBe('Mission failed');
    expect(defeatLine('core.coop', null)).toBe('Mission failed');
  });
});

describe("Roulette's bonuses", () => {
  const board = () => {
    const shown: string[] = [];
    let now = 1000;
    // Only what event() reads: the message line, whose player this is, the clock.
    const h = Object.assign(Object.create(RouletteHud.prototype) as object, {
      hud: { showMessage: (t: string) => shown.push(t), say: () => {}, name: () => 'x' },
      slot: () => 0,
      now: () => now,
      bonuses: { at: -Infinity, parts: [] },
    }) as unknown as RouletteHud;
    return { shown, say: (...evs: object[]) => evs.forEach((e) => h.event({ e: 'rl', s: 0, ...e } as GameEvent)), wait: (ms: number) => (now += ms) };
  };

  it('of one kill are one line; the next kill starts afresh', () => {
    const { shown, say, wait } = board();
    say({ a: 'giant', t: 3 }, { a: 'air' }, { a: 'variety', n: 3 });
    expect(shown.at(-1)).toBe('Giant Slayer +1 · Air kill +1 · Variety +1 (3 characters)');
    wait(700);
    say({ a: 'air' });
    expect(shown.at(-1)).toBe('Air kill +1');
    say({ a: 'air', s: 4 });
    expect(shown.at(-1)).toBe('Air kill +1');
  });
});
