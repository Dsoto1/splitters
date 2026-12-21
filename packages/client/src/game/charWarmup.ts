/**
 * Characters' maps and shaders at the load, not mid-fight (QUEUE Bugs "Character textures and shaders built mid-fight";
 * docs/perf/2026-12-10-char-warmup.md, docs/LOADING.md "Characters' maps in play").
 *
 * The owner's St. Jasper's recording (r1208, 65 players) had characters' maps going to the card in the middle of the
 * fight, in bursts as bodies came near or spawned: steps of a 2048 map's size in the texture memory, about one every two
 * seconds and up to seven in one second (the sharp copies of near bodies, characterTextures.ts), and on a slow load the
 * looks whose files came after the start. Now:
 *
 * - **a character's map over 1024 is cut to 1024 before the transcoder** (characterTextures.ts dropKtx2Levels), not after
 *   it: three quarters of a colour map's transcode was a level the card never got, so the looks come in sooner;
 * - **the warm-up builds one body of each kind of surface first** (`warmupList`): a body's shaders depend on its
 *   materials, not on its look, so a match of more looks than warm-up bodies still builds every program;
 * - **every other warm-up body stands far off** (WARM_FAR_ROW), so the low-detail meshes' programs are built too;
 * - **your own body's sharp maps** (2048) are made with the warm-up, as it wears them from its first frame;
 * - **what still comes in during play** (a near body's sharp copy, a look whose file came after the start) goes to the
 *   card **one map a frame** (`UploadSpread`), never several in one frame.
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

/**
 * Where the warm-up stands each of its bodies: near, or WARM_FAR_ROW back (past the low-detail distance, so a body's
 * low-detail meshes and their shadows are drawn). Each kind of surface takes its rows in turn (its first body near, the
 * next far…), and a kind with bodies in one row only gets one more, a copy of its first, in the other: each kind's full
 * and low-detail programs are built before play. (Every other body far, by list place, left a kind with one body in
 * one row: a training range's NPC mannequin near only, and the first one seen past 18 m built its program in the fight;
 * e2e warmvariants.)
 */
export function warmupPlaces<T>(list: readonly T[], kindOf: (spec: T) => string | null): { spec: T; far: boolean }[] {
  const out: { spec: T; far: boolean }[] = [];
  const kinds = new Map<string, { first: T; near: boolean; far: boolean }>();
  list.forEach((spec, i) => {
    const k = kindOf(spec) ?? `#${i}`;
    const seen = kinds.get(k);
    const far = !!seen && !seen.far;
    if (seen) seen[far ? 'far' : 'near'] = true;
    else kinds.set(k, { first: spec, near: true, far: false });
    out.push({ spec, far });
  });
  for (const k of kinds.values()) {
    if (!k.far) out.push({ spec: k.first, far: true });
    else if (!k.near) out.push({ spec: k.first, far: false });
  }
  return out;
}

/**
 * How far behind the warm-up's near row its far bodies stand (m): past the low-detail distance (content/characters.ts
 * LOD_DISTANCE, 18 m, further through a scope), so a body's low-detail meshes and their shadows are drawn and their
 * programs built before play.
 */
export const WARM_FAR_ROW = 40;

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
