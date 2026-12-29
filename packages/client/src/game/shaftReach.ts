import type { Camera } from '@babylonjs/core/Cameras/camera';
import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

/**
 * The sun's shafts read only where light can be (docs/perf/2026-12-28-shafts; `?perfoff=shaftreach`: 64 reads for every
 * pixel, as before).
 *
 * The engine's pass walks from every pixel towards the sun in 64 steps and adds up what it finds in the shafts' map, which
 * is black but for the sun's disc. With the sun behind you that map is all black, and with it in view only the steps that
 * come within the disc's own width of its middle find anything: the walk ends a tenth of the way short of the sun, so a
 * pixel more than ten of the disc's radii away finds nothing at all. Those reads are left out; the sum is the same.
 */

const STEPS = 'NUM_SAMPLES';

/** The engine's pass, its walk begun at the first step that can reach the disc (`sunReach`: its half-size, in the picture's own measure; 0: not in view). */
export const SHAFT_SHADER = `uniform sampler2D textureSampler;
uniform sampler2D lightScatteringSampler;
uniform float decay;
uniform float exposure;
uniform float weight;
uniform float density;
uniform vec2 meshPositionOnScreen;
uniform vec2 sunReach;
varying vec2 vUV;
void main(void) {
  vec3 light = vec3(0.0);
  if (sunReach.x > 0.0 && exposure > 0.0) {
    vec2 toPixel = vUV - meshPositionOnScreen;
    float away = length(toPixel / sunReach);
    float steps = float(${STEPS});
    float k = away > 1.0 ? max(1.0, ceil((1.0 - 1.0 / away) * steps / density)) : 0.0;
    if (k < 1.0) {
      light = textureLod(lightScatteringSampler, vUV, 0.0).rgb * 0.4;
      k = 1.0;
    }
    if (k <= steps) {
      vec2 stride = toPixel * density / steps;
      float fade = pow(decay, k - 1.0) * weight * 0.4;
      for (int i = 0; i < ${STEPS}; ++i) {
        if (k > steps) break;
        light += textureLod(lightScatteringSampler, vUV - stride * k, 0.0).rgb * fade;
        fade *= decay;
        k += 1.0;
      }
    }
  }
  vec4 realColor = texture2D(textureSampler, vUV);
  gl_FragColor = vec4(light * exposure, realColor.a) + realColor * (1.5 - 0.4);
}
`;

/** The pass named `name` draws with our walk from now on (before it is made). Off: with the engine's. */
export function registerShafts(name: string, on: boolean): void {
  EffectWrapper.RegisterShaderCodeProcessing(
    name,
    on
      ? {
          defineCustomBindings: (_n, defines, uniforms) => {
            uniforms.push('sunReach');
            return defines;
          },
          processCodeAfterIncludes: (_n, type, code) => (type === 'fragment' ? SHAFT_SHADER : code),
        }
      : undefined,
  );
}

const forward = new Vector3();

/**
 * How far from the middle of the sun's disc its light can lie in `camera`'s picture, across and up it (0…1 is the whole
 * picture): the disc (`radius`, the angle it is seen under, half of it) as wide as the view's edge draws it, and three
 * pixels of the map it is drawn into (`rows` high). 0, 0: the disc isn't in the picture.
 */
export function sunReach(camera: Camera, toSun: Vector3, radius: number, rows: number, out: { x: number; y: number } = { x: 0, y: 0 }): { x: number; y: number } {
  const aspect = camera.getEngine().getAspectRatio(camera);
  const up = camera.fovMode === 0 ? Math.tan(camera.fov / 2) : Math.tan(camera.fov / 2) / Math.max(aspect, 1e-3);
  camera.getDirectionToRef(Vector3.LeftHandedForwardReadOnly, forward);
  const off = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(forward, toSun) / Math.max(forward.length(), 1e-6))));
  out.x = out.y = 0;
  const corner = Math.atan(up * Math.sqrt(1 + aspect * aspect));
  if (off > corner + 2 * radius + 0.02 || off + radius > 1.55) return out;
  const wide = Math.tan(off + radius) - Math.tan(off) + (6 * up) / Math.max(rows, 1);
  out.x = wide / (2 * up * aspect);
  out.y = wide / (2 * up);
  return out;
}
