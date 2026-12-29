import { beforeAll, describe, expect, it, vi } from 'vitest';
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
    // Teams of any size (SIDE-MIX, 2026-12-26: with 5, 6 or 7 a side the first had a Berserker more and won Capture the
    // Flag from either end): both sides are dealt the same, wherever the match's seed starts the round.
    for (let seed = 0; seed < 8; seed++) for (let size = 1; size <= 12; size++) {
      const small = new ProfileDealer(seed);
      const sides = { a: [] as string[], b: [] as string[] };
      for (let i = 0; i < size * 2; i++) sides[i % 2 ? 'b' : 'a'].push(small.deal(i % 2 ? 'b' : 'a').id);
      expect(sides.a).toEqual(sides.b);
      expect(new Set(sides.a).size).toBe(Math.min(size, CORE_BOT_PROFILES.length));
    }
    // Over the seeds every profile leads as often: a one against one isn't always two Berserkers.
    expect(new Set([0, 1, 2, 3].map((seed) => new ProfileDealer(seed).deal('a').id)).size).toBe(CORE_BOT_PROFILES.length);
    // No sides (a free-for-all): the plain cycle, as before.
    const ffa = new ProfileDealer(3);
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

  it('a list of its own bots, the map’s or the host’s, gives both sides the same characters too', () => {
    const map = makeMap([{ id: 'y0', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 as const }], [[0, 0, 4], [4, 0, 4], [0, 0, 0], [4, 0, 0]]);
    // Sides that take turns, all of one side first, any order, and no sides named.
    const lists: (number | undefined)[][] = [
      [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
      [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1],
      [1, 1, 0, 1, 0, 0, 0, 1, 0, 1, 1, 0],
      Array.from({ length: 12 }, () => undefined),
    ];
    for (const teams of lists) {
      const match = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [6, 6] }, 1);
      const added = vi.spyOn(match, 'addBot');
      const entries = teams.map((team, i) => ({ name: `Own ${i}`, ...(team === undefined ? {} : { team }) }));
      new BotFiller(match, undefined, { botSet: { name: 'Own', entries, fill: 'random' } }).rebalance(12);
      const got = added.mock.calls.map(([, profile, , , o]) => ({ side: o!.team!, id: (profile as { id: string }).id }));
      const [a, b] = match.teams!.map((x) => got.filter((g) => g.side === x.id).map((g) => g.id).sort());
      expect(a, String(teams)).toHaveLength(6);
      expect(a, String(teams)).toEqual(b);
      expect(new Set(a).size).toBe(CORE_BOT_PROFILES.length);
    }
  });

  it('the bot filler deals both sides the same, in a match of six a side', () => {
    const map = makeMap([{ id: 'y0', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 as const }], [[0, 0, 4], [4, 0, 4], [0, 0, 0], [4, 0, 0]]);
    const led = new Set<string>();
    // (What is dealt, not what they play: a bot whose look has a character of its own plays that.)
    const dealt = vi.spyOn(ProfileDealer.prototype, 'deal');
    try {
      for (const seed of [1, 2, 3, 4]) {
        dealt.mockClear();
        new BotFiller(new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [6, 6] }, seed)).rebalance(12);
        const got = dealt.mock.calls.map(([side], i) => ({ side, id: (dealt.mock.results[i]!.value as { id: string }).id }));
        const [a, b] = [...new Set(got.map((g) => g.side))].map((side) => got.filter((g) => g.side === side).map((g) => g.id));
        expect(a).toHaveLength(6);
        expect(a).toEqual(b);
        led.add(a![0]!);
      }
    } finally {
      dealt.mockRestore();
    }
    expect(led.size).toBe(4);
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
