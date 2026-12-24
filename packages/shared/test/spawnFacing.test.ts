import { describe, expect, it } from 'vitest';
import { FACING_WALL, openFacing, type FacingRay } from '../src/sim/spawnFacing.ts';

const D = Math.PI / 180;
const at = { x: 0, y: 0, z: 0 };
/** A round of walls: how far the first solid thing stands in each direction (degrees from yaw 0). */
const room = (far: (deg: number) => number): FacingRay => (_o, d, max) => {
  const m = far(Math.round(Math.atan2(d.x, d.z) / D));
  return m < max ? m : null;
};

describe('a start that looks at a wall', () => {
  it('keeps its way with 3 m free ahead, and where nothing is open', () => {
    expect(openFacing(at, 0.3, room(() => FACING_WALL))).toBe(0.3);
    expect(openFacing(at, 0.3, room(() => 2))).toBe(0.3);
  });
  it('turns to the nearest open direction, the same one of two each time', () => {
    const wall = room((a) => (Math.abs(a) < 60 ? 2 : 20));
    expect(openFacing(at, 0, wall, 0) / D).toBeCloseTo(60);
    expect(openFacing(at, 0, room((a) => (a > -60 && a < 80 ? 2 : 20)), 0) / D).toBeCloseTo(-60);
  });
  it('does not take the way that slips past a corner', () => {
    expect(openFacing(at, 0, room((a) => (Math.abs(a) < 60 ? 2 : 20))) / D).toBeCloseTo(75);
    // Only a slit is open: better than the wall.
    expect(openFacing(at, 0, room((a) => (a === 90 ? 20 : 2))) / D).toBeCloseTo(90);
  });
});
