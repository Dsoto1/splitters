import { describe, expect, it } from 'vitest';
import { toastMs } from '../src/editor/toastTime';

describe('how long an editor toast stays', () => {
  it('keeps the short toasts as they were', () => {
    expect(toastMs('Saved "Rooftops"', false)).toBe(2000);
    expect(toastMs('Nothing to undo', true)).toBe(3500);
  });
  it('stays long enough to read a long warning (about 45 words at 240 a minute)', () => {
    const words = Array.from({ length: 45 }, (_, i) => `w${i}`).join(' ');
    expect(toastMs(words, true)).toBeGreaterThanOrEqual(45 * 250);
  });
});
