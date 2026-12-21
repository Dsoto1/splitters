/**
 * BR01 (docs/audits/gpt/BROWSER-RESUME.md): a press no tick read before the page lost focus (a tab switch, a minimized
 * window) or the mouse (pointer lock let go) is not sent when play comes back: Space, F, V and the rest went out once
 * on the first read after the mouse was taken again. A fresh press after coming back still acts once, and a class
 * picked on the class screen (the pointer free) still goes out.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { BUTTON_DODGE, BUTTON_JUMP, BUTTON_RELOAD, BUTTON_THROW, BUTTON_USE } from '@tiletrigger/shared';
import { resetCombatPrefsCache } from '../src/game/combatPrefs.ts';
import type { InputState } from '../src/game/input.ts';

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.window ??= new EventTarget();
  g.document ??= Object.assign(new EventTarget(), { pointerLockElement: null, visibilityState: 'visible' });
});

const store = new Map<string, string>();
const made: InputState[] = [];
const doc = () => document as unknown as { pointerLockElement: unknown; visibilityState: string };
beforeEach(() => {
  store.clear();
  resetCombatPrefsCache();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
  });
});
afterEach(() => {
  for (const i of made.splice(0)) i.dispose();
  doc().pointerLockElement = null;
  doc().visibilityState = 'visible';
  resetCombatPrefsCache();
});

async function make(): Promise<{ input: InputState; canvas: EventTarget }> {
  const { InputState } = await import('../src/game/input.ts');
  const canvas = new EventTarget();
  const input = new InputState(canvas as unknown as HTMLCanvasElement);
  doc().pointerLockElement = canvas;
  made.push(input);
  return { input, canvas };
}

const key = (type: 'keydown' | 'keyup', code: string) => window.dispatchEvent(Object.assign(new Event(type), { code, repeat: false, metaKey: false, ctrlKey: false }));
const read = (input: InputState) => {
  input.frame(1 / 60);
  return input.sample();
};
const lockTo = (on: EventTarget | null) => {
  doc().pointerLockElement = on;
  document.dispatchEvent(new Event('pointerlockchange'));
};

/** The audit's three ways out: a tab switch (hidden, then blur), a minimized window (blur, then hidden), the mouse let go (Esc). */
const leave: Record<string, () => void> = {
  'a tab switch': () => {
    doc().visibilityState = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('blur'));
    lockTo(null);
  },
  'a minimized window': () => {
    window.dispatchEvent(new Event('blur'));
    doc().visibilityState = 'hidden';
    document.dispatchEvent(new Event('visibilitychange'));
    lockTo(null);
  },
  'the mouse let go': () => lockTo(null),
};
const back = (canvas: EventTarget) => {
  doc().visibilityState = 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new Event('focus'));
  lockTo(canvas);
};

describe('BR01: a press made just before leaving play is not sent on coming back', () => {
  const cases: [string, string, number][] = [
    ['Space', 'Jump', BUTTON_JUMP],
    ['KeyF', 'Use', BUTTON_USE],
    ['KeyV', 'Dodge', BUTTON_DODGE],
    ['KeyR', 'Reload', BUTTON_RELOAD],
  ];
  for (const [how, go] of Object.entries(leave)) {
    for (const [code, name, bit] of cases) {
      for (const upFirst of [false, true]) {
        it(`${name} (${code}) before ${how}, its key let go ${upFirst ? 'before' : 'after'} the mouse is taken again: no ${name}`, async () => {
          const { input, canvas } = await make();
          expect(read(input).buttons & bit).toBe(0);
          key('keydown', code);
          go();
          // Hidden, or the mouse free: nothing goes out (as before).
          expect(read(input).buttons).toBe(0);
          expect(read(input).buttons).toBe(0);
          if (upFirst) key('keyup', code);
          back(canvas);
          expect(read(input).buttons & bit).toBe(0);
          expect(read(input).buttons & bit).toBe(0);
          if (!upFirst) key('keyup', code);
          // A fresh press acts once, as ever.
          key('keydown', code);
          expect(read(input).buttons & bit).toBe(bit);
          key('keyup', code);
        });
      }
    }
  }

  it('a throw held when the window goes loses its throw', async () => {
    const { input, canvas } = await make();
    key('keydown', 'KeyG');
    key('keyup', 'KeyG');
    leave['a tab switch']!();
    back(canvas);
    expect(read(input).buttons & BUTTON_THROW).toBe(0);
  });

  it('a press sampled before leaving is not sent again', async () => {
    const { input, canvas } = await make();
    key('keydown', 'Space');
    expect(read(input).buttons & BUTTON_JUMP).toBe(BUTTON_JUMP);
    key('keyup', 'Space');
    leave['a tab switch']!();
    back(canvas);
    expect(read(input).buttons & BUTTON_JUMP).toBe(0);
  });

  it('a class picked with the pointer free still goes out', async () => {
    const { input } = await make();
    lockTo(null);
    input.chooseClass(2);
    const s = read(input);
    expect(s.say).toBeGreaterThan(0);
  });
});
