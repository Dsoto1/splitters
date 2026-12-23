import { PBRBaseMaterial } from '@babylonjs/core/Materials/PBR/pbrBaseMaterial';
import { Constants } from '@babylonjs/core/Engines/constants';
import type { Scene } from '@babylonjs/core/scene';

/**
 * PROTOTYPE (LAMP-FADE, option A; never merges): characters, props, gear and plants fade a lamp as walls and ground do,
 * evenly to its range (1 - d / range), not by the square of the distance. `?lampfade=old` keeps today's look;
 * `window.__lampFade(scene, on)` switches a running page, so both looks are taken of the same moment.
 */
const EVEN = 2; // PBRBaseMaterial.LIGHTFALLOFF_STANDARD
let mode = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lampfade') === 'old' ? 0 : EVEN;

export function installLampFade(): void {
  const proto = PBRBaseMaterial.prototype as unknown as object;
  if (Object.getOwnPropertyDescriptor(proto, '_lightFalloff')) return;
  // Every such material sets the field in its constructor; here all of them read the one switch.
  Object.defineProperty(proto, '_lightFalloff', { configurable: true, get: () => mode, set: () => {} });
  (window as unknown as { __lampFade: unknown }).__lampFade = (scene: Scene, on: boolean) => {
    mode = on ? EVEN : 0;
    for (const m of scene.materials) m.markAsDirty(Constants.MATERIAL_LightDirtyFlag);
    return scene.materials.filter((m) => m instanceof PBRBaseMaterial).length;
  };
}
