import type { Scene } from '@babylonjs/core/scene';
import type { AssetContainer } from '@babylonjs/core/assetContainer';
import type { Material } from '@babylonjs/core/Materials/material';
import type { SkyDefinition } from '@tiletrigger/shared';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';

/**
 * A lamp's glass at night (CAMPUS-LAMPS; docs/LOOK.md, "Lamps' glass"). The lamps of tools/content/kit/lamps.mjs are one
 * mesh in one material, as every kit piece is; their material names the light's colour (extras `panes`), and the first
 * texture coordinate of each corner says how much of it that corner shows (0: iron, 1: the glass's brightest place). Here
 * that share becomes the material's glow: one small ramp for all of them as the glow's picture, and the glow's colour
 * turned up from dusk and down at dawn by the same switch as the lit windows and the outdoor lamps (DayCycleParts.setGlow:
 * eased over seconds, steady between; docs/LOOK.md, "Reduce flashing"). By day it is black: the glass is its own colour.
 *
 * A glow alone: it lights nothing round it (the map's light entity in the lantern does), so it costs no lamp, and it stays
 * on a phone on Low, where the map's lamps are dropped.
 */

/** Texels of the ramp: the glow's picture at u is u. */
const RAMP = 64;

interface Lamps {
  /** How lit they are now (0 by day, 1 at night): what a lamp whose file comes later starts with. */
  level: number;
  readonly materials: Map<PBRMaterial, Color3>;
  ramp: RawTexture | null;
}
const lamps = new WeakMap<Scene, Lamps>();
const of = (scene: Scene): Lamps => {
  let l = lamps.get(scene);
  if (!l) lamps.set(scene, (l = { level: 0, materials: new Map(), ramp: null }));
  return l;
};

/** The colour a lamp's material says its glass shines in (extras `panes`), or null for any other material. */
export function panesOf(mat: Material): string | null {
  const panes = (mat.metadata as { gltf?: { extras?: { panes?: unknown } } } | null)?.gltf?.extras?.panes;
  return typeof panes === 'string' ? panes : null;
}

/** Whether lamps are lit under a sky that stands still: the same skies whose cities have lit windows (backdrop.ts). */
export const nightSky = (sky: Pick<SkyDefinition, 'id'> | null | undefined): boolean => sky?.id === 'night' || sky?.id === 'dusk' || sky?.id === 'space';

function rampOf(scene: Scene, l: Lamps): RawTexture {
  if (l.ramp) return l.ramp;
  const texels = new Uint8Array(RAMP * 4);
  for (let i = 0; i < RAMP; i++) texels.fill(Math.round((i / (RAMP - 1)) * 255), i * 4, i * 4 + 4);
  const ramp = RawTexture.CreateRGBATexture(texels, RAMP, 1, scene, false, false, Texture.BILINEAR_SAMPLINGMODE);
  ramp.name = 'lampPanes';
  ramp.wrapU = ramp.wrapV = Texture.CLAMP_ADDRESSMODE;
  // Data, not colour, read with the first coordinates (the second are the grain's).
  ramp.gammaSpace = false;
  ramp.coordinatesIndex = 0;
  return (l.ramp = ramp);
}

function shine(mat: PBRMaterial, light: Color3, k: number): void {
  // (A frozen material keeps the glow it was frozen with: game/meshSelection.ts, which freezes it again once it is still.)
  if (mat.isFrozen) mat.unfreeze();
  // In place: through the property Babylon looks through every mesh of the scene (game/glow.ts).
  mat.emissiveColor.set(light.r * k, light.g * k, light.b * k);
}

/** Give a loaded model's lamp glass its glow, as lit as the lamps are now (no-op for a model without any). */
export function applyLampPanes(container: AssetContainer, scene: Scene): void {
  for (const mat of container.materials) {
    const panes = panesOf(mat);
    if (!panes || !(mat instanceof PBRMaterial)) continue;
    const l = of(scene);
    const light = Color3.FromHexString(panes).toLinearSpace();
    mat.emissiveTexture = rampOf(scene, l);
    mat.emissiveColor = new Color3(0, 0, 0);
    l.materials.set(mat, light);
    mat.onDisposeObservable.addOnce(() => l.materials.delete(mat));
    shine(mat, light, l.level);
  }
}

/** How lit the scene's lamps are: 0 by day, 1 at night (the caller eases it). */
export function setLampPanes(scene: Scene, k: number): void {
  const l = of(scene);
  if (l.level === k) return;
  l.level = k;
  for (const [mat, light] of l.materials) shine(mat, light, k);
}
