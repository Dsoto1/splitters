import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, initPhysics, loadMap, rulesForMode, validateBotSet, type GameMode } from '../src/index.ts';
import { BotFiller, HostControl, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * DED-FILL-CHURN (2026-12-22): a server with more places than the map's team sizes (docs/HOSTING.md's own example, Frost
 * Basin with BOT_FILL=96 on teams of 8 and 8) took every bot over those sizes out, and put as many new ones back, each
 * time anyone joined or left: 81 and 80 of 96, their lives and scores gone.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const shipped = (id: string, mode: GameMode) => {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(id);
  return new Match(r.map, rulesForMode(r.map, mode), 1, { startGate: false });
};
const yard = (sizes: number[], mode: GameMode = 'core.tdm') => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return new Match(makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]), { ...DEFAULT_RULES[mode], teamSizes: sizes }, 3);
};
const bots = (m: Match) => m.combatants().filter((c) => c.kind === 'bot');
const sides = (m: Match) => m.teams!.map((t) => m.combatants().filter((c) => c.faction === t.id).length);
/** The bots gone from `was`, and the new ones. */
const change = (m: Match, was: Combatant[]) => ({ out: was.filter((c) => !bots(m).includes(c)).length, in: bots(m).filter((c) => !was.includes(c)).length });

describe('more places than the team sizes: a join or a leave moves one bot', () => {
  it.each([
    ['frost_basin', 96, [48, 48]],
    ['frost_basin', 40, [20, 20]],
    ['market_town', 40, [20, 20]],
  ] as const)('%s with %i places', (map, fill, even) => {
    const m = shipped(map, 'core.tdm');
    const f = new BotFiller(m);
    f.rebalance(fill);
    expect(sides(m)).toEqual(even);
    bots(m).forEach((c, i) => ((c.kills = i % 7), (c.deaths = i % 3)));
    const record = new Map(bots(m).map((c) => [c, [c.name, c.kills, c.deaths, c.spawns]]));
    let was = bots(m);
    const guest = f.join('Guest', undefined, fill)!;
    expect(change(m, was)).toEqual({ out: 1, in: 0 });
    expect(sides(m)).toEqual(even);
    was = bots(m);
    f.leave(guest.slot, fill);
    expect(change(m, was)).toEqual({ out: 0, in: 1 });
    expect(sides(m)).toEqual(even);
    was = bots(m);
    f.rebalance(fill);
    expect(change(m, was)).toEqual({ out: 0, in: 0 });
    for (const c of bots(m)) if (record.has(c)) expect([c.name, c.kills, c.deaths, c.spawns]).toEqual(record.get(c));
  });

  it('uneven sizes keep their share, and a few people coming and going move one bot each', () => {
    const m = yard([10, 6]);
    const f = new BotFiller(m);
    f.rebalance(32);
    expect(sides(m)).toEqual([20, 12]);
    const people: number[] = [];
    for (let i = 0; i < 5; i++) {
      const was = bots(m);
      people.push(f.join(`P${i}`, undefined, 32)!.slot);
      expect(change(m, was)).toEqual({ out: 1, in: 0 });
    }
    for (const slot of people) {
      const was = bots(m);
      f.leave(slot, 32);
      expect(change(m, was)).toEqual({ out: 0, in: 1 });
    }
    expect(sides(m)).toEqual([20, 12]);
  });

  it('a team over its share still gives its worst bots to the one with room, the host\u2019s own set last', () => {
    const m = yard([4, 4]);
    const set = validateBotSet({ name: 'S', entries: [{ name: 'Kept' }], fill: 'random' })!.set;
    const f = new BotFiller(m, undefined, { botSet: set });
    f.rebalance(12);
    expect(sides(m)).toEqual([6, 6]);
    const kept = bots(m).find((c) => c.name === 'Kept')!;
    const from = m.teams!.find((t) => t.id === kept.faction)!;
    // The sizes turned to 2 and 6 for the 12 places: 3 of the kept bot's side give way, the worst first.
    const mine = bots(m).filter((c) => c.faction === from.id);
    mine.forEach((c, i) => (c.kills = c === kept ? 0 : i + 1));
    m.setRules({ teamSizes: m.teams!.map((t) => (t.id === from.id ? 2 : 6)) });
    const want = mine.filter((c) => c !== kept).sort((a, b) => a.kills - b.kills).slice(3);
    f.rebalance(12);
    expect(bots(m).filter((c) => mine.includes(c)).map((c) => c.name).sort()).toEqual([kept, ...want].map((c) => c.name).sort());
    expect(m.combatants().filter((c) => c.faction === from.id)).toHaveLength(3);
    expect(m.combatants()).toHaveLength(12);
  });
});

describe('places and sizes that agree: as before', () => {
  it('the host resizes the teams mid-match and back: the bigger side gives up only what it is over', () => {
    const m = yard([8, 8]);
    const f = new BotFiller(m);
    f.rebalance(16);
    const host = new HostControl(m, f, 16);
    const one = bots(m).filter((c) => c.faction === m.teams![0]!.id);
    host.apply({ c: 'bots', teamSizes: [10, 6] });
    expect(sides(m)).toEqual([10, 6]);
    expect(one.every((c) => bots(m).includes(c))).toBe(true);
    host.apply({ c: 'bots', teamSizes: [8, 8] });
    expect(sides(m)).toEqual([8, 8]);
  });

  it('deathmatch: one bot a join, one a leave', () => {
    const m = yard([8, 8], 'core.deathmatch');
    const f = new BotFiller(m);
    f.rebalance(24);
    let was = bots(m);
    const g = f.join('Guest', undefined, 24)!;
    expect(change(m, was)).toEqual({ out: 1, in: 0 });
    was = bots(m);
    f.leave(g.slot, 24);
    expect(change(m, was)).toEqual({ out: 0, in: 1 });
  });
});

describe('"only these bots": the sides are evened after somebody left (SET-SIDES)', () => {
  const only = (entries: { name: string; team?: number }[], sizes = [8, 8], mode: GameMode = 'core.tdm') => {
    const m = yard(sizes, mode);
    const f = new BotFiller(m, undefined, { botSet: validateBotSet({ name: 'S', entries, fill: 'only' })!.set });
    f.rebalance(16);
    return { m, f };
  };
  const ten = Array.from({ length: 10 }, (_, i) => ({ name: `B${i}` }));
  /** The hosts' part: a stage every quarter second while the filler has something left to do. */
  const quarters = (f: BotFiller, n = 4) => { for (let i = 0; i < n && f.settling; i++) f.stage(16); };
  const down = (c: Combatant) => ((c.alive = false), c);
  /** A guest came and went, and the side they had been on is the smaller one: 6 and 4. */
  const left = (x: ReturnType<typeof only>) => {
    const guest = x.f.join('Guest', undefined, 16)!;
    const side = guest.faction;
    quarters(x.f);
    const small = x.m.teams!.findIndex((t) => t.id === side);
    x.f.leave(guest.slot, 16);
    return small;
  };

  it('6 v 4 after a guest: a bot that is down comes back on the smaller side, its score kept', () => {
    const x = only(ten);
    expect(sides(x.m)).toEqual([5, 5]);
    const small = left(x);
    expect([...sides(x.m)].sort()).toEqual([4, 6]);
    const all = bots(x.m);
    // Nobody is down: everyone stays, and it is still wanted.
    quarters(x.f);
    expect([...sides(x.m)].sort()).toEqual([4, 6]);
    expect(x.f.settling).toBe(true);
    const big = bots(x.m).filter((c) => c.faction !== x.m.teams![small]!.id);
    const c = down(big[2]!);
    Object.assign(c, { kills: 4, deaths: 2 });
    quarters(x.f);
    expect(sides(x.m)).toEqual([5, 5]);
    expect(c.faction).toBe(x.m.teams![small]!.id);
    expect([c.kills, c.deaths]).toEqual([4, 2]);
    expect(bots(x.m)).toEqual(all);
    // Even: the next one down stays where they are, and the filler rests.
    down(big[3]!);
    quarters(x.f);
    expect(sides(x.m)).toEqual([5, 5]);
    expect(x.f.settling).toBe(false);
  });

  it('bots the host tied to a side stay on it', () => {
    const x = only([...Array.from({ length: 6 }, (_, i) => ({ name: `R${i}`, team: 0 })), ...Array.from({ length: 4 }, (_, i) => ({ name: `B${i}`, team: 1 }))]);
    expect(sides(x.m)).toEqual([6, 4]);
    bots(x.m).forEach(down);
    quarters(x.f);
    expect(sides(x.m)).toEqual([6, 4]);
    expect(x.f.settling).toBe(false);
  });

  it('uneven sizes stay uneven, one bot more on a side is even enough, and deathmatch has no sides', () => {
    const uneven = only(ten.slice(0, 9), [8, 4]);
    expect(sides(uneven.m)).toEqual([6, 3]);
    bots(uneven.m).forEach(down);
    quarters(uneven.f);
    expect(sides(uneven.m)).toEqual([6, 3]);
    const odd = only(ten.slice(0, 9));
    const was = sides(odd.m);
    bots(odd.m).forEach(down);
    quarters(odd.f);
    expect(sides(odd.m)).toEqual(was);
    expect(only(ten, [8, 8], 'core.deathmatch').f.settling).toBe(false);
  });
});
