// The noticed cue (game/noticedCue.ts; docs/BOTS.md "Noticing"): where the eye sits, how bright it gets, that it
// eases (never jumps) and that it is on by default.
import { beforeEach, describe, expect, it } from 'vitest';
import { cueAlpha, cueSpot, easeShown } from '../src/game/noticedCue.ts';
import { noticedCueOn, saveNoticedCue } from '../src/game/combatReadoutPrefs.ts';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  });
});

describe('the noticed cue', () => {
  it('points the right way: ahead at the top, right on the right, behind at the bottom', () => {
    const ahead = cueSpot(0, 1000, 800);
    const right = cueSpot(Math.PI / 2, 1000, 800);
    const behind = cueSpot(Math.PI, 1000, 800);
    expect(ahead.y).toBeLessThan(400);
    expect(Math.abs(ahead.x - 500)).toBeLessThan(1);
    expect(right.x).toBeGreaterThan(800);
    expect(behind.y).toBeGreaterThan(600);
  });

  it('stays low contrast (dimmer with Reduce flashing) and eases toward the meter, never jumping', () => {
    expect(cueAlpha(0, false)).toBeGreaterThan(0.2);
    expect(cueAlpha(1, false)).toBeLessThanOrEqual(0.7);
    expect(cueAlpha(1, true)).toBeLessThan(cueAlpha(1, false));
    // A frame at 60 fps moves at most 5 % of the way: a full swing takes most of a second.
    expect(easeShown(0, 1, 1 / 60)).toBeLessThanOrEqual(0.051);
    let s = 0;
    for (let i = 0; i < 60; i++) s = easeShown(s, 1, 1 / 60);
    expect(s).toBeGreaterThan(0.9);
  });

  it('is on by default and remembers being switched off', () => {
    expect(noticedCueOn()).toBe(true);
    saveNoticedCue(false);
    expect(noticedCueOn()).toBe(false);
  });
});
