import type { MatchRules, WeaponDefinition } from '@tiletrigger/shared';
import { holdoverFor } from './holdover.ts';
import type { HoldoverMark } from './hud.ts';
import { eyepieceOf, opticFor } from './optics.ts';
import { OPTIC_IN, OPTIC_OUT, opticFrame } from './opticView.ts';
import { ADS_FOV } from './sightPose.ts';

/** What the view (view.ts setOptic) and the HUD (hud.ts setOptic) show while the eye is on an optic. */
export interface OpticLook {
  /** The camera's field of view. */
  fov: number;
  squash: number;
  lens: number;
  blend: number;
  reticle: string;
  marks: readonly HoldoverMark[];
}

/**
 * One player's eye on a real optic (opticView.ts): once the sights are up, it comes onto the model's own scope, or the
 * 2x optic their loadout put on the gun's top. Every player at one screen has their own (session.ts, seatPlayer.ts).
 */
export class OpticEye {
  /** How far the eye is onto it (0..1), and the gun it belongs to. */
  blend = 0;
  private weapon: WeaponDefinition | undefined;

  /** `ads`: aiming down the sights of `weapon` in first person; `up` how far they are up (0..1), `hipFov` the view's field of view from the hip. `slot`: whose picks (none: yours). */
  step(dt: number, weapon: WeaponDefinition | undefined, ads: boolean, up: number, hipFov: number, rules: Pick<MatchRules, 'ballistics'>, slot?: number): OpticLook | null {
    const optic = ads && weapon ? eyepieceOf(weapon, opticFor(weapon, slot)) : undefined;
    this.blend = optic && up > 0.9 ? Math.min(1, this.blend + dt / OPTIC_IN) : Math.max(0, this.blend - dt / OPTIC_OUT);
    if (!optic && this.blend > 0 && weapon !== this.weapon) this.blend = 0;
    if (optic) this.weapon = weapon;
    const held = this.weapon;
    const carried = held ? opticFor(held, slot) : null;
    const spec = held ? eyepieceOf(held, carried) : undefined;
    if (!held || !spec || this.blend <= 0) return null;
    const frame = opticFrame(spec, hipFov * ADS_FOV, hipFov, this.blend);
    return {
      fov: frame.worldFov,
      squash: frame.squash,
      lens: frame.lens,
      blend: this.blend,
      reticle: carried?.kind.reticle ?? spec.reticle ?? 'duplex',
      // Holdover marks (spec §5): the glass's edge spans the world's half-angle times its share.
      marks: holdoverFor(held, rules, Math.tan(frame.worldFov / 2) * frame.lens, 3.6),
    };
  }
}
