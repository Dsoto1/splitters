import { describe, expect, it } from 'vitest';
import { CHEM, ChemBursts, alreadyStuck, burstProbes, chemKindOf, cloudSwell, type ChemHost } from '../src/game/chemBurst.ts';
import { explosionFor, splashFor } from '../src/game/fxMap.ts';
import { SPLATS } from '../src/game/splatDecals.ts';
import { CORE_WEAPONS, splashSpecOf } from '@tiletrigger/shared';

type V3 = { x: number; y: number; z: number };

/** Flat ground at y 0 and, if `wallAt`, a wall across x = wallAt facing -x. */
function host(wallAt: number | null) {
  const calls = { splats: [] as { look: string; at: V3; normal: V3; size: number; optional: boolean }[], flung: [] as { look: string; color: string; n: number }[], gas: [] as { key: string; radius: number; color: string; speed: number }[] };
  const h: ChemHost = {
    raycast(from, dir, max) {
      if (dir.y < -0.5) return from.y >= 0 && from.y <= max ? { dist: from.y, normal: { x: 0, y: 1, z: 0 } } : null;
      if (wallAt !== null && dir.x > 0.01) {
        const d = (wallAt - from.x) / dir.x;
        if (d >= 0 && d <= max) return { dist: d, normal: { x: -1, y: 0, z: 0 } };
      }
      return null;
    },
    splat: (look, at, normal, size, _from, optional) => (calls.splats.push({ look, at, normal, size, optional }), calls.splats.length),
    fling: (_at, color, look, n) => (calls.flung.push({ look, color, n }), n),
    gas: (key, o) => void calls.gas.push({ key, radius: o.radius, color: o.color, speed: o.speed }),
  };
  return { h, calls };
}

describe('goo and acid bursts', () => {
  it('goo and acid are their own burst; other lobbers are not', () => {
    expect(chemKindOf(CORE_WEAPONS['core.goo_gun']!.projectile!.visual)).toBe('goo');
    expect(chemKindOf(CORE_WEAPONS['core.bubble_blaster']!.projectile!.visual)).toBe('acid');
    expect(chemKindOf('grenade')).toBeNull();
    expect(chemKindOf(undefined)).toBeNull();
  });

  it('never the orange explosion: their splashes and explosions are the poison pack', () => {
    const lookup = (id: string) => CORE_WEAPONS[id];
    for (const id of ['core.goo_gun', 'core.bubble_blaster']) {
      const r = CORE_WEAPONS[id]!.projectile!.splashRadius;
      expect(splashSpecOf(id, r, lookup)).not.toBeNull();
      expect(splashFor(id, r, lookup).pack).toBe('poison_fx');
      expect(explosionFor(id, null, lookup).pack).toBe('poison_fx');
    }
  });

  it('goo splats pink on the surface it struck and sticks round it', () => {
    const { h, calls } = host(0.5);
    const b = new ChemBursts(h);
    // Struck the wall at chest height, the ground 1.1 m below.
    b.burst('goo', { x: 0, y: 1.1, z: 0 }, CORE_WEAPONS['core.goo_gun']!.projectile!.splashRadius);
    expect(calls.splats.length).toBeGreaterThanOrEqual(2);
    expect(calls.splats.every((s) => s.look === 'goo')).toBe(true);
    // The nearest surface (the wall, 0.5 m off) takes the big splat, always laid; the rest are smaller and optional.
    const first = calls.splats[0]!;
    expect(first.normal.x).toBe(-1);
    expect(first.optional).toBe(false);
    expect(first.size).toBeGreaterThan(Math.max(...calls.splats.slice(1).map((s) => s.size)));
    expect(calls.splats.slice(1).every((s) => s.optional)).toBe(true);
    expect(calls.flung).toEqual([{ look: 'goo', color: CHEM.goo.color, n: CHEM.goo.drops }]);
    expect(calls.gas).toHaveLength(0);
    expect(b.last?.kind).toBe('goo');
    // Goo stays longer than other fluids.
    expect(SPLATS.looks.goo.stay).toBeGreaterThan(SPLATS.life.stay);
  });

  it('goo with nothing in reach leaves only its flung drops', () => {
    const { h, calls } = host(null);
    new ChemBursts(h).burst('goo', { x: 0, y: 8, z: 0 }, 1.8);
    expect(calls.splats).toHaveLength(0);
    expect(calls.flung).toHaveLength(1);
  });

  it('acid bursts green gas out to its cloud and etches the ground', () => {
    const { h, calls } = host(null);
    const p = CORE_WEAPONS['core.bubble_blaster']!.projectile!;
    new ChemBursts(h).burst('acid', { x: 2, y: 0.4, z: 1 }, p.splashRadius, p.zone!.radius);
    expect(calls.gas).toHaveLength(1);
    expect(calls.gas[0]!.color).toBe(CHEM.acid.color);
    // It rolls out to about the cloud's reach as the cloud swells in.
    expect(calls.gas[0]!.speed * CHEM.acid.swell * 1.4).toBeCloseTo(p.zone!.radius * 0.9);
    expect(calls.splats.map((s) => s.look)).toEqual(['acid']);
    expect(calls.splats[0]!.at.y).toBeCloseTo(0);
    expect(calls.flung[0]!.look).toBe('acid');
  });

  it('the toxic cloud swells in from the pop and holds at its reach', () => {
    expect(cloudSwell(0)).toBeCloseTo(0.25);
    expect(cloudSwell(CHEM.acid.swell * 0.5)).toBeGreaterThan(0.7);
    expect(cloudSwell(CHEM.acid.swell)).toBe(1);
    expect(cloudSwell(60)).toBe(1);
    let last = 0;
    for (let t = 0; t <= 1; t += 0.05) {
      const s = cloudSwell(t);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
    expect(cloudSwell(0.1, 0)).toBe(1);
  });

  it('probes down first, then round it level, then up', () => {
    const d = burstProbes(5, 3);
    expect(d[0]).toEqual({ x: 0, y: -1, z: 0 });
    expect(d.at(-1)).toEqual({ x: 0, y: 1, z: 0 });
    expect(d.slice(1, -1).every((v) => v.y === 0)).toBe(true);
    expect(d).toHaveLength(7);
  });

  it('a stream held on one spot sticks once, then again once the first has gone', () => {
    const recent: { x: number; y: number; z: number; t: number }[] = [];
    expect(alreadyStuck(recent, { x: 0, y: 1, z: 0 }, 1.3, 0, 8000)).toBe(false);
    recent.push({ x: 0, y: 1, z: 0, t: 0 });
    expect(alreadyStuck(recent, { x: 0.3, y: 1.1, z: 0 }, 1.3, 500, 8000)).toBe(true);
    expect(alreadyStuck(recent, { x: 1.5, y: 1, z: 0 }, 1.3, 500, 8000)).toBe(false);
    expect(alreadyStuck(recent, { x: 0.3, y: 1.1, z: 0 }, 1.3, 9000, 8000)).toBe(false);
    expect(recent).toHaveLength(0);
    // Two bursts on the same spot of wall: the second lays no main splat.
    const { h, calls } = host(0.5);
    const b = new ChemBursts(h);
    b.burst('goo', { x: 0, y: 1.1, z: 0 }, 1.8);
    const first = calls.splats.filter((s) => !s.optional).length;
    b.burst('goo', { x: 0.05, y: 1.15, z: 0 }, 1.8);
    expect(first).toBe(1);
    expect(calls.splats.filter((s) => !s.optional)).toHaveLength(1);
  });

  it('a burst is the same on every machine', () => {
    const a = host(0.6);
    const b = host(0.6);
    new ChemBursts(a.h).burst('goo', { x: 0.1, y: 1, z: 0.2 }, 1.8);
    new ChemBursts(b.h).burst('goo', { x: 0.1, y: 1, z: 0.2 }, 1.8);
    expect(a.calls.splats).toEqual(b.calls.splats);
  });
});
