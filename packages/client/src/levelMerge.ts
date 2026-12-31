import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import type { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import { retrying } from './content/retryLoad.ts';
import { perfOn } from './game/perfSwitches.ts';
import { spanOf, squareIn, type Span } from './squares.ts';
import { SOON_MS } from './pictureRetry.ts';

/**
 * Level draw merging (docs/PERF_96.md, "Performance round 2"). The level (tiles, free blocks, trim and terrain) is
 * built as one mesh per surface style (material and tint, MapStyler): Market Town's is 58 draws in the main pass, and
 * as many again in the water's reflection. Here the meshes of every opaque, non-glowing style are merged across
 * styles into one mesh per texture size and MERGE_CHUNK square: each surface's textures become layers of shared array
 * textures (one for colour, one for normal maps), and each vertex carries its surface's layers, tint and shine. The
 * merged material is the same StandardMaterial lighting (shadows, lights, fog, specular) with those few lookups taken
 * from the vertex instead of the material (LevelArrayPlugin), so the look is unchanged; collision never used these
 * meshes (it is built from the map's boxes).
 *
 * WebGL2 only (array textures in GLSL); elsewhere the level stays one mesh per style.
 */

/**
 * Mip bias for the level's textures on a view drawn small and shown magnified (docs/LOOK.md, "No flicker: texture
 * shimmer"). A phone draws at 0.75 px per CSS pixel on a 2.5-3x screen: each drawn pixel is shown 3-4 device pixels
 * wide, so a speckled floor (terrazzo, gravel, carpet) whose specks are a drawn pixel across twinkles as you turn,
 * mipmaps or not. A mip level per doubling of that magnification past 1.5x (about 0.1 on a desktop at its usual scale,
 * a whole level on a phone at Performance), at most 1: a touch softer, steady.
 */
export function levelMipBias(devicePixelRatio: number, renderRatio: number): number {
  const shown = devicePixelRatio / Math.max(renderRatio, 0.05);
  return shown <= 1.5 ? 0 : Math.min(1, Math.round(Math.log2(shown / 1.5) * 100) / 100);
}

/**
 * Grainy, shimmering seams under ceiling lamps (docs/LOOK.md, "No flicker: relief under lamps"). A lamp close under a
 * ceiling, or beside a wall, lights it almost along the surface: every bump of the normal map gets a bright and a dark
 * side, and seen at a slant those are finer than a pixel and crawl as you walk. So a lamp's light forgets the relief
 * where both hold: the picture's texels are finer than a pixel along the slant (`RELIEF_FINE`, texels a pixel, from
 * none to all), and more so the flatter the lamp's light falls (`RELIEF_GRAZED`, the same over the sine of its height
 * over the surface). Near a wall or looking straight at it nothing changes, and the sun and sky keep all of it.
 */
export const RELIEF_FINE = [0.2, 2.5] as const;
export const RELIEF_GRAZED = [0.5, 5] as const;
/** The most of it a lamp forgets: what stays (a fifth) keeps far plaster from looking like paint, and hides where the fade begins. */
export const RELIEF_MOST = 0.8;

/** How much of the relief a lamp forgets (0 none, 1 all): the shader's own sum (`lampNdl`), for the test. */
export function reliefForgotten(texelsAPixel: number, lampSine: number): number {
  const step = ([a, b]: readonly [number, number], x: number) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  return RELIEF_MOST * step(RELIEF_FINE, texelsAPixel) * step(RELIEF_GRAZED, texelsAPixel / Math.max(lampSine, 0.02));
}

const PLAIN_NDL = 'float ndl=max\\(0\\.,dot\\(vNormal,lightVectorW\\)\\);';
const glsl = (n: number) => n.toFixed(2);
/** The lamps' half of the shader: Babylon's two light sums (lightsFragmentFunctions) ask `lampNdl`; the sun's stays as it is. */
export const RELIEF_CODE: Record<string, string> = {
  '!struct lightingInfo':
    `#ifdef LEVELRELIEF\nvec3 levelFace=vec3(0.);float levelTexels=0.;float levelFine=0.;\n` +
    `float lampNdl(vec3 n,vec3 l){float g=dot(levelFace,l);return max(0.,mix(dot(n,l),g,levelFine*smoothstep(${glsl(RELIEF_GRAZED[0])},${glsl(RELIEF_GRAZED[1])},levelTexels/max(g,0.02))));}\n` +
    `#else\n#define lampNdl(n,l) max(0.,dot(n,l))\n#endif\nstruct lightingInfo`,
  [`!(\\{lightVectorW=normalize\\(-lightData\\.xyz\\);\\}\\s*)${PLAIN_NDL}`]: '$1float ndl=lightData.w==0. ? lampNdl(vNormal,lightVectorW) : max(0.,dot(vNormal,lightVectorW));',
  [`!(lightingInfo basicSpotLighting\\([^{]*\\{lightingInfo result;\\s*)${PLAIN_NDL}`]: '$1float ndl=lampNdl(vNormal,lightVectorW);',
};

/** Merged level meshes are cut into squares this big (m): the whole level in view is a few draws, and far parts cull. */
export const MERGE_CHUNK = 128;

/** One per-style level mesh to merge: its surface's textures (colour and normal maps, or a procedural pattern), tint and shine. */
export interface MergeSource {
  mesh: Mesh;
  /** Texture key: equal keys share a layer. */
  key: string;
  /** Side of the square texture (px): sources merge with others of the same size. */
  size: number;
  /** Colour pixels (RGBA, rows bottom first as WebGL samples them), loaded when the merge runs. */
  color: () => Promise<Uint8Array>;
  /** Normal-map pixels, or null for a surface without one. */
  normal: (() => Promise<Uint8Array>) | null;
  tint: Color3;
  /** Specular colour (grey) and power, as the per-style material had them. */
  specular: number;
  power: number;
  /** Shade lift (MaterialDefinition.shadeLift), 0 for none. */
  lift?: number;
}

/**
 * The StandardMaterial's few per-surface inputs from the vertex: the diffuse colour (tint), the colour and normal-map
 * texels from layers of array textures, the specular colour and power, and the shade lift. Everything else in the shader is
 * StandardMaterial's own. The replacements match Babylon 9's (minified) default shader text; a mismatch leaves the
 * material sampling its 1×1 stand-in textures, which the level-merge e2e check would show as untextured walls.
 */
export class LevelArrayPlugin extends MaterialPluginBase {
  constructor(
    material: Material,
    private readonly colors: BaseTexture,
    private readonly normals: BaseTexture | null,
    /** Mip level bias of the surface lookups (`levelMipBias`): blurrier, steadier textures on a magnified low-res view. */
    private readonly mipBias = 0,
  ) {
    super(material, 'LevelArray', 200, { LEVELARRAY: false, LEVELRELIEF: false }, true, true);
  }

  /** Lamps forget relief finer than a pixel (above); `?perfoff=lamprelief` keeps it all. */
  relief = perfOn('lamprelief');

  override getClassName(): string {
    return 'LevelArrayPlugin';
  }

  override prepareDefines(defines: Record<string, unknown>): void {
    defines['LEVELARRAY'] = true;
    defines['LEVELRELIEF'] = this.relief && !!this.normals;
  }

  override getAttributes(attributes: string[]): void {
    attributes.push('levelA', 'levelB');
  }

  override getSamplers(samplers: string[]): void {
    samplers.push('levelColors', 'levelNormals');
  }

  override bindForSubMesh(uniformBuffer: UniformBuffer): void {
    uniformBuffer.setTexture('levelColors', this.colors);
    uniformBuffer.setTexture('levelNormals', this.normals ?? this.colors);
  }

  override getActiveTextures(active: BaseTexture[]): void {
    active.push(this.colors);
    if (this.normals) active.push(this.normals);
  }

  override hasTexture(texture: BaseTexture): boolean {
    return texture === this.colors || texture === this.normals;
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    const bias = this.mipBias > 0 ? `,${this.mipBias.toFixed(2)}` : '';
    if (shaderType === 'vertex') {
      return {
        CUSTOM_VERTEX_DEFINITIONS: 'attribute vec4 levelA;\nattribute vec4 levelB;\nvarying vec4 vLevelA;\nvarying vec4 vLevelB;',
        CUSTOM_VERTEX_MAIN_END: 'vLevelA=levelA;\nvLevelB=levelB;',
      };
    }
    const size = (this.normals?.getSize().width ?? 512).toFixed(1);
    return {
      ...RELIEF_CODE,
      CUSTOM_FRAGMENT_DEFINITIONS: 'uniform highp sampler2DArray levelColors;\nuniform highp sampler2DArray levelNormals;\nvarying vec4 vLevelA;\nvarying vec4 vLevelB;',
      // Tint: the per-style material's diffuse colour.
      '!vec3 diffuseColor=vDiffuseColor\\.rgb;': 'vec3 diffuseColor=vLevelA.rgb;',
      // Colour texel from the surface's layer.
      '!baseColor=TEXRD\\(diffuseSampler,vDiffuseUV\\+uvOffset\\);': `baseColor=texture(levelColors,vec3(vDiffuseUV+uvOffset,vLevelA.w)${bias});`,
      // Normal-map texel from the surface's layer (a surface without one stays flat). Sampled on every pixel, then
      // chosen: a texture lookup inside a branch that differs between neighbouring pixels picks its mip level from
      // undefined derivatives (GLSL ES 3.0), which some phone GPUs show as sparkling.
      '!normalW=perturbNormal\\(TBN,TEXRD\\(bumpSampler,vBumpUV\\+uvOffset\\)\\.xyz,vBumpInfos\\.y\\);':
        `\n#ifdef LEVELRELIEF\nlevelFace=normalW;{vec2 rx=dFdx(vBumpUV)*${size};vec2 ry=dFdy(vBumpUV)*${size};levelTexels=sqrt(max(dot(rx,rx),dot(ry,ry)));levelFine=${glsl(RELIEF_MOST)}*smoothstep(${glsl(RELIEF_FINE[0])},${glsl(RELIEF_FINE[1])},levelTexels);}\n#endif\n` +
        `normalW=perturbNormal(TBN,mix(texture(levelNormals,vec3(vBumpUV+uvOffset,max(vLevelB.x,0.0))${bias}).xyz,vec3(0.5,0.5,1.0),step(vLevelB.x,-0.5)),vBumpInfos.y);`,
      // Shade lift: a share of the tint as emissive, added to the light before the colour texel multiplies it.
      '!vec3 emissiveColor=vEmissiveColor;': 'vec3 emissiveColor=vEmissiveColor+diffuseColor*vLevelB.w;',
      // Specular colour and power.
      '!float glossiness=vSpecularColor\\.a;vec3 specularColor=vSpecularColor\\.rgb;': 'float glossiness=vLevelB.z;vec3 specularColor=vec3(vLevelB.y);',
    };
  }
}

interface Chunk {
  positions: number[];
  normals: number[];
  uvs: number[];
  a: number[];
  b: number[];
  indices: number[];
}

interface Layered {
  sources: MergeSource[];
  colorLayer: Map<string, number>;
  normalLayer: Map<string, number>;
}

/** Group sources by texture size, giving each texture key its layers. */
export function planLayers(sources: readonly MergeSource[]): Map<number, Layered> {
  const groups = new Map<number, Layered>();
  for (const s of sources) {
    let g = groups.get(s.size);
    if (!g) groups.set(s.size, (g = { sources: [], colorLayer: new Map(), normalLayer: new Map() }));
    g.sources.push(s);
    if (!g.colorLayer.has(s.key)) g.colorLayer.set(s.key, g.colorLayer.size);
    if (s.normal && !g.normalLayer.has(s.key)) g.normalLayer.set(s.key, g.normalLayer.size);
  }
  return groups;
}

/**
 * Sort `group`'s triangles into MERGE_CHUNK squares (by their centre), each vertex carrying its surface's layers,
 * tint and shine. Pure (no GPU), so it is tested on its own.
 */
export function mergeGeometry(group: Layered, read: (m: Mesh) => { positions: ArrayLike<number>; normals: ArrayLike<number>; uvs: ArrayLike<number>; indices: ArrayLike<number> } | null, span: Span | null = null): Map<string, Chunk> {
  const chunks = new Map<string, Chunk>();
  for (const s of group.sources) {
    const g = read(s.mesh);
    if (!g) continue;
    const { positions: pos, normals: nrm, uvs, indices: idx } = g;
    const colorLayer = group.colorLayer.get(s.key)!;
    const normalLayer = s.normal ? group.normalLayer.get(s.key)! : -1;
    const remap = new Map<string, Map<number, number>>();
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const i0 = idx[t]!;
      const i1 = idx[t + 1]!;
      const i2 = idx[t + 2]!;
      const cx = (pos[i0 * 3]! + pos[i1 * 3]! + pos[i2 * 3]!) / 3;
      const cz = (pos[i0 * 3 + 2]! + pos[i1 * 3 + 2]! + pos[i2 * 3 + 2]!) / 3;
      const key = squareIn(cx, cz, MERGE_CHUNK, span);
      let c = chunks.get(key);
      if (!c) chunks.set(key, (c = { positions: [], normals: [], uvs: [], a: [], b: [], indices: [] }));
      let map = remap.get(key);
      if (!map) remap.set(key, (map = new Map()));
      for (const v of [i0, i1, i2]) {
        let at = map.get(v);
        if (at === undefined) {
          at = c.positions.length / 3;
          map.set(v, at);
          c.positions.push(pos[v * 3]!, pos[v * 3 + 1]!, pos[v * 3 + 2]!);
          c.normals.push(nrm[v * 3]!, nrm[v * 3 + 1]!, nrm[v * 3 + 2]!);
          c.uvs.push(uvs[v * 2]!, uvs[v * 2 + 1]!);
          c.a.push(s.tint.r, s.tint.g, s.tint.b, colorLayer);
          c.b.push(normalLayer, s.specular, s.power, s.lift ?? 0);
        }
        c.indices.push(at);
      }
    }
  }
  return chunks;
}

/** The two far corners of the ground a mesh covers. */
function corners(m: Mesh): { x: number; z: number }[] {
  m.computeWorldMatrix(true);
  const { minimumWorld: a, maximumWorld: b } = m.getBoundingInfo().boundingBox;
  return [a, b];
}

/** A merged mesh's geometry, read from a source mesh in world space (level meshes sit at the origin). */
function readWorld(m: Mesh): { positions: Float32Array; normals: Float32Array; uvs: ArrayLike<number>; indices: ArrayLike<number> } | null {
  const p = m.getVerticesData(VertexBuffer.PositionKind);
  const n = m.getVerticesData(VertexBuffer.NormalKind);
  const uv = m.getVerticesData(VertexBuffer.UVKind);
  const idx = m.getIndices();
  if (!p || !n || !uv || !idx) return null;
  const world = m.computeWorldMatrix(true);
  const positions = new Float32Array(p);
  const normals = new Float32Array(n);
  if (!world.isIdentity()) {
    const v = new Vector3();
    for (let i = 0; i < positions.length; i += 3) {
      Vector3.TransformCoordinatesFromFloatsToRef(p[i]!, p[i + 1]!, p[i + 2]!, world, v);
      positions[i] = v.x;
      positions[i + 1] = v.y;
      positions[i + 2] = v.z;
      Vector3.TransformNormalFromFloatsToRef(n[i]!, n[i + 1]!, n[i + 2]!, world, v);
      v.normalize();
      normals[i] = v.x;
      normals[i + 1] = v.y;
      normals[i + 2] = v.z;
    }
  }
  return { positions, normals, uvs: uv, indices: idx };
}

/** A 1×1 texture standing in for the per-style maps (it turns on the shader's texture paths; the plugin samples the arrays). */
function standIn(scene: Scene, name: string, rgba: [number, number, number, number]): RawTexture {
  const t = RawTexture.CreateRGBATexture(new Uint8Array(rgba), 1, 1, scene, false, false, Texture.NEAREST_SAMPLINGMODE);
  t.name = name;
  return t;
}

function arrayTexture(scene: Scene, layers: Uint8Array[], size: number, name: string): RawTexture2DArray {
  const data = new Uint8Array(size * size * 4 * layers.length);
  layers.forEach((l, i) => data.set(l.subarray(0, size * size * 4), i * size * size * 4));
  const t = new RawTexture2DArray(data, size, size, layers.length, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.name = name;
  t.wrapU = Texture.WRAP_ADDRESSMODE;
  t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 8;
  return t;
}

/**
 * Merge `sources` (WebGL2 only): loads every texture's pixels, builds the arrays, materials and meshes. Returns the new
 * meshes (named `${name}_merged_…`, frozen, not pickable), or null when nothing was merged. The caller disposes the
 * sources it no longer needs.
 */
export async function mergeLevel(scene: Scene, sources: readonly MergeSource[], name = 'map', mipBias = 0): Promise<{ meshes: Mesh[]; merged: Mesh[] } | null> {
  if (sources.length < 2) return null;
  const groups = planLayers(sources);
  // Every size's squares over the whole level's ground, so they lie alike.
  const span = perfOn('middlesquares') ? spanOf(sources.flatMap((s) => corners(s.mesh))) : null;
  const out: Mesh[] = [];
  const merged: Mesh[] = [];
  const arrays: BaseTexture[] = [];
  for (const [size, group] of groups) {
    if (group.sources.length < 2) continue;
    // Pixels of each layer (the same texture key once).
    const byKey = new Map(group.sources.map((s) => [s.key, s]));
    const colorKeys = [...group.colorLayer.keys()];
    const normalKeys = [...group.normalLayer.keys()];
    const [colors, normals] = await Promise.all([Promise.all(colorKeys.map((k) => byKey.get(k)!.color())), Promise.all(normalKeys.map((k) => byKey.get(k)!.normal!()))]).catch((e: unknown) => {
      // A picture never came, so the level stays as it was built: the sizes merged by now go, or they'd be drawn beside the pieces they were made from.
      // Only what was made here: a material's list of textures holds the clouds' shade too, which every lit material of the match waits for.
      for (const m of out) m.dispose(false, true);
      for (const t of arrays) t.dispose(); // (A material doesn't free these with its own.)
      throw e;
    });
    if (scene.isDisposed) return null;
    const colorArray = arrayTexture(scene, colors, size, `levelColors_${size}`);
    const normalArray = normals.length ? arrayTexture(scene, normals, size, `levelNormals_${size}`) : null;
    arrays.push(colorArray, ...(normalArray ? [normalArray] : []));
    const mat = new StandardMaterial(`mat_level_${size}`, scene);
    mat.diffuseTexture = standIn(scene, 'levelColorStandIn', [255, 255, 255, 255]);
    if (normalArray) {
      mat.bumpTexture = standIn(scene, 'levelNormalStandIn', [128, 128, 255, 255]);
      mat.invertNormalMapY = true;
    }
    mat.diffuseColor = Color3.White();
    // The per-style materials' depth bias (mapMeshes.ts levelDepthBias: drawn a hair behind what lies in its planes).
    const first = group.sources[0]!.mesh.material;
    mat.zOffset = first?.zOffset ?? 0;
    mat.zOffsetUnits = first?.zOffsetUnits ?? 0;
    // Any non-black specular keeps the specular term in the shader; each vertex brings its own colour and power.
    mat.specularColor = new Color3(0.1, 0.1, 0.1);
    new LevelArrayPlugin(mat, colorArray, normalArray, mipBias);
    for (const [key, c] of mergeGeometry(group, readWorld, span)) {
      if (!c.indices.length) continue;
      const mesh = new Mesh(`${name}_merged_${size}_${key}`, scene);
      const vd = new VertexData();
      // Kept by the mesh (the shadow proxies and other readers of the level read them back): as 32-bit floats, half the
      // size of the plain arrays and outside the script heap (about 110 MB of Flavius Rule's heap as plain arrays,
      // docs/PERF_FLAVIUS_MEMORY_2026-11-16.md; `?perfoff=leveldata` keeps the plain arrays).
      const typed = perfOn('leveldata');
      vd.positions = typed ? new Float32Array(c.positions) : c.positions;
      vd.normals = typed ? new Float32Array(c.normals) : c.normals;
      vd.uvs = typed ? new Float32Array(c.uvs) : c.uvs;
      vd.indices = c.positions.length / 3 > 65535 ? new Uint32Array(c.indices) : typed ? new Uint16Array(c.indices) : c.indices;
      vd.applyToMesh(mesh);
      mesh.setVerticesData('levelA', new Float32Array(c.a), false, 4);
      mesh.setVerticesData('levelB', new Float32Array(c.b), false, 4);
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
      mesh.metadata = { levelMerged: true };
      out.push(mesh);
    }
    for (const s of group.sources) merged.push(s.mesh);
  }
  return out.length ? { meshes: out, merged } : null;
}

/**
 * A JPEG's pixels as WebGL samples a Texture made with invertY (rows bottom first), at `size` px square. One that fails is
 * asked for again when the wall's own picture would be (pictureRetry.ts), while the scene is `alive`: without all of its
 * pictures the level isn't merged at all.
 */
export async function jpegPixels(url: string, size: number, alive: () => boolean): Promise<Uint8Array> {
  const ask = async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${url}: ${res.status}`);
    return createImageBitmap(await res.blob());
  };
  const bitmap = await retrying(ask, alive, SOON_MS);
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  ctx.translate(0, size);
  ctx.scale(1, -1);
  ctx.drawImage(bitmap, 0, 0, size, size);
  bitmap.close();
  return new Uint8Array(ctx.getImageData(0, 0, size, size).data.buffer);
}
