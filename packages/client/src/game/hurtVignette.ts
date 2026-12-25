import { ease } from './reduceFlashing.ts';

/**
 * Taking damage: the screen's edge tints (the HUD's #hurt; hud.ts `hurt`). Two looks:
 * - classic (Reduce flashing off): a saturated red edge that snaps on with each hit and fades over 0.6 s;
 * - calm (Reduce flashing on): a darker, duller red (not a saturated red: R / (R + G + B) stays under 0.8 in linear
 *   light, WCAG's red flash test), reaching less far in, that comes up over 0.15 s, holds while hits keep coming and
 *   goes over 0.8 s: under fire it is a steady tint instead of a red pulse with every hit.
 */
export interface HurtLook {
  /** Where the tint starts, as a share of the way from the centre to a corner. */
  readonly inner: number;
  readonly color: readonly [number, number, number];
  /** Its opacity at the corners. */
  readonly alpha: number;
}

export const HURT_LOOKS: Readonly<Record<'classic' | 'calm', HurtLook>> = {
  classic: { inner: 0.55, color: [200, 0, 0], alpha: 0.55 },
  calm: { inner: 0.62, color: [118, 50, 44], alpha: 0.5 },
};

/**
 * Sent back by a Rewind Mine: a steady violet tint at the edges only, up in 0.1 s, held, gone after 0.6 s; duller and
 * slower to come with Reduce flashing. Once a trip: a mine is used up by it, so it can't pulse.
 */
export const REWOUND_LOOK: HurtLook = { inner: 0.66, color: [104, 78, 168], alpha: 0.5 };
/** Its strength `ms` after the trip. */
export function rewoundLevel(ms: number, calm: boolean): number {
  const [rise, hold, fall] = calm ? [220, 420, 400] : [100, 420, 220];
  if (ms < 0 || ms >= rise + hold + fall) return 0;
  return (calm ? 0.6 : 1) * (ms < rise ? ms / rise : ms < rise + hold ? 1 : 1 - (ms - rise - hold) / fall);
}

/** Calm: its strength at most (of the classic's for the same hit) and how fast it comes and goes (s). */
export const CALM_HURT = { peak: 0.75, rise: 0.15, hold: 0.35, fall: 0.8 } as const;
/** Classic: a hit shows at full this long, then fades over FADE (s). */
const CLASSIC_HOLD = 0.09;
const CLASSIC_FADE = 0.6;

/** How strong the vignette is over time (0..1), from the hits and the clock. */
export class HurtFade {
  level = 0;
  private peak = 0;
  private lastHit = -Infinity;
  private at = 0;

  /** A hit of `amount` (health and armour lost) at `now` (ms). */
  hit(amount: number, now: number): void {
    const strength = Math.min(1, 0.45 + amount / 40);
    // Calm keeps the strongest hit while they keep coming; classic shows each hit as it is.
    this.peak = now - this.lastHit < CALM_HURT.hold * 1000 ? Math.max(this.peak, strength) : strength;
    this.lastHit = now;
    this.sinceHit = strength;
  }
  /** The newest hit's own strength (classic). */
  private sinceHit = 0;

  /** The strength at `now` (ms), `calm` with Reduce flashing on. */
  update(now: number, calm: boolean): number {
    const dt = Math.min(0.1, Math.max(0, (now - (this.at || now)) / 1000));
    this.at = now;
    const t = (now - this.lastHit) / 1000;
    if (calm) {
      const want = t < CALM_HURT.hold ? this.peak * CALM_HURT.peak : 0;
      this.level = ease(this.level, want, dt, 1 / CALM_HURT.rise, 1 / CALM_HURT.fall);
    } else if (t < CLASSIC_HOLD) this.level = this.sinceHit;
    else {
      const x = Math.min(1, (t - CLASSIC_HOLD) / CLASSIC_FADE);
      this.level = this.sinceHit * (1 - x) * (1 - x);
    }
    return this.level;
  }
}

/**
 * The vignette as a picture (a corner-to-corner radial fade on a square, stretched over the screen: the same ellipse
 * as CSS's `radial-gradient(ellipse at center …)`). The HUD shows it, and the flicker check draws it over the frames.
 */
export function paintVignette(look: HurtLook, size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  // On the CPU (willReadFrequently): its picture is read back once (toDataURL), and a canvas on the graphics card waits
  // for it to finish everything before: at a match's start, its loading (MapMaker's Test start, fix 5).
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  const mid = size / 2;
  const g = ctx.createRadialGradient(mid, mid, 0, mid, mid, mid * Math.SQRT2);
  const [r, gr, b] = look.color;
  g.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0)`);
  g.addColorStop(look.inner, `rgba(${r}, ${gr}, ${b}, 0)`);
  g.addColorStop(1, `rgba(${r}, ${gr}, ${b}, ${look.alpha})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/**
 * A heavy hit (content/match-play.json heavyHit): the screen's edges darken for a moment, a smoky brown (never a flash:
 * darker, not brighter, and no saturated red), with a small kick inward. Calm (Reduce flashing on): fainter, eased in
 * over 0.15 s and out over 0.8 s; classic: on at once, gone in 0.45 s.
 */
export const HEAVY_LOOK: HurtLook = { inner: 0.42, color: [34, 22, 12], alpha: 0.82 };
export const CALM_HEAVY = { peak: 0.6, rise: 0.15, hold: 0.1, fall: 0.8 } as const;
const HEAVY_FADE = 0.45;

export class HeavyFade {
  level = 0;
  private lastHit = -Infinity;
  private at = 0;
  private strength = 0;

  /** A heavy hit of `amount` damage at `now` (ms). */
  hit(amount: number, now: number): void {
    this.strength = Math.min(1, 0.55 + amount / 200);
    this.lastHit = now;
  }

  update(now: number, calm: boolean): number {
    const dt = Math.min(0.1, Math.max(0, (now - (this.at || now)) / 1000));
    this.at = now;
    const t = (now - this.lastHit) / 1000;
    if (calm) this.level = ease(this.level, t < CALM_HEAVY.hold ? this.strength * CALM_HEAVY.peak : 0, dt, 1 / CALM_HEAVY.rise, 1 / CALM_HEAVY.fall);
    else this.level = t < HEAVY_FADE ? this.strength * (1 - t / HEAVY_FADE) ** 2 : 0;
    return this.level;
  }
}
