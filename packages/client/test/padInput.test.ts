import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BUTTON_ALT, BUTTON_CROUCH, BUTTON_DODGE, BUTTON_FIRE, BUTTON_JUMP, BUTTON_LEAN_LEFT, BUTTON_LEAN_RIGHT, BUTTON_PRONE, BUTTON_RESPAWN, BUTTON_THROW, BUTTON_USE, BUTTON_ZOOM, PING } from '@tiletrigger/shared';

beforeAll(() => {
  const g = globalThis as unknown as Record<string, unknown>;
  g.window ??= new EventTarget();
  g.document ??= Object.assign(new EventTarget(), { pointerLockElement: null });
});

const A = 0, B = 1, LT = 6, R3 = 11, DOWN = 13, LEFT = 14, RIGHT = 15;

describe('controller: d-pad lean while aiming, B for crouch and prone', () => {
  let now = 1000;
  const held = new Set<number>();
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    held.clear();
  });

  async function make() {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('navigator', {
      getGamepads: () => [
        { connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.has(i), value: held.has(i) ? 1 : 0 })) },
      ],
    });
    const { InputState } = await import('../src/game/input.ts');
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    input.setTouchEngaged(true);
    return input;
  }
  /** One frame with these buttons down, `ms` later; returns the sampled buttons. */
  const step = (input: Awaited<ReturnType<typeof make>>, ms: number, ...down: number[]) => {
    now += ms;
    held.clear();
    for (const d of down) held.add(d);
    input.frame(ms / 1000);
    return input.sample().buttons;
  };

  it('LT held: the d-pad leans while held, and no weapon switch comes of it', async () => {
    const input = await make();
    step(input, 16, LT);
    expect(step(input, 16, LT, LEFT) & BUTTON_LEAN_LEFT).toBe(BUTTON_LEAN_LEFT);
    expect(step(input, 16, LT, RIGHT) & BUTTON_LEAN_RIGHT).toBe(BUTTON_LEAN_RIGHT);
    expect(step(input, 16, LT) & (BUTTON_LEAN_LEFT | BUTTON_LEAN_RIGHT)).toBe(0);
    step(input, 16);
    expect(input.takeWheel()).toBe(0);
    input.dispose();
  });

  it('without the aim, left and right are the previous and next weapon, and nothing leans', async () => {
    const input = await make();
    expect(step(input, 16, RIGHT) & (BUTTON_LEAN_LEFT | BUTTON_LEAN_RIGHT)).toBe(0);
    step(input, 16);
    expect(input.takeWheel()).toBe(1);
    step(input, 16, LEFT);
    step(input, 16);
    expect(input.takeWheel()).toBe(-1);
    input.dispose();
  });

  it('LT let go while the d-pad is held: the lean stops and no weapon switch is made', async () => {
    const input = await make();
    step(input, 16, LT);
    step(input, 16, LT, LEFT);
    expect(step(input, 16, LEFT) & BUTTON_LEAN_LEFT).toBe(0);
    step(input, 16);
    expect(input.takeWheel()).toBe(0);
    input.dispose();
  });

  it('the d-pad pressed, then LT: no switch and no lean', async () => {
    const input = await make();
    step(input, 16, RIGHT);
    expect(step(input, 16, RIGHT, LT) & BUTTON_LEAN_RIGHT).toBe(0);
    step(input, 16, LT);
    step(input, 16);
    expect(input.takeWheel()).toBe(0);
    input.dispose();
  });

  it('toggled aim counts as aiming', async () => {
    const { saveCombatPrefs } = await import('../src/game/combatPrefs.ts');
    saveCombatPrefs({ aim: 'toggle' });
    const input = await make();
    step(input, 16, LT);
    step(input, 16); // LT let go, the aim stays on
    expect(step(input, 16, RIGHT) & BUTTON_LEAN_RIGHT).toBe(BUTTON_LEAN_RIGHT);
    step(input, 16);
    expect(input.takeWheel()).toBe(0);
    input.dispose();
    saveCombatPrefs({ aim: 'hold' });
  });

  it('a tap of B is crouch, held 0.4 s it is prone, and A stands you up', async () => {
    const input = await make();
    step(input, 16, B);
    expect(step(input, 100, B)).toBe(0);
    expect(step(input, 16) & BUTTON_CROUCH).toBe(BUTTON_CROUCH);
    expect(step(input, 16, B) & BUTTON_CROUCH).toBe(BUTTON_CROUCH);
    step(input, 16);
    expect(step(input, 16) & BUTTON_CROUCH).toBe(0);
    step(input, 16, B);
    step(input, 450, B);
    const b = step(input, 16, B);
    expect(b & BUTTON_PRONE).toBe(BUTTON_PRONE);
    expect(b & BUTTON_CROUCH).toBe(0);
    // Let go: stays prone (not a crouch toggle on top).
    expect(step(input, 16) & BUTTON_PRONE).toBe(BUTTON_PRONE);
    step(input, 16, A);
    expect(step(input, 16) & BUTTON_PRONE).toBe(0);
    input.dispose();
  });

  it('swimming, B held is a dive for as long as it is down: no prone, and no crouch once let go', async () => {
    const input = await make();
    // Crouched by the toggle on the way in: in the water that is off.
    step(input, 16, B);
    step(input, 16);
    input.swimming = true;
    expect(step(input, 16) & BUTTON_CROUCH).toBe(0);
    step(input, 16, B);
    for (let i = 0; i < 60; i++) expect(step(input, 16, B) & (BUTTON_CROUCH | BUTTON_PRONE)).toBe(BUTTON_CROUCH);
    // Let go in the water, or ashore.
    expect(step(input, 16) & (BUTTON_CROUCH | BUTTON_PRONE)).toBe(0);
    step(input, 16, B);
    step(input, 16, B);
    input.swimming = false;
    step(input, 16, B);
    step(input, 16);
    expect(step(input, 16) & (BUTTON_CROUCH | BUTTON_PRONE)).toBe(0);
    input.dispose();
  });

  it('B while LT aims is Dodge, at once and once: it never crouches or goes prone', async () => {
    const input = await make();
    step(input, 16, LT);
    expect(step(input, 16, LT, B) & BUTTON_DODGE).toBe(BUTTON_DODGE);
    // Sent once per press, like Use; held past the prone time, still nothing more.
    expect(step(input, 16, LT, B) & BUTTON_DODGE).toBe(0);
    expect(step(input, 450, LT, B) & (BUTTON_PRONE | BUTTON_CROUCH)).toBe(0);
    expect(step(input, 16, LT) & (BUTTON_CROUCH | BUTTON_PRONE | BUTTON_DODGE)).toBe(0);
    // Without the aim, B is the crouch as before (no dodge).
    step(input, 16);
    expect(step(input, 16, B) & BUTTON_DODGE).toBe(0);
    expect(step(input, 16) & BUTTON_CROUCH).toBe(BUTTON_CROUCH);
    // Crouched and aiming, B again: Dodge (a roll, in the sim), and the crouch stays on.
    step(input, 16, LT);
    const roll = step(input, 16, LT, B);
    expect(roll & BUTTON_DODGE).toBe(BUTTON_DODGE);
    expect(roll & BUTTON_CROUCH).toBe(BUTTON_CROUCH);
    expect(step(input, 16, LT) & BUTTON_CROUCH).toBe(BUTTON_CROUCH);
    input.dispose();
  });

  // PAD-ALT (the owner, 24 December 2026): LT + D-pad down is the second trigger; while aiming the press never asks for a respawn.
  const EXTRA = BUTTON_RESPAWN | BUTTON_THROW | BUTTON_USE | BUTTON_FIRE;

  it('LT + D-pad down is the second trigger while held, and nothing else', async () => {
    const input = await make();
    expect(step(input, 16, LT) & BUTTON_ALT).toBe(0);
    for (let i = 0; i < 3; i++) expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | BUTTON_ZOOM | EXTRA)).toBe(BUTTON_ALT | BUTTON_ZOOM);
    // The d-pad let go first: the aim goes on.
    expect(step(input, 16, LT) & (BUTTON_ALT | BUTTON_ZOOM | EXTRA)).toBe(BUTTON_ZOOM);
    expect(step(input, 16) & (BUTTON_ALT | BUTTON_ZOOM | EXTRA)).toBe(0);
    input.dispose();
  });

  it('LT let go first: the second trigger ends, and the d-pad still down asks for nothing until pressed again', async () => {
    const input = await make();
    step(input, 16, LT);
    step(input, 16, LT, DOWN);
    for (let i = 0; i < 3; i++) expect(step(input, 16, DOWN) & (BUTTON_ALT | EXTRA)).toBe(0);
    // Aimed again with it still held: a new press is needed.
    expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | EXTRA)).toBe(0);
    step(input, 16, LT);
    expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | EXTRA)).toBe(BUTTON_ALT);
    input.dispose();
  });

  it('both pressed in one reading: aiming, so no respawn', async () => {
    const { saveCombatPrefs } = await import('../src/game/combatPrefs.ts');
    for (const aim of ['hold', 'toggle'] as const) {
      saveCombatPrefs({ aim });
      const input = await make();
      expect(step(input, 16, LT, DOWN) & EXTRA, aim).toBe(0);
      expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | EXTRA), aim).toBe(BUTTON_ALT);
      input.dispose();
    }
    saveCombatPrefs({ aim: 'hold' });
  });

  it('D-pad down without aiming asks for a respawn as before, also with LT pressed after it', async () => {
    const input = await make();
    expect(step(input, 16, DOWN) & (BUTTON_RESPAWN | BUTTON_ALT)).toBe(BUTTON_RESPAWN);
    expect(step(input, 16, DOWN) & (BUTTON_RESPAWN | BUTTON_ALT)).toBe(0);
    expect(step(input, 16, LT, DOWN) & (BUTTON_RESPAWN | BUTTON_ALT)).toBe(0);
    input.dispose();
  });

  it('a toggled aim: D-pad down alone is the second trigger; with the aim put away again it is the respawn', async () => {
    const { saveCombatPrefs } = await import('../src/game/combatPrefs.ts');
    saveCombatPrefs({ aim: 'toggle' });
    const input = await make();
    step(input, 16, LT);
    step(input, 16);
    expect(step(input, 16, DOWN) & (BUTTON_ALT | BUTTON_ZOOM | EXTRA)).toBe(BUTTON_ALT | BUTTON_ZOOM);
    // LT puts the aim away with the d-pad still down: over, and no respawn.
    expect(step(input, 16, LT, DOWN) & (BUTTON_ZOOM | EXTRA)).toBe(0);
    expect(step(input, 16, DOWN) & (BUTTON_ALT | EXTRA)).toBe(0);
    step(input, 16);
    expect(step(input, 16, DOWN) & (BUTTON_ALT | BUTTON_RESPAWN)).toBe(BUTTON_RESPAWN);
    input.dispose();
    saveCombatPrefs({ aim: 'hold' });
  });

  it('a pair, a raised shield or a melee weapon in hand: LT is the second trigger as before, D-pad down adds nothing and asks for no respawn', async () => {
    for (const pair of [true, false]) {
      const input = await make();
      input.altTrigger = true;
      input.pairTrigger = pair;
      expect(step(input, 16, LT) & (BUTTON_ALT | EXTRA)).toBe(BUTTON_ALT);
      expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | EXTRA)).toBe(BUTTON_ALT);
      expect(step(input, 16, DOWN) & (BUTTON_ALT | EXTRA)).toBe(0);
      input.dispose();
    }
  });

  it('in a vehicle: no second trigger from the d-pad, and no respawn while LT is held', async () => {
    const input = await make();
    input.inVehicle = true;
    step(input, 16, LT);
    expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | EXTRA)).toBe(0);
    input.dispose();
  });

  it('the controller unplugged with the second trigger held: let go, and held again as it comes back it fires nothing', async () => {
    const input = await make();
    step(input, 16, LT);
    step(input, 16, LT, DOWN);
    input.rebasePad();
    expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | EXTRA)).toBe(0);
    expect(step(input, 16, LT, DOWN) & (BUTTON_ALT | EXTRA)).toBe(0);
    input.dispose();
  });

  it('R3: a tap is the camera, when let go; held 0.4 s it is the fire mode, once, and no camera', async () => {
    const input = await make();
    const views: string[] = [];
    input.onAction.set('thirdPerson', () => views.push('third'));
    input.onAction.set('vehicleCamera', () => views.push('vehicle'));
    step(input, 16, R3);
    expect(views).toEqual([]);
    step(input, 100, R3);
    step(input, 16);
    expect(views).toEqual(['third']);
    expect(input.takeFireModeSwitch()).toBe(false);
    step(input, 16, R3);
    step(input, 390, R3);
    expect(input.takeFireModeSwitch()).toBe(false);
    step(input, 16, R3);
    expect(input.takeFireModeSwitch()).toBe(true);
    step(input, 900, R3);
    step(input, 16);
    expect(input.takeFireModeSwitch()).toBe(false);
    expect(views).toEqual(['third']);
    input.dispose();
  });

  it('R3 in a vehicle is its camera at once, as before; got in or out with it held, nothing more comes of it', async () => {
    const input = await make();
    const views: string[] = [];
    input.onAction.set('thirdPerson', () => views.push('third'));
    input.onAction.set('vehicleCamera', () => views.push('vehicle'));
    input.inVehicle = true;
    step(input, 16, R3);
    expect(views).toContain('vehicle');
    const n = views.length;
    input.inVehicle = false;
    step(input, 500, R3);
    step(input, 16);
    step(input, 16, R3);
    input.inVehicle = true;
    step(input, 16, R3);
    input.inVehicle = false;
    step(input, 500, R3);
    step(input, 16);
    expect(views.length).toBe(n);
    expect(input.takeFireModeSwitch()).toBe(false);
    input.dispose();
  });

  it('a pad without the standard layout is told once; a standard pad says nothing', async () => {
    const input = await make();
    const notes: string[] = [];
    input.onNotice = (t) => notes.push(t);
    vi.stubGlobal('navigator', { getGamepads: () => [{ id: 'odd pad', connected: true, mapping: '', axes: [], buttons: [] }] });
    input.checkPadMapping();
    input.checkPadMapping();
    input.frame(0.016);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toContain('standard layout');
    vi.stubGlobal('navigator', { getGamepads: () => [{ id: 'good', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: [] }] });
    input.checkPadMapping();
    expect(notes).toHaveLength(1);
    input.dispose();
  });
});

describe('controller: Menu pauses, View shows the scores, the stick has its own sensitivity', () => {
  let now = 1000;
  const held = new Set<number>();
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    held.clear();
  });
  async function make(axes: number[] = [0, 0, 0, 0]) {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('navigator', {
      getGamepads: () => [{ connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.has(i), value: held.has(i) ? 1 : 0 })) }],
    });
    const { InputState } = await import('../src/game/input.ts');
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    input.setTouchEngaged(true);
    return input;
  }
  const tick = (input: Awaited<ReturnType<typeof make>>, ...down: number[]) => {
    now += 16;
    held.clear();
    for (const d of down) held.add(d);
    input.frame(0.016);
  };

  it('Menu lets the pointer go (the pause menu opens), once per press; View shows the scoreboard while held', async () => {
    const exit = vi.fn();
    (document as unknown as { exitPointerLock: () => void }).exitPointerLock = exit;
    const input = await make();
    tick(input);
    tick(input, 9);
    tick(input, 9);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(input.scoreboardShown).toBe(false);
    // Held past a tap's length (PAD_TAP_MS), View is the scoreboard, and the whole map stays shut.
    const map = vi.fn();
    input.onAction.set('bigMap', map);
    tick(input, 8);
    expect(input.scoreboardShown).toBe(false);
    for (let i = 0; i < 14; i++) tick(input, 8);
    expect(input.scoreboardShown).toBe(true);
    tick(input);
    expect(input.scoreboardShown).toBe(false);
    expect(map).not.toHaveBeenCalled();
    input.dispose();
  });

  it('a quick tap of View opens the whole map (and again puts it away), without the scoreboard', async () => {
    const input = await make();
    const map = vi.fn();
    input.onAction.set('bigMap', map);
    tick(input);
    for (let n = 1; n <= 2; n++) {
      tick(input, 8);
      tick(input, 8);
      expect(input.scoreboardShown).toBe(false);
      tick(input);
      expect(map).toHaveBeenCalledTimes(n);
    }
    input.dispose();
  });

  it("taps and holds go by the controller's own clock where it is given one, whatever the page's says", async () => {
    const input = await make();
    const map = vi.fn();
    input.onAction.set('bigMap', map);
    // Its own clock goes 30 ms a poll; the page's a second a frame (by the page's, every press would be a hold).
    let at = 5000;
    input.padClock = () => (at += 30);
    const slow = (...down: number[]) => {
      now += 1000;
      held.clear();
      for (const d of down) held.add(d);
      input.frame(0.1);
    };
    slow();
    slow(8);
    slow(8);
    expect(input.scoreboardShown).toBe(false);
    slow();
    expect(map).toHaveBeenCalledTimes(1);
    expect(input.scoreboardShown).toBe(false);
    input.dispose();
  });

  it('d-pad up: with no wheel to hold for it marks at once; with the ping wheel on a tap marks and a hold opens the wheel', async () => {
    const UP = 12;
    const input = await make();
    tick(input);
    tick(input, UP);
    expect(input.sample().say).toBe(PING);
    tick(input);
    expect(input.sample().say).toBeUndefined();
    // The ping wheel may open: the mark waits for the button to come up (it may be a hold).
    input.pingOn = true;
    tick(input, UP);
    expect(input.sample().say).toBeUndefined();
    tick(input);
    expect(input.sample().say).toBe(PING);
    expect(input.wheelOpen).toBe(false);
    // Held past a tap: the ping wheel, by the controller; letting go takes its pick and marks nothing by itself.
    for (let i = 0; i < 13; i++) tick(input, UP);
    expect(input.wheelOpen).toBe(true);
    expect(input.wheelKind).toBe('ping');
    expect(input.wheelOpener).toBe('pad');
    expect(input.wheelLatched).toBe(false);
    tick(input);
    expect(input.wheelOpen).toBe(false);
    expect(input.takePingClose()).toBe(true);
    expect(input.sample().say).toBeUndefined();
    // Leading a fireteam, the hold is the order wheel instead.
    input.ordersOn = true;
    for (let i = 0; i < 13; i++) tick(input, UP);
    expect(input.wheelKind).toBe('order');
    tick(input);
    expect(input.takeOrderClose()).toBe(true);
    input.dispose();
  });

  it("a wheel opened from another stays up with no button held: A takes its pick without a jump, d-pad up lets it go", async () => {
    const UP = 12;
    const input = await make();
    input.chatOn = true;
    tick(input);
    expect(input.openWheelFrom('pad', 'chat')).toBe(true);
    expect(input.wheelLatched).toBe(true);
    for (let i = 0; i < 20; i++) tick(input);
    expect(input.wheelOpen).toBe(true);
    // A picks; held on for a few frames, it still isn't a jump.
    tick(input, A);
    expect(input.wheelOpen).toBe(false);
    expect(input.takeChatClose()).toBe(true);
    expect(input.sample().buttons & BUTTON_JUMP).toBe(0);
    tick(input, A);
    expect(input.sample().buttons & BUTTON_JUMP).toBe(0);
    // Let go and pressed again, A jumps as ever.
    tick(input);
    tick(input, A);
    expect(input.sample().buttons & BUTTON_JUMP).toBe(BUTTON_JUMP);
    tick(input);
    input.sample();
    // D-pad up lets the wheel go with no pick, and marks nothing.
    expect(input.openWheelFrom('pad', 'chat')).toBe(true);
    tick(input);
    tick(input, UP);
    expect(input.wheelOpen).toBe(false);
    expect(input.takeChatClose()).toBe(false);
    tick(input);
    expect(input.sample().say).toBeUndefined();
    input.dispose();
  });

  it('the stick turns at its own speed, not the mouse slider; the dead zone is its own', async () => {
    const { loadMousePrefs } = await import('../src/game/input.ts');
    expect(loadMousePrefs()).toMatchObject({ padLook: 1, padZoom: 1, padDeadzone: 0.15 });
    const turn = async (mouse: Partial<{ sensitivity: number; padLook: number; padDeadzone: number }>, axes: number[]) => {
      const input = await make(axes);
      input.mouse = { ...input.mouse, ...mouse };
      input.yaw = 0;
      tick(input);
      const y = input.yaw;
      input.dispose();
      return y;
    };
    const base = await turn({}, [0, 0, 1, 0]);
    expect(base).toBeGreaterThan(0);
    expect(await turn({ sensitivity: 3 }, [0, 0, 1, 0])).toBeCloseTo(base, 9);
    expect(await turn({ padLook: 2 }, [0, 0, 1, 0])).toBeCloseTo(base * 2, 9);
    expect(await turn({}, [0, 0, 0.2, 0])).toBeGreaterThan(0);
    expect(await turn({ padDeadzone: 0.3 }, [0, 0, 0.2, 0])).toBe(0);
  });

  it("Roulette's death screen: the d-pad goes along the cards, A takes one, X rerolls", async () => {
    const { ROULETTE_SAY_PICK, ROULETTE_SAY_REROLL } = await import('@tiletrigger/shared');
    const input = await make();
    const [A, X, LEFT, RIGHT] = [0, 2, 14, 15];
    const press = (b: number) => (tick(input, b), tick(input), input.sample().say);
    input.spectating = true;
    expect([press(A), press(X)]).toEqual([undefined, undefined]);
    input.roulettePick = 3;
    input.rouletteReroll = true;
    // (Pressed as they come up: it was a jump.)
    expect(press(A)).toBeUndefined();
    for (let i = 0; i < 32; i++) tick(input);
    expect(press(RIGHT)).toBeUndefined();
    expect(input.rouletteCursor).toBe(1);
    expect(press(X)).toBe(ROULETTE_SAY_REROLL);
    press(LEFT);
    press(LEFT);
    expect(input.rouletteCursor).toBe(2);
    expect(press(A)).toBe(ROULETTE_SAY_PICK + 2);
    // Taken: the next offer begins at the first card again.
    input.roulettePick = 0;
    tick(input);
    expect(input.rouletteCursor).toBe(0);
    input.dispose();
  });

  it('Stick feel: Classic unless Quick is chosen; Quick turns the way the stick is pushed, and speeds up at the rim but not with LT held', async () => {
    const { loadMousePrefs, saveMousePrefs } = await import('../src/game/mousePrefs.ts');
    expect(loadMousePrefs().padFeel).toBe('classic');
    const turned = async (padFeel: 'classic' | 'quick', axes: number[], frames: number, ...down: number[]) => {
      const input = await make(axes);
      input.mouse = { ...input.mouse, padFeel };
      input.yaw = input.pitch = 0;
      for (let i = 0; i < frames; i++) tick(input, ...down);
      const at = { x: input.yaw, y: -input.pitch };
      input.dispose();
      return at;
    };
    const slant = [0, 0, Math.cos(0.26), Math.sin(0.26)]; // (15 degrees under level.)
    const [classic, quick] = [await turned('classic', slant, 5), await turned('quick', slant, 5)];
    expect(classic.y / classic.x).toBeLessThan(0.02);
    expect(quick.y / quick.x).toBeCloseTo(Math.tan(0.26) * 0.75, 3);
    const [hip, aimed] = [await turned('quick', [0, 0, 1, 0], 40), await turned('quick', [0, 0, 1, 0], 40, LT)];
    expect(hip.x).toBeGreaterThan(aimed.x * 1.2);
    // Kept in the browser with the other stick settings.
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
    saveMousePrefs({ ...loadMousePrefs(), padFeel: 'quick' });
    expect(loadMousePrefs().padFeel).toBe('quick');
  });
});

describe('a controller gone and back, or replaced, fires nothing it held (GPT audit I03)', () => {
  let now = 1000;
  const held = new Set<number>();
  let id = 'Pad A';
  let here = true;
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    held.clear();
    id = 'Pad A';
    here = true;
  });
  async function make() {
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('navigator', {
      getGamepads: () => (here ? [{ index: 0, id, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: held.has(i), value: held.has(i) ? 1 : 0 })) }] : [null]),
    });
    const { InputState } = await import('../src/game/input.ts');
    const input = new InputState(new EventTarget() as unknown as HTMLCanvasElement);
    input.setTouchEngaged(true);
    return input;
  }
  const tick = (input: Awaited<ReturnType<typeof make>>, ...down: number[]) => {
    now += 16;
    held.clear();
    for (const d of down) held.add(d);
    input.frame(0.016);
  };
  const VIEW = 8;
  const unplug = (index = 0) => window.dispatchEvent(Object.assign(new Event('gamepaddisconnected'), { gamepad: { index } }));

  it('View held, unplugged and back within a poll with nothing held: no tap of the map', async () => {
    const input = await make();
    const map = vi.fn();
    input.onAction.set('bigMap', map);
    tick(input);
    tick(input, VIEW);
    // (Between two polls: the browser says it went, and it is back with View let go.)
    unplug();
    tick(input);
    tick(input);
    expect(map).not.toHaveBeenCalled();
    // A real tap afterwards still opens it.
    tick(input, VIEW);
    tick(input);
    expect(map).toHaveBeenCalledTimes(1);
    input.dispose();
  });

  it('View held, gone for a poll, back let go: no tap; another controller at its index with View held: no tap either', async () => {
    const input = await make();
    const map = vi.fn();
    input.onAction.set('bigMap', map);
    tick(input);
    tick(input, VIEW);
    here = false;
    tick(input);
    here = true;
    tick(input);
    expect(map).not.toHaveBeenCalled();
    tick(input, VIEW);
    id = 'Pad B';
    tick(input);
    tick(input);
    expect(map).not.toHaveBeenCalled();
    input.dispose();
  });

  it('another controller\'s index going leaves this one alone', async () => {
    const input = await make();
    input.padChoice = 0;
    const map = vi.fn();
    input.onAction.set('bigMap', map);
    tick(input);
    tick(input, VIEW);
    unplug(2);
    tick(input);
    expect(map).toHaveBeenCalledTimes(1);
    input.dispose();
  });
});
