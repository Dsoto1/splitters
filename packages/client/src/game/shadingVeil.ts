import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Material } from '@babylonjs/core/Materials/material';
import type { Scene } from '@babylonjs/core/scene';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { perfOn } from './perfSwitches.ts';

/**
 * Smoke or fire that hides somebody hides their corner shading too (SMOKE-SEE-THROUGH, 2026-12-24).
 *
 * High works its corner shading (ambient occlusion) out from the solid things' depth and multiplies it over the
 * finished picture, smoke included, so a fighter standing in a smoke grenade's cloud showed through it as a grey figure.
 * The picture's alpha says how much of the shading a pixel takes: solid things leave it at 1, a marked smoke takes its
 * own cover out of it as it is drawn, and the last step shades by what is left. What is drawn over the smoke later puts
 * its own cover back, so a fire in front of smoke is shaded as it always was. Colours are mixed exactly as before.
 *
 * Marked one by one, never by default. Fires are too (fireHidesShading); blasts are not: with Reduce flashing off every
 * one of them would get whiter (docs/coordination/2026-12-31-shading-over-fire). Nor water. A map's window glass is (FROSTED-LEAVES, glassVisuals.ts): its mirrored sky is not behind it.
 */

/** The camera whose picture is shaded now, per scene (null or none: nothing is, and smoke writes alpha as ever). */
const shaded = new WeakMap<Scene, Camera>();

/** Corner shading lies over `camera`'s picture from now on (null: over none; a split screen, Medium, Low). */
export function shadesPictureOf(scene: Scene, camera: Camera | null): void {
  if (camera) shaded.set(scene, camera);
  else shaded.delete(scene);
}

/** The engine's blend state, as far as this needs it (Babylon keeps it internal). */
export interface BlendState {
  _alphaMode: number[];
  _alphaState: { setAlphaBlendFunctionParameters(srcRgb: number, dstRgb: number, srcAlpha: number, dstAlpha: number, target?: number): void };
}

const GL_ZERO = 0;
const GL_SRC_ALPHA = 0x0302;
const GL_ONE_MINUS_SRC_ALPHA = 0x0303;

/** Blend as ALPHA_COMBINE does, but take the cover out of the picture's alpha in place of adding to it. */
export function blendOutOfShading(engine: BlendState): void {
  engine._alphaState.setAlphaBlendFunctionParameters(GL_SRC_ALPHA, GL_ONE_MINUS_SRC_ALPHA, GL_ZERO, GL_ONE_MINUS_SRC_ALPHA);
  // (The next draw sets its own mode again, even if it is ALPHA_COMBINE too.)
  engine._alphaMode[0] = -1;
}

const marked = new WeakSet<Material>();

/** Mark a smoke's material: what it covers takes no corner shading. Returns it. */
export function hidesShading<M extends Material>(m: M): M {
  if (marked.has(m)) return m;
  marked.add(m);
  m.onBindObservable.add(() => {
    // Its light-adding parts (embers) cover nothing.
    if (m.alphaMode !== Constants.ALPHA_COMBINE) return;
    const scene = m.getScene();
    const camera = shaded.get(scene);
    const engine = scene.getEngine();
    // Only in that picture: not in a mirror, a scope's own picture or a shadow map.
    if (!camera || scene.activeCamera !== camera || engine.currentRenderPassId !== camera.renderPassId) return;
    blendOutOfShading(engine as unknown as BlendState);
  });
  return m;
}

/** Packs whose effects are fires (a camp fire, a torch, a burning wreck, a fire ring). */
const FIRE_PACKS: ReadonlySet<string> = new Set(['fire_vfx', 'flame_fx']);

/** Whether a pack effect (`pack/effect`) is a fire, somebody burning included. */
export const isFireEffect = (effect: string): boolean => FIRE_PACKS.has(effect.split('/', 1)[0]!) || effect === 'status_fx/vfx_status_flame';

/** Mark a fire's material (SSAO-OVER-FX): its flames hide what they cover, its sparks add light and cover nothing. Returns it. */
export function fireHidesShading<M extends Material>(m: M): M {
  return perfOn('fireshade') ? hidesShading(m) : m;
}

/** Whether a material is marked (tests). */
export const isHidingShading = (m: Material): boolean => marked.has(m);

/**
 * Pack effects (content/vfx.json) that are smoke or gas somebody can stand behind: `pack/effect`. A damaged vehicle's
 * and a wreck's smoke and a flare's are one effect.
 */
export const SMOKE_EFFECTS: ReadonlySet<string> = new Set(['smoke_fx/smoke_thin_vfx_01', 'poison_fx/poison_cloud_vfx_01']);

/** The last step's shader: the shading by the picture's alpha, which it then sets solid again. */
export const COMBINE_SHADER = `uniform sampler2D textureSampler;
uniform sampler2D originalColor;
uniform vec4 viewport;
varying vec2 vUV;
void main(void) {
  vec2 uv = viewport.xy + vUV * viewport.zw;
  vec4 shading = texture2D(textureSampler, uv);
  vec4 scene = texture2D(originalColor, uv);
  gl_FragColor = vec4(scene.rgb * mix(vec3(1.0), shading.rgb, clamp(scene.a, 0.0, 1.0)), 1.0);
}
`;

/** Put it in Babylon's place (it keeps a shader already there): before the SSAO2 pipeline is made. */
export function registerCombineShader(): void {
  ShaderStore.ShadersStore.ssaoCombinePixelShader = COMBINE_SHADER;
}
