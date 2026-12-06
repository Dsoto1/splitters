import type { Scene } from '@babylonjs/core/scene';
import { NEUTRAL_GRADE, type SkyGrade } from '@tiletrigger/shared';
import { WORLD_GRADE } from './game/graphicsSettings.ts';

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

export function applySkyGrade(scene: Scene, grade: SkyGrade): void {
  const g = skyGradeSwitch.on ? grade : NEUTRAL_GRADE;
  const ip = scene.imageProcessingConfiguration;
  const c = ip.colorCurves;
  if (!c || !ip.colorCurvesEnabled) return;
  const sat = WORLD_GRADE.saturation + g.saturation;
  if (c.globalSaturation !== sat) c.globalSaturation = sat;
  if (c.shadowsHue !== g.shadows[0]) c.shadowsHue = g.shadows[0];
  if (c.shadowsDensity !== g.shadows[1]) c.shadowsDensity = g.shadows[1];
  if (c.highlightsHue !== g.highlights[0]) c.highlightsHue = g.highlights[0];
  if (c.highlightsDensity !== g.highlights[1]) c.highlightsDensity = g.highlights[1];
  if (c.midtonesHue !== g.midtones[0]) c.midtonesHue = g.midtones[0];
  if (c.midtonesDensity !== g.midtones[1]) c.midtonesDensity = g.midtones[1];
  if (c.globalExposure !== g.exposure) c.globalExposure = g.exposure;
}
