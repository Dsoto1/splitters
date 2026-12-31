import type { Scene } from '@babylonjs/core/scene';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import type { Nullable } from '@babylonjs/core/types';
import type { Material } from '@babylonjs/core/Materials/material';
import type { MaterialDefines } from '@babylonjs/core/Materials/materialDefines';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { RegisterClass } from '@babylonjs/core/Misc/typeStore';
import '../content/gltf.ts';
import { versioned } from '../assetUrl.ts';
import { ENV_FAR, ENV_FAR_VIEWS } from '../content/environment.generated.ts';
import type { EnvModel, EnvPart } from './envModels.ts';

/**
 * Far trees seen from many sides: a trial, off unless the address says `?fartrees=1` (docs/verify/2026-12-31-far-trees).
 *
 * A far tree is two crossed cards, each a picture taken from one side with the light painted in. Here it is one card turned to
 * the eye, showing pictures of the tree taken from where the eye stands: 8 round it at three heights
 * (tools/content/env/impostor.mjs viewAtlas). Between two views it shows both, each as much as the eye is near it, so nothing
 * jumps as one walks by (near a view, a quarter of the way to the next, it is that one alone: fewer pictures to read): what is shown follows from where the eye stands and from nothing else (no clock, no noise). The
 * pictures hold the tree's own colours and the way its surface faces, so the sun, dusk and lamps light it as the near model.
 *
 * WebGL2 only: on WebGPU the crossed cards stay.
 */
export function farTreesOn(scene: Scene, low: boolean): FarKind | null {
  if ((scene.getEngine() as { isWebGPU?: boolean }).isWebGPU) return null;
  try {
    const ask = new URLSearchParams(location.search).get('fartrees');
    return ask === 'full' || ask === 'light' ? ask : ask === '1' ? (low ? 'light' : 'full') : null;
  } catch {
    return null;
  }
}
/** `light` (Low's own): no pictures of the directions; the tree is lit by how its shape faces on the whole. (`?fartrees=full` and `=light` ask for one outright, to compare.) */
export type FarKind = 'full' | 'light';

type FarLook = (typeof ENV_FAR)[number];
const PREFIX = 'env.impostor.far.';
const normals = new WeakMap<BaseTexture, { look: FarLook; normal: Texture | null }>();

/** How far from a view toward the next one it is still shown alone (a share of the way). */
const ALONE = 0.25;
const between = (x: number) => Math.min(1, Math.max(0, (x - ALONE) / (1 - 2 * ALONE)));

/** The views (yaw to either side of the eye's, the row under and over it) and how much of each: exported for tests. */
export function farViews(yaw: number, pitch: number): { yaw: number; row: number; share: number }[] {
  const { yaws, pitches } = ENV_FAR_VIEWS;
  const turn = (((yaw / (2 * Math.PI)) * yaws) % yaws + yaws) % yaws;
  const a = Math.floor(turn);
  const u = between(turn - a);
  const deg = Math.min(pitches[pitches.length - 1]!, Math.max(pitches[0]!, (pitch * 180) / Math.PI));
  let row = 0;
  while (row < pitches.length - 2 && deg >= pitches[row + 1]!) row++;
  const v = between((deg - pitches[row]!) / (pitches[row + 1]! - pitches[row]!));
  const b = (a + 1) % yaws;
  return u + v < 1
    ? [{ yaw: a % yaws, row, share: 1 - u - v }, { yaw: b, row, share: u }, { yaw: a % yaws, row: row + 1, share: v }]
    : [{ yaw: b, row: row + 1, share: u + v - 1 }, { yaw: a % yaws, row: row + 1, share: 1 - u }, { yaw: b, row, share: 1 - v }];
}

/** Put a model's far cards away for one card with pictures from every side, where its look has them. */
export function useFarViews(scene: Scene, file: string, model: EnvModel, kind: FarKind): EnvModel {
  const look = ENV_FAR.find((f) => f.file === file);
  const last = model.levels.length - 1;
  const level = model.levels[last];
  if (!look || !level?.crossed) return model;
  const load = (url: string) => {
    const t = new Texture(versioned(`${import.meta.env.BASE_URL}${url}`), scene, { noMipmap: false, invertY: false, forcedExtension: '.ktx2' });
    t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
    return t;
  };
  const colour = load(look.colour);
  const normal = kind === 'full' ? load(look.normal) : null;
  if (normal) normal.gammaSpace = false;
  normals.set(colour, { look, normal });
  // The card as it lies in the file: slantwise through the tree, so its box holds the card however it is turned. The shader
  // stands it up; what draws it without the shader (the light shafts) sees the first view on it.
  const { radius: r, half, middle } = look;
  const data = new VertexData();
  const s = Math.SQRT1_2 * r;
  data.positions = [-s, middle - half, -s, s, middle - half, s, s, middle + half, s, -s, middle + half, -s];
  data.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
  const [u, v] = [1 / ENV_FAR_VIEWS.yaws, 1 / ENV_FAR_VIEWS.pitches.length];
  data.uvs = [0, v, u, v, u, 0, 0, 0];
  data.colors = new Array<number>(16).fill(1);
  data.indices = [0, 1, 2, 0, 2, 3];
  const part: EnvPart = { material: `${PREFIX}${file.slice(4, -4)}`, data, wind: new Float32Array([0, 0, 0, 0, 0.3, 0, 0.3, 0]), sideOrientation: level.parts[0]!.sideOrientation, texture: colour };
  level.parts = [part];
  model.triangles[last] = 2;
  return {
    ...model,
    dispose() {
      colour.dispose();
      normal?.dispose();
      model.dispose();
    },
  };
}

/** The far card's material learns to turn it and pick its pictures (once; before it is first drawn). */
export function dressFarCard(mesh: Mesh): Mesh {
  const m = mesh.material;
  const own = (m as { albedoTexture?: BaseTexture | null } | null)?.albedoTexture;
  const far = own && normals.get(own);
  if (m && far && !m.pluginManager?.getPlugin('EnvFarViews')) new EnvFarViewsPlugin(m, far.look, far.normal);
  return mesh;
}

const f = (x: number) => x.toFixed(5);
const rad = (deg: number) => (deg * Math.PI) / 180;

class EnvFarViewsPlugin extends MaterialPluginBase {
  constructor(
    material: Material,
    private readonly look: Pick<FarLook, 'radius' | 'half' | 'middle' | 'facing'> = { radius: 1, half: 1, middle: 1, facing: [0.5, 0.5, 0.5, 0.5] },
    private readonly normal: Texture | null = null,
  ) {
    // (Before the wind, 200, which then moves the card as it stands.)
    super(material, 'EnvFarViews', 100, { ENVFARVIEWS: false, ENVFARLIGHT: false });
    this._enable(true);
  }

  override getClassName(): string {
    return 'EnvFarViewsPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL;
  }

  override isReadyForSubMesh(): boolean {
    return this.normal?.isReady() ?? true;
  }

  override prepareDefines(defines: MaterialDefines): void {
    defines['ENVFARVIEWS'] = true;
    defines['ENVFARLIGHT'] = !this.normal;
  }

  override getSamplers(samplers: string[]): void {
    if (this.normal) samplers.push('envFarNormalSampler');
  }

  override getActiveTextures(activeTextures: BaseTexture[]): void {
    if (this.normal) activeTextures.push(this.normal);
  }

  override hasTexture(texture: BaseTexture): boolean {
    return texture === this.normal;
  }

  override getUniforms(): { ubo: { name: string; size: number; type: string }[]; vertex: string } {
    return { ubo: ['envFarBox', 'envFarFacing'].map((name) => ({ name, size: 4, type: 'vec4' })), vertex: '#ifdef ENVFARVIEWS\nuniform vec4 envFarBox;\nuniform vec4 envFarFacing;\n#endif\n' };
  }

  override bindForSubMesh(ubo: UniformBuffer, _scene: Scene, _engine: AbstractEngine): void {
    ubo.updateFloat4('envFarBox', this.look.radius, this.look.half, this.look.middle, 0);
    ubo.updateFloat4('envFarFacing', ...this.look.facing);
    if (this.normal) ubo.setTexture('envFarNormalSampler', this.normal);
  }

  override getCustomCode(shaderType: string): Nullable<{ [pointName: string]: string }> {
    const { yaws, pitches, cell: side, rim } = ENV_FAR_VIEWS;
    const varyings = 'varying vec3 vFarAt;\nvarying vec4 vFarView;\nvarying vec4 vFarShare;\nvarying vec2 vFarTurn;\n#ifdef ENVFARLIGHT\nvarying vec3 vFarRound;\n#endif\n';
    if (shaderType === 'vertex') {
      return {
        CUSTOM_VERTEX_DEFINITIONS: varyings,
        CUSTOM_VERTEX_UPDATE_WORLDPOS: `
{
  float farScale = length(finalWorld[1].xyz);
  vec3 farMid = finalWorld[3].xyz + vec3(0.0, envFarBox.z * farScale, 0.0);
  vec3 farEye = vEyePosition.xyz - farMid;
  float farFlat = max(length(farEye.xz), 0.001);
  // Which way the eye lies from the tree: round it (in the tree's own turn) and up.
  vec2 farX = normalize(finalWorld[0].xz);
  vec2 farZ = normalize(finalWorld[2].xz);
  float farYaw = atan(dot(farEye.xz, farX), dot(farEye.xz, farZ));
  float farUp = clamp(atan(farEye.y, farFlat), 0.0, 1.5);
  float farCos = cos(farUp);
  float farSin = sin(farUp);
  // The two rows it lies between, and the height each row's views show.
  float farPitch = min(farUp, ${f(rad(pitches[pitches.length - 1]!))});
  float farRow = ${pitches.slice(1, -1).map((p, i) => `(farPitch >= ${f(rad(p))} ? ${f(i + 1)} : `).join('')}0.0${')'.repeat(pitches.length - 2)};
  vec2 farRows = ${pitches.slice(1, -1).map((p, i) => `farRow > ${f(i + 0.5)} ? vec2(${f(rad(p))}, ${f(rad(pitches[i + 2]!))}) : `).join('')}vec2(${f(rad(pitches[0]!))}, ${f(rad(pitches[1]!))});
  vec2 farTall = cos(farRows) * envFarBox.y + sin(farRows) * envFarBox.x;
  float farHalf = max(farTall.x, farTall.y);
  // The card, square to the eye.
  vec2 farCorner = vec2(sign(position.x), sign(position.y - envFarBox.z));
  vec2 farTo = farEye.xz / farFlat;
  vec3 farRight = vec3(-farTo.y, 0.0, farTo.x);
  vec3 farTop = vec3(-farSin * farTo.x, farCos, -farSin * farTo.y);
  worldPos.xyz = farMid + (farRight * farCorner.x * envFarBox.x + farTop * farCorner.y * farHalf) * farScale;
  vPositionW = worldPos.xyz;
  vFarAt = vec3(farCorner.x, -farCorner.y * farHalf / farTall) * ${f(0.5 - rim / side)} + 0.5;
  // Its three views and how much of each (farViews has the same rule).
  float farTurn = mod(farYaw * ${f(yaws / (2 * Math.PI))}, ${f(yaws)});
  float farA = min(floor(farTurn), ${f(yaws - 1)});
  float farB = mod(farA + 1.0, ${f(yaws)});
  float farU = clamp((farTurn - farA - ${f(ALONE)}) / ${f(1 - 2 * ALONE)}, 0.0, 1.0);
  float farV = clamp(((farPitch - farRows.x) / (farRows.y - farRows.x) - ${f(ALONE)}) / ${f(1 - 2 * ALONE)}, 0.0, 1.0);
  bool farLow = farU + farV < 1.0;
  vFarView = vec4(farA, farB, farRow, farLow ? 0.0 : 1.0);
  vFarShare = vec4(farLow ? vec3(1.0 - farU - farV, farU, farV) : vec3(farU + farV - 1.0, 1.0 - farU, 1.0 - farV), 0.0);
  vFarTurn = farX;
#ifdef ENVFARLIGHT
  // As the tree faces on the whole (measured with the pictures: farViews.mjs): toward the eye, out to its sides, up.
  vFarRound = vec3(farTo.x, 0.0, farTo.y) * envFarFacing.x + farRight * farCorner.x * envFarFacing.y + vec3(0.0, envFarFacing.z + envFarFacing.w * farCorner.y, 0.0);
#endif
}
`,
      };
    }
    if (shaderType !== 'fragment') return null;
    const cell = `vec2(${f(1 / yaws)}, ${f(1 / pitches.length)})`;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS: `${varyings}#ifndef ENVFARLIGHT
uniform sampler2D envFarNormalSampler;
#endif
vec3 farFacing;
// One view: the tree as seen from there (its colour times how much of the pixel it fills), added to the others by its share.
void farView(sampler2D pic, float yaw, float row, float high, float share, inout vec4 sum) {
  if (share <= 0.0) return;
  vec2 at = vec2(vFarAt.x, high > 0.5 ? vFarAt.z : vFarAt.y);
  vec2 dx = dFdx(at) * ${cell};
  vec2 dy = dFdy(at) * ${cell};
  vec2 uv = (vec2(floor(yaw + 0.5), floor(row + 0.5) + high) + clamp(at, 0.008, 0.992)) * ${cell};
  vec4 c = textureGrad(pic, uv, dx, dy);
  sum += vec4(c.rgb * c.rgb * c.a, c.a) * share;
#ifndef ENVFARLIGHT
  farFacing += (textureGrad(envFarNormalSampler, uv, dx, dy).xyz * 2.0 - 1.0) * (c.a * share);
#endif
}
vec4 farTree(sampler2D pic) {
  vec4 sum = vec4(0.0);
  farFacing = vec3(0.0, 0.001, 0.0);
  vec3 s = vFarShare.xyz;
  if (vFarView.w < 0.5) {
    farView(pic, vFarView.x, vFarView.z, 0.0, s.x, sum);
    farView(pic, vFarView.y, vFarView.z, 0.0, s.y, sum);
    farView(pic, vFarView.x, vFarView.z, 1.0, s.z, sum);
  } else {
    farView(pic, vFarView.y, vFarView.z, 1.0, s.x, sum);
    farView(pic, vFarView.x, vFarView.z, 1.0, s.y, sum);
    farView(pic, vFarView.y, vFarView.z, 0.0, s.z, sum);
  }
  vec3 colour = sqrt(sum.rgb / max(sum.a, 0.001));
  // Halfway between views, what only one of them has would go all at once: here each part of the tree has its own moment, by a
  // smooth field that lies on the tree (not on the screen: it holds still when the eye shakes). None where one view is shown alone.
  float mixed = 1.0 - max(s.x, max(s.y, s.z));
  float part = 0.5 * sin(vFarAt.x * 13.0 + 1.0) * sin(vFarAt.y * 17.0 + 2.0);
  return vec4(colour, sum.a + part * 1.6 * mixed);
}
`,
      '!vec4 albedoTexture=TEXRD\\(albedoSampler,vAlbedoUV\\+uvOffset\\);': 'vec4 albedoTexture=farTree(albedoSampler);',
      // The way the tree faces there, turned as the tree is.
      CUSTOM_FRAGMENT_UPDATE_ALPHA: `
#ifdef ENVFARLIGHT
normalW = normalize(vFarRound);
#else
{
  vec3 farN = normalize(farFacing);
  normalW = normalize(vec3(farN.x * vFarTurn.x - farN.z * vFarTurn.y, farN.y, farN.x * vFarTurn.y + farN.z * vFarTurn.x));
}
#endif
`,
    };
  }
}

RegisterClass('BABYLON.EnvFarViewsPlugin', EnvFarViewsPlugin);
