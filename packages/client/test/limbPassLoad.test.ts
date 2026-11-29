import { afterEach, describe, expect, it } from 'vitest';
import { LIMB_PASS_RETRY_MS, limbPassLoaded, limbPassWanted, loadLimbPass, resetLimbPassForTest } from '../src/game/characterAnimator.ts';

/**
 * The standing legs' pass is its own chunk, loaded after the first animator (characterAnimator.ts loadLimbPass). A
 * failed load must not be kept: the owner's photo of Elder Tomo on Character Select (2026-11-28) showed the clips'
 * bowed legs exactly as with the pass off, while it runs on Character Select wherever its chunk is in.
 */
describe('the limb pass chunk', () => {
  afterEach(() => resetLimbPassForTest());

  it('loads, and later callers share the load', async () => {
    resetLimbPassForTest();
    let calls = 0;
    const load = () => (calls++, import('../src/game/standLegs.ts'));
    expect(await loadLimbPass(load)).toBe(true);
    expect(await loadLimbPass(load)).toBe(true);
    expect(calls).toBe(1);
    expect(limbPassLoaded()).toBe(true);
  });

  it('is loaded again after a failed load (by the next animator, or a standing pose once the retry wait is over)', async () => {
    resetLimbPassForTest();
    expect(await loadLimbPass(() => Promise.reject(new Error('Failed to fetch dynamically imported module')))).toBe(false);
    expect(limbPassLoaded()).toBe(false);
    // A standing pose straight after the failure waits; one after the retry wait loads it.
    const t = performance.now();
    limbPassWanted(t);
    expect(limbPassLoaded()).toBe(false);
    limbPassWanted(t + LIMB_PASS_RETRY_MS + 1);
    await loadLimbPass();
    expect(limbPassLoaded()).toBe(true);
  });

  it('a new animator after a failure loads it at once', async () => {
    resetLimbPassForTest();
    expect(await loadLimbPass(() => Promise.reject(new Error('offline')))).toBe(false);
    expect(await loadLimbPass()).toBe(true);
    expect(limbPassLoaded()).toBe(true);
  });
});
