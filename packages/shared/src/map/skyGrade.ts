import { GREY_SKIES, daySky, keyAt, wrapHours } from './timeOfDay.ts';
import type { SkyId } from './backdrop.ts';

/**
 * The colour grade per sky (Look pass 1; docs/LOOK.md, "The grade per sky"): each sky tints the world's grade a little
 * (warm dusk, cold night, grey storm), on top of WORLD_GRADE (game/graphicsSettings.ts), through Babylon's colour curves
 * (no extra pass: a few uniforms, the same on WebGPU and WebGL2): a tint in the shadows, the midtones and the highlights,
 * a little brightness back for what the tint takes, a change of saturation. Day skies stay neutral or nearly (a cool
 * tint over everything by day turned beige walls grey, docs/LOOK.md "The grade"); the evening and night ones carry it. With a time of day the grade blends between the keys' skies as the light does
 * (`gradeAt`, by map/timeOfDay.ts's keys), so the day cycle carries it from day into a warm sunset and a cold night.
 *
 * (Its own module, which only the match and MapMaker import, so the menu's first bundle doesn't carry it.)
 *
 * Retunes are data: change a sky's row here, never code for one map. Pure: unit-tested in shared/test/skyGrade.test.ts.
 */

/**
 * A tint: a hue (degrees: 0 red, 60 yellow, 120 green, 180 cyan, 240 blue) at a strength (0-100, colour curves' density;
 * Babylon squares it and halves it, so 70 tints by about 25 %, 55 by about 15 %, 30 by about 5 %).
 */
export type GradeTint = readonly [hue: number, density: number];

export interface SkyGrade {
  /** Added to the world grade's saturation (-100..100 scale; WORLD_GRADE is -12). */
  saturation: number;
  /** The colour curves' brightness (-100..100; Babylon squares it: 50 is about +12 %), making up for what a tint takes. */
  exposure: number;
  /** The tint in the shadows, the midtones and the highlights. */
  shadows: GradeTint;
  midtones: GradeTint;
  highlights: GradeTint;
}

/** No grade of its own (a clear day: WORLD_GRADE as it is). */
export const NEUTRAL_GRADE: SkyGrade = { saturation: 0, exposure: 0, shadows: [0, 0], midtones: [0, 0], highlights: [0, 0] };

/**
 * Each sky's grade: day skies as they were or nearly (the world grade was tuned under them), the evening skies warm the
 * light and cool the shade, the night cold and less saturated, the storm grey.
 */
export const SKY_GRADES: Readonly<Record<string, SkyGrade>> = {
  clear: NEUTRAL_GRADE,
  cloudy: NEUTRAL_GRADE,
  plain: NEUTRAL_GRADE,
  overcast: { saturation: -8, exposure: 6, shadows: [210, 35], midtones: [210, 20], highlights: [0, 0] },
  misty: { saturation: -4, exposure: 0, shadows: [0, 0], midtones: [40, 20], highlights: [40, 35] },
  snowy: { saturation: -8, exposure: 6, shadows: [215, 35], midtones: [210, 25], highlights: [205, 25] },
  sunrise: { saturation: 4, exposure: 10, shadows: [225, 30], midtones: [38, 40], highlights: [40, 50] },
  sunset: { saturation: 6, exposure: 20, shadows: [245, 35], midtones: [32, 55], highlights: [38, 60] },
  dusk: { saturation: -4, exposure: 30, shadows: [235, 60], midtones: [15, 42], highlights: [22, 50] },
  night: { saturation: -25, exposure: 50, shadows: [225, 70], midtones: [220, 60], highlights: [215, 45] },
  storm: { saturation: -35, exposure: 25, shadows: [185, 45], midtones: [195, 40], highlights: [200, 30] },
  space: { saturation: -6, exposure: 6, shadows: [240, 35], midtones: [0, 0], highlights: [0, 0] },
};

/** A sky's grade (an unknown sky: neutral). */
export const gradeOf = (sky: string): SkyGrade => SKY_GRADES[sky] ?? NEUTRAL_GRADE;

const RAD = Math.PI / 180;

/** Two tints mixed as vectors (hue the angle, density the length), so a blend never sweeps through other hues. */
export function mixTint(a: GradeTint, b: GradeTint, t: number): GradeTint {
  if (a[0] === b[0] && a[1] === b[1]) return a;
  const x = a[1] * Math.cos(a[0] * RAD) * (1 - t) + b[1] * Math.cos(b[0] * RAD) * t;
  const y = a[1] * Math.sin(a[0] * RAD) * (1 - t) + b[1] * Math.sin(b[0] * RAD) * t;
  const density = Math.hypot(x, y);
  if (density < 1e-6) return [t < 0.5 ? a[0] : b[0], 0];
  return [(((Math.atan2(y, x) / RAD) % 360) + 360) % 360, density];
}

/** Two grades mixed (`t` 0: `a`, 1: `b`). */
export function mixGrade(a: SkyGrade, b: SkyGrade, t: number): SkyGrade {
  if (t <= 0 || a === b) return a;
  if (t >= 1) return b;
  return {
    saturation: a.saturation + (b.saturation - a.saturation) * t,
    exposure: a.exposure + (b.exposure - a.exposure) * t,
    shadows: mixTint(a.shadows, b.shadows, t),
    midtones: mixTint(a.midtones, b.midtones, t),
    highlights: mixTint(a.highlights, b.highlights, t),
  };
}

/**
 * The colour grade at a time of day under a map's sky: the keys' skies' grades blended as the light is
 * (map/timeOfDay.ts sunAt; a grey day's sunrise and sunset half the preset's, half its own).
 */
export function gradeAt(hours: number, sky: string): SkyGrade {
  const day = daySky(sky);
  const grey = GREY_SKIES.has(day);
  const { a, b, t } = keyAt(wrapHours(hours));
  const of = (k: SkyId | 'day'): SkyGrade => (k === 'day' ? gradeOf(day) : grey && (k === 'sunrise' || k === 'sunset') ? mixGrade(gradeOf(k), gradeOf(day), 0.5) : gradeOf(k));
  return mixGrade(of(a), of(b), t);
}
