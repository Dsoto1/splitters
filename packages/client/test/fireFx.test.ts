import { describe, expect, it } from 'vitest';
import { FIRE_FX, StreamHeads, ballPlace, ringPlace, trailPlace } from '../src/game/fireFx.ts';

const at = (x: number) => ({ x, y: 1, z: 0 });

/** Fire in flight and burning rings (docs/LOOK.md): one lasting effect per stream, round in flight or zone. */
describe('fire in flight (fireFx.ts)', () => {
  it('a stream trail rides one puff out until it ends, then the newest, one per shooter', () => {
    const ridden = new Map<number, number>();
    let h = new StreamHeads(ridden);
    h.add(3, 10, at(0), 990);
    h.add(3, 11, at(1), 995); // the newest: the one it starts on
    h.add(3, 9, at(2), 900);
    h.add(-1, 12, at(7), 500); // a puff with no shooter has no trail
    let heads = h.heads();
    expect(heads.size).toBe(1);
    expect(heads.get(3)!.id).toBe(11);
    expect(ridden.get(3)).toBe(11);
    // Next frame: a newer puff came out, but the trail keeps riding its puff out along the jet.
    h = new StreamHeads(ridden);
    h.add(3, 13, at(0), 1010);
    h.add(3, 11, at(3), 995);
    heads = h.heads();
    expect(heads.get(3)).toMatchObject({ id: 11, riding: true });
    expect(heads.get(3)!.at.x).toBe(3);
    // Its puff gone: back to the newest.
    h = new StreamHeads(ridden);
    h.add(3, 13, at(1), 1010);
    h.add(3, 14, at(0), 1020);
    expect(h.heads().get(3)!.id).toBe(14);
    // The stream stopped: forgotten.
    new StreamHeads(ridden).heads();
    expect(ridden.size).toBe(0);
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
