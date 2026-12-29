/** Last Man Standing (sim/modes/lastMan.ts; docs/plans/last-man-standing.md): everyone for themselves, one life a round. */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, initPhysics, parseCheckpoint, playableModes, type GameEvent, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { loaded } from './kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const yard = () => {
  const t = [];
  for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) t.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  return loaded(makeMap(t as Any, [[0, 0, 0], [40, 0, 0], [0, 0, 40], [40, 0, 40]]));
};
const RULES: MatchRules = { ...DEFAULT_RULES['core.lastman'], scoreLimit: 2 };
const start = (n: number, rules: Partial<MatchRules> = {}) => {
  const m: Any = new Match(yard(), { ...RULES, ...rules }, 1);
  const who = Array.from({ length: n }, (_, i) => m.addHuman(`p${i}`) as Combatant);
  const log: GameEvent[] = [];
  const run = (ticks: number) => {
    for (let i = 0; i < ticks; i++) log.push(...m.step());
  };
  run(2);
  const kill = (v: Combatant, k: Combatant | null) => m.kill(v, k, 'core.pistol');
  const ends = () => log.filter((e) => e.e === 'round_end') as Any[];
  const wins = () => log.filter((e) => e.e === 'last' && e.a === 'win') as Any[];
  return { m, who, run, kill, log, ends, wins };
};
const BREAK = 4 * TICK_RATE;

describe('Last Man Standing', () => {
  it('is a free-for-all: no teams, everyone hostile', () => {
    const { m, who } = start(3);
    expect(m.teams).toBeNull();
    expect(who.map((c) => c.faction)).toEqual([null, null, null]);
    expect(m.hostile(who[0], who[1])).toBe(true);
  });

  it('one life: the fallen stay out until the round is over, then everybody is back', () => {
    const { who, run, kill, wins, ends, m } = start(3);
    kill(who[1]!, who[0]!);
    run(10 * TICK_RATE);
    expect(who.map((c) => c.alive)).toEqual([true, false, true]);
    kill(who[2]!, who[0]!);
    run(1);
    expect(wins()).toEqual([{ e: 'last', a: 'win', round: 1, s: who[0]!.slot }]);
    expect(ends()).toEqual([]);
    run(BREAK);
    expect(who.map((c) => c.alive)).toEqual([true, true, true]);
    expect(m.mode.round).toBe(2);
  });

  it('rounds won decide, not kills: the second kill does not end a match to 2', () => {
    const { who, run, kill, ends, m } = start(4);
    kill(who[1]!, who[0]!);
    kill(who[2]!, who[0]!);
    run(2);
    expect(m.phase).toBe('playing');
    kill(who[0]!, who[3]!);
    run(BREAK);
    for (const i of [0, 1, 2]) kill(who[i]!, i === 0 ? null : who[0]!);
    run(1);
    expect(ends()).toEqual([{ e: 'round_end', winner: who[3]!.slot }]);
    expect(who[0]!.kills).toBeGreaterThan(who[3]!.kills);
  });

  it('the last two in one tick: nobody has it, and it is played again', () => {
    const { who, run, kill, wins, ends } = start(2, { scoreLimit: 1 });
    kill(who[0]!, who[1]!);
    kill(who[1]!, who[0]!);
    run(1);
    expect(wins()).toEqual([{ e: 'last', a: 'win', round: 1, s: null }]);
    run(BREAK);
    expect(ends()).toEqual([]);
    expect(who.every((c) => c.alive)).toBe(true);
  });

  it('the round’s clock: the most kills in it among the living has it; level, nobody', () => {
    const { who, run, kill, wins, m } = start(5);
    kill(who[1]!, who[0]!);
    kill(who[2]!, who[0]!);
    kill(who[0]!, who[3]!);
    m.mode.roundStart = m.tick - m.mode.roundSeconds() * TICK_RATE;
    run(1);
    // (The one with two is out, so the one with one has it over the one with none.)
    expect(wins()).toEqual([{ e: 'last', a: 'win', round: 1, s: who[3]!.slot, why: 'time' }]);
    run(BREAK);
    m.mode.roundStart = m.tick - m.mode.roundSeconds() * TICK_RATE;
    run(1);
    expect(wins()[1]).toEqual({ e: 'last', a: 'win', round: 2, s: null, why: 'time' });
  });

  it('coming in while a round plays gives nobody a life: a newcomer, and whoever fell, left and comes back', () => {
    const { who, run, kill, m } = start(3);
    const late = m.addHuman('late');
    kill(who[1]!, who[0]!);
    run(1);
    m.spectate(who[1]!.slot);
    run(1);
    const back = m.joinFromSpectating(who[1]!.slot);
    run(5 * TICK_RATE);
    expect(late.alive).toBe(false);
    expect(back.alive).toBe(false);
    kill(who[2]!, who[0]!);
    run(1 + BREAK);
    expect([late.alive, back.alive, who[0]!.alive]).toEqual([true, true, true]);
  });

  it('leaving to watch and coming back keeps the rounds won', () => {
    const { who, run, kill, m } = start(3);
    kill(who[1]!, who[0]!);
    kill(who[2]!, who[0]!);
    run(1 + BREAK);
    m.spectate(who[0]!.slot);
    run(1);
    expect(m.joinFromSpectating(who[0]!.slot).objective).toBe(1);
  });

  it('alone, the fallen come back as ever', () => {
    const { who, run, kill } = start(1);
    kill(who[0]!, null);
    run(5 * TICK_RATE);
    expect(who[0]!.alive).toBe(true);
  });

  it('the match’s time: the round in play is the last, then the most rounds, then the most kills', () => {
    const { who, run, kill, ends, m } = start(3, { scoreLimit: 0 });
    m.phaseEndTick = m.tick + 1;
    run(3 * TICK_RATE);
    expect(ends()).toEqual([]);
    kill(who[1]!, who[2]!);
    kill(who[2]!, null);
    run(2);
    expect(ends()).toEqual([{ e: 'round_end', winner: who[0]!.slot }]);
  });

  it('in the snapshot: the round, the break, how many stand, the clock', () => {
    const { who, run, kill, m } = start(3);
    expect(m.mode.snapshot()).toEqual({ ts: [], lm: [1, 0, 3], rs: m.mode.roundSeconds() });
    kill(who[1]!, who[0]!);
    kill(who[2]!, who[0]!);
    run(1);
    expect(m.mode.snapshot()).toEqual({ ts: [], lm: [1, 3, 1] });
  });

  it('a big match’s bots waiting for their first turn to spawn are in the round', () => {
    const m: Any = new Match(yard(), { ...RULES }, 1);
    for (let i = 0; i < 24; i++) m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
    const log = [];
    for (let i = 0; i < 30; i++) log.push(...m.step());
    expect(log.filter((e: Any) => e.e === 'last')).toEqual([]);
    expect(m.mode.round).toBe(1);
  });

  it('a change of host: whoever is out stays out, the round goes on with its kills and its clock', () => {
    const a = start(4);
    a.kill(a.who[1]!, a.who[0]!);
    a.run(40 * TICK_RATE);
    a.who[2]!.objective = 1;
    const slots = a.m.combatants().map((c: Combatant) => c.slot);
    const cp = parseCheckpoint({
      v: 1, map: 'x', rules: a.m.rules, phase: 'playing', timeLeft: a.m.timeLeftSeconds(), fill: 4, skill: 'normal',
      players: a.m.checkpointPlayers((s: number) => `h:${String(s).padStart(64, '0')}`, a.who[0]!.slot),
      ls: a.m.mode.lsState((s: number) => slots.indexOf(s)),
    })!;
    expect(cp.ls).toMatchObject({ r: 1, k: [[0, 1]], o: [1] });
    const b: Any = new Match(yard(), a.m.rules, 1);
    const placed = new Map<number, Combatant>();
    new BotFiller(b).restore(cp, 4, { name: 'p0' }, placed);
    b.resume(cp.phase, cp.timeLeft);
    // (Two ticks: those who haven't come yet are played by bots meanwhile, which fight.)
    for (let i = 0; i < 2; i++) b.step();
    expect([0, 1, 2, 3].map((i) => placed.get(i)!.alive)).toEqual([true, false, true, true]);
    expect(placed.get(1)!.respawnTick).toBe(Infinity);
    expect(placed.get(2)!.objective).toBe(1);
    expect(b.mode.snapshot().rs).toBeLessThanOrEqual(b.mode.roundSeconds() - 39);
    b.mode.roundStart = b.tick - b.mode.roundSeconds() * TICK_RATE;
    const win = b.step().find((e: Any) => e.e === 'last');
    expect(win).toMatchObject({ a: 'win', s: placed.get(0)!.slot, why: 'time' });
  });

  it('is offered in the menus where Deathmatch is', () => {
    expect(playableModes(yard())).toContain('core.lastman');
  });
});
