import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorCodes, RuntimeError } from '@babylonjs/core/Misc/error';
import { CORE_LOOKS } from '@tiletrigger/shared';
import { MenuScene } from '../src/frontend/menuScene.ts';

// `waits`: the pauses asked for (none is waited out), `meanwhile`: what happens during the next one. `table`: whether the weapon table comes.
const { waits, meanwhile, table } = vi.hoisted(() => ({ waits: [] as number[], meanwhile: [] as (() => void)[], table: { comes: true } }));
vi.mock('../src/content/retryLoad.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/content/retryLoad.ts');
  return { ...real, madeLater: <T>(make: () => Promise<T>, wanted: () => boolean) => real.madeLater(make, wanted, real.LATE_MS, async (ms) => (waits.push(ms), meanwhile.shift()?.())) };
});
vi.mock('../src/weaponTableLoader.ts', async (orig) => {
  const real = (await orig()) as typeof import('../src/weaponTableLoader.ts');
  return { ...real, loadWeaponTable: () => (table.comes ? real.loadWeaponTable() : Promise.reject(new TypeError('Failed to fetch dynamically imported module'))) };
});

/**
 * The character behind the menu's pages, and on Characters' stage. A connection that went away for longer than a file is tried again left nobody there
 * until another one was picked, and so did a weapon table that didn't come, though on the stage the hands are empty (2026-12-27).
 */
describe("the menu's character when something of it doesn't come", () => {
  const [ONE, OTHER] = CORE_LOOKS.filter((l) => l.whole).map((l) => l.id) as [string, string];
  const refused = () => Promise.reject(new RuntimeError('Unable to load', ErrorCodes.SceneLoaderError));
  let made: string[];
  let shown: string[];
  let create: (look: string) => Promise<unknown>;
  let scene: MenuScene;
  type Inside = { hero: Promise<unknown>; loading: { doneAt: number | null } | null; coming: number };
  const inside = () => scene as unknown as Inside;
  const body = (look: string) => ({ look, gone: false, root: { scaling: { scaleInPlace() {} }, rotation: { y: 0 }, getHierarchyBoundingVectors: () => ({ min: { y: 0 }, max: { y: 1.8 } }) }, meshes: [], dispose() { this.gone = true; } });

  beforeEach(() => {
    waits.length = 0;
    table.comes = true;
    made = [];
    shown = [];
    create = async (look) => body(look);
    scene = Object.create(MenuScene.prototype) as MenuScene;
    Object.assign(scene, {
      scene: { isDisposed: false }, look: '', token: 0, coming: 0, loading: null, leaving: [], hero: Promise.resolve(),
      characters: { filesFor: () => [], create: ({ look }: { look: string }) => (made.push(look), create(look)) },
    });
  });
  afterEach(() => (vi.useRealTimers(), vi.restoreAllMocks()));

  it('is made again later, as in a match', async () => {
    vi.spyOn(scene as never as { enter(token: number, look: string): Promise<void> }, 'enter').mockImplementation(async (_, look) => void shown.push(look));
    create = (look) => (made.length < 3 ? refused() : Promise.resolve(body(look)));
    scene.setLook(ONE);
    await inside().hero;
    expect(made).toEqual([ONE, ONE, ONE]);
    expect(waits).toEqual([10_000, 30_000]);
    expect(shown).toEqual([ONE]);
    expect(inside().coming).toBe(0);
  });

  it('is not made again once another one was picked, and one still being made then goes', async () => {
    vi.spyOn(scene as never as { enter(token: number, look: string): Promise<void> }, 'enter').mockImplementation(async (_, look) => void shown.push(look));
    // Picked while the first waits for its next try.
    create = (look) => (look === ONE ? refused() : Promise.resolve(body(look)));
    meanwhile.push(() => scene.setLook(OTHER));
    scene.setLook(ONE);
    await expect(inside().hero).rejects.toThrow('no longer asked for');
    await inside().hero;
    expect(made).toEqual([ONE, OTHER]);
    // Picked while the first is being made.
    const late = body(ONE);
    let come: (b: unknown) => void = () => undefined;
    create = (look) => (look === ONE ? new Promise((r) => (come = r)) : Promise.resolve(body(look)));
    scene.setLook(ONE);
    const first = inside().hero;
    scene.setLook(OTHER);
    come(late);
    await expect(first).rejects.toThrow('no longer asked for');
    await inside().hero;
    expect(late.gone).toBe(true);
    expect(shown).toEqual([OTHER, OTHER]);
    expect(inside().coming).toBe(0);
  });

  it('is given up in the end: its loading bar goes, and the next page that wants it asks again', async () => {
    vi.spyOn(scene as never as { enter(token: number, look: string): Promise<void> }, 'enter').mockImplementation(async (_, look) => void shown.push(look));
    create = refused;
    scene.setLook(ONE);
    await expect(inside().hero).rejects.toThrow('never came');
    expect(made).toEqual([ONE, ONE, ONE, ONE]);
    expect(inside().loading!.doneAt).not.toBe(null);
    expect(inside().coming).toBe(0);
    create = async (look) => body(look);
    scene.setLook(ONE);
    await inside().hero;
    expect(shown).toEqual([ONE]);
  });

  it("stands there with empty hands when the weapon table doesn't come, and takes the weapon once it does", async () => {
    vi.useFakeTimers();
    table.comes = false;
    const hold = vi.fn();
    const gun = { getChildMeshes: () => [], dispose() {} };
    const inner = scene as never as { arm(): Promise<void> };
    Object.assign(inner, { body: { look: ONE, anim: { hold }, meshes: [] }, stand: null, asked: 0, models: { instantiate: async () => gun } });
    await inner.arm();
    expect(hold).not.toHaveBeenCalled();
    table.comes = true;
    await vi.advanceTimersByTimeAsync(10_000);
    await vi.waitFor(() => expect(hold).toHaveBeenCalledOnce());
    expect(hold.mock.calls[0]![0]).toBe(gun);
  });
});
