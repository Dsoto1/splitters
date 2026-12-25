// SHADERS-LATE (docs/perf/2026-12-25-shaders-late): with your whole body in first person, every match's first death fetched
// the arms' file and built their shader, for one frame. When first person needs the arms, and when it doesn't.
import { describe, expect, it } from 'vitest';
import { ARMS_STAND_IN_MS, armsAlone } from '../src/game/firstPersonArms.ts';

describe('first person shows your arms alone', () => {
  it('not with your whole body in it, nor in the moment it takes to stand there, a respawn, a death', () => {
    expect(armsAlone('body', { body: true })).toBe(false);
    expect(armsAlone('body', { body: true, seated: false, creature: false, waited: 0 })).toBe(false);
    expect(armsAlone('body', { body: true, waited: 300 })).toBe(false);
  });

  it('with Arms only, whatever your look', () => {
    expect(armsAlone('arms', { body: true })).toBe(true);
    expect(armsAlone('arms', { body: false, creature: true })).toBe(true);
  });

  it('for a look that keeps the arms or a shield on them, in a seat, and in a creature\'s skin from the start', () => {
    expect(armsAlone('body', { body: false })).toBe(true);
    expect(armsAlone('body', { body: true, seated: true })).toBe(true);
    expect(armsAlone('body', { body: true, creature: true, waited: 0 })).toBe(true);
  });

  it('when your character is long in coming: a slow line', () => {
    expect(armsAlone('body', { body: true, waited: ARMS_STAND_IN_MS })).toBe(false);
    expect(armsAlone('body', { body: true, waited: ARMS_STAND_IN_MS + 1 })).toBe(true);
  });
});
