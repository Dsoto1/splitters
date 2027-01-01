import { afterEach, describe, expect, it } from 'vitest';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import { OpticEye } from '../src/game/opticEye.ts';
import { setRosterOptics } from '../src/game/optics.ts';

/**
 * The eye on a real optic (docs/GUNPLAY_SPEC.md §15): every player at one screen looks through the scope of the gun in
 * their own hands, by their own picks.
 */
afterEach(() => void setRosterOptics([], -1));

const HIP = 1.35;
const RULES = {};
const DT = 1 / 60;
const rifle = CORE_WEAPONS['core.rifle']!;
const battle = CORE_WEAPONS['core.battle_rifle']!;
const aimed = (eye: OpticEye, gun: typeof rifle, slot: number, frames = 30) => {
  let look = null;
  for (let i = 0; i < frames; i++) look = eye.step(DT, gun, true, 1, HIP, RULES, slot);
  return look as ReturnType<OpticEye['step']>;
};
const twice = 2 * Math.atan(Math.tan(HIP / 2) / 2);

describe('the eye on an optic', () => {
  it('a guest who picked a 2x optic looks through it at twice the view; one who did not keeps the irons', () => {
    setRosterOptics([{ slot: 0 }, { slot: 1, op: { 'core.rifle': 'x2' } }, { slot: 2 }], 0);
    const look = aimed(new OpticEye(), rifle, 1);
    expect(look?.blend).toBe(1);
    expect(look?.reticle).toBe('chevron');
    expect(look?.fov).toBeCloseTo(twice, 5);
    expect(aimed(new OpticEye(), rifle, 2)).toBeNull();
  });

  it("the Battle Rifle's own scope is anyone's, and comes up only once the sights are", () => {
    setRosterOptics([{ slot: 0 }, { slot: 3 }], 0);
    const eye = new OpticEye();
    for (let i = 0; i < 30; i++) expect(eye.step(DT, battle, true, 0.5, HIP, RULES, 3)).toBeNull();
    const first = eye.step(DT, battle, true, 0.95, HIP, RULES, 3)!;
    expect(first.blend).toBeGreaterThan(0);
    expect(first.blend).toBeLessThan(0.2);
    expect(aimed(eye, battle, 3)!.fov).toBeLessThan(first.fov);
  });

  it('lowered it eases off; another gun in hand ends it at once', () => {
    const eye = new OpticEye();
    aimed(eye, battle, 1);
    expect(eye.step(DT, battle, false, 1, HIP, RULES, 1)!.blend).toBeCloseTo(1 - DT / 0.08, 5);
    aimed(eye, battle, 1);
    expect(eye.step(DT, rifle, false, 1, HIP, RULES, 1)).toBeNull();
  });
});
