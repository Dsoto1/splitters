import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BOT_DIFFICULTIES, BT_ROUND_DEFENDERS, BT_ROUND_PLAYING, DEFAULT_CTF_RULES, DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, handoffKey, initPhysics, parseCheckpoint, SnapshotStream, type Faction, type GameEvent, type MapDocument, type MatchCheckpoint } from '@tiletrigger/shared';
import { BotFiller, CTF_OVERTIME_TEXT, Match, initNavigation, type BreakthroughMode, type Combatant, type CtfMode } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost, restoreCheckpoint, type MatchHostSink } from '../src/game/matchHost.ts';

/**
 * Host continuity (GPT audit, docs/audits/gpt/HOST-CONTINUITY.md HC01, HC02, HC04): a match handed on to a successor
 * carries on as it would have with the old host. The old host's real checkpoint (MatchHost.checkpoint), through JSON
 * and the successor's parser (parseCheckpoint), restored on a fresh Match as the host restores one (restoreCheckpoint),
 * then both matches play on through the same real events and must agree on the score and the winner.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const SEED = 5;

const run = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const roundEnd = (evs: GameEvent[]) => evs.filter((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');
type Inner = { kill(v: Combatant, k: Combatant | null, w: string): void };
/** The match's own kill; a victim already down stands up first (a death counts once, so a body can't be killed again). */
const kill = (m: Match, victim: Combatant, killer: Combatant | null) => {
  if (!victim.alive) Object.assign(victim, { alive: true, health: victim.maxHealth });
  (m as unknown as Inner).kill(victim, killer, 'core.rifle');
};
const scores = (m: Match) => {
  const s = m.teamScores();
  return m.teams!.map((t) => s.get(t.id) ?? 0);
};

const sink: MatchHostSink = { local: () => undefined, send: () => undefined } as unknown as MatchHostSink;

/**
 * The old host as it stands: a MatchHost around `m` (the first person its own player), the other people as friends
 * with browser keys (pk:<name>). Returns the checkpoint it would send `successor`, as the successor parses it.
 */
function checkpointOf(map: MapDocument, m: Match, filler: BotFiller, fill: number, successor: number): MatchCheckpoint {
  const people = m.combatants().filter((c) => c.kind === 'human');
  const host = new MatchHost(map, { name: people[0]!.name, botFill: fill, difficulty: 'normal', selfKey: `pk:${people[0]!.name}` } as ConstructorParameters<typeof MatchHost>[1], sink);
  const remotes = new Map(people.slice(1).map((c, i) => [i + 1, { id: i + 1, slot: c.slot, early: null, pk: c.name }]));
  Object.assign(host as unknown as Record<string, unknown>, { match: m, control: { fill }, bots: filler, me: people[0], remotes });
  const cp = host.checkpoint(successor);
  expect(cp).not.toBeNull();
  const parsed = parseCheckpoint(JSON.stringify(cp));
  expect(parsed).not.toBeNull();
  return parsed!;
}

/**
 * The successor's match from a checkpoint, `age` seconds old: the clock moved on as the page does (main.ts takeOver),
 * restored as MatchHost.start restores, and everyone else back in their place by their key (their reconnection).
 */
function successorOf(map: MapDocument, cp: MatchCheckpoint, age = 0): { m: Match; bySlot: (slotWas: number, was: Match) => Combatant } {
  const restore: MatchCheckpoint = { ...cp, timeLeft: cp.timeLeft > 0 ? Math.max(1, Math.round(cp.timeLeft - age)) : 0 };
  const m = new Match(map, restore.rules, SEED, { startGate: true });
  const bots = new BotFiller(m, BOT_DIFFICULTIES[restore.skill]);
  const placed = new Map<number, Combatant>();
  const me = restore.players.find((p) => p.succ === 1)!;
  restoreCheckpoint(m, bots, restore, restore.fill, { name: me.name, look: me.look }, placed);
  for (const p of restore.players) if (p.key && !p.succ) expect(bots.reclaim(p.key, p.name)).not.toBeNull();
  // The same person in both matches, by name.
  const bySlot = (slotWas: number, was: Match) => m.combatants().find((c) => c.name === was.slots[slotWas]!.name)!;
  return { m, bySlot };
}

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]);
};

describe('HC02: Team Deathmatch points survive a handoff after a team switch', () => {
  /** Embers, Tide, Embers with 1, 6 and 6 points; the third moves to Tide (an accepted switch, a respawn) before the lock. */
  function switched() {
    const map = yard();
    const m = new Match(map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }, SEED);
    const [E, T] = m.teams!.map((t) => t.id) as [string, string];
    const a = m.addHuman('Ann', undefined, E)!;
    const b = m.addHuman('Ben', undefined, T)!;
    const c = m.addHuman('Cid', undefined, E)!;
    const filler = new BotFiller(m);
    run(m, 1);
    for (let i = 0; i < 1; i++) kill(m, b, a);
    for (let i = 0; i < 6; i++) kill(m, c, b);
    for (let i = 0; i < 6; i++) kill(m, b, c);
    expect(scores(m)).toEqual([7, 6]);
    expect(m.switchTeam(c.slot, 1)).toBe(true);
    c.alive = false;
    c.respawnTick = m.tick;
    run(m, 2);
    expect(c.faction).toBe(T);
    expect(scores(m)).toEqual([7, 6]);
    return { map, m, a, b, c, filler, E, T };
  }

  it('the successor has 7-6 too, and both end on the same totals and winner after the same kills', () => {
    const { map, m, a, b, c, filler } = switched();
    const cp = checkpointOf(map, m, filler, 3, b.slot);
    expect(cp.phase).toBe('playing');
    const next = successorOf(map, cp);
    expect(scores(next.m)).toEqual([7, 6]);
    expect([...next.m.combatants()].map((x) => [x.name, x.faction, x.kills])).toEqual([...m.combatants()].map((x) => [x.name, x.faction, x.kills]));
    // The same real kills on both: Cid (now Tide) downs Ann twice, Ann downs Ben once.
    for (const [mm, who] of [[m, (s: number) => m.slots[s]!], [next.m, (s: number) => next.bySlot(s, m)]] as const) {
      kill(mm, who(a.slot), who(c.slot));
      kill(mm, who(a.slot), who(c.slot));
      kill(mm, who(b.slot), who(a.slot));
    }
    expect(scores(next.m)).toEqual(scores(m));
    expect(scores(m)).toEqual([8, 8]);
    kill(m, m.slots[a.slot]!, m.slots[c.slot]!);
    kill(next.m, next.bySlot(a.slot, m), next.bySlot(c.slot, m));
    m.endMatch();
    next.m.endMatch();
    const [w1] = roundEnd(run(m, 1));
    const [w2] = roundEnd(run(next.m, 1));
    expect(w1?.team).toBe(m.teams![1]!.id);
    expect(w2?.team).toBe(w1?.team);
    expect(scores(next.m)).toEqual(scores(m));
  });
});

// ------------------------------------------------------------------------------------------------ HC01: CTF overtime

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

/** Three rooms in a row (x 0..16, packages/shared/test/ctfOvertime.test.ts): A's flag and spawns west, B's east. */
function ctfMap(): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = ['core.ctf'];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  map.entities.push({ id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: A.id }, { id: 'flag_b', kind: 'flag', position: [17, 0, 0], yaw: 0, team: B.id });
  return map;
}
const place = (c: Combatant, x: number, z = 0) => {
  c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
};
const ctfOf = (m: Match) => m.mode as unknown as CtfMode;
const phaseEnd = (m: Match) => m as unknown as { phaseEndTick: number };
const overtimeMsgs = (ev: GameEvent[]) => ev.filter((e) => e.e === 'msg' && e.text === CTF_OVERTIME_TEXT).length;

/** A ten-minute CTF match, 0-0: Ann (A, the host) and Bea (B, the successor) in the middle room. */
function ctf() {
  const map = ctfMap();
  const m = new Match(map, { ...DEFAULT_CTF_RULES, timeLimitSeconds: 600 }, SEED);
  const a = m.addHuman('Ann', undefined, A.id)!;
  const b = m.addHuman('Bea', undefined, B.id)!;
  place(a, 6, 2);
  place(b, 8, 2);
  run(m, 2);
  const filler = new BotFiller(m);
  return { map, m, a, b, filler };
}
/** Runs `m` to the end of regulation time (the clock set to run out in two ticks). */
const toOvertime = (m: Match): GameEvent[] => {
  phaseEnd(m).phaseEndTick = m.tick + 2;
  return run(m, 3);
};
/** Bea takes A's flag and brings it home: a capture for B. */
const captureB = (m: Match, bea: Combatant): GameEvent[] => {
  place(bea, -1, 0);
  const ev = run(m, 1);
  place(bea, 17, 0.4);
  return [...ev, ...run(m, 2)];
};
/** The same person in the successor's match. */
const same = (next: Match, c: Combatant) => next.combatants().find((x) => x.name === c.name)!;

describe('HC01: CTF overtime survives a handoff', () => {
  it('a tied match handed on in overtime (120 s, flags home): the next capture ends it once, on both', () => {
    const { map, m, a, b, filler } = ctf();
    const ev = toOvertime(m);
    expect(overtimeMsgs(ev)).toBe(1);
    expect(m.timeLeftSeconds()).toBe(120);
    const cp = checkpointOf(map, m, filler, 2, b.slot);
    expect(cp.timeLeft).toBe(120);
    const next = successorOf(map, cp).m;
    expect(next.timeLeftSeconds()).toBe(120);
    expect(scores(next)).toEqual([0, 0]);
    place(same(next, a), 6, 2);
    const e1 = captureB(m, b);
    const e2 = captureB(next, same(next, b));
    for (const [mm, e] of [[m, e1], [next, e2]] as const) {
      expect(roundEnd(e)).toHaveLength(1);
      expect(roundEnd(e)[0]).toMatchObject({ team: B.id });
      expect(mm.phase).toBe('intermission');
      expect(scores(mm)).toEqual([0, 1]);
    }
  });

  it('one second of overtime left, flag time 121 to 120 ticks: the tie-break goes to A on both, no second overtime', () => {
    const { map, m, a, b, filler } = ctf();
    toOvertime(m);
    const ot = ctfOf(m);
    ot.carryTicks.set(A.id, 121);
    ot.carryTicks.set(B.id, 120);
    ot.overtimeEnd = m.tick + TICK_RATE;
    const cp = checkpointOf(map, m, filler, 2, b.slot);
    expect(cp.timeLeft).toBe(1);
    expect(cp.carry).toEqual([[A.id, 2.02], [B.id, 2]]);
    const next = successorOf(map, cp).m;
    expect([...ctfOf(next).carryTicks]).toEqual([[A.id, 121], [B.id, 120]]);
    place(a, 6, 2);
    place(same(next, a), 6, 2);
    place(same(next, b), 8, 2);
    const e1 = run(m, TICK_RATE + 1);
    const e2 = run(next, TICK_RATE + 1);
    expect(roundEnd(e1)).toEqual([expect.objectContaining({ team: A.id, why: 'flag' })]);
    expect(roundEnd(e2)).toEqual(roundEnd(e1).map((e) => expect.objectContaining({ team: e.team, why: e.why })));
    expect(overtimeMsgs(e2)).toBe(0);
  });

  it('a takeover that uses up the last second (checkpoint 3 s old) still ends on the tie-break', () => {
    const { map, m, b, filler } = ctf();
    toOvertime(m);
    const ot = ctfOf(m);
    ot.carryTicks.set(A.id, 121);
    ot.carryTicks.set(B.id, 120);
    ot.overtimeEnd = m.tick + TICK_RATE;
    const next = successorOf(map, checkpointOf(map, m, filler, 2, b.slot), 3).m;
    const ev = run(next, TICK_RATE + 1);
    expect(roundEnd(ev)).toEqual([expect.objectContaining({ team: A.id, why: 'flag' })]);
    expect(overtimeMsgs(ev)).toBe(0);
  });

  it('a tied checkpoint in regulation (1 s left) starts overtime exactly once with the successor', () => {
    const { map, m, b, filler } = ctf();
    phaseEnd(m).phaseEndTick = m.tick + TICK_RATE;
    const cp = checkpointOf(map, m, filler, 2, b.slot);
    expect(cp.timeLeft).toBe(1);
    expect(cp.ot).toBeUndefined();
    const next = successorOf(map, cp).m;
    const ev = run(next, TICK_RATE * 5);
    expect(overtimeMsgs(ev)).toBe(1);
    expect(roundEnd(ev)).toHaveLength(0);
    expect(next.timeLeftSeconds()).toBe(116);
    expect(ctfOf(next).overtimeEnd).not.toBeNull();
  });

  it('a checkpoint without `ot` (from an older host) plays its seconds as regulation, as before: overtime again if still level', () => {
    const { map, m, b, filler } = ctf();
    toOvertime(m);
    const cp = checkpointOf(map, m, filler, 2, b.slot);
    expect(cp.ot).toBe(1);
    expect(parseCheckpoint(JSON.stringify({ ...cp, ot: 2 }))?.ot).toBeUndefined();
    const { ot: _, ...older } = cp;
    const next = successorOf(map, older).m;
    expect(ctfOf(next).overtimeEnd).toBeNull();
    expect(next.timeLeftSeconds()).toBe(120);
  });

  it('a second handoff keeps overtime too, and the capture then ends it once', () => {
    const { map, m, a, b, filler } = ctf();
    toOvertime(m);
    const first = successorOf(map, checkpointOf(map, m, filler, 2, b.slot)).m;
    run(first, TICK_RATE * 10);
    expect(first.timeLeftSeconds()).toBe(110);
    // The successor hosts now (Bea); Ann is its friend, and the successor it names.
    const firstFiller = new BotFiller(first);
    const people = first.combatants().filter((c) => c.kind === 'human');
    const bea = people.find((c) => c.name === 'Bea')!;
    const ann = people.find((c) => c.name === 'Ann')!;
    // (checkpointOf makes the first person the host: Bea first.)
    const host = new MatchHost(map, { name: 'Bea', botFill: 2, difficulty: 'normal', selfKey: 'pk:Bea' } as ConstructorParameters<typeof MatchHost>[1], sink);
    Object.assign(host as unknown as Record<string, unknown>, { match: first, control: { fill: 2 }, bots: firstFiller, me: bea, remotes: new Map([[1, { id: 1, slot: ann.slot, early: null, pk: 'Ann' }]]) });
    const cp2 = parseCheckpoint(JSON.stringify(host.checkpoint(ann.slot)))!;
    expect(cp2.timeLeft).toBe(110);
    const second = successorOf(map, cp2).m;
    expect(second.timeLeftSeconds()).toBe(110);
    place(same(second, a), 6, 2);
    const ev = captureB(second, same(second, b));
    expect(roundEnd(ev)).toEqual([expect.objectContaining({ team: B.id })]);
    expect(second.phase).toBe('intermission');
  });
});

// ------------------------------------------------------------------------------------------- HC04: checkpoint freshness

describe('HC04: the successor hears of a score at once, not at the next 3 s checkpoint', () => {
  afterEach(() => vi.useRealTimers());

  /**
   * The old host's real loop (MatchHost.loop, on fake timers: one tick per 1/60 s advanced) around a CTF match with
   * 12 regulation ticks left at 0-0, Bea (B) its ready successor, sent a checkpoint just now.
   */
  function hosted() {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
    const { map, m, a, b, filler } = ctf();
    const sent: { id: number; text: string }[] = [];
    const quiet = new Proxy({}, { get: (_t, k) => (k === 'send' ? (id: number, text: string) => sent.push({ id, text }) : () => undefined) }) as MatchHostSink;
    const host = new MatchHost(map, { name: 'Ann', botFill: 2, difficulty: 'normal', selfKey: 'pk:Ann' } as ConstructorParameters<typeof MatchHost>[1], quiet);
    const remote = { id: 1, slot: b.slot, early: null, stream: new SnapshotStream(), heardAt: Date.now(), pk: 'Bea', rtt: 40 };
    const inner = host as unknown as Record<string, unknown> & { asked: Set<number>; sendCheckpoint(): void; loop(m: Match): void; stop(): void };
    Object.assign(inner, { match: m, control: { fill: 2, state: () => ({}) }, bots: filler, me: a, remotes: new Map([[1, remote]]), successor: { id: 1, code: 'ABC234', askedAt: Date.now(), since: Date.now() } });
    inner.asked.add(1);
    phaseEnd(m).phaseEndTick = m.tick + 12;
    inner.sendCheckpoint();
    inner.loop(m);
    const tick = (n = 1) => vi.advanceTimersByTime((1000 / TICK_RATE) * n + 0.01);
    const checkpoints = () => sent.filter((x) => x.id === 1 && x.text.startsWith('{"t":"checkpoint"')).map((x) => parseCheckpoint((JSON.parse(x.text) as { cp: unknown }).cp)!);
    return { map, m, a, b, host: inner, tick, checkpoints };
  }

  it('a capture: a checkpoint goes out in the same tick (once), and one dropped right after it keeps the win', () => {
    const { map, m, b, host, tick, checkpoints } = hosted();
    try {
      expect(checkpoints()).toHaveLength(1);
      // Two quiet ticks: nothing new to send (the 3 s checkpoint isn't due).
      tick(2);
      expect(checkpoints()).toHaveLength(1);
      // Drop right before the capture: the successor's latest is 0-0 (what never reached it is lost, as for any abrupt loss).
      expect(checkpoints().at(-1)!.teams).toEqual([[A.id, 0], [B.id, 0]]);
      place(b, -1, 0);
      tick();
      place(b, 17, 0.4);
      tick(2);
      expect(m.teamScores().get(B.id)).toBe(1);
      // The capture's tick sent one checkpoint with it (taking the flag changed no score: none for that).
      expect(checkpoints()).toHaveLength(2);
      const after = checkpoints().at(-1)!;
      expect(after.teams).toEqual([[A.id, 0], [B.id, 1]]);
      // The original runs out its clock: Tide wins; and the round's end is sent too (intermission).
      const left = phaseEnd(m).phaseEndTick - m.tick;
      tick(left + 1);
      expect(m.phase).toBe('intermission');
      expect(checkpoints().at(-1)!.phase).toBe('intermission');
      // Dropped right after the capture: the successor has the lead, and the same winner when its clock runs out.
      const next = successorOf(map, after).m;
      expect(scores(next)).toEqual([0, 1]);
      const ev = run(next, after.timeLeft * TICK_RATE + 1);
      expect(roundEnd(ev)).toEqual([expect.objectContaining({ team: B.id })]);
      // An older successor (GPT audit LR02: it reads none of `ot`, `kt`, `tl`) restored from the same checkpoint keeps
      // the capture too: captures ride in `teams`, which every reader has.
      const { ot: _ot, kt: _kt, tl: _tl, ...older } = after;
      const old = successorOf(map, older).m;
      expect(scores(old)).toEqual([0, 1]);
      expect(roundEnd(run(old, after.timeLeft * TICK_RATE + 1))).toEqual([expect.objectContaining({ team: B.id })]);
    } finally {
      host.stop();
    }
  });

  it('overtime starting is sent at once too (`ot`)', () => {
    const { m, host, tick, checkpoints } = hosted();
    try {
      tick(13);
      expect(ctfOf(m).overtimeEnd).not.toBeNull();
      expect(checkpoints().at(-1)!.ot).toBe(1);
    } finally {
      host.stop();
    }
  });
});

// ------------------------------------------------------------------------- HC04: Breakthrough's round end and next round

describe("HC04: Breakthrough's round end and the next round reach the successor at once (no score changes)", () => {
  afterEach(() => vi.useRealTimers());

  /** One sector (a beach zone) pushed along +z, the attackers' and defenders' spawns either side of its line. */
  function beach(): MapDocument {
    const tiles = [];
    for (let x = 0; x < 3; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    const map = makeMap(tiles, []);
    map.metadata.supportedModes = ['core.breakthrough'];
    type Entity = MapDocument['entities'][number];
    const e = (x: object) => map.entities.push(x as Entity);
    e({ id: 'sec_one', kind: 'sector', position: [8, 0, 0], yaw: 0, order: 1, name: 'The beach' });
    e({ id: 'obj_a', kind: 'objective', objective: 'final', sector: 1, label: 'A', position: [8, 0, 16], yaw: 0, radius: 3, seconds: 5 });
    e({ id: 'spawn_a', kind: 'spawn', position: [4, 0, -2], yaw: 0, faction: null, sector: 1, side: 'attack' });
    e({ id: 'spawn_d', kind: 'spawn', position: [12, 0, 28], yaw: Math.PI, faction: null, sector: 1, side: 'defend' });
    return map;
  }

  /** The old host's real loop around a two-round Breakthrough match, its other player the ready successor. */
  function hosted() {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });
    const map = beach();
    const m = new Match(map, { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [1, 1], breakthroughSwap: true, breakthroughSectorSeconds: 120 }, SEED);
    const a = m.addHuman('Ann')!;
    const b = m.addHuman('Bea')!;
    run(m, 5);
    const mode = m.mode as unknown as BreakthroughMode;
    const filler = new BotFiller(m);
    const sent: { id: number; text: string }[] = [];
    const quiet = new Proxy({}, { get: (_t, k) => (k === 'send' ? (id: number, text: string) => sent.push({ id, text }) : () => undefined) }) as MatchHostSink;
    const host = new MatchHost(map, { name: 'Ann', botFill: 0, difficulty: 'normal', selfKey: 'pk:Ann' } as ConstructorParameters<typeof MatchHost>[1], quiet);
    const remote = { id: 1, slot: b.slot, early: null, stream: new SnapshotStream(), heardAt: Date.now(), pk: 'Bea', rtt: 40 };
    const inner = host as unknown as Record<string, unknown> & { asked: Set<number>; sendCheckpoint(): void; loop(m: Match): void; stop(): void };
    Object.assign(inner, { match: m, control: { fill: 0, state: () => ({}) }, bots: filler, me: a, remotes: new Map([[1, remote]]), successor: { id: 1, code: 'ABC234', askedAt: Date.now(), since: Date.now() } });
    inner.asked.add(1);
    inner.sendCheckpoint();
    inner.loop(m);
    const tick = (n = 1) => vi.advanceTimersByTime((1000 / TICK_RATE) * n + 0.01);
    const checkpoints = () => sent.filter((x) => x.id === 1 && x.text.startsWith('{"t":"checkpoint"')).map((x) => parseCheckpoint((JSON.parse(x.text) as { cp: unknown }).cp)!);
    return { m, mode, host: inner, tick, checkpoints };
  }

  it('defenders holding (no score) and round 2 starting each send a checkpoint in that tick, which says so', () => {
    const { m, mode, host, tick, checkpoints } = hosted();
    try {
      expect(mode.round).toBe(1);
      expect(checkpoints()).toHaveLength(1);
      // Out of time in two ticks: the defenders hold round 1. No score changes, the phase stays 'playing' (the break).
      mode.clockEnd = m.tick + 2;
      tick();
      expect(checkpoints()).toHaveLength(1);
      tick(2);
      expect(mode.outcome).toBe(BT_ROUND_DEFENDERS);
      expect(m.phase).toBe('playing');
      expect(m.teamScores().get(mode.attackers)).toBe(0);
      // The hold went to the successor at once (not up to 3 s later): its latest checkpoint is the break's clock.
      expect(checkpoints()).toHaveLength(2);
      const held = checkpoints().at(-1)!;
      expect(held.timeLeft).toBeGreaterThan(5);
      expect(held.timeLeft).toBeLessThanOrEqual(8);
      // A reader of Breakthrough's state (`bt`, where this build carries it) has the hold.
      const btHeld = (held as { bt?: { r: number; o: number } }).bt;
      if (btHeld) expect([btHeld.r, btHeld.o]).toEqual([1, BT_ROUND_DEFENDERS]);
      // The break ends in two ticks: round 2 starts with the sides swapped. Again no score and no phase change.
      mode.restartAt = m.tick + 2;
      tick(3);
      expect(mode.round).toBe(2);
      expect(mode.outcome).toBe(BT_ROUND_PLAYING);
      expect(checkpoints()).toHaveLength(3);
      const next = checkpoints().at(-1)!;
      // The new round's sector clock, not the break's: a successor resuming from it plays round 2's attack.
      expect(next.timeLeft).toBeGreaterThan(100);
      const btNext = (next as { bt?: { r: number; o: number } }).bt;
      if (btNext) expect([btNext.r, btNext.o]).toEqual([2, BT_ROUND_PLAYING]);
      // Quiet ticks after: nothing more until the 3 s checkpoint.
      tick(5);
      expect(checkpoints()).toHaveLength(3);
    } finally {
      host.stop();
    }
  });
});
