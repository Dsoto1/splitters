/**
 * A shot's kick on a third-person body (CQ01-RECOIL R2, owner approved 2026-12-21; docs/core-feel/2026-12-21-cq01-recoil-r2.md).
 * Cosmetic only (docs/GUNPLAY_SPEC.md §29, "Split Recoil": this is the visual recoil): the gun goes back along its
 * barrel and its muzzle rises, the right shoulder and the upper spine follow, and a spring brings it all back. It
 * changes no aim, no camera, no round's path: the animator (characterAnimator.ts) applies it to the gun after the gun is
 * aimed and before the hands are solved onto it.
 *
 * Sizes come from the weapon's own recoil numbers (gunplay `kick`: its `visual` strength and its first round's pitch),
 * so a pistol, a rifle and a shotgun differ. The weapon table is read only once it has loaded (weaponTableLoader.ts:
 * every match loads it first); this module imports none of it, so the menu's first JS (which carries the animator for
 * its hero) gains only these few lines.
 */
import type { KickSpec, WeaponDefinition, WeaponHold } from '@tiletrigger/shared';
import { weaponTableNow } from '../weaponTableLoader.ts';

/** How big one shot's kick is: the gun's travel back (m, at the body's size) and its muzzle's rise (radians). */
export interface ShotKickSize {
  back: number;
  rise: number;
}

export const SHOT_KICK_3P = {
  /**
   * The spring's rate (1/s): critically damped, so a shot's kick peaks at 1/ω (31 ms in), is 9% left 150 ms after the
   * shot reaches the body, 2% at 200 ms and gone by 250 ms (the owner's 100-200 ms recovery), with no overshoot or wobble.
   */
  omega: 32,
  /**
   * A shot's kick starts this far in (ms, half a 60 Hz frame): the frame the shot reaches the body on already shows half
   * of it (a gun kicks as it fires; the flash is on that frame), and the peak is the next frame.
   */
  lead: 8,
  /**
   * A burst's kick adds up to at most this many single shots' peaks (a sustained push, never a runaway): a shot finds
   * the body still part way into the last one's and adds its full kick to it (a rifle's burst peaks 1.19, a 900 rpm
   * SMG's 1.5, the fastest guns' near the cap).
   */
  cap: 1.8,
  /** Past one shot's peak each shot adds less, down to this share of a full kick at the cap, so every round shows. */
  least: 0.35,
  /** Back per unit of the weapon's visual kick strength (m), and at most. */
  backPer: 0.06,
  backMost: 0.08,
  /** Muzzle rise per unit of visual strength and per radian of the first round's mechanical kick, and at most (rad). */
  risePer: 0.04,
  risePitch: 0.6,
  riseMost: 0.16,
  /** A handgun: the arms take less back, the wrists flip the muzzle more. */
  pistolBack: 0.7,
  pistolRise: 1.5,
  /** Of the back: the gun's own slide against the shoulder; the shoulder's (the collarbone rolled back) is `shoulder`. */
  slide: 0.4,
  shoulder: 0.45,
  /** The collarbone's roll at most (rad). */
  clavicleMost: 0.25,
  /** The upper spine's lean back (rad) per radian of rise and per metre of back, over spine_02 and spine_03. */
  spineRise: 0.3,
  spineBack: 0.3,
  /** Below this the kick has settled (in single-shot peaks). */
  settled: 0.002,
} as const;

/** One shot's kick from the weapon's visual strength and first-round pitch (handguns lighter back, more flip). */
export function shotKickSize(visual: number, pitch: number, pistol: boolean): ShotKickSize {
  const k = SHOT_KICK_3P;
  return {
    back: Math.min(k.backMost, k.backPer * visual) * (pistol ? k.pistolBack : 1),
    rise: Math.min(k.riseMost, (k.risePer * visual + k.risePitch * pitch) * (pistol ? k.pistolRise : 1)),
  };
}

/** A weapon's kick: its gunplay kick's numbers, or for a gun without one (launchers, beams) as the view's own kick guesses. */
export function shotKickOf(def: WeaponDefinition, kick: KickSpec | null): ShotKickSize {
  const visual = kick?.visual ?? (def.view.beam ? 0.3 : def.projectile || def.pellets > 1 ? 1 : 0.45);
  return shotKickSize(visual, kick?.pitch[0] ?? 0, def.view.hold?.style === 'pistol');
}

/** Without the weapon table (a tool's page, a gun not in it): a rifle's and a service pistol's. */
const LONG = shotKickSize(0.6, 0.01, false);
const PISTOL = shotKickSize(0.5, 0.012, true);

/** Each weapon's kick by its hold, and by the hold's grip point (a hold the view copies keeps its points). */
let byHold: WeakMap<object, ShotKickSize> | null = null;

/** The kick for a gun held as `hold` (null: a melee hold, which doesn't kick). */
export function shotKickFor(hold: WeaponHold | null): ShotKickSize | null {
  if (!hold || hold.style === 'melee') return null;
  const table = weaponTableNow();
  if (table && !byHold) {
    byHold = new WeakMap();
    for (const def of Object.values(table.CORE_WEAPONS) as WeaponDefinition[]) {
      const h = def.view?.hold;
      if (!h || h.style === 'melee') continue;
      const size = shotKickOf(def, table.gunplayOf(def).kick);
      if (!byHold.has(h)) byHold.set(h, size);
      if (!byHold.has(h.grip)) byHold.set(h.grip, size);
    }
  }
  return byHold?.get(hold) ?? byHold?.get(hold.grip) ?? (hold.style === 'pistol' ? PISTOL : LONG);
}

/**
 * The kick's spring: how far into its kick a body is, in single-shot peaks (one shot from rest peaks at 1). Each shot
 * is an impulse on a critically damped spring, stepped exactly however far apart the evaluations are (animation LOD
 * evaluates a body at 20-60 Hz), so shots add up in a burst; the cap holds a burst's sum. No allocations.
 */
export class ShotKick {
  private x = 0;
  private v = 0;
  private t = 0;
  private live = false;

  /** A shot at `now` (ms). */
  fire(now: number): void {
    const k = SHOT_KICK_3P;
    this.advance(now);
    const room = this.x <= 1 ? 1 : Math.max(k.least, (k.cap - this.x) / (k.cap - 1));
    // The impulse (it peaks at 1 from rest) and where it is `lead` in: the spring is linear, so it adds as it is then.
    const dv = k.omega * Math.E * room;
    const lead = k.lead / 1000;
    const e = Math.exp(-k.omega * lead);
    this.x += dv * lead * e;
    this.v += dv * (1 - k.omega * lead) * e;
    this.live = true;
  }

  /** How far into the kick at `now` (ms): 0 at rest, 1 a single shot's peak, at most the cap. */
  at(now: number): number {
    if (!this.live) return 0;
    this.advance(now);
    const k = SHOT_KICK_3P;
    if (this.x > k.cap) {
      this.x = k.cap;
      if (this.v > 0) this.v = 0;
    }
    if (this.x < k.settled && this.v <= 0) {
      this.reset();
      return 0;
    }
    return Math.max(0, this.x);
  }

  /** Whether a kick is under way (false once it has settled, or after reset). */
  get active(): boolean {
    return this.live;
  }

  reset(): void {
    this.x = this.v = 0;
    this.live = false;
  }

  private advance(now: number): void {
    const dt = (now - this.t) / 1000;
    this.t = now;
    if (!this.live || dt <= 0) return;
    // x(t) = (x0 + (v0 + ωx0) t) e^-ωt, v(t) = (v0 - ω(v0 + ωx0) t) e^-ωt.
    const w = SHOT_KICK_3P.omega;
    const e = Math.exp(-w * dt);
    const c = this.v + w * this.x;
    this.x = (this.x + c * dt) * e;
    this.v = (this.v - w * c * dt) * e;
  }
}
