import { describe, expect, it } from 'vitest';
import { OwnStar } from '../src/game/muzzleVisuals.ts';

/** Your shot at t = 0 (`ms` of star), then frames `gap` ms apart: which draw it. */
function drawn(ms: number, gap: number, frames = 6): boolean[] {
  const s = new OwnStar();
  s.shoot(0, ms, true);
  return Array.from({ length: frames }, (_, i) => s.draws((i + 1) * gap));
}

describe("your own gun's muzzle star (muzzleVisuals.OwnStar)", () => {
  // OWN-STAR-FRAME: on a frame longer than the star it was over before it had ever been drawn.
  it('is drawn once when the next frame comes after its time, then off', () => {
    for (const [ms, gap] of [[45, 50], [60, 62], [80, 100], [45, 400]] as const) expect(drawn(ms, gap), `${ms} ms, a frame every ${gap}`).toEqual([true, false, false, false, false, false]);
  });

  it('is drawn on the same frames as before at normal frame rates', () => {
    expect(drawn(45, 1000 / 60)).toEqual([true, true, false, false, false, false]);
    expect(drawn(80, 1000 / 60)).toEqual([true, true, true, true, false, false]);
    expect(drawn(45, 1000 / 30)).toEqual([true, false, false, false, false, false]);
  });

  it("isn't drawn for a shot the pack's flash shows, also after one it did show", () => {
    const s = new OwnStar();
    s.shoot(0, 45, false);
    expect([s.draws(10), s.draws(100)]).toEqual([false, false]);
    s.shoot(200, 45, true);
    s.shoot(210, 45, false);
    expect(s.draws(300)).toBe(false);
  });

  it('is over with no gun drawn: never lit long after, on the next one', () => {
    const s = new OwnStar();
    s.shoot(0, 45, true);
    s.none();
    expect(s.draws(20)).toBe(false);
    expect(s.draws(2000)).toBe(false);
    s.shoot(3000, 45, true);
    expect(s.draws(3100)).toBe(true);
  });
});
