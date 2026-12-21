/**
 * WX-SHELTER (docs/ancient-suns/AS-B6.md, gaps 1 and 2): under a roof the rain fades out of view and is heard on the
 * roof, quieter.
 * 1. Split screen: the weather kept one shelter for the scene, checked from whichever view came first, so with the
 *    first player in the open rain fell under the second player's roof, and with the first player under cover it
 *    faded out of the second player's view in the open. Each view now fades by its own eye's roof.
 * 2. Low draws no rain, and the roof check ran only with the rain's mesh, so under a roof the rain was heard as in
 *    the open. The check now runs whenever the weather has rain or snow.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { WEATHER_PRESETS, type Vec3 } from '@tiletrigger/shared';
import { WeatherVisuals } from '../src/weatherVisuals.ts';
import { WeatherAudio } from '../src/game/weatherAudio.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  vi.restoreAllMocks();
});

const RAIN = WEATHER_PRESETS.rain.weather;

/** Two seats' cameras 30 m apart; a roof over everything east of x = 0 (`roofEast`) or west of it. */
function couch(quality: 'high' | 'low', roofEast: boolean) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const west = new FreeCamera('camera', new Vector3(-15, 1.7, 0), scene);
  const east = new FreeCamera('camera2', new Vector3(15, 1.7, 0), scene);
  scene.activeCamera = west;
  const weather = new WeatherVisuals(scene, quality, (at: Vec3) => (roofEast ? at.x > 0 : at.x < 0));
  weather.set(RAIN, null, 0);
  let now = 1000;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
  /** `frames` frames of 1/30 s, each view placed in turn as split screen draws them; what each view drew. */
  const run = (frames: number, cams = [west, east]) => {
    const drawn = new Map<FreeCamera, boolean>();
    for (let i = 0; i < frames; i++) {
      now += 1000 / 30;
      for (const cam of cams) {
        scene.activeCamera = cam;
        weather.placeForView();
        const fall = (weather as unknown as { fall: Mesh | null }).fall;
        drawn.set(cam, !!fall?.isVisible);
      }
    }
    return drawn;
  };
  return { scene, west, east, weather, run };
}

describe('the weather under a roof, per view (split screen)', () => {
  for (const roofEast of [true, false]) {
    const order = roofEast ? 'the first player in the open, the second under a roof' : 'the first player under a roof, the second in the open';
    it(`${order}: rain falls in the open view only`, () => {
      const { west, east, run } = couch('high', roofEast);
      const drawn = run(60);
      const covered = roofEast ? east : west;
      const open = roofEast ? west : east;
      expect(drawn.get(open)).toBe(true);
      expect(drawn.get(covered)).toBe(false);
    });
  }

  it('one player: the fall fades under a roof and comes back in the open, as before', () => {
    const { west, weather, run } = couch('high', false);
    expect(run(60, [west]).get(west)).toBe(false);
    expect(weather.stats.shelter).toBeGreaterThan(0.95);
  });
});

describe('the weather under a roof on Low (no rain drawn)', () => {
  it('the shelter is still checked, so the rain is heard on the roof, quieter', () => {
    const { west, weather, run } = couch('low', false);
    run(60, [west]);
    expect(weather.stats.particles).toBe(0);
    expect(weather.stats.shelter).toBeGreaterThan(0.95);
    const heard = WeatherAudio.levels(RAIN, weather.stats.shelter);
    expect(heard.rain).toBeCloseTo(RAIN.amount * 0.4, 2);
  });

  it('in the open on Low the rain is heard in full', () => {
    const { east, weather, run } = couch('low', false);
    run(60, [east]);
    expect(weather.stats.shelter).toBe(0);
    expect(WeatherAudio.levels(RAIN, weather.stats.shelter).rain).toBeCloseTo(RAIN.amount, 5);
  });
});
