/**
 * PROBE (proto/n09-slot-reuse; investigation only, never lands as is). GPT MASTER.md, "N09 · remaining uncertainty":
 * can the simulation hand a slot to a different occupant inside one snapshot interval, and what does the client draw?
 *
 * The rig below is the host's own loop in small (matchHost.ts / server.ts: step, a snapshot every
 * SNAPSHOT_INTERVAL_TICKS, encodeSnapshots for one guest with a delta stream), the guest's decoder and the client's
 * Interpolator, on a real Match with a real BotFiller. It records, per case: the tick the old occupant left, the tick
 * the new one was put in the slot, what the guest's snapshots said of the slot around it (sent / held / absent), and
 * what Interpolator.sample drew for the slot afterwards, against where the slot's occupant really was.
 *
 * `N09B_OUT=<file>` writes the recorded rows as JSON (docs/net/2026-12-19-n09-slot-reuse.md's tables come from it).
 */
import { writeFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, SNAPSHOT_INTERVAL_TICKS, SnapshotDecoder, SnapshotStream, encodeSnapshots, initPhysics, type GameEvent, type MapDocument, type ServerMessage } from '@tiletrigger/shared';
import { BotFiller, Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { Interpolator, type RemotePose } from '../src/game/interpolation.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Vec = { x: number; y: number; z: number };
type SlotState = 'sent' | 'held' | 'absent';
interface Truth {
  id: number;
  pos: Vec;
  alive: boolean;
}
export interface Row {
  case: string;
  /** The snapshots after the change reached the guest this late (ms). */
  lateMs: number;
  /** PROTOTYPE on (a spawn event is a boundary). */
  proto: boolean;
  players: number;
  path: string;
  sameSlot: boolean;
  sameBody: boolean;
  departTick: number;
  allocTick: number;
  /** The guest's snapshots around it: tick → what it said of the slot. */
  snapshots: string;
  /** Events naming the slot in the first snapshot after. */
  events: string;
  viewerToOld: number;
  viewerToNew: number;
  oldToNew: number;
  newAlive: boolean;
  /** Render time (ms) the slot was drawn somewhere its occupant wasn't (over 2 m off), from the first snapshot after the change. */
  staleMs: number;
  /** Of that: drawn within 2 m of where the old occupant last was (its pose carried), and in between the two (a slide). */
  oldPoseMs: number;
  slideMs: number;
  /** Not drawn at all (waiting for a pose of their own). */
  hiddenMs: number;
  worstOff: number;
}

const rows: Row[] = [];
afterAll(() => {
  if (process.env.N09B_OUT) writeFileSync(process.env.N09B_OUT, JSON.stringify(rows, null, 1));
});

const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const r1 = (n: number) => Math.round(n * 10) / 10;

/** A flat strip `cx` × `cz` cells of 8 m, spawn points every other cell along it. */
function strip(cx: number, cz: number): MapDocument {
  const tiles = [];
  for (let x = 0; x < cx; x++) for (let y = 0; y < cz; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const spawns: [number, number, number][] = [];
  for (let x = 0; x < cx; x += 2) spawns.push([x * 8, 0, ((x / 2) % cz) * 8]);
  return makeMap(tiles, spawns);
}

class Rig {
  readonly match: Match;
  readonly filler: BotFiller;
  readonly viewer: Combatant;
  private readonly stream = new SnapshotStream();
  private readonly decoder = new SnapshotDecoder();
  readonly interp = new Interpolator();
  private events: GameEvent[] = [];
  private readonly ids = new WeakMap<Combatant, number>();
  private nextId = 1;
  /** tick → slot → who was in it and where, after that tick's step. */
  readonly truth = new Map<number, Map<number, Truth>>();
  /** snapshot tick → slot → what the guest's copy said, and its events. */
  readonly seen = new Map<number, { slots: Map<number, SlotState>; ev: GameEvent[] }>();
  /** tick → what the client drew at that tick's time: the render tick and the poses. */
  readonly drawn = new Map<number, { render: number; poses: Map<number, RemotePose> }>();
  /** How many ticks late a snapshot reaches the guest (a hiccup on the link or a busy host); the channel is ordered, so later ones queue behind it. */
  late: (snapshotTick: number) => number = () => 0;
  /** PROTOTYPE (option a): tell the interpolator which slots a `spawn` event in the snapshot names. */
  spawnBoundary = false;
  private readonly queue: { due: number; msg: Extract<ServerMessage, { t: 'snapshot' }>; ev: GameEvent[] }[] = [];

  constructor(map: MapDocument, readonly fill: number, opts: { takeBack?: boolean } = {}, seed = 7) {
    this.match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES }, seed);
    this.filler = new BotFiller(this.match, undefined, opts);
    this.viewer = this.filler.join('Viewer', undefined, fill)!;
  }

  id(c: Combatant): number {
    let n = this.ids.get(c);
    if (!n) this.ids.set(c, (n = this.nextId++));
    return n;
  }

  /** The host's loop: step, and every SNAPSHOT_INTERVAL_TICKS the guest's snapshot, decoded and given to the interpolator; a draw every tick. */
  run(ticks: number): void {
    const m = this.match;
    for (let i = 0; i < ticks; i++) {
      this.events.push(...m.step());
      const now = (m.tick * 1000) / 60;
      const at = new Map<number, Truth>();
      for (const c of m.combatants()) at.set(c.slot, { id: this.id(c), pos: { ...c.move.pos }, alive: c.alive });
      this.truth.set(m.tick, at);
      if (m.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
        const body = m.snapshot(this.events);
        const ev = this.events;
        this.events = [];
        const [text] = encodeSnapshots(body, [{ slot: this.viewer.slot, ack: 0, stream: this.stream }]);
        const msg = this.decoder.snapshot(JSON.parse(text!) as Extract<ServerMessage, { t: 'snapshot' }>);
        const slots = new Map<number, SlotState>();
        for (const p of msg.players) slots.set(p.s, 'sent');
        for (const s of msg.hold ?? []) slots.set(s, 'held');
        this.seen.set(m.tick, { slots, ev });
        const behind = this.queue.length ? this.queue[this.queue.length - 1]!.due : 0;
        this.queue.push({ due: Math.max(behind, m.tick + this.late(m.tick)), msg, ev });
      }
      while (this.queue.length && this.queue[0]!.due <= m.tick) {
        const { msg, ev } = this.queue.shift()!;
        const fresh = this.spawnBoundary ? ev.filter((e) => e.e === 'spawn').map((e) => (e as { s: number }).s) : undefined;
        this.interp.push(msg.tick, msg.players, [], msg.hold, now, fresh);
      }
      this.drawn.set(m.tick, { render: this.interp.renderTick(now), poses: new Map(this.interp.sample(now).map((p) => [p.slot, p])) });
    }
  }

  /** Where the slot's occupant was at a (fractional) tick. */
  where(slot: number, tick: number): Truth | undefined {
    const a = this.truth.get(Math.floor(tick))?.get(slot);
    const b = this.truth.get(Math.ceil(tick))?.get(slot);
    if (!a || !b || a.id !== b.id) return b ?? a;
    const t = tick - Math.floor(tick);
    return { id: b.id, alive: b.alive, pos: { x: a.pos.x + (b.pos.x - a.pos.x) * t, y: a.pos.y + (b.pos.y - a.pos.y) * t, z: a.pos.z + (b.pos.z - a.pos.z) * t } };
  }

  /**
   * One row: the slot changed hands after tick `T`'s step (`change` did it, between two steps, as a host handles a
   * join or a leave). Runs on `after` ticks and measures what was drawn.
   */
  record(name: string, path: string, slot: number, change: () => Combatant | null | undefined, lateTicks = 0, after = 40): Row {
    const m = this.match;
    const T = m.tick;
    // The hiccup: the snapshots of the 200 ms after the change each reach the guest `lateTicks` late.
    this.late = (t) => (t > T && t <= T + 12 ? lateTicks : 0);
    const old = m.slots[slot]!;
    const oldId = this.id(old);
    const oldLast = { ...old.move.pos };
    const viewerAt = { ...this.viewer.move.pos };
    const got = change();
    const now = m.slots[slot];
    const sameBody = now === old;
    const sameSlot = !!now && (got ? got.slot === slot : true);
    const allocTick = now ? m.tick : -1;
    this.run(after);
    const first = [...this.seen.keys()].find((t) => t > T)!;
    const snapshots = [...this.seen.entries()].filter(([t]) => t >= T - 4 && t <= T + 12).map(([t, s]) => `${t - T >= 0 ? '+' : ''}${t - T}:${s.slots.get(slot) ?? 'absent'}`).join(' ');
    const events = this.seen.get(first)!.ev.filter((e) => 's' in e && (e as { s: number }).s === slot).map((e) => e.e).join(',');
    const newAt = this.truth.get(first)?.get(slot);
    let stale = 0;
    let oldPose = 0;
    let slide = 0;
    let hidden = 0;
    let worst = 0;
    for (let t = T + 1; t <= T + after; t++) {
      const d = this.drawn.get(t)!;
      // The tick on screen with a steady clock: six behind. Counted from just after the first snapshot that has the new occupant.
      const on = t - 6;
      if (on <= first) continue;
      const want = this.where(slot, on);
      if (!want || want.id === oldId) continue;
      const pose = d.poses.get(slot);
      if (!pose) {
        hidden++;
        continue;
      }
      const off = dist(pose, want.pos);
      const wrongLife = pose.alive !== want.alive;
      if (off <= 1.5 && !wrongLife) continue;
      stale++;
      worst = Math.max(worst, off);
      // Its pose carried (and carried on along its last move), or somewhere between the two.
      if (dist(pose, oldLast) <= Math.min(6, dist(pose, want.pos))) oldPose++;
      else slide++;
    }
    const tickMs = 1000 / 60;
    const row: Row = {
      case: name,
      lateMs: Math.round(lateTicks * tickMs),
      proto: this.spawnBoundary,
      players: m.combatants().length,
      path,
      sameSlot,
      sameBody,
      departTick: T,
      allocTick,
      snapshots,
      events,
      viewerToOld: r1(dist(viewerAt, oldLast)),
      viewerToNew: newAt ? r1(dist(viewerAt, newAt.pos)) : -1,
      oldToNew: newAt ? r1(dist(oldLast, newAt.pos)) : -1,
      newAlive: !!newAt?.alive,
      staleMs: Math.round(stale * tickMs),
      oldPoseMs: Math.round(oldPose * tickMs),
      slideMs: Math.round(slide * tickMs),
      hiddenMs: Math.round(hidden * tickMs),
      worstOff: r1(worst),
    };
    rows.push(row);
    return row;
  }
}

const place = (r: Rig, c: Combatant, x: number, z = 4) => r.match.startHere(c, { pos: { x, y: 0.05, z }, yaw: 0, pitch: 0 });
/** The bot a joining player replaces (takeOverBot's order in a free-for-all with level scores: the highest slot). */
const lastBot = (r: Rig) => {
  const bot = r.match.combatants().filter((c) => c.kind === 'bot' && !c.away).sort((a, b) => b.slot - a.slot)[0]!;
  // The worst score by far, so it is the one that gives way whatever the fighting did since.
  bot.deaths += 99;
  return bot;
};

describe('PROBE N09 residual: does the simulation hand a slot on inside one snapshot interval?', () => {
  it('a joining player takes the removed bot\u2019s slot in the same call: no tick, and so no snapshot, ever shows it empty', () => {
    for (const parity of [0, 1]) {
      const r = new Rig(strip(6, 2), 4);
      r.run(60 + parity);
      const bot = lastBot(r);
      const row = r.record(`small join (tick ${parity ? 'odd' : 'even'})`, 'BotFiller.join → Match.takeOverBot: remove(bot) + addHuman', bot.slot, () => r.filler.join('Ana', undefined, 4));
      expect(row.sameSlot).toBe(true);
      expect(row.sameBody).toBe(false);
      expect(row.allocTick).toBe(row.departTick);
      expect(row.snapshots).not.toContain('absent');
    }
  });

  it('a leaving player\u2019s slot goes to a fresh bot in the same call', () => {
    for (const parity of [0, 1]) {
      const r = new Rig(strip(6, 2), 4);
      r.run(30);
      const ana = r.filler.join('Ana', undefined, 4)!;
      r.run(30 + parity);
      const row = r.record(`small leave (tick ${parity ? 'odd' : 'even'})`, 'BotFiller.leave: Match.remove + rebalance → addBot', ana.slot, () => (r.filler.leave(ana.slot, 4), r.match.slots[ana.slot]));
      expect(row.sameSlot).toBe(true);
      expect(row.sameBody).toBe(false);
      expect(row.allocTick).toBe(row.departTick);
      expect(row.snapshots).not.toContain('absent');
    }
  });

  it('controls: take-back, away and back, and a hold running out keep the same body (no new occupant)', () => {
    const r = new Rig(strip(6, 2), 4, { takeBack: true });
    r.run(30);
    const ana = r.filler.join('Ana', undefined, 5)!;
    r.run(30);
    const slot = ana.slot;
    expect(r.record('control: take-back leave', 'BotFiller.leave (takeBack) → Match.handToBot', slot, () => (r.filler.leave(slot, 5), r.match.slots[slot])).sameBody).toBe(true);
    const r2 = new Rig(strip(6, 2), 4);
    r2.run(30);
    const bea = r2.filler.join('Bea', undefined, 4)!;
    r2.run(30);
    expect(r2.record('control: dropped, place held', 'BotFiller.hold → Match.setAway', bea.slot, () => (r2.filler.hold(bea.slot, 'dropped', 'pk:bea', 4), r2.match.slots[bea.slot])).sameBody).toBe(true);
    expect(r2.record('control: reconnect', 'BotFiller.reclaim → Match.comeBack', bea.slot, () => r2.filler.reclaim('pk:bea', 'Bea')).sameBody).toBe(true);
    r2.filler.hold(bea.slot, 'dropped', 'pk:bea', 4, 0.5);
    // (holdSeconds 0.5 with a key still holds: the hold itself runs out in watch.)
    if (r2.match.slots[bea.slot]?.away) {
      r2.run(40);
      const body = r2.match.slots[bea.slot]!;
      r2.filler.watch(4, new Set());
      expect(r2.match.slots[bea.slot]).toBe(body);
      expect(body.away).toBeUndefined();
    }
  });

  it('control: a slot left empty for a snapshot (no bot to fill it) shows absent, the case N09 fixed', () => {
    const r = new Rig(strip(6, 2), 2);
    r.run(30);
    const ana = r.filler.join('Ana', undefined, 2)!;
    // Two people, fill 2: no bots. Ana leaves and nobody takes the slot.
    r.run(30);
    const slot = ana.slot;
    const T = r.match.tick;
    r.filler.leave(slot, 1);
    expect(r.match.slots[slot]).toBeNull();
    r.run(10);
    expect([...r.seen.entries()].filter(([t]) => t > T).every(([, s]) => !s.slots.has(slot))).toBe(true);
  });

  it('a spectator\u2019s slot is kept empty for them; the bot that fills in takes another slot', () => {
    const r = new Rig(strip(6, 2), 4);
    r.run(30);
    const ana = r.filler.join('Ana', undefined, 4)!;
    r.run(30);
    const slot = ana.slot;
    const before = new Set(r.match.combatants().map((c) => c.slot));
    expect(r.filler.spectate(slot, 4)).toBe(true);
    expect(r.match.slots[slot]).toBeNull();
    const fresh = r.match.combatants().filter((c) => !before.has(c.slot));
    expect(fresh.every((c) => c.slot !== slot)).toBe(true);
    r.run(20);
    // Back in: their own slot (empty for 20 ticks: N09's case), and the bot that gives way leaves its slot empty.
    const back = r.filler.rejoin(slot, 4)!;
    expect(back.slot).toBe(slot);
  });

  it('a changed bot set swaps a bot for another in the same slot in one call (BotFiller.stage)', () => {
    const r = new Rig(strip(6, 2), 4);
    r.run(60);
    r.filler.setBotSet({ fill: 'only', entries: [{ name: 'Setbot A' }, { name: 'Setbot B' }, { name: 'Setbot C' }] } as never);
    const before = new Map(r.match.combatants().map((c) => [c.slot, c]));
    const T = r.match.tick;
    const changed = r.filler.stage(4);
    const swapped = r.match.combatants().filter((c) => before.has(c.slot) && before.get(c.slot) !== c);
    if (changed && swapped.length) {
      rows.push({ case: 'bot set change', lateMs: 0, proto: false, players: r.match.combatants().length, path: 'BotFiller.stage: Match.remove + rebalance → addBot', sameSlot: true, sameBody: false, departTick: T, allocTick: r.match.tick, snapshots: '(not run on)', events: '', viewerToOld: -1, viewerToNew: -1, oldToNew: -1, newAlive: swapped[0]!.alive, staleMs: -1, oldPoseMs: -1, slideMs: -1, hiddenMs: -1, worstOff: -1 });
    }
    expect(changed).toBe(true);
    expect(swapped.length).toBe(1);
  });
});

describe('PROBE N09 residual: what the client draws (a guest of a big match: interest management)', () => {
  /** 40 players on a 240 m strip, the viewer standing at one end. */
  const big = () => {
    const r = new Rig(strip(30, 4), 40);
    r.run(90);
    place(r, r.viewer, 4);
    return r;
  };

  // [name, the old occupant's place (x), the new occupant's place (x)]: the viewer is at x = 4.
  const cases: [string, number, number][] = [
    ['old near, new 5 m from it', 30, 35.5],
    ['old near, new far', 30, 230],
    ['old mid, new 5 m from it', 110, 115.5],
    ['old far, new 5 m from it', 200, 205.5],
    ['old far, new far from it (still far)', 180, 236],
    ['old far, new near the viewer', 220, 20],
    ['old mid, new far', 100, 230],
  ];
  for (const proto of [false, true]) {
    for (const [name, oldX, newX] of cases) {
      it(`${proto ? 'PROTOTYPE (spawn event as a boundary) · ' : ''}a player joins over a bot: ${name}`, () => {
        // Every phase of the far tier (a far slot goes in one snapshot of four), both tick parities, and a link hiccup of 0, 33 and 67 ms.
        let worstStale = 0;
        for (const late of [0, 2, 4]) {
          for (let phase = 0; phase < 8; phase++) {
            const r = big();
            r.spawnBoundary = proto;
            const bot = lastBot(r);
            place(r, bot, oldX, 12);
            r.run(24 + phase);
            const row = r.record(`big join · ${name}`, 'BotFiller.join → Match.takeOverBot', bot.slot, () => {
              const c = r.filler.join('Ana', undefined, 40)!;
              place(r, c, newX, 12);
              return c;
            }, late);
            expect(r.viewer.alive).toBe(true);
            expect(row.sameSlot).toBe(true);
            expect(row.snapshots).not.toContain('absent');
            // PROTOTYPE: the old occupant's pose is never drawn for the new one, nor a slide between them.
            if (proto) expect(row.staleMs).toBe(0);
            else worstStale = Math.max(worstStale, late === 4 ? row.staleMs : 0);
          }
        }
        // Main today: with the newcomer's first entry 67 ms late and the newcomer far away, the old pose shows (the residual case).
        if (!proto && name === 'old near, new far') expect(worstStale).toBeGreaterThan(0);
      }, 120_000);
    }
  }

  it('a player leaves a big match: the fresh bot waits for its spawn wave (dead, at the map origin) in the same slot', () => {
    for (const late of [0, 2, 4]) for (let phase = 0; phase < 8; phase++) {
      const r = big();
      const ana = r.filler.join('Ana', undefined, 40)!;
      place(r, ana, 200, 12);
      r.run(24 + phase);
      const row = r.record('big leave · old far', 'BotFiller.leave: Match.remove + rebalance → addBot (queueSpawn)', ana.slot, () => (r.filler.leave(ana.slot, 40), r.match.slots[ana.slot]), late);
      expect(row.sameSlot).toBe(true);
      expect(row.sameBody).toBe(false);
      expect(row.snapshots).not.toContain('absent');
    }
  }, 120_000);
});
