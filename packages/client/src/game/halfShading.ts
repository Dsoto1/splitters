import type { Scene } from '@babylonjs/core/scene';
import type { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import type { SSAO2RenderingPipeline } from '@babylonjs/core/PostProcesses/RenderPipeline/Pipelines/ssao2RenderingPipeline';
import { ThinSSAO2CombinePostProcess } from '@babylonjs/core/PostProcesses/thinSSAO2CombinePostProcess';
import { Constants } from '@babylonjs/core/Engines/constants';
import { ShaderStore } from '@babylonjs/core/Engines/shaderStore';
import { ssao2PixelShader } from '@babylonjs/core/Shaders/ssao2.fragment';
import { registerCombineShader } from './shadingVeil.ts';

/**
 * High's corner shading denoised at half size (docs/perf/2026-12-28-ao-half; `?perfoff=aohalf`: at full size, as before).
 *
 * The shading was worked out for a quarter of the picture's pixels and then denoised for every one of them: two passes of
 * sixteen steps, each reading the shading and the scene's depth, 64 reads a pixel, more than anything else High does to a
 * finished picture. Denoised at half size in the engine's own way it was grainy: its steps get twice as wide with it, and
 * the depth it goes by is read smoothed, a mix of near and far along every edge.
 *
 * Here each half-size pixel stands for one pixel of the picture (the first of its four), whose depth the first pass packs
 * beside the shading (r: the shading, g b a: the depth). The two denoising passes read one texel a step, as far out as
 * before; the last step gives every pixel the shading of those of its nearest four that lie at its own depth. About 13
 * reads a pixel in all.
 */

/** Depth is packed up to here (m); the shading fades out at 120 (atmosphere.ts maxZ). */
const RANGE = 128;
/** Steps to each side in the denoising passes, in half-size pixels (as wide as the engine's 16 steps of two pixels). */
const REACH = 7;

const PACKED = `
const float TT_RANGE=${RANGE.toFixed(1)};
vec3 ttPack(float z) {vec3 p=fract(clamp(z/TT_RANGE,0.0,0.999999)*vec3(1.0,255.0,65025.0)); return p-vec3(p.yz/255.0,0.0);}
float ttDepth(vec4 s) {return dot(s.gba,vec3(1.0,1.0/255.0,1.0/65025.0))*TT_RANGE;}
`;

const BLUR = `
#ifdef BLUR
${PACKED}
void main()
{
#ifdef BLUR_H
ivec2 along=ivec2(1,0);
#else
ivec2 along=ivec2(0,1);
#endif
ivec2 here=ivec2(gl_FragCoord.xy);
ivec2 last=textureSize(textureSampler,0)-1;
vec4 own=texelFetch(textureSampler,here,0);
float z=ttDepth(own);
float sum=0.0;
float weights=0.0;
for (int i=-${REACH}; i<=${REACH}; ++i) {
vec4 s=texelFetch(textureSampler,clamp(here+along*i,ivec2(0),last),0);
float w=1.0/(0.003+abs(z-ttDepth(s)));
sum+=s.r*w;
weights+=w;
}
gl_FragColor=vec4(sum/weights,own.gba);
}
#endif
`;

/** The last step: the shading by the picture's alpha (shadingVeil.ts), from the half-size pixels at this one's depth. */
export const HALF_COMBINE_SHADER = `uniform sampler2D textureSampler;
uniform sampler2D originalColor;
uniform sampler2D depthSampler;
uniform vec4 viewport;
varying vec2 vUV;
${PACKED}
void main(void) {
  vec2 uv = viewport.xy + vUV * viewport.zw;
  vec4 scene = texture2D(originalColor, uv);
  ivec2 p = ivec2(uv * vec2(textureSize(depthSampler, 0)));
  float z = abs(texelFetch(depthSampler, p, 0).r);
  ivec2 last = textureSize(textureSampler, 0) - 1;
  ivec2 odd = p & 1;
  float near = 0.003 + 0.004 * z;
  float sum = 0.0;
  float weights = 0.0;
  // A pixel some half-size one stands for takes that one's; those between, of the two or four round them.
  for (int i = 0; i < 4; ++i) {
    ivec2 by = ivec2(i & 1, i >> 1);
    if (by.x > odd.x || by.y > odd.y) continue;
    vec4 s = texelFetch(textureSampler, min((p >> 1) + by, last), 0);
    float w = 1.0 / (near + abs(z - ttDepth(s)));
    sum += s.r * w;
    weights += w;
  }
  float shading = sum / weights;
  gl_FragColor = vec4(scene.rgb * mix(1.0, shading, clamp(scene.a, 0.0, 1.0)), 1.0);
}
`;

/** What changes in the engine's own first pass (its text → ours): the one pixel it stands for, and its depth packed. */
const CHANGES: readonly (readonly [string, string])[] = [
  ['float depth=textureLod(depthSampler,vUV,0.0).r;', 'ivec2 here=ivec2(gl_FragCoord.xy)*2;\nvec2 at=(vec2(here)+0.5)/vec2(textureSize(depthSampler,0));\nfloat depth=texelFetch(depthSampler,here,0).r;'],
  ['vec3 normal=normalize(textureLod(normalSampler,vUV,0.0).rgb);', 'vec3 normal=normalize(texelFetch(normalSampler,here,0).rgb);'],
  ['vec3((vUV.x*2.0-1.0)*xViewport,(vUV.y*2.0-1.0)*yViewport,depthSign)', 'vec3((at.x*2.0-1.0)*xViewport,(at.y*2.0-1.0)*yViewport,depthSign)'],
  ['gl_FragColor=vec4(vec3(result),1.0);}\n#endif', 'gl_FragColor=vec4(result,ttPack(depth));}\n#endif'],
  ['void main()\n{vec3 random', `${PACKED}\nvoid main()\n{vec3 random`],
];

/** The engine's shading and denoising text made ours, or null when it isn't the text we know (another engine version). */
export function halfShader(engines: string): string | null {
  const blur = engines.indexOf('#ifdef BLUR\n');
  if (blur < 0) return null;
  let first = engines.slice(0, blur);
  for (const [was, now] of CHANGES) {
    if (first.split(was).length !== 2) return null;
    first = first.replace(was, () => now);
  }
  return first + BLUR.trimStart();
}

/**
 * Put the shaders in the engine's place, before the SSAO2 pipeline is made (it keeps a shader already there). Returns the
 * share of the picture's size to denoise at: 0.5, or 1 (`on` false, or a text we don't know) with the shaders as before.
 */
export function registerShading(on: boolean): 0.5 | 1 {
  const half = on ? halfShader(ssao2PixelShader.shader) : null;
  ShaderStore.ShadersStore[ssao2PixelShader.name] = half ?? ssao2PixelShader.shader;
  if (!half) {
    registerCombineShader();
    return 1;
  }
  ShaderStore.ShadersStore.ssaoCombinePixelShader = HALF_COMBINE_SHADER;
  const names = ThinSSAO2CombinePostProcess.Samplers;
  if (!names.includes('depthSampler')) names.push('depthSampler');
  return 0.5;
}

/** The last step goes by the scene's depth, which the engine gives only the passes before it. */
export function giveDepth(scene: Scene, ssao: SSAO2RenderingPipeline): void {
  const combine = (ssao as unknown as { _ssaoCombinePostProcess: PostProcess })._ssaoCombinePostProcess;
  combine.onApplyObservable.add((effect) => {
    const r = scene.prePassRenderer;
    const depth = r?.getRenderTarget().textures[r.getIndex(Constants.PREPASS_DEPTH_TEXTURE_TYPE)];
    if (depth) effect.setTexture('depthSampler', depth);
  });
}
