import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadSeatStickPrefs, saveSeatStickPrefs, seatStickPrefs, type SeatStickPrefs } from '../src/game/mousePrefs.ts';

// Split screen: each seat after the first keeps its own stick settings (docs/SPLIT_SCREEN.md, section 9).
const first: SeatStickPrefs = { padLook: 1.4, padZoom: 0.8, padDeadzone: 0.2, padFeel: 'quick', invertY: true };

describe("a seat's own stick settings", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("starts from the first player's when nothing is saved for the seat", () => {
    expect(seatStickPrefs(null, first)).toEqual(first);
    expect(loadSeatStickPrefs(1, first)).toEqual(first);
  });

  it('keeps what was saved for the seat, apart from the first player\'s', () => {
    const mine: SeatStickPrefs = { padLook: 2.2, padZoom: 1.1, padDeadzone: 0.08, padFeel: 'classic', invertY: false };
    saveSeatStickPrefs(1, mine);
    expect(loadSeatStickPrefs(1, first)).toEqual(mine);
    expect([...store.keys()]).toEqual(['tiletrigger.stick.seat2']);
    // Another seat's are its own again.
    expect(loadSeatStickPrefs(2, first)).toEqual(first);
  });

  it('clamps saved values as the first player\'s are, and takes the first player\'s for any missing or broken', () => {
    expect(seatStickPrefs({ padLook: 9, padZoom: 0.01, padDeadzone: 'x', invertY: 'yes' }, first)).toEqual({ padLook: 3, padZoom: 0.2, padDeadzone: 0.2, padFeel: 'quick', invertY: true });
    expect(seatStickPrefs({ padDeadzone: 0.5, invertY: false }, first)).toEqual({ ...first, padDeadzone: 0.3, invertY: false });
    store.set('tiletrigger.stick.seat2', '{not json');
    expect(loadSeatStickPrefs(1, first)).toEqual(first);
  });
});
