import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, DEFAULT_RULES, initPhysics, loadMap, type GameMode, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * Which side a friend gets who follows an invite link (its party tag) into a team match where no bot makes room: the
 * usual balance, their party's side only where it is among the least filled (GPT's word of 23 Dec 2026, "PARTY-ONE-SIDE").
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]);
};
const P = 'PARTY01';
const Q = 'PARTY02';
const teams = (sizes: number[], more: Partial<MatchRules> = {}, seed = 1) => {
  const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: sizes, ...more }, seed);
  return { match, bots: new BotFiller(match) };
};
/** How many stand on each side, in the teams' order. */
const sides = (match: Match) => match.teams!.map((t) => match.combatants().filter((c) => c.faction === t.id).length);
const join = (bots: BotFiller, fill: number, party: string | undefined, ...names: string[]) => names.map((n) => bots.join(n, undefined, fill, party)!);

describe('friends by invite link, no bot to make room', () => {
  it('a party of four in a match without bots plays two against two', () => {
    const { match, bots } = teams([4, 4]);
    join(bots, 0, P, 'Host', 'Ann', 'Bo', 'Cy');
    expect(sides(match)).toEqual([2, 2]);
    expect(match.combatants().every((c) => c.party === P)).toBe(true);
  });

  it('as the setup plays it (Only these bots, none picked; sides of four): two against two as well', () => {
    const { match } = teams([4, 4]);
    const bots = new BotFiller(match, BOT_DIFFICULTIES.normal, { botSet: { name: 'Nobody', entries: [], fill: 'only' } });
    bots.rebalance(8);
    expect(sides(match)).toEqual([0, 0]);
    join(bots, 8, P, 'Host', 'Ann', 'Bo', 'Cy');
    expect(sides(match)).toEqual([2, 2]);
  });

  it('with the sides level a friend goes to the side most of the party is on', () => {
    const { match, bots } = teams([4, 4]);
    const [dee] = join(bots, 0, undefined, 'Dee');
    const [host] = join(bots, 0, P, 'Host');
    expect(host!.faction).not.toBe(dee!.faction);
    // One against one: the friend beside the host. The usual balance alone would take the first team, which is Dee's.
    const [ann] = join(bots, 0, P, 'Ann');
    expect(ann!.faction).toBe(host!.faction);
    // Two against one: the next one goes to the shorter side, party or not.
    const [bo] = join(bots, 0, P, 'Bo');
    expect(bo!.faction).toBe(dee!.faction);
    expect(sides(match)).toEqual([2, 2]);
  });

  it('two parties: each keeps to its own side while that leaves the sides even', () => {
    const { match, bots } = teams([4, 4]);
    const [a1] = join(bots, 0, P, 'A1');
    const [b1] = join(bots, 0, Q, 'B1');
    expect(b1!.faction).not.toBe(a1!.faction);
    for (const [party, name] of [[P, 'A2'], [Q, 'B2'], [Q, 'B3'], [P, 'A3']] as const) join(bots, 0, party, name);
    const of = (party: string) => new Set(match.combatants().filter((c) => c.party === party).map((c) => c.faction));
    expect([[...of(P)], [...of(Q)]]).toEqual([[a1!.faction], [b1!.faction]]);
    expect(sides(match)).toEqual([3, 3]);
  });

  it('uneven team sizes: the least filled by its share, not by its count', () => {
    const { match, bots } = teams([2, 6]);
    join(bots, 0, P, 'Host', 'Ann', 'Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus');
    expect(sides(match)).toEqual([2, 6]);
  });

  it('three teams fill up evenly', () => {
    const { match, bots } = teams([3, 3, 3]);
    join(bots, 0, P, 'Host', 'Ann', 'Bo', 'Cy', 'Di', 'Ed');
    expect(sides(match)).toEqual([2, 2, 2]);
  });

  it('once the last bot has made room the sides stay even', () => {
    const { match, bots } = teams([4, 4]);
    bots.rebalance(4);
    join(bots, 4, P, 'Host', 'Ann', 'Bo', 'Cy', 'Di', 'Ed');
    expect(match.combatants().filter((c) => c.kind === 'bot')).toHaveLength(0);
    expect(sides(match)).toEqual([3, 3]);
  });

  it('Breakthrough without bots: a friend comes against the host, so the round can begin', () => {
    const r = loadMap(JSON.parse(readFileSync(new URL('../../../maps/test_breakthrough.json', import.meta.url), 'utf8')));
    if (!r.ok) throw new Error('test_breakthrough');
    const match = new Match(r.map, { ...DEFAULT_RULES['core.breakthrough' as GameMode], teamSizes: [4, 4] }, 3);
    const [host, ann] = join(new BotFiller(match), 0, P, 'Host', 'Ann');
    expect(ann!.faction).not.toBe(host!.faction);
  });

  it('random sides: the draw decides, the tag changes nothing', () => {
    const draw = (party?: string) => {
      const { bots } = teams([8, 8], { teamAssign: 'random' }, 7);
      return join(bots, 0, party, 'Host', 'Ann', 'Bo', 'Cy', 'Di', 'Ed').map((c) => c.faction);
    };
    expect(draw(P)).toEqual(draw());
    expect(new Set(draw(P)).size).toBe(2);
  });

  it('a fixed side for the host: the first person gets it, the next ones the usual balance', () => {
    const { match, bots } = teams([4, 4], { teamAssign: 'fixed', hostTeam: 1 });
    const [host] = join(bots, 0, P, 'Host', 'Ann', 'Bo', 'Cy');
    expect(host!.faction).toBe(match.teams![1]!.id);
    expect(sides(match)).toEqual([2, 2]);
  });
});

describe('what stays as it is', () => {
  it('a bot of the party’s side makes room first, however the sides then look in people', () => {
    const { match, bots } = teams([4, 4]);
    bots.rebalance(8);
    const all = join(bots, 8, P, 'Host', 'Ann', 'Bo', 'Cy');
    expect(new Set(all.map((c) => c.faction)).size).toBe(1);
    expect(sides(match)).toEqual([4, 4]);
  });

  it('whoever comes back to a match they left has their own side again, though it has more by then', () => {
    const { match, bots } = teams([4, 4]);
    const [host] = join(bots, 0, P, 'Host');
    const ann = bots.join('Ann', undefined, 0, P, ['pk:ann'])!;
    const side = ann.faction!;
    expect(side).not.toBe(host!.faction);
    // Ann's link breaks, their place is given up, and two strangers come to that side meanwhile.
    bots.hold(ann.slot, 'dropped', 'pk:ann', 0, 0.05);
    for (let t = 0; t < 4; t++) match.step();
    bots.watch(0, new Set());
    for (const n of ['Eve', 'Fay', 'Gil']) match.addHuman(n, undefined, side);
    expect(match.leaver(['pk:ann'])?.team).toBe(side);
    expect(bots.join('Ann', undefined, 0, P, ['pk:ann'])!.faction).toBe(side);
  });

  it('the players of one screen stand beside its first player, whoever else of their party is where', () => {
    const { bots } = teams([4, 4]);
    // The host's friends went to the other side by the balance; whoever sits down at the host's own screen stays with the host.
    const [host] = join(bots, 0, P, 'Host');
    const [ann] = join(bots, 0, P, 'Ann');
    expect(ann!.faction).not.toBe(host!.faction);
    const more = ['Host 2', 'Host 3', 'Host 4'].map((n) => bots.join(n, undefined, 0, P, [], host!.faction!)!);
    expect(more.map((c) => c.faction)).toEqual([host!.faction, host!.faction, host!.faction]);
    expect(more.every((c) => c.party === P)).toBe(true);
  });

  it('with bots, one of the first player’s side makes room for the second at their screen, and one of the other side only when none is left', () => {
    const { match, bots } = teams([2, 2]);
    bots.rebalance(4);
    const [host] = join(bots, 4, P, 'Host');
    const two = bots.join('Host 2', undefined, 4, P, [], host!.faction!)!;
    expect(two.faction).toBe(host!.faction);
    expect(bots.join('Host 3', undefined, 4, P, [], host!.faction!)!.faction).not.toBe(host!.faction);
    expect(sides(match)).toEqual([2, 2]);
  });

  it('no teams: nothing to choose', () => {
    const match = new Match(yard(), DEFAULT_RULES['core.deathmatch']);
    const all = join(new BotFiller(match), 0, P, 'Host', 'Ann');
    expect(all.map((c) => c.faction)).toEqual([null, null]);
  });
});
