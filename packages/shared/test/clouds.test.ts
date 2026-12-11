import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CLOUD_EDGE,
  CLOUD_EDGE_CALM,
  CLOUD_SHADOW,
  CLOUD_SHADOW_CALM,
  CLOUD_SKY_SHADOW,
  CLOUD_SKY_SHADOW_CALM,
  CLOUD_TEXTURE_SIZE,
  CLOUD_TILE_M,
  CLOUD_HEIGHT_M,
  CLOUD_SUN_SLIDE,
  CLOUD_SUN_SLIDE_CALM,
  cloudAmount,
  cloudShadowFade,
  cloudSunSlant,
  followSunOffset,
  sunAt,
  cloudCover,
  cloudDrift,
  cloudLabel,
  cloudNoise,
  cloudShade,
  cloudThreshold,
  sampleCloudNoise,
  CLEAR_WEATHER,
  MAP_FORMAT_VERSION,
  WEATHER_PRESETS,
  applyCommand,
  withClouds,
  loadMap,
  mapWeather,
  migrateMapDocument,
  serializeMap,
  setWeatherCommand,
} from '../src/index.ts';

const noise = cloudNoise();

describe('cloud noise', () => {
  it('is the same every time, fills 0-255 and tiles both ways', () => {
    expect(noise.length).toBe(CLOUD_TEXTURE_SIZE * CLOUD_TEXTURE_SIZE);
    expect(cloudNoise()).toEqual(noise);
    expect(Math.min(...noise)).toBe(0);
    expect(Math.max(...noise)).toBe(255);
    const n = CLOUD_TEXTURE_SIZE;
    // Across the seam the step is no larger than between neighbours inside.
    let inner = 0;
    let seam = 0;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n - 1; x++) inner = Math.max(inner, Math.abs(noise[y * n + x + 1]! - noise[y * n + x]!));
      seam = Math.max(seam, Math.abs(noise[y * n]! - noise[y * n + n - 1]!), Math.abs(noise[y]! - noise[(n - 1) * n + y]!));
    }
    expect(seam).toBeLessThanOrEqual(inner);
    expect(sampleCloudNoise(noise, 0.3, 0.7)).toBeCloseTo(sampleCloudNoise(noise, 1.3, -0.3), 6);
  });
});

describe('cloud amount', () => {
  it('is the map’s own when set, else follows the weather', () => {
    expect(cloudAmount({ ...CLEAR_WEATHER, clouds: 0 })).toBe(0);
    expect(cloudAmount({ ...CLEAR_WEATHER, clouds: 1.4 })).toBe(1);
    expect(cloudAmount({ ...WEATHER_PRESETS.storm.weather, clouds: 0.2 })).toBe(0.2);
    const clear = cloudAmount(CLEAR_WEATHER);
    const rain = cloudAmount(WEATHER_PRESETS.rain.weather);
    const storm = cloudAmount(WEATHER_PRESETS.storm.weather);
    const fog = cloudAmount(WEATHER_PRESETS.fog.weather);
    expect(clear).toBeGreaterThan(0);
    expect(clear).toBeLessThan(0.5);
    expect(fog).toBeGreaterThan(clear);
    expect(rain).toBeGreaterThan(fog);
    expect(storm).toBeGreaterThan(rain);
    expect(storm).toBeLessThanOrEqual(1);
    expect(cloudLabel(0)).toBe('Clear');
    expect(cloudLabel(1)).toBe('Overcast');
  });

  it('covers that share of the sky', () => {
    const drift = cloudDrift(0, 0);
    for (const amount of [0, 0.25, 0.5, 0.8, 1]) {
      const p = { threshold: cloudThreshold(noise, amount), edge: CLOUD_EDGE, drift };
      let covered = 0;
      let samples = 0;
      for (let z = 0; z < CLOUD_TILE_M; z += 37) for (let x = 0; x < CLOUD_TILE_M; x += 41, samples++) covered += cloudCover(noise, x, z, p);
      expect(covered / samples).toBeCloseTo(amount, 1);
    }
  });
});

describe('cloud shadows', () => {
  const sun: [number, number, number] = [-0.4, 0.8, 0.45];
  const thresholds = new Map<number, number>();
  const threshold = (amount: number) => thresholds.get(amount) ?? thresholds.set(amount, cloudThreshold(noise, amount)).get(amount)!;
  const params = (amount: number, seconds: number, wind: number, calm = false) => ({
    threshold: threshold(amount),
    edge: calm ? CLOUD_EDGE_CALM : CLOUD_EDGE,
    strength: calm ? CLOUD_SHADOW_CALM : CLOUD_SHADOW,
    drift: cloudDrift(seconds, wind),
    toSun: sun,
  });

  it('darken only the sun’s light, between 1 and 1 − strength; none when clear', () => {
    let lo = 1;
    let hi = 0;
    for (let x = 0; x < 3000; x += 13) {
      const s = cloudShade(noise, { x, y: 2, z: x * 0.7 }, params(0.5, 0, 0));
      lo = Math.min(lo, s);
      hi = Math.max(hi, s);
    }
    expect(lo).toBeGreaterThanOrEqual(1 - CLOUD_SHADOW - 1e-9);
    expect(lo).toBeLessThan(0.6);
    expect(hi).toBe(1);
    expect(cloudShade(noise, { x: 5, y: 0, z: 9 }, params(0, 0, 0))).toBe(1);
    expect(cloudShade(noise, { x: 5, y: 0, z: 9 }, params(1, 0, 0))).toBeCloseTo(1 - CLOUD_SHADOW, 6);
    expect(cloudShade(noise, { x: 5, y: 0, z: 9 }, { ...params(1, 0, 0), strength: 0 })).toBe(1);
  });

  it('shade is clearly dark yet never near black: under a full cloud the sun drops to 5 % and the sky keeps 65 % (20 % and 75 % with Reduce flashing)', () => {
    // Darker than before the owner's "make cloud shadows darker" (2026-12-07: sun 0.8 / calm 0.65, the sky untouched).
    expect(CLOUD_SHADOW).toBeGreaterThanOrEqual(0.9);
    expect(CLOUD_SHADOW).toBeLessThanOrEqual(1);
    expect(CLOUD_SHADOW_CALM).toBeLessThan(CLOUD_SHADOW);
    expect(CLOUD_SKY_SHADOW_CALM).toBeLessThan(CLOUD_SKY_SHADOW);
    // The sky's light stays the larger part in the shade: shaded ground is never near black.
    expect(1 - CLOUD_SKY_SHADOW).toBeGreaterThanOrEqual(0.6);
    const full = { ...params(1, 0, 0), strength: CLOUD_SKY_SHADOW };
    expect(cloudShade(noise, { x: 5, y: 0, z: 9 }, full)).toBeCloseTo(1 - CLOUD_SKY_SHADOW, 6);
    expect(cloudShade(noise, { x: 5, y: 0, z: 9 }, { ...params(0, 0, 0), strength: CLOUD_SKY_SHADOW })).toBe(1);
  });

  it('a wall and the ground at its foot under the same cloud agree (the layer seen along the sun)', () => {
    const p = params(0.5, 0, 0);
    // A point 10 m up and the point on the ground 10 m further from the sun see the same piece of cloud.
    const up = { x: 100, y: 10, z: 50 };
    const k = 10 / sun[1];
    const ground = { x: up.x - sun[0] * k, y: 0, z: up.z - sun[2] * k };
    expect(cloudShade(noise, up, p)).toBeCloseTo(cloudShade(noise, ground, p), 6);
  });

  it('slide with the wind, slowly: a point’s light changes by under a fifth a second in a gale (a tenth with Reduce flashing)', () => {
    for (const calm of [false, true]) {
      let worst = 0;
      let moved = 0;
      for (let i = 0; i < 1500; i++) {
        const at = { x: i * 31.7, y: 0, z: i * 17.3 };
        const a = cloudShade(noise, at, params(0.5, 100, 1, calm));
        const b = cloudShade(noise, at, params(0.5, 101, 1, calm));
        const c = cloudShade(noise, at, params(0.5, 160, 1, calm));
        worst = Math.max(worst, Math.abs(b - a));
        if (Math.abs(c - a) > 0.05) moved++;
      }
      expect(worst).toBeLessThan(calm ? 0.12 : 0.22);
      // Over a minute the shadows have moved on at many points.
      expect(moved).toBeGreaterThan(150);
    }
  });

  it('under the day cycle the sun moving slides them no faster than the wind does, on the ground and on a 40 m wall or hilltop (owner, 2026-12-10: "flickers")', () => {
    // A 24-minute day at 30 frames a second. The shade picture's offset follows the sun at most CLOUD_SUN_SLIDE m/s;
    // a point h metres up also slides by the slant's change times h (the materials read the light's own direction).
    for (const calm of [false, true]) {
      const fps = 30;
      const hoursPerFrame = 24 / (24 * 60 * fps);
      let off: [number, number] | null = null;
      let slant: [number, number] | null = null;
      let worstPicture = 0;
      let worstWall = 0;
      let exact = 0;
      for (let f = 0; f < 24 * 60 * fps; f++) {
        const d = sunAt(6 + f * hoursPerFrame, 'clear').direction;
        const s = cloudSunSlant([-d[0], -d[1], -d[2]]);
        const target: [number, number] = [(s[0] * CLOUD_HEIGHT_M) / CLOUD_TILE_M, (s[1] * CLOUD_HEIGHT_M) / CLOUD_TILE_M];
        const next = followSunOffset(off, target, (calm ? CLOUD_SUN_SLIDE_CALM : CLOUD_SUN_SLIDE) / fps / CLOUD_TILE_M);
        if (off && slant) {
          const wrap = (v: number) => v - Math.round(v);
          worstPicture = Math.max(worstPicture, Math.hypot(wrap(next[0] - off[0]), wrap(next[1] - off[1])) * CLOUD_TILE_M * fps);
          worstWall = Math.max(worstWall, Math.hypot(s[0] - slant[0], s[1] - slant[1]) * 40 * fps);
          // What following the sun exactly did (before the fix): the picture slid with the whole slant times the layer's 1,000 m.
          exact = Math.max(exact, Math.hypot(s[0] - slant[0], s[1] - slant[1]) * CLOUD_HEIGHT_M * fps);
        }
        off = next;
        slant = s;
      }
      expect(worstPicture).toBeLessThanOrEqual((calm ? CLOUD_SUN_SLIDE_CALM : CLOUD_SUN_SLIDE) + 1e-6);
      // Within the cloud drift's own 1-5 m/s (2.3 at worst, with the sun under 17°, where cloudShadowFade leaves them
      // faint; with the old clamp, 0.12, some 10 m/s).
      expect(worstWall).toBeLessThan(2.5);
      expect(exact).toBeGreaterThan(20);
    }
  });

  it('follow the sun the short way round the repeat, at most a step a frame; snap at the start', () => {
    expect(followSunOffset(null, [3.25, -0.5], 0.01)).toEqual([0.25, 0.5]);
    const [x, z] = followSunOffset([0.95, 0.5], [0.05, 0.5], 0.02);
    expect(x).toBeCloseTo(0.97, 9);
    expect(z).toBeCloseTo(0.5, 9);
    expect(followSunOffset([0.2, 0.2], [0.205, 0.2], 0.02)).toEqual([0.205, 0.2]);
  });

  it('fade at night and with a low sun, full on a clear day', () => {
    expect(cloudShadowFade(0.88, 1.2)).toBeCloseTo(1, 6);
    expect(cloudShadowFade(0.6, 1.04)).toBeCloseTo(1, 6);
    // Under the moon (0.48, as the day cycle sets it) and at sunrise: faint.
    expect(cloudShadowFade(0.64, 0.48)).toBeLessThan(0.3);
    expect(cloudShadowFade(0.1, 0.86)).toBeLessThan(0.3);
    for (let y = 0; y <= 1; y += 0.05) for (let i = 0; i <= 1.5; i += 0.05) {
      const f = cloudShadowFade(y, i);
      expect(f).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(f).toBeLessThanOrEqual(1 + 1e-9);
    }
  });

  it('drift wraps to one repeat and is still at time 0', () => {
    expect(cloudDrift(0, 0.5).slice(0, 2)).toEqual([0, 0]);
    for (const v of cloudDrift(1e6, 1)) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe('the map’s clouds (format v64)', () => {
  it('a v63 map migrates as it is; clouds save, load and are kept by MapMaker’s weather command', () => {
    // v64 is the clouds' step; later formats (v65 2b, v66 2c) carry it on.
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(64);
    const v63 = { ...JSON.parse(readFileSync(new URL('./fixtures/iron_compound_v26.json', import.meta.url), 'utf8')), formatVersion: 63 };
    const { doc, fromVersion } = migrateMapDocument(structuredClone(v63));
    expect(fromVersion).toBe(63);
    expect(doc).toEqual({ ...v63, formatVersion: MAP_FORMAT_VERSION });
    const loaded = loadMap(structuredClone(v63));
    expect(loaded.ok).toBe(true);
    if (!loaded.ok) return;
    expect(withClouds(CLEAR_WEATHER, { weather: { clouds: 0.4 } }).clouds).toBe(0.4);
    expect(withClouds(CLEAR_WEATHER, { weather: { clouds: 3 } }).clouds).toBe(1);
    expect(withClouds(CLEAR_WEATHER, { weather: { clouds: 0.4 } }, true)).toBe(CLEAR_WEATHER);
    expect('clouds' in withClouds(CLEAR_WEATHER, { weather: {} })).toBe(false);
    const base = loaded.map;
    const set = applyCommand(base, setWeatherCommand(base, { clouds: 0.85 }));
    expect(set.weather).toEqual({ ...CLEAR_WEATHER, clouds: 0.85 });
    expect(cloudAmount(withClouds(mapWeather(set), set))).toBe(0.85);
    // A wind change keeps the clouds.
    const windy = applyCommand(set, setWeatherCommand(set, { wind: 0.5 }));
    expect(windy.weather?.clouds).toBe(0.85);
    const back = loadMap(serializeMap(windy));
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.map.weather).toEqual(windy.weather);
    // A clear sky on purpose is kept (not the default few clouds).
    const clear = applyCommand(base, setWeatherCommand(base, { clouds: 0 }));
    expect(clear.weather?.clouds).toBe(0);
    expect(cloudAmount(withClouds(mapWeather(clear), clear))).toBe(0);
    // Out of range is refused by the schema.
    expect(loadMap({ ...(JSON.parse(serializeMap(base)) as object), weather: { ...CLEAR_WEATHER, clouds: 2 } }).ok).toBe(false);
    // Back to the weather's own clouds.
    const auto = applyCommand(set, setWeatherCommand(set, { clouds: undefined }));
    expect(auto.weather?.clouds).toBeUndefined();
  });
});
