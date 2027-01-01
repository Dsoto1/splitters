// How the right stick turns the view (docs/CONTROLS.md, "Stick feel"): the tilt in, radians a second out. Pure, so the
// numbers can be tested and read off (test/stickFeel.test.ts); input.ts multiplies in look speed, zoom and aim assist.

/** `classic`: the feel until 2026, each axis on its own. `quick`: the tilt as a whole, and faster while it is held at the rim. */
export const STICK_FEELS = ['classic', 'quick'] as const;
export type StickFeel = (typeof STICK_FEELS)[number];
export const STICK_FEEL_LABELS: Record<StickFeel, string> = { classic: 'Classic', quick: 'Quick' };
/** What plays for somebody who has not chosen. */
export const STICK_FEEL_DEFAULT: StickFeel = 'classic';
export const stickFeelOf = (v: unknown): StickFeel => ((STICK_FEELS as readonly unknown[]).includes(v) ? (v as StickFeel) : STICK_FEEL_DEFAULT);

/** Classic: radians a second at full tilt, and the share of it up and down. */
const CLASSIC = { turn: 3.4, rise: 0.7 } as const;

const DEG = Math.PI / 180;
/**
 * Quick: `turn` at full tilt, `rise` the share of it up and down, `curve` the power of the tilt (fine near the centre),
 * `rim` the tilt that counts as full (few sticks reach 1 all the way round). Held there for `wait` s it rises to `fast`
 * within `ramp` s; never while aiming.
 */
export const QUICK = { turn: 230 * DEG, fast: 360 * DEG, rise: 0.75, curve: 2, rim: 0.96, wait: 0.15, ramp: 0.25 } as const;

/** One axis past its dead zone, 0 to 1 again from there. */
export const axisPast = (v: number, dz: number): number => (Math.abs(v) < dz ? 0 : Math.sign(v) * ((Math.abs(v) - dz) / (1 - dz)));

/** One stick's turning: it remembers how long it has been at the rim. */
export class StickTurn {
  private held = 0;

  /** Radians a second for the stick at (`x`, `y`), right and down positive; `dt`: seconds since the last reading. */
  rate(feel: StickFeel, x: number, y: number, dz: number, dt: number, aiming: boolean): { x: number; y: number } {
    if (feel === 'classic') {
      this.held = 0;
      const [cx, cy] = [axisPast(x, dz), axisPast(y, dz)];
      return { x: cx * Math.abs(cx) * CLASSIC.turn, y: cy * Math.abs(cy) * CLASSIC.turn * CLASSIC.rise };
    }
    const tilt = Math.hypot(x, y);
    if (tilt <= dz) {
      this.held = 0;
      return { x: 0, y: 0 };
    }
    const past = Math.min(1, (tilt - dz) / (QUICK.rim - dz));
    // (Only sideways: a half turn is what is far; up and down ends after a quarter.)
    const side = past >= 1 && !aiming ? Math.abs(x) / tilt : 0;
    this.held = side > 0.9 ? this.held + dt : 0;
    const boost = Math.min(1, Math.max(0, (this.held - QUICK.wait) / QUICK.ramp));
    const speed = past ** QUICK.curve;
    return { x: (x / tilt) * speed * (QUICK.turn + (QUICK.fast - QUICK.turn) * boost), y: (y / tilt) * speed * QUICK.turn * QUICK.rise };
  }

  /** The stick let go, or another controller: the next hold at the rim starts from nothing. */
  reset(): void {
    this.held = 0;
  }
}
