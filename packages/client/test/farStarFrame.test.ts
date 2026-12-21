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

  // R03-FAR-STAR (lead, 2026-12-21; warmvariants on CI: "draws 0 … shots 1, noMuzzle 2"): the shot came on a frame the
  // gun had no muzzle to put the star on. That frame used up the star's one sure frame (flashShown) without drawing it,
  // and on CI's long frames its 55 ms had passed by the time the muzzle was back: never drawn.
  it('a shot on a frame without a muzzle still draws once when the muzzle is back, however long the frames', () => {
    const fx: { flashUntil?: number; flashShown?: boolean; flashWait?: number } = { flashUntil: 55, flashShown: false };
    expect(starFlashOn(fx, 80, false)).toBe(false); // no muzzle this (long) frame: nothing drawn, not used up
    expect(starFlashOn(fx, 380, true)).toBe(true); // a 300 ms frame later, the muzzle is back: drawn once
    expect(starFlashOn(fx, 680, true)).toBe(false);
  });

  it('one waiting for its muzzle is dropped after a few frames (never lit long after the shot)', () => {
    const fx: { flashUntil?: number; flashShown?: boolean; flashWait?: number } = { flashUntil: 55, flashShown: false };
    for (let i = 1; i <= 3; i++) expect(starFlashOn(fx, i * 300, false)).toBe(false);
    expect(starFlashOn(fx, 4 * 300, false)).toBe(false);
    expect(starFlashOn(fx, 5 * 300, true)).toBe(false);
  });

  it('at 60 FPS it waits out a gun model swapping in over several frames (up to 100 ms past its window), not 3 frames', () => {
    const fx: { flashUntil?: number; flashShown?: boolean; flashWait?: number } = { flashUntil: 55, flashShown: false };
    const f = 1000 / 60;
    for (let i = 1; i <= 8; i++) expect(starFlashOn(fx, i * f, false)).toBe(false); // ~133 ms without a muzzle
    expect(starFlashOn(fx, 9 * f, true)).toBe(true);
    const late: { flashUntil?: number; flashShown?: boolean; flashWait?: number } = { flashUntil: 55, flashShown: false };
    for (let i = 1; i <= 12; i++) starFlashOn(late, i * f, false); // 200 ms: past 55 + 100
    expect(starFlashOn(late, 13 * f, true)).toBe(false);
  });

  it('with a muzzle every frame, the same frames as before (60 FPS, and one long frame)', () => {
    const fx: { flashUntil?: number; flashShown?: boolean; flashWait?: number } = { flashUntil: 55, flashShown: false };
    expect([1, 2, 3, 4].map((i) => starFlashOn(fx, (i * 1000) / 60, true))).toEqual([true, true, true, false]);
    const g: { flashUntil?: number; flashShown?: boolean; flashWait?: number } = { flashUntil: 55, flashShown: false };
    expect([80, 160].map((t) => starFlashOn(g, t, true))).toEqual([true, false]);
  });
});

