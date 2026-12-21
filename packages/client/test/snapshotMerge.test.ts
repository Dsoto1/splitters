import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameEvent, PlayerSnapshot, ServerMessage } from '@tiletrigger/shared';
import { LATE_SNAPSHOTS, SnapshotCoalescer, lateEvents, mergeSnapshots } from '../src/game/snapshotMerge.ts';

type Snapshot = Extract<ServerMessage, { t: 'snapshot' }>;

const player = (s: number, x: number): PlayerSnapshot => ({ s, p: [x, 0, 0], yaw: 0, pitch: 0, hp: 100, ar: 0, alive: 1, w: 1, vy: 0, g: 1 }) as unknown as PlayerSnapshot;

const snap = (tick: number, extra: Partial<Snapshot> = {}): Snapshot => ({
  t: 'snapshot',
  ack: tick,
  tick,
  phase: 'playing',
  timeLeft: 0,
  players: [player(0, tick)],
  score: [],
  ev: [{ e: 'spawn', s: tick } as unknown as GameEvent],
  pr: [],
  pk: [],
  np: [],
  ...extra,
});

afterEach(() => vi.restoreAllMocks());

describe('merging snapshots the page fell behind on', () => {
  it('keeps every event in order and every scenario change, and takes full state from the newer one', () => {
    const a = snap(10, { sc: { es: [[3, 100, 0], [5, 0, 1]], ob: [1, 0], tm: [[0, 30]] }, md: { ts: [1, 2], fp: [[1, 0, 0, 0, 0, 0, 0, 100]] } });
    const b = snap(12, { sc: { es: [[5, 50, 0], [7, 0, 0]] }, md: { ts: [3, 2] } });
    const m = mergeSnapshots(a, b);
    expect(m.tick).toBe(12);
    expect(m.ack).toBe(12);
    expect(m.players).toEqual(b.players);
    expect(m.ev).toEqual([...a.ev, ...b.ev]);
    // Door 3 from the older, door 5 as the newer left it, door 7 new; objectives and timers unchanged since the older.
    expect(m.sc).toEqual({ es: [[3, 100, 0], [5, 50, 0], [7, 0, 0]], ob: [1, 0], tm: [[0, 30]] });
    // Fort pieces aren't resent when unchanged: kept from the older one; the team scores are the newer.
    expect(m.md).toEqual({ ts: [3, 2], fp: [[1, 0, 0, 0, 0, 0, 0, 100]] });
  });

  it('keeps players the newer snapshot held back (interest management) from the older one', () => {
    const a = snap(10, { players: [player(0, 1), player(4, 9)] });
    const b = snap(12, { players: [player(0, 2)], hold: [4, 6] });
    const m = mergeSnapshots(a, b);
    expect(m.players.map((p) => [p.s, p.p[0]])).toEqual([
      [0, 2],
      [4, 9],
    ]);
    expect(m.hold).toEqual([6]);
  });
});

describe('a page that falls behind its match (the 96-player warm-up stall)', () => {
  /** The page's task queue, run by hand: `later` callbacks queue behind the messages already waiting. */
  const harness = () => {
    const got: ServerMessage[] = [];
    const tasks: (() => void)[] = [];
    const q = new SnapshotCoalescer(
      (m) => got.push(m),
      (fn) => tasks.push(fn),
    );
    const runTasks = () => {
      while (tasks.length) tasks.shift()!();
    };
    return { got, q, runTasks };
  };

  it('a snapshot that finds nothing waiting goes straight through', () => {
    const { got, q, runTasks } = harness();
    q.push(snap(2));
    expect(got.map((m) => (m as Snapshot).tick)).toEqual([2]);
    runTasks();
    q.push(snap(4));
    runTasks();
    expect(got.map((m) => (m as Snapshot).tick)).toEqual([2, 4]);
    expect(q.backlog).toEqual({ merged: 0, most: 0, late: 0 });
  });

  it('twenty seconds of snapshots queued behind a long frame cost two deliveries, with nothing lost', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { got, q, runTasks } = harness();
    // The page was busy for 20 s (a frame while models and shaders load): 600 snapshots are waiting.
    // Each opens or closes a door, and carries an event.
    const shot = (tick: number) => ({ e: 'shot', s: 3, w: 1, tick }) as unknown as GameEvent;
    const queued = Array.from({ length: 600 }, (_, i) => {
      const m = snap(2 * (i + 1), { sc: { es: [[i % 7, i % 2 ? 100 : 0, 0]] } });
      return { ...m, ev: [...m.ev, shot(m.tick)] };
    });
    for (const m of queued) q.push(m);
    runTasks();
    // Before: 600 full snapshot handlings (scenario colliders, vehicles, prediction replay each), while
    // the match sent 30 more a second: the page never caught up. Now: the first, then the rest as one.
    expect(got).toHaveLength(2);
    const last = got[1] as Snapshot;
    expect(last.tick).toBe(1200);
    expect(last.ack).toBe(1200);
    // Every lasting event (spawns here) arrives, in order; of the shots, only the ones still current play:
    // twenty seconds of tracers and sounds all at once would be another long frame.
    const all = [...(got[0] as Snapshot).ev, ...last.ev];
    expect(all.filter((e) => e.e === 'spawn')).toEqual(queued.flatMap((m) => m.ev.filter((e) => e.e === 'spawn')));
    expect(all.filter((e) => e.e === 'shot').map((e) => (e as unknown as { tick: number }).tick)).toEqual([2, 1200]);
    // Every door ends as the last snapshot that mentioned it left it.
    for (let d = 0; d < 7; d++) {
      const lastFor = queued.filter((m) => m.sc!.es![0]![0] === d).pop()!;
      expect(last.sc!.es!.find((e) => e[0] === d)).toEqual(lastFor.sc!.es![0]);
    }
    expect(q.backlog).toEqual({ merged: 599, most: 599, late: 1 });
    // Logged once, not per backlog.
    expect(warn).toHaveBeenCalledTimes(1);
    for (const m of queued) q.push(m);
    runTasks();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(q.backlog.late).toBe(2);
  });

  it('other messages keep their place: what is waiting goes first', () => {
    const { got, q, runTasks } = harness();
    q.push(snap(2));
    q.push(snap(4));
    q.push(snap(6, { ev: [{ e: 'shot', s: 1 } as unknown as GameEvent] }));
    q.push({ t: 'roster', players: [] });
    q.push(snap(8));
    runTasks();
    expect(got.map((m) => (m.t === 'snapshot' ? m.tick : m.t))).toEqual([2, 6, 'roster', 8]);
    // A short backlog keeps its effects.
    expect((got[1] as Snapshot).ev.map((e) => e.e)).toEqual(['spawn', 'shot']);
  });
});

it('the late threshold is a second of snapshots', () => {
  expect(LATE_SNAPSHOTS).toBe(30);
});

describe('a stall measured by the age of what waits (GPT audit BR03; docs/perf/2026-12-15-br03-resume.md)', () => {
  /** The page's task queue run by hand, and a clock (ms, as the worker's `at` stamps: timeOrigin + now). */
  const harness = () => {
    const got: ServerMessage[] = [];
    const tasks: (() => void)[] = [];
    let now = 100_000;
    const q = new SnapshotCoalescer(
      (m) => got.push(m),
      (fn) => tasks.push(fn),
      () => now,
    );
    return { got, q, runTasks: () => { while (tasks.length) tasks.shift()!(); }, at: (t: number) => (now = t) };
  };
  const shot = (tick: number) => ({ e: 'shot', s: 3, w: 1, tick }) as unknown as GameEvent;
  const visuals = (got: ServerMessage[]) => got.flatMap((m) => (m.t === 'snapshot' ? m.ev.filter((e) => e.e === 'shot').map((e) => (e as unknown as { tick: number }).tick) : []));

  /**
   * The main thread held 3.3 s: 100 snapshots wait, posted 33 ms apart, with another message (the seats, a stats line)
   * every 30 of them, as in play (live: counted late in 2 of 6 runs; 55 effects started in the first frame after).
   */
  function stall() {
    const h = harness();
    h.at(200_000);
    const sent = Array.from({ length: 100 }, (_, i) => ({ m: { ...snap(2 * (i + 1)), ev: [shot(2 * (i + 1))] }, at: 200_000 - 3300 + i * 33 }));
    sent.forEach(({ m, at }, i) => {
      h.q.push(m, at);
      if (i % 30 === 29) h.q.push({ t: 'roster', players: [] }, at);
    });
    h.runTasks();
    return { ...h, sent };
  }

  it('a 3 s stall split by other messages into groups of 30 is counted late', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { q } = stall();
    expect(q.backlog.late).toBe(1);
  });

  it("the visual events of snapshots over a second old don't all go off after it; the last second's do", () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { got, sent } = stall();
    const fresh = sent.filter((s) => 200_000 - s.at < 1000).map((s) => s.m.tick);
    expect(visuals(got)).toEqual(fresh);
    // Nothing lasting is lost: every spawn-like event, every tick, in order.
    expect(got.filter((m) => m.t === 'snapshot').at(-1)).toMatchObject({ tick: 200 });
  });

  it('a page keeping up (each snapshot handled within its frame) loses nothing and counts nothing', () => {
    const h = harness();
    for (let i = 1; i <= 60; i++) {
      h.at(100_000 + i * 33 + 20);
      h.q.push({ ...snap(2 * i), ev: [shot(2 * i)] }, 100_000 + i * 33);
      h.runTasks();
    }
    expect(visuals(h.got)).toHaveLength(60);
    expect(h.q.backlog.late).toBe(0);
  });
});

describe('what an age-based catch-up keeps (BR03 regression coverage)', () => {
  const run = () => {
    const got: ServerMessage[] = [];
    const tasks: (() => void)[] = [];
    let now = 500_000;
    const q = new SnapshotCoalescer((m) => got.push(m), (fn) => tasks.push(fn), () => now);
    return { got, q, flush: () => { while (tasks.length) tasks.shift()!(); }, at: (t: number) => (now = t) };
  };
  const ev = (e: string, tick: number) => ({ e, s: 1, tick }) as unknown as GameEvent;

  it('one delivery merging old and fresh snapshots drops only the old ones\' visual events', () => {
    const h = run();
    h.at(500_000);
    h.q.push(snap(2), 500_000 - 2500); // straight through (old: its shot would be dropped too)
    for (const [tick, age] of [[4, 2000], [6, 1500], [8, 900], [10, 300]] as const) h.q.push({ ...snap(tick), ev: [ev('shot', tick), ev('impact', tick)] }, 500_000 - age);
    h.flush();
    expect(h.got).toHaveLength(2);
    const merged = h.got[1] as Snapshot;
    expect(merged.ev.filter((e) => e.e === 'shot' || e.e === 'impact').map((e) => (e as unknown as { tick: number }).tick)).toEqual([8, 8, 10, 10]);
  });

  it("a person's word on their own rounds (`q`) survives a late snapshot, marked late; a bot's shot and other visuals don't", () => {
    // (e2e splitscreen10 on CI, a page drawing a frame every second or so: the match fired all three of the second
    // player's shots, but one answer came in a snapshot over a second old and was dropped, so their page took the shot for
    // one never fired and took its hole away: kept 2, dropped 1.)
    const h = run();
    h.at(500_000);
    const mine = { e: 'shot', s: 1, q: 41, tick: 2 } as unknown as GameEvent;
    const landed = { e: 'impact', s: 1, q: 41, tick: 2 } as unknown as GameEvent;
    const bots = { e: 'shot', s: 5, tick: 2 } as unknown as GameEvent;
    h.q.push({ ...snap(2), ev: [mine, landed, bots, ev('hurt', 2)] }, 500_000 - 1500);
    h.flush();
    const got = (h.got[0] as Snapshot).ev;
    expect(got.filter((e) => e.e !== 'spawn')).toEqual([mine, landed]);
    expect([mine, landed].every((e) => lateEvents.has(e))).toBe(true);
    // In time, nothing is marked.
    const fresh = { e: 'shot', s: 1, q: 42, tick: 4 } as unknown as GameEvent;
    h.q.push({ ...snap(4), ev: [fresh] }, 500_000 - 100);
    h.flush();
    expect((h.got[1] as Snapshot).ev).toContain(fresh);
    expect(lateEvents.has(fresh)).toBe(false);
  });

  it('a backlog over a second of snapshots (no stamps: online) keeps the waiting ones\' own-round words too', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const got: ServerMessage[] = [];
    const tasks: (() => void)[] = [];
    const q = new SnapshotCoalescer((m) => got.push(m), (fn) => tasks.push(fn));
    for (let i = 1; i <= LATE_SNAPSHOTS + 5; i++) q.push({ ...snap(2 * i), ev: [{ e: 'shot', s: 1, q: i, tick: i } as unknown as GameEvent, ev('shot', i)] });
    while (tasks.length) tasks.shift()!();
    const shots = got.flatMap((m) => (m.t === 'snapshot' ? m.ev.filter((e) => e.e === 'shot') : []));
    // Every person's shot reaches the page; the others only from the snapshots merged after the backlog passed a second.
    expect(shots.filter((e) => (e as { q?: number }).q !== undefined)).toHaveLength(LATE_SNAPSHOTS + 5);
    expect(shots.filter((e) => (e as { q?: number }).q === undefined).length).toBeLessThan(LATE_SNAPSHOTS + 5);
  });

  it('gameplay events are never dropped by age, and snapshots and other messages keep their order', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const h = run();
    h.at(500_000);
    const lasting = ['kill', 'elim', 'flag', 'obj', 'plant', 'hostage', 'pickup', 'spawn', 'streak', 'recap', 'msg'];
    const order: (string | number)[] = [];
    for (let i = 1; i <= 40; i++) {
      h.q.push({ ...snap(2 * i), ev: [...lasting.map((e) => ev(e, 2 * i)), ev('shot', 2 * i)] }, 500_000 - 3000 + i * 10);
      if (i % 10 === 0) h.q.push({ t: 'roster', players: [] }, 500_000 - 3000 + i * 10);
    }
    h.flush();
    for (const m of h.got) order.push(m.t === 'snapshot' ? m.tick : m.t);
    // Every snapshot's tick reaches the page in order (merged ones as their newest), rosters in their places.
    expect(order).toEqual([2, 20, 'roster', 40, 'roster', 60, 'roster', 80, 'roster']);
    const all = h.got.flatMap((m) => (m.t === 'snapshot' ? m.ev : []));
    for (const e of lasting) expect(all.filter((x) => x.e === e)).toHaveLength(40);
    // All 3 s old: no shot survives.
    expect(all.filter((x) => x.e === 'shot')).toHaveLength(0);
  });

  it('one or two late frames (100-250 ms) trigger nothing: no late count, every effect kept', () => {
    const h = run();
    let t = 500_000;
    let tick = 0;
    for (const gap of [16, 16, 120, 16, 250, 16, 16]) {
      // The match posts a snapshot every 33 ms; the page handles what came during its frame.
      const due = t + gap;
      for (let p = t; p < due; p += 33) h.q.push({ ...snap((tick += 2)), ev: [ev('shot', tick)] }, p);
      h.at(due);
      h.flush();
      t = due;
    }
    expect(h.q.backlog.late).toBe(0);
    expect(h.got.flatMap((m) => (m.t === 'snapshot' ? m.ev : [])).filter((e) => e.e === 'shot')).toHaveLength(tick / 2);
  });

  it('a tab hidden for minutes: messages handled as they come (ages small) lose nothing', () => {
    const h = run();
    let t = 500_000;
    for (let i = 1; i <= 300; i++) {
      t += 33;
      h.at(t + 40);
      h.q.push({ ...snap(2 * i), ev: [ev('shot', 2 * i)] }, t);
      h.flush();
    }
    expect(h.q.backlog.late).toBe(0);
    expect(h.got.flatMap((m) => (m.t === 'snapshot' ? m.ev : [])).filter((e) => e.e === 'shot')).toHaveLength(300);
  });

  it('online (no stamps): as before, by count only', () => {
    const h = run();
    h.at(900_000);
    for (let i = 1; i <= 20; i++) h.q.push({ ...snap(2 * i), ev: [ev('shot', 2 * i)] });
    h.flush();
    expect(h.q.backlog.late).toBe(0);
    expect(h.got.flatMap((m) => (m.t === 'snapshot' ? m.ev : [])).filter((e) => e.e === 'shot')).toHaveLength(20);
  });
});

describe('a slot handed straight on while the page is behind (a far player in a big match)', () => {
  const spawnOf = (s: number) => ({ e: 'spawn', s }) as unknown as GameEvent;

  it('does not carry the pose of the one before under the newer tick', () => {
    // Slot 4 is far away: sent in the older snapshot, held back in the newer one, where someone else took the slot.
    const a = snap(16, { players: [player(0, 1), player(4, 9)], ev: [] });
    const b = snap(18, { players: [player(0, 2)], hold: [4, 6], ev: [spawnOf(4)] });
    const m = mergeSnapshots(a, b);
    expect(m.players.map((p) => p.s)).toEqual([0]);
    expect(m.hold).toEqual([4, 6]);
    // The spawn already merged in, a third snapshot still holding the slot back: no pose to carry either.
    const m2 = mergeSnapshots(m, snap(20, { players: [player(0, 3)], hold: [4, 6], ev: [] }));
    expect(m2.players.map((p) => p.s)).toEqual([0]);
    // Someone held back who did not change is still carried.
    const c = mergeSnapshots(snap(16, { players: [player(0, 1), player(6, 5)], ev: [] }), b);
    expect(c.players.map((p) => [p.s, p.p[0]])).toEqual([
      [0, 2],
      [6, 5],
    ]);
    expect(c.hold).toEqual([4]);
  });

  it('the newcomer is not drawn where the one before stood, from the merged snapshot on', async () => {
    const { Interpolator, spawnedIn } = await import('../src/game/interpolation.ts');
    const interp = new Interpolator();
    const at = (tick: number) => (tick / 60) * 1000;
    const push = (s: Snapshot, now: number) => interp.push(s.tick, s.players, s.pr, s.hold, now, spawnedIn(s.ev));
    // On time up to tick 14 (slot 4 comes every fourth snapshot, at x = 9); then the page is busy and 16 to 22 arrive
    // as one: 16 still has the one before, 18 is where the slot changed hands, and 18 to 22 hold the slot back.
    push(snap(8, { players: [player(0, 0), player(4, 9)], ev: [] }), at(8));
    for (const t of [10, 12, 14]) push(snap(t, { players: [player(0, 0)], hold: [4], ev: [] }), at(t));
    let burst = snap(16, { players: [player(0, 0), player(4, 9)], ev: [] });
    burst = mergeSnapshots(burst, snap(18, { players: [player(0, 0)], hold: [4], ev: [spawnOf(4)] }));
    for (const t of [20, 22]) burst = mergeSnapshots(burst, snap(t, { players: [player(0, 0)], hold: [4], ev: [] }));
    push(burst, at(22));
    // Drawn at the burst's tick and after (six behind): the one before is gone, the newcomer has sent no pose yet.
    for (const t of [22, 23]) expect(interp.sample(at(t + 6)).find((p) => p.slot === 4)).toBeUndefined();
    // Their first pose, 3 m from where the one before stood: theirs alone.
    push(snap(24, { players: [player(0, 0), player(4, 12)], ev: [] }), at(24));
    expect(interp.sample(at(24 + 6)).find((p) => p.slot === 4)?.x).toBe(12);
  });
});
