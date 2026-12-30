import { WEAPON_ATTACHMENTS } from '@tiletrigger/shared/attachments';
import { DEFAULT_MOVE, gunplayOf, type ReloadRun, type ReloadSpec, type WeaponDefinition } from '@tiletrigger/shared';

/**
 * Your own gun's motion through a reload (RELOAD-FEEL, owner, 2026-12-29; docs/GUNPLAY_SPEC.md, "The reload you see").
 * Everything here is drawn only: what is loaded when is the reload's own (sim/gunplay.ts stepReload), and this reads
 * its ticks and stages. A rifle tilts inward and its magazine comes out, a new one goes in, and an empty gun is
 * chambered; a pistol turns a little; a shotgun takes its shells one by one; a heavy gun sinks further and settles slower.
 */

/** Where the reloading gun and the off hand are, against how they are held (metres and radians, in the gun's own frame). */
export interface ReloadPose {
  /** The gun, down and back toward you, and to the middle. */
  drop: number;
  back: number;
  inward: number;
  /** The gun's turns: muzzle down (+), its near side turned up to you (+), muzzle to the side (+ right). */
  pitch: number;
  roll: number;
  yaw: number;
  /** How far (0..1) the off hand has left its place on the gun for `hand`. */
  away: number;
  /** The off hand's point: right, up, ahead of the gun's grip (model metres). */
  hand: [number, number, number];
  /** The magazine, from its seat: down (model metres), and whether it is with the gun or in the hand at all. */
  mag: number;
  magOut: boolean;
  /** What the off hand brings to a gun that shows no magazine of its own coming out: a pistol's, or a shell. */
  carry: 'shell' | 'round' | 'magazine' | null;
}

export const RESTING: Readonly<ReloadPose> = { drop: 0, back: 0, inward: 0, pitch: 0, roll: 0, yaw: 0, away: 0, hand: [0, 0, 0], mag: 0, magOut: false, carry: null };

/** What of a gun its reload is drawn by. */
export interface ReloadShape {
  style: 'long' | 'pistol';
  spec: ReloadSpec;
  /** 0 a light gun .. 1 the heaviest. */
  weight: number;
  /** From the grip (right, up, ahead; model m): where the magazine is held, where shells go in, where the bolt is. */
  magazine: [number, number, number];
  port: [number, number, number];
  bolt: [number, number, number];
}

/** A light gun's running speed, and the heaviest's: a gun's weight in the hands is read from what it costs to carry. */
const HEAVY_MOVE = 0.88;

/** A reload shorter than this (ticks) is over before a hand could do anything (the Arena Disc coming back): no stages. */
const SEEN = 20;
const shortest = (r: ReloadSpec): number => (r.type === 'shell' ? r.start + r.each + r.end : Math.min(r.tactical, r.empty));

const shapes = new WeakMap<WeaponDefinition, ReloadShape | null>();

/** How `def`'s reload is drawn (null: it has none, or isn't a gun held by a grip). */
export function reloadShape(def: WeaponDefinition): ReloadShape | null {
  const known = shapes.get(def);
  if (known !== undefined) return known;
  const hold = def.view.hold;
  const g = gunplayOf(def);
  let out: ReloadShape | null = null;
  if (hold && (hold.style === 'long' || hold.style === 'pistol') && def.magazine > 0 && !def.heat && shortest(g.reload) >= SEEN) {
    const span = hold.support && hold.style === 'long' ? Math.max(0.08, hold.support[2] - hold.grip[2]) : 0;
    const up = hold.support && hold.style === 'long' ? hold.support[1] - hold.grip[1] : 0;
    // Where the gun's own magazine is, as measured for the longer one (tools/content/gun-top.mjs).
    const mag = WEAPON_ATTACHMENTS[def.id]?.magazine?.stretch;
    out = {
      style: hold.style,
      spec: g.reload,
      weight: Math.max(0, Math.min(1, (DEFAULT_MOVE - g.handling.move) / (DEFAULT_MOVE - HEAVY_MOVE))),
      magazine: hold.style === 'pistol' ? [0, -0.09, -0.01] : mag ? [-0.012, mag.y - 0.045 - hold.grip[1], (mag.from + mag.to) / 2 - hold.grip[2]] : [0, up - 0.07, span * 0.5],
      // (A revolver's cylinder is above the hand and ahead of it.)
      // (A long gun's shells go in under the receiver, just ahead of the trigger: further along the tube the arm came short
      // of it, and its shoulder stretched into view after it.)
      port: hold.style === 'pistol' ? [-0.025, 0.045, 0.1] : [0, up - 0.02, span * 0.28],
      bolt: hold.style === 'pistol' ? [-0.035, 0.075, -0.02] : [-0.05, up + 0.04, span * 0.3],
    };
  }
  shapes.set(def, out);
  return out;
}

const clamp = (x: number): number => Math.max(0, Math.min(1, x));
/** Eased 0..1 between `a` and `b`. */
const ramp = (t: number, a: number, b: number): number => {
  const x = b > a ? clamp((t - a) / (b - a)) : t >= b ? 1 : 0;
  return x * x * (3 - 2 * x);
};
/** A push that is quickly there and dies away: 1 just after `at`, gone `over` later. */
const knock = (t: number, at: number, over: number): number => (t < at || t > at + over ? 0 : Math.sin(Math.PI * Math.sqrt((t - at) / over)));
const mix = (a: readonly number[], b: readonly number[], k: number): [number, number, number] => [a[0]! + (b[0]! - a[0]!) * k, a[1]! + (b[1]! - a[1]!) * k, a[2]! + (b[2]! - a[2]!) * k];

/** Where the off hand goes for a new magazine or shell: out of view, below and beside you (from the grip, model m). */
const POUCH: readonly [number, number, number] = [-0.12, -0.42, 0.02];
/** Ticks a knock takes to die away, and the off hand to get back to its place at the end. */
const KNOCK = 9;
const RETURN = 14;
/** Ticks before the end it is there, as the drawn hand comes a little behind. */
const BACK = 2;
/** How far (model m) a magazine is drawn out of its seat before it is gone from view. */
const MAG_DROP = 0.34;
/** How much of that way the new one waits under the gun before it is pushed in. */
const UNDER = 0.18;

/** The pose of a reload `run` of a gun of `shape` (its ticks and stages, sim/gunplay.ts). */
export function reloadPose(shape: ReloadShape, run: Pick<ReloadRun, 'kind' | 't' | 'total' | 'stage'>): ReloadPose {
  const { spec, weight } = shape;
  const { t, total } = run;
  const pistol = shape.style === 'pistol';
  const lift = Math.min(12, total * 0.2);
  // The gun is up in front of you for the work, and goes back at the end.
  const up = ramp(t, 0, lift) * (1 - ramp(t, total - Math.min(RETURN, total * 0.25), total));
  const p: ReloadPose = {
    drop: up * (pistol ? -0.035 : -0.05 + 0.06 * weight),
    back: up * (pistol ? 0.02 : 0.03),
    inward: up * (pistol ? 0.04 : 0.05),
    pitch: up * (pistol ? -0.26 : -0.3 + 0.14 * weight),
    roll: up * (pistol ? 0.18 : 0.2 - 0.06 * weight),
    yaw: up * (pistol ? -0.12 : -0.2),
    away: 0,
    hand: [...shape.magazine],
    mag: 0,
    magOut: false,
    carry: null,
  };
  const push = 1 + weight * 0.6;
  if (spec.type === 'shell' || run.kind === 'shell') {
    const s = spec.type === 'shell' ? spec : { start: 0, each: total, end: 0 };
    const closing = total - s.end;
    if (t >= closing && s.end > 0) {
      // Closed (or pumped): the hand back on the gun, a short stroke along it.
      const back = ramp(t, closing, closing + s.end * 0.4);
      p.away = 1 - back;
      p.hand = [...shape.port];
      p.back += 0.025 * push * knock(t, closing + s.end * 0.4, Math.max(4, s.end * 0.5));
      return p;
    }
    p.away = ramp(t, 0, Math.max(1, s.start));
    if (t < s.start) {
      p.hand = mix(shape.port, POUCH, ramp(t, 0, s.start));
      return p;
    }
    // Each shell comes up from below and is in at the end of its own `each` (stepReload).
    const k = ((t - s.start) % s.each) / s.each;
    p.hand = mix(POUCH, shape.port, ramp(k, 0.1, 0.8));
    if (k > 0.08 && k < 0.92) p.carry = pistol ? 'round' : 'shell';
    if (k < 0.1 && t - s.start >= s.each) p.hand = mix(shape.port, POUCH, k * 5);
    p.drop -= 0.008 * push * ramp(k, 0.75, 1);
    p.pitch -= 0.05 * push * ramp(k, 0.75, 1);
    return p;
  }
  const chamber = run.kind === 'chamber';
  // The stages as stepReload rounds them. A gun whose new magazine counts only at the very end is seen to take it a
  // little sooner, so the hand is back on the gun when it's done.
  const outAt = chamber ? 0 : Math.max(1, Math.round(total * spec.out));
  const counts = Math.max(outAt, Math.round(total * spec.in));
  const inAt = chamber ? 0 : Math.min(counts, Math.max(Math.round(total * 0.84), total - RETURN - 4));
  if (!chamber && t < inAt) {
    if (t < outAt) {
      // To the magazine, and a tug on it.
      p.away = ramp(t, lift * 0.3, outAt * 0.75);
      p.drop += 0.012 * push * knock(t, outAt - 2, KNOCK);
      return p;
    }
    // Out and away with the old one; up with the new.
    const turn = outAt + (inAt - outAt) * 0.35;
    // (The new one is up under the gun early, to be seen, and pushed home at the end.)
    const under = turn + (inAt - turn) * 0.6;
    p.away = 1;
    p.magOut = true;
    if (pistol) p.carry = 'magazine';
    const gone = t < turn ? ramp(t, outAt, turn) : 1 - (1 - UNDER) * ramp(t, turn, under) - UNDER * ramp(t, under + 1, inAt - 1);
    p.mag = gone * MAG_DROP;
    p.hand = [shape.magazine[0] + POUCH[0] * gone, shape.magazine[1] - p.mag, shape.magazine[2] + (POUCH[2] - shape.magazine[2]) * gone * 0.5];
    p.drop += 0.012 * push * knock(t, outAt - 2, KNOCK);
    return p;
  }
  // Home: the gun is knocked up by it.
  if (!chamber) {
    const k = knock(t, inAt, KNOCK * push);
    p.drop -= 0.022 * push * k;
    p.pitch -= 0.07 * push * k;
  }
  // (Loaded only at the very end, there is no time left to work the bolt: the hand would still be off a gun that fires.)
  if (run.kind === 'tactical' || (!chamber && counts >= total)) {
    p.away = 1 - ramp(t, inAt + 2, Math.min(total - BACK, inAt + 2 + RETURN));
    return p;
  }
  // Chambered: the hand to the bolt, back with it, let go.
  const span = Math.max(1, total - inAt);
  const at = inAt + span * 0.35;
  const go = inAt + span * 0.62;
  const from = chamber ? shape.port : shape.magazine;
  p.away = (chamber ? ramp(t, 0, span * 0.25) : 1) * (1 - ramp(t, go + 1, total - BACK));
  const drawn = ramp(t, at, go) * (t < go ? 1 : 0);
  p.hand = mix(from, shape.bolt, ramp(t, inAt + 2, at));
  p.hand[2] -= drawn * 0.06;
  p.roll -= up * 0.2 * ramp(t, inAt, at);
  p.back += 0.012 * push * drawn - 0.02 * push * knock(t, go, KNOCK);
  p.pitch += 0.05 * push * knock(t, go, KNOCK);
  return p;
}

/** How quickly (1/s) the drawn gun follows its reload: a light gun, and the heaviest. Also how an interrupted reload lets go. */
const FOLLOW = 26;
const FOLLOW_HEAVY = 14;
/** The off hand and the magazine in it, quicker: a new magazine is seen to go in as it counts. */
const FOLLOW_HAND = 48;
const FOLLOW_HAND_HEAVY = 34;

/** One gun's reload as drawn: eased onto its pose, and back off it when the reload ends or is broken off. */
export class ReloadMotion {
  /** The pose now (read it, don't keep it). */
  readonly pose: ReloadPose = { ...RESTING, hand: [0, 0, 0] };
  private on = false;

  /** Whether there is anything to draw. */
  get active(): boolean {
    return this.on;
  }

  /** Nothing under way (another gun in hand). */
  clear(): void {
    Object.assign(this.pose, RESTING, { hand: this.pose.hand });
    this.on = false;
  }

  step(dt: number, shape: ReloadShape | null, run: Pick<ReloadRun, 'kind' | 't' | 'total' | 'stage'> | null): void {
    // (A run still at its start waits for the other gun of a pair, or for the first input: nothing moves yet.)
    const to = shape && run && run.t > 0 ? reloadPose(shape, run) : null;
    if (!to && !this.on) return;
    const p = this.pose;
    const k = 1 - Math.exp(-dt * (FOLLOW + (FOLLOW_HEAVY - FOLLOW) * (shape?.weight ?? 0)));
    const quick = 1 - Math.exp(-dt * (FOLLOW_HAND + (FOLLOW_HAND_HEAVY - FOLLOW_HAND) * (shape?.weight ?? 0)));
    const near = (a: number, b: number, by = k) => a + (b - a) * by;
    const t = to ?? RESTING;
    // The hand's point starts where it is wanted: `away` is what brings the hand there.
    for (let i = 0; i < 3; i++) p.hand[i] = to ? (p.away < 0.02 ? to.hand[i]! : near(p.hand[i]!, to.hand[i]!, quick)) : p.hand[i]!;
    for (const key of ['drop', 'back', 'inward', 'pitch', 'roll', 'yaw'] as const) p[key] = near(p[key], t[key]);
    for (const key of ['away', 'mag'] as const) p[key] = near(p[key], t[key], to ? quick : k);
    p.magOut = to ? to.magOut || p.mag > 0.004 : p.mag > 0.004;
    p.carry = to?.carry ?? null;
    this.on = !!to || Math.max(Math.abs(p.drop), Math.abs(p.pitch), Math.abs(p.roll), p.away, p.mag) > 0.002;
    if (!this.on) this.clear();
  }
}
