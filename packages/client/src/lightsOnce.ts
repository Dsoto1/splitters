import { Light } from '@babylonjs/core/Lights/light';
import type { Effect } from '@babylonjs/core/Materials/effect';
import type { Scene } from '@babylonjs/core/scene';

/**
 * A light's numbers handed to a shader once a pass (docs/perf/2026-12-31-page-parts; `?perfoff=lightsonce`). Without
 * uniform buffers (Babylon keeps them off on a Mac's Chrome) every mesh drawn hands its shader the sun, the shadow map's
 * squares and the lamps' tables again, a dozen and more numbers each looked up by a name put together for it, and our own
 * filter (glStateCache.ts) then drops nearly all of them as known: about a seventh of the page's time for drawing.
 *
 * So the second time the same shader asks for the same light in the same pass, nothing is done, as long as the light's
 * textures (its shadow map, the lamps' tables) still lie in their places: another shader may have put its own there. The
 * browser gets the same calls either way (the proof is in the page's notes). With uniform buffers Babylon does this itself.
 */

/** Textures a light puts in place, by the start of their names in the shader; its number follows. */
const TEXTURES = ['shadowTexture', 'depthTexture', 'lightDataTexture', 'tileMaskTexture', 'projectionLightTexture', 'iesLightTexture'] as const;

interface Handed {
  light: object;
  render: number;
  pass: number;
  camera: object | null;
  specular: boolean;
  shadows: boolean;
  /** The light's texture places in this shader and what lay there once it was handed over. */
  places: number[];
  lay: unknown[];
}

type Bind = (this: Light, index: number, scene: Scene, effect: Effect, useSpecular: boolean, receiveShadows?: boolean) => void;
interface Insides {
  _uniformBuffer: { useUbo: boolean };
}
interface EngineInsides {
  _boundTexturesCache: Record<number, unknown>;
  currentRenderPassId: number;
}

/** How often a light was asked for and how often it was already there (the page's notes, tests). */
export const lightsAsked = { all: 0, known: 0 };

/** Babylon's `_bindLight`, asked only when something it would hand over isn't there already. */
export function handedOnce(bind: Bind): Bind {
  const given = new WeakMap<object, (Handed | undefined)[]>();
  return function (this: Light, index, scene, effect, useSpecular, receiveShadows = true) {
    if ((this as unknown as Insides)._uniformBuffer.useUbo) return bind.call(this, index, scene, effect, useSpecular, receiveShadows);
    lightsAsked.all++;
    const engine = scene.getEngine() as unknown as EngineInsides;
    const lying = engine._boundTexturesCache;
    // (By its compiled program: one built anew after a lost graphics context knows nothing yet.)
    const program = effect.getPipelineContext() ?? effect;
    let slots = given.get(program);
    if (!slots) given.set(program, (slots = []));
    const had = slots[index];
    const render = scene.getRenderId();
    const pass = engine.currentRenderPassId;
    const camera = scene.activeCamera;
    // (`useSpecular` comes as a material's define: undefined for false.)
    const specular = !!useSpecular;
    if (had && had.light === this && had.render === render && had.pass === pass && had.camera === camera && had.specular === specular && had.shadows === receiveShadows) {
      let there = true;
      for (let i = 0; i < had.places.length; i++) if (lying[had.places[i]!] !== had.lay[i]) there = false;
      if (there) {
        lightsAsked.known++;
        return;
      }
    }
    bind.call(this, index, scene, effect, useSpecular, receiveShadows);
    const now = had ?? (slots[index] = { light: this, render, pass, camera, specular, shadows: receiveShadows, places: [], lay: [] });
    now.light = this;
    now.render = render;
    now.pass = pass;
    now.camera = camera;
    now.specular = specular;
    now.shadows = receiveShadows;
    if (!had) placesOf(effect, index, now.places);
    for (let i = 0; i < now.places.length; i++) now.lay[i] = lying[now.places[i]!];
  };
}

/** Where a shader keeps the textures of its light `index`. */
function placesOf(effect: Effect, index: number, into: number[]): void {
  const samplers = (effect as unknown as { _samplers: Record<string, number | undefined> })._samplers;
  for (const name of TEXTURES) {
    const at = samplers[name + index];
    if (at !== undefined) into.push(at);
  }
}

let installed = false;

export function lightsOnce(): void {
  if (installed) return;
  installed = true;
  const proto = Light.prototype as unknown as { _bindLight: Bind };
  // (`plain`: Babylon's own, for a comparison within one page.)
  proto._bindLight = Object.assign(handedOnce(proto._bindLight), { plain: proto._bindLight });
}
