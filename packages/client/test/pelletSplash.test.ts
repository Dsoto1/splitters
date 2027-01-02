/**
 * A shotgun's blast into water makes a few splashes, not one a pellet (2027-01-02, seen on the page: sixteen heaped on
 * each other for both barrels). One round still makes its one.
 */
import { NullEngine, Scene } from '@babylonjs/core';
import { describe, expect, it } from 'vitest';
import { MAX_BLAST_SPLASHES, WaterFx } from '../src/game/waterVisuals.ts';

const rig = () => {
  const fx = new WaterFx(new Scene(new NullEngine()));
  fx.liquids = [{ min: { x: -50, y: -5, z: -50 }, max: { x: 50, y: 0, z: 50 }, liquid: 'water' }];
  const drawn: { x: number; y: number; z: number; strength: number }[] = [];
  fx.splash = (at, strength) => void drawn.push({ ...at, strength });
  return { fx, drawn };
};
const eye = { x: 0, y: 2, z: 0 };
/** `n` pellets to a ring `r` m wide at `z`, a metre under the surface. */
const pellets = (n: number, r: number, z: number) => [...Array(n).keys()].map((k) => ({ x: Math.cos((k / n) * 2 * Math.PI) * r, y: -1, z: z + Math.sin((k / n) * 2 * Math.PI) * r }));

describe('a blast of pellets into water', () => {
  it('close together: one splash in their middle, larger than one round’s', () => {
    for (const n of [10, 16]) {
      const { fx, drawn } = rig();
      const at = fx.shots(eye, pellets(n, 0.4, 3));
      expect(drawn).toHaveLength(1);
      expect(at).toHaveLength(1);
      expect(drawn[0]!.x).toBeCloseTo(0, 1);
      expect(drawn[0]!.z).toBeCloseTo(2, 1);
      expect(drawn[0]!.strength).toBeGreaterThan(0.15);
      expect(drawn[0]!.strength).toBeLessThanOrEqual(0.45);
    }
  });
  it('spread wide, far off: a few, never more than MAX_BLAST_SPLASHES, each where pellets went in', () => {
    const { fx, drawn } = rig();
    fx.shots(eye, pellets(16, 9, 30));
    expect(drawn.length).toBeGreaterThan(1);
    expect(drawn.length).toBeLessThanOrEqual(MAX_BLAST_SPLASHES);
    for (const d of drawn) expect(Math.hypot(d.x, d.z - 20)).toBeLessThan(7);
  });
  it('one round: the splash it always made; one that stays above or below: none', () => {
    const { fx, drawn } = rig();
    expect(fx.shots(eye, [{ x: 0, y: -2, z: 4 }])).toEqual([{ x: 0, y: 0.02, z: 2 }]);
    expect(drawn).toEqual([{ x: 0, y: 0.02, z: 2, strength: 0.15 }]);
    expect(fx.shots(eye, [{ x: 0, y: 1, z: 4 }])).toEqual([]);
    expect(fx.shots({ x: 0, y: -1, z: 0 }, [{ x: 0, y: -2, z: 4 }])).toEqual([]);
    expect(drawn).toHaveLength(1);
  });
  it('up out of the water too', () => {
    const { fx, drawn } = rig();
    fx.shots({ x: 0, y: -1, z: 0 }, pellets(10, 0.3, 3).map((p) => ({ ...p, y: 1 })));
    expect(drawn).toHaveLength(1);
  });
});
