import { beforeAll, describe, expect, it } from 'vitest';
import { CHARACTER_PROFILES, CORE_BOT_PROFILES, DEFAULT_RULES, ProfileDealer, initPhysics } from '../src/index.ts';
import { BotFiller, Match, initNavigation } from '../src/match.ts';
import { assignRoles } from '../src/bots/director.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const count = <T>(xs: readonly T[], f: (x: T) => boolean) => xs.filter(f).length;

describe('profiles and roles per side (bot review 2026-12-11, fix 1)', () => {
  it('the dealer gives each side the same even mix, and the match the cycle’s overall mix', () => {
    const d = new ProfileDealer();
    const got: { side: string; id: string }[] = [];
    // Newcomers alternate between two teams, as the bot filler adds them.
    for (let i = 0; i < 32; i++) {
      const side = i % 2 ? 'blue' : 'red';
      got.push({ side, id: d.deal(side).id });
    }
    for (const side of ['red', 'blue']) for (const p of CORE_BOT_PROFILES) expect(count(got, (g) => g.side === side && g.id === p.id)).toBe(4);
    // Two teams of three: between them the six are the cycle's first six (not three berserkers on one side).
    const small = new ProfileDealer();
    const six = Array.from({ length: 6 }, (_, i) => small.deal(i % 2 ? 'b' : 'a').id);
    for (const p of CORE_BOT_PROFILES) expect(count(six, (x) => x === p.id)).toBeGreaterThanOrEqual(1);
    // No sides (a free-for-all): the plain cycle, as before.
    const ffa = new ProfileDealer();
    expect(Array.from({ length: 8 }, () => ffa.deal(null).id)).toEqual([...CORE_BOT_PROFILES, ...CORE_BOT_PROFILES].map((p) => p.id));
  });

  it('roles are dealt between the sides by size, the match’s count of each unchanged, deterministic', () => {
    // Marksmen (the sniper candidates) and the rest on both sides.
    const marksman = CORE_BOT_PROFILES[1]!;
    const others = [CORE_BOT_PROFILES[0]!, CORE_BOT_PROFILES[2]!, CORE_BOT_PROFILES[3]!];
    const bots = Array.from({ length: 32 }, (_, i) => ({ slot: i, side: i % 2 ? 'blue' : 'red', profile: i % 4 === 1 || i % 4 === 2 ? marksman : others[i % 3]! }));
    const plain = assignRoles(bots.map(({ slot, profile }) => ({ slot, profile })), 'mixed', 42);
    const sided = assignRoles(bots, 'mixed', 42);
    expect(assignRoles(bots, 'mixed', 42)).toEqual(sided);
    for (const role of ['sniper', 'camper', 'lone_wolf'] as const) {
      expect(count([...sided.values()], (r) => r === role)).toBe(count([...plain.values()], (r) => r === role));
      const red = count(bots, (b) => b.side === 'red' && sided.get(b.slot) === role);
      const blue = count(bots, (b) => b.side === 'blue' && sided.get(b.slot) === role);
      expect(Math.abs(red - blue)).toBeLessThanOrEqual(1);
    }
    // A side with nobody suited passes its turn: the other side takes every place (the count stays the match's).
    const lopsided = bots.map((b) => ({ ...b, profile: b.side === 'red' ? marksman : CORE_BOT_PROFILES[0]! }));
    const lop = assignRoles(lopsided, 'mixed', 7);
    expect(count(lopsided, (b) => lop.get(b.slot) === 'sniper')).toBe(Math.floor(32 * 0.1));
    expect(count(lopsided, (b) => b.side === 'blue' && lop.get(b.slot) === 'sniper')).toBe(0);
    // The odd place goes to a side the seed picks, not always the first.
    const odd = (seed: number) => count(bots, (b) => b.side === 'red' && assignRoles(bots, 'mixed', seed).get(b.slot) === 'sniper');
    expect(new Set([1, 2, 3, 4, 5, 6].map(odd)).size).toBeGreaterThan(1);
  });

  it('a match the bot filler fills has snipers on both sides', () => {
    const tiles = [];
    for (let x = 0; x < 6; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    const map = makeMap(tiles, [[0, 0, 4], [40, 0, 4], [10, 0, 30], [30, 0, 30]]);
    for (const seed of [3, 11]) {
      const match = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [16, 16] }, seed);
      new BotFiller(match).rebalance(32);
      match.step();
      const bots = match.combatants().filter((c) => c.kind === 'bot');
      expect(bots).toHaveLength(32);
      const sides = [...new Set(bots.map((c) => c.faction))];
      expect(sides).toHaveLength(2);
      const snipers = sides.map((s) => count(bots, (c) => c.faction === s && match.botRole(c.slot) === 'sniper'));
      expect(snipers[0]! + snipers[1]!).toBeGreaterThan(0);
      expect(Math.abs(snipers[0]! - snipers[1]!)).toBeLessThanOrEqual(1);
      // Each side's bots play a spread of personalities (their looks' own, else the dealt base profile).
      for (const s of sides) expect(new Set(bots.filter((c) => c.faction === s).map((c) => c.bot!.profile.id)).size).toBeGreaterThan(3);
    }
    void CHARACTER_PROFILES;
  });
});
