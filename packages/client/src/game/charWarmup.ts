/**
 * Characters warmed at the load, not mid-fight (QUEUE Bugs "Character textures and shaders built mid-fight";
 * docs/perf/2026-12-10-char-warmup.md, docs/LOADING.md "Characters ready at the start").
 *
 * The owner's St. Jasper's recording (r1208, 65 players) had characters' maps going to the card and bodies' shaders
 * built in the middle of the fight, in spikes as bodies came into view. Measured here, the cause was in the load: a
 * character's file counted as in once its meshes were, while its maps were still being transcoded (KTX2, a couple of
 * workers for the whole roster), so they reached the card one look after another through the first half minute of
 * play, and the warm-up's bodies built their shaders as their maps came in, after the start. Now:
 *
 * - **A look counts as in once its maps are on the card** (CharacterLibrary.preload waits for its textures), so the
 *   start gate waits for every look in the match, its bots included, not only the first 32 the warm-up builds;
 * - **the warm-up builds one body of each kind of surface first** (`warmupList`): the shaders a body needs depend on
 *   its materials, not on its look, so a match with more looks than warm-up bodies still builds every program;
 * - **your own body's sharp maps** (2048: characterTextures.ts) are made with the warm-up, as it wears them from the
 *   first frame;
 * - **what still comes in during play** (a look that joins later, a near body's sharp copy) goes to the card **one map a
 *   frame** (`UploadSpread`), never several in one frame.
 *
 * `?perfoff=charwarm` turns all of it off (as before).
 */

/** At most this many bodies in the warm-up (each one a body build, 10-25 ms, one a frame). */
export const WARMUP_BODIES = 32;

/**
 * The warm-up's bodies, in order: `first` (your own look) when it is in the list, then one of each surface kind not yet
 * covered, then the rest in their order, `max` in all. `kindOf` gives a look's surface kind (null: unknown, treated as
 * its own kind).
 */
export function warmupList<T>(specs: readonly T[], kindOf: (spec: T) => string | null, max = WARMUP_BODIES, first?: (spec: T) => boolean): T[] {
  const out: T[] = [];
  const taken = new Set<number>();
  const kinds = new Set<string>();
  const take = (i: number) => {
    if (taken.has(i) || out.length >= max) return;
    taken.add(i);
    out.push(specs[i]!);
    const k = kindOf(specs[i]!);
    if (k !== null) kinds.add(k);
  };
  if (first) {
    const i = specs.findIndex(first);
    if (i >= 0) take(i);
  }
  specs.forEach((s, i) => {
    const k = kindOf(s);
    if (k === null || !kinds.has(k)) take(i);
  });
  specs.forEach((_, i) => take(i));
  return out;
}

/** Map uploads let through in one frame during play. */
export const UPLOADS_PER_FRAME = 1;

/**
 * Spreads texture uploads over frames: while on (in play), each `turn()` waits for a frame of its own (`frame()`, once a
 * frame), UPLOADS_PER_FRAME a frame, first come first served. Off (the load, the menu), every turn goes at once, and
 * turning it off lets every waiting one go.
 */
export class UploadSpread {
  private readonly waiting: (() => void)[] = [];
  private used = 0;
  private on = false;
  /** For the perf tools: uploads that waited for a later frame, and the most waiting at once. */
  readonly stats = { spread: 0, now: 0, mostWaiting: 0 };

  constructor(private readonly perFrame = UPLOADS_PER_FRAME) {}

  get active(): boolean {
    return this.on;
  }

  get pending(): number {
    return this.waiting.length;
  }

  /** On in play; off lets every waiting upload go. */
  setActive(on: boolean): void {
    this.on = on;
    if (!on) this.flush();
  }

  /** Resolves when this upload may go (at once, when this frame has room or spreading is off). */
  turn(): Promise<void> {
    if (!this.on || (this.used < this.perFrame && this.waiting.length === 0)) {
      this.used++;
      this.stats.now++;
      return Promise.resolve();
    }
    this.stats.spread++;
    return new Promise<void>((go) => {
      this.waiting.push(go);
      this.stats.mostWaiting = Math.max(this.stats.mostWaiting, this.waiting.length);
    });
  }

  /** A new frame: its share of the waiting uploads go. */
  frame(): void {
    this.used = 0;
    while (this.used < this.perFrame && this.waiting.length) {
      this.used++;
      this.waiting.shift()!();
    }
  }

  private flush(): void {
    this.used = 0;
    for (const go of this.waiting.splice(0)) go();
  }
}

/** The page's one spreader (Babylon's KTX2 uploads are patched once for the page: characterTextures.ts). */
export const uploadSpread = new UploadSpread();
