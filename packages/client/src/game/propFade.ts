import type { Scene } from '@babylonjs/core/scene';
import type { Nullable } from '@babylonjs/core/types';
import type { Material } from '@babylonjs/core/Materials/material';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';

/**
 * A placed prop's short dithered cross-fade between two levels of detail (owner, 2026-11-16, an indoor shop shelf: QUEUE
 * point 3), and its fade in when its model comes in late (point 5). game/propBatches.ts draws a copy that is changing
 * level in both levels at once for PROP_FADE_MS, through its model's fade meshes (thin instances, one per level and
 * material), each copy with its `propFade` value: the level coming in draws the pixels whose place in a 4×4 ordered
 * (Bayer) pattern on the screen is under the fade's progress, the level going out draws the others. Every pixel shows
 * exactly one of the two, and changes once, from the old look to the new: a dissolve, never a blink (docs/LOOK.md,
 * "Reduce flashing": no brightness step, nothing that comes and goes). Only the fade meshes carry the dither (a define
 * set per mesh: `metadata.propFade`); the batches and merged squares that draw a prop the rest of the time are as they
 * were (no discard, so no cost in their shaders).
 *
 * `propFade` per copy: t in [0, 1] (coming in: drawn where the pattern is under t); t − 2 (going out: drawn where it
 * is at or over t). The fade meshes cast no shadow: the static shadow batches at full detail do (game/shadowCasters.ts),
 * or with `?perfoff=smallcasters` a fading copy's shadow waits the 0.3 s.
 */

/** How long a fade lasts (ms). */
export const PROP_FADE_MS = 300;

/** The per-copy attribute of the fade meshes. */
export const PROP_FADE_ATTRIBUTE = 'propFade';

/** The value a copy coming in at progress `t` (0-1) carries. */
export function fadeInValue(t: number): number {
  return Math.min(1, Math.max(0, t));
}

/** The value a copy going out at progress `t` (0-1) carries. */
export function fadeOutValue(t: number): number {
  return Math.min(1, Math.max(0, t)) - 2;
}

/**
 * The 4×4 ordered pattern's threshold at pixel (x, y), in (0, 1): what the shader computes (tests check that every
 * pixel is drawn by exactly one of the two levels at any progress, and that a pixel changes only once).
 */
export function bayer4(x: number, y: number): number {
  const ax = ((Math.floor(x) % 4) + 4) % 4;
  const ay = ((Math.floor(y) % 4) + 4) % 4;
  const b2 = (u: number, v: number) => u * 2 + v * 3 - 4 * u * v;
  return (4 * b2(ax % 2, ay % 2) + b2(Math.floor(ax / 2), Math.floor(ay / 2)) + 0.5) / 16;
}

/** Whether a fade mesh's pixel at threshold `b` is drawn for a copy carrying `value` (the shader's test). */
export function fadeDraws(value: number, b: number): boolean {
  return value >= 0 ? b < value : b >= value + 2;
}

const isFadeMesh = (mesh: AbstractMesh | null | undefined) => !!(mesh?.metadata as { propFade?: boolean } | null | undefined)?.propFade;

const GLSL_BAYER = `
float propFadeB2(vec2 v) { return v.x * 2.0 + v.y * 3.0 - 4.0 * v.x * v.y; }
float propFadeBayer(vec2 p) {
  vec2 a = p - 4.0 * floor(p / 4.0);
  a = floor(a);
  vec2 f = a - 2.0 * floor(a / 2.0);
  return (4.0 * propFadeB2(f) + propFadeB2(floor(a / 2.0)) + 0.5) / 16.0;
}
`;

const WGSL_BAYER = `
fn propFadeB2(v: vec2f) -> f32 { return v.x * 2.0 + v.y * 3.0 - 4.0 * v.x * v.y; }
fn propFadeBayer(p: vec2f) -> f32 {
  let a = floor(p - 4.0 * floor(p / 4.0));
  let f = a - 2.0 * floor(a / 2.0);
  return (4.0 * propFadeB2(f) + propFadeB2(floor(a / 2.0)) + 0.5) / 16.0;
}
`;

class PropFadePlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'PropFade', 195, { PROPFADE: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'PropFadePlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL || shaderLanguage === ShaderLanguage.WGSL;
  }

  override prepareDefines(defines: MaterialDefines, _scene: Scene, mesh: AbstractMesh): void {
    defines['PROPFADE'] = isFadeMesh(mesh);
  }

  override getAttributes(attributes: string[], _scene: Scene, mesh: AbstractMesh): void {
    if (isFadeMesh(mesh)) attributes.push(PROP_FADE_ATTRIBUTE);
  }

  override getCustomCode(shaderType: string, shaderLanguage: ShaderLanguage = ShaderLanguage.GLSL): Nullable<{ [pointName: string]: string }> {
    const wgsl = shaderLanguage === ShaderLanguage.WGSL;
    if (shaderType === 'vertex') {
      return wgsl
        ? {
            CUSTOM_VERTEX_DEFINITIONS: `#ifdef PROPFADE\nattribute ${PROP_FADE_ATTRIBUTE}: f32;\nvarying vPropFade: f32;\n#endif\n`,
            CUSTOM_VERTEX_MAIN_END: `#ifdef PROPFADE\nvertexOutputs.vPropFade = vertexInputs.${PROP_FADE_ATTRIBUTE};\n#endif\n`,
          }
        : {
            CUSTOM_VERTEX_DEFINITIONS: `#ifdef PROPFADE\nattribute float ${PROP_FADE_ATTRIBUTE};\nvarying float vPropFade;\n#endif\n`,
            CUSTOM_VERTEX_MAIN_END: `#ifdef PROPFADE\nvPropFade = ${PROP_FADE_ATTRIBUTE};\n#endif\n`,
          };
    }
    if (shaderType !== 'fragment') return null;
    // (WGSL: the brackets round both comparisons are needed, `a < b, c >` reads as a list of types: wgslShape.test.ts.)
    return wgsl
      ? {
          CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef PROPFADE\nvarying vPropFade: f32;\n${WGSL_BAYER}#endif\n`,
          CUSTOM_FRAGMENT_MAIN_BEGIN: `#ifdef PROPFADE\n{\n  let pfB = propFadeBayer(fragmentInputs.position.xy);\n  let pfV = fragmentInputs.vPropFade;\n  if (select((pfB < pfV + 2.0), (pfB >= pfV), pfV >= 0.0)) { discard; }\n}\n#endif\n`,
        }
      : {
          CUSTOM_FRAGMENT_DEFINITIONS: `#ifdef PROPFADE\nvarying float vPropFade;\n${GLSL_BAYER}#endif\n`,
          CUSTOM_FRAGMENT_MAIN_BEGIN: `#ifdef PROPFADE\n{\n  float pfB = propFadeBayer(gl_FragCoord.xy);\n  if (vPropFade >= 0.0 ? pfB >= vPropFade : pfB < vPropFade + 2.0) discard;\n}\n#endif\n`,
        };
  }
}

// Cloning a material re-creates its plugins by class name (as envMaterials.ts's wind).
RegisterClass('BABYLON.PropFadePlugin', PropFadePlugin);

const fading = new WeakSet<Material>();

/**
 * Give a prop material the fade (once): only its fade meshes compile the dither; every other mesh drawing it keeps
 * its shader as it was. Standard and PBR materials only (anything else: false, and its copies swap as before).
 */
export function withPropFade(material: Material | null): boolean {
  if (!material) return false;
  if (fading.has(material)) return true;
  const kind = material.getClassName();
  if (kind !== 'StandardMaterial' && kind !== 'PBRMaterial') return false;
  new PropFadePlugin(material);
  fading.add(material);
  return true;
}
