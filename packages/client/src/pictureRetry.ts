import { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { EngineStore } from '@babylonjs/core/Engines/engineStore';
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture';

/**
 * A plain picture that doesn't load (jpg, webp, png: Babylon loads them through an <img>) is asked for again, and a
 * picture of our own stands in for one that never comes. Babylon asks three more times for the files it fetches itself
 * (compressed pictures), but only once for an <img>, and then draws its red and black checkerboard: one lost request,
 * and a wall, the ground or the whole horizon was that board for as long as the page was open
 * (docs/verify/2026-12-23-lane-b-next-5, "A picture that can't be fetched").
 *
 * Now: again after SOON_MS (the engine's own three waits), while the loading screen waits for it as for any other
 * picture; then it counts as failed and its stand-in shows; then again after LATE_MS, and at once when the browser is
 * back online. A picture that comes so late goes into the texture its stand-in was in: what is drawn with it changes,
 * and no material or program is made. A texture thrown away (its map or its scene left) takes its waits with it.
 */
export const SOON_MS: readonly number[] = [500, 1000, 2000];
const LATE_MS: readonly number[] = [10_000, 30_000];
const WAITS_MS: readonly number[] = [...SOON_MS, ...LATE_MS];

const pixel = (png: string) => `data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAA${png}`;
/** Middle grey, its alpha in the middle too: a detail map (surfaces/) keeps half its normal there, and half is level. */
const GREY = pixel('C0lEQVR42mNoAAIABQUCAT/3Vd0AAAAASUVORK5CYII=');
/** A normal map's level surface: grey would lean every point of it the same way and light it wrong. */
const LEVEL = pixel('DUlEQVR42mNoaPj/HwAGggL/bOBDIwAAAABJRU5ErkJggg==');
/** Nothing at all, for what is only there where its picture says: a glow, an effect, a leaf. Grey would be a square. */
const NOTHING = pixel('C0lEQVR42mNgAAIAAAUAAen63NgAAAAASUVORK5CYII=');

/** What stands in for the picture at `url`, by its name (public/textures, env, vfx). */
export function standInFor(url: string): string {
  if (/_emission\.|(^|\/)vfx\/|(^|\/)leaves\./.test(url)) return NOTHING;
  return /_n(ormal)?\./.test(url) ? LEVEL : GREY;
}

type LoadImage = typeof AbstractEngine._FileToolsLoadImage;
type Loaded = Parameters<LoadImage>[1];
type Failed = Parameters<LoadImage>[2];

/** The pictures waiting for their next try, as what to do when the browser is back online. */
const waiting = new Set<() => void>();
let installed = false;

/** Once a page, before the first picture is asked for (engine.ts). */
export function installPictureRetry(): void {
  if (installed) return;
  installed = true;
  EngineStore.FallbackTexture = GREY;
  globalThis.addEventListener?.('online', () => {
    for (const now of [...waiting]) now();
  });
  const load: LoadImage = AbstractEngine._FileToolsLoadImage;
  AbstractEngine._FileToolsLoadImage = (input, onLoad, onError, offline, mime, bitmap, engine) => {
    const ask = (loaded: Loaded, failed: Failed) => load(input, loaded, failed, offline, mime, bitmap, engine);
    // The texture it is for: made and noted by the engine just before it asks (abstractEngine.pure.js, _createTextureBase).
    const texture = engine?.getLoadedTexturesCache().at(-1);
    // Not a picture inside a model, not a stand-in; and WebGPU fetches its pictures itself, with the same three waits.
    const file = typeof input === 'string' && !/^(data|blob):/.test(input) && texture?.url === input && !engine!._features.forceBitmapOverHTMLImageElement;
    return file ? keepAsking(input, texture, ask, onLoad, onError) : ask(onLoad, onError);
  };
}

function keepAsking(url: string, texture: InternalTexture, ask: (loaded: Loaded, failed: Failed) => ReturnType<LoadImage>, onLoad: Loaded, onError: Failed): ReturnType<LoadImage> {
  let failures = 0;
  let standsIn = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let why: Parameters<Failed> = [];
  const dispose = texture.dispose;

  const stop = () => {
    clearTimeout(timer);
    waiting.delete(online);
  };
  const again = () => {
    stop();
    ask(loaded, failed);
  };
  const online = () => {
    failures = Math.min(failures, SOON_MS.length); // (The late waits once more: a line just back may still lose one.)
    again();
  };
  /** Counted as failed: the engine puts the stand-in into the texture, or, with the texture gone, only clears up. */
  const giveIn = () => {
    if (standsIn) return;
    standsIn = true;
    if (texture._hardwareTexture) console.warn('picture failed to load, a stand-in shows until it comes:', url);
    EngineStore.FallbackTexture = standInFor(url);
    onError(...why);
    EngineStore.FallbackTexture = GREY;
    // (An address of its own, not the stand-in's: a copy of a material made meanwhile finds its picture by it, and would
    // otherwise take the first other one that is missing. And not the picture's: whoever asks for that one next, a match
    // after MapMaker, asks anew instead of sharing the grey. A lost graphics context goes by _originalUrl.)
    texture.url = `missing:${url}`;
    texture._originalUrl = url;
  };
  const loaded: Loaded = (img) => {
    if (failures) {
      texture.dispose = dispose;
      texture.url = url; // (The stand-in's, if it was in: a lost graphics context loads the picture again from here.)
    }
    onLoad(img); // (Nothing between: a picture that comes at once goes the way it always went.)
  };
  const failed: Failed = (...said) => {
    why = said;
    const wait = WAITS_MS[failures++];
    if (failures > SOON_MS.length || !texture._hardwareTexture) giveIn();
    if (!texture._hardwareTexture) return;
    waiting.add(online);
    if (wait !== undefined) timer = setTimeout(again, wait);
    texture.dispose = () => {
      dispose.call(texture);
      if (texture._hardwareTexture) return; // (Another still holds it.)
      stop();
      giveIn();
    };
  };
  return ask(loaded, failed);
}
