/**
 * Presses no tick read (core-feel review, owner 2026-12-11: "All recs good with me"):
 * - G1, no dropped clicks: a click that goes down and up between two ticks read (a quick click at a low frame rate)
 *   still pulls the trigger for one tick, in play only (game/input.ts fireTap). The gun keeps a press it can't fire yet
 *   (gunplay.ts triggerBuffer: triggerBuffer.test.ts).
 * - M2, hold to crouch: Options → Accessibility → Crouch set to Hold, the crouch key crouches while held (a quick tap
 *   still crouches one tick); Toggle, the default, is as before; a touch button stays a toggle.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BUTTON_ALT, BUTTON_CROUCH, BUTTON_FIRE, BUTTON_JUMP, BUTTON_RESPAWN } from '@tiletrigger/shared';
import { resetCombatPrefsCache, saveCombatPrefs } from '../src/game/combatPrefs.ts';
import type { InputState } from '../src/game/input.ts';

// InputState listens on window and document: a bare EventTarget for each is enough here.
beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.window ??= new EventTarget();
  g.document ??= Object.assign(new EventTarget(), { pointerLockElement: null });
});

const store = new Map<string, string>();
const made: InputState[] = [];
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
  (document as unknown as { pointerLockElement: unknown }).pointerLockElement = null;
  resetCombatPrefsCache();
  vi.restoreAllMocks();
});

/** An input on its own canvas; `lock`: the mouse taken (pointer lock on the canvas), as in play on a desktop. */
async function make(lock = true): Promise<{ input: InputState; canvas: EventTarget }> {
  const { InputState } = await import('../src/game/input.ts');
  const canvas = new EventTarget();
  const input = new InputState(canvas as unknown as HTMLCanvasElement);
  if (lock) (document as unknown as { pointerLockElement: unknown }).pointerLockElement = canvas;
  made.push(input);
  return { input, canvas };
}

const key = (type: 'keydown' | 'keyup', code: string) => window.dispatchEvent(Object.assign(new Event(type), { code, repeat: false, metaKey: false, ctrlKey: false }));
/** The mouse's buttons now (1: left), as a pointer event; `on`: the element it lands on (the canvas, while the mouse isn't taken). */
const mouse = (type: 'pointerdown' | 'pointerup', buttons: number, on?: EventTarget) => {
  const e = Object.assign(new Event(type), { buttons, pointerType: 'mouse' });
  if (on) Object.defineProperty(e, 'target', { value: on });
  window.dispatchEvent(e);
};
const click = (on?: EventTarget) => {
  mouse('pointerdown', 1, on);
  mouse('pointerup', 0, on);
};
/** The buttons of the next `n` ticks read. */
const ticks = (input: InputState, n: number, bit: number) => Array.from({ length: n }, () => (input.sample().buttons & bit) !== 0);

describe('a quick click between two ticks (G1)', () => {
  it('pulls the trigger for the next tick read, once', async () => {
    const { input } = await make();
    expect(ticks(input, 1, BUTTON_FIRE)).toEqual([false]);
    // Down and up before a tick reads it: it was lost before, now the next tick has it, and only that one.
    click();
    expect(ticks(input, 3, BUTTON_FIRE)).toEqual([true, false, false]);
    // Held across ticks, as before: every tick while it is down.
    mouse('pointerdown', 1);
    expect(ticks(input, 3, BUTTON_FIRE)).toEqual([true, true, true]);
    mouse('pointerup', 0);
    expect(ticks(input, 2, BUTTON_FIRE)).toEqual([false, false]);
    // Two ticks read in one frame (a low frame rate): a click between frames fires the first of them.
    click();
    expect(ticks(input, 2, BUTTON_FIRE)).toEqual([true, false]);
  });

  it('touch: a quick tap of Fire is kept the same way', async () => {
    const { input } = await make(false);
    input.setTouchEngaged(true);
    input.virtualAction('fire', true);
    input.virtualAction('fire', false);
    expect(ticks(input, 2, BUTTON_FIRE)).toEqual([true, false]);
  });

  it('a pair in hand on touch: the quick tap pulls both triggers, as a held Fire does', async () => {
    const { input } = await make(false);
    input.setTouchEngaged(true);
    input.pairTrigger = true;
    input.virtualAction('fire', true);
    input.virtualAction('fire', false);
    const b = input.sample().buttons;
    expect([(b & BUTTON_FIRE) !== 0, (b & BUTTON_ALT) !== 0]).toEqual([true, true]);
    expect(input.sample().buttons & (BUTTON_FIRE | BUTTON_ALT)).toBe(0);
  });

  it("the click that takes the mouse doesn't shoot", async () => {
    // "Click to fight": the mouse isn't taken yet, the click lands on the canvas (it is a press of fire there, so a
    // held button would still count once the mouse is taken).
    const { input, canvas } = await make(false);
    click(canvas);
    expect(input.sample().buttons).toBe(0);
    // The mouse comes after the click: the first ticks in play don't fire.
    (document as unknown as { pointerLockElement: unknown }).pointerLockElement = canvas;
    expect(ticks(input, 2, BUTTON_FIRE)).toEqual([false, false]);
  });

  it('a click kept while in play is dropped when play stops before a tick reads it', async () => {
    const { input, canvas } = await make();
    click();
    (document as unknown as { pointerLockElement: unknown }).pointerLockElement = null;
    expect(input.sample().buttons).toBe(0);
    (document as unknown as { pointerLockElement: unknown }).pointerLockElement = canvas;
    expect(ticks(input, 1, BUTTON_FIRE)).toEqual([false]);
  });

  it("a click that picks from the weapon wheel doesn't shoot, then or after", async () => {
    let now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const { input } = await make();
    // Hold Tab: the wheel opens.
    key('keydown', 'Tab');
    now += 250;
    input.frame(1 / 60);
    expect(input.wheelOpen).toBe(true);
    // The click picks (and is latched: no shot until it's let go).
    click();
    expect(input.wheelOpen).toBe(false);
    expect(input.takeWheelClose()).toBe(true);
    key('keyup', 'Tab');
    expect(ticks(input, 1, BUTTON_FIRE)).toEqual([false]);
    input.frame(1 / 60);
    expect(ticks(input, 2, BUTTON_FIRE)).toEqual([false, false]);
    // The next click shoots.
    click();
    expect(ticks(input, 1, BUTTON_FIRE)).toEqual([true]);
  });
});

describe('crouch: toggle or hold (M2)', () => {
  it('Toggle (the default): a press crouches, the next stands, as before', async () => {
    const { input } = await make();
    key('keydown', 'KeyC');
    key('keyup', 'KeyC');
    expect(ticks(input, 3, BUTTON_CROUCH)).toEqual([true, true, true]);
    key('keydown', 'KeyC');
    key('keyup', 'KeyC');
    expect(ticks(input, 2, BUTTON_CROUCH)).toEqual([false, false]);
  });

  it('Hold: crouched while the key is down, standing once it is let go', async () => {
    saveCombatPrefs({ crouch: 'hold' });
    const { input } = await make();
    key('keydown', 'KeyC');
    expect(ticks(input, 3, BUTTON_CROUCH)).toEqual([true, true, true]);
    key('keyup', 'KeyC');
    expect(ticks(input, 2, BUTTON_CROUCH)).toEqual([false, false]);
    // A quick tap that no tick saw still crouches for one tick (a slide from a sprint starts on it).
    key('keydown', 'KeyC');
    key('keyup', 'KeyC');
    expect(ticks(input, 3, BUTTON_CROUCH)).toEqual([true, false, false]);
  });

  it('Hold: jumping gets you up while the key is still down; the next press crouches again', async () => {
    saveCombatPrefs({ crouch: 'hold' });
    const { input } = await make();
    key('keydown', 'KeyC');
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([true]);
    key('keydown', 'Space');
    const jumped = input.sample().buttons;
    expect([(jumped & BUTTON_JUMP) !== 0, (jumped & BUTTON_CROUCH) !== 0]).toEqual([true, false]);
    key('keyup', 'Space');
    expect(ticks(input, 2, BUTTON_CROUCH)).toEqual([false, false]);
    key('keyup', 'KeyC');
    key('keydown', 'KeyC');
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([true]);
    key('keyup', 'KeyC');
  });

  it("Hold: the window losing the keys (its key's release never comes) stands you up", async () => {
    saveCombatPrefs({ crouch: 'hold' });
    const { input } = await make();
    key('keydown', 'KeyC');
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([true]);
    window.dispatchEvent(new Event('blur'));
    expect(ticks(input, 2, BUTTON_CROUCH)).toEqual([false, false]);
  });

  it("Hold: touch's Crouch button is still a toggle", async () => {
    saveCombatPrefs({ crouch: 'hold' });
    const { input } = await make(false);
    input.setTouchEngaged(true);
    input.virtualAction('crouch', true);
    input.virtualAction('crouch', false);
    expect(ticks(input, 2, BUTTON_CROUCH)).toEqual([true, true]);
    input.virtualAction('crouch', true);
    input.virtualAction('crouch', false);
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([false]);
  });

  it('a change of the setting applies from the next press', async () => {
    const { input } = await make();
    key('keydown', 'KeyC');
    key('keyup', 'KeyC');
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([true]);
    saveCombatPrefs({ crouch: 'hold' });
    // Still the toggle's crouch until the key is pressed again; that press is a hold.
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([true]);
    key('keydown', 'KeyC');
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([true]);
    key('keyup', 'KeyC');
    expect(ticks(input, 1, BUTTON_CROUCH)).toEqual([false]);
  });
});

describe('the respawn key', () => {
  // The match refuses it for five seconds after an enemy's hit (shared: respawnUnderFire.test.ts): a held key must not
  // go off by itself as they run out, and the press after them must count.
  it('one press asks once, held or not, and the next press asks again: keyboard', async () => {
    const { input } = await make();
    key('keydown', 'KeyK');
    expect(ticks(input, 3, BUTTON_RESPAWN)).toEqual([true, false, false]);
    key('keyup', 'KeyK');
    key('keydown', 'KeyK');
    expect(ticks(input, 2, BUTTON_RESPAWN)).toEqual([true, false]);
  });

  it('one press asks once, held or not, and the next press asks again: controller', async () => {
    let down = false;
    vi.stubGlobal('navigator', {
      getGamepads: () => [
        { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down && i === 13, value: down && i === 13 ? 1 : 0 })) },
      ],
    });
    const { input } = await make();
    const asks = (held: boolean) => {
      down = held;
      input.frame(0.016);
      return (input.sample().buttons & BUTTON_RESPAWN) !== 0;
    };
    expect([false, true, true, true, false, true, true].map(asks)).toEqual([false, true, false, false, false, true, false]);
    vi.unstubAllGlobals();
  });
});
