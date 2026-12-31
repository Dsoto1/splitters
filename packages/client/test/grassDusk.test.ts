import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { SKY_IDS, sunAt } from '@tiletrigger/shared';
import { describe, expect, it } from 'vitest';
import { LIGHT_BALANCE } from '../src/backdrop.ts';
import { ENV_TIERS, EnvMaterials, grassLight, PLANT_LIGHT } from '../src/environment/envMaterials.ts';

/**
 * How bright the tufts were beside their lawn (the same pixels with and without them, 0 to 255, two views each) at a share of the light of
 * 2, 1.6, 1.3, 1.1, 1 and 0.8: measured in the game on Low, where they stood out most, 31 December 2026 (docs/LOOK.md, "Grass at dusk").
 */
const SHARES = [2, 1.6, 1.3, 1.1, 1, 0.8];
const MEASURED: { map: string; noon: number; dusk: number[]; night: number[] }[] = [
  { map: "St. Jasper's, one way", noon: 1.32, dusk: [2.18, 1.93, 1.71, 1.57, 1.49, 1.34], night: [1.62, 1.45, 1.33, 1.23, 1.18, 1.08] },
  { map: "St. Jasper's, the other", noon: 1.44, dusk: [2.57, 2.25, 2, 1.83, 1.74, 1.58], night: [1.8, 1.58, 1.42, 1.3, 1.24, 1.12] },
  { map: 'The Spillway, one way', noon: 2.13, dusk: [3.76, 3.21, 2.77, 2.46, 2.31, 1.98], night: [2.71, 2.34, 2.04, 1.83, 1.72, 1.5] },
  { map: 'The Spillway, the other', noon: 2.13, dusk: [3.93, 3.35, 2.9, 2.58, 2.42, 2.1], night: [2.8, 2.43, 2.12, 1.91, 1.8, 1.58] },
];
const at = (ratios: number[], share: number): number => {
  const i = Math.max(1, SHARES.findIndex((s) => s <= share + 1e-9));
  const t = (SHARES[i - 1]! - share) / (SHARES[i - 1]! - SHARES[i]!);
  return ratios[i - 1]! + (ratios[i]! - ratios[i - 1]!) * t;
};
const shareAt = (hours: number, sky = 'clear'): number => {
  const { sky: look, direction } = sunAt(hours, sky);
  return grassLight(look.light.hemi * LIGHT_BALANCE.hemi, look.light.sun * LIGHT_BALANCE.sun, -direction[1]);
};

describe('grass at dusk', () => {
  it('stands out from its lawn at dusk and at night no more than at noon, and never darker than it', () => {
    for (const { map, noon, dusk, night } of MEASURED)
      for (const [when, ratio] of [['dusk', at(dusk, shareAt(19))], ['night', at(night, shareAt(23))]] as const) {
        expect(ratio, `${map}, ${when}`).toBeLessThan(noon * 1.15);
        expect(ratio, `${map}, ${when}`).toBeGreaterThan(1);
      }
  });

  it('keeps its whole light by day, as every other plant', () => {
    for (const sky of ['clear', 'cloudy', 'plain']) for (let h = 10; h <= 14; h += 0.25) expect(shareAt(h, sky), `${sky} ${h}`).toBe(PLANT_LIGHT);
  });

  it('goes with the hour with no step in it, under every sky', () => {
    for (const sky of SKY_IDS) {
      let last = shareAt(0, sky);
      // (A minute of the map's clock is a second in a day of 24 minutes, the shortest usual one.)
      for (let minute = 1; minute <= 24 * 60; minute++) {
        const now = shareAt(minute / 60, sky);
        expect(Math.abs(now - last), `${sky} ${minute}`).toBeLessThan(0.04);
        expect(now).toBeGreaterThanOrEqual(0.8);
        last = now;
      }
    }
  });

  it('is what the grass takes, near and on the ground, on every setting; leaves and bark keep theirs', () => {
    for (const tier of ['low', 'medium', 'high']) {
      const scene = new Scene(new NullEngine());
      const sun = new DirectionalLight('sun', new Vector3(0.99, -0.12, 0.04), scene);
      const sky = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene);
      const all = new EnvMaterials(scene, ENV_TIERS[tier]!);
      const grass = [all.get('env.grass'), all.get('env.grass', null, 2), all.get('env.grass', null, 0, true)];
      const others = [all.get('env.leaf'), all.get('env.bark'), all.get('env.impostor.oak')];
      const frame = (hemi: number, light: number, up: number) => {
        sky.intensity = hemi;
        sun.intensity = light;
        sun.direction = new Vector3(Math.sqrt(1 - up * up), -up, 0);
        scene.onBeforeRenderObservable.notifyObservers(scene);
      };
      frame(0.52, 0.56, 0.12);
      for (const m of grass) {
        expect(m.directIntensity, m.name).toBeCloseTo(0.8, 1);
        expect(m.directIntensity * m.specularIntensity, m.name).toBeCloseTo(1, 9);
      }
      frame(0.68, 1.2, 0.88);
      for (const m of [...grass, ...others]) expect(m.directIntensity, m.name).toBe(PLANT_LIGHT);
      frame(0.48, 0.48, 0.62);
      for (const m of grass) expect(m.directIntensity, m.name).toBeCloseTo(1.3, 1);
      for (const m of others) expect(m.directIntensity, m.name).toBe(PLANT_LIGHT);
    }
  });
});
