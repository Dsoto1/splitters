import { SHOT_TRIGGER, type GameEvent, type Tuple3, type Vec3 } from '@tiletrigger/shared';
import type { HoleRef } from './impactVisuals.ts';

/**
 * Your own rounds, drawn the moment you fire, and the match's word on where they went (owner, 2026-12-05: "Heavy
 * Revolver sometimes leaves two bullet holes for one shot", two holes 3 cm apart on a wall).
 *
 * Your page draws each round you fire at once, from its prediction, and its hole where it lands. The match's `shot`
 * (and, for a round still flying then, `impact`) event says where it really went. Before, your page kept the
 * predicted hole and also drew every surface the match's round went through or glanced off (`pn`): a revolver round
 * through a wall left the match's hole beside the predicted one, a few centimetres apart because the prediction rolled
 * its own spread (now both roll the same: gunplay.ts shotRoll). Now the match's word settles each round: a surface it
 * names where your round landed is that round's own hole (kept, slid onto the match's point when it is a level hole a
 * little off); a surface it names that no round of yours reached is drawn; a round of yours the match put somewhere
 * else (or into a body) loses its hole, or lands with nothing if it is still in the air. One shot, one hole; a
 * shotgun's pellets one each.
 */

/** A drawn landing within this of a surface the match names is the same hole (m). */
export const SAME_HOLE_M = 0.3;
/** How long a shot waits for the match's word on its rounds still flying (s): their longest flight and a round trip. */
const KEEP_S = 6;
/** How long a shot waits for the match's shot at all (s): past it the match never fired it, and its holes go. */
const ANSWER_S = 2;
/**
 * The match fires a shot of yours on a later (or earlier) input than your page did when the two disagreed on when the
 * gun was ready (a raise, a reload, a correction): within this many inputs it is that shot all the same.
 */
const PAIR_TICKS = 30;

/** One round of yours as drawn: where it ends, its hole once landed, and what the match said. */
export interface OwnRound {
  /** Where the drawn round ends (the prediction's end of it). */
  readonly end: Vec3;
  /** It has landed (drawn), and the hole it left (null: none). */
  landed: boolean;
  hole: HoleRef | null;
  /** The match put it elsewhere: it lands with nothing, its hole (if landed) taken away. */
  dropped: boolean;
  /** The match has spoken for it (kept or dropped). */
  settled: boolean;
}

/** A round landed as drawn (GameView.landOwn): its hole, for the match's word. */
export function landed(r: OwnRound, hole: HoleRef | null): void {
  r.landed = true;
  r.hole = hole;
}

/** What drawing the match's word needs: take a hole away, slide a level hole along its face. */
export interface HoleEditor {
  removeHole(ref: HoleRef): void;
  moveHole(ref: HoleRef, by: Vec3): boolean;
}

/** How each round of a shot stopped, as the match says: on a surface (at `to`), in a body, still flying, or nowhere. */
export type RoundStop = { kind: 'surface'; at: Vec3 } | { kind: 'body' } | { kind: 'flying' } | { kind: 'gone' };

interface Shot {
  readonly seq: number;
  readonly trigger: number;
  readonly at: number;
  readonly rounds: OwnRound[];
  /** The input the match fired it on, once its shot event came (`q`; its impacts name it). */
  answered?: number;
}

const v = (t: Tuple3): Vec3 => ({ x: t[0], y: t[1], z: t[2] });
const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** The `shot` event's word, round by round (its `to`, `hit` and `fl`), and the surfaces it passed (`pn`). */
export function shotStops(ev: { to: Tuple3[]; hit: (number | null)[]; fl?: number[] }): RoundStop[] {
  const flying = new Set(ev.fl ?? []);
  return ev.to.map((t, i) => (flying.has(i) ? { kind: 'flying' } : (ev.hit[i] ?? null) !== null ? { kind: 'body' } : { kind: 'surface', at: v(t) }));
}

/**
 * The match's word on a round of this screen's from a snapshot the page got too late to show (snapshotMerge.ts
 * lateEvents): it settles the record of what the page drew (a hole kept, slid or taken away) and draws nothing new:
 * no sound, marker, tracer, splash or hole, so a long stall doesn't fire a burst of the player's own automatic fire
 * (BR03; Reduce flashing). `rounds`: the record of whoever on this screen fired it (null: nobody here).
 */
export function settleLate(ev: GameEvent, rounds: OwnRounds | null, now: number): void {
  if (!rounds) return;
  // (With the surfaces it passed, `pn`: a round this page drew stopping on a wall the match's went through is still
  // that round's hole. The surfaces no round reached are left undrawn, and so not counted drawn.)
  const marks = ev.e === 'shot' || ev.e === 'impact' ? (ev.pn ?? []).map(v) : [];
  const left =
    ev.e === 'shot' ? rounds.shot(ev.q, ev.alt ? SHOT_TRIGGER.alt : ev.off ? SHOT_TRIGGER.off : SHOT_TRIGGER.primary, shotStops(ev), marks, now)
    : ev.e === 'impact' ? rounds.impact(ev.q, ev.gone ? { kind: 'gone' } : ev.hit !== null ? { kind: 'body' } : { kind: 'surface', at: v(ev.to) }, marks, now)
    : null;
  if (left) rounds.tally.drawn -= left.length;
}

export class OwnRounds {
  private shots: Shot[] = [];
  /** Rounds kept, slid, dropped, and surfaces drawn from the match's word (tests and the e2e flow). */
  readonly tally = { kept: 0, slid: 0, dropped: 0, drawn: 0 };

  constructor(private readonly holes: HoleEditor) {}

  /** You fired: one record per round drawn (`ends`), under the input that fired it and its trigger (SHOT_TRIGGER). */
  fired(seq: number, trigger: number, ends: readonly Vec3[], now: number): OwnRound[] {
    this.expire(now);
    const rounds = ends.map((end) => ({ end: { ...end }, landed: false, hole: null, dropped: false, settled: false }));
    this.shots.push({ seq, trigger, at: now, rounds });
    return rounds;
  }

  /**
   * The match's `shot` event for a shot of yours: returns the surfaces to draw (ones no round of yours reached; all
   * of them for a shot this page never drew), or null with no `q` (the caller draws as before).
   */
  shot(seq: number | undefined, trigger: number, stops: readonly RoundStop[], marks: readonly Vec3[], now: number): Vec3[] | null {
    if (seq === undefined) return (this.expire(now), null);
    // No rounds of its own (a projectile gun's, the Repulsion Cannon's wave): it answers none of yours. Paired by input
    // alone it took a hole of the gun fired before or after it. (A round still flying has its stop, so it isn't empty.)
    if (!stops.length && !marks.length) return (this.expire(now), []);
    // Paired before the others age: an answer that comes late (a page that stalled, a slow machine running every seat)
    // is still its own shot's, not a stranger's two seconds on (2026-12-14: a slow runner's answers came past
    // ANSWER_S, so expiring first dropped the very shot being answered and drew its hole again).
    const open = this.shots.filter((s) => s.answered === undefined && s.trigger === trigger && Math.abs(s.seq - seq) <= PAIR_TICKS);
    // The one fired on the same input; else the nearest before it, else after it.
    const shot = open.find((s) => s.seq === seq) ?? open.filter((s) => s.seq < seq).pop() ?? open.find((s) => s.seq > seq);
    const surfaces = [...marks];
    stops.forEach((s) => {
      if (s.kind === 'surface') surfaces.push(s.at);
    });
    if (!shot) {
      this.expire(now);
      this.tally.drawn += surfaces.length;
      return surfaces;
    }
    shot.answered = seq;
    this.expire(now);
    // Shots of yours from before it the match never answered: it didn't fire them (the gun wasn't ready there), so
    // they leave no hole.
    for (const s of this.shots) if (s.answered === undefined && s.trigger === trigger && s.seq < shot.seq) this.unanswered(s);
    const draw = this.settle(shot.rounds, surfaces);
    // The rest: still flying there waits for its impact; anything else the match put elsewhere.
    shot.rounds.forEach((r, i) => {
      if (r.settled) return;
      if (stops[i]?.kind === 'flying') return;
      this.drop(r);
    });
    // A round the match has but this page didn't draw (stops past the drawn rounds) is drawn by its surfaces above.
    return draw;
  }

  /** The match's `impact` event for a round of yours that was still flying: the surfaces to draw (null: no `q`). */
  impact(seq: number | undefined, stop: RoundStop, marks: readonly Vec3[], now: number): Vec3[] | null {
    if (seq === undefined) return (this.expire(now), null);
    // (Its rounds found before the old shots are forgotten: a late impact still settles its own round.)
    const waiting = this.shots.filter((s) => s.answered === seq).flatMap((s) => s.rounds.filter((r) => !r.settled));
    this.expire(now);
    const surfaces = [...marks];
    if (stop.kind === 'surface') surfaces.push(stop.at);
    if (!waiting.length) {
      this.tally.drawn += surfaces.length;
      return surfaces;
    }
    const draw = this.settle(waiting, surfaces);
    // One bullet landed: when none of the waiting rounds is its, the one nearest where it ended goes.
    if (!waiting.some((r) => r.settled)) {
      const end = stop.kind === 'surface' ? stop.at : null;
      const r = end ? waiting.reduce((a, b) => (dist(b.end, end) < dist(a.end, end) ? b : a)) : waiting[0]!;
      this.drop(r);
    }
    return draw;
  }

  /** Pair the match's surfaces with your rounds' ends (nearest first); returns the surfaces no round reached. */
  private settle(rounds: readonly OwnRound[], surfaces: readonly Vec3[]): Vec3[] {
    const draw: Vec3[] = [];
    for (const at of surfaces) {
      let best: OwnRound | null = null;
      let bestD = SAME_HOLE_M;
      for (const r of rounds) {
        if (r.settled) continue;
        const d = dist(r.end, at);
        if (d <= bestD) {
          best = r;
          bestD = d;
        }
      }
      if (!best) {
        draw.push(at);
        this.tally.drawn++;
        continue;
      }
      best.settled = true;
      this.tally.kept++;
      // A little off (the shooter's eye or aim a touch different there): the level hole slides onto the match's point.
      if (bestD > 0.005 && best.landed && best.hole && this.holes.moveHole(best.hole, { x: at.x - best.end.x, y: at.y - best.end.y, z: at.z - best.end.z })) this.tally.slid++;
    }
    return draw;
  }

  private drop(r: OwnRound): void {
    r.settled = true;
    r.dropped = true;
    this.tally.dropped++;
    if (r.hole) {
      this.holes.removeHole(r.hole);
      r.hole = null;
    }
  }

  /** A shot the match never fired: its rounds drop (their holes go, or they land with nothing). */
  private unanswered(s: Shot): void {
    s.answered = -1;
    for (const r of s.rounds) if (!r.settled) this.drop(r);
  }

  /** Shots unanswered past ANSWER_S were never fired by the match; answered ones still waiting on a round are forgotten after KEEP_S. */
  private expire(now: number): void {
    for (const s of this.shots) if (s.answered === undefined && now - s.at > ANSWER_S * 1000) this.unanswered(s);
    if (this.shots.length && now - this.shots[0]!.at > KEEP_S * 1000) this.shots = this.shots.filter((s) => now - s.at <= KEEP_S * 1000);
  }

  /** Shots waiting for the match's word (tests; `now` ages the unanswered ones first). */
  waitingAt(now: number): number {
    this.expire(now);
    return this.waiting;
  }

  get waiting(): number {
    return this.shots.filter((s) => s.rounds.some((r) => !r.settled)).length;
  }
}
