import { lookTheme } from '@tiletrigger/shared';
import type { SoundId } from '../audio/audio.ts';
import type { HurtLook } from './hurtVignette.ts';

/**
 * Night sight you notice (owner, 2026-12-04; docs/LOOK.md, "Night sight"): when night sight switches on at dusk (and
 * off at dawn) for a character that sees in the dark, a short "eyes adjusting" cue: a soft green-blue vignette that
 * breathes in over about a second and fades, with a quiet eye sound by the character's type (a robot's servo whirr, a
 * cat's purr-chirp, an alien's hum). The HUD's night-sight icon by the health readout shows the strength while it's on.
 *
 * Reduce flashing: never a flash. The vignette is darker than the scene it lies on at its edge only (a low-contrast
 * tint, alpha at most NIGHT_CUE_LOOKS[*].alpha at the corners), eased in and out (smoothstep, so no step in
 * brightness); with Reduce flashing on it is fainter and slower still. Only your own view.
 */

/** The vignette's looks: a cool green-blue edge (Reduce flashing on: fainter, reaching less far in). */
export const NIGHT_CUE_LOOKS: Readonly<Record<'full' | 'calm', HurtLook>> = {
  full: { inner: 0.48, color: [40, 150, 140], alpha: 0.42 },
  calm: { inner: 0.56, color: [40, 130, 125], alpha: 0.3 },
};

/** The cue's shape (s): it breathes in over `rise`, holds, fades over `fall`; `peak` its strength (dawn's is less). */
export const NIGHT_CUE = {
  full: { rise: 1, hold: 0.35, fall: 1.4 },
  calm: { rise: 1.6, hold: 0.35, fall: 2.2 },
  /** Strength at dusk (on) and dawn (off). */
  peak: { on: 1, off: 0.6 },
} as const;

/** Night sight's level (the dark's: darkAt) above which it counts as on, and below which off again (no chatter). */
export const NIGHT_CUE_ON = 0.15;
export const NIGHT_CUE_OFF = 0.05;

/** What the cue's sound is, by the character's type. */
export type NightCueVoice = 'robot' | 'cat' | 'alien';

/** The cue's sound for a look: a cat's purr-chirp, an alien's hum, else (machines, any other) a servo's whirr. */
export function nightCueVoice(look: string | undefined): NightCueVoice {
  const t = lookTheme(look);
  return t === 'cat' ? 'cat' : t === 'alien' ? 'alien' : 'robot';
}

/** The cue's sound id (content/sounds.json; interface sounds: never positioned, never captioned). */
export const NIGHT_CUE_SOUNDS: Readonly<Record<NightCueVoice, SoundId>> = { robot: 'ui.sight.robot', cat: 'ui.sight.cat', alien: 'ui.sight.alien' };

const smooth = (x: number): number => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};

/** The cue's strength `t` seconds after it began (0..peak), smooth all the way: no step at any point. */
export function nightCueLevel(t: number, peak: number, calm: boolean): number {
  const s = calm ? NIGHT_CUE.calm : NIGHT_CUE.full;
  if (t < 0) return 0;
  if (t < s.rise) return peak * smooth(t / s.rise);
  if (t < s.rise + s.hold) return peak;
  return peak * smooth(1 - (t - s.rise - s.hold) / s.fall);
}

/**
 * Night sight's switch and its cue. Each frame `update` takes the level night sight wants (the dark's, 0 for a
 * character that doesn't see in the dark) and whether the character you play sees in the dark: it says when night
 * sight switched on or off with the dark ('on' / 'off'), and the cue's strength now. The first frame (joining) and a
 * change of character (seesInDark changed: respawning as another) switch quietly.
 */
export class NightSightCue {
  /** Whether night sight counts as on (null before the first frame). */
  on: boolean | null = null;
  /** The cue's strength now (0..1). */
  level = 0;
  /** The last switch's kind and when (s, the caller's clock). */
  private kind: 'on' | 'off' = 'on';
  private at = -Infinity;
  private sees: boolean | null = null;

  update(want: number, sees: boolean, seconds: number, calm: boolean): 'on' | 'off' | null {
    let switched: 'on' | 'off' | null = null;
    const next = this.on ? want > NIGHT_CUE_OFF : want > NIGHT_CUE_ON;
    if (this.on === null || this.sees !== sees) this.on = next;
    else if (next !== this.on) {
      this.on = next;
      switched = next ? 'on' : 'off';
      this.kind = switched;
      this.at = seconds;
    }
    this.sees = sees;
    this.level = nightCueLevel(seconds - this.at, NIGHT_CUE.peak[this.kind], calm);
    return switched;
  }
}
