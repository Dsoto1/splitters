// Aim assist strength (game/mousePrefs.ts; owner, 2026-12-13: "controller aim slowdown strength"): the old on/off
// option migrates (on is Standard, off stays Off), and each level scales the pull, Standard exactly as before.
import { beforeEach, describe, expect, it } from 'vitest';
import { AIM_ASSIST_LEVELS, AIM_ASSIST_STRENGTH, aimAssistLevel, aimAssistPull, loadMousePrefs, saveMousePrefs } from '../src/game/mousePrefs.ts';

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
  it('is Off for a new player', () => {
    expect(loadMousePrefs().aimAssist).toBe('off');
  });
  it('migrates the old on/off: on is Standard, off stays Off', () => {
    store.set(KEY, JSON.stringify({ sensitivity: 1.5, aimAssist: true }));
    expect(loadMousePrefs()).toMatchObject({ sensitivity: 1.5, aimAssist: 'standard' });
    store.set(KEY, JSON.stringify({ aimAssist: false }));
    expect(loadMousePrefs().aimAssist).toBe('off');
  });
  it('keeps a level through save and load, and reads anything unknown as Off', () => {
    for (const level of AIM_ASSIST_LEVELS) {
      saveMousePrefs({ ...loadMousePrefs(), aimAssist: level });
      expect(loadMousePrefs().aimAssist).toBe(level);
    }
    for (const v of ['max', 1, null, undefined, {}]) expect(aimAssistLevel(v)).toBe('off');
    store.set(KEY, '{not json');
    expect(loadMousePrefs().aimAssist).toBe('off');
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
});
