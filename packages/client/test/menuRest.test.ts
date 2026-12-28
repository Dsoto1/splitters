import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { MenuScene } from '../src/frontend/menuScene.ts';

describe("the menu's scene while nobody sees it (under Match Setup's opaque page, frontEnd.ts; the stage of Characters out of view, design/stage.ts)", () => {
  let menu: MenuScene;
  let render: ReturnType<typeof vi.spyOn>;
  let now = 1000;
  /** So many frames of the page: how many of them were drawn. */
  const drawn = (frames: number) => {
    render.mockClear();
    for (let i = 0; i < frames; i++, now += 1000 / 60) menu.frame(1 / 60);
    return render.mock.calls.length;
  };
  /** Whoever was asked for last is on their way until this, and then can't be had. */
  let end = async () => {};

  beforeEach(() => {
    menu = new MenuScene(new NullEngine());
    render = vi.spyOn(menu.scene, 'render').mockImplementation(() => undefined);
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.spyOn(menu.characters, 'create').mockImplementation(() => new Promise((_, no) => {
      end = () => (no(new Error('not to be had')), new Promise((r) => setTimeout(r)));
    }));
  });
  afterEach(() => {
    menu.dispose();
    vi.restoreAllMocks();
  });

  it('draws until whoever is on their way is there, then rests; seen again, its next frame is drawn', async () => {
    menu.cover(true);
    expect(drawn(20)).toBe(3);
    // (The canvas has another size, and is empty then.)
    vi.spyOn(menu.scene.getEngine(), 'getRenderWidth').mockReturnValue(390);
    expect(drawn(20)).toBe(3);
    // (A body just built waits for frames, hidden: compile, appear.)
    menu.setLook('core.flamingo');
    expect(drawn(20)).toBe(20);
    await end();
    expect(drawn(20)).toBe(2);
    menu.cover(false);
    expect(drawn(20)).toBe(20);
  });

  it('sees the loading bar out first, where there is one', async () => {
    const bar = { style: { opacity: '' }, firstElementChild: null, parentElement: null };
    menu.setLoadBar(bar as unknown as HTMLElement);
    menu.cover(true);
    menu.setLook('core.flamingo');
    drawn(60);
    expect(Number(bar.style.opacity)).toBe(1);
    await end();
    expect(drawn(60)).toBeLessThan(30);
    expect(Number(bar.style.opacity)).toBe(0);
  });

  it('has the camera glide back from where it was going, as ever', () => {
    const x = () => menu.scene.activeCamera!.position.x;
    menu.setShot('home');
    drawn(200);
    const home = x();
    menu.setShot('side');
    menu.cover(true);
    drawn(20);
    menu.setShot('home');
    menu.cover(false);
    drawn(1);
    expect(Math.abs(x() - home)).toBeGreaterThan(1.1);
    drawn(200);
    expect(Math.abs(x() - home)).toBeLessThan(0.2);
  });
});

describe('a figure that can’t be had (menuScene.ts, said on the stage of Characters)', () => {
  const lost = Object.assign(new Error('no line'), { errorCode: 4000 });
  let menu: MenuScene;
  let said: boolean[];
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    menu = new MenuScene(new NullEngine());
    said = [];
    menu.onMissing = () => said.push(menu.missing);
  });
  afterEach(() => {
    menu.dispose();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('is told the first time a file of it fails, not after the minutes it is asked for again; nobody else stands there under its name', async () => {
    const create = vi.spyOn(menu.characters, 'create').mockRejectedValue(lost);
    const before = { dispose: vi.fn() };
    Object.assign(menu, { body: { look: 'core.flamingo', anim: before, meshes: [] } });
    menu.setLook('core.juno');
    expect([said, before.dispose.mock.calls.length]).toEqual([[], 0]);
    await vi.advanceTimersByTimeAsync(0);
    expect([said, before.dispose.mock.calls.length]).toEqual([[true], 1]);
    // By itself once more after ten seconds; and at once where one asks for it.
    await vi.advanceTimersByTimeAsync(10_000);
    expect(create).toHaveBeenCalledTimes(2);
    menu.again('core.juno');
    expect([said, create.mock.calls.length]).toEqual([[true, false], 3]);
    await vi.advanceTimersByTimeAsync(0);
    expect(said).toEqual([true, false, true]);
    // Somebody else is asked for: nothing is said of this one any more, nor asked for.
    create.mockReturnValue(new Promise(() => undefined));
    menu.setLook('core.rio');
    expect(said).toEqual([true, false, true, false]);
    await vi.advanceTimersByTimeAsync(200_000);
    expect([said.length, create.mock.calls.length]).toEqual([4, 4]);
  });
});
