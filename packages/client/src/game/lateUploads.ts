import { uploadSpread, type UploadSpread } from './charWarmup.ts';
import { governor } from './frameGovernor.ts';

/**
 * Pictures that reach the card after the start gate go one a frame, behind characters' maps (docs/perf/2026-12-10-
 * char-warmup.md, "Step 2"; docs/LOADING.md, "Characters' maps in play").
 *
 * On a slow machine the start comes before the warm-up's files are in (the gate's 25 s cap; the host's own start wait
 * starts the match whether a slow player is ready or not): the guns' maps (JPEG and PNG inside their GLBs, three to a
 * gun, uploaded whole with their mipmaps; vehicles', gear and props' alike) then landed in play wherever their decode
 * finished, up to seven in one frame. Characters' own maps already wait for a frame of their own (charWarmup.ts
 * UploadSpread, Babylon's KTX2 upload); every other picture uploaded in play now waits here and goes through that same
 * spreader one at a time, only on a frame when no character's map is waiting (a body still a capsule matters more than a
 * gun's map a frame late: in one queue, a slow machine's characters waited behind a hundred gun maps), and less often
 * while the frame governor says frames run late (`imageEvery`). The cap itself stays as it is (see the perf note).
 *
 * Babylon uploads a decoded picture in its engine's `_prepareWebGLTexture` (the bind, `texImage2D`, the mipmaps, then
 * the texture's onLoad); nothing waits on it synchronously, so the call is put off whole. A texture freed while it
 * waited is skipped by Babylon's own check (no hardware texture: its pending mark is cleared). Compressed files (KTX2,
 * DDS) take other paths and are left alone. Before the gate and after the match nothing waits.
 */

/** The engine's picture upload, as Babylon calls it: (texture, extension, scene, img, invertY, noMipmap, isCompressed, …). */
export type PrepareTexture = (texture: unknown, extension: string, scene: unknown, img: unknown, invertY: unknown, noMipmap: unknown, isCompressed: unknown, ...rest: unknown[]) => void;

/** At most this many frames between two pictures, with the frame governor at its most. */
export const IMAGE_EVERY_MAX = 4;

/** Every how many frames a picture may go at governor level `level` (0: every frame, 1: every IMAGE_EVERY_MAX). */
export function imageEvery(level: number): number {
  return 1 + Math.round(Math.max(0, Math.min(1, level)) * (IMAGE_EVERY_MAX - 1));
}

/** The pictures waiting for the card in play (one page's: the spreader is the page's). */
export class LateImages {
  private readonly waiting: (() => void)[] = [];
  private inTurn = false;
  private since = 0;
  /** For the perf tools: pictures that waited, and the most waiting at once. */
  readonly stats = { spread: 0, mostWaiting: 0 };

  constructor(
    private readonly spread: Pick<UploadSpread, 'active' | 'pending' | 'turn'>,
    /** The frame governor's level now (0 in a driven page). */
    private readonly level: () => number = () => 0,
  ) {}

  get pending(): number {
    return this.waiting.length;
  }

  /** An upload: at once while the spreader is off, else in its turn. */
  put(go: () => void): void {
    if (!this.spread.active) return go();
    this.stats.spread++;
    this.waiting.push(go);
    this.stats.mostWaiting = Math.max(this.stats.mostWaiting, this.waiting.length);
  }

  /** Once a frame, after the spreader's own: the next picture asks for a turn when no character's map waits. */
  frame(): void {
    if (!this.spread.active) return this.flush();
    this.since++;
    if (this.inTurn || !this.waiting.length || this.spread.pending > 0 || this.since < imageEvery(this.level())) return;
    this.since = 0;
    this.inTurn = true;
    const go = this.waiting.shift()!;
    void this.spread.turn().then(() => {
      this.inTurn = false;
      go();
    });
  }

  /** Everything waiting goes now (the match is over). */
  flush(): void {
    for (const go of this.waiting.splice(0)) go();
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
    // (Compressed files: at once, as Babylon does.)
    if (args[6]) return upload.apply(this, args);
    late.put(() => upload.apply(this, args));
  };
  return true;
}

/** The page's pictures in play (beside charWarmup.ts uploadSpread, the page's one spreader). */
export const lateImages = new LateImages(uploadSpread, () => governor.level);
