import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import type { Effect } from '@babylonjs/core/Materials/effect';

/**
 * The picture's grading (exposure, contrast, colour curves, vignette) sent only to shaders that have a place for it. On High the whole
 * picture is graded once, after everything is drawn, and no surface's shader knows these numbers; Babylon's PBR material
 * sends them for every mesh drawn all the same, each looked up by its name and dropped
 * (docs/perf/2026-12-28-stj-fight). Asked once a compiled shader: one built anew has a pipeline of its own.
 *
 * WebGL only: a WebGPU shader keeps such numbers in a buffer and names none of them.
 */

/** Every number `bind` sends, by its name in the shader. */
export const GRADING = [
  'whiteBalanceMatrix',
  'vCameraColorCurvePositive',
  'vCameraColorCurveNeutral',
  'vCameraColorCurveNegative',
  'vInverseScreenSize',
  'ditherIntensity',
  'vignetteSettings1',
  'vignetteSettings2',
  'exposureLinear',
  'contrast',
  'colorTransformSettings',
] as const;

let installed = false;

export function gradeOnce(): void {
  if (installed) return;
  installed = true;
  const graded = new WeakMap<object, boolean>();
  const proto = ImageProcessingConfiguration.prototype;
  const bind = proto.bind;
  proto.bind = function (this: ImageProcessingConfiguration, effect: Effect, overrideAspectRatio?: number): void {
    const pipeline = effect.getPipelineContext();
    let has = pipeline ? graded.get(pipeline) : true;
    if (has === undefined) {
      // (Its names are known once it is compiled; until then sent as always.)
      if (!effect.isReady()) has = true;
      else graded.set(pipeline!, (has = GRADING.some((n) => !!effect.getUniform(n))));
    }
    if (has) bind.call(this, effect, overrideAspectRatio);
  };
}
