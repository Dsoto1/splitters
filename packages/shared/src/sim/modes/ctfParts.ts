import { horizontalDistance, type Vec3 } from '../../math.ts';
import { playbookFor } from '../../bots/playbooks.ts';
import { FLAG_CARRIED, FLAG_HOME } from '../../protocol.ts';
import { TICK_RATE } from '../constants.ts';
import type { Combatant } from '../match.ts';
import type { FlagRt } from './ctf.ts';
import type { BotGoal } from './types.ts';

/**
 * Capture the Flag: who does what while a side has the enemy flag out (owner, 2026-12-28: with both flags away on
 * St. Jasper's the bots moved as one wall behind their carrier; docs/BOTS.md, "Escort and recovery"). Before, every
 * attacker had the carrier's own place as its goal. Now a side with enough attackers shares them out:
 * - guards: two or three beside the carrier, off its line; they touch the flag again when it is dropped;
 * - vanguard: ahead on its way home; flankers: to either side of it; rear guard: behind it, free to stop and fight;
 * - recovery: with our own flag away too, a third of them go after its carrier at once, some straight at it, some to its
 *   way home ahead of it; half of them once our carrier is home and
 *   only waits for the flag, and more the longer it waits.
 * Each has a place of its own along the way, counted from the carrier. Worked out with the rest of the plan, a few times
 * a second: one route search every couple of seconds per flag that is away, none per bot. A bot changes its part one at a
 * time. Smaller sides keep the old rule (escorts close by, the rest a little further back).
 */
export type CtfPart = 'guard' | 'van' | 'flank' | 'rear' | 'recover';

const P = playbookFor('core.ctf').ctf!.parts;
/** Longest a way home is kept before it is searched again (ticks), and how far (m) its carrier may leave it before that. */
const WAY_TICKS = TICK_RATE * 2;
const WAY_OFF = 12;
/** How much (m) of the way it has come by is kept, for the places behind it. */
const TRAIL = 45;
/** A place moves on once the one it should have is this far off (m): a guard's sooner, as it keeps beside its carrier. */
const MOVE_ON = 5;
const MOVE_ON_GUARD = 2;
/** With this many bots or more besides the guards and the recovery there are flankers and a rear guard; fewer clear the way and watch behind. */
const FLANK_FROM = 5;
/** A bot keeps its part at least this long (ticks) before it is moved to fill another's place (a guard's is filled at once). */
const KEEP = TICK_RATE * 4;
/** Nobody in sight for this long (ticks): out of the fight, and back to its place. */
const FIGHT = TICK_RATE * 2;
/** Places this far (m) to the side are checked for a short way there from the route: across a wall they are given up for the route itself. */
const SIDE_CHECK = 8;

interface Seat {
  part: CtfPart;
  /** Its number within the part (the lowest free one when it joined): which place it has. */
  k: number;
  /** When it was given the part (tick). */
  since: number;
  spot: Vec3 | null;
  /** Where that place was meant to be, before it was moved onto the floor. */
  meant: Vec3 | null;
}

interface Way {
  pts: Vec3[];
  at: number;
}

/**
 * How many of `n` bots have each part. `away`: our own flag is away too; `waited`: how long (s) our carrier has
 * been home waiting for it, null: it isn't. The longer it waits the more go after our flag, up to `recoverMost` (two sides
 * that each kept half at home stood off for seven minutes).
 */
export function ctfPartCounts(n: number, away: boolean, waited: number | null): Record<CtfPart, number> {
  // (Home, the base's defenders stand round it: one guard is enough.)
  const guard = Math.min(n, waited !== null ? 1 : n >= P.bigFrom ? P.bigGuards : P.guards);
  const share = waited === null ? P.recover : Math.min(P.recoverMost, P.recoverWaiting + (waited / 10) * 0.1);
  const recover = away ? Math.min(n - guard, Math.max(1, Math.round(n * share))) : 0;
  const rest = n - guard - recover;
  if (rest < FLANK_FROM) return { guard, recover, van: Math.ceil(rest / 2), flank: 0, rear: Math.floor(rest / 2) };
  const van = Math.round(rest * P.van);
  const flank = Math.round(rest * P.flank);
  return { guard, recover, van, flank, rear: rest - van - flank };
}

/** A place on the way: this far along it from the carrier (m, ahead is positive) and to its side (right is positive). */
export function ctfPartPlace(part: CtfPart, k: number): { along: number; across: number } {
  const row = Math.floor(k / 3);
  const side = k % 2 ? 1 : -1;
  switch (part) {
    case 'guard':
      return [{ along: 5, across: 4 }, { along: 3, across: -4 }, { along: -5, across: 3 }][k % 3]!;
    case 'van':
      return { along: 18 + row * 13, across: [0, -8, 8][k % 3]! };
    case 'flank':
      return { along: 4 + Math.floor(k / 2) * 12, across: side * (16 + (Math.floor(k / 2) % 2) * 6) };
    case 'rear':
      return { along: -(12 + Math.floor(k / 2) * 8), across: side * 5 };
    // (Every third goes straight for the thief: ctfPartGoal.)
    case 'recover':
      return { along: 14 + row * 14, across: k % 3 === 1 ? 6 : -6 };
  }
}

/** The point `along` metres on from where `from` is on the way, and `across` to its side; before its start, back in a straight line, past its end a few metres on. */
export function placeOnWay(pts: readonly Vec3[], from: Vec3, along: number, across: number): { on: Vec3; at: Vec3 } | null {
  if (pts.length < 2) return null;
  // Where it is on the way: the nearest point of it.
  let s0 = 0;
  let best = Infinity;
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const t = len > 0 ? Math.max(0, Math.min(1, ((from.x - a.x) * dx + (from.z - a.z) * dz) / (len * len))) : 0;
    const d = Math.hypot(a.x + dx * t - from.x, a.z + dz * t - from.z) + Math.abs(a.y + (b.y - a.y) * t - from.y);
    if (d < best) {
      best = d;
      s0 = s + len * t;
    }
    s += len;
  }
  const want = Math.min(s + 6, s0 + along);
  s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len > 0 && (want <= s + len || i === pts.length - 1)) {
      const t = (want - s) / len;
      const ux = (b.x - a.x) / len;
      const uz = (b.z - a.z) / len;
      const on = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * Math.max(0, Math.min(1, t)), z: a.z + (b.z - a.z) * t };
      return { on, at: { x: on.x - uz * across, y: on.y, z: on.z + ux * across } };
    }
    s += len;
  }
  return null;
}

/** The last TRAIL metres of `pts` up to where `at` is on it (none when it has left it). */
function walked(pts: readonly Vec3[], at: Vec3): Vec3[] {
  const on = placeOnWay(pts, at, 0, 0)?.on;
  if (!on || horizontalDistance(on, at) > WAY_OFF) return [];
  const out: Vec3[] = [];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!;
    const b = pts[i]!;
    const len = horizontalDistance(a, b);
    // The leg it is on: everything before it is behind.
    if (len > 0 && Math.abs(horizontalDistance(a, on) + horizontalDistance(on, b) - len) < 0.05) {
      out.push(a);
      break;
    }
    out.push(a);
  }
  let from = out.length;
  for (let last = on; from > 0 && s < TRAIL; from--) {
    s += horizontalDistance(out[from - 1]!, last);
    last = out[from - 1]!;
  }
  return out.slice(from);
}

export class CtfParts {
  /** Per team with the enemy flag out: each of its attackers' part and place. */
  readonly teams = new Map<string, Map<number, Seat>>();
  /** Per flag that is away: the way home of whoever has it. */
  private readonly ways = new Map<string, Way>();
  /** Per team whose carrier is home and waits for its own flag: since when (tick). */
  private readonly waiting = new Map<string, number>();
  private turn = 0;
  private tick = 0;

  constructor(
    private readonly route: (a: Vec3, b: Vec3) => Vec3[] | null,
    private readonly floor: (p: Vec3, reach: number) => Vec3 | null,
  ) {}

  seat(c: Combatant): Seat | undefined {
    return c.faction ? this.teams.get(c.faction)?.get(c.slot) : undefined;
  }

  /** Whether this side has its bots shared out now. */
  has(team: string | null): boolean {
    return !!team && this.teams.has(team);
  }

  /** A few times a second, with the plan. `attacks`: a bot that isn't one of the defenders. */
  update(tick: number, everyone: readonly Combatant[], flags: readonly FlagRt[], attacks: (c: Combatant) => boolean): void {
    this.turn++;
    this.tick = tick;
    for (const own of flags) {
      const enemy = flags.find((f) => f !== own);
      if (!enemy) return;
      const team = own.team;
      const side = everyone.filter((c) => c.faction === team && c.kind === 'bot' && c.bot && attacks(c) && c.slot !== enemy.carrier);
      // (By the line-up, not by who is alive this moment, so a side doesn't change its whole plan with one death.)
      if (enemy.state === FLAG_HOME || side.length < P.from) {
        this.teams.delete(team);
        this.waiting.delete(team);
        continue;
      }
      this.share(tick, team, own, enemy, side.filter((c) => c.alive));
    }
  }

  private share(tick: number, team: string, own: FlagRt, enemy: FlagRt, side: readonly Combatant[]): void {
    const away = own.state !== FLAG_HOME;
    // Home, and only waiting for our flag (with some play between the two, so it isn't in and out of it at the edge).
    const wait = away && enemy.state === FLAG_CARRIED && horizontalDistance(enemy.pos, own.base) < (this.waiting.has(team) ? P.home + 6 : P.home);
    if (!wait) this.waiting.delete(team);
    else if (!this.waiting.has(team)) this.waiting.set(team, tick);
    const want = ctfPartCounts(side.length, away, wait ? (tick - this.waiting.get(team)!) / TICK_RATE : null);
    let seats = this.teams.get(team);
    const first = !seats;
    if (!seats) this.teams.set(team, (seats = new Map()));
    const alive = new Map(side.map((c) => [c.slot, c]));
    for (const slot of seats.keys()) if (!alive.has(slot)) seats.delete(slot);
    const have: Record<CtfPart, number> = { guard: 0, van: 0, flank: 0, rear: 0, recover: 0 };
    for (const s of seats.values()) have[s.part]++;
    const give = (c: Combatant, part: CtfPart) => {
      const old = seats.get(c.slot);
      if (old) have[old.part]--;
      const taken = new Set([...seats].filter(([slot, s]) => slot !== c.slot && s.part === part).map(([, s]) => s.k));
      let k = 0;
      while (taken.has(k)) k++;
      seats.set(c.slot, { part, k, since: tick, spot: null, meant: null });
      have[part]++;
    };
    const toHome = (c: Combatant) => horizontalDistance(c.move.pos, own.base);
    const nearest = (list: readonly Combatant[], p: Vec3) => list.reduce<Combatant | null>((b, c) => (!b || horizontalDistance(c.move.pos, p) < horizontalDistance(b.move.pos, p) ? c : b), null);
    const free = () => side.filter((c) => !seats.has(c.slot));
    // Too many guards (the carrier is home among the defenders): one at a time to the ways in.
    if (!first && have.guard > want.guard) {
      const last = side.filter((c) => seats.get(c.slot)?.part === 'guard').sort((a, b) => seats.get(b.slot)!.k - seats.get(a.slot)!.k)[0];
      if (last) give(last, 'van');
    }
    // Guards: whoever is nearest the flag. All at once when it is taken, one at a time as they fall.
    const cover = side.filter((c) => !['guard', 'recover'].includes(seats.get(c.slot)?.part ?? ''));
    for (let i = first ? want.guard : 1; i > 0 && have.guard < want.guard; i--) {
      const c = nearest(cover.filter((x) => seats.get(x.slot)?.part !== 'guard'), enemy.pos);
      if (!c) break;
      give(c, 'guard');
    }
    // Those without a part yet (the flag just taken; back from a respawn). After our flag first, whoever is nearest the
    // thief or its way; then by how far on they are toward home: the furthest ahead clear the way, the last watch behind.
    if (away) {
      const thief = this.cutOff(tick, own);
      while (have.recover < want.recover) {
        const c = nearest(free(), thief);
        if (!c) break;
        give(c, 'recover');
      }
    }
    // The rest by how far on they are toward home: when the flag is taken the furthest ahead clear the way and the last
    // watch behind; somebody back from their spawn is ahead of it and goes there.
    const total = Math.max(1, want.van + want.flank + want.rear);
    free()
      .sort((a, b) => toHome(a) - toHome(b) || a.slot - b.slot)
      .forEach((c, i) => {
        if (!first && toHome(c) < horizontalDistance(enemy.pos, own.base)) return give(c, 'van');
        const order: CtfPart[] = i < total / 2 ? ['van', 'flank', 'rear', 'recover'] : ['flank', 'rear', 'van', 'recover'];
        give(c, order.find((p) => have[p] < want[p]) ?? 'van');
      });
    // Changes as the flags move and bots fall, one bot at a time: the place most wanting is filled by the nearest of
    // those a part has too many of (not by whoever comes back from their spawn furthest away).
    if (!first && this.turn % 2 === 0) {
      const from = (p: CtfPart) => (p === 'recover' ? this.cutOff(tick, own) : p === 'rear' ? enemy.base : enemy.pos);
      const lacks = (['recover', 'van', 'flank', 'rear'] as const).reduce((a, b) => (want[b] - have[b] > want[a] - have[a] ? b : a));
      // (Spare: more than wanted; the recovery's by two while our flag is still away, so nobody goes to and fro.)
      const spare = (p: CtfPart) => p !== 'guard' && p !== lacks && have[p] > want[p] + (p === 'recover' && away ? 1 : 0);
      if (want[lacks] > have[lacks]) {
        const c = nearest(side.filter((x) => { const q = seats.get(x.slot)!; return spare(q.part) && (tick - q.since >= KEEP || q.part === 'van' || lacks === 'recover'); }), from(lacks));
        if (c) give(c, lacks);
      }
    }
    this.place(tick, team, own, enemy, wait, seats, alive);
  }

  /** Where to look for bots to go after our flag: a little ahead of the thief on its way. */
  private cutOff(tick: number, own: FlagRt): Vec3 {
    const w = this.ways.get(own.team);
    // (Not the way of a carry long over.)
    return (w && tick - w.at < WAY_TICKS * 2 ? placeOnWay(w.pts, own.pos, 15, 0)?.on : null) ?? own.pos;
  }

  /** The way home for the flag `f` from where it is: kept for a couple of seconds, searched again sooner when its carrier leaves it. */
  private wayOf(tick: number, f: FlagRt, to: Vec3, key: string): Vec3[] {
    let w = this.ways.get(key);
    const on = w && placeOnWay(w.pts, f.pos, 0, 0)?.on;
    if (!w || tick - w.at >= WAY_TICKS || (tick - w.at >= WAY_TICKS / 4 && on && horizontalDistance(on, f.pos) > WAY_OFF)) {
      const pts = this.route(f.pos, to);
      const fresh = w && tick - w.at < WAY_TICKS * 2 ? w.pts : null;
      // The stretch it has come by stays on it, for those behind. (No route from here, in mid-air: the way it had, else straight.)
      if (pts && pts.length > 1) w = { pts: [...(fresh ? walked(fresh, f.pos) : []), ...pts], at: tick };
      else w = { pts: fresh ?? [{ ...f.pos }, { ...to }], at: tick };
      this.ways.set(key, w);
    }
    return w.pts;
  }

  private place(tick: number, team: string, own: FlagRt, enemy: FlagRt, wait: boolean, seats: Map<number, Seat>, alive: ReadonlyMap<number, Combatant>): void {
    // Home and waiting: the places are counted out from the base, along the way the enemy comes.
    const way = wait ? this.wayOf(tick, { ...enemy, pos: own.base }, enemy.base, `${team} base`) : this.wayOf(tick, enemy, own.base, enemy.team);
    const from = wait ? own.base : enemy.pos;
    // (A thief already home waits there: straight at it, each by a lane of its own.)
    const thiefWay = own.state === FLAG_CARRIED && horizontalDistance(own.pos, enemy.base) > P.home ? this.wayOf(tick, own, enemy.base, own.team) : null;
    for (const [slot, s] of seats) {
      const c = alive.get(slot);
      if (!c) continue;
      const at = ctfPartPlace(s.part, s.k);
      const p = s.part === 'recover' ? (thiefWay ? placeOnWay(thiefWay, own.pos, at.along, at.across) : null) : placeOnWay(way, from, wait ? Math.abs(at.along) : at.along, at.across);
      if (!p) {
        s.spot = s.meant = null;
        continue;
      }
      if (s.spot && s.meant && horizontalDistance(s.meant, p.at) < (s.part === 'guard' ? MOVE_ON_GUARD : MOVE_ON)) continue;
      // (Not all in the same moment; a new one at once.)
      if (s.spot && s.part !== 'guard' && (this.turn + slot) % 3) continue;
      s.meant = p.at;
      // (Riding: the way itself.)
      if (c.mount) {
        s.spot = { ...p.on };
        continue;
      }
      const half = { x: (p.at.x + p.on.x) / 2, y: p.at.y, z: (p.at.z + p.on.z) / 2 };
      s.spot = this.beside(p.on, p.at) ?? this.beside(p.on, half) ?? this.floor(p.on, 2.5) ?? { ...from };
    }
  }

  /**
   * On a dash for a thief who is home with our flag: every third of the recovery, as a run group goes for the flag
   * (ctfBots.ts updateRuns): it notices only what is in its way. Without them the two sides' recoveries held each other
   * up in the middle and nobody came near either thief for minutes.
   */
  dashes(c: Combatant, own: FlagRt, enemy: FlagRt): boolean {
    const s = this.seat(c);
    return s?.part === 'recover' && s.k % 3 === 0 && own.state === FLAG_CARRIED && horizontalDistance(own.pos, enemy.base) <= P.home;
  }

  /** The floor at a place beside the way, if there is one with a short way to it (null: water, a drop, the far side of a wall). */
  private beside(on: Vec3, at: Vec3): Vec3 | null {
    const f = this.floor(at, 2.5);
    const d = f ? horizontalDistance(on, f) : 0;
    if (!f || d < SIDE_CHECK) return f;
    const pts = this.route(on, f);
    if (!pts) return null;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += horizontalDistance(pts[i - 1]!, pts[i]!);
    return len <= d * 2 + 6 ? f : null;
  }

  /**
   * Whether a bot is to keep to its place now (`push`): not while it fights somebody within `free` metres of it, when it
   * takes cover, holds its ground and follows them up as it likes (owner: "let them take cover or break away to fight").
   */
  private keeps(c: Combatant, spot: Vec3): boolean {
    const b = c.bot!;
    const fights = b.target != null || (!!b.lastSeen && this.tick - b.lastSeen.tick < FIGHT);
    return !fights || horizontalDistance(c.move.pos, spot) > P.free;
  }

  /** A bot's goal by its part, or null: none. */
  goal(c: Combatant, own: FlagRt, enemy: FlagRt): BotGoal | null {
    const s = this.seat(c);
    if (!s) return null;
    // Their flag lies where our carrier fell: the guards (and whoever stands by it) take it up again, the rest stay out.
    if (enemy.state !== FLAG_CARRIED && (s.part === 'guard' || horizontalDistance(c.move.pos, enemy.pos) < P.pickUp)) return { pos: enemy.pos, radius: 0.5, push: true };
    if (s.part === 'recover') {
      if (this.dashes(c, own, enemy)) return { pos: own.pos, radius: 1.5, push: true, detour: 0, run: true, lane: s.k % 2 ? 1 : -1 };
      if (own.state === FLAG_HOME || !s.spot) return { pos: own.pos, radius: 0.5, push: true };
      if (s.k % 3 === 0) return { pos: own.pos, radius: 1.5, push: true };
      return { pos: s.spot, radius: 2.5, push: this.keeps(c, s.spot), watch: own.pos };
    }
    if (!s.spot) return { pos: enemy.pos, radius: 4, push: true, watch: enemy.base };
    if (s.part === 'guard') return { pos: s.spot, radius: 1.5, push: true, hurry: 2, watch: enemy.base };
    const push = this.keeps(c, s.spot);
    if (s.part === 'rear') return { pos: s.spot, radius: 6, push, hurry: 6, watch: enemy.base };
    return { pos: s.spot, radius: 4, push, hurry: 6, watch: s.part === 'van' && !this.waiting.has(c.faction!) ? own.base : enemy.base };
  }
}
