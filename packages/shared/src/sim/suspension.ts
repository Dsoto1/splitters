import { PLAYER } from './constants.ts';
import type { MountDef } from './mounts.ts';

/**
 * Raycast suspension for wheeled light vehicles (the Warthog feel, step 1):
 * one ray per wheel finds the ground under it, a spring and a damper per
 * wheel push on a sprung body, and the four pushes set the body's height,
 * pitch and roll. The chassis itself still moves as before (the vehicle
 * probe carries it over the ground, PhysicsWorld.moveVehicle); the sprung
 * body rides on top of it: it bounces over bumps, leans out of turns, dives
 * under braking and squats under power, tumbles a little in the air and
 * lands on its springs. The probe goes up a kerb in a tick or two and stops
 * dead when it lands; the body has a height and a speed of its own in the
 * world, so it follows only as its springs push it (BUGGY-RIDE). Pure maths
 * over numbers (the match samples the ground), so it is deterministic and
 * runs the same on any host.
 *
 * Model: unit mass shared over the wheels (so heave, pitch and roll all
 * ring at the tuning's `freq`), around the rest pose; the further a wheel is
 * pushed in the stiffer it gets (`rise`), and a wheel hanging off the ground
 * lets the body fall as gravity would. Small angles.
 *
 * Frame: +Z forward, +X right (the mount's). `p` > 0 is nose up, `r` > 0
 * leans right (the right side lower), `h` > 0 lifts the body. A wheel's
 * `wheel` offset is how far its hub sits above its rest place on the body
 * (+ compressed, - hanging).
 */
export interface SuspensionTuning {
  /** Wheel contact points (x, z) in the mount's frame. Default: the def's drawn `wheels`. */
  wheels?: [number, number][];
  /** Hub height over the ground at rest (the tyre radius). Default: the drawn wheels' height, else 0.4. */
  hub?: number;
  /** How far a wheel can hang below its rest place (m), and how far it compresses before the bump stop. */
  travel: number;
  bump: number;
  /** Progressive spring: at the bump stop it pushes 1 + this many times as hard as a straight one would. */
  rise: number;
  /** Ring frequency (Hz) and damping (share of critical): low and soft is floaty and bouncy. */
  freq: number;
  damping: number;
  /** Steady pitch (rad) per m/s² of forward acceleration (squat under power, dive under brakes). */
  squat: number;
  /** Steady roll (rad) per m/s² of sideways acceleration (leaning out of a turn). */
  lean: number;
  /** In the air: nose-down pitch acceleration (rad/s²), the little tumble. */
  tumble: number;
  /** Most the body tilts (rad). */
  maxTilt: number;
  /** The front wheels' drawn steering lock (rad). */
  steer: number;
}

export interface SuspensionState {
  h: number;
  hv: number;
  p: number;
  pv: number;
  r: number;
  rv: number;
  /** Per wheel: hub offset from rest (m, + compressed). */
  wheel: number[];
  /** Per wheel: ground height under it relative to the vehicle's feet (null: nothing in reach), last sampled. */
  ground: (number | null)[];
  /** Wheels touching the ground. */
  contact: number;
  /** The front wheels' steering (-1..1, eased). */
  steer: number;
  /** Nothing moving: a parked vehicle can skip it. */
  settled: boolean;
  /** The ground's own climb under it (m/s, eased): `hv` is the body's speed over that. */
  climb: number;
}

/** A tuning with its wheels resolved. */
export interface SuspensionSetup extends SuspensionTuning {
  points: [number, number][];
  hubY: number;
}

const setups = new WeakMap<MountDef, SuspensionSetup | null>();

/** The def's suspension with its wheels resolved, or null (no raycast suspension: the older drawn-only kind). */
export function suspensionOf(def: MountDef): SuspensionSetup | null {
  let s = setups.get(def);
  if (s !== undefined) return s;
  const t = def.vehicle?.suspension;
  if (!t) s = null;
  else {
    const drawn = def.wheels?.at;
    const points = t.wheels ?? drawn?.map(([x, , z]): [number, number] => [x, z]) ?? [];
    s = points.length >= 3 ? { ...t, points, hubY: t.hub ?? drawn?.[0]?.[1] ?? 0.4 } : null;
  }
  setups.set(def, s);
  return s;
}

export function newSuspension(setup: SuspensionSetup): SuspensionState {
  const n = setup.points.length;
  return { h: 0, hv: 0, p: 0, pv: 0, r: 0, rv: 0, wheel: new Array<number>(n).fill(0), ground: new Array<number | null>(n).fill(0), contact: n, steer: 0, settled: true, climb: 0 };
}

/** A point of the vehicle (its frame) with the body's nose and lean, as the client draws them: roll first, then pitch. */
export function leaned(s: Pick<SuspensionState, 'p' | 'r'>, [x, y, z]: readonly [number, number, number]): [number, number, number] {
  const cr = Math.cos(s.r);
  const sr = Math.sin(s.r);
  const cp = Math.cos(s.p);
  const sp = Math.sin(s.p);
  const up = y * cr - x * sr;
  return [x * cr + y * sr, up * cp + z * sp, z * cp - up * sp];
}

/** What the chassis did this step. */
export interface SuspensionInput {
  /** The vehicle probe is on the ground. */
  grounded: boolean;
  /** Forward and rightward acceleration of the chassis (m/s²). */
  aLong: number;
  aLat: number;
  /** How far the vehicle's feet rose this step (m): the body doesn't go with them, its springs bring it. */
  rise: number;
  /** Steering input (-1..1). */
  steer: number;
}

/** How fast (share of the way per step) and how far (m/s) the ground's steady climb is followed. */
const CLIMB_EASE = 0.12;
const CLIMB_MAX = 8;
/** The most one of four wheels pushes, as an acceleration of the whole body (m/s²): a hard landing sinks in instead of kicking. */
const WHEEL_PUSH = 65;
/** On its way back up from a landing the body is damped this much more, and a wheel on the ground holds it down by this much (m/s²): one short rebound. */
const REBOUND = 1.5;
const WHEEL_PULL = 3 * PLAYER.gravity;
/** A tyre rolls up a kerb, it isn't lifted in a tick: how fast the ground under a wheel may change beyond the climb (m/s). */
const TYRE_ROLL = 5;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** The feet moved further than this in a step (m): put somewhere else (a teleport), and the body with them. */
const CARRIED = 1.5;

/**
 * The ground found under wheel `i` this step (`g`, relative to the feet now, null: none in reach): a kerb's edge comes
 * under the tyre over a few steps, as a round tyre rolls over it. `rise`: how far the feet rose since the last one.
 */
export function rollOnto(s: SuspensionState, i: number, g: number | null, rise: number, dt: number): void {
  const was = s.ground[i];
  const most = (TYRE_ROLL + Math.abs(s.climb)) * dt;
  s.ground[i] = g === null || was === null || was === undefined || Math.abs(rise) >= CARRIED ? g : clamp(g, was - rise - most, was - rise + most);
}

/** Advance the sprung body by `dt` over the ground in `s.ground` (the match samples it first). */
export function stepSuspension(s: SuspensionState, t: SuspensionSetup, dt: number, input: SuspensionInput): void {
  const w = 2 * Math.PI * t.freq;
  const k = w * w;
  const c = 2 * t.damping * w;
  const n = t.points.length;
  if (Math.abs(input.rise) < CARRIED) {
    // The feet's height is the frame `h` is told in, not the body's: what they did beyond the ground's steady climb
    // comes off it, and the body keeps the speed it had in the world. In the air that frame is the feet's own fall.
    const to = input.rise / dt;
    const climb = input.grounded ? s.climb + (clamp(to, -CLIMB_MAX, CLIMB_MAX) - s.climb) * CLIMB_EASE : to;
    s.hv += s.climb - climb;
    s.climb = climb;
    s.h -= input.rise - climb * dt;
  } else s.climb = 0;
  let f = 0;
  let fp = 0;
  let fr = 0;
  let zz = 0;
  let xx = 0;
  let contact = 0;
  for (let i = 0; i < n; i++) {
    const [x, z] = t.points[i]!;
    zz += z * z;
    xx += x * x;
    const g = s.ground[i];
    // Spring extension past rest: the body's hub place over the ground under the wheel.
    const ext = g === null || g === undefined ? Infinity : s.h + z * s.p - x * s.r - g;
    let fi: number;
    if (ext < t.travel) {
      contact++;
      const v = s.hv + z * s.pv - x * s.rv;
      const deep = Math.max(0, -ext) / t.bump;
      fi = clamp(-k * ext * (1 + t.rise * deep * deep) - (v > 0 && ext < 0 ? REBOUND * c : c) * v, -WHEEL_PULL, (WHEEL_PUSH * n) / 4);
      s.wheel[i] = clamp(-ext, -t.travel, t.bump);
    } else {
      // Hanging: nothing holds the body up there.
      fi = -PLAYER.gravity;
      s.wheel[i] = -t.travel;
    }
    f += fi;
    fp += fi * z;
    fr -= fi * x;
  }
  let hAcc = f / n;
  let pAcc = fp / Math.max(1e-3, zz) + t.squat * k * input.aLong;
  let rAcc = fr / Math.max(1e-3, xx) - t.lean * k * input.aLat;
  if (!contact) {
    // In the air the whole thing falls as one: the body comes back to its rest height on the hubs, and it keeps the
    // spin it left the ground with, the nose dropping a little (a soft hand keeps it from flipping).
    // (Afloat, `grounded` with no wheel on anything, it lies level instead.)
    hAcc = -k * s.h * 0.5 - c * s.hv;
    pAcc = (input.grounded ? -s.p * k * 0.5 : s.p > -t.maxTilt * 0.7 ? -t.tumble : 0) - s.pv * (input.grounded ? c : 0.6);
    rAcc = -s.r * k * (input.grounded ? 0.5 : 0.08) - s.rv * (input.grounded ? c : 0.6);
  }
  s.contact = contact;
  // Semi-implicit Euler: stable at 60 Hz for these stiffnesses.
  s.hv = clamp(s.hv + hAcc * dt, -8, 8);
  s.pv = clamp(s.pv + pAcc * dt, -4, 4);
  s.rv = clamp(s.rv + rAcc * dt, -4, 4);
  s.h += s.hv * dt;
  s.p += s.pv * dt;
  s.r += s.rv * dt;
  const hLo = -t.bump - 0.12;
  const hHi = t.travel + 0.25;
  if (s.h < hLo || s.h > hHi) {
    s.h = clamp(s.h, hLo, hHi);
    s.hv = 0;
  }
  if (Math.abs(s.p) > t.maxTilt) {
    s.p = clamp(s.p, -t.maxTilt, t.maxTilt);
    if (s.p * s.pv > 0) s.pv = 0;
  }
  if (Math.abs(s.r) > t.maxTilt) {
    s.r = clamp(s.r, -t.maxTilt, t.maxTilt);
    if (s.r * s.rv > 0) s.rv = 0;
  }
  s.steer += (input.steer - s.steer) * Math.min(1, dt * 10);
  if (Math.abs(s.steer) < 1e-3) s.steer = 0;
  s.settled = input.grounded && Math.abs(s.hv) + Math.abs(s.pv) + Math.abs(s.rv) < 0.01 && Math.abs(input.aLong) + Math.abs(input.aLat) < 0.05 && s.steer === 0;
}

/**
 * The snapshot entry of a vehicle with suspension (`ms`): [mount index, height (cm, to the millimetre), pitch (mrad, + nose up), roll
 * (mrad, + leaning right), steering (-100..100), ...each wheel's hub offset (cm, + compressed)].
 */
export function suspensionSnapshot(index: number, s: SuspensionState): number[] {
  const out = [index, Math.round(s.h * 1000) / 10, Math.round(s.p * 1000), Math.round(s.r * 1000), Math.round(s.steer * 100)];
  for (const w of s.wheel) out.push(Math.round(w * 100));
  return out;
}
