// Aim assist (game/aimAssist.ts, game/mousePrefs.ts; owner, 2026-12-13): the old on/off option migrates (on is
// Standard, off stays Off, nothing saved is Auto), Auto follows the input, the host's rule caps the player's choice,
// each level scales the pull (Standard exactly as before) and the controller's stick slowdown, and split-screen seats
// keep their own.
import { beforeEach, describe, expect, it } from 'vitest';
import { AIM_ASSIST_CHOICES, AIM_ASSIST_LEVELS, AIM_ASSIST_STRENGTH, STICK_SLOWDOWN, aimAssistChoice, aimAssistIn, aimAssistPull, loadSeatAimAssist, onTargetCone, saveSeatAimAssist, stickSlowdown } from '../src/game/aimAssist.ts';
import { loadMousePrefs, saveMousePrefs } from '../src/game/mousePrefs.ts';

const KEY = 'tiletrigger.mouse';
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  });
});

describe('aim assist pref', () => {
  it('is Auto for a new player, and for saved settings from before the option existed', () => {
    expect(loadMousePrefs().aimAssist).toBe('auto');
    store.set(KEY, JSON.stringify({ sensitivity: 2 }));
    expect(loadMousePrefs().aimAssist).toBe('auto');
  });
  it('reads the old on/off (a boolean): on is Standard, off is Auto (the old screen saved it for any mouse setting)', () => {
    store.set(KEY, JSON.stringify({ sensitivity: 1.5, aimAssist: true }));
    expect(loadMousePrefs()).toMatchObject({ sensitivity: 1.5, aimAssist: 'standard' });
    store.set(KEY, JSON.stringify({ sensitivity: 1.5, aimAssist: false }));
    expect(loadMousePrefs()).toMatchObject({ sensitivity: 1.5, aimAssist: 'auto' });
  });
  it('keeps an Off chosen with the new setting (a word) as Off, through save and load', () => {
    store.set(KEY, JSON.stringify({ aimAssist: 'off' }));
    expect(loadMousePrefs().aimAssist).toBe('off');
    saveMousePrefs({ ...loadMousePrefs(), aimAssist: 'off' });
    expect(JSON.parse(store.get(KEY)!).aimAssist).toBe('off');
    expect(loadMousePrefs().aimAssist).toBe('off');
    // The old Off, saved again by the new screen, is Auto from then on.
    store.set(KEY, JSON.stringify({ aimAssist: false }));
    saveMousePrefs(loadMousePrefs());
    expect(JSON.parse(store.get(KEY)!).aimAssist).toBe('auto');
  });
  it('keeps a choice through save and load, and reads anything unknown as Off', () => {
    for (const c of AIM_ASSIST_CHOICES) {
      saveMousePrefs({ ...loadMousePrefs(), aimAssist: c });
      expect(loadMousePrefs().aimAssist).toBe(c);
    }
    for (const v of ['max', 1, {}]) expect(aimAssistChoice(v)).toBe('off');
    store.set(KEY, '{not json');
    expect(loadMousePrefs().aimAssist).toBe('auto');
  });
  it('a split-screen seat keeps its own, Auto until set, apart from the first player', () => {
    expect(loadSeatAimAssist(1)).toBe('auto');
    saveSeatAimAssist(1, 'high');
    saveMousePrefs({ ...loadMousePrefs(), aimAssist: 'off' });
    expect(loadSeatAimAssist(1)).toBe('high');
    expect(loadMousePrefs().aimAssist).toBe('off');
  });
});

describe('what plays: the input and the host', () => {
  it('Auto is Standard on a controller and Off with a mouse', () => {
    expect(aimAssistIn('auto', true)).toBe('standard');
    expect(aimAssistIn('auto', false)).toBe('off');
    expect(aimAssistIn('low', false)).toBe('low');
    expect(aimAssistIn('high', true)).toBe('high');
  });
  it("the host's rule caps the choice: controllers only, or nobody", () => {
    expect(aimAssistIn('high', false, 'controllers')).toBe('off');
    expect(aimAssistIn('high', true, 'controllers')).toBe('high');
    expect(aimAssistIn('auto', true, 'controllers')).toBe('standard');
    for (const c of AIM_ASSIST_CHOICES) for (const pad of [true, false]) expect(aimAssistIn(c, pad, 'off')).toBe('off');
    // Never more than the player chose.
    expect(aimAssistIn('off', true)).toBe('off');
    expect(aimAssistIn('low', true, 'controllers')).toBe('low');
  });
});

describe('aim assist strength', () => {
  const cone = 0.12;
  const old = (dt: number, off: number) => Math.min(1, dt * (2 + 4 * (1 - off / cone)));
  it('Standard pulls exactly as the old "on" did', () => {
    for (const off of [0, 0.03, 0.06, 0.11]) for (const dt of [1 / 144, 1 / 60, 1 / 30, 0.5]) expect(aimAssistPull(dt, off, cone, 'standard')).toBeCloseTo(old(dt, off), 12);
  });
  it('Off pulls nothing; Low is gentler and High stronger, in order', () => {
    const dt = 1 / 60;
    expect(aimAssistPull(dt, 0.02, cone, 'off')).toBe(0);
    const [low, std, high] = [aimAssistPull(dt, 0.02, cone, 'low'), aimAssistPull(dt, 0.02, cone, 'standard'), aimAssistPull(dt, 0.02, cone, 'high')];
    expect(low).toBeCloseTo(std * AIM_ASSIST_STRENGTH.low, 12);
    expect(high).toBeCloseTo(std * AIM_ASSIST_STRENGTH.high, 12);
    expect(low).toBeLessThan(std);
    expect(high).toBeGreaterThan(std);
  });
  it('never moves the sights past the target, even on a long frame', () => {
    for (const l of AIM_ASSIST_LEVELS) expect(aimAssistPull(1, 0, cone, l)).toBeLessThanOrEqual(1);
  });
  it('slows the stick by a third at Standard, half that at Low, 1.5 times at High, not at all Off', () => {
    expect(STICK_SLOWDOWN).toBeCloseTo(1 / 3, 12);
    expect(stickSlowdown('standard')).toBeCloseTo(2 / 3, 12);
    expect(stickSlowdown('low')).toBeCloseTo(5 / 6, 12);
    expect(stickSlowdown('high')).toBeCloseTo(1 / 2, 12);
    expect(stickSlowdown('off')).toBe(1);
  });
  it('counts as on the target within about a body width, never wider than the pull cone', () => {
    expect(onTargetCone(5)).toBeCloseTo(0.12, 12);
    expect(onTargetCone(10)).toBeCloseTo(0.06, 12);
    expect(onTargetCone(80)).toBeCloseTo(0.03, 12);
  });
});
