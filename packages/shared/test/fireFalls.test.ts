import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, PROJECTILE_VISUALS, THROWABLE_DEFS, getWeapon, initPhysics, type ProjectileSpec } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';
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

  it('on its way it hurts nobody, passes people by and lights no oil; the burst itself is where and when it was', () => {
    const b = burst(FLARE, { x: 150, y: 14, z: 0 });
    b.place(b.tia, [150, 0]);
    b.tia.invulnerable = false;
    b.m.zones.push({ kind: 'oil', pos: { x: 153, y: 6, z: 0 }, radius: 3, owner: b.ann.slot, by: b.ann, side: b.ann.faction, endTick: b.match.tick + 6000, start: 0 } as unknown as FireZone);
    const full = b.tia.health;
    for (let i = 0; i < 90; i++) {
      b.run(1);
      expect(b.zones().map((z) => z.kind)).toEqual(['oil']);
      expect(b.tia.health).toBe(full);
    }
    // Then it is today's patch: it burns whoever stands in it, for Ann.
    b.run(60);
    expect(b.zones().some((z) => z.kind === 'fire')).toBe(true);
    expect(b.tia.health).toBeLessThan(full);
  });

  it('the floor counts where it gets to: a burst over a roof burns on the roof, off its edge or down a hole in it a floor below', () => {
    // A roof two levels up with a hole in its middle, over a wide ground floor.
    const tiles = [];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `g_${x}_${y}`, tile: 'core.platform', x, y, z: 0, rotation: 0 as const });
    for (let x = 1; x < 4; x++) for (let y = 1; y < 4; y++) if (x !== 2 || y !== 2) tiles.push({ id: `r_${x}_${y}`, tile: 'core.platform', x, y, z: 2, rotation: 0 as const });
    const match = new Match(makeMap(tiles, [[0, 0, 0]]), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, 1);
    const c = match.addHuman('Ann')!;
    const m = inner(match);
    const at = (tile: { x: number; y: number; z: number }) => (match as unknown as { physics: { raycastHit(o: object, d: object, n: number): { dist: number } | null } }).physics.raycastHit({ x: tile.x, y: 40, z: tile.z }, { x: 0, y: -1, z: 0 }, 100)!.dist;
    match.step();
    const mid = { x: 16, y: 0, z: 16 };
    const spots = [mid, { x: 8, y: 0, z: 16 }, { x: 0, y: 0, z: 16 }].map((q) => ({ ...q, floor: 40 - at(q) }));
    const roof = Math.max(...spots.map((q) => q.floor));
    expect(new Set(spots.map((q) => Math.round(q.floor))).size).toBe(2);
    for (const q of spots) {
      m.zones.length = 0;
      m.projectiles.push({ id: m.nextProjectileId++, owner: c.slot, by: c, side: null, spec: FLARE, weapon: 'core.flare_gun', pos: { x: q.x, y: roof + 6, z: q.z }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 1, age: 100 });
      match.step();
      if (q.floor === roof) expect(m.zones).toHaveLength(1);
      else expect(m.zones).toEqual([]);
      for (let i = 0; i < 200 && !m.zones.length; i++) match.step();
      expect(m.zones[0]!.pos.y).toBeCloseTo(q.floor, 1);
    }
  });

  it('somebody joining on its way sees it: it flies in the snapshot as a flare looks', () => {
    const b = burst(FLARE, { x: 60, y: 14, z: 0 });
    b.run(20);
    const pr = b.match.snapshot([]).pr!;
    expect(pr).toHaveLength(1);
    expect(pr[0]![4]).toBe(PROJECTILE_VISUALS.indexOf('flare'));
    expect(pr[0]![2]).toBeCloseTo(b.m.projectiles[0]!.pos.y, 2);
  });

  it('a rain of flares stays within the limit of patches', () => {
    const b = burst(FLARE, { x: 4, y: 14, z: 0 });
    for (let i = 0; i < 90; i++) b.m.projectiles.push({ ...b.m.projectiles[0]!, ember: undefined, spec: FLARE, id: b.m.nextProjectileId++, pos: { x: 6 + 2 * i, y: 14, z: 0 }, ticksLeft: 1 } as unknown as Shot);
    let most = 0;
    for (let i = 0; i < 200; i++) {
      b.run(1);
      most = Math.max(most, b.m.projectiles.filter((q) => q.ticksLeft > 0).length + b.zones().length);
    }
    expect(b.zones().length).toBeGreaterThan(20);
    expect(most).toBeLessThanOrEqual(48);
  });

  it('a blast of air that throws grenades back leaves it alone: straight down, at its own pace', () => {
    const cone = Object.values(CORE_WEAPONS).find((w) => w.cone)!;
    const fall = (blown: boolean) => {
      const b = burst(FLARE, { x: 3, y: 9, z: 0 });
      b.run(40);
      if (blown) {
        b.ann.yaw = Math.PI / 2;
        b.ann.pitch = 0.9;
        (b.match as unknown as { fire(c: unknown, w: unknown, t: number): void }).fire(b.ann, cone, b.match.tick);
      }
      const ys: number[] = [];
      for (let i = 0; i < 200 && !b.zones().length; i++) {
        b.run(1);
        if (b.m.projectiles[0]) ys.push(b.m.projectiles[0].pos.y);
      }
      return { ys, at: b.zones()[0]!.pos };
    };
    expect(fall(true)).toEqual(fall(false));
  });

  it('stuck up a wall: as before, 9.5 m up its patch stays there, 5 m up it lies on the floor below', () => {
    const high = burst(FLARE, { x: 60, y: 9.5, z: 0 }, { stuck: true });
    expect(high.zones().map((z) => z.pos.y)).toEqual([9.5]);
    expect(high.m.projectiles).toEqual([]);
    const low = burst(FLARE, { x: 60, y: 5, z: 0 }, { stuck: true });
    expect(low.zones()[0]!.pos.y).toBeCloseTo(0, 1);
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
