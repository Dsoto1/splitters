import { angleDelta } from '@tiletrigger/shared';
import { EYE_BOX, SCOPE_FEEL, type EyeBox, freshBreath, freshEyeBox, stepBreath, stepEyeBox, swayAt } from './scopeFeel.ts';

/** What a player's scope moves: their view's turn and height (input.ts). */
export interface ScopeAim {
  yaw: number;
  pitch: number;
  /** Shift, or a controller's L3 through a scope: they want to hold their breath. */
  readonly holdingBreath: boolean;
  /** In third person, on foot: there L3 swaps the shoulder while they aim, so a controller holds no breath. */
  readonly overShoulder: boolean;
}

/** And what it shows on (hud.ts). */
export interface ScopeHud {
  setBreath(breath: number, spent: boolean, overShoulder: boolean): void;
  setEyeBox(x: number, y: number, dark: number): void;
}

/**
 * One player's scope in their hands: the sway, the breath that steadies it and the scope's shadow (scopeFeel.ts has the
 * rules, content/optics.json `feel` the numbers). Every player at one screen has their own (session.ts, seatPlayer.ts).
 */
export class ScopeHold {
  /** Breath (1 full) and the sway's size. */
  readonly breath = freshBreath();
  /** The scope's shadow: where its clear picture sits on the glass. */
  eyeBox: EyeBox = { rx: 0, ry: 0, x: 0, y: 0 };
  private sway = { x: 0, y: 0, t: 0 };
  private swayShown = { x: 0, y: 0 };
  private last: { yaw: number; pitch: number; ry: number; rp: number } | null = null;

  /**
   * Scoped sway: the sights drift in a slow figure of eight, and the drift moves your real aim. Holding your breath
   * steadies it while it lasts; run out and it sways harder until you've recovered. The drift's size eases between the
   * three, so the aim never jumps.
   */
  step(dt: number, scoped: boolean, aim: ScopeAim, hud: ScopeHud): void {
    stepBreath(this.breath, dt, aim.holdingBreath, scoped);
    hud.setBreath(this.breath.level, this.breath.spent, aim.overShoulder);
    if (!scoped) {
      this.sway = { x: 0, y: 0, t: 0 };
      return;
    }
    const amp = SCOPE_FEEL.sway * this.breath.size;
    const at = swayAt((this.sway.t += dt));
    const x = at.x * amp;
    const y = at.y * amp;
    // Apply only the change, so your own aiming adds on top.
    aim.yaw += x - this.sway.x;
    aim.pitch += y - this.sway.y;
    this.sway.x = x;
    this.sway.y = y;
  }

  /**
   * The eye box this frame: the shadow slides with your own turning, against the gun's kick and a little with the
   * sway, and settles when the view is steady (and while you hold your breath: the sway it follows is small then).
   * `aimed`: the view with its recoil (prediction's aimAngles); null: no scope at the eye. `calm`: Reduce flashing.
   */
  stepEyeBox(dt: number, fov: number, aimed: { yaw: number; pitch: number } | null, calm: boolean, aim: ScopeAim, hud: ScopeHud): void {
    if (!aimed) {
      this.last = null;
      return;
    }
    const [ry, rp] = [aimed.yaw - aim.yaw, aimed.pitch - aim.pitch];
    const last = this.last;
    // Coming up to the eye: the shadow starts off the middle and opens.
    if (!last) this.eyeBox = freshEyeBox(calm);
    const turn = last ? { x: angleDelta(last.yaw, aim.yaw) - (this.sway.x - this.swayShown.x), y: aim.pitch - last.pitch - (this.sway.y - this.swayShown.y) } : { x: 0, y: 0 };
    const kick = last ? { x: ry - last.ry, y: rp - last.rp } : { x: 0, y: 0 };
    this.last = { yaw: aim.yaw, pitch: aim.pitch, ry, rp };
    this.swayShown = { x: this.sway.x, y: this.sway.y };
    const dir = SCOPE_FEEL.sway > 0 ? { x: this.sway.x / SCOPE_FEEL.sway, y: this.sway.y / SCOPE_FEEL.sway } : { x: 0, y: 0 };
    const e = stepEyeBox(this.eyeBox, dt, turn, kick, fov, dir, calm);
    hud.setEyeBox(e.x, e.y, (calm ? EYE_BOX.calm : EYE_BOX.normal).dark);
  }
}
