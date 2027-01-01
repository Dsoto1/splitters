import { BUILT_MOUNT_BASE, airCraftDef, enterReach, MAX_TEAMS, MOUNT_DEFS, MOUNT_FLAG_ALIVE, MOUNT_FLAG_ARC, MOUNT_FLAG_BURNING, MOUNT_FLAG_CHARGING, MOUNT_FLAG_OFF, MOUNT_FLAG_WRECK, SEAT_LEG_DROP, TICK_RATE, resupplyReach, airRoute, getMountDef, mapTeams, mountTint, routePose, type MapDocument, type MountDef, type MountSnapshot, type PhysicsWorld, type Vec3 } from '@tiletrigger/shared';
import type { RiderSeat } from './riderPlacement.ts';
import { visionTeams } from './teamColours.ts';
import { perfOn } from './perfSwitches.ts';

type Collider = ReturnType<PhysicsWorld['createBox']>;

/**
 * Whether a body already stands at `at`, turned `yaw`: asked of the body itself, since your own prediction moves the
 * vehicle you drive between messages. (The physics keeps single-precision numbers.)
 */
function standsAt(body: Collider, at: Vec3, yaw: number): boolean {
  const t = body.translation();
  if (t.x !== Math.fround(at.x) || t.y !== Math.fround(at.y) || t.z !== Math.fround(at.z)) return false;
  const r = body.rotation();
  return r.x === 0 && r.z === 0 && r.y === Math.fround(Math.sin(yaw / 2)) && r.w === Math.fround(Math.cos(yaw / 2));
}

/** One mount as the client knows it: the latest server state and a smoothed pose to draw. */
export interface ClientMount {
  index: number;
  def: MountDef;
  model: string;
  /** Latest server state. */
  pos: Vec3;
  yaw: number;
  aimYaw: number;
  aimPitch: number;
  health: number;
  alive: boolean;
  /** Destroyed vehicle: its charred wreck still stands (solid, no seats). */
  wreck: boolean;
  /** On fire (bail out!). */
  burning: boolean;
  /** Switched off by an EMP: neither drives nor fires. */
  off: boolean;
  /** An arc sentry winding up on someone, and when that started (ms; 0: not charging). */
  charging: number;
  /** An arc sentry's arc locked on. */
  arcing: boolean;
  /** When the wreck stopped being solid (ms), so it can fade out; 0 otherwise. */
  wreckGoneAt: number;
  seats: number[];
  /** Resupplies left (MountDef.resupply: the Supply Buggy); 0 without one. */
  supply: number;
  /** Team colour, paint skin tint, or null: what the model is painted (see mountTint). */
  tint: string | null;
  /** Smoothed pose for drawing. */
  shown: { pos: Vec3; yaw: number; aimYaw: number; aimPitch: number };
  /**
   * The body's height as drawn (m), smoothed like `shown`: the vehicle's feet and its springs' offset (`susp.h`)
   * together. Over a kerb the feet jump and the offset takes it back; eased apart, the two never met. `lift`: how
   * fast it rises (m/s).
   */
  rideY: number;
  lift: number;
  /** That height in the latest snapshot. */
  ridden: number;
  /** Motion between the last two snapshots (m/s, rad/s), the snapshot's tick, and when it arrived (ms). */
  vel: Vec3;
  spin: number;
  tick: number;
  at: number;
  body: Collider;
  /**
   * Raycast suspension from the server (snapshot `ms`, vehicles with MountDef.vehicle.suspension): the sprung body's
   * height (m), pitch (+ nose up) and roll (+ leaning right), the front wheels' steering (-1..1) and each wheel's hub
   * offset (m, + compressed). Null: none sent (an older host, or a vehicle without it).
   */
  susp: MountSuspension | null;
}

export interface MountSuspension {
  h: number;
  p: number;
  r: number;
  steer: number;
  wheel: number[];
}

const angleLerp = (a: number, b: number, k: number) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

/**
 * The client's copy of turrets, sentries and vehicles: snapshot state, a
 * smoothed pose for the renderer and collision boxes in the prediction
 * physics, so walking into a vehicle predicts the same as on the server.
 */
export class MountState {
  readonly mounts = new Map<number, ClientMount>();
  /** Where arc sentries started winding up since the last takeCharges. */
  private charges: Vec3[] = [];

  /** Arc sentries that started winding up since the last call (where they stand), for their warning sound. */
  takeCharges(): Vec3[] {
    const out = this.charges;
    this.charges = [];
    return out;
  }

  /** Mounts an EMP switched off, and those whose power came back, since the last takePower. */
  private power: { at: Vec3; on: boolean }[] = [];

  /** Whose power left or came back since the last call (where they stand), for its sound: not one already off as you came, nor one that is gone. */
  takePower(): { at: Vec3; on: boolean }[] {
    const out = this.power;
    this.power = [];
    return out;
  }

  constructor(
    map: MapDocument,
    private readonly physics: PhysicsWorld,
  ) {
    const teams = map.entities.some((e) => e.kind === 'mount' && e.faction) ? visionTeams(mapTeams(map, MAX_TEAMS)) : [];
    map.entities.forEach((e, index) => {
      // Transport planes are mounts too (they fly their route); their box never blocks anything.
      const plane = e.kind === 'airplane';
      if (e.kind !== 'mount' && !plane) return;
      const def = plane ? airCraftDef(e.craft) : getMountDef(e.model);
      if (!def) return;
      const start = plane ? routePose(airRoute(e), 0) : null;
      const pos = start ? start.pos : { x: e.position[0], y: e.position[1], z: e.position[2] };
      const yaw = start ? start.yaw : e.kind === 'mount' ? e.yaw : 0;
      const body = physics.createBox({ x: pos.x, y: pos.y + def.half[1], z: pos.z }, { x: def.half[0], y: def.half[1], z: def.half[2] }, yaw);
      if (plane) physics.setBoxEnabled(body, false);
      const team = e.kind === 'mount' && e.faction ? (teams.find((t) => t.id === e.faction)?.color ?? null) : null;
      const tint = e.kind === 'mount' && def.kind !== 'sentry' ? mountTint(e.skin, team) : null;
      this.mounts.set(index, { index, def, model: def.id, pos, rideY: pos.y, ridden: pos.y, lift: 0, yaw, aimYaw: yaw, aimPitch: 0, health: 100, alive: true, wreck: false, burning: false, off: false, charging: 0, arcing: false, wreckGoneAt: 0, seats: def.seats.map(() => -1), supply: def.resupply?.uses ?? 0, tint, shown: { pos: { ...pos }, yaw, aimYaw: yaw, aimPitch: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: 0, tick: -1, at: 0, body, susp: null });
    });
  }

  apply(list: readonly MountSnapshot[] | undefined, tick = -1): void {
    if (!list) return;
    const now = performance.now();
    for (const s of list) {
      const m = this.mounts.get(s[0]!) ?? (s[0]! >= BUILT_MOUNT_BASE ? this.addBuilt(s) : undefined);
      if (!m) continue;
      const pos = { x: s[1]!, y: s[2]!, z: s[3]! };
      // Velocity from the server's own clock (ticks), so network jitter doesn't shake it.
      const known = m.tick >= 0;
      const dt = m.tick >= 0 && tick > m.tick ? (tick - m.tick) / TICK_RATE : 0;
      if (dt > 0 && dt < 0.5) {
        const k = 0.5;
        m.vel = { x: m.vel.x + ((pos.x - m.pos.x) / dt - m.vel.x) * k, y: m.vel.y + ((pos.y - m.pos.y) / dt - m.vel.y) * k, z: m.vel.z + ((pos.z - m.pos.z) / dt - m.vel.z) * k };
        m.spin += (Math.atan2(Math.sin(s[4]! - m.yaw), Math.cos(s[4]! - m.yaw)) / dt - m.spin) * k;
      } else if (dt >= 0.5) {
        m.vel = { x: 0, y: 0, z: 0 };
        m.spin = 0;
      }
      const lifted = pos.y + (m.susp?.h ?? 0);
      if (dt > 0 && dt < 0.5) m.lift += ((lifted - m.ridden) / dt - m.lift) * 0.5;
      else if (dt >= 0.5) m.lift = 0;
      m.ridden = lifted;
      if (tick >= 0) m.tick = tick;
      // When this snapshot "is" on our clock, for carrying the pose on between snapshots: the previous one plus the
      // ticks between them, pulled a tenth of the way toward when it actually arrived (and never later than now).
      // Snapshots from a worker or the network arrive a few ms early or late; projecting ahead from the arrival time
      // itself moved a fast vehicle back and forth by that jitter every frame (the cockpit view shook with it).
      if (dt > 0 && dt < 0.5 && m.at > 0) {
        const due = m.at + dt * 1000;
        m.at = Math.min(now, due + (now - due) * 0.1);
      } else m.at = now;
      m.pos = pos;
      m.yaw = s[4]!;
      m.aimYaw = s[5]!;
      m.aimPitch = s[6]!;
      m.health = s[7]!;
      const flags = s[8]!;
      const alive = (flags & MOUNT_FLAG_ALIVE) !== 0;
      const wreck = (flags & MOUNT_FLAG_WRECK) !== 0;
      if (!m.alive && alive) {
        m.shown = { pos: { ...m.pos }, yaw: m.yaw, aimYaw: m.aimYaw, aimPitch: m.aimPitch };
        m.vel = { x: 0, y: 0, z: 0 };
        m.spin = m.lift = 0;
        m.rideY = m.ridden;
      }
      if (m.wreck && !wreck && !alive) m.wreckGoneAt = now;
      if (alive || wreck) m.wreckGoneAt = 0;
      m.alive = alive;
      m.wreck = wreck;
      m.burning = (flags & MOUNT_FLAG_BURNING) !== 0;
      const off = alive && (flags & MOUNT_FLAG_OFF) !== 0;
      if (known && alive && off !== m.off) this.power.push({ at: { ...m.pos }, on: !off });
      m.off = off;
      // An arc sentry starting a wind-up: noted once (its warning sound, see takeCharges).
      const charging = (flags & MOUNT_FLAG_CHARGING) !== 0;
      if (charging && !m.charging) this.charges.push({ ...m.pos });
      m.charging = charging ? m.charging || now : 0;
      m.arcing = (flags & MOUNT_FLAG_ARC) !== 0;
      m.seats = s.slice(9, 9 + m.def.seats.length);
      m.supply = m.def.resupply ? (s[9 + m.def.seats.length] ?? 0) : 0;
      // The wreck is solid on the server too: keep it in the prediction physics until it goes. The plane never blocks.
      const solid = (alive || wreck) && !m.def.airplane;
      this.physics.setBoxEnabled(m.body, solid);
      // (One that stands where it stood stays untouched: a body put anywhere, even where it is, has the whole physics
      // world worked out again, and a parked vehicle is in every message.)
      const at = { x: m.pos.x, y: m.ridden + m.def.half[1], z: m.pos.z };
      if (solid && !(perfOn('parkedmounts') && standsAt(m.body, at, m.yaw))) this.physics.setBoxPose(m.body, at, m.yaw);
    }
    this.physics.commit();
  }

  /**
   * The suspension entries of a snapshot (`ms`, see suspensionSnapshot; before its `apply`, which reads the body's height
   * with the vehicle's): latest values, drawn eased by View.suspend.
   * Undefined (none sent): every vehicle goes back to the drawn-only suspension.
   */
  applySuspension(list: readonly (readonly number[])[] | undefined): void {
    const seen = new Set<number>();
    for (const e of list ?? []) {
      const m = this.mounts.get(e[0]!);
      if (!m) continue;
      seen.add(m.index);
      const wheel = e.slice(5).map((v) => v / 100);
      m.susp = { h: e[1]! / 100, p: e[2]! / 1000, r: e[3]! / 1000, steer: e[4]! / 100, wheel };
    }
    for (const m of this.mounts.values()) if (!seen.has(m.index)) m.susp = null;
  }

  /** A sentry someone built (Classes): not on the map, so it first shows up in a snapshot. */
  private addBuilt(s: MountSnapshot): ClientMount {
    const def = MOUNT_DEFS.sentry;
    const pos = { x: s[1]!, y: s[2]!, z: s[3]! };
    const yaw = s[4]!;
    const body = this.physics.createBox({ x: pos.x, y: pos.y + def.half[1], z: pos.z }, { x: def.half[0], y: def.half[1], z: def.half[2] }, yaw);
    const m: ClientMount = { index: s[0]!, def, model: def.id, pos, rideY: pos.y, ridden: pos.y, lift: 0, yaw, aimYaw: yaw, aimPitch: 0, health: 100, alive: false, wreck: false, burning: false, off: false, charging: 0, arcing: false, wreckGoneAt: 0, seats: [], supply: 0, tint: null, shown: { pos: { ...pos }, yaw, aimYaw: yaw, aimPitch: 0 }, vel: { x: 0, y: 0, z: 0 }, spin: 0, tick: -1, at: 0, body, susp: null };
    this.mounts.set(m.index, m);
    return m;
  }

  /**
   * Ease the drawn poses toward where each mount is now: its latest state
   * carried on by its motion since that snapshot (at most a few frames'
   * worth), so a fast vehicle glides between snapshots instead of surging
   * at each one.
   */
  smooth(dt: number): void {
    const k = Math.min(1, dt * 18);
    const now = performance.now();
    for (const m of this.mounts.values()) {
      const p = m.shown.pos;
      const ahead = m.alive ? Math.min(0.1, (now - m.at) / 1000) : 0;
      const want = { x: m.pos.x + m.vel.x * ahead, y: m.pos.y + m.vel.y * ahead, z: m.pos.z + m.vel.z * ahead };
      const ride = m.ridden + (m.alive ? m.lift * ahead : 0);
      // Respawns and long jumps snap.
      if (Math.hypot(want.x - p.x, want.z - p.z) > 8) {
        m.shown.pos = want;
        m.rideY = ride;
      } else m.shown.pos = { x: p.x + (want.x - p.x) * k, y: p.y + (want.y - p.y) * k, z: p.z + (want.z - p.z) * k };
      m.rideY += (ride - m.rideY) * k;
      m.shown.yaw = angleLerp(m.shown.yaw, m.yaw + m.spin * ahead, k);
      m.shown.aimYaw = angleLerp(m.shown.aimYaw, m.aimYaw, k);
      m.shown.aimPitch += (m.aimPitch - m.shown.aimPitch) * k;
    }
  }

  /** Every slot riding in something. */
  riders(): Set<number> {
    const out = new Set<number>();
    for (const m of this.mounts.values()) for (const s of m.seats) if (s >= 0) out.add(s);
    return out;
  }

  /** Every rider (slot) and their seat: the mount and the seat's offset (the seat point riders are drawn on). */
  seatedRiders(): Map<number, RiderSeat> {
    const out = new Map<number, RiderSeat>();
    for (const m of this.mounts.values()) {
      if (!m.alive) continue;
      m.seats.forEach((s, i) => {
        const seat = m.def.seats[i];
        if (s >= 0 && seat) out.set(s, { mount: m.index, offset: seat.offset });
      });
    }
    return out;
  }

  /** Riders in a real seat (SeatDef.seated), drawn sitting: the way the seat faces and its floor under the cushion. */
  sitters(): Map<number, { yaw: number; legDrop: number; straddle: number }> {
    const out = new Map<number, { yaw: number; legDrop: number; straddle: number }>();
    for (const m of this.mounts.values())
      m.seats.forEach((s, i) => {
        const seat = m.def.seats[i];
        if (s >= 0 && seat?.seated) out.set(s, { yaw: m.shown.yaw + (seat.facing ?? 0), legDrop: seat.legDrop ?? SEAT_LEG_DROP, straddle: seat.straddle ?? 0 });
      });
    return out;
  }

  /** A resupply vehicle (MountDef.resupply) whose reach point you stand at (Use resupplies there), or null. */
  resupplyInReach(feet: Vec3): ClientMount | null {
    let best: ClientMount | null = null;
    let bestD = Infinity;
    for (const m of this.mounts.values()) {
      if (!m.alive || !m.def.resupply) continue;
      const d = resupplyReach(m.def.resupply, m.pos, m.yaw, feet);
      if (d !== null && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    return best;
  }

  /** A vehicle in reach whose every seat is taken (the prompt says so instead of offering nothing), or null. */
  fullInReach(feet: Vec3): ClientMount | null {
    for (const m of this.mounts.values()) {
      if (!m.alive || m.def.kind !== 'vehicle' || !m.def.seats.length || m.seats.includes(-1) || m.def.airplane) continue;
      if (enterReach(m.def, m.pos, m.yaw, feet) !== null) return m;
    }
    return null;
  }

  /** The mount you would get into from here, and the seat (same rule as the server: driver, then gunner, then passengers). */
  enterable(feet: Vec3): { mount: ClientMount; seat: number } | null {
    let best: ClientMount | null = null;
    let bestD = Infinity;
    for (const m of this.mounts.values()) {
      if (!m.alive || !m.def.seats.length || !m.seats.includes(-1) || m.def.airplane) continue;
      const d = enterReach(m.def, m.pos, m.yaw, feet);
      if (d !== null && d < bestD) {
        best = m;
        bestD = d;
      }
    }
    if (!best) return null;
    for (const role of ['driver', 'gunner', 'passenger'] as const) {
      const seat = best.def.seats.findIndex((s, i) => s.role === role && best!.seats[i] === -1);
      if (seat >= 0) return { mount: best, seat };
    }
    return null;
  }
}
