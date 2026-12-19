import { describe, expect, it } from 'vitest';
import { starFlashOn } from '../src/game/muzzleVisuals.ts';

/** Frames drawn from a shot at t = 0 (the far star is lit for 55 ms), each `gap` ms apart; which drew it. */
function drawn(gap: number, frames = 6): boolean[] {
  const fx: { flashUntil?: number; flashShown?: boolean } = { flashUntil: 55, flashShown: false };
  const out: boolean[] = [];
  for (let i = 1; i <= frames; i++) out.push(starFlashOn(fx, i * gap));
  return out;
}

describe("another player's far muzzle star (muzzleVisuals.starFlashOn)", () => {
  it('is drawn once when the next frame comes after its 55 ms (Safari at 16 FPS), then off', () => {
    expect(drawn(62)).toEqual([true, false, false, false, false, false]);
  });

  it('is drawn on the same frames as before at normal frame rates', () => {
    // 60 FPS: on while now < 55 (frames at 16.7, 33.3, 50), off from 66.7.
    expect(drawn(1000 / 60)).toEqual([true, true, true, false, false, false]);
    // 30 FPS: 33.3 on, 66.7 off.
    expect(drawn(1000 / 30, 3)).toEqual([true, false, false]);
  });

  it('stays on steadily under sustained fire at 62 ms frames (a shot every frame), not alternating', () => {
    const fx: { flashUntil?: number; flashShown?: boolean } = {};
    const out: boolean[] = [];
    for (let t = 0; t < 62 * 8; t += 62) {
      // The shot arrives during the frame (the snapshot), then the frame draws (followMuzzles) 62 ms later.
      fx.flashUntil = t + 55;
      fx.flashShown = false;
      out.push(starFlashOn(fx, t + 62));
    }
    expect(out).toEqual(Array(8).fill(true));
    // Firing stops: the next long frame draws nothing.
    expect(starFlashOn(fx, 62 * 9)).toBe(false);
  });

  it('a new shot lights it again; a star that was never kicked stays off', () => {
    const fx: { flashUntil?: number; flashShown?: boolean } = { flashUntil: 55, flashShown: false };
    expect(starFlashOn(fx, 100)).toBe(true);
    expect(starFlashOn(fx, 200)).toBe(false);
    fx.flashUntil = 255;
    fx.flashShown = false;
    expect(starFlashOn(fx, 400)).toBe(true);
    expect(starFlashOn(fx, 450)).toBe(false);
    expect(starFlashOn({}, 10)).toBe(false);
  });
});
