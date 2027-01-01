import { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { uploadSpread, type UploadSpread } from './charWarmup.ts';
import { governor } from './frameGovernor.ts';

/**
 * Pictures that reach the card after the start gate go a few milliseconds' worth a frame, behind characters' maps (docs/perf/2026-12-10-
 * char-warmup.md, "Step 2"; docs/LOADING.md, "Characters' maps in play").
 *
 * On a slow machine the start comes before the warm-up's files are in (the gate's 25 s cap; the host's own start wait
 * starts the match whether a slow player is ready or not): the guns' maps (JPEG and PNG inside their GLBs, three to a
 * gun, uploaded whole with their mipmaps; vehicles', gear and props' alike) then landed in play wherever their decode
 * finished, up to seven in one frame. Characters' own maps already wait for a frame of their own (charWarmup.ts
 * UploadSpread, Babylon's KTX2 upload); every other picture uploaded in play now waits here and goes within each
 * frame's budget (IMAGE_BUDGET_MS: the first, then more while it lasts), only on a frame when no character's map is
 * waiting (a body still a capsule matters more than a gun's map a frame late: in one queue, a slow machine's characters
 * waited behind a hundred gun maps), less while the frame governor says frames run late, and past IMAGE_MAX_WAIT_MS a
 * couple more a frame whatever the frame. The cap itself stays as it is (see the perf note).
 *
 * Babylon uploads a decoded picture in its engine's `_prepareWebGLTexture` (the bind, `texImage2D`, the mipmaps, then
 * the texture's onLoad); outside a lost context's rebuild nothing waits on it synchronously, so the call is put off whole. A texture freed while it
 * waited is skipped by Babylon's own check (no hardware texture: its pending mark is cleared). Compressed files (KTX2,
 * DDS) take other paths and are left alone. Before the gate and after the match nothing waits.
 *
 * A picture inside a model is also decoded beside the page first (`decodeBeside`, `?perfoff=picbeside`): Babylon gives the
 * card an <img>, and Chrome decodes a JPEG only as it is uploaded, on the page itself. The 2048 map of a gun new in your
 * hands held one picture of a match some 33 ms (docs/perf/2026-12-28-stj-fight, "The owner's recording of 13:03").
 */

/** The engine's picture upload, as Babylon calls it: (texture, extension, scene, img, invertY, noMipmap, isCompressed, …). */
export type PrepareTexture = (texture: unknown, extension: string, scene: unknown, img: unknown, invertY: unknown, noMipmap: unknown, isCompressed: unknown, ...rest: unknown[]) => void;

/** Each frame's time for pictures (ms), with the frame governor at rest: a frame takes at least one, then more while under it. */
export const IMAGE_BUDGET_MS = 4;
/** At most this many frames between two pictures, with the frame governor at its most. */
export const IMAGE_EVERY_MAX = 4;
/**
 * The longest a picture waits (ms): a model's file isn't in (Babylon's loader waits for its maps) until its pictures
 * are, so a flood of them (a big map's props and vehicles after a slow start, at a software renderer's few frames a
 * second) goes on in arrival order a second late rather than holding a model back for half a minute.
 */
export const IMAGE_MAX_WAIT_MS = 1000;
/**
 * Pictures past IMAGE_MAX_WAIT_MS let through in one frame beyond its budget: at a slow machine's two or three frames a
 * second a second is two frames, and every overdue picture at once stacked up to nine in a frame again.
 */
export const IMAGE_LATE_PER_FRAME = 2;

/** Every how many frames pictures may go at governor level `level` (0: every frame, 1: every IMAGE_EVERY_MAX). */
export function imageEvery(level: number): number {
  return 1 + Math.round(Math.max(0, Math.min(1, level)) * (IMAGE_EVERY_MAX - 1));
}

/** The frame's time for pictures at governor level `level` (ms): IMAGE_BUDGET_MS at rest, none past the first at its most. */
export function imageBudget(level: number): number {
  return IMAGE_BUDGET_MS * (1 - Math.max(0, Math.min(1, level)));
}

/** The pictures waiting for the card in play (one page's: the spreader is the page's). */
export class LateImages {
  private readonly waiting: { go: () => void; at: number }[] = [];
  private since = 0;
  /** For the perf tools: pictures that waited, those that went at their longest wait, and the most waiting at once. */
  readonly stats = { spread: 0, late: 0, mostWaiting: 0 };

  constructor(
    private readonly spread: Pick<UploadSpread, 'active' | 'pending'>,
    /** The frame governor's level now (0 in a driven page). */
    private readonly level: () => number = () => 0,
    private readonly now: () => number = () => performance.now(),
  ) {}

  get pending(): number {
    return this.waiting.length;
  }

  /**
   * An upload: at once while the spreader is off, else in a frame's turn. `first`: at the head of the queue (your own
   * held gun's KTX2 maps, content/ktx2Uploads.ts), still behind characters' maps.
   */
  put(go: () => void, first = false): void {
    if (!this.spread.active) return go();
    this.stats.spread++;
    if (first) this.waiting.unshift({ go, at: this.now() });
    else this.waiting.push({ go, at: this.now() });
    this.stats.mostWaiting = Math.max(this.stats.mostWaiting, this.waiting.length);
  }

  /**
   * Once a frame, after the spreader's own: no picture while a character's map waits (characters first); else the
   * first, and more while the frame's budget lasts; and up to IMAGE_LATE_PER_FRAME that waited IMAGE_MAX_WAIT_MS,
   * whatever the frame.
   */
  frame(): void {
    if (!this.spread.active) return this.flush();
    this.since++;
    const t0 = this.now();
    const level = this.level();
    if (this.waiting.length && this.spread.pending === 0 && this.since >= imageEvery(level)) {
      this.since = 0;
      const budget = imageBudget(level);
      do this.waiting.shift()!.go();
      while (this.waiting.length && this.now() - t0 < budget);
    }
    for (let n = 0; n < IMAGE_LATE_PER_FRAME && this.waiting.length && t0 - this.waiting[0]!.at >= IMAGE_MAX_WAIT_MS; n++) {
      this.stats.late++;
      this.waiting.shift()!.go();
    }
  }

  /** Everything waiting goes now (the match is over). */
  flush(): void {
    for (const w of this.waiting.splice(0)) w.go();
  }
}

/** Engines whose picture uploads are spread already. */
const installed = new WeakSet<object>();

/**
 * Put `engine`'s picture uploads through `late` while its spreader is on (in play). Once per engine; returns false where
 * there is nothing to wrap (WebGPU, a Babylon without the method).
 */
export function spreadImageUploads(engine: object, late: LateImages): boolean {
  if (installed.has(engine)) return true;
  const e = engine as { _prepareWebGLTexture?: PrepareTexture };
  const upload = e._prepareWebGLTexture;
  if (typeof upload !== 'function') return false;
  installed.add(engine);
  e._prepareWebGLTexture = function (this: unknown, ...args: Parameters<PrepareTexture>) {
    // (Compressed files: at once, as Babylon does. And while a lost context is rebuilt: Babylon makes each texture
    // again through a stand-in and swaps it in at once, so a stand-in's upload put off would find it emptied.)
    if (args[6] || (this as { _contextWasLost?: boolean })._contextWasLost) return upload.apply(this, args);
    late.put(() => {
      upload.apply(this, args);
      const img = args[3] as ImageBitmap;
      // (On the card now, or its texture freed while it waited: the decoded copy, 16 MB for a 2048 map, goes at once.)
      if (beside.delete(img)) img.close();
    });
  };
  return true;
}

type LoadImage = typeof AbstractEngine._FileToolsLoadImage;

/** The pictures decoded beside the page, until they are on the card. */
const beside = new WeakSet<object>();
let besideInstalled = false;

/**
 * While `spread` is on (in play), a JPEG inside a model is decoded by the browser beside the page (createImageBitmap on
 * the file's bytes), not on the page as it is uploaded. The same pixels: no alpha, no colour profile applied, as Babylon
 * uploads an <img>. Anything else goes Babylon's way: other files, a picture stored upside down (a decoded one can't be
 * turned as it is uploaded), WebGPU (it decodes so itself), a lost context's rebuild, and a browser that can't.
 */
export function decodeBeside(spread: Pick<UploadSpread, 'active'>): void {
  if (besideInstalled || typeof createImageBitmap !== 'function') return;
  besideInstalled = true;
  const load: LoadImage = AbstractEngine._FileToolsLoadImage;
  AbstractEngine._FileToolsLoadImage = (input, onLoad, onError, offline, mime, bitmap, engine) => {
    const asBefore = () => load(input, onLoad, onError, offline, mime, bitmap, engine);
    const e = engine as (AbstractEngine & { _contextWasLost?: boolean }) | null | undefined;
    if (!spread.active || mime !== 'image/jpeg' || !ArrayBuffer.isView(input) || !e || e._contextWasLost || e._features.forceBitmapOverHTMLImageElement) return asBefore();
    // The texture it is for: made and noted by the engine just before it asks (abstractEngine.pure.js, _createTextureBase).
    if (e.getLoadedTexturesCache().at(-1)?.invertY !== false) return asBefore();
    createImageBitmap(new Blob([input as Uint8Array<ArrayBuffer>], { type: mime }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).then((img) => {
      beside.add(img);
      onLoad(img);
    }, asBefore);
    return null as unknown as ReturnType<LoadImage>;
  };
}

/** The page's pictures in play (beside charWarmup.ts uploadSpread, the page's one spreader). */
export const lateImages = new LateImages(uploadSpread, () => governor.level);
