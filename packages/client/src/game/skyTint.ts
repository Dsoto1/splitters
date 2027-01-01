import type { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { fillLevel } from './indoorFill.ts';

/**
 * STJ-LOOKS, the sky's light (`?looks=sky`, looks.ts): the shade out of doors takes some of the colour of the sky overhead, cooler
 * than the sun, as bright as before. Under a roof it goes back to white, so rooms keep their own warmth. One light's colour: nothing
 * more is drawn or read.
 */
export const SKY_TINT = {
  /** How much of the sky's colour the light takes. */
  share: 0.5,
  /** No channel goes further from white than this, before its brightness is evened out: a night sky is a very strong blue. */
  most: 0.16,
  /** How often (s) the camera looks up for a roof. */
  every: 0.25,
} as const;

/** The light's colour from the sky overhead (`#rrggbb`), no brighter or darker than white to the eye. */
export function skyTint(zenith: string): [number, number, number] {
  const c = [1, 3, 5].map((i) => parseInt(zenith.slice(i, i + 2), 16) / 255) as [number, number, number];
  const lum = (v: readonly number[]): number => v[0]! * 0.3 + v[1]! * 0.59 + v[2]! * 0.11;
  const l = lum(c);
  if (!(l > 0)) return [1, 1, 1];
  const t = c.map((v) => 1 + Math.max(-SKY_TINT.most, Math.min(SKY_TINT.most, (v / l - 1) * SKY_TINT.share)));
  const k = lum(t);
  return t.map((v) => v / k) as [number, number, number];
}

export class SkyTint {
  private level = 0;
  private covered = false;
  private lastCheck = -Infinity;
  private lastAt = 0;
  private from = '';
  private tint: [number, number, number] = [1, 1, 1];
  private readonly colour = Color3.White();

  constructor(
    private readonly hemi: HemisphericLight,
    /** The sky overhead now (it changes with the time of day). */
    private readonly zenith: () => string,
    private readonly roofOver: () => boolean,
  ) {}

  /** Once a frame: eased over about a second as you walk in or out. */
  update(now: number): void {
    const first = !this.lastAt;
    const dt = first ? 0 : Math.min(0.25, (now - this.lastAt) / 1000);
    this.lastAt = now;
    if ((now - this.lastCheck) / 1000 >= SKY_TINT.every) {
      this.lastCheck = now;
      this.covered = this.roofOver();
      const z = this.zenith();
      if (z !== this.from) this.tint = skyTint((this.from = z));
    }
    this.level = first ? (this.covered ? 1 : 0) : fillLevel(this.level, this.covered, dt);
    const open = 1 - this.level;
    this.colour.set(1 + (this.tint[0] - 1) * open, 1 + (this.tint[1] - 1) * open, 1 + (this.tint[2] - 1) * open);
    if (!this.hemi.diffuse.equals(this.colour)) this.hemi.diffuse.copyFrom(this.colour);
  }
}
