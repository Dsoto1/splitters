import { inflateSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { EngineStore } from '@babylonjs/core/Engines/engineStore';
import { Scene } from '@babylonjs/core/scene';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';
import '@babylonjs/core/Misc/tools'; // (It brings Babylon's own stand-in, the red and black board, as the page does.)
import { installPictureRetry, standInFor } from '../src/pictureRetry.ts';

// A lost request left a wall, the ground or the horizon in Babylon's red and black checkerboard for as long as the page
// was open (docs/verify/2026-12-23-lane-b-next-5). Babylon's own loader and textures here, on a network that fails to
// order: only the upload to the graphics card is made up.

/** The files asked for, in order; `served` says whether the network answers. */
let asked: string[] = [];
let served: (url: string) => boolean = () => true;
const files = () => asked.filter((u) => !u.startsWith('data:'));

class NetworkImage extends EventTarget {
  width = 4;
  height = 4;
  crossOrigin: string | null = null;
  private address = '';
  get src(): string {
    return this.address;
  }
  set src(url: string) {
    this.address = url;
    asked.push(url);
    const comes = url.startsWith('data:') || served(url);
    void Promise.resolve().then(() => this.dispatchEvent(new Event(comes ? 'load' : 'error')));
  }
}

type Base = { _createTextureBase(...a: unknown[]): InternalTexture };

/** Babylon's engine without a graphics card, loading pictures as the WebGL one does (thinEngine.pure.js createTexture): the upload only notes what a texture shows. */
class PictureEngine extends NullEngine {
  readonly shows = new Map<InternalTexture, string>();
  override createTexture(...[url, noMipmap, invertY, scene, sampling, onLoad, onError, buffer, fallback]: Parameters<NullEngine['createTexture']>): InternalTexture {
    const upload = (t: InternalTexture, _ext: string, s: Scene | null, img: { src: string }) => {
      if (t._hardwareTexture) {
        this.shows.set(t, img.src);
        t.isReady = true;
      }
      s?.removePendingData(t);
      t.onLoadedObservable.notifyObservers(t);
      t.onLoadedObservable.clear();
    };
    return (this as unknown as Base)._createTextureBase(url, noMipmap, invertY, scene, sampling, onLoad, onError, upload, () => false, buffer, fallback);
  }
}

const engines: PictureEngine[] = [];
function world() {
  const engine = new PictureEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const picture = (url: string) => {
    const seen = { loads: 0, errors: 0 };
    const tex = new Texture(url, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE, () => seen.loads++, () => seen.errors++);
    const inner = tex.getInternalTexture()!;
    return { tex, inner, seen, shows: () => engine.shows.get(inner) };
  };
  return { engine, scene, picture };
}
const after = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const online = new EventTarget();

beforeEach(() => {
  asked = [];
  served = () => true;
  vi.useFakeTimers();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.stubGlobal('Image', NetworkImage);
  vi.stubGlobal('HTMLImageElement', NetworkImage);
  vi.stubGlobal('document', new EventTarget());
  vi.stubGlobal('addEventListener', online.addEventListener.bind(online));
  installPictureRetry(); // (Once a page; again it does nothing.)
});
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const WALL = '/textures/Bricks059_color.jpg?v=dev';

describe('a plain picture that does not load (pictureRetry.ts)', () => {
  it('is asked for once when it comes at once, and nothing waits', async () => {
    const { picture, scene } = world();
    const p = picture(WALL);
    expect(files()).toEqual([WALL]); // Asked for there and then,
    await Promise.resolve();
    expect(p.shows()).toBe(WALL); // and in the texture in the very step its file comes: nothing in between.
    expect(p.seen).toEqual({ loads: 1, errors: 0 });
    expect(vi.getTimerCount()).toBe(0);
    await after(60_000);
    expect(files()).toEqual([WALL]);
    expect(scene.getWaitingItemsCount()).toBe(0);
  });

  it('is asked for again after half a second, and nobody hears of the failure', async () => {
    const { picture, scene } = world();
    served = () => files().length > 1;
    const p = picture(WALL);
    await after(499);
    expect(files()).toHaveLength(1);
    expect(scene.getWaitingItemsCount()).toBe(1); // The loading screen waits for it, as for any other.
    await after(1);
    expect(p.shows()).toBe(WALL);
    expect(p.seen).toEqual({ loads: 1, errors: 0 });
    expect(files()).toHaveLength(2);
    expect(scene.getWaitingItemsCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('that never comes counts as failed after the engine\'s own three waits: our grey stands in, and the tries end', async () => {
    const { picture, scene } = world();
    served = () => false;
    const p = picture(WALL);
    await after(3499);
    expect(files()).toHaveLength(3);
    expect(p.shows()).toBeUndefined();
    await after(1);
    expect(files()).toHaveLength(4);
    expect(p.shows()).toBe(standInFor(WALL));
    expect(p.shows()).not.toContain('image/jpg'); // (Babylon's own board is a jpg.)
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(EngineStore.FallbackTexture).toBe(standInFor(WALL)); // For a picture inside a model that won't decode, too.
    expect(p.seen).toEqual({ loads: 0, errors: 1 });
    expect(scene.getWaitingItemsCount()).toBe(0); // Nothing holds the start any longer.
    await after(3_600_000);
    expect(files()).toHaveLength(6); // 10 s and 30 s later, then no more.
    expect(p.seen).toEqual({ loads: 0, errors: 1 });
    expect(vi.getTimerCount()).toBe(0);
  });

  it('that comes late goes into the very texture its stand-in was in', async () => {
    const { picture, scene } = world();
    served = () => false;
    const p = picture(WALL);
    await after(3500);
    served = () => true;
    await after(9999);
    expect(p.shows()).toBe(standInFor(WALL));
    await after(1);
    expect(p.shows()).toBe(WALL);
    expect(p.tex.getInternalTexture()).toBe(p.inner);
    expect(p.inner.url).toBe(WALL); // (A lost graphics context loads it again from there, not the grey.)
    expect(scene.getWaitingItemsCount()).toBe(0);
    await after(60_000);
    expect(files()).toHaveLength(5);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is asked for at once when the browser is back online, also long after the last try', async () => {
    const { picture } = world();
    served = () => false;
    const p = picture(WALL);
    await after(600_000);
    expect(files()).toHaveLength(6);
    online.dispatchEvent(new Event('online')); // Up, but not yet through: the late waits start again.
    await after(0);
    expect(files()).toHaveLength(7);
    served = () => true;
    await after(10_000);
    expect(p.shows()).toBe(WALL);
    online.dispatchEvent(new Event('online'));
    await after(60_000);
    expect(files()).toHaveLength(8);
  });

  it.each([['before it counts as failed', 700, 2], ['with its stand-in up', 5000, 4]])('leaves no timer and is asked for no more once its scene is left, %s', async (_when, ms, tries) => {
    const { picture, scene } = world();
    served = () => false;
    picture(WALL);
    await after(ms);
    expect(files()).toHaveLength(tries);
    expect(vi.getTimerCount()).toBe(1);
    scene.dispose();
    await after(0);
    expect(vi.getTimerCount()).toBe(0);
    online.dispatchEvent(new Event('online'));
    await after(600_000);
    expect(files()).toHaveLength(tries);
  });

  it('thrown away while it waits (MapMaker keeps its scene) leaves no timer, and the scene does not wait for it', async () => {
    const { picture, scene } = world();
    served = () => false;
    const p = picture(WALL);
    await after(100);
    p.tex.dispose();
    await after(0);
    expect(vi.getTimerCount()).toBe(0);
    expect(scene.getWaitingItemsCount()).toBe(0);
    await after(600_000);
    expect(files()).toHaveLength(1);
  });

  it('shared by two textures is kept for the one that stays', async () => {
    const { picture, engine, scene } = world();
    served = () => files().length > 1;
    const p = picture(WALL);
    const q = new Texture(WALL, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE);
    expect(q.getInternalTexture()).toBe(p.inner);
    await after(100);
    p.tex.dispose();
    await after(400);
    expect(engine.shows.get(q.getInternalTexture()!)).toBe(WALL);
  });

  // Red, green, blue and alpha of a stand-in's one point (an RGBA png of one point: its row is a 0 and the four).
  const point = (url: string) => {
    const png = Buffer.from(standInFor(url).split('base64,')[1]!, 'base64');
    const at = png.indexOf('IDAT');
    return [...inflateSync(png.subarray(at + 4, at + 4 + png.readUInt32BE(at - 4)))].slice(1);
  };
  it.each(['/textures/Bricks059_color.jpg?v=1', '/skies/dusk.jpg?v=1', '/surfaces/metal.webp?v=1', '/kit/weathering.webp?v=1', '/characters/textures/hair_1.jpg?v=1', '/env/rock.webp?v=1'])('%s: middle grey stands in', (url) => {
    expect(point(url)).toEqual([128, 128, 128, 128]);
  });
  it.each(['/textures/Bricks059_normal.jpg?v=1', '/env/bark_n.webp?v=1'])('%s: a level surface stands in (grey would tilt the light on all of it)', (url) => {
    expect(point(url)).toEqual([128, 128, 255, 255]);
  });
  it.each(['/vfx/muzzle_flash.webp?v=1', './vfx/magic_area_fx_flare_04.webp', '/env/leaves.webp?v=1', '/textures/Lava004_emission.jpg?v=1'])('%s: nothing stands in (grey would be a square in every shot, a card for a leaf, a wall that glows)', (url) => {
    expect(point(url)).toEqual([0, 0, 0, 0]);
  });

  it('is found by a copy of its material made while its stand-in shows, not another one that is missing too', async () => {
    // MapMaker builds every road and walk anew when a path changes, each with its own copy of its surface's material.
    const { engine, picture } = world();
    served = () => false;
    picture('/textures/Grass001_color.jpg?v=dev');
    const road = picture('/textures/Asphalt031_color.jpg?v=dev');
    await after(5_000);
    const copy = road.tex.clone();
    served = () => true;
    online.dispatchEvent(new Event('online'));
    await after(100);
    expect(road.shows()).toContain('Asphalt031');
    expect(engine.shows.get(copy.getInternalTexture()!)).toContain('Asphalt031'); // (Grass, so far.)
  });

  it('that never came is asked for anew by the next match in the same page, though MapMaker still holds its stand-in', async () => {
    // Leaving MapMaker puts it away and throws nothing away, and every match shares its engine and that engine's textures.
    const { engine, picture } = world();
    served = () => false;
    const maker = picture(WALL);
    await after(60_000); // Every try is over, and the server is back without the browser having been offline.
    served = () => true;
    asked = [];
    const match = new Texture(WALL, new Scene(engine), false, true, Texture.TRILINEAR_SAMPLINGMODE);
    await after(0);
    expect(files()).toEqual([WALL]);
    expect(engine.shows.get(match.getInternalTexture()!)).toBe(WALL); // (The grey, for as long as the page was open, if it shared MapMaker's.)
    maker.inner._rebuild(); // A lost graphics context asks for the picture, not for the name it was given meanwhile.
    expect(files()).toEqual([WALL, WALL]);
  });

  it('is left alone where it is no file of its own, or where the engine asks again by itself (WebGPU)', async () => {
    const { picture, engine } = world();
    served = () => false;
    picture('blob:http://localhost/1');
    await after(60_000);
    expect(files()).toHaveLength(1);
    asked = [];
    (engine as unknown as { _features: { forceBitmapOverHTMLImageElement: boolean } })._features = { ...(engine as unknown as { _features: object })._features, forceBitmapOverHTMLImageElement: true } as never;
    const load = vi.fn((_u: string, _ok: unknown, _p: unknown, _o: unknown, _b: unknown, failed: (r?: unknown, e?: unknown) => void) => void Promise.resolve().then(() => failed()));
    vi.stubGlobal('XMLHttpRequest', class { constructor() { load('', null, null, null, null, () => {}); throw new Error('no network'); } });
    expect(() => picture(WALL)).toThrow('no network');
    expect(load).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });
});
