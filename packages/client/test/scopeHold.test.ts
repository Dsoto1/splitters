import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUTTON_SPRINT, BUTTON_ZOOM } from '@tiletrigger/shared';
import { SCOPE_FEEL } from '../src/game/scopeFeel.ts';
import { ScopeHold } from '../src/game/scopeHold.ts';

/**
 * A scope in one player's hands (docs/GUNPLAY_SPEC.md §15, "Scope feel"): every player at one screen has the sway, the
 * breath and the scope's shadow, each their own; and a controller holds breath while L3 is down, standing still too.
 */
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const player = (holdingBreath = false) => {
  const aim = { yaw: 1, pitch: 0.1, holdingBreath, overShoulder: false };
  const hud = { breath: 1, spent: false, box: [0, 0, 0], setBreath: (b: number, s: boolean) => void ((hud.breath = b), (hud.spent = s)), setEyeBox: (...b: number[]) => void (hud.box = b) };
  return { aim, hud, scope: new ScopeHold() };
};
const DT = 1 / 60;
/** How far the aim wanders over `seconds` at the scope. */
const wander = (p: ReturnType<typeof player>, seconds: number): number => {
  const yaws: number[] = [];
  for (let t = 0; t < seconds; t += DT) {
    p.scope.step(DT, true, p.aim, p.hud);
    yaws.push(p.aim.yaw);
  }
  return Math.max(...yaws) - Math.min(...yaws);
};

describe('the scope in hand (ScopeHold)', () => {
  it('drifts the aim by the sway, steadies it while breath is held, and gives the aim back where it was', () => {
    const free = player();
    const held = player(true);
    const [a, b] = [wander(free, 3), wander(held, 3)];
    expect(a).toBeGreaterThan(SCOPE_FEEL.sway);
    expect(b).toBeLessThan(a * 0.5);
    expect(held.hud.breath).toBeLessThan(0.2);
    expect(free.hud.breath).toBe(1);
    held.scope.step(1, true, held.aim, held.hud);
    expect(held.hud.spent).toBe(true);
    // Out of the scope the aim stays as it is.
    const yaw = free.aim.yaw;
    free.scope.step(DT, false, free.aim, free.hud);
    expect(free.aim.yaw).toBe(yaw);
  });

  it('is each player\'s own: one running out of breath leaves the other\'s full', () => {
    const [one, two] = [player(true), player()];
    for (let i = 0; i < 300; i++) for (const p of [one, two]) p.scope.step(DT, true, p.aim, p.hud);
    expect([one.hud.spent, two.hud.spent, two.hud.breath]).toEqual([true, false, 1]);
  });

  it('slides the shadow with a turn and lets it settle; away from the eye it is left alone', () => {
    const p = player(true);
    const frame = (turn: number, up = true) => {
      p.aim.yaw += turn;
      p.scope.step(DT, up, p.aim, p.hud);
      p.scope.stepEyeBox(DT, 0.3, up ? { yaw: p.aim.yaw, pitch: p.aim.pitch } : null, false, p.aim, p.hud);
      return Math.abs(p.hud.box[0]!);
    };
    for (let i = 0; i < 60; i++) frame(0);
    const still = Math.abs(p.scope.eyeBox.x);
    let most = 0;
    for (let i = 0; i < 12; i++) most = Math.max(most, frame(0.03));
    expect(most).toBeGreaterThan(still + 0.05);
    for (let i = 0; i < 60; i++) frame(0);
    expect(Math.abs(p.scope.eyeBox.x)).toBeLessThan(most / 2);
    const box = [...p.hud.box];
    frame(0.03, false);
    expect(p.hud.box).toEqual(box);
  });
});

describe('breath with a controller (L3)', () => {
  it('is held while L3 is down through a scope, standing still too, and starts no sprint', async () => {
    let now = 1000;
    const held = new Set<number>();
    const stick = { y: 0 };
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('navigator', { getGamepads: () => [{ connected: true, mapping: 'standard', axes: [0, stick.y, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.has(i), value: held.has(i) ? 1 : 0 })) }] });
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', Object.assign(new EventTarget(), { pointerLockElement: null }));
    const { InputState } = await import('../src/game/input.ts');
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    input.setTouchEngaged(true);
    const [LT, L3] = [6, 10];
    const step = (...down: number[]) => {
      now += 16;
      held.clear();
      for (const d of down) held.add(d);
      input.frame(0.016);
      return input.sample().buttons;
    };
    input.breathScope = true;
    step();
    step(LT);
    expect(input.holdingBreath).toBe(false);
    for (let i = 0; i < 5; i++) expect(step(LT, L3) & BUTTON_ZOOM).toBeTruthy();
    expect(input.holdingBreath).toBe(true);
    step(LT);
    expect(input.holdingBreath).toBe(false);
    // Walking: the same, and no sprint when the scope comes down.
    stick.y = -1;
    step(LT, L3);
    expect(input.holdingBreath).toBe(true);
    step(LT);
    expect(input.holdingBreath).toBe(false);
    expect(step() & BUTTON_SPRINT).toBe(0);
    // Without the aim L3 sprints, a scope in hand or not; a controller gone holds nothing.
    step(L3);
    expect(step() & BUTTON_SPRINT).toBeTruthy();
    step(LT, L3);
    expect(input.holdingBreath).toBe(true);
    input.rebasePad();
    expect(input.holdingBreath).toBe(false);
    input.dispose();
  });
});
