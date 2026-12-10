import type { UploadSpread } from './charWarmup.ts';

/**
 * Pictures that reach the card after the start gate go one a frame (docs/perf/2026-12-10-char-warmup.md, "Step 2";
 * docs/LOADING.md, "Characters' maps in play").
 *
 * On a slow machine the gate's 25 s cap can end the load before the warm-up's files are in: the guns' maps (JPEG and
 * PNG inside their GLBs, three to a gun, uploaded whole with their mipmaps: 10-35 ms each in a software renderer) then
 * landed in play wherever their decode finished, a gun's three maps often in one frame. Characters' own maps already
 * wait for a frame of their own (charWarmup.ts UploadSpread, Babylon's KTX2 upload); this puts every other picture
 * that is uploaded in play (a late gun, prop or gear map) in the same queue, so a frame takes at most one map of any
 * kind. The cap itself stays as it is: holding the start for the last files keeps a slow line's player out of a
 * match that has begun, while a map a frame late only shows its model a frame later (Babylon draws a mesh once its
 * maps are on the card, as before).
 *
 * Babylon uploads a decoded picture in its engine's `_prepareWebGLTexture` (the bind, `texImage2D`, the mipmaps, then
 * the texture's onLoad); nothing waits on it synchronously, so the call is put off whole. A texture freed while it
 * waited is skipped by Babylon's own check (no hardware texture: its pending mark is cleared). Compressed files (KTX2,
 * DDS) take other paths and are left alone. Before the gate and after the match nothing waits (the spreader is off).
 */

/** The engine's picture upload, as Babylon calls it: (texture, extension, scene, img, invertY, noMipmap, isCompressed, …). */
export type PrepareTexture = (texture: unknown, extension: string, scene: unknown, img: unknown, invertY: unknown, noMipmap: unknown, isCompressed: unknown, ...rest: unknown[]) => void;

/** Engines whose picture uploads are spread already. */
const installed = new WeakSet<object>();

/**
 * Put `engine`'s picture uploads through `spread` while it is on (in play). Once per engine; returns false where there
 * is nothing to wrap (WebGPU, a Babylon without the method).
 */
export function spreadImageUploads(engine: object, spread: Pick<UploadSpread, 'active' | 'turn'>): boolean {
  if (installed.has(engine)) return true;
  const e = engine as { _prepareWebGLTexture?: PrepareTexture };
  const upload = e._prepareWebGLTexture;
  if (typeof upload !== 'function') return false;
  installed.add(engine);
  e._prepareWebGLTexture = function (this: unknown, ...args: Parameters<PrepareTexture>) {
    // (Compressed files and anything before the gate: at once, as Babylon does.)
    if (!spread.active || args[6]) return upload.apply(this, args);
    void spread.turn().then(() => upload.apply(this, args));
  };
  return true;
}
