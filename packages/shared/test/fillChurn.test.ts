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
