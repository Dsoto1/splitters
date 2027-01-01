import { angleDelta, createRng, distance, horizontalDistance, type Vec3 } from '../math.ts';
import { TICK_RATE } from '../sim/constants.ts';
import type { PhysicsWorld } from '../sim/physics.ts';
import { chargedEmp, type WeaponDefinition } from '../sim/weapons.ts';
import type { CombatantView, MineView } from './brain.ts';
import type { MountView, SeatView } from './vehicles.ts';

/**
 * Bots and the EMP Pulse Disruptor (docs/BOTS.md, "The EMP"): when it is worth drawing, how long to charge it, when to
 * let go, and what a gunner does on a gun an EMP has stopped. The rules are everybody's: it stops both sides' vehicles
 * and turrets and hurts its own shooter, so a bot fires only where none of its own stands. Tiers differ in how soon they
 * think of it and how often, never in what they may do. BotBrain asks; nothing here runs without an EMP in the
 * inventory (or, for `quitsDeadGun`, without a seat on something stopped).
 */

/** What an EMP would be fired at now. */
export interface EmpPlan {
  why: 'vehicle' | 'turret' | 'group';
  /** The mount's index, or -1 - the player's slot. */
  key: number;
  at: Vec3;
  /** Charge to let go at, and how far that burst reaches. */
  ticks: number;
  radius: number;
  /** How far short of `at` (m) it may burst: on the near end of what it is fired at. */
  short: number;
  /** Aim within this (m, across) of where it wants to point. */
  wide: number;
}

export interface EmpView {
  tick: number;
  self: CombatantView;
  others: readonly CombatantView[];
  allies?: readonly CombatantView[];
  mounts?: readonly MountView[];
  hulls?: readonly MountView[] | undefined;
  mines?: readonly MineView[];
  friendlyFire?: boolean;
  physics: Pick<PhysicsWorld, 'raycastHit'>;
}

export interface EmpSkill {
  /** BotBrain.tactical. */
  tactical: number;
  /** Its reaction time (ticks). */
  reaction: number;
}

/** Enemies this close to the one it aims at are one bunch, this many of them (with that one) are worth a charge. */
const GROUP_REACH = 4.5;
const GROUP = 3;
/** Nobody on foot nearer than this: a second and a half without a gun is too long. */
const GROUP_MIN = 14;
/** How far off it tries. */
const RANGE = { vehicle: 45, turret: 60, group: 35 };
/** A vehicle that is further than this along (m) when the orb gets there is out of reach. */
const LEAD_MAX = 12;
/** Kept between a burst and whatever of its own must not be caught (m). */
const SPARE = 1;
/** Free on both sides of the line (m) as far as a burst would reach back: the orb leaves after the bot's next step, a little beside where it aims. */
const ROOM = 0.3;
/** The bot itself may walk this fast (m/s) after its own orb. */
const WALK = 4;
/** Off for longer than this still (ticks): stopped already. */
const STILL_OFF = TICK_RATE;
/** An idea is thought over once in this long (ticks); a missed one leaves it alone as long. */
const JUDGE_EVERY = TICK_RATE * 4;
/** Held charged this long past what it wanted without a shot (ticks), it puts it away for a while. */
const HOLD_MAX = Math.round(TICK_RATE * 1.5);
const GIVE_UP = TICK_RATE * 4;
/** The same bunch isn't worth another for this long. */
const GROUP_AGAIN = TICK_RATE * 12;
/** A gun off for less than this still (ticks): waiting is quicker than getting out and back. */
const DEAD_GUN_WAIT = Math.round(TICK_RATE * 1.5);

const mountReach = (m: MountView, at: Vec3): number => {
  const h = m.half ?? [0.5, 0.5, 0.5];
  // As Match.empReaches.
  return distance(at, { x: m.pos.x, y: m.pos.y + h[1], z: m.pos.z }) - Math.min(h[0], h[2]);
};

/** A standing or crewed mount of the bot's own side: one of its own in it, or an automatic turret that isn't among its enemies (its side's, or one it knows nothing of: spared too). */
const isOwn = (view: EmpView, m: MountView): boolean => {
  if (!m.alive) return false;
  if (m.kind === 'sentry') return !view.others.some((o) => o.object && horizontalDistance(o.pos, m.pos) < 0.1);
  return m.seats.some((s) => s.by !== undefined && (s.by === view.self.slot || !!view.allies?.some((a) => a.slot === s.by)));
};

/** How far (m) from `at` the nearest thing of the bot's own is that a burst there would hit: itself, its side's crewed or automatic mounts, its armed mines (and teammates, with friendly fire on). `flight`: the orb gets there in that many seconds, and its side's vehicles drive on meanwhile. */
export function ownNearest(view: EmpView, at: Vec3, flight = 0): number {
  const me = view.self;
  const chest = (p: Vec3) => ({ x: p.x, y: p.y + 1.1, z: p.z });
  let near = distance(at, chest(me.pos));
  for (const m of view.mounts ?? view.hulls ?? []) {
    if (!isOwn(view, m)) continue;
    near = Math.min(near, mountReach(m, at));
    // (Every 2 m of its way; it may turn, so the further it drives the less sure.)
    const way = (m.speed ?? 0) * flight;
    const back = m.reversing ? -1 : 1;
    for (let d = Math.min(2, way); d > 0 && d <= way; d = d < way ? Math.min(way, d + 2) : Infinity) {
      const there = { x: m.pos.x + Math.sin(m.yaw) * d * back, y: m.pos.y, z: m.pos.z + Math.cos(m.yaw) * d * back };
      near = Math.min(near, mountReach({ ...m, pos: there }, at) - d * 0.15);
    }
  }
  for (const m of view.mines ?? []) if (m.ours && m.armed) near = Math.min(near, distance(at, m.pos));
  if (view.friendlyFire) for (const a of view.allies ?? []) if (a.alive && a.slot !== me.slot) near = Math.min(near, distance(at, chest(a.pos)));
  return near;
}

/** Does an orb from `eye` to `at` get there past its own side's vehicles and turrets, as they drive now: none across its line as it goes by (it would burst on them)? */
export function wayClear(view: EmpView, eye: Vec3, at: Vec3, speed: number): boolean {
  const len = distance(eye, at);
  for (const m of view.mounts ?? view.hulls ?? []) {
    if (!isOwn(view, m) || m.seats.some((s) => s.by === view.self.slot)) continue;
    const h = m.half ?? [0.5, 0.5, 0.5];
    const v = (m.speed ?? 0) * (m.reversing ? -1 : 1);
    for (let s = 0; s <= len; s += 1) {
      const k = s / len;
      const x = eye.x + (at.x - eye.x) * k - (m.pos.x + Math.sin(m.yaw) * v * (s / speed));
      const z = eye.z + (at.z - eye.z) * k - (m.pos.z + Math.cos(m.yaw) * v * (s / speed));
      const y = eye.y + (at.y - eye.y) * k - m.pos.y;
      // (In the hull's own frame, with room to spare.)
      if (y > -SPARE && y < h[1] * 2 + SPARE && Math.abs(x * Math.cos(m.yaw) - z * Math.sin(m.yaw)) < h[0] + SPARE && Math.abs(x * Math.sin(m.yaw) + z * Math.cos(m.yaw)) < h[2] + SPARE) return false;
    }
  }
  return true;
}

/** As ownNearest, for an orb fired at `at` that may burst up to `short` m before it: nearer the shooter, who may be walking after it. */
const clearOf = (view: EmpView, at: Vec3, flight: number, short: number): number =>
  Math.min(ownNearest(view, at, flight), distance(at, { x: view.self.pos.x, y: view.self.pos.y + 1.1, z: view.self.pos.z }) - short - WALK * flight);

/** The charge (ticks) whose burst reaches as far as it can without coming near `near` (m), and that reach; null: even a tap would. */
export function empCharge(def: WeaponDefinition, near: number): { ticks: number; radius: number } | null {
  const max = def.charge!.maxTicks;
  const reach = (t: number) => chargedEmp(def, t).emp!.radius;
  for (let t = max; t >= 1; t--) if (reach(t) + SPARE <= near) return { ticks: t, radius: reach(t) };
  return null;
}

/**
 * Where `m` will be in `flight` s as it drives now, at its wheels: aimed there, an orb that misses the hull bursts on the
 * ground beside it, where its reach still catches it (at the hull's middle it flew on past). One well overhead: its middle.
 */
export function vehicleAhead(m: MountView, eye: Vec3, flight: number): Vec3 {
  const on = (m.speed ?? 0) * (m.reversing ? -1 : 1) * flight;
  return { x: m.pos.x + Math.sin(m.yaw) * on, y: m.pos.y + (m.pos.y > eye.y ? (m.half?.[1] ?? 0.8) : 0.1), z: m.pos.z + Math.cos(m.yaw) * on };
}

/** What is worth an EMP now, of the enemy it is fighting (`target`, in `mount` if it is in something) and the others it sees (`seen`). */
export function empWorth(view: EmpView, eye: Vec3, def: WeaponDefinition, target: CombatantView, mount: MountView | null, seen: (slot: number) => boolean, pressed: boolean): EmpPlan | null {
  const speed = def.projectile!.speed;
  const dist = distance(eye, target.pos);
  let why: EmpPlan['why'];
  let key: number;
  let at: Vec3;
  let wide: number;
  let short = 0.5;
  if (mount || target.object) {
    const m = mount ?? (view.mounts ?? view.hulls ?? []).find((x) => x.kind === 'sentry' && horizontalDistance(x.pos, target.pos) < 0.1);
    if (!m?.alive || m.burning || m.carrier || (m.offFor ?? 0) > STILL_OFF) return null;
    why = m.kind === 'vehicle' ? 'vehicle' : 'turret';
    if (dist > RANGE[why] || (dist / speed) * (m.speed ?? 0) > LEAD_MAX) return null;
    key = m.index;
    at = why === 'vehicle' ? vehicleAhead(m, eye, dist / speed) : { x: m.pos.x, y: m.pos.y + (m.half?.[1] ?? 0.8), z: m.pos.z };
    wide = Math.max(0.5, Math.min(m.half?.[0] ?? 0.5, m.half?.[2] ?? 0.5));
    short = Math.max(m.half?.[0] ?? 0.5, m.half?.[2] ?? 0.5);
  } else {
    if (pressed || dist < GROUP_MIN || dist > RANGE.group) return null;
    let n = 1;
    for (const o of view.others) if (o !== target && o.slot !== target.slot && o.alive && !o.object && !o.shielded && seen(o.slot) && distance(o.pos, target.pos) <= GROUP_REACH) n++;
    if (n < GROUP) return null;
    why = 'group';
    key = -1 - target.slot;
    at = { x: target.pos.x, y: target.pos.y + 1.1, z: target.pos.z };
    wide = 0.4;
  }
  const c = empCharge(def, clearOf(view, at, dist / speed, short));
  return c && { why, key, at, short, wide, ...c };
}

/** One bot's use of it: what it has in mind, its delay and judgement, and its finger on the trigger. */
export class EmpUse {
  /** What it is about to fire at; null: it keeps a normal gun. */
  plan: EmpPlan | null = null;
  /** Fired at, and put away again without a shot (tests and tools/bots/emp.ts). */
  readonly count = { vehicle: 0, turret: 0, group: 0, dropped: 0 };
  private readonly rng: () => number;
  private judged = { key: NaN, at: 0, until: -Infinity, yes: false };
  private readonly rest = new Map<number, number>();
  private readyAt = Infinity;
  private charged = 0;

  constructor(seed: number) {
    this.rng = createRng(seed);
  }

  /** Asked every tick with one in the inventory: what to fire it at (`ready`: a charge left). */
  consider(view: EmpView, eye: Vec3, def: WeaponDefinition, ready: boolean, target: CombatantView | undefined, mount: MountView | null, seen: (slot: number) => boolean, pressed: boolean, skill: EmpSkill): EmpPlan | null {
    const tick = view.tick;
    this.plan = null;
    if (!target || (!ready && !this.charged)) return null;
    const p = empWorth(view, eye, def, target, mount, seen, pressed);
    if (!p || tick < (this.rest.get(p.key) ?? -Infinity)) return null;
    const j = this.judged;
    if (j.key !== p.key || tick >= j.until) {
      j.key = p.key;
      j.until = tick + JUDGE_EVERY;
      // (0.35 of the time for one with no head for it, nearly always for a sharp one.)
      j.yes = this.rng() < 0.35 + 0.65 * Math.min(1, skill.tactical);
      j.at = tick + Math.round(skill.reaction * (0.6 + this.rng() * 0.8));
    }
    // (Under way already: carried through, whatever the clock says.)
    if (!this.charged && (!j.yes || tick < j.at)) return null;
    return (this.plan = p);
  }

  /** Not in hand: nothing is being charged. */
  putAway(): void {
    this.charged = 0;
    this.readyAt = Infinity;
  }

  /**
   * The trigger with it in hand: held while it charges, let go lined up on what it wants, where the burst would be on it
   * and on nothing of its own. Letting go fires, so with nothing to fire at any more it holds on until the gun is away.
   */
  trigger(view: EmpView, eye: Vec3, def: WeaponDefinition, want: { yaw: number; pitch: number } | null, yaw: number, pitch: number, reacted: boolean): boolean {
    const tick = view.tick;
    if (this.readyAt === Infinity) this.readyAt = tick + def.raiseTicks + 1;
    const p = this.plan;
    if (!p || !want) return this.charged > 0;
    const d = Math.max(1, distance(eye, p.at));
    const off = Math.max(Math.abs(angleDelta(yaw, want.yaw)), Math.abs(pitch - want.pitch));
    if (!this.charged) {
      if (tick < this.readyAt || !reacted || off > 0.5) return false;
    } else if (this.charged >= p.ticks && off < Math.atan2(p.wide, d) && this.lands(view, eye, p, yaw, pitch, d, def)) {
      this.count[p.why]++;
      this.charged = 0;
      this.readyAt = tick + def.fireIntervalTicks + 1;
      // Time for it to get there before it thinks of another.
      this.rest.set(p.key, tick + (p.why === 'group' ? GROUP_AGAIN : Math.ceil((d / def.projectile!.speed) * TICK_RATE) + Math.round(TICK_RATE / 2)));
      return false;
    } else if (this.charged > p.ticks + HOLD_MAX) {
      this.count.dropped++;
      this.rest.set(p.key, tick + GIVE_UP);
      this.plan = null;
    }
    this.charged++;
    return true;
  }

  /** Let go now, would it burst on what it is meant for, with nothing of its own in reach? */
  private lands(view: EmpView, eye: Vec3, p: EmpPlan, yaw: number, pitch: number, d: number, def: WeaponDefinition): boolean {
    const flat = Math.cos(pitch);
    const dir = { x: Math.sin(yaw) * flat, y: Math.sin(pitch), z: Math.cos(yaw) * flat };
    const hit = view.physics.raycastHit(eye, dir, d + p.radius);
    const to = hit ? Math.min(hit.dist, d) : d;
    const at = { x: eye.x + dir.x * to, y: eye.y + dir.y * to, z: eye.z + dir.z * to };
    // (Held longer than it meant to: the burst is as wide as the charge by now.)
    const wide = chargedEmp(def, this.charged).emp!.radius;
    // (A corner beside the line, near enough to catch the bot itself if the orb clips it.)
    const aside = { x: Math.cos(yaw) * ROOM, z: -Math.sin(yaw) * ROOM };
    for (const side of [-1, 1]) if (view.physics.raycastHit({ x: eye.x + aside.x * side, y: eye.y, z: eye.z + aside.z * side }, dir, Math.min(d, wide + SPARE))) return false;
    // (Short of it, behind a wall or a post, it does nothing; led ahead of something moving, the two are apart.)
    return d - to < p.radius * 0.6 && wayClear(view, eye, at, def.projectile!.speed) && clearOf(view, at, to / def.projectile!.speed, hit && hit.dist < d ? 0 : p.short) >= wide + SPARE / 2;
  }
}

/**
 * On a gun an EMP has stopped, or at the wheel of an open vehicle it has: does it get out? A turret's gunner does with an
 * enemy about, as a person would, if the power is a while off yet; the crew of a vehicle waits (docs/weapons/2026-12-26-emp-plan.md),
 * unless an enemy is close by, who would shoot them where they sit. Whoever is shut in stays: nothing gets at them there.
 */
export function quitsDeadGun(m: MountView, seat: Pick<SeatView, 'role' | 'weapon'>, target: CombatantView | undefined, sinceSeen: number, reaction: number): boolean {
  if (!target || (m.offFor ?? 0) < DEAD_GUN_WAIT || sinceSeen < reaction) return false;
  if (m.kind === 'turret') return true;
  // (A passenger's own gun works.)
  return m.kind === 'vehicle' && !m.sealed && !m.overWater && (seat.role !== 'passenger' || !!seat.weapon) && !target.mounted && horizontalDistance(m.pos, target.pos) < CLOSE;
}
/** An enemy on foot this near (m) of a stopped open vehicle: out of it. */
const CLOSE = 20;
