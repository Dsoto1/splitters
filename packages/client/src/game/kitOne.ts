import type { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { GraphicsQuality } from './graphicsSettings.ts';
import { perfOn } from './perfSwitches.ts';

/**
 * Our own furniture in one material on Low (KIT-ONE-MATERIAL, `?perfoff=kitone`; docs/PERF_PROPS_2026-11-23.md, "Our own
 * furniture in one material").
 *
 * A kit prop is one material, named after its surface (wood, metal, fabric …: content/surfaces.json), its colours in its
 * vertices. Two things tell the surfaces apart: how rough and how metallic they are, and the grain Medium and High put on
 * them (content/propSurfaces.ts). Low puts no grain on, so there the merged furniture of a square (game/propBatches.ts) was
 * a mesh, and a draw, for each of nine materials that differ by two numbers. Here a square's furniture is one mesh in one
 * material, which reads the two numbers from a small table, a texel a surface, as the characters' gear does
 * (content/mergeParts.ts, gearFinish). Where in the table is each vertex's second texture coordinate: the grain's, which
 * nothing reads on Low.
 *
 * Only the merged squares draw with it. The models keep their materials, so a copy fading between levels, a copy that isn't
 * merged, MapMaker and its palette's pictures are drawn as they were.
 */

/** Surfaces one table holds (content/surfaces.json has 11). A square's furniture past them keeps its own material. */
export const KIT_ONE_SLOTS = 16;

/** Whether a match's merged furniture shares one material: on Low, where the surfaces carry no grain. */
export function kitOneOn(quality: GraphicsQuality): boolean {
  return quality === 'low' && perfOn('kitone');
}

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
 * What a material of our furniture may not differ in to be drawn as one with others: everything its look is made of (its
 * colour, transparency, glow, back faces, and whatever is set on it one day) but its roughness and its metalness. Null:
 * not one of ours, or with a picture of its own (the grain, once it is on): drawn in its own material, as before.
 */
export function kitOneKind(mat: Material | null): string | null {
  if (!(mat instanceof PBRMaterial) || typeof mat.roughness !== 'number' || typeof mat.metallic !== 'number') return null;
  const extras = (mat.metadata as { gltf?: { extras?: SurfaceNotes } } | null)?.gltf?.extras;
  // (An atlas pack's surfaces already share the pack's material: content/models.ts, atlasMaterial.)
  if (!extras?.surface || extras.atlas || mat.getActiveTextures().length) return null;
  const { surface: _s, tile: _t, uv: _u, detail: _d, wear: _w, ...rest } = extras;
  const record = mat.serialize() as Record<string, unknown>;
  const look = Object.entries(record).filter(([k]) => !NOT_ITS_LOOK.has(k));
  // (The dither of a prop changing its level of detail is off on every mesh but its own: game/propFade.ts.)
  const parts = Object.entries((record.plugins ?? {}) as Record<string, unknown>).filter(([k]) => k !== 'PropFadePlugin');
  return JSON.stringify([look, parts, rest, mat.imageProcessingConfiguration === mat.getScene().imageProcessingConfiguration]);
}

/** Where a surface's two numbers are in its kind's table, and the material the kind is drawn in. */
export interface KitFinish {
  material: PBRMaterial;
  /** The second texture coordinate of all its vertices: the middle of its texel. */
  uv2: readonly [number, number];
}

interface One {
  material: PBRMaterial;
  table: RawTexture;
  texels: Uint8Array;
  finishes: string[];
}
const ones = new WeakMap<Scene, Map<string, One>>();

/** The shared material for a piece of our furniture and its place in the table; null: it keeps its own (kitOneKind, or a full table). */
export function kitOneFinish(mat: Material | null): KitFinish | null {
  const kind = kitOneKind(mat);
  if (kind === null) return null;
  const own = mat as PBRMaterial;
  const scene = own.getScene();
  let kinds = ones.get(scene);
  if (!kinds) ones.set(scene, (kinds = new Map()));
  let one = kinds.get(kind);
  if (!one) {
    const texels = new Uint8Array(KIT_ONE_SLOTS * 4);
    const table = RawTexture.CreateRGBATexture(texels, KIT_ONE_SLOTS, 1, scene, false, false, Texture.NEAREST_SAMPLINGMODE);
    table.name = 'kitFinishes';
    table.wrapU = table.wrapV = Texture.CLAMP_ADDRESSMODE;
    // Data, not colour, read with the second coordinates.
    table.gammaSpace = false;
    table.coordinatesIndex = 1;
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
    one = { material, table, texels, finishes: [] };
    kinds.set(kind, one);
  }
  const finish = `${own.roughness}|${own.metallic}`;
  let i = one.finishes.indexOf(finish);
  if (i < 0) {
    if (one.finishes.length >= KIT_ONE_SLOTS) return null;
    i = one.finishes.push(finish) - 1;
    one.texels.set([255, Math.round(own.roughness! * 255), Math.round(own.metallic! * 255), 255], i * 4);
    one.table.update(one.texels);
  }
  return { material: one.material, uv2: [(i + 0.5) / KIT_ONE_SLOTS, 0.5] };
}
