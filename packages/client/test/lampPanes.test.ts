// The street lamps' glass (content/lampPanes.ts; CAMPUS-LAMPS): lit from dusk to dawn by the switch that lights the
// backdrop's windows and the outdoor lamps, black by day; one material for every lamp, whenever its file came.
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { AssetContainer } from '@babylonjs/core/assetContainer';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { applyLampPanes, nightSky, panesOf, setLampPanes } from '../src/content/lampPanes.ts';
import { atlasKind } from '../src/content/models.ts';
import { kitOneKind } from '../src/game/kitOne.ts';
import { DayCycleView, SWITCH_SECONDS, type DayCycleParts } from '../src/game/dayCycleView.ts';
import { newMapDocument, SKIES } from '@tiletrigger/shared';

const LIGHT = '#ffd7a1';
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

/** A kit model's file as it comes in: its one material, named after its surface, with a lamp's light in its notes or none. */
function file(s: Scene, panes: string | null = LIGHT): { container: AssetContainer; mat: PBRMaterial } {
  const container = new AssetContainer(s);
  const mat = new PBRMaterial('kit_painted_metal', s);
  mat.albedoColor = Color3.White();
  mat.roughness = 0.5;
  mat.metallic = 0.12;
  mat.metadata = { gltf: { extras: { surface: 'painted_metal', ...(panes ? { panes } : {}) } } };
  container.materials.push(mat);
  return { container, mat };
}
const glow = (m: PBRMaterial) => [m.emissiveColor.r, m.emissiveColor.g, m.emissiveColor.b];
const full = (() => {
  const c = Color3.FromHexString(LIGHT).toLinearSpace();
  return [c.r, c.g, c.b];
})();
const near = (a: number[], b: number[]) => a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, 6));

describe("the street lamps' glass", () => {
  it('is dark by day, takes the light the switch gives it, and goes dark again', () => {
    const s = scene();
    const { container, mat } = file(s);
    applyLampPanes(container, s);
    near(glow(mat), [0, 0, 0]);
    expect(mat.emissiveTexture?.gammaSpace).toBe(false);
    expect(mat.emissiveTexture?.coordinatesIndex).toBe(0);
    setLampPanes(s, 0.5);
    near(glow(mat), full.map((x) => x / 2));
    setLampPanes(s, 1);
    near(glow(mat), full);
    setLampPanes(s, 0);
    near(glow(mat), [0, 0, 0]);
  });

  it('leaves every other piece alone', () => {
    const s = scene();
    const { container, mat } = file(s, null);
    applyLampPanes(container, s);
    setLampPanes(s, 1);
    expect(panesOf(mat)).toBeNull();
    expect(mat.emissiveTexture).toBeFalsy();
    near(glow(mat), [0, 0, 0]);
  });

  it('is as lit as the others when its file comes at night, and draws in their material', () => {
    const s = scene();
    const day = file(s);
    applyLampPanes(day.container, s);
    const kind = atlasKind(day.mat);
    expect(kind).not.toBeNull();
    setLampPanes(s, 1);
    const night = file(s);
    applyLampPanes(night.container, s);
    near(glow(night.mat), full);
    // One kind, so one material and one draw for all of them: the glow of the moment doesn't make a second.
    expect(atlasKind(night.mat)).toBe(kind);
    expect(night.mat.emissiveTexture).toBe(day.mat.emissiveTexture);
    // Not the kind of a plain iron piece, which has no glass to light; and on Low not the furniture's one material.
    expect(atlasKind(file(s, null).mat)).not.toBe(kind);
    expect(kitOneKind(day.mat)).toBeNull();
  });

  it('is lit though its material was frozen as a still one, and forgets a lamp whose file went', () => {
    const s = scene();
    const { container, mat } = file(s);
    applyLampPanes(container, s);
    const box = CreateBox('static_lamp', { size: 1 }, s);
    box.material = mat;
    mat.freeze();
    setLampPanes(s, 1);
    expect(mat.isFrozen, 'a frozen material would keep the glow it was frozen with').toBe(false);
    near(glow(mat), full);
    mat.freeze();
    // The same level again: nothing to do, and it stays frozen.
    setLampPanes(s, 1);
    expect(mat.isFrozen).toBe(true);
    mat.dispose();
    setLampPanes(s, 0);
    near(glow(mat), full);
  });

  it('comes on at dusk over seconds, never all at once, and stays steady after', () => {
    const s = scene();
    const { container, mat } = file(s);
    applyLampPanes(container, s);
    const parts: DayCycleParts = { scene: s, setTime: () => null, relight: () => {}, sunTurned: () => {}, setGlow: (k) => setLampPanes(s, k), calm: () => true, smooth: true };
    // An hour a minute (24 minutes a day), from an hour before the lights come on (18:22).
    const cycle = new DayCycleView(parts, 17.4, 24, newMapDocument('x'));
    const seen: number[] = [];
    for (let t = 0; t <= 90; t += 0.1) {
      cycle.update(t, 1000 + t * 1000);
      seen.push(mat.emissiveColor.r / full[0]!);
    }
    expect(seen[0]).toBe(0);
    expect(seen.at(-1)).toBeCloseTo(1, 6);
    const steps = seen.slice(1).map((x, i) => x - seen[i]!);
    // Only ever up, and in no step by more than its share of the switch's seconds.
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...steps)).toBeLessThanOrEqual(0.1 / SWITCH_SECONDS + 1e-6);
    expect(new Set(seen.slice(-100).map((x) => x.toFixed(6))).size).toBe(1);
  });

  it('is lit under the skies whose cities have lit windows, when the time stands still', () => {
    const lit = [...SKIES.values()].filter((x) => nightSky(x)).map((x) => x.id).sort();
    expect(lit).toEqual(['dusk', 'night', 'space']);
    expect(nightSky(null)).toBe(false);
  });
});
