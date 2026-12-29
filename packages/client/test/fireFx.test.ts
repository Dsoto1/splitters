import { describe, expect, it } from 'vitest';
import { FIRE_FX, ballPlace, ringPlace, straightDown } from '../src/game/fireFx.ts';

/** Fire in flight and burning rings (docs/LOOK.md): one lasting effect per round in flight or zone. */
describe('fire in flight (fireFx.ts)', () => {
  it('a fireball streams its tail behind it, calmer and still with Reduce flashing', () => {
    const p = ballPlace({ x: 2, y: 0, z: 0 }, false);
    expect(p.up?.x).toBe(-1);
    expect(p.level).toBe(FIRE_FX.ball.level);
    expect(p.steady).toBeUndefined();
    const calm = ballPlace({ x: 0, y: 0, z: 0 }, true);
    expect(calm.up).toBeUndefined();
    expect(calm.steady).toBe(true);
    expect(calm.level).toBeLessThan(FIRE_FX.ball.level);
  });

  it('fire falling from a burst high up is drawn larger; a flare that drops as it flies is not', () => {
    expect(ballPlace({ x: 0, y: -0.2, z: 0 }, false, true).size).toBe(FIRE_FX.ball.falling);
    expect(ballPlace({ x: 0, y: -0.2, z: 0 }, true, true)).toMatchObject({ size: FIRE_FX.ball.falling, steady: true, level: FIRE_FX.ball.calmLevel });
    expect(ballPlace({ x: 0, y: -0.2, z: 0 }, false).size).toBeUndefined();
    expect(straightDown({ x: 0, y: -0.2, z: 0 })).toBe(true);
    expect(straightDown({ x: 0, y: 0.2, z: 0 })).toBe(false);
    expect(straightDown({ x: 0, y: 0, z: 0 })).toBe(false);
    expect(straightDown({ x: 0.05, y: -0.4, z: 0 })).toBe(false);
  });

  it('a burning ring fits its zone and fades with it', () => {
    expect(ringPlace(2.2, 1, false)).toMatchObject({ size: 2.2, level: FIRE_FX.ring.level });
    expect(ringPlace(0.1, 0.5, false).size).toBe(0.4);
    expect(ringPlace(2, 0.5, false).level).toBeCloseTo(FIRE_FX.ring.level / 2);
    expect(ringPlace(2, 1, true)).toMatchObject({ steady: true, level: FIRE_FX.ring.calmLevel });
  });

  it("a burning ring lies low, faint and slow under the patch's flames (owner, 2026-12-10: no fast pulsing mound)", () => {
    const p = ringPlace(1.4, 1, false);
    // At most a third strong (mixed over the patch, so the oil or scorch shows through).
    expect(p.level!).toBeLessThanOrEqual(0.35);
    expect(FIRE_FX.ring.calmLevel).toBeLessThanOrEqual(FIRE_FX.ring.level);
    // Its rings' rise (the pack's 0.2 m at the middle, times the effect's 0.8 and the zone's size) a few centimetres.
    expect(p.stretch).toEqual({ nodes: ['WaveMesh'], by: FIRE_FX.ring.flat });
    expect(0.2 * 0.8 * 1.4 * FIRE_FX.ring.flat).toBeLessThan(0.04);
    // Its clock slowed: the pack's rings ripple at 10 rad/s, here under 1 Hz.
    expect(p.slow).toBe(FIRE_FX.ring.slow);
    expect((10 * p.slow!) / (2 * Math.PI)).toBeLessThan(0.5);
    // Reduce flashing: held still (and flat), as before.
    const calm = ringPlace(1.4, 1, true);
    expect(calm.steady).toBe(true);
    expect(calm.stretch?.by).toBe(FIRE_FX.ring.flat);
  });
});
