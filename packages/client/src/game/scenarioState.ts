import { BARREL_LIT, DESTRUCTIBLE_SPECS, Movers, TICK_DT, ScenarioBodies, isPhysicalBarrel, teamAllows, yawRot, type DoorMotionOf, type MapDocument, type PhysicsWorld, type Rot, type ScenarioSnapshot, type Vec3 } from '@tiletrigger/shared';
import type { BarrelRow } from './barrelGive.ts';

/** A physics barrel as drawn: its middle, its turn and whether its fuse burns. */
export interface BarrelPose {
  pos: Vec3;
  rot: Rot;
  lit: boolean;
}

/** One `bp` row as received: the server tick it was for. */
interface BarrelSample extends BarrelPose {
  tick: number;
}

/** Spherical blend of two unit quaternions (the shorter way). */
function slerp(a: Rot, b: Rot, t: number): Rot {
  let { x, y, z, w } = b;
  let cos = a.x * x + a.y * y + a.z * z + a.w * w;
  if (cos < 0) {
    cos = -cos;
    x = -x;
    y = -y;
    z = -z;
    w = -w;
  }
  let k0 = 1 - t;
  let k1 = t;
  if (cos < 0.9995) {
    const th = Math.acos(cos);
    const sn = Math.sin(th);
    k0 = Math.sin((1 - t) * th) / sn;
    k1 = Math.sin(t * th) / sn;
  }
  const q = { x: a.x * k0 + x * k1, y: a.y * k0 + y * k1, z: a.z * k0 + z * k1, w: a.w * k0 + w * k1 };
  const l = Math.hypot(q.x, q.y, q.z, q.w) || 1;
  return { x: q.x / l, y: q.y / l, z: q.z / l, w: q.w / l };
}

/**
 * The client's copy of replicated scenario state. It feeds the visuals and
 * HUD, and drives door, crate and moving-platform colliders in the
 * prediction physics so local movement agrees with the server.
 */
export class ScenarioState {
  readonly entities = new Map<number, readonly [number, number]>();
  objectives: number[] = [];
  /** Visible timers as [timer index, seconds left, local time the value arrived]. */
  timers: [number, number, number][] = [];
  /** Movers (lifts, drawbridges): legs from the server; poses are worked out for any tick. */
  readonly movers: Movers;
  private readonly bodies: ScenarioBodies;
  private posedTick = NaN;
  /** Physics barrels' placed poses (their middles), by entity index. */
  private readonly barrelStart = new Map<number, BarrelPose>();
  readonly barrelIds: number[] = [];
  /** Barrels a player's own reckoning has moved off their row (barrelGive.ts). */
  readonly barrelsAside = new Set<number>();
  /** Physics barrels moved off their place: the last few `bp` rows each (oldest first), drawn between them. */
  private readonly barrelSamples = new Map<number, BarrelSample[]>();
  /** Where barrels that left the rows last were (barrelAt). */
  private readonly barrelLast = new Map<number, Vec3>();
  /** Bumped when the barrels' rows change (the drawn poses need working out again). */
  barrelVersion = 0;

  constructor(
    private readonly map: MapDocument,
    physics: PhysicsWorld,
    motionOf?: DoorMotionOf,
  ) {
    this.bodies = new ScenarioBodies(physics, map, motionOf);
    this.movers = new Movers(map);
    this.objectives = map.logic.objectives.map((o) => (o.startActive ? 1 : 0));
    map.entities.forEach((e, i) => {
      if (!isPhysicalBarrel(e)) return;
      const h = DESTRUCTIBLE_SPECS[e.model].half.y;
      this.barrelIds.push(i);
      this.barrelStart.set(i, { pos: { x: e.position[0], y: e.position[1] + h, z: e.position[2] }, rot: yawRot(e.yaw), lit: false });
    });
  }

  /**
   * The snapshot's physics barrels (`bp`, sim/barrels.ts) at server tick `tick`: kept for drawing between snapshots, and
   * each one's collider in the prediction physics put where the newest row has it. Rows missing: back where placed.
   */
  applyBarrels(rows: readonly (readonly number[])[] | undefined, tick: number): void {
    if (!this.barrelStart.size || (!rows && !this.barrelSamples.size)) return;
    const seen = new Set<number>();
    for (const r of rows ?? []) {
      const i = r[0]!;
      if (!this.barrelStart.has(i)) continue;
      seen.add(i);
      const sample: BarrelSample = { tick, pos: { x: r[1]! / 100, y: r[2]! / 100, z: r[3]! / 100 }, rot: { x: r[4]! / 1000, y: r[5]! / 1000, z: r[6]! / 1000, w: r[7]! / 1000 }, lit: (r[8]! & BARREL_LIT) !== 0 };
      const l = Math.hypot(sample.rot.x, sample.rot.y, sample.rot.z, sample.rot.w) || 1;
      sample.rot = { x: sample.rot.x / l, y: sample.rot.y / l, z: sample.rot.z / l, w: sample.rot.w / l };
      let list = this.barrelSamples.get(i);
      if (!list) this.barrelSamples.set(i, (list = []));
      const last = list.at(-1);
      if (last && last.tick >= tick) list.length = 0;
      list.push(sample);
      if (list.length > 4) list.shift();
      this.bodies.setPose(i, sample.pos, sample.rot);
    }
    for (const i of [...this.barrelSamples.keys()]) {
      if (seen.has(i)) continue;
      // (Where it was last: a barrel that just went off has its debris there.)
      this.barrelLast.set(i, this.barrelSamples.get(i)!.at(-1)!.pos);
      this.barrelSamples.delete(i);
      const s0 = this.barrelStart.get(i)!;
      this.bodies.setPose(i, s0.pos, s0.rot);
    }
    this.bodies.commit();
    this.barrelVersion++;
  }

  /**
   * Physics barrels off their place as drawn at server tick `tick` (fractional: the remote players' clock), blended
   * between the rows around it (held at the newest past it). Barrels not listed are where they were placed.
   */
  barrelPoses(tick: number, out = new Map<number, BarrelPose>()): Map<number, BarrelPose> {
    out.clear();
    for (const [i, list] of this.barrelSamples) {
      let a = list[0]!;
      let b = a;
      for (const s of list) {
        if (s.tick <= tick) a = s;
        if (s.tick >= tick) {
          b = s;
          break;
        }
        b = s;
      }
      if (b.tick < a.tick) b = a;
      const t = b.tick > a.tick ? Math.min(1, Math.max(0, (tick - a.tick) / (b.tick - a.tick))) : 1;
      // The first row (a barrel just knocked off its place) blends from where it was placed.
      out.set(i, {
        pos: { x: a.pos.x + (b.pos.x - a.pos.x) * t, y: a.pos.y + (b.pos.y - a.pos.y) * t, z: a.pos.z + (b.pos.z - a.pos.z) * t },
        rot: slerp(a.rot, b.rot, t),
        lit: b.lit,
      });
    }
    return out;
  }

  /** A physics barrel by its newest row (its speed from the last two), or where it was placed; null once it is gone. */
  barrelRow(i: number): BarrelRow | null {
    const list = this.barrelSamples.get(i);
    const at = list?.at(-1) ?? this.barrelStart.get(i);
    const e = this.map.entities[i];
    if (!at || e?.kind !== 'destructible' || (this.entities.get(i)?.[0] ?? 1) <= 0) return null;
    const was = list?.at(-2);
    const s = was ? 1 / Math.max(1, list!.at(-1)!.tick - was.tick) / TICK_DT : 0;
    const vel = was ? { x: (at.pos.x - was.pos.x) * s, y: (at.pos.y - was.pos.y) * s, z: (at.pos.z - was.pos.z) * s } : { x: 0, y: 0, z: 0 };
    const half = DESTRUCTIBLE_SPECS[e.model].half;
    return { pos: at.pos, rot: at.rot, vel, half: half.y, radius: half.x };
  }

  /** Where a physics barrel's middle is by its newest row, or where it was placed (barrelGive.ts). */
  barrelStand(i: number): Vec3 | undefined {
    return (this.barrelSamples.get(i)?.at(-1) ?? this.barrelStart.get(i))?.pos;
  }

  /** Put a physics barrel's collider in the prediction physics somewhere (barrelGive.ts; the caller commits). */
  standBarrel(i: number, pos: Vec3, rot: Rot): void {
    this.bodies.setPose(i, pos, rot);
  }

  barrelCollider(i: number): ReturnType<ScenarioBodies['colliderOf']> {
    return this.bodies.colliderOf(i);
  }

  /** Where a physics barrel's middle is as last heard (off its place, or just gone from there), or undefined. */
  barrelAt(i: number): Vec3 | undefined {
    return this.barrelSamples.get(i)?.at(-1)?.pos ?? this.barrelLast.get(i);
  }

  /** A physics barrel's placed pose (its middle), or undefined for anything else. */
  barrelHome(i: number): BarrelPose | undefined {
    return this.barrelStart.get(i);
  }

  /** The side door `i` opens or opened to, along its z (leafBox's `side`), for whoever draws its leaves. */
  doorSide(i: number): 1 | -1 {
    return this.bodies.sideOf(i);
  }

  apply(sc: ScenarioSnapshot | undefined, now = performance.now()): void {
    if (!sc) return;
    for (const [i, a, b, side] of sc.es ?? []) {
      const before = this.entities.get(i)?.[0];
      this.entities.set(i, [a, b]);
      const kind = this.map.entities[i]?.kind;
      if (kind === 'door') {
        this.bodies.setDoorOpen(i, a / 100, side === -1 ? -1 : 1);
        // (Which way it goes, for whoever joined after it was set going.)
        if (before !== undefined && a !== before) this.doorWay.set(i, a > before);
        if (before !== undefined && a < before) this.shuts(i);
      }
      // Past the entities: glass panes in windows (see windowPaneIndex).
      else if (kind === 'destructible' || kind === 'target' || kind === 'prop' || kind === 'block' || i >= this.map.entities.length) this.bodies.setSolid(i, a > 0);
      else if (kind === 'mover') {
        this.movers.decode(i, a, b);
        this.posedTick = NaN;
      }
    }
    if (sc.es?.length) this.bodies.commit();
    if (sc.ob) this.objectives = sc.ob;
    if (sc.tm) this.timers = sc.tm.map(([k, secs]) => [k, secs, now]);
  }

  /** Whether a portal (entity index) is switched on (its start state until the server says otherwise). */
  portalOn = (i: number): boolean => {
    const s = this.entities.get(i);
    if (s) return s[0] > 0;
    const e = this.map.entities[i];
    return e?.kind === 'portal' ? e.startEnabled : false;
  };

  /** Whether a block (entity index) is there: dropped and hidden blocks carry nobody. */
  present = (i: number): boolean => {
    const s = this.entities.get(i);
    if (s) return s[0] > 0;
    const e = this.map.entities[i];
    return !(e?.kind === 'block' && e.startHidden);
  };

  /** Put moving platforms' colliders where they are at `tick` (prediction runs this before each move). */
  poseAt(tick: number): void {
    if (!this.movers.defs.length || tick === this.posedTick) return;
    this.posedTick = tick;
    for (const t of this.movers.transforms(tick)) this.bodies.setTransform(t.block.i, t.center, t.rot);
    this.bodies.commit();
  }

  /** Where feet standing on a moving platform, or in the air inside a moving car, are carried from `tick - 1` to `tick` (null: not riding). */
  carry(feet: Vec3, tick: number, airborne: boolean): Vec3 | null {
    if (!this.movers.defs.length) return null;
    return this.movers.carry(feet, tick, this.present, airborne);
  }

  /** Seconds left on a visible timer, counted down locally between updates. */
  timerLeft(entry: [number, number, number], now = performance.now()): number {
    return Math.max(0, entry[1] - Math.floor((now - entry[2]) / 1000));
  }

  /** The way each door was last set going (true: open), and those told to shut that haven't begun to. */
  private readonly doorWay = new Map<number, boolean>();
  private readonly toShut = new Set<number>();
  /** A door begins to shut: at once as it is told to, or, with somebody in its doorway, once they are out of it. */
  onDoorShuts: ((i: number) => void) | null = null;

  /** The match says door `i` was set open or shut (after the same message's `apply`). */
  doorSet(i: number, open: boolean): void {
    this.doorWay.set(i, open);
    if (open) {
      this.toShut.delete(i);
      return;
    }
    this.toShut.add(i);
    if ((this.entities.get(i)?.[0] ?? 100) < 100) this.shuts(i);
  }

  private shuts(i: number): void {
    if (this.toShut.delete(i)) this.onDoorShuts?.(i);
  }

  /** Whether door `i` is open or opening: Use then shuts it, and the other way round. */
  doorOpens(i: number): boolean {
    return this.doorWay.get(i) ?? (this.entities.get(i)?.[0] ?? 0) > 50;
  }

  /** Whether door `i` was told to shut and still stands open, for somebody in its doorway: Use then calls the shutting off. */
  doorWaits(i: number): boolean {
    return this.toShut.has(i);
  }

  state(i: number): readonly [number, number] | undefined {
    return this.entities.get(i);
  }

  /** Locked doors and manual doors can be used; buttons when enabled; team-only ones by their team. Mirrors Scenario.usable. */
  usable(i: number, team: string | null = null): boolean {
    const e = this.map.entities[i];
    if ((e?.kind === 'door' || e?.kind === 'button') && !teamAllows(e.team, team)) return false;
    if (e?.kind === 'door') return !e.auto || (this.entities.get(i)?.[1] ?? (e.locked ? 1 : 0)) === 1;
    return e?.kind === 'button';
  }
}
