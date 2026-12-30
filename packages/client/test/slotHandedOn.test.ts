/**
 * N09 follow-up (docs/net/2026-12-19-n09-slot-reuse.md): a slot handed straight on. When bots fill the match, a player
 * joining (Match.takeOverBot) and a player leaving (BotFiller.leave) empty a slot and fill it again in one call, between
 * two ticks. No snapshot ever shows the slot empty, so the empty frame N09 made a boundary (staleSlotPose.test.ts)
 * never comes. A guest of a big match then drew the newcomer at the old occupant's place, carried on along the old
 * occupant's last move, for as long as the newcomer's first entry was late, and blended or carried a newcomer within
 * 6 m from the old occupant's pose.
 *
 * The fix (interpolation.ts): the snapshot's `spawn` events mark their slots (spawnedIn), and a spawn while the last
 * pose of the slot is alive is a boundary like the empty frame. A spawn after a death (the same player's next life)
 * is left exactly as it was.
 *
 * The rig is the host's loop in small (matchHost.ts / server.ts: step, a snapshot every SNAPSHOT_INTERVAL_TICKS,
 * encodeSnapshots for one guest with a delta stream), the guest's decoder and two Interpolators fed the same
 * snapshots: `fixed` with the spawn marks, as session.ts feeds it, and `plain` without them (what main drew before).
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, SNAPSHOT_INTERVAL_TICKS, SnapshotDecoder, SnapshotStream, encodeSnapshots, initPhysics, type GameEvent, type MapDocument, type PlayerSnapshot, type ServerMessage, type SnapshotBody } from '@tiletrigger/shared';
import { BotFiller, Match, initNavigation, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { Interpolator, spawnedIn, type RemotePose } from '../src/game/interpolation.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Vec = { x: number; y: number; z: number };
type Snapshot = Extract<ServerMessage, { t: 'snapshot' }>;
interface Truth {
  id: number;
  pos: Vec;
  alive: boolean;
}
/** What was drawn wrong for a slot's new occupant, in ms of screen time. */
interface Drawn {
  /** Drawn over 1.5 m from where the occupant was (or alive when they weren't, or the other way round). */
  wrongMs: number;
  /** Not drawn (waiting for a pose of their own). */
  hiddenMs: number;
  /** Furthest off (m). */
  worst: number;
}

const TICK_MS = 1000 / 60;
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** A flat strip `cx` × `cz` cells of 8 m, spawn points every other cell along it. */
function strip(cx: number, cz: number): MapDocument {
  const tiles = [];
  for (let x = 0; x < cx; x++) for (let y = 0; y < cz; y++) tiles.push({ id: `p_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
  const spawns: [number, number, number][] = [];
  for (let x = 0; x < cx; x += 2) spawns.push([x * 8, 0, ((x / 2) % cz) * 8]);
  return makeMap(tiles, spawns);
}

/** Two interpolators fed the same snapshots in order, some of them late: with the spawn marks, and without. */
class Screens {
  readonly fixed = new Interpolator();
  readonly plain = new Interpolator();
  private readonly queue: { due: number; msg: Pick<Snapshot, 'tick' | 'players' | 'hold' | 'ev'> }[] = [];
  /** tick → what each drew at that tick's time. */
  readonly drawn = new Map<number, { fixed: Map<number, RemotePose>; plain: Map<number, RemotePose> }>();

  /** A snapshot sent at `tick`, reaching the page `late` ticks later (the channel is ordered: later ones queue behind it). */
  send(tick: number, msg: Pick<Snapshot, 'tick' | 'players' | 'hold' | 'ev'>, late: number): void {
    const behind = this.queue.length ? this.queue[this.queue.length - 1]!.due : 0;
    this.queue.push({ due: Math.max(behind, tick + late), msg });
  }

  /** The frame drawn at `tick`: what has arrived is pushed, then both are sampled. */
  draw(tick: number): void {
    const now = tick * TICK_MS;
    while (this.queue.length && this.queue[0]!.due <= tick) {
      const { msg } = this.queue.shift()!;
      // As session.ts does (the snapshot case).
      this.fixed.push(msg.tick, msg.players, [], msg.hold, now, spawnedIn(msg.ev));
      this.plain.push(msg.tick, msg.players, [], msg.hold, now);
    }
    this.drawn.set(tick, { fixed: new Map(this.fixed.sample(now).map((p) => [p.slot, p])), plain: new Map(this.plain.sample(now).map((p) => [p.slot, p])) });
  }
}

class Rig {
  readonly match: Match;
  readonly filler: BotFiller;
  readonly viewer: Combatant;
  private readonly stream = new SnapshotStream();
  private readonly decoder = new SnapshotDecoder();
  readonly screens = new Screens();
  private events: GameEvent[] = [];
  private readonly ids = new WeakMap<Combatant, number>();
  private nextId = 1;
  /** tick → slot → who was in it and where, after that tick's step. */
  readonly truth = new Map<number, Map<number, Truth>>();
  /** snapshot tick → what the viewer's copy said of each slot, and its events. */
  readonly seen = new Map<number, { slots: Map<number, 'sent' | 'held'>; ev: GameEvent[] }>();
  late: (snapshotTick: number) => number = () => 0;

  /**
   * `view`: 'guest', a friend's copy (interest management and the delta stream), or 'local', the copy the host's own
   * page gets (matchHost.ts `sink.local`: everyone in every snapshot, nothing held): the host's view and the
   * split-screen seats, which share the page's one Interpolator.
   */
  constructor(map: MapDocument, readonly fill: number, private readonly view: 'guest' | 'local' = 'guest', opts: { takeBack?: boolean } = {}) {
    this.match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES }, 7);
    this.filler = new BotFiller(this.match, undefined, opts);
    this.viewer = this.filler.join('Viewer', undefined, fill)!;
  }

  id(c: Combatant): number {
    let n = this.ids.get(c);
    if (!n) this.ids.set(c, (n = this.nextId++));
    return n;
  }

  run(ticks: number): void {
    const m = this.match;
    for (let i = 0; i < ticks; i++) {
      this.events.push(...m.step());
      const at = new Map<number, Truth>();
      for (const c of m.combatants()) at.set(c.slot, { id: this.id(c), pos: { ...c.move.pos }, alive: c.alive });
      this.truth.set(m.tick, at);
      if (m.tick % SNAPSHOT_INTERVAL_TICKS === 0) {
        const body = m.snapshot(this.events);
        this.events = [];
        let msg: Pick<Snapshot, 'tick' | 'players' | 'hold' | 'ev'>;
        if (this.view === 'local') msg = { tick: body.tick, players: body.players, ev: body.ev };
        else {
          const [text] = encodeSnapshots(body, [{ slot: this.viewer.slot, ack: 0, stream: this.stream }]);
          msg = this.decoder.snapshot(JSON.parse(text!) as Snapshot);
        }
        const slots = new Map<number, 'sent' | 'held'>();
        for (const p of msg.players) slots.set(p.s, 'sent');
        for (const s of msg.hold ?? []) slots.set(s, 'held');
        this.seen.set(m.tick, { slots, ev: msg.ev });
        this.screens.send(m.tick, msg, this.late(m.tick));
      }
      this.screens.draw(m.tick);
    }
  }

  private where(slot: number, tick: number): Truth | undefined {
    const a = this.truth.get(Math.floor(tick))?.get(slot);
    const b = this.truth.get(Math.ceil(tick))?.get(slot);
    if (!a || !b || a.id !== b.id) return b ?? a;
    const t = tick - Math.floor(tick);
    return { id: b.id, alive: b.alive, pos: { x: a.pos.x + (b.pos.x - a.pos.x) * t, y: a.pos.y + (b.pos.y - a.pos.y) * t, z: a.pos.z + (b.pos.z - a.pos.z) * t } };
  }

  /**
   * The slot changes hands now (`change`, between two steps, as a host handles a join or a leave), the snapshots of
   * the next 200 ms reach the viewer `lateTicks` late, and `after` ticks are played. What each interpolator drew for
   * the slot's new occupant, from just after the first snapshot that has them, against where they really were at the
   * tick on screen (six behind, with a steady clock).
   */
  handOn(slot: number, change: () => void, lateTicks = 0, after = 40): { fixed: Drawn; plain: Drawn; first: number; changedAt: number; oldBody: Combatant } {
    const m = this.match;
    const T = m.tick;
    this.late = (t) => (t > T && t <= T + 12 ? lateTicks : 0);
    const oldBody = m.slots[slot]!;
    const oldId = this.id(oldBody);
    change();
    this.run(after);
    const first = [...this.seen.keys()].find((t) => t > T)!;
    const measure = (which: 'fixed' | 'plain'): Drawn => {
      let wrong = 0;
      let hidden = 0;
      let worst = 0;
      for (let t = T + 1; t <= T + after; t++) {
        const on = t - 6;
        if (on <= first) continue;
        const want = this.where(slot, on);
        if (!want || want.id === oldId) continue;
        const pose = this.screens.drawn.get(t)![which].get(slot);
        if (!pose) {
          hidden++;
          continue;
        }
        const off = dist(pose, want.pos);
        if (off <= 1.5 && pose.alive === want.alive) continue;
        wrong++;
        worst = Math.max(worst, off);
      }
      return { wrongMs: Math.round(wrong * TICK_MS), hiddenMs: Math.round(hidden * TICK_MS), worst: Math.round(worst * 10) / 10 };
    };
    return { fixed: measure('fixed'), plain: measure('plain'), first, changedAt: T, oldBody };
  }

  /** Whether both interpolators drew every slot the same at every tick from `from` on (but for `except`, a slot and its ticks). */
  same(from: number, except?: { slot: number; ticks: [number, number] }): boolean {
    for (const [t, d] of this.screens.drawn) {
      if (t < from) continue;
      for (const slot of new Set([...d.fixed.keys(), ...d.plain.keys()])) {
        if (except && slot === except.slot && t >= except.ticks[0] && t <= except.ticks[1]) continue;
        if (JSON.stringify(d.fixed.get(slot)) !== JSON.stringify(d.plain.get(slot))) return false;
      }
    }
    return true;
  }
}

const place = (r: Rig, c: Combatant, x: number, z = 4) => r.match.startHere(c, { pos: { x, y: 0.05, z }, yaw: 0, pitch: 0 });
/** The bot a joining player replaces: the highest slot, given the worst score by far so the fighting since can't change it. */
const lastBot = (r: Rig) => {
  const bot = r.match.combatants().filter((c) => c.kind === 'bot' && !c.away).sort((a, b) => b.slot - a.slot)[0]!;
  bot.deaths += 99;
  return bot;
};
const eventsFor = (r: Rig, tick: number, slot: number) => r.seen.get(tick)!.ev.filter((e) => 's' in e && (e as { s: number }).s === slot).map((e) => e.e);
const slotStates = (r: Rig, slot: number, from: number, to: number) => [...r.seen.entries()].filter(([t]) => t >= from && t <= to).map(([, s]) => s.slots.get(slot) ?? 'absent');

describe('a slot handed straight on: what the match does', () => {
  it('a joining player takes the removed bot\u2019s slot in the same call: no snapshot shows it empty, and the first one after carries their spawn', () => {
    for (const parity of [0, 1]) {
      const r = new Rig(strip(6, 2), 4);
      r.run(60 + parity);
      const bot = lastBot(r);
      const out = r.handOn(bot.slot, () => r.filler.join('Ana', undefined, 4));
      const now = r.match.slots[bot.slot]!;
      expect(now.name).toBe('Ana');
      expect(now).not.toBe(out.oldBody);
      expect(slotStates(r, bot.slot, out.changedAt - 4, out.changedAt + 12)).not.toContain('absent');
      expect(eventsFor(r, out.first, bot.slot)).toContain('spawn');
    }
  });

  it('a leaving player\u2019s slot goes to a fresh bot in the same call, with its spawn in the first snapshot after', () => {
    for (const parity of [0, 1]) {
      const r = new Rig(strip(6, 2), 4);
      r.run(30);
      const ana = r.filler.join('Ana', undefined, 4)!;
      r.run(30 + parity);
      const out = r.handOn(ana.slot, () => r.filler.leave(ana.slot, 4));
      const now = r.match.slots[ana.slot]!;
      expect(now.kind).toBe('bot');
      expect(now).not.toBe(out.oldBody);
      expect(slotStates(r, ana.slot, out.changedAt - 4, out.changedAt + 12)).not.toContain('absent');
      expect(eventsFor(r, out.first, ana.slot)).toContain('spawn');
    }
  });

  it('the same body going on under another hand sends no spawn: take-back, a held place, a reconnect (nothing to mark, both screens the same)', () => {
    const r = new Rig(strip(6, 2), 4, 'guest', { takeBack: true });
    r.run(30);
    const ana = r.filler.join('Ana', undefined, 5)!;
    r.run(30);
    const took = r.handOn(ana.slot, () => r.filler.leave(ana.slot, 5));
    expect(r.match.slots[ana.slot]).toBe(took.oldBody);
    expect(eventsFor(r, took.first, ana.slot)).not.toContain('spawn');
    const r2 = new Rig(strip(6, 2), 4);
    r2.run(30);
    const bea = r2.filler.join('Bea', undefined, 4)!;
    r2.run(30);
    const held = r2.handOn(bea.slot, () => r2.filler.hold(bea.slot, 'dropped', 'pk:bea', 4));
    expect(r2.match.slots[bea.slot]).toBe(held.oldBody);
    expect(eventsFor(r2, held.first, bea.slot)).not.toContain('spawn');
    const back = r2.handOn(bea.slot, () => r2.filler.reclaim('pk:bea', 'Bea'));
    expect(r2.match.slots[bea.slot]).toBe(back.oldBody);
    expect(eventsFor(r2, back.first, bea.slot)).not.toContain('spawn');
    expect(r.same(took.changedAt)).toBe(true);
    expect(r2.same(held.changedAt)).toBe(true);
  });
});

describe('a slot handed straight on: what a guest of a big match is shown', () => {
  /** 40 players on a 240 m strip, the viewer standing at one end. */
  const big = (view: 'guest' | 'local' = 'guest') => {
    const r = new Rig(strip(30, 4), 40, view);
    r.run(90);
    place(r, r.viewer, 4);
    // They only watch: the bots' own fight (their looks, so the character list, decide how it goes) must not end the case.
    r.viewer.invulnerable = true;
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
    ['old mid, new far', 90, 230],
  ];
  // Without the marks: the longest the newcomer was drawn somewhere they weren't, per case (ms), with entries 67 ms late.
  const before: Record<string, number> = {};
  for (const [name, oldX, newX] of cases) {
    it(`a player joins over a bot, ${name}: never drawn where the bot stood, nor carried on from it`, () => {
      let worstPlain = 0;
      let skipped = 0;
      // Every phase of the far tier (a far slot goes in one snapshot of four), both tick parities, and the snapshots after 0, 33 and 67 ms late.
      for (const late of [0, 2, 4]) {
        for (let phase = 0; phase < 8; phase++) {
          const r = big();
          const bot = lastBot(r);
          bot.invulnerable = true; // (as the viewer: the others' fight decides nothing here)
          place(r, bot, oldX, 12);
          r.run(24 + phase);
          // (A bot shot dead meanwhile is the next test's case.)
          if (!bot.alive) {
            skipped++;
            continue;
          }
          const out = r.handOn(
            bot.slot,
            () => {
              const c = r.filler.join('Ana', undefined, 40)!;
              expect(c.slot).toBe(bot.slot);
              place(r, c, newX, 12);
            },
            late,
          );
          expect(r.viewer.alive).toBe(true);
          expect(out.fixed.wrongMs, `${name}, ${late} ticks late, phase ${phase}`).toBe(0);
          // Waiting for their own first pose costs no more than the lateness.
          expect(out.fixed.hiddenMs).toBeLessThanOrEqual(Math.round(late * TICK_MS));
          worstPlain = Math.max(worstPlain, out.plain.wrongMs);
        }
      }
      before[name] = worstPlain;
      expect(skipped).toBeLessThanOrEqual(4);
    }, 120_000);
  }

  it('without the marks the far cases showed the old pose (what this fixes)', () => {
    expect(before['old near, new far']).toBeGreaterThan(0);
    expect(before['old mid, new far']).toBeGreaterThan(0);
    expect(before['old far, new far from it (still far)']).toBeGreaterThan(0);
    expect(before['old far, new 5 m from it']).toBeGreaterThan(0);
  });

  it('a bot lying dead when a player joins over it: its body is left lying until the newcomer\u2019s first pose, exactly as before', () => {
    for (const to of [100, 185, 20]) {
      for (const lateTicks of [0, 4]) {
        // Dead at 182 m from snapshot 20; at 40 someone else has the slot (their spawn), at `to`.
        const s = lives(64, (n) => (n < 20 ? { at: 180, alive: 1 } : n < 40 ? { at: 182, alive: 0 } : { at: to, alive: 1, spawn: n === 40 }), 60, (n) => (n >= 40 && n <= 46 ? lateTicks : 0));
        expect([...s.drawn.values()].every((d) => JSON.stringify([...d.fixed]) === JSON.stringify([...d.plain]))).toBe(true);
      }
    }
  });

  it('a player leaves a big match and the fresh bot spawns in the next tick: drawn right, with or without late entries', () => {
    for (const late of [0, 4]) for (let phase = 0; phase < 8; phase++) {
      const r = big();
      const ana = r.filler.join('Ana', undefined, 40)!;
      place(r, ana, 200, 12);
      r.run(24 + phase);
      const out = r.handOn(ana.slot, () => r.filler.leave(ana.slot, 40), late);
      expect(out.fixed.wrongMs).toBe(0);
    }
  }, 120_000);

  it('a fresh bot whose spawn wave is late (dead at the map origin across snapshots, no spawn yet): no worse than before, and right once its spawn comes', () => {
    const totals = { fixed: 0, plain: 0 };
    for (const wait of [5, 12]) {
      for (const late of [0, 4]) {
        for (let phase = 0; phase < 8; phase++) {
          const r = big();
          // Away from the origin, so the waiting bot (at the origin) is far from the viewer: held back.
          place(r, r.viewer, 200, 20);
          const ana = r.filler.join('Ana', undefined, 40)!;
          place(r, ana, 120, 12);
          r.run(24 + phase);
          let spawnAt = 0;
          const out = r.handOn(
            ana.slot,
            () => {
              r.filler.leave(ana.slot, 40);
              const bot = r.match.slots[ana.slot]!;
              expect(bot.alive).toBe(false);
              // Its wave's turn comes `wait` ticks on (as when more bots are due than a tick spawns).
              bot.respawnTick = r.match.tick + wait;
              spawnAt = bot.respawnTick;
            },
            late,
            60,
          );
          // It did wait dead across at least one snapshot, and then spawned.
          expect(r.truth.get(out.first)!.get(ana.slot)!.alive).toBe(false);
          expect(r.match.slots[ana.slot]!.alive).toBe(true);
          expect(spawnAt).toBeGreaterThan(out.first);
          expect(out.fixed.wrongMs).toBeLessThanOrEqual(out.plain.wrongMs);
          totals.fixed += out.fixed.wrongMs;
          totals.plain += out.plain.wrongMs;
        }
      }
    }
    expect(totals.fixed).toBeLessThanOrEqual(totals.plain);
  }, 120_000);

  it('the host\u2019s own view and split-screen seats (everyone in every snapshot): the same picture as before, but for a newcomer within 6 m, who is no longer blended from the bot', () => {
    for (const [name, oldX, newX] of cases) {
      for (const late of [0, 4]) {
        const r = big('local');
        const bot = lastBot(r);
        place(r, bot, oldX, 12);
        r.run(24);
        const out = r.handOn(
          bot.slot,
          () => {
            const c = r.filler.join('Ana', undefined, 40)!;
            place(r, c, newX, 12);
          },
          late,
        );
        expect(slotStates(r, bot.slot, out.changedAt - 4, out.changedAt + 12).every((s) => s === 'sent')).toBe(true);
        expect(out.fixed.wrongMs).toBe(0);
        const near = Math.abs(newX - oldX) < 6;
        // Over 6 m: nothing differs anywhere. Within 6 m: only that slot, only while the frame pair around the change is on screen.
        if (!near) expect(r.same(0), name).toBe(true);
        else expect(r.same(0, { slot: bot.slot, ticks: [out.changedAt, out.first + 6 + late + SNAPSHOT_INTERVAL_TICKS] }), name).toBe(true);
      }
    }
    // A leave, and a small match (a guest of one gets everyone too).
    const r = big('local');
    const ana = r.filler.join('Ana', undefined, 40)!;
    r.run(24);
    r.handOn(ana.slot, () => r.filler.leave(ana.slot, 40));
    expect(r.same(0, { slot: ana.slot, ticks: [0, 0] })).toBe(true);
  }, 120_000);
});

/**
 * The same player's next life. An ordinary death and respawn sends `spawn` too, so the marks must change nothing
 * there: the body lies where it fell until the first pose of the new life, as before. Snapshots written by hand (the
 * match has no way to kill on demand), through the real encoder and decoder: `total` players, the viewer at the origin,
 * the rest 170 m away, slot 1 as `slot1` says for snapshot n (tick 2n).
 */
function lives(total: number, slot1: (n: number) => { at: number; alive: 0 | 1; spawn?: boolean } | null, last: number, late: (n: number) => number): Screens {
  const stream = new SnapshotStream();
  const decoder = new SnapshotDecoder();
  const screens = new Screens();
  const at = (s: number, x: number, alive: 0 | 1 = 1): PlayerSnapshot => ({ s, p: [x, 0, 0], vy: 0, yaw: 0, pitch: 0, hp: alive ? 100 : 0, ar: 0, alive, g: 1, w: 1, pu: 0 });
  for (let tick = 1; tick <= 2 * last + 12; tick++) {
    const n = tick / 2;
    if (Number.isInteger(n) && n <= last) {
      const players = [at(0, 0)];
      const one = slot1(n);
      if (one) players.push(at(1, one.at, one.alive));
      for (let s = 2; s < total; s++) players.push(at(s, 170));
      const body: SnapshotBody = { tick, phase: 'playing', timeLeft: 0, players, score: [], ev: one?.spawn ? [{ e: 'spawn', s: 1 }] : [], pr: [], pk: [], np: [] };
      const [text] = encodeSnapshots(body, [{ slot: 0, ack: n, stream }]);
      screens.send(tick, decoder.snapshot(JSON.parse(text!) as Snapshot), late(n));
    }
    screens.draw(tick);
  }
  return screens;
}

describe('the same player\u2019s next life is drawn exactly as before', () => {
  const sameAll = (s: Screens) => [...s.drawn.values()].every((d) => JSON.stringify([...d.fixed]) === JSON.stringify([...d.plain]));
  // Alive at 180 m, dead there from snapshot 20, the next life from snapshot 40 at `to`.
  const life = (to: number) => (n: number) => (n < 20 ? { at: 180 + n * 0.1, alive: 1 as const } : n < 40 ? { at: 182, alive: 0 as const } : { at: to, alive: 1 as const, spawn: n === 40 });

  for (const total of [3, 33, 64]) {
    it(`${total} players: a death and a respawn far off, close by and next to the viewer, on time and late`, () => {
      for (const to of [100, 185, 20, 240]) {
        for (const lateTicks of [0, 2, 4]) {
          const s = lives(total, life(to), 60, (n) => (n >= 40 && n <= 46 ? lateTicks : 0));
          expect(sameAll(s), `respawn at ${to} m, ${lateTicks} ticks late`).toBe(true);
          // And the picture itself: lying dead before, alive at the new place after, never missing in between.
          const poses = [...s.drawn.entries()].filter(([t]) => t >= 60 && t <= 110).map(([, d]) => d.fixed.get(1));
          expect(poses.every((p) => p !== undefined)).toBe(true);
          expect(poses.every((p) => (p!.alive ? Math.abs(p!.x - to) < 0.01 : Math.abs(p!.x - 182) < 0.01))).toBe(true);
        }
      }
    });
  }

  it('a respawn seen only after a hold (dead in the last entry we have, alive in the next): still no boundary', () => {
    // 64 players, slot 1 far: one entry in four. Dead from snapshot 21, the next life from 23: at most one dead entry seen.
    for (let shift = 0; shift < 4; shift++) {
      const s = lives(64, (n) => (n < 21 + shift ? { at: 180, alive: 1 } : n < 23 + shift ? { at: 180, alive: 0 } : { at: 100, alive: 1, spawn: n === 23 + shift }), 50, () => 0);
      const dead = [...s.drawn.values()].some((d) => d.plain.get(1)?.alive === false);
      // Where a dead entry was seen, the two agree throughout; where the whole death fell inside a hold, the spawn is
      // a boundary (the last pose we have is alive): the old place is not carried on from.
      if (dead) expect(sameAll(s)).toBe(true);
      else for (const d of s.drawn.values()) expect(d.fixed.get(1) === undefined || Math.abs(d.fixed.get(1)!.x - 180) < 0.01 || Math.abs(d.fixed.get(1)!.x - 100) < 0.01).toBe(true);
    }
  });
});
