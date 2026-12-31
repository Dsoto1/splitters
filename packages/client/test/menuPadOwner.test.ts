import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * I02 (GPT's controller audit, 2026-12-15): Player 1 keeps the menus in split screen. The menus' poll read only the
 * first connected pad, so a guest's pad plugged in at a lower index than Player 1's took the menus over: Player 1's
 * Menu and B did nothing, and the guest's A pressed the picker's focused Again.
 */

type FakePad = { index: number; connected: boolean; mapping: string; axes: number[]; buttons: { pressed: boolean; value: number }[] };
const fakePad = (index: number): FakePad => ({ index, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) });

/** inputMode.ts on a page with these pads (the browser's list, holes and all), its frames run by hand. */
async function page(list: (FakePad | null)[]) {
  vi.resetModules();
  let frames: FrameRequestCallback[] = [];
  vi.stubGlobal('navigator', { getGamepads: () => list });
  vi.stubGlobal('window', { addEventListener: () => undefined });
  vi.stubGlobal('document', { documentElement: { dataset: {} } });
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => (frames.push(f), frames.length));
  const im = await import('../src/inputMode.ts');
  const heard: [number, number][] = [];
  im.onPadPress((b, pad) => heard.push([b, pad]));
  im.installInputMode();
  const frame = () => {
    const run = frames;
    frames = [];
    for (const f of run) f(0);
  };
  /** One frame with `b` down on `pad`, then one with it up. */
  const tap = (pad: FakePad, b: number) => {
    pad.buttons[b]!.pressed = true;
    frame();
    pad.buttons[b]!.pressed = false;
    frame();
  };
  frame();
  return { im, heard, frame, tap };
}

describe('menu presses carry their controller (I02)', () => {
  afterEach(() => vi.unstubAllGlobals());

  it("Player 1's pad at a higher index still reaches the menus with a guest's pad below it, each press with its own index", async () => {
    const guest = fakePad(0);
    const p1 = fakePad(2);
    const { im, heard, tap } = await page([guest, null, p1, null]);
    tap(p1, im.PAD.b);
    tap(p1, im.PAD.start);
    tap(guest, im.PAD.a);
    expect(heard).toEqual([
      [im.PAD.b, 2],
      [im.PAD.start, 2],
      [im.PAD.a, 0],
    ]);
    expect(im.lastPadIndex()).toBe(0);
  });

  it('the d-pad repeats per controller, and the pad pressed last is the one Split screen takes as Player 1\'s', async () => {
    const low = fakePad(1);
    const high = fakePad(3);
    const { im, heard, tap } = await page([null, low, null, high]);
    tap(high, im.PAD.down);
    expect(heard).toEqual([[im.PAD.down, 3]]);
    expect(im.lastPadIndex()).toBe(3);
    tap(low, im.PAD.up);
    expect(heard.at(-1)).toEqual([im.PAD.up, 1]);
  });

  it('a button held down is one press, not one a frame', async () => {
    const p = fakePad(0);
    const list: (FakePad | null)[] = [p];
    const { im, heard, frame } = await page(list);
    p.buttons[im.PAD.a]!.pressed = true;
    frame();
    frame();
    expect(heard).toEqual([[im.PAD.a, 0]]);
  });

  it('a press that fails on some page is reported once, and the controllers go on being read', async () => {
    const reported: unknown[] = [];
    vi.stubGlobal('reportError', (e: unknown) => reported.push(e));
    const p = fakePad(0);
    const { im, heard, tap } = await page([p]);
    const off = im.onPadPress(() => {
      throw new Error('a page');
    });
    tap(p, im.PAD.down);
    tap(p, im.PAD.a);
    expect(reported).toHaveLength(2);
    off();
    tap(p, im.PAD.b);
    expect(heard).toEqual([[im.PAD.down, 0], [im.PAD.a, 0], [im.PAD.b, 0]]);
  });
});

describe("whose controller works the menus (I02: Player 1 picks the match)", () => {
  it('one player: anyone\'s, as it always was (and ?seats=2 with nobody chosen)', async () => {
    const { menuPadOwner, menuPadOk } = await import('../src/inputMode.ts');
    const owner = menuPadOwner({ couchScreen: false, couchP1Pad: null, seats: 1, lineup: null });
    expect(owner).toBeUndefined();
    expect(menuPadOk(0, owner)).toBe(true);
    expect(menuPadOk(3, owner)).toBe(true);
    expect(menuPadOwner({ couchScreen: false, couchP1Pad: null, seats: 2, lineup: null })).toBeUndefined();
  });

  it("the couch screen: Player 1's pad only, none when they came in on the keyboard", async () => {
    const { menuPadOwner, menuPadOk } = await import('../src/inputMode.ts');
    const onPad = menuPadOwner({ couchScreen: true, couchP1Pad: 2, seats: 1, lineup: null });
    expect(onPad).toBe(2);
    expect(menuPadOk(2, onPad)).toBe(true);
    expect(menuPadOk(0, onPad)).toBe(false);
    const onKeys = menuPadOwner({ couchScreen: true, couchP1Pad: null, seats: 1, lineup: null });
    expect(menuPadOk(0, onKeys)).toBe(false);
  });

  it("the Play picker and Custom match after it: still Player 1's, by the lineup the couch screen set", async () => {
    const { menuPadOwner, menuPadOk } = await import('../src/inputMode.ts');
    const owner = menuPadOwner({ couchScreen: false, couchP1Pad: 2, seats: 2, lineup: [{ pad: 2 }, { pad: 0 }] });
    expect(owner).toBe(2);
    expect(menuPadOk(0, owner)).toBe(false);
    expect(menuPadOk(2, owner)).toBe(true);
    // Player 1 on the keyboard and mouse: the guest's pad does nothing (the keyboard and mouse work as ever).
    const keys = menuPadOwner({ couchScreen: false, couchP1Pad: null, seats: 2, lineup: [{ pad: 'none' }, { pad: 0 }] });
    expect(keys).toBeNull();
    expect(menuPadOk(0, keys)).toBe(false);
  });
});
