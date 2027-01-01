import { SNAPSHOT_INTERVAL_TICKS, TICK_RATE, type GameEvent, type PrivateState, type ScenarioSnapshot, type SeatState, type ServerMessage } from '@tiletrigger/shared';

type Snapshot = Extract<ServerMessage, { t: 'snapshot' }>;

/** Events that only show or sound something (tracers, impacts, blasts): skipped where nobody would see them in time. */
export const VISUAL_EVENTS: ReadonlySet<string> = new Set(['shot', 'impact', 'melee', 'arc', 'explode', 'crash', 'throw', 'hurt', 'land', 'bounce']);

/**
 * A person's shot or landed round (`q`: the input that fired it) from a snapshot the page got too late to show: its
 * picture goes, but not its word. The page that fired it drew it already and waits for this to settle what it drew
 * (ownRounds.ts: one shot, one hole); dropped, the page took the shot for one the match never fired and took its hole
 * away (2026-12-16: e2e splitscreen10 on CI, a page drawing a frame every second or so: kept 2, dropped 1, the match
 * had fired all three). Kept and marked: session.ts settles a page's own players' rounds with it and skips anyone
 * else's.
 */
export const lateEvents = new WeakSet<object>();

/** What of a late snapshot's events is kept: everything but the visual ones, and of those a person's word on their rounds (marked late). */
function history(ev: readonly GameEvent[]): GameEvent[] {
  return ev.filter((e) => {
    if (!VISUAL_EVENTS.has(e.e)) return true;
    if ((e.e === 'shot' || e.e === 'impact') && e.q !== undefined) {
      lateEvents.add(e);
      return true;
    }
    return false;
  });
}

/** Two scenario deltas as one: entity states by index (the later wins), objectives and timers the latest sent. */
function mergeScenario(a: ScenarioSnapshot | undefined, b: ScenarioSnapshot | undefined): ScenarioSnapshot | undefined {
  if (!a) return b;
  if (!b) return a;
  const out: ScenarioSnapshot = {};
  if (a.es || b.es) {
    const es = new Map<number, NonNullable<ScenarioSnapshot['es']>[number]>();
    for (const e of a.es ?? []) es.set(e[0], e);
    for (const e of b.es ?? []) es.set(e[0], e);
    out.es = [...es.values()];
  }
  const ob = b.ob ?? a.ob;
  if (ob) out.ob = ob;
  const tm = b.tm ?? a.tm;
  if (tm) out.tm = tm;
  return out;
}

/** Damage dealt longer ago than this (ticks) isn't shown any more: the page was away (within DamageNumbers' "ticks went back"). */
const DEALT_LATE_TICKS = 2 * TICK_RATE;

/**
 * A player's own state, `newer` for `older` too: whole each time, but for the damage they dealt (`dd`). A hit stays in
 * it for a few ticks only (match.ts DEALT_KEEP_TICKS, 0.13 s), so what the older one said has to be carried over, or
 * the damage number of a hit during a stutter never shows.
 */
function mergeDealt(older: PrivateState | undefined, newer: PrivateState | undefined, tick: number): PrivateState | undefined {
  if (!older?.dd || !newer) return newer;
  const has = new Set((newer.dd ?? []).map((d) => `${d[0]} ${d[3]} ${d[4]} ${d[5]}`));
  const kept = older.dd.filter((d) => d[0] > tick - DEALT_LATE_TICKS && !has.has(`${d[0]} ${d[3]} ${d[4]} ${d[5]}`));
  return kept.length ? { ...newer, dd: [...kept, ...(newer.dd ?? [])] } : newer;
}

/**
 * One snapshot standing for `older` then `newer`, as if the page had handled
 * both: every event of both in order, the scenario changes of both, Fort Wars
 * pieces from the older one when the newer didn't resend them, the damage the
 * player dealt in both; everything else
 * (positions, health, private state, the ack) is a full state and comes from
 * the newer one.
 */
export function mergeSnapshots(older: Snapshot, newer: Snapshot): Snapshot {
  const out: Snapshot = { ...newer, ev: [...older.ev, ...newer.ev] };
  const sc = mergeScenario(older.sc, newer.sc);
  if (sc) out.sc = sc;
  const me = mergeDealt(older.me, newer.me, newer.tick);
  if (me) out.me = me;
  if (newer.md && !newer.md.fp && older.md?.fp) out.md = { ...newer.md, fp: older.md.fp };
  // Interest management: players the newer one held back are still drawn from the older one. Not one whose slot
  // spawned since (the newer one's events): the older pose is whoever had the slot before, or their last life, and
  // under the newer tick it would be drawn as the newcomer's (they stay held back until a pose of their own comes).
  if (newer.hold?.length) {
    const have = new Set(newer.players.map((p) => p.s));
    for (const e of newer.ev) if (e.e === 'spawn') have.add(e.s);
    const kept = older.players.filter((p) => newer.hold!.includes(p.s) && !have.has(p.s));
    if (kept.length) {
      out.players = [...newer.players, ...kept];
      const back = new Set(kept.map((p) => p.s));
      out.hold = newer.hold.filter((s) => !back.has(s));
    }
  }
  return out;
}

/** How a page has kept up with its match's snapshots (perf runs read it as `window.__sim.backlog`). */
export interface SnapshotBacklog {
  /** Snapshots that arrived while others were still waiting, and were merged into one. */
  merged: number;
  /** The most merged into one delivery. */
  most: number;
  /** Stalls: deliveries that stood for more than LATE_SNAPSHOTS snapshots or held one over LATE_MS old, a run counted once. */
  late: number;
}

/**
 * The whole page's figures over every coalescer (the local and the network transports), for the match recording
 * (perfRecorder.ts reads them each second and resets `most`): snapshots merged, the most merged into one delivery,
 * deliveries that stood for over a second's worth (the "fell behind" warning's), and the time spent merging (ms).
 */
export const snapshotTotals = { merged: 0, most: 0, late: 0, mergeMs: 0 };

/** Snapshots the match sends a second. */
const PER_SECOND = TICK_RATE / SNAPSHOT_INTERVAL_TICKS;

/** A delivery merging more than this many snapshots (a second's worth) means the page fell well behind. */
export const LATE_SNAPSHOTS = PER_SECOND;
/** A snapshot older than this (ms, by its stamp) when it reaches the page: late, its visual events history (BR03). */
export const LATE_MS = 1000;

/**
 * Snapshots from a match running elsewhere (the sim worker) arrive as
 * messages whether or not the page keeps up. A page busy for a while (a
 * multi-second frame while models and shaders load, a slow machine with 96
 * players in view) finds hundreds queued, and handling each in full (scenario
 * colliders, vehicles, prediction replay: several milliseconds apiece) can
 * take longer than the match takes to send more: the page falls further
 * behind for good. Here the first snapshot of a burst is delivered at once;
 * any that arrive before the page's next free moment (`later`, a task queued
 * behind the ones already waiting) are merged and delivered as one, so a
 * backlog costs one snapshot's work, not hundreds. Past a second's worth,
 * the purely visual events of what is waiting are dropped (as in a hidden
 * tab), so catching up doesn't fire every shot of the last minute at once (a person's word on their own rounds is
 * kept, marked late: `lateEvents`).
 * Other messages first flush what is waiting, so the order between them is kept. Split screen's `seats` (the further
 * seats' share of a tick, sent right after its snapshot: matchHost.ts) rides with the held snapshot of its tick
 * instead, so a backlog merges there too (N01/N02, docs/perf/2026-12-20-n01-split-reconcile.md): the newest is
 * delivered right after the merged snapshot; of one whose snapshot was merged away only the damage they dealt is kept
 * (ack and private state are whole each time, the newest wins, as for the first player's own `me` in mergeSnapshots).
 */
export class SnapshotCoalescer {
  readonly backlog: SnapshotBacklog = { merged: 0, most: 0, late: 0 };
  private held: Snapshot | null = null;
  /** The `seats` of the held snapshot's tick, delivered right after it. */
  private heldSeats: Extract<ServerMessage, { t: 'seats' }> | null = null;
  /** The further seats' states as last merged, by slot: whose damage dealt goes along with the next `seats`. */
  private readonly dealt = new Map<number, PrivateState>();
  private count = 0;
  /** The oldest stamp (`at`) of what is held (Infinity: none, or none stamped). */
  private heldAt = Infinity;
  private armed = false;
  private warned = false;
  /** Whether the last snapshot delivery was late: a stall is counted once, however many deliveries catch it up. */
  private behind = false;

  constructor(
    private readonly deliver: (m: ServerMessage) => void,
    private readonly later: (fn: () => void) => void = (fn) => setTimeout(fn, 0),
    /** The clock the stamps are on (ms: the worker's `performance.timeOrigin + performance.now()`). */
    private readonly clock: () => number = () => performance.timeOrigin + performance.now(),
  ) {}

  /**
   * `at`: when the match posted it (the worker's stamp; none online). With it, a stall is measured by the age of what
   * waits, not by how many snapshots one delivery merged (GPT audit BR03: other messages split a stall's backlog into
   * groups of 30 or fewer, so a 3 s stall was counted late in 2 of 6 runs and its shots all went off after it): a
   * snapshot over LATE_MS old loses its visual events (history), and a delivery whose oldest is over it is late.
   */
  push(m: ServerMessage, at?: number): void {
    if (m.t === 'seats' && this.held && m.tick === this.held.tick) {
      const { tick } = m;
      this.heldSeats = { ...m, s: m.s.map((seat) => this.withDealt(seat, tick)) };
      return;
    }
    if (m.t !== 'snapshot') {
      this.flush();
      // (The page took the merged snapshot before its `seats` had come: what the seats dealt meanwhile goes with it now.)
      if (m.t === 'seats' && this.dealt.size) {
        const { tick } = m;
        m = { ...m, s: m.s.map((seat) => this.withDealt(seat, tick)) };
        this.dealt.clear();
      }
      this.deliver(m);
      return;
    }
    const age = at === undefined ? 0 : this.clock() - at;
    if (age >= LATE_MS && m.ev.some((e) => VISUAL_EVENTS.has(e.e))) m = { ...m, ev: history(m.ev) };
    if (!this.armed) {
      // Nothing waiting: straight through, and a marker behind whatever is queued now.
      this.armed = true;
      this.later(() => {
        this.armed = false;
        this.flush();
      });
      this.noteDelivery(age >= LATE_MS, age);
      this.deliver(m);
      return;
    }
    // Over a second behind: the shots and blasts of what is waiting are history; they would only all go off at once.
    const t0 = performance.now();
    const held = this.held && this.count >= LATE_SNAPSHOTS ? { ...this.held, ev: history(this.held.ev) } : this.held;
    this.held = held ? mergeSnapshots(held, m) : m;
    // The held tick's seats belongs to a snapshot merged away now: the new tick's own follows.
    this.heldSeats = null;
    this.count++;
    if (at !== undefined) this.heldAt = Math.min(this.heldAt, at);
    snapshotTotals.mergeMs += performance.now() - t0;
  }

  /** Deliver what is waiting (merged), if anything. */
  flush(): void {
    const m = this.held;
    if (!m) return;
    const n = this.count;
    const age = Number.isFinite(this.heldAt) ? this.clock() - this.heldAt : 0;
    this.held = null;
    this.count = 0;
    this.heldAt = Infinity;
    if (n > 1) {
      this.backlog.merged += n;
      this.backlog.most = Math.max(this.backlog.most, n);
      snapshotTotals.merged += n;
      snapshotTotals.most = Math.max(snapshotTotals.most, n);
    }
    this.noteDelivery(n > LATE_SNAPSHOTS || age >= LATE_MS, Math.max(age, (n / PER_SECOND) * 1000));
    const seats = this.heldSeats;
    this.heldSeats = null;
    if (seats) this.dealt.clear();
    this.deliver(m);
    if (seats) this.deliver(seats);
  }

  /** A further seat's state with the damage they dealt in the ones merged away before it. */
  private withDealt(seat: SeatState, tick: number): SeatState {
    const me = mergeDealt(this.dealt.get(seat.slot), seat.me, tick);
    if (me) this.dealt.set(seat.slot, me);
    return me === seat.me ? seat : { ...seat, me };
  }

  /** A snapshot delivery, late or not: a run of late ones (one stall) counts once. */
  private noteDelivery(late: boolean, behindMs: number): void {
    if (late && !this.behind) {
      this.backlog.late++;
      snapshotTotals.late++;
      if (!this.warned) {
        this.warned = true;
        console.warn(`The page fell ${(behindMs / 1000).toFixed(1)} s behind its match; what waited was merged to catch up.`);
      }
    }
    this.behind = late;
  }

  /** Drop anything waiting (the match is over). */
  clear(): void {
    this.held = null;
    this.heldSeats = null;
    this.dealt.clear();
    this.count = 0;
    this.heldAt = Infinity;
  }
}
