import { beforeAll, describe, expect, it } from 'vitest';
import { THROWABLE_DEFS, getWeapon, initPhysics, type ProjectileSpec } from '../src/index.ts';
import { initNavigation } from '../src/match.ts';
import { inner, squads, type FireZone, type Shot } from './bt04pScene.ts';

/**
 * Fire from a loose burst high in the air falls to the floor below and is seen falling; a flare stuck up a wall keeps its
 * patch there (owner, 2026-12-29: "Let the fire fall"; docs/perf/2026-12-28-fire-in-air). Before, a patch from more than
 * 7.7 m up hung in the air.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const FLARE = getWeapon('core.flare_gun').projectile!;
const OIL_FLARE = getWeapon('core.oil_slicker').alt!.projectile!;
const MOLOTOV = THROWABLE_DEFS.incendiary.projectile;
const SMOKE = THROWABLE_DEFS.smoke.projectile;

/** `spec` goes off at `at` on the next tick; `run(n)` steps on. */
function burst(spec: ProjectileSpec, at: { x: number; y: number; z: number }, more: Partial<Shot> = {}) {
  const s = squads();
  const m = inner(s.match);
  m.projectiles.push({ id: m.nextProjectileId++, owner: s.ann.slot, by: s.ann, side: s.ann.faction, spec, weapon: 'core.flare_gun', pos: { ...at }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1, age: 100, ...more });
  s.run(1);
  const zones = (): FireZone[] => m.zones;
  return { ...s, m, zones };
}

describe('fire from a burst in the air', () => {
  it.each([
    ['flare gun', FLARE, 14],
    ['oil slicker flare', OIL_FLARE, 30],
    ['incendiary', MOLOTOV, 12],
  ] as const)('%s: falls from high up, takes its time and burns on the floor under it', (_, spec, high) => {
    const b = burst(spec, { x: 60, y: high, z: 0 });
    expect(b.zones()).toEqual([]);
    expect(b.m.projectiles).toHaveLength(1);
    let ticks = 0;
    let last: number = high;
    while (!b.zones().length && ticks < 600) {
      const y = b.m.projectiles[0]?.pos.y ?? 0;
      expect(y).toBeLessThanOrEqual(last);
      last = y;
      b.run(1);
      ticks++;
    }
    // As long as such a thing takes to fall, within a tenth.
    expect(ticks / 60 / Math.sqrt((2 * high) / spec.gravity)).toBeCloseTo(1, 1);
    expect(b.zones()).toHaveLength(1);
    const z = b.zones()[0]!;
    expect({ kind: z.kind, radius: z.radius, by: z.by, side: z.side }).toEqual({ kind: 'fire', radius: spec.zone!.radius, by: b.ann, side: b.ann.faction });
    expect([z.pos.x, z.pos.z]).toEqual([60, 0]);
    expect(z.pos.y).toBeCloseTo(0, 1);
    expect(z.endTick - b.match.tick).toBeCloseTo(spec.zone!.seconds * 60, -1);
    expect(b.m.projectiles).toEqual([]);
  });

  it('low enough, it lies on the floor at once, as before', () => {
    const b = burst(FLARE, { x: 60, y: 7.5, z: 0 });
    expect(b.zones()).toHaveLength(1);
    expect(b.zones()[0]!.pos.y).toBeCloseTo(0, 1);
    expect(b.m.projectiles).toEqual([]);
  });

  it('stuck high up a wall or to a player, its patch stays where it is', () => {
    const wall = burst(FLARE, { x: 60, y: 14, z: 0 }, { stuck: true });
    expect(wall.zones().map((z) => z.pos.y)).toEqual([14]);
    expect(wall.m.projectiles).toEqual([]);
  });

  it('over a void it burns out: no patch, nothing left flying', () => {
    const b = burst(FLARE, { x: -60, y: 14, z: 0 });
    b.run(700);
    expect(b.zones()).toEqual([]);
    expect(b.m.projectiles).toEqual([]);
  });

  it('smoke stays where it burst, as before', () => {
    const b = burst(SMOKE, { x: 60, y: 14, z: 0 });
    expect(b.zones().map((z) => z.kind)).toEqual(['smoke']);
    expect(b.zones()[0]!.pos.y).toBeCloseTo(14, 1);
  });
});
