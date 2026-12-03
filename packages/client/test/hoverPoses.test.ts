/**
 * How hovering bodies' legs hang (game/characterAnimator.ts HOVER_POSES). Owner, 2026-12-01: "bot boys feet are
 * pointed upwards, we just need to level them back out": Botboy's thruster boots rise toward the toes past a flat
 * foot's ankle-to-ball line, so his pose pitches the toes down enough to level the soles (checked in pictures from the
 * side, Character Select and in a match). The dangle (Mujina, the Veiled Vanguard) stays as it was.
 */
import { describe, expect, it } from 'vitest';
import { CORE_LOOKS } from '@tiletrigger/shared';
import { HOVER_POSES } from '../src/game/characterAnimator.ts';

describe('hover poses', () => {
  it('level Botboy\'s soles (thrusters: legs straight, the toes down some 24 degrees to a level sole)', () => {
    const [thigh, shin, toes, sway, inward] = HOVER_POSES.thrusters;
    expect(thigh).toBe(0);
    expect(shin).toBeLessThan(0.1);
    expect(sway).toBe(0);
    // A stance a little wider than the hips, the boots clear of each other (owner, 2026-12-03).
    expect(inward).toBeLessThan(-0.03);
    expect(inward).toBeGreaterThan(-0.15);
    expect(toes).toBeGreaterThan(0.3);
    expect(toes).toBeLessThan(0.55);
    expect(CORE_LOOKS.find((l) => l.id === 'core.botboy')?.hoverPose).toBe('thrusters');
  });

  it('keep the dangle as it was (knees soft, toes pointed down) for the other floaters', () => {
    expect(HOVER_POSES.dangle).toEqual([0.1, 0.35, 0.85, 0.06, 0]);
    for (const id of ['core.vanguard', 'core.facelessspirit', 'core.sheetghost']) {
      const look = CORE_LOOKS.find((l) => l.id === id);
      expect(look?.hover, id).toBeGreaterThan(0);
      expect(look?.hoverPose ?? 'dangle', id).toBe('dangle');
    }
  });
});
