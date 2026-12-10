import { describe, expect, it } from 'vitest';
import { FIRE_FX, ballPlace, ringPlace } from '../src/game/fireFx.ts';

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

  it('a burning ring fits its zone and fades with it', () => {
    expect(ringPlace(2.2, 1, false)).toMatchObject({ size: 2.2, level: FIRE_FX.ring.level });
    expect(ringPlace(0.1, 0.5, false).size).toBe(0.4);
    expect(ringPlace(2, 0.5, false).level).toBeCloseTo(FIRE_FX.ring.level / 2);
    expect(ringPlace(2, 1, true)).toMatchObject({ steady: true, level: FIRE_FX.ring.calmLevel });
  });
});
