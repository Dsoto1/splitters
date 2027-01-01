import { beforeAll, describe, expect, it } from 'vitest';
import { BREAKTHROUGH_POOL_MAX, DEFAULT_RULES, initPhysics, parseClientMessage, rulesForMode, rulesForTravel, suggestedLimits, type GameMode, type HostRulesPatch } from '../src/index.ts';
import { BotFiller, HostControl, Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
};

const setup = (mode: GameMode, fill: number, teamSizes?: number[]) => {
  const match = new Match(yard(), { ...DEFAULT_RULES[mode], ...(teamSizes ? { teamSizes } : {}) }, 3);
  const bots = new BotFiller(match);
  const me = bots.join('Host', undefined, fill)!;
  const control = new HostControl(match, bots, fill);
  return { match, bots, me, control };
};
const count = (m: Match, kind: 'bot' | 'human', team?: string) => m.combatants().filter((c) => c.kind === kind && (team === undefined || c.faction === team)).length;

describe('host controls mid-match', () => {
  it('free-for-all: the players stepper adds bots (spawned normally) and removes the worst-scoring first', () => {
    const { match, control, me } = setup('core.deathmatch', 4);
    expect(count(match, 'bot')).toBe(3);
    expect(control.state()).toMatchObject({ fill: 4, teamSize: null, teams: 0, skill: 'normal', style: 'mixed', mode: 'core.deathmatch' });
    const up = control.apply({ c: 'bots', fill: 8 });
    expect(up.notice).toBe('Host set the match to 8 players');
    expect(count(match, 'bot')).toBe(7);
    expect(match.combatants().every((c) => c.alive)).toBe(true);
    // Give the bots scores: going down drops the worst ones and keeps the best.
    const bots = match.combatants().filter((c) => c.kind === 'bot');
    bots.forEach((b, i) => (b.kills = i));
    const best = bots.slice(-2).map((b) => b.name);
    control.apply({ c: 'bots', fill: 3 });
    expect(count(match, 'bot')).toBe(2);
    expect(match.combatants().filter((c) => c.kind === 'bot').map((b) => b.name).sort()).toEqual([...best].sort());
    expect(match.slots[me.slot]).toBe(me);
  });

  it('team modes: a per-team size takes 4v4 to 8v8 and back, keeping the sides even', () => {
    const { match, control } = setup('core.tdm', 8, [4, 4]);
    const [a, b] = match.teams!.map((t) => t.id);
    expect(count(match, 'bot') + count(match, 'human')).toBe(8);
    expect(control.state()).toMatchObject({ teams: 2, teamSize: 4, fill: 8 });
    const r = control.apply({ c: 'bots', teamSize: 8 });
    expect(r.notice).toBe('Host set teams to 8v8');
    expect(match.rules.teamSizes).toEqual([8, 8]);
    expect(match.combatants().filter((c) => c.faction === a)).toHaveLength(8);
    expect(match.combatants().filter((c) => c.faction === b)).toHaveLength(8);
    control.apply({ c: 'bots', teamSize: 2 });
    expect(match.combatants().filter((c) => c.faction === a)).toHaveLength(2);
    expect(match.combatants().filter((c) => c.faction === b)).toHaveLength(2);
    expect(count(match, 'human')).toBe(1);
    // The shared default rules were left alone (the match took its own copy).
    expect(DEFAULT_RULES['core.tdm'].teamSizes).toBeUndefined();
  });

  it('48v48 fills the match; bot skill and style change live', () => {
    const { match, control } = setup('core.tdm', 8, [4, 4]);
    control.apply({ c: 'bots', teamSize: 48 });
    expect(match.combatants()).toHaveLength(96);
    const r = control.apply({ c: 'bots', skill: 'hard', style: 'tactical' });
    expect(r.notice).toBe('Host set bot skill to hard, bot style to tactical');
    const bots = match.combatants().filter((c) => c.kind === 'bot');
    expect(bots.every((c) => c.bot!.difficulty.id === 'hard')).toBe(true);
    expect(bots.every((c) => c.bot!.profile.tags.includes('TACTICAL'))).toBe(true);
    expect(control.state()).toMatchObject({ skill: 'hard', style: 'tactical' });
    for (let i = 0; i < 5; i++) match.step();
  });

  it('restart clears the scores; end goes to the scoreboard', () => {
    const { match, control, me } = setup('core.deathmatch', 4);
    match.ready(me.slot);
    for (let i = 0; i < 400 && match.phase !== 'playing'; i++) match.step();
    expect(match.phase).toBe('playing');
    me.kills = 5;
    expect(control.apply({ c: 'end' }).notice).toBe('Host ended the match');
    const ev = match.step();
    expect(match.phase).toBe('intermission');
    expect(ev.some((e) => e.e === 'round_end')).toBe(true);
    expect(control.apply({ c: 'end' }).error).toBeTruthy();
    expect(control.apply({ c: 'restart' }).notice).toBe('Host restarted the match');
    expect(me.kills).toBe(0);
    expect(match.phase).not.toBe('intermission');
  });

  it('a map change keeps the host\'s rules and players', () => {
    // (Player caps set for the yard as MapMaker would: its automatic ones hold only 5; playerCaps.test has those.)
    const base = yard();
    const map = { ...base, metadata: { ...base.metadata, playerCaps: { 'core.deathmatch': { recommended: 10, max: 24 }, 'core.tdm': { recommended: 10, max: 24 } } } };
    const ffa = rulesForTravel({ ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 30, botStyle: 'arena', bodySizes: false }, map, 10);
    expect(ffa.fill).toBe(10);
    expect(ffa.rules).toMatchObject({ mode: 'core.deathmatch', scoreLimit: 30, botStyle: 'arena', bodySizes: false });
    const tdm = rulesForTravel({ ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 30 }, map, 10, 'core.tdm');
    expect(tdm.rules.mode).toBe('core.tdm');
    // A new mode: its score and time as suggested for the players (5v5), not its standard ones.
    expect(tdm.rules).toMatchObject({ scoreLimit: suggestedLimits('core.tdm', 10, [5, 5]).scoreLimit, timeLimitSeconds: suggestedLimits('core.tdm', 10, [5, 5]).minutes * 60 });
    expect(tdm.rules.teamSizes).toEqual([5, 5]);
    expect(tdm.fill).toBe(10);
    // A mode the map can't run falls back to the current one.
    expect(rulesForTravel(DEFAULT_RULES['core.tdm'], map, 16, 'core.ctf', 8)).toMatchObject({ fill: 16, rules: { mode: 'core.tdm', teamSizes: [8, 8] } });
  });

  it('a dedicated server keeps the players it was asked for on every map: past the map\'s team sizes, short of them, or none', () => {
    const base = yard();
    const capped = (max: number) => ({ ...base, teamSetup: { sizes: [8, 8] }, metadata: { ...base.metadata, supportedModes: ['core.tdm', 'core.deathmatch'], playerCaps: { 'core.deathmatch': { recommended: 16, max }, 'core.tdm': { recommended: 16, max } } } });
    const big = capped(96);
    const small = capped(12);
    const T = 'core.tdm' as const;
    const D = 'core.deathmatch' as const;
    // The maps' own teams are 8 against 8. The players on each map of a rotation, with the fill and the team size as
    // server.ts hands them on (travelFill, travelTeamSize): the number asked for, before a small map's most cut it.
    const tour = (asked: number, stops: [typeof big, GameMode][], admin?: (c: HostControl) => void) => {
      let rules = rulesForMode(stops[0]![0], stops[0]![1]);
      let fill = asked;
      let left = asked;
      return stops.map(([map], i) => {
        const match = new Match(map, rules, 3);
        const bots = new BotFiller(match);
        const control = new HostControl(match, bots, fill, 'Admin');
        bots.rebalance(fill);
        const there = match.combatants().length;
        if (!i) admin?.(control);
        if (control.fill !== left) asked = control.fill;
        const own = control.fill !== left || asked === left;
        const to = stops[i + 1];
        if (to) ({ rules, fill } = rulesForTravel(control.nextRules(), to[0], asked, to[1], own ? control.state().teamSize : null));
        left = fill;
        match.destroy();
        return there;
      });
    };
    const teams: [typeof big, GameMode][] = [[big, T], [big, T], [big, T]];
    for (const n of [96, 24, 16, 5, 1, 0]) expect(tour(n, teams), `${n} asked for`).toEqual([n, n, n]);
    // A small map plays its most, the next big one what was asked for; other modes too.
    expect(tour(96, [[big, T], [small, T], [big, T]])).toEqual([96, 12, 96]);
    expect(tour(24, [[big, T], [big, D], [big, T]])).toEqual([24, 24, 24]);
    expect(tour(0, [[big, T], [big, D], [big, T]])).toEqual([0, 0, 0]);
    // Sizes the admin sets are the admin's: every team at the largest, as before.
    expect(tour(24, teams.slice(1), (c) => c.apply({ c: 'bots', teamSizes: [10, 8] }))).toEqual([24, 20]);
    expect(tour(96, teams, (c) => c.apply({ c: 'bots', teamSize: 6 }))).toEqual([96, 12, 12]);
    // With no bots the next map has its own teams and limits, not those of one against one.
    expect(rulesForTravel(rulesForMode(big, D), big, 0, T).rules).toMatchObject({ teamSizes: [8, 8], scoreLimit: DEFAULT_RULES[T].scoreLimit, timeLimitSeconds: DEFAULT_RULES[T].timeLimitSeconds });
  });

  it('host commands are checked for shape', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'bots', teamSize: 8, skill: 'hard' } }))).toEqual({ t: 'host', cmd: { c: 'bots', teamSize: 8, skill: 'hard' } });
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'bots', fill: -1 } }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'bots', skill: 'godlike' } }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'map', map: 'diamond_park', mode: 'core.tdm' } }))).toEqual({ t: 'host', cmd: { c: 'map', map: 'diamond_park', mode: 'core.tdm' } });
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'map', map: 'x', mode: 'core.nope' } }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'nuke' } }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'admin', token: 'abc' }))).toEqual({ t: 'admin', token: 'abc' });
    expect(parseClientMessage(JSON.stringify({ t: 'hello', protocol: 3, name: 'A', admin: 'abc' }))).toEqual({ t: 'hello', protocol: 3, name: 'A', admin: 'abc' });
  });

  it("every rule a server's admin changes arrives, and Breakthrough's wait for the next match as the others do", () => {
    const read = (rules: unknown) => parseClientMessage(JSON.stringify({ t: 'host', cmd: { c: 'rules', rules } }));
    // (Required: a rule added to HostRulesPatch and not here doesn't compile; without its line in parseHostCommand it fails here.)
    const all: Required<HostRulesPatch> = { scoreLimit: 30, timeLimitSeconds: 600, friendlyFire: 'half', respawnDelayTicks: 120, mixPickups: true, dropWeapons: false, breakthroughPool: 8, breakthroughSectorSeconds: 300, breakthroughSwap: true, weaponSet: 'military', weather: 'rain', dayCycle: 20 };
    expect(read(all)).toEqual({ t: 'host', cmd: { c: 'rules', rules: all } });
    for (const edge of [{ breakthroughPool: 1 }, { breakthroughPool: BREAKTHROUGH_POOL_MAX }, { breakthroughSectorSeconds: 60 }, { breakthroughSectorSeconds: 1800 }, { breakthroughSwap: false }]) expect(read(edge)).toEqual({ t: 'host', cmd: { c: 'rules', rules: edge } });
    for (const bad of [{ breakthroughPool: 0 }, { breakthroughPool: BREAKTHROUGH_POOL_MAX + 1 }, { breakthroughPool: 2.5 }, { breakthroughPool: '8' }, { breakthroughSectorSeconds: 59 }, { breakthroughSectorSeconds: 1801 }, { breakthroughSwap: 1 }]) expect(read(bad), JSON.stringify(bad)).toBeNull();
    const { match, control } = setup('core.breakthrough', 4);
    const three = { breakthroughPool: 8, breakthroughSectorSeconds: 300, breakthroughSwap: true };
    const msg = read(three);
    if (msg?.t !== 'host' || msg.cmd.c !== 'rules') throw new Error('not a change of rules');
    expect(control.apply(msg.cmd).notice).toContain('changed the rules for the next match');
    expect(control.state().pending).toEqual(three);
    expect(control.nextRules()).toMatchObject(three);
    match.destroy();
  });
});
