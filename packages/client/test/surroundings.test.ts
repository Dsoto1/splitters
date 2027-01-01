/**
 * What a gun outdoors echoes off (audio/surroundings.ts; docs/AUDIO.md "Gunfire from afar"): a street's house fronts,
 * hills in the map or round it, or nothing.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { EffectsWorld, buildMapGeometry, environmentShapes, initPhysics, loadMap, mapTerrainMesh, resolveBackdrop, type Vec3 } from '@tiletrigger/shared';
import type { LevelRay } from '../src/audio/roomEcho.ts';
import { OUTSIDE, Surroundings, hillyScenery, probeOutside } from '../src/audio/surroundings.ts';

type Box = { x: [number, number]; y: [number, number]; z: [number, number] };
/** Rays into boxes (house fronts, crates) and, beyond `ground.from` metres in the ways it takes, rising ground. */
const level = (boxes: Box[], ground?: { from: number; ways: number }): LevelRay & { rays: number } => {
  const cast = Object.assign(
    (from: Vec3, dir: Vec3, max: number) => {
      cast.rays++;
      let best = Infinity;
      for (const b of boxes) {
        let a = 0;
        let z = Infinity;
        for (const k of ['x', 'y', 'z'] as const) {
          if (Math.abs(dir[k]) < 1e-9) {
            if (from[k] < b[k][0] || from[k] > b[k][1]) a = Infinity;
            continue;
          }
          const t = [(b[k][0] - from[k]) / dir[k], (b[k][1] - from[k]) / dir[k]].sort((p, q) => p - q);
          a = Math.max(a, t[0]!);
          z = Math.min(z, t[1]!);
        }
        if (a <= z && a < best) best = a;
      }
      if (best <= max) return { dist: best, box: {} };
      const way = Math.round((Math.atan2(dir.z, dir.x) / (Math.PI / 4) + 8) % 8);
      return ground && dir.y > 0 && way < ground.ways && ground.from <= max ? { dist: ground.from } : null;
    },
    { rays: 0 },
  );
  return cast;
};
/** A row of house fronts `x` metres off, along z, `high` metres tall. */
const row = (x: number, high = 8): Box => ({ x: x > 0 ? [x, x + 8] : [x - 8, x], y: [0, high], z: [-80, 80] });
const GUN: Vec3 = { x: 0, y: 1.4, z: 0 };

describe('what a gun outdoors echoes off', () => {
  it('house fronts on both sides make a street; one front, or a fence on both sides, does not', () => {
    expect(probeOutside(level([row(8), row(-8)]), GUN, false)).toBe('street');
    expect(probeOutside(level([row(20), row(-20)]), GUN, false)).toBe('street');
    expect(probeOutside(level([row(8)]), GUN, false)).toBe('open');
    expect(probeOutside(level([row(8, 2.4), row(-8, 2.4)]), GUN, false)).toBe('open');
    expect(probeOutside(level([row(70), row(-70)]), GUN, false)).toBe('open');
  });

  it('hillsides in the map, or hills round it, roll; a bank close by, or ground rising on one side only, does not', () => {
    expect(probeOutside(level([], { from: 60, ways: 4 }), GUN, false)).toBe('hills');
    expect(probeOutside(level([], { from: 12, ways: 8 }), GUN, false)).toBe('open');
    expect(probeOutside(level([], { from: 60, ways: 2 }), GUN, false)).toBe('open');
    expect(probeOutside(level([]), GUN, true)).toBe('hills');
    // A street in the hills is a street.
    expect(probeOutside(level([row(8), row(-8)]), GUN, true)).toBe('street');
    expect(['hills', 'mountains', 'peaks', 'mesas', 'volcano'].every((s) => hillyScenery(s as 'hills'))).toBe(true);
    expect(['none', 'forest', 'city', 'ocean', 'dunes'].some((s) => hillyScenery(s as 'none'))).toBe(false);
  });

  it('a place is probed once, one place at a time; a new map starts afresh', () => {
    const cast = level([row(8), row(-8)]);
    const s = new Surroundings(cast);
    expect(s.at(GUN, 1000)).toBe('street');
    const first = cast.rays;
    expect(first).toBeLessThanOrEqual(16);
    for (let i = 0; i < 100; i++) expect(s.at({ x: i / 40, y: 1.4, z: 0 }, 1000 + i)).toBe('street');
    expect(cast.rays).toBe(first);
    // Two new places at one moment: the second waits its turn, and is what the scenery says until then.
    expect(s.at({ x: 0, y: 1.4, z: 24 }, 2000)).toBe('street');
    expect(s.at({ x: 0, y: 1.4, z: 48 }, 2000)).toBe('open');
    expect(s.at({ x: 0, y: 1.4, z: 48 }, 2000 + OUTSIDE.every)).toBe('street');
    expect(s.probes).toBe(3);
    s.clear('mesas');
    expect(s.at({ x: 0, y: 1.4, z: 24 }, 3000)).toBe('street');
    expect(s.at({ x: 0, y: 1.4, z: 48 }, 3000)).toBe('hills');
  });
});

describe('on maps as played', () => {
  beforeAll(async () => initPhysics());
  const on = (id: string) => {
    const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(`${id} failed to load`);
    const world = new EffectsWorld(buildMapGeometry(r.map), mapTerrainMesh(r.map), environmentShapes(r.map));
    const hilly = hillyScenery(resolveBackdrop(r.map).scenery);
    return (x: number, y: number, z: number) => probeOutside((a, d, m) => world.raycast(a, d, m), { x, y, z }, hilly);
  };

  it("St. Jasper's: between two halls it slaps back, the drill field is open", () => {
    const at = on('st_johns');
    expect(at(4, 1.6, -44)).toBe('street');
    expect(at(-140, 1.6, 40)).toBe('open');
  });

  it("the Canyon rolls, by its own walls", () => {
    const at = on('canyon');
    expect(at(0, 1.6, 0)).toBe('hills');
  });
});
