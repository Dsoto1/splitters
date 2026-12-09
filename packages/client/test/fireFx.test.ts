import { describe, expect, it } from 'vitest';
import { FIRE_FX, StreamHeads, ballPlace, ringPlace, trailPlace } from '../src/game/fireFx.ts';

const at = (x: number) => ({ x, y: 1, z: 0 });

/** Fire in flight and burning rings (docs/LOOK.md): one lasting effect per stream, round in flight or zone. */
describe('fire in flight (fireFx.ts)', () => {
  it('a stream trail rides the youngest puff old enough, one per shooter', () => {
    const h = new StreamHeads(1000);
    h.add(3, at(0), 990); // too young
    h.add(3, at(1), 1000 - FIRE_FX.trailAge - 10);
    h.add(3, at(2), 1000 - FIRE_FX.trailAge - 200); // older: not the one
    h.add(5, at(9), 995);
    h.add(5, at(8), 999);
    h.add(-1, at(7), 500); // a puff with no shooter has no trail
    const heads = h.heads();
    expect(heads.size).toBe(2);
    expect(heads.get(3)!.at.x).toBe(1);
    // A stream just started (all its puffs too young): its oldest.
    expect(heads.get(5)!.at.x).toBe(9);
  });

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
    expect(trailPlace(true)).toMatchObject({ trail: true, level: FIRE_FX.trail.calmLevel });
  });
});
