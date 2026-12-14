import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.window ??= new EventTarget();
  g.document ??= Object.assign(new EventTarget(), { pointerLockElement: null });
});

/** Frozen solid by chill (shared sim/frost.ts; the session sets InputState.lookHeld): the look holds still. */
describe('frozen solid: the look holds', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('a stick held right turns you, but not while lookHeld', async () => {
    vi.stubGlobal('navigator', {
      getGamepads: () => [{ connected: true, mapping: 'standard', axes: [0, 0, 1, 0.5], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }],
    });
    const { InputState } = await import('../src/game/input.ts');
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    input.setTouchEngaged(true);
    input.frame(0.016);
    const turned = input.yaw;
    expect(turned).not.toBe(0);
    input.lookHeld = true;
    const pitch = input.pitch;
    for (let i = 0; i < 10; i++) input.frame(0.016);
    expect(input.yaw).toBe(turned);
    expect(input.pitch).toBe(pitch);
    input.lookHeld = false;
    input.frame(0.016);
    expect(input.yaw).not.toBe(turned);
    input.dispose();
  });
});
