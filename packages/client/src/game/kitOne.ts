import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Constants } from '@babylonjs/core/Engines/constants';
import '@babylonjs/core/Engines/Extensions/engine.readTexture';
import { grainOf, white } from '../content/propSurfaces.ts';
import { cloudShade } from './cloudShadows.ts';
import type { GraphicsQuality } from './graphicsSettings.ts';
import { perfOn } from './perfSwitches.ts';

/**
 * Our own furniture in one material (KIT-ONE-MATERIAL, `?perfoff=kitone` on Low, `?perfoff=kitgrain` on Medium and High;
 * docs/PERF_PROPS_2026-11-23.md, "Our own furniture in one material").
 *
 * A kit prop is one material, named after its surface (wood, metal, fabric …: content/surfaces.json), its colours in its
 * vertices. Two things tell the surfaces apart: how rough and how metallic they are, and the grain Medium and High put on
 * them (content/propSurfaces.ts). Low puts no grain on, so there the merged furniture of a square (game/propBatches.ts) was
 * a mesh, and a draw, for each of nine materials that differ by two numbers. Here a square's furniture is one mesh in one
 * material, which reads the two numbers from a small table, a texel a surface, as the characters' gear does
 * (content/mergeParts.ts, gearFinish). Where in the table is each vertex's second texture coordinate: the grain's, which
 * nothing reads on Low.
 *
 * On Medium and High the grain is the third difference: a picture a surface, how often it repeats and how strongly it
 * shows. There the pictures are the layers of one array texture (as the walls' are: levelMerge.ts), the table has a second
 * row (how strongly it changes the colour, the roughness and the relief, and which layer), a vertex's first texture
 * coordinate says where in the table, and its second ones are the grain's, already as large as its surface wants them. The
 * rest is Babylon's own detail map, so a pixel comes out as it did. WebGL2 only (KitGrainPlugin), else nine meshes as before.
 * A surface whose first coordinates carry something else keeps its own material: a weathered family's masks (kitWear.ts), a
 * lamp's glass (lampPanes.ts).
 *
 * Only the merged squares draw with it. The models keep their materials, so a copy fading between levels, a copy that isn't
 * merged, MapMaker and its palette's pictures are drawn as they were.
 */

/** Surfaces one table holds (content/surfaces.json has 11). A square's furniture past them keeps its own material. */
export const KIT_ONE_SLOTS = 16;

/** Whether a match's merged furniture shares one material: on Low as it is, on Medium and High ('grain') with its grain. */
export function kitOneOn(quality: GraphicsQuality, engine: { isWebGPU?: boolean; webGLVersion?: number } = {}): boolean | 'grain' {
  if (quality === 'low') return perfOn('kitone');
  return perfOn('kitgrain') && !engine.isWebGPU && (engine.webGLVersion ?? 1) >= 2 ? 'grain' : false;
}

/** The side of a surface's picture (content/surfaces.json, `size`). */
export const GRAIN_SIZE = 256;
/** Pictures one match holds in the array, with the plain one (layer 0) for a surface without any: nine have one today. */
export const GRAIN_LAYERS = 10;

/** What only Medium and High read of a surface: which it is and its grain (propSurfaces.ts), and its weathering (kitWear.ts). */
interface SurfaceNotes {
  surface?: string;
  tile?: unknown;
  uv?: unknown;
  detail?: unknown;
  wear?: unknown;
  atlas?: unknown;
}

/**
 * What a material's record holds beside its look: its names and notes, the two numbers the table takes, and what a running
 * match changes: the scene's brightness and colours of the moment, and whether the material has settled (frozen:
 * game/meshSelection.ts). Read as differences, they gave a square made again later (a late model, a lost graphics context)
 * a second material.
 */
const NOT_ITS_LOOK = new Set(['id', 'uniqueId', 'name', 'metadata', 'roughness', 'metallic', '_imageProcessingConfiguration', 'checkReadyOnlyOnce', 'checkReadyOnEveryCall', 'state', 'plugins']);

/**
 * Plugins that keep no two apart: the dither of a prop changing its level of detail is off on every mesh but its own
 * (game/propFade.ts), and the clouds' shade is given to every lit material, a new one a frame later (game/cloudShadows.ts).
 */
const SCENE_WIDE = new Set(['PropFadePlugin', 'CloudShadowPlugin']);

/**
 * What a material of our furniture may not differ in to be drawn as one with others: everything its look is made of (its
 * colour, transparency, glow, back faces, and whatever is set on it one day) but its roughness and its metalness. Null:
 * not one of ours, or with a picture of its own (without `grain` the grain is one, once it is on): drawn in its own
 * material, as before.
 */
export function kitOneKind(mat: Material | null, grain = false): string | null {
  if (!(mat instanceof PBRMaterial) || typeof mat.roughness !== 'number' || typeof mat.metallic !== 'number') return null;
  const extras = (mat.metadata as { gltf?: { extras?: SurfaceNotes } } | null)?.gltf?.extras;
  // (An atlas pack's surfaces already share the pack's material: content/models.ts, atlasMaterial.)
  if (!extras?.surface || extras.atlas) return null;
  // (The clouds' shade is the scene's, on every lit material alike: cloudShadows.ts. Counted as one of its own it kept all apart.)
  const known: unknown[] = [cloudShade(mat.getScene())];
  if (grain) known.push(grainOf(mat)?.picture, mat.albedoTexture === white(mat.getScene()) ? mat.albedoTexture : null);
  if ((grain && extras.wear) || mat.getActiveTextures().some((t) => !known.includes(t))) return null;
  const { surface: _s, tile: _t, uv: _u, detail: _d, wear: _w, ...rest } = extras;
  const record = mat.serialize() as Record<string, unknown>;
  const look = Object.entries(record).filter(([k]) => !NOT_ITS_LOOK.has(k) && !(grain && k === 'albedoTexture'));
  const parts = Object.entries((record.plugins ?? {}) as Record<string, unknown>).filter(([k]) => !SCENE_WIDE.has(k) && !(grain && k === 'DetailMapConfiguration'));
  return JSON.stringify([look, parts, rest, mat.imageProcessingConfiguration === mat.getScene().imageProcessingConfiguration]);
}

/** Where a surface's two numbers are in its kind's table, and the material the kind is drawn in. */
export interface KitFinish {
  material: PBRMaterial;
  /** The second texture coordinate of all its vertices: the middle of its texel. (With the grain on, the first: `uv1`.) */
  uv2?: readonly [number, number];
  uv1?: readonly [number, number];
  /** With the grain on: how often it repeats a unit of the piece's own second coordinates. */
  uv2Scale?: number;
}

/** A scene's grain pictures as one array texture: layer 0 is plain (mid-grey, level), the others come as their pictures do. */
interface Grains {
  texture: RawTexture2DArray;
  texels: Uint8Array;
  layers: Map<string, number>;
}
const grains = new WeakMap<Scene, Grains>();

function grainsOf(scene: Scene): Grains {
  let g = grains.get(scene);
  if (!g) {
    const texels = new Uint8Array(GRAIN_SIZE * GRAIN_SIZE * 4 * GRAIN_LAYERS).fill(128);
    const texture = new RawTexture2DArray(texels, GRAIN_SIZE, GRAIN_SIZE, GRAIN_LAYERS, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
    texture.name = 'kitGrains';
    texture.wrapU = texture.wrapV = Texture.WRAP_ADDRESSMODE;
    texture.gammaSpace = false;
    texture.coordinatesIndex = 1;
    texture.anisotropicFilteringLevel = 4;
    grains.set(scene, (g = { texture, texels, layers: new Map() }));
  }
  return g;
}

/** How often, and how many times, a picture that isn't there yet is asked after (a lost line brings it late: pictureRetry.ts). */
const ASK_MS = 50;
const ASK_LATE_MS = 5000;

/** `picture`'s layer in the scene's array, filled once it is there (the loading screen waits as it did for the picture); null: the array is full. */
function layerOf(scene: Scene, surface: string, picture: Texture): number | null {
  const g = grainsOf(scene);
  const known = g.layers.get(surface);
  if (known !== undefined) return known;
  if (g.layers.size + 1 >= GRAIN_LAYERS) return null;
  const layer = g.layers.size + 1;
  g.layers.set(surface, layer);
  const pending = {};
  scene.addPendingData(pending);
  void (async () => {
    // (Asked, not awaited by its signal: a picture that comes late, into the place of its stand-in, gives none.)
    for (let asked = 0; !scene.isDisposed; asked++) {
      const there = picture.isReady();
      if (there) scene.removePendingData(pending);
      const { width, height } = picture.getSize();
      if (there && width === GRAIN_SIZE && height === GRAIN_SIZE) {
        const px = await picture.readPixels();
        if (!px || scene.isDisposed) return;
        g.texels.set(new Uint8Array(px.buffer, px.byteOffset, GRAIN_SIZE * GRAIN_SIZE * 4), layer * GRAIN_SIZE * GRAIN_SIZE * 4);
        g.texture.update(g.texels);
        return;
      }
      await new Promise((r) => setTimeout(r, there || asked > 200 ? ASK_LATE_MS : ASK_MS));
    }
  })()
    .catch((e: unknown) => console.warn(`the grain of ${surface} stays plain:`, e))
    .finally(() => scene.removePendingData(pending));
  return layer;
}

/**
 * The detail map's picture and strengths from the vertex's surface instead of the material: the array's layer, and the
 * second row of the table the shared material already reads its roughness and metalness from. The uniform's name is taken by
 * a local one, so every line of Babylon's that follows reads the surface's own. The two lines replaced are Babylon 9's
 * (kitOne.test.ts holds them to its shader text).
 */
export class KitGrainPlugin extends MaterialPluginBase {
  constructor(material: Material) {
    super(material, 'KitGrain', 210, { KITGRAIN: false }, true, true);
  }

  override getClassName(): string {
    return 'KitGrainPlugin';
  }

  override isCompatible(shaderLanguage: ShaderLanguage): boolean {
    return shaderLanguage === ShaderLanguage.GLSL;
  }

  override prepareDefines(defines: Record<string, unknown>): void {
    defines['KITGRAIN'] = true;
  }

  override getCustomCode(shaderType: string): Record<string, string> | null {
    if (shaderType !== 'fragment') return null;
    return {
      '!uniform sampler2D detailSampler;': 'uniform highp sampler2DArray detailSampler;',
      '!vec4 detailColor=texture2D\\(detailSampler,vDetailUV\\+uvOffset\\);':
        'vec4 kitGrain=texture2D(reflectivitySampler,vec2(vReflectivityUV.x,0.75));vec4 vDetailInfos=vec4(0.0,kitGrain.r,kitGrain.b,kitGrain.g);vec4 detailColor=texture(detailSampler,vec3(vDetailUV+uvOffset,floor(kitGrain.a*255.0+0.5)));',
    };
  }
}

interface One {
  material: PBRMaterial;
  table: RawTexture;
  texels: Uint8Array;
  finishes: string[];
}
const ones = new WeakMap<Scene, Map<string, One>>();

/**
 * The shared material for a piece of our furniture and its place in the table; null: it keeps its own (kitOneKind, a full
 * table or a full array). `grain`: with the surfaces' grain (kitOneOn).
 */
export function kitOneFinish(mat: Material | null, grain = false): KitFinish | null {
  const kind = kitOneKind(mat, grain);
  if (kind === null) return null;
  const own = mat as PBRMaterial;
  const scene = own.getScene();
  let kinds = ones.get(scene);
  if (!kinds) ones.set(scene, (kinds = new Map()));
  const mine = grain ? grainOf(own) : null;
  const layer = mine ? layerOf(scene, (own.metadata as { gltf: { extras: SurfaceNotes } }).gltf.extras.surface!, mine.picture) : 0;
  if (layer === null) return null;
  const rows = grain ? 2 : 1;
  let one = kinds.get(kind);
  if (!one) {
    const texels = new Uint8Array(KIT_ONE_SLOTS * 4 * rows);
    const table = RawTexture.CreateRGBATexture(texels, KIT_ONE_SLOTS, rows, scene, false, false, Texture.NEAREST_SAMPLINGMODE);
    table.name = 'kitFinishes';
    table.wrapU = table.wrapV = Texture.CLAMP_ADDRESSMODE;
    // Data, not colour, read with the second coordinates (with the first where the second are the grain's).
    table.gammaSpace = false;
    table.coordinatesIndex = grain ? 0 : 1;
    // A copy of the first surface's, so everything the kind has in common comes along.
    const material = own.clone('kit_one');
    // (Unless the first had settled already: a frozen copy keeps the look it was copied with and never takes the table.)
    material.unfreeze();
    material.metadata = { gltf: { extras: { surface: 'kit_one' } } };
    material.metallic = 1;
    material.roughness = 1;
    material.metallicTexture = table;
    material.useRoughnessFromMetallicTextureAlpha = false;
    material.useRoughnessFromMetallicTextureGreen = true;
    material.useMetallnessFromMetallicTextureBlue = true;
    if (grain) {
      const copied = [material.albedoTexture, material.detailMap.texture];
      material.albedoTexture = white(scene);
      material.detailMap.texture = grainsOf(scene).texture;
      material.detailMap.isEnabled = true;
      for (const t of copied) if (t && t !== own.albedoTexture && t !== own.detailMap.texture) t.dispose();
      new KitGrainPlugin(material);
    }
    one = { material, table, texels, finishes: [] };
    kinds.set(kind, one);
  }
  const finish = `${own.roughness}|${own.metallic}${mine ? `|${layer}|${mine.albedo}|${mine.roughness}|${mine.bump}` : ''}`;
  let i = one.finishes.indexOf(finish);
  if (i < 0) {
    if (one.finishes.length >= KIT_ONE_SLOTS) return null;
    i = one.finishes.push(finish) - 1;
    one.texels.set([255, Math.round(own.roughness! * 255), Math.round(own.metallic! * 255), 255], i * 4);
    if (mine) one.texels.set([Math.round(mine.albedo * 255), Math.round(mine.roughness * 255), Math.round(mine.bump * 255), layer], (KIT_ONE_SLOTS + i) * 4);
    one.table.update(one.texels);
  }
  const u = (i + 0.5) / KIT_ONE_SLOTS;
  return grain ? { material: one.material, uv1: [u, 0.25], uv2Scale: mine?.repeat ?? 1 } : { material: one.material, uv2: [u, 0.5] };
}
