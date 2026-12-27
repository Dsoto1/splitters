import { gunplayOf, type GameEvent, type Tuple3, type Vec3, type WeaponDefinition } from '@tiletrigger/shared';
import type { AudioSystem, PlayOptions, SoundId } from './audio.ts';
import { farGunOf } from './farShots.ts';

/**
 * Rounds that nearly got you (docs/AUDIO.md "Near misses"; sound pass 3, owner 2026-11-29 and 26 December 2026):
 * - **going by**: a rifle's or a sniper's round is faster than sound and cracks; a pistol's, an SMG's or a shotgun's
 *   whizzes, softer; a beam hisses by, higher. The closer, the louder. One a shot (its nearest pellet), as long after the
 *   shot as the round takes to you: before the report of a gun far off (farShots.ts);
 * - **landing**: within a few metres of you, on top of the surface's own impact (impact.*): a snap on anything hard,
 *   pitched by what it is, a dull thup in soft ground, and now and then a ricochet off metal and stone, more often the
 *   flatter it came in.
 * A round still in the air when its shot is told (the match tells the rest of its flight when it lands) is followed on
 * along its line, gravity included, as far as nothing of the level stands in its way: one ray, and only for a round that
 * would go by somebody on this screen. A shot that goes by nobody allocates nothing.
 */

type Shot = Extract<GameEvent, { e: 'shot' }>;

/** A round this fast at the muzzle (m/s) breaks the sound barrier with room to spare: it cracks, a slower one whizzes. */
export const CRACK_FROM = 500;
/** Heard going by within this many metres of a head. */
export const CRACK_NEAR = 3.5;
export const WHIZZ_NEAR = 2.5;
/** ...and only this far from the gun and farther (closer, its report covers the round). */
export const FROM_GUN = 4;
/** Two rounds going by are at least this far apart (ms): a machine gun's burst stays a burst, a crowd's fire no buzz. */
export const PASS_APART = 35;
/** A round on its way that would go through a body here (this far round its middle, this far over its eyes) hits it, as good as always: the hit says so. */
const BODY = 0.45;
const BODY_UP = 0.25;
/** Landing within this of a head: a snap (or a thup), and a ricochet a little farther. At least so far apart (ms). */
export const SNAP_NEAR = 4;
export const RICOCHET_NEAR = 6;
export const SNAP_APART = 60;
export const RICOCHET_APART = 180;
/** A round this heavy (the anti-materiel rifle's, the culverin's ball) goes by lower. */
const HUGE_ROUND = 110;
/** Two captions of it at least this far apart (ms): one round's snap and ricochet are one line. */
const SAID_APART = 60;

/** How a gun's rounds go by. */
export interface Pass {
  sound: SoundId;
  near: number;
  rate: number;
  gain: number;
  /** m/s; 0: there at once. */
  speed: number;
  /** A bullet, that snaps and ricochets where it lands (a beam doesn't). */
  bullet: boolean;
}

function made(def: WeaponDefinition): Pass | null {
  if (def.grapple || def.kind !== 'hitscan') return null;
  if (def.view.beam) return { sound: 'bullet.flyby', near: WHIZZ_NEAR, rate: 1.35, gain: 0.8, speed: 0, bullet: false };
  const speed = gunplayOf(def).ballistic?.velocity ?? 0;
  const heavy = def.damage >= HUGE_ROUND;
  // (A mounted machine gun has no speed of its own: it goes by the recording it fires with.)
  const cracks = speed ? speed >= CRACK_FROM : !def.family && farGunOf(def.view.sound ?? '')?.family === 'rifle';
  return cracks
    ? { sound: 'bullet.crack', near: CRACK_NEAR, rate: heavy ? 0.85 : 1, gain: heavy ? 1.15 : 1, speed, bullet: true }
    : { sound: 'bullet.flyby', near: WHIZZ_NEAR, rate: heavy ? 0.7 : 1, gain: heavy ? 1.3 : 1, speed, bullet: true };
}

/** A barrel built into something else (the Battle Axe's blunderbuss: its second trigger). */
const BUILT_IN: Pass = { sound: 'bullet.flyby', near: WHIZZ_NEAR, rate: 1, gain: 1, speed: 0, bullet: true };

const passes = new WeakMap<object, Pass | null>();
/** How a gun's rounds go by (null: nothing of it does), kept per gun; `alt`: those of its second trigger. */
export function passOf(def: WeaponDefinition, alt = false): Pass | null {
  if (alt && def.kind === 'melee') return def.alt?.kind === 'hitscan' ? BUILT_IN : null;
  let p = passes.get(def);
  if (p === undefined) passes.set(def, (p = made(def)));
  return p;
}

/** What a round landing close by adds to the surface's own sound (by that sound's id): a snap or a thup, and how often a ricochet. */
const LANDING: Readonly<Record<string, { sound: SoundId; rate: number; gain: number; ricochet: number }>> = {
  'impact.world': { sound: 'bullet.snap', rate: 1, gain: 1, ricochet: 0.25 },
  'impact.stone': { sound: 'bullet.snap', rate: 0.95, gain: 1, ricochet: 0.3 },
  'impact.metal': { sound: 'bullet.snap', rate: 1.2, gain: 1, ricochet: 0.55 },
  'impact.sheet': { sound: 'bullet.snap', rate: 1.1, gain: 1, ricochet: 0.35 },
  'impact.ice': { sound: 'bullet.snap', rate: 1.25, gain: 0.9, ricochet: 0.2 },
  'impact.glass': { sound: 'bullet.snap', rate: 1.35, gain: 0.7, ricochet: 0 },
  'impact.wood': { sound: 'bullet.snap', rate: 0.7, gain: 0.8, ricochet: 0 },
  'impact.soft': { sound: 'bullet.thup', rate: 1, gain: 1, ricochet: 0 },
};

/** Somebody on this screen: whose, where their eyes are (standing, crouching or lying) and how high their feet. */
export interface Head {
  slot: number;
  x: number;
  y: number;
  z: number;
  feet: number;
}

/** The level under a ray: how far to it and which way it faces (view.ts raycastLevel), or null. */
type Cast = (from: Vec3, dir: Vec3, max: number) => { dist: number; normal: Vec3 } | null;

/** Whether nothing of the level stands between two places. */
export function lineClear(cast: Cast, from: Vec3, to: Vec3): boolean {
  const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  return d < 0.05 || !cast(from, { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d }, d);
}

/** How flat a round from `from` struck at `to`: 0 straight on, 1 along the surface (one half when nothing of the level is there: a door, a crate). */
export function grazeOf(cast: Cast, from: Vec3, to: Vec3): number {
  const d = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  if (d < 0.05) return 0.5;
  const dir = { x: (to.x - from.x) / d, y: (to.y - from.y) / d, z: (to.z - from.z) / d };
  const back = Math.min(d, 0.4);
  const n = cast({ x: to.x - dir.x * back, y: to.y - dir.y * back, z: to.z - dir.z * back }, dir, back + 0.4)?.normal;
  return n ? 1 - Math.min(1, Math.abs(n.x * dir.x + n.y * dir.y + n.z * dir.z)) : 0.5;
}

/** How loud, by how close: whole at the head, a little over half at the edge of hearing it (the distance itself takes the rest). */
const closeness = (d: number, near: number) => 1 - 0.45 * Math.min(1, d / near);

export class NearMiss {
  private readonly at: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly seen: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly opts: PlayOptions & { at: Vec3 } = { at: this.at };
  private passAt = -1e9;
  private snapAt = -1e9;
  private ricochetAt = -1e9;
  private saidAt = -1e9;
  /** Rounds heard going by, snaps and thups, ricochets (tests, the crowd's measure). */
  readonly stats = { passed: 0, landed: 0, ricochets: 0, blocked: 0 };

  constructor(
    private readonly audio: Pick<AudioSystem, 'play'>,
    /** Whether the level leaves the straight line between two places free. */
    private readonly clear: (from: Vec3, to: Vec3) => boolean,
    /** How flat a round from `from` struck at `to`: 0 straight on, 1 along the surface. */
    private readonly graze: (from: Vec3, to: Vec3) => number,
    private readonly random: () => number = Math.random,
  ) {}

  /** A shot (`now`, ms): where its nearest round goes by one of the first `n` heads, but the shooter's own and one it hit. */
  shot(ev: Shot, def: WeaponDefinition, heads: readonly Head[], n: number, now: number): void {
    const p = n && ev.to.length ? passOf(def, !!ev.alt) : null;
    if (!p) return;
    const [fx, fy, fz] = ev.from;
    const speed = p.speed ? (ev.v ?? p.speed) : 0;
    let best = p.near;
    let after = -1;
    let round = -1;
    for (let k = 0; k < n; k++) {
      const h = heads[k]!;
      if (h.slot === ev.s) continue;
      for (let i = 0; i < ev.to.length; i++) {
        if (ev.hit[i] === h.slot) continue;
        const to = ev.to[i]!;
        let ux = to[0] - fx;
        let uy = to[1] - fy;
        let uz = to[2] - fz;
        const flown = Math.hypot(ux, uy, uz);
        if (flown < 1e-3) continue;
        ux /= flown;
        uy /= flown;
        uz /= flown;
        const s = (h.x - fx) * ux + (h.y - fy) * uy + (h.z - fz) * uz;
        if (s < FROM_GUN) continue;
        // It ended before it came past, or it is still in the air and flies on.
        const on = s >= flown;
        if (on && (s > def.range || !ev.fl?.includes(i))) continue;
        const t = speed ? s / speed : 0;
        const x = fx + ux * s;
        const y = fy + uy * s - (on ? 0.5 * (ev.g ?? 0) * t * t : 0);
        const z = fz + uz * s;
        const side = Math.hypot(h.x - x, h.z - z);
        const d = Math.hypot(side, h.y - y);
        if (d >= best) continue;
        if (on && side < BODY && y < h.y + BODY_UP && y > h.feet) continue;
        best = d;
        after = t;
        round = on ? i : -1;
        this.at.x = x;
        this.at.y = y;
        this.at.z = z;
      }
    }
    if (after < 0) return;
    const due = now + after * 1000;
    if (Math.abs(due - this.passAt) < PASS_APART) return;
    if (round >= 0 && !this.clear(this.see(ev.to[round]!), this.at)) {
      this.stats.blocked++;
      return;
    }
    this.passAt = due;
    this.stats.passed++;
    this.play(p.sound, p.gain * closeness(best, p.near), p.rate, after, due);
  }

  /**
   * A round of `by`'s gun struck the level at `to`, coming from `from`, with the surface's own sound `surface`: what is
   * heard besides, when that is close to one of the first `n` heads (not the shooter's own). `alt`: its second trigger's.
   */
  landed(surface: string, by: number, from: Tuple3, to: Tuple3, def: WeaponDefinition, heads: readonly Head[], n: number, now: number, alt = false): void {
    const l = LANDING[surface];
    if (!l || !n || !passOf(def, alt)?.bullet) return;
    let d = RICOCHET_NEAR;
    for (let k = 0; k < n; k++) {
      const h = heads[k]!;
      if (h.slot !== by) d = Math.min(d, Math.hypot(h.x - to[0], h.y - to[1], h.z - to[2]));
    }
    if (d >= RICOCHET_NEAR) return;
    this.at.x = to[0];
    this.at.y = to[1];
    this.at.z = to[2];
    if (d < SNAP_NEAR && now - this.snapAt >= SNAP_APART) {
      this.snapAt = now;
      this.stats.landed++;
      this.play(l.sound, l.gain * closeness(d, SNAP_NEAR), l.rate, 0, now);
    }
    if (!l.ricochet || now - this.ricochetAt < RICOCHET_APART) return;
    // (How flat it came in is a ray: asked only when the dice allow one at all.)
    const r = this.random() / l.ricochet;
    if (r >= 1.6 || r >= 0.4 + 1.2 * this.graze(this.see(from), this.at)) return;
    this.ricochetAt = now;
    this.stats.ricochets++;
    this.play('bullet.ricochet', closeness(d, RICOCHET_NEAR), 1, 0.015, now);
  }

  /** A new match or map. */
  clearAll(): void {
    this.passAt = this.snapAt = this.ricochetAt = this.saidAt = -1e9;
  }

  private see(p: Tuple3): Vec3 {
    this.seen.x = p[0];
    this.seen.y = p[1];
    this.seen.z = p[2];
    return this.seen;
  }

  private play(id: SoundId, gain: number, rate: number, delay: number, due: number): void {
    const o = this.opts;
    o.gain = gain;
    o.rate = rate;
    o.delay = delay;
    // ("Shots nearby": one line for a round's snap and its ricochet; `fire.cycle` captions nothing.)
    const said = Math.abs(due - this.saidAt) < SAID_APART;
    o.caption = said ? 'fire.cycle' : undefined;
    if (!said) this.saidAt = due;
    this.audio.play(id, o);
  }
}
