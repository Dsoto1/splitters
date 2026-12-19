import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, type GameEvent, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, TEAM_LOCK_SECONDS, initNavigation, type Combatant } from '../src/match.ts';
import { parseCheckpoint } from '../src/net/handoff.ts';
import { makeMap } from './helpers.ts';

/**
 * Match integrity (GPT audit, docs/audits/gpt/HUD.md HU01, HU07, HU08): roster changes (a team switch, spectating and
 * coming back, a restart) never move earned points between teams, and late voluntary switches can't decide a match.
 * These are the audit's reproductions on the real Match, with scripted kills and ticks.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]);
};

const run = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};

type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void; phaseEndTick: number };
const inner = (m: Match) => m as unknown as Inner;

/** `killer` downs `victim` `n` times (a scoring kill each time); a victim already down stands up first (a death counts once). */
const kills = (m: Match, killer: Combatant, victim: Combatant, n: number) => {
  for (let i = 0; i < n; i++) {
    if (!victim.alive) Object.assign(victim, { alive: true, health: victim.maxHealth });
    inner(m).kill(victim, killer, 'core.rifle');
  }
};

/** Down for a respawn at `at` (default now), as a death would leave them, without counting one. */
const down = (m: Match, c: Combatant, at = m.tick) => {
  c.alive = false;
  c.respawnTick = at;
};

const scores = (m: Match) => {
  const s = m.teamScores();
  return m.teams!.map((t) => s.get(t.id) ?? 0);
};
const roundEnd = (evs: GameEvent[]) => evs.find((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');
const msgs = (evs: GameEvent[], slot: number) => evs.flatMap((e) => (e.e === 'msg' && e.s === slot ? [e.text] : []));
const sizes = (m: Match) => m.teams!.map((t) => m.combatants().filter((c) => c.faction === t.id).length);

/**
 * HU01/HU07's table: two teams of three, slots alternating A and B; slots 0-4 people, slot 5 the only bot (on B).
 * Kills 5, 2, 1, 2, 0, 0 (A 6, B 4).
 */
function six(rules: Partial<MatchRules> = {}) {
  const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3], ...rules }, 3);
  const [A, B] = m.teams!.map((t) => t.id) as [string, string];
  const p = [0, 1, 2, 3, 4].map((i) => m.addHuman(`P${i}`, undefined, i % 2 ? B : A)!);
  const filler = new BotFiller(m);
  filler.rebalance(6);
  const bot = m.slots[5]!;
  expect(bot.kind).toBe('bot');
  expect(bot.faction).toBe(B);
  expect(p.map((c) => c.slot)).toEqual([0, 1, 2, 3, 4]);
  return { m, A, B, p, bot, filler };
}

function sixScored(rules: Partial<MatchRules> = {}) {
  const r = six(rules);
  const { m, p } = r;
  kills(m, p[0]!, p[1]!, 5);
  kills(m, p[1]!, p[0]!, 2);
  kills(m, p[2]!, p[3]!, 1);
  kills(m, p[3]!, p[2]!, 2);
  expect(scores(m)).toEqual([6, 4]);
  return r;
}

describe('HU01: a team switch, then a restart', () => {
  it('keeps earned points on the earning team and restarts at 0-0 (a scoreless restart is a draw)', () => {
    const { m, A, B, p, bot } = sixScored();
    expect(m.switchTeam(0, 1)).toBe(true);
    down(m, p[0]!);
    down(m, bot);
    run(m, 2);
    expect([p[0]!.faction, bot.faction]).toEqual([B, A]);
    // The switch moves nobody's points: A keeps the five slot 0 made for it.
    expect(scores(m)).toEqual([6, 4]);
    // Slot 0's next kill is B's.
    kills(m, p[0]!, p[2]!, 1);
    expect(scores(m)).toEqual([6, 5]);
    m.endMatch();
    expect(roundEnd(run(m, 1))?.team).toBe(A);
    m.restartMatch();
    expect(scores(m)).toEqual([0, 0]);
    m.endMatch();
    const end = roundEnd(run(m, 1));
    expect(end?.team).toBeNull();
  });

  it('control: no switch, the restart is 0-0 and a draw', () => {
    const { m } = sixScored();
    m.endMatch();
    run(m, 1);
    m.restartMatch();
    expect(scores(m)).toEqual([0, 0]);
    m.endMatch();
    expect(roundEnd(run(m, 1))?.team).toBeNull();
  });
});

describe('HU07: late switches and round boundaries', () => {
  it('refuses a switch with a second left (and with the other team on 39 of 40)', () => {
    for (const late of [4, 39]) {
      const { m, p } = six();
      kills(m, p[0]!, p[1]!, 5);
      kills(m, p[1]!, p[0]!, late);
      // One second of the ten minutes left.
      m.tick = inner(m).phaseEndTick - TICK_RATE;
      expect(m.switchTeam(0, 1), `B on ${late}`).toBe(false);
      expect(msgs(run(m, 1), 0).join()).toMatch(/Teams are locked for this match/);
      expect(m.pendingTeam(0)).toBe(-1);
    }
  });

  it("a switch asked early and still waiting never applies at the last tick's spawns before the winner", () => {
    const { m, A, p, bot } = six();
    kills(m, p[0]!, p[1]!, 5);
    kills(m, p[1]!, p[0]!, 4);
    m.tick = 60 * TICK_RATE;
    expect(m.switchTeam(0, 1)).toBe(true);
    const end = inner(m).phaseEndTick;
    // Scripted: both movers die late and are due back on the final tick.
    m.tick = end - 150;
    down(m, p[0]!, end);
    down(m, bot, end);
    const evs = run(m, 150);
    const over = roundEnd(evs);
    expect(over).toBeTruthy();
    expect(p[0]!.faction).toBe(A);
    expect(m.pendingTeam(0)).toBe(-1);
    expect(msgs(evs, 0).join()).toMatch(/Teams are locked for this match/);
  });

  it('a switch still waiting when the match ends does not move the player in the next match', () => {
    const { m, A, B, p, bot } = six();
    m.tick = 60 * TICK_RATE;
    expect(m.switchTeam(0, 1)).toBe(true);
    m.endMatch();
    run(m, 1);
    expect(m.pendingTeam(0)).toBe(-1);
    m.restartMatch();
    run(m, 3);
    expect(p[0]!.faction).toBe(A);
    expect(bot.faction).toBe(B);
    expect(sizes(m)).toEqual([3, 3]);
  });

  it('cancelling after the balancing bot respawned leaves the teams 3v3 (the bot never moved alone)', () => {
    const { m, B, p, bot } = six();
    expect(m.switchTeam(0, 1)).toBe(true);
    down(m, bot);
    run(m, 2);
    expect(bot.faction).toBe(B);
    expect(m.switchTeam(0)).toBe(false);
    expect(m.pendingTeam(0)).toBe(-1);
    down(m, p[0]!);
    run(m, 2);
    expect(sizes(m)).toEqual([3, 3]);
  });
});

describe('HU08: spectating and coming back', () => {
  /** 32 v 32: two people (A's in slot 0, B's in slot 1) and 62 bots; A 6, B 7. */
  function big() {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [32, 32] }, 3);
    const filler = new BotFiller(m);
    const h0 = filler.join('H0', undefined, 64)!;
    const h1 = filler.join('H1', undefined, 64)!;
    const [A, B] = m.teams!.map((t) => t.id) as [string, string];
    expect([h0.faction, h1.faction]).toEqual([A, B]);
    expect(sizes(m)).toEqual([32, 32]);
    const botOn = (t: string) => m.combatants().find((c) => c.kind === 'bot' && c.faction === t)!;
    kills(m, h0, botOn(B), 6);
    kills(m, h1, botOn(A), 7);
    expect(scores(m)).toEqual([6, 7]);
    return { m, filler, h0, h1, A, B };
  }

  it("B's scorer watches and comes back: B keeps its 7, the scorer is back on B, B wins", () => {
    const { m, filler, h1, B } = big();
    const slot = h1.slot;
    expect(filler.spectate(slot, 64)).toBe(true);
    expect(scores(m)).toEqual([6, 7]);
    expect(sizes(m)).toEqual([32, 32]);
    const back = filler.rejoin(slot, 64)!;
    expect(back.faction).toBe(B);
    expect(back.kills).toBe(7);
    expect(sizes(m)).toEqual([32, 32]);
    expect(scores(m)).toEqual([6, 7]);
    m.endMatch();
    expect(roundEnd(run(m, 1))?.team).toBe(B);
  });

  it("B's scorer stays out: B still keeps its 7 and wins", () => {
    const { m, filler, h1, B } = big();
    filler.spectate(h1.slot, 64);
    m.endMatch();
    expect(scores(m)).toEqual([6, 7]);
    expect(roundEnd(run(m, 1))?.team).toBe(B);
  });

  it('after a completed switch, watching and coming back counts nothing twice', () => {
    const { m, filler, h1, A, B } = big();
    expect(m.switchTeam(h1.slot, 0)).toBe(true);
    const bot = m.combatants().find((c) => c.kind === 'bot' && c.faction === A && m.pendingTeam(c.slot) === -1 && c !== h1)!;
    down(m, h1);
    for (const c of m.combatants()) if (c.kind === 'bot' && c.faction === A) down(m, c);
    void bot;
    run(m, 2);
    expect(h1.faction).toBe(A);
    expect(sizes(m)).toEqual([32, 32]);
    expect(scores(m)).toEqual([6, 7]);
    filler.spectate(h1.slot, 64);
    const back = filler.rejoin(h1.slot, 64)!;
    expect(back.faction).toBe(A);
    expect(scores(m)).toEqual([6, 7]);
    m.endMatch();
    expect(roundEnd(run(m, 1))?.team).toBe(B);
  });
});

describe('the team lock', () => {
  /** Whether a switch request is taken with live play at `t` ticks (a fresh match per call: the lock never reopens). */
  const takenAt = (rules: Partial<MatchRules>, t: number, score = 0) => {
    const { m, p } = six(rules);
    if (score) kills(m, p[1]!, p[0]!, score);
    m.tick = t;
    return m.switchTeam(0, 1);
  };
  const cap = TEAM_LOCK_SECONDS * TICK_RATE;

  it('closes at 2 minutes of live play (10 min match): open one tick before, locked at and after', () => {
    expect(takenAt({}, cap - 1)).toBe(true);
    expect(takenAt({}, cap)).toBe(false);
    expect(takenAt({}, cap + 1)).toBe(false);
  });

  it('closes at 25% of a shorter time limit (6 min 40 s: 100 s)', () => {
    const r = { timeLimitSeconds: 400 };
    expect(takenAt(r, 100 * TICK_RATE - 1)).toBe(true);
    expect(takenAt(r, 100 * TICK_RATE)).toBe(false);
    expect(takenAt(r, 100 * TICK_RATE + 1)).toBe(false);
  });

  it('closes when any team reaches 25% of the score limit, fractions compared before rounding', () => {
    expect(takenAt({ scoreLimit: 40 }, 60, 9)).toBe(true);
    expect(takenAt({ scoreLimit: 40 }, 60, 10)).toBe(false);
    expect(takenAt({ scoreLimit: 40 }, 60, 11)).toBe(false);
    // 41 * 0.25 = 10.25: 10 is under it.
    expect(takenAt({ scoreLimit: 41 }, 60, 10)).toBe(true);
    expect(takenAt({ scoreLimit: 41 }, 60, 11)).toBe(false);
  });

  it('with no limits the two-minute cap still applies; limits that are off are ignored', () => {
    const r = { scoreLimit: 0, timeLimitSeconds: 0 };
    expect(takenAt(r, 60, 30)).toBe(true);
    expect(takenAt(r, cap - 1)).toBe(true);
    expect(takenAt(r, cap)).toBe(false);
  });

  it('never reopens in the match (the score dropping, a late join); a restart opens it again', () => {
    const { m, p, filler } = six({ scoreLimit: 40 });
    kills(m, p[1]!, p[0]!, 10);
    expect(m.teamsLocked()).toBe(true);
    // (Scores can't drop in Team Deathmatch; even a cleared ledger leaves the lock where it is.)
    (m as unknown as { teamPoints: Map<string, number> }).teamPoints.clear();
    filler.join('Late', undefined, 7);
    expect(m.teamsLocked()).toBe(true);
    expect(m.switchTeam(0, 1)).toBe(false);
    m.endMatch();
    run(m, 1);
    m.restartMatch();
    expect(m.teamsLocked()).toBe(false);
    expect(m.switchTeam(0, 1)).toBe(true);
  });

  it('the snapshot says so (tw.tl) and carries the ledger (tw.ts)', () => {
    const { m } = sixScored();
    expect(m.snapshot([]).tw).toEqual({ ts: [6, 4] });
    m.tick = cap;
    run(m, 1);
    expect(m.snapshot([]).tw).toEqual({ tl: 1, ts: [6, 4] });
  });

  describe('a switch waiting at the lock expires, in either spawn order', () => {
    it('the bot respawns first: nobody moves', () => {
      const { m, A, B, p, bot } = six();
      m.tick = 60 * TICK_RATE;
      expect(m.switchTeam(0, 1)).toBe(true);
      down(m, bot);
      run(m, 2);
      expect(bot.faction).toBe(B);
      m.tick = cap - 1;
      const evs = run(m, 1);
      expect(m.teamsLocked()).toBe(true);
      expect(msgs(evs, 0).join()).toMatch(/your switch was called off/);
      down(m, p[0]!);
      run(m, 2);
      expect([p[0]!.faction, bot.faction]).toEqual([A, B]);
      expect(sizes(m)).toEqual([3, 3]);
      expect(m.privateState(0)!.tm).toBeUndefined();
    });

    it('the player is due on the lock tick: the lock comes first, nobody moves', () => {
      const { m, A, B, p, bot } = six();
      m.tick = 60 * TICK_RATE;
      expect(m.switchTeam(0, 1)).toBe(true);
      down(m, p[0]!, cap);
      down(m, bot, cap);
      m.tick = cap - 2;
      run(m, 4);
      expect([p[0]!.faction, bot.faction]).toEqual([A, B]);
    });

    it('the player respawns one tick before the lock: the player and the bot move together', () => {
      const { m, A, B, p, bot } = six();
      m.tick = 60 * TICK_RATE;
      expect(m.switchTeam(0, 1)).toBe(true);
      down(m, p[0]!, cap - 1);
      m.tick = cap - 3;
      run(m, 1);
      expect(bot.alive).toBe(true);
      expect([p[0]!.faction, bot.faction]).toEqual([A, B]);
      run(m, 1);
      // Both at once; the bot (alive in the fight) went to its new side's spawn, no death counted.
      expect([p[0]!.faction, bot.faction]).toEqual([B, A]);
      expect(bot.alive).toBe(true);
      expect(bot.deaths).toBe(0);
      expect(sizes(m)).toEqual([3, 3]);
    });
  });

  it('a request is refused once locked and between matches; cancelling still works before', () => {
    const { m, p } = six();
    expect(m.switchTeam(0, 1)).toBe(true);
    expect(m.switchTeam(0, -1)).toBe(false);
    expect(m.pendingTeam(0)).toBe(-1);
    m.endMatch();
    expect(m.switchTeam(2, 1)).toBe(false);
    expect(msgs(run(m, 1), 2).join()).toMatch(/Teams are locked for this match/);
    void p;
  });

  it('round modes lock as the first round goes live; a switch in the countdown is made at once', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.elim'], teamSizes: [3, 3] }, 3, { startGate: true });
    const [A, B] = m.teams!.map((t) => t.id) as [string, string];
    const p = [0, 1, 2, 3, 4].map((i) => m.addHuman(`P${i}`, undefined, i % 2 ? B : A)!);
    new BotFiller(m).rebalance(6);
    const bot = m.slots[5]!;
    for (const c of p) m.ready(c.slot);
    run(m, 2);
    expect(m.phase).toBe('countdown');
    expect(m.teamsLocked()).toBe(false);
    expect(m.switchTeam(0, 1)).toBe(true);
    expect([p[0]!.faction, bot.faction]).toEqual([B, A]);
    expect(p[0]!.alive).toBe(true);
    expect(sizes(m)).toEqual([3, 3]);
    while (m.phase !== 'playing') run(m, 1);
    expect(m.teamsLocked()).toBe(true);
    m.tick += TEAM_LOCK_SECONDS * TICK_RATE;
    expect(m.switchTeam(2, 1)).toBe(false);
  });

  it('a host handoff keeps the ledger and the lock (and an old checkpoint without them still adds up kills)', () => {
    const { m, A, B } = sixScored();
    const m2 = new Match(yard(), m.rules, 4);
    m2.resume('playing', 300, [[A, 6], [B, 4]], undefined, true);
    expect(scores(m2)).toEqual([6, 4]);
    expect(m2.teamsLocked()).toBe(true);
    const cp = parseCheckpoint({ v: 1, map: 'test_map', rules: m.rules, phase: 'playing', timeLeft: 300, fill: 6, skill: 'normal', players: [], teams: [[A, 6], [B, 4]], tl: 1 });
    expect(cp?.tl).toBe(1);
    expect(cp?.teams).toEqual([[A, 6], [B, 4]]);
    // Resumed with 300 s of 600 left: five minutes are gone, so the lock holds even from a host without `tl`.
    const m3 = new Match(yard(), m.rules, 4);
    m3.resume('playing', 300, [[A, 6], [B, 4]]);
    expect(m3.teamsLocked()).toBe(true);
  });
});

describe('coming back keeps your side', () => {
  it("A's player watching and coming back: back on A, the scores as they were (two people, either side)", () => {
    const { m, A, B, p, filler } = sixScored();
    filler.spectate(0, 6);
    filler.spectate(1, 6);
    expect(scores(m)).toEqual([6, 4]);
    const a = filler.rejoin(0, 6)!;
    const b = filler.rejoin(1, 6)!;
    expect([a.faction, b.faction]).toEqual([A, B]);
    expect([a.kills, b.kills]).toEqual([5, 2]);
    expect(sizes(m)).toEqual([3, 3]);
    expect(scores(m)).toEqual([6, 4]);
  });

  it('a team full of people keeps a returning spectator watching until a place opens', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }, 3);
    const [A, B] = m.teams!.map((t) => t.id) as [string, string];
    const filler = new BotFiller(m);
    const p = [A, B, A, B].map((t, i) => m.addHuman(`P${i}`, undefined, t)!);
    // (All people, no bot fill: the place they left stays open until someone takes it.)
    filler.spectate(p[0]!.slot, 0);
    const late = m.addHuman('Late', undefined, A)!;
    expect(late.faction).toBe(A);
    expect(filler.rejoin(p[0]!.slot, 0)).toBeNull();
    expect(msgs(run(m, 1), p[0]!.slot).join()).toMatch(/is full: you can join when a place opens/);
    expect(m.isSpectator(p[0]!.slot)).toBe(true);
    filler.leave(late.slot, 0);
    expect(filler.rejoin(p[0]!.slot, 0)?.faction).toBe(A);
    void B;
  });

  it('a spectator from an earlier match joins the next one by the rules, with no old score', () => {
    const { m, filler } = sixScored();
    filler.spectate(1, 6);
    m.endMatch();
    run(m, 1);
    m.restartMatch();
    const back = filler.rejoin(1, 6)!;
    expect(back.kills).toBe(0);
    expect(scores(m)).toEqual([0, 0]);
  });

  it('a dropped player whose held place ran out rejoins their old team in that match, with no old kills', () => {
    const { m, B, p, filler } = sixScored();
    const before = scores(m);
    filler.hold(1, 'dropped', 'pk:abc', 6, 1);
    run(m, TICK_RATE + 1);
    filler.watch(6, new Set());
    expect(m.slots[1]?.away).toBeUndefined();
    // Two people join; the one with the key goes back to B.
    const back = filler.join('P1', undefined, 6, undefined, ['pk:abc'])!;
    expect(back.faction).toBe(B);
    expect(back.kills).toBe(0);
    expect(scores(m)).toEqual(before);
    void p;
  });
});

describe('mode-directed sides still work', () => {
  it('new players are still assigned by balance, and the bot fill still evens the teams', () => {
    const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3] }, 3);
    const filler = new BotFiller(m);
    const a = filler.join('A', undefined, 6)!;
    const b = filler.join('B', undefined, 6)!;
    expect(a.faction).not.toBe(b.faction);
    expect(sizes(m)).toEqual([3, 3]);
  });
});
