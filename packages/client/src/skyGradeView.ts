import type { Scene } from '@babylonjs/core/scene';
import { NEUTRAL_GRADE, type SkyGrade } from '@tiletrigger/shared';
import { WORLD_GRADE } from './game/graphicsSettings.ts';
import { LOW_HEALTH } from './game/lowHealth.ts';

/**
 * The sky's grade on the world's (shared map/skyGrade.ts; docs/LOOK.md, "The grade per sky"): its tints into the
 * colour curves' shadows, midtones and highlights, its brightness into their exposure and its saturation onto
 * WORLD_GRADE's. Only a scene with the world grade (its
 * colour curves on: matches, MapMaker) takes it; the menu's scenes keep theirs. Colour curves' fields only mark the
 * curves to be worked out again at the next bind (no material is made dirty), so this may run every frame of a day
 * cycle. Night sight (dayCycleView.ts) has the curves' global hue and density: the two never touch the same field.
 */
/** Pictures and tests: the grade per sky off (the world grade as it was before it), set before a build or setTime. */
export const skyGradeSwitch = { on: true };

/**
 * The picture's saturation has two parts on WORLD_GRADE's: the sky's (its grade's) and the player's own (the low-health
 * grey). Each writes its part here and the sum is shown, so neither wipes out the other: a running night on Low used to
 * lose its colour and get it back every 5 s, and on Medium and High it hid the low-health grey.
 *
 * A match shows the sky's part only under a day that runs smoothly (Medium and High): `skyShown`. Under a standing sky,
 * and on Low, matches were always drawn without it and keep that look (chosen 2026-12-30). MapMaker shows it.
 *
 * Low health never takes the picture below GREYEST, the grey the warning was designed to end in, however little colour the
 * sky leaves: a night greys to the same as noon. A sky lower than that by itself stays where it is.
 */
const GREYEST = WORLD_GRADE.saturation - LOW_HEALTH.desaturate;
const saturations = new WeakMap<Scene, { sky: number; own: number; skyShown: boolean }>();

function showSaturation(scene: Scene, change: { sky?: number; own?: number; skyShown?: boolean }): void {
  const c = scene.imageProcessingConfiguration.colorCurves;
  if (!c) return;
  let p = saturations.get(scene);
  if (!p) saturations.set(scene, (p = { sky: 0, own: 0, skyShown: true }));
  if (change.sky !== undefined) p.sky = change.sky;
  if (change.own !== undefined) p.own = change.own;
  if (change.skyShown !== undefined) p.skyShown = change.skyShown;
  const world = WORLD_GRADE.saturation + (p.skyShown ? p.sky : 0);
  const sum = Math.max(-100, Math.min(100, Math.max(world + p.own, Math.min(world, GREYEST))));
  if (c.globalSaturation !== sum) c.globalSaturation = sum;
}

/** Each frame of a match: colour taken off for low health (lowHealth.ts; `delta` ≤ 0), in halves, and whether the sky's part shows. */
export const setMatchSaturation = (scene: Scene, delta: number, skyShown: boolean): void => showSaturation(scene, { own: Math.round(delta * 2) / 2, skyShown });

export function applySkyGrade(scene: Scene, grade: SkyGrade): void {
  const g = skyGradeSwitch.on ? grade : NEUTRAL_GRADE;
  const ip = scene.imageProcessingConfiguration;
  const c = ip.colorCurves;
  if (!c || !ip.colorCurvesEnabled) return;
  showSaturation(scene, { sky: g.saturation });
  if (c.shadowsHue !== g.shadows[0]) c.shadowsHue = g.shadows[0];
  if (c.shadowsDensity !== g.shadows[1]) c.shadowsDensity = g.shadows[1];
  if (c.highlightsHue !== g.highlights[0]) c.highlightsHue = g.highlights[0];
  if (c.highlightsDensity !== g.highlights[1]) c.highlightsDensity = g.highlights[1];
  if (c.midtonesHue !== g.midtones[0]) c.midtonesHue = g.midtones[0];
  if (c.midtonesDensity !== g.midtones[1]) c.midtonesDensity = g.midtones[1];
  if (c.globalExposure !== g.exposure) c.globalExposure = g.exposure;
}
