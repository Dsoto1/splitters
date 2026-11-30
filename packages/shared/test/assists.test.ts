import { beforeAll, describe, expect, it } from 'vitest';
import {
  ASSIST_SECONDS,
  AssistTracker,
  CORE_BOT_PROFILES,
  DEFAULT_RULES,
  SQUAD_POINTS,
  TICK_RATE,
  addMatch,
  cleanSummary,
  emptyCareer,
  initPhysics,
  matchProblem,
  matchRankPoints,
  readCareer,
  type GameEvent,
  type MatchRules,
  type MatchSummary,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/** Assists in every mode (docs/GAME_MODES.md, "Assists"): Fireteams' tracking, the player's own score only. */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const T = TICK_RATE;
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 10; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [70, 0, 4], [10, 0, 10], [60, 0, 10], [4, 0, 16], [66, 0, 16]]);
};
type Kill = (v: Combatant, k: Combatant | null, w: string) => void;
type Damage = (v: Combatant, amount: number, a: Combatant | null, w: string) => void;

/** A match of `bots` bots that hold still (only the test's hits count), playing, with its private kill and damage. */
function playing(rules: MatchRules, bots: number, seed = 7) {
  const match = new Match(yard(), rules, seed);
  for (let i = 0; i < bots; i++) match.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!);
  for (const c of match.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: c.yaw, pitch: 0, buttons: 0 });
  for (let i = 0; i < T * 10 && match.phase !== 'playing'; i++) match.step();
  match.step();
  const events: GameEvent[] = [];
  const pending = (match as unknown as { pendingEvents: GameEvent[] }).pendingEvents;
  const kill: Kill = (v, k, w) => {
    (match as unknown as { kill: Kill }).kill.call(match, v, k, w);
    events.push(...pending.filter((e) => e.e === 'kill'));
  };
  const damage = (match as unknown as { damage: Damage }).damage.bind(match);
  return { match, kill, damage, events, lastKill: () => events.filter((e): e is Extract<GameEvent, { e: 'kill' }> => e.e === 'kill').at(-1)! };
}

describe('AssistTracker', () => {
  it('names everyone but the killer who hurt the victim in the last ASSIST_SECONDS, latest hit first', () => {
    const t = new AssistTracker();
    t.hurt(1, 20, 0);
    t.hurt(2, 20, 5 * T);
    t.hurt(4, 20, 8 * T);
    t.hurt(3, 20, 9 * T);
    t.hurt(5, 21, 9 * T);
    expect(t.take(3, 20, (ASSIST_SECONDS + 1) * T, T)).toEqual([4, 2]);
    // The victim's hits are forgotten with the kill.
    expect(t.take(3, 20, 12 * T, T)).toEqual([]);
    // A kill nobody scores (a fall, a team kill, an NPC's) names nobody, and forgets the hits.
    t.hurt(1, 22, 0);
    expect(t.take(null, 22, T, T)).toEqual([]);
    expect(t.take(1, 22, T, T)).toEqual([]);
    // Someone who left earns nothing.
    t.leave(5);
    expect(t.take(9, 21, 10 * T, T)).toEqual([]);
  });
});

describe('assists in every mode', () => {
  it('Deathmatch: the assister gets an assist (snapshot, kill event, rank points); the killer the kill', () => {
    const { match, kill, damage, lastKill } = playing({ ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const [a, b, c] = match.combatants();
    damage(c!, 10, a!, 'core.rifle');
    kill(c!, b!, 'core.rifle');
    expect(b!.kills).toBe(1);
    expect(a!.assists).toBe(1);
    expect(b!.assists).toBe(0);
    expect(lastKill().as).toEqual([a!.slot]);
    const score = match.scores();
    expect(score.find((e) => e.s === a!.slot)).toMatchObject({ k: 0, a: 1 });
    expect(score.find((e) => e.s === b!.slot)?.a).toBeUndefined();
    expect(matchRankPoints(score.find((e) => e.s === a!.slot)!)).toBe(5);
    // A self-inflicted death (a fall) gives nobody an assist.
    damage(b!, 10, a!, 'core.rifle');
    kill(b!, null, 'fall');
    expect(a!.assists).toBe(1);
    expect(lastKill().as).toBeUndefined();
    // Hits older than ASSIST_SECONDS don't count.
    (match as unknown as { spawn: (c: Combatant) => void }).spawn(c!);
    damage(c!, 10, a!, 'core.rifle');
    for (let i = 0; i < (ASSIST_SECONDS + 1) * T; i++) match.step();
    kill(c!, b!, 'core.rifle');
    expect(a!.assists).toBe(1);
  });

  it('Team Deathmatch: assists are the player’s own; the team score stays kills; a team kill gives none', () => {
    const { match, kill, damage, lastKill } = playing({ ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3], scoreLimit: 0, timeLimitSeconds: 0, friendlyFire: 'on' }, 6);
    const red = match.combatants().filter((c) => c.faction === match.combatants()[0]!.faction);
    const blue = match.combatants().filter((c) => c.faction !== red[0]!.faction);
    const before = new Map(match.teamScores());
    damage(blue[0]!, 10, red[1]!, 'core.rifle');
    kill(blue[0]!, red[0]!, 'core.rifle');
    expect(red[1]!.assists).toBe(1);
    const after = match.teamScores();
    expect(after.get(red[0]!.faction!)).toBe((before.get(red[0]!.faction!) ?? 0) + 1);
    expect(after.get(blue[0]!.faction!)).toBe(before.get(blue[0]!.faction!) ?? 0);
    // A teammate's hit on a teammate never counts; a team kill names no assister.
    damage(red[2]!, 10, blue[1]!, 'core.rifle');
    kill(red[2]!, red[0]!, 'core.rifle');
    expect(lastKill().tk).toBe(1);
    expect(lastKill().as).toBeUndefined();
    expect(blue[1]!.assists).toBe(0);
  });

  it('Fireteams: the same assists feed the squad points (5) and the player’s own count', () => {
    const { match, kill, damage } = playing({ ...DEFAULT_RULES['core.tdm'], teamSizes: [4, 4], fireteams: 4, scoreLimit: 0, timeLimitSeconds: 0 }, 8);
    const ft = match.fireteams!;
    ft.scores.reset();
    const me = match.combatants()[0]!;
    const foe = match.combatants().find((c) => c.faction !== me.faction)!;
    const mate = match.combatants().find((c) => c !== me && c.faction === me.faction)!;
    damage(foe, 10, mate, 'core.rifle');
    kill(foe, me, 'core.rifle');
    expect(mate.assists).toBe(1);
    expect(ft.scores.player(mate.slot)).toMatchObject({ assists: 1, points: SQUAD_POINTS.assist });
    expect(match.scores().find((e) => e.s === mate.slot)).toMatchObject({ a: 1, p: SQUAD_POINTS.assist });
  });

  it('carried by the checkpoint, a spectator’s seat and a chain; cleared with the round', () => {
    const { match, kill, damage } = playing({ ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const [a, b, c] = match.combatants();
    damage(c!, 10, a!, 'core.rifle');
    kill(c!, b!, 'core.rifle');
    const cp = match.checkpointPlayers(() => null, null);
    expect(cp.find((p) => p.name === a!.name)?.a).toBe(1);
    expect(cp.find((p) => p.name === b!.name)?.a).toBeUndefined();
    expect(match.carryOf(a!).assists).toBe(1);
    match.restoreCombatant(b!, { ...cp.find((p) => p.name === a!.name)!, team: null });
    expect(b!.assists).toBe(1);
    match.restartMatch();
    expect(match.combatants().every((x) => x.assists === 0)).toBe(true);
  });
});

describe('assists in the career', () => {
  const base: MatchSummary = { mode: 'core.deathmatch', result: 'win', kills: 3, deaths: 1, shots: 10, hits: 5, headshots: 0, bestStreak: 2, seconds: 120, weaponKills: {} };
  it('a summary may carry assists (checked, kept), and the career sums them', () => {
    expect(matchProblem({ ...base, assists: 4 })).toBeNull();
    expect(matchProblem({ ...base, assists: -1 })).toBe('assists out of range');
    expect(cleanSummary({ ...base, assists: 4 }).assists).toBe(4);
    expect(cleanSummary(base).assists).toBeUndefined();
    const c = addMatch(addMatch(emptyCareer(), { ...base, assists: 4 }), { ...base, assists: 2 });
    expect(c.assists).toBe(6);
    expect(readCareer(c)?.assists).toBe(6);
    expect(addMatch(emptyCareer(), base).assists).toBeUndefined();
  });
  it('rank points: an assist is 5', () => {
    expect(matchRankPoints({ k: 2, a: 3, o: 1 })).toBe(2 * 10 + 3 * 5 + 30);
    // Fireteams' points (which already count assists) where higher.
    expect(matchRankPoints({ k: 1, a: 1, p: 40 })).toBe(40);
  });
});
