/**
 * KTX2 maps that aren't a character's (a gun's, pickup's, vehicle's or prop's), on their way to the card
 * (docs/perf/2026-12-20-ktx2-feasibility.md; the perf session's review on notes-b). Today only characters ship KTX2,
 * so none of this runs yet: it is the loader made ready before guns and props do.
 *
 * - **Characters first on the transcoder.** Babylon has one page-wide pool of workers, first come first served. A
 *   non-character map's decode waits while any character map's decode is queued or running (before the gate too:
 *   the warm-up waits for bodies). In play, also one at a time, and at most OTHER_WAIT_MS (2 s, real time) behind
 *   characters: then it goes anyway, your own held gun first (a slow page's characters keep coming for minutes).
 *   A lost context's rebuild never waits: the restore wants every map back at once. It is known by the maps alive at
 *   the loss (RestoreList), as Babylon clears `_contextWasLost` before a KTX2 map's upload comes back.
 * - **Its upload goes in the late pictures' turn** (game/lateUploads.ts LateImages): behind character maps waiting
 *   for a frame, within each frame's budget, at once before the gate. Your own held gun goes at the head of that queue.
 *   A rebuild goes at once.
 * - **Levels over the device's cap are dropped before the transcoder** (ktx2Trim), as characters' were already dropped
 *   to 1024 in a match: the worker never decodes a level the card won't get. The same levels as before reach the card.
 */
import { CHARACTER_TEXTURE_FAR, dropKtx2Levels, imageSource, ktx2LevelsOver } from './characterTextures.ts';

/**
 * In play, how long a non-character map waits for character decodes at most (real time, not frames) before it goes
 * anyway, one at a time, your own held gun first. On a slow page character maps keep coming for minutes (the KTX2
 * fixture probe: 54 gun maps, your own among them, never reached the card in 130 s), and you would hold a gun with
 * no paint. 2 s is a guess at what a player notices on their own gun, until it is measured on hardware.
 */
export const OTHER_WAIT_MS = 2000;

/** The gate's clock (real time) and timer: the page's own, a hand-moved one in the tests. */
export interface GateClock {
  now(): number;
  later(fn: () => void, ms: number): void;
}
const pageClock: GateClock = { now: () => performance.now(), later: (fn, ms) => void setTimeout(fn, ms) };

/**
 * Who goes next on the transcoder: characters first, a non-character map one at a time in play. In play a map that has
 * waited OTHER_WAIT_MS goes even while character decodes are in flight (characters still go ahead of every map that
 * hasn't waited that long); off the match (the loading screen) maps wait for every character.
 */
export class Ktx2Gate {
  private characters = 0;
  private running = 0;
  private readonly waiting: { go: () => void; since: number; held: boolean }[] = [];

  constructor(
    private readonly inPlay: () => boolean,
    private readonly clock: GateClock = pageClock,
  ) {}

  /** Character decodes queued or running. */
  get charactersInFlight(): number {
    return this.characters;
  }

  /** Non-character decodes running (for the KTX2 probe's trace). */
  get othersRunning(): number {
    return this.running;
  }

  /** A character's decode starts: call what this returns when it ends (once; later calls do nothing). */
  character(): () => void {
    this.characters++;
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      this.characters--;
      this.next();
    };
  }

  /**
   * A non-character decode's turn: resolves when no character decode is in flight (or, in play, it has waited
   * OTHER_WAIT_MS) and, in play, no other of its own runs; your own held gun (`held`) before other maps; `restore` (a
   * lost context's rebuild) at once. Call what it resolves to when the decode ends.
   */
  async other(restore: boolean, held = false): Promise<() => void> {
    if (restore) return () => {};
    const entry = { go: () => {}, since: this.clock.now(), held };
    const turn = new Promise<void>((go) => (entry.go = go));
    // Your own held gun ahead of every other map waiting.
    const at = held ? this.waiting.findIndex((w) => !w.held) : -1;
    this.waiting.splice(at === -1 ? this.waiting.length : at, 0, entry);
    this.next();
    if (this.waiting.includes(entry) && this.inPlay()) this.clock.later(() => this.next(), OTHER_WAIT_MS);
    await turn;
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      this.running--;
      this.next();
    };
  }

  /** May this waiting map go now? */
  private mayGo(w: { since: number }): boolean {
    const play = this.inPlay();
    if (play && this.running > 0) return false;
    return this.characters === 0 || (play && this.clock.now() - w.since >= OTHER_WAIT_MS);
  }

  private next(): void {
    for (;;) {
      const i = this.waiting.findIndex((w) => this.mayGo(w));
      if (i < 0) return;
      const [w] = this.waiting.splice(i, 1);
      this.running++;
      w!.go();
    }
  }
}

/** How long after a restore the maps it waits for may still come back (then what is left is dropped). */
export const RESTORE_SETTLE_MS = 30_000;

/**
 * The KTX2 maps a lost context's restore brings back (AbstractEngine._restoreEngineAfterContextLost rebuilds every
 * texture and clears `_contextWasLost` in the same tick; a map's upload arrives later, when the flag reads false).
 * - `lost`: the KTX2 maps alive at the loss, by URL, counted (two textures can share one). A map disposed earlier isn't
 *   on it, so a later ordinary load of its URL is ordinary.
 * - `restored`: the context is back; the list keeps only the maps still alive (one disposed while it was away never
 *   comes back).
 * - `take`: an upload of a URL on the list is a restore (and comes off it). Before `restored` nothing is.
 * The restore has settled when the list is empty, or RESTORE_SETTLE_MS after `restored` at the latest: then what is left
 * (a map whose load failed) is dropped. A second loss starts the list again from the maps alive then.
 */
export class RestoreList {
  private counts = new Map<string, number>();
  private restoredAt: number | null = null;

  get size(): number {
    let n = 0;
    for (const c of this.counts.values()) n += c;
    return n;
  }

  lost(urls: Iterable<string>): void {
    this.counts = tally(urls);
    this.restoredAt = null;
  }

  restored(urls: Iterable<string>, now: number): void {
    const alive = tally(urls);
    for (const [u, c] of this.counts) {
      const keep = Math.min(c, alive.get(u) ?? 0);
      if (keep > 0) this.counts.set(u, keep);
      else this.counts.delete(u);
    }
    this.restoredAt = now;
  }

  take(url: string, now: number): boolean {
    if (this.restoredAt === null) return false;
    if (now - this.restoredAt > RESTORE_SETTLE_MS) this.counts.clear();
    const c = this.counts.get(url) ?? 0;
    if (c <= 0) return false;
    if (c === 1) this.counts.delete(url);
    else this.counts.set(url, c - 1);
    return true;
  }
}

function tally(urls: Iterable<string>): Map<string, number> {
  const m = new Map<string, number>();
  for (const u of urls) m.set(u, (m.get(u) ?? 0) + 1);
  return m;
}

/** A held tier of a gun (`<name>.medium.glb`, `<name>.high.glb`): the copy in your own hands. */
export function isHeldGunMap(url: string): boolean {
  return /\/guns\/[^/?#]+\.(medium|high)\.glb/.test(url);
}

/** What one non-character upload needs (KhronosTextureContainer2's own steps, for the tests a stand-in). */
export interface OtherUpload {
  decode: (data: Uint8Array) => Promise<unknown>;
  create: (decoded: unknown) => void;
  /** The texture was freed while it waited: nothing to upload into. */
  freed: () => boolean;
  /** A lost context's rebuild: nothing waits. */
  restore: boolean;
  /** The late pictures' queue (null: `?perfoff=latemaps`, at once). */
  late: { put(go: () => void, first?: boolean): void } | null;
  /** Your own held gun: at the head of the late queue. */
  held: boolean;
}

/** Decode in the transcoder's turn, then upload in the late pictures' turn (both at once for a rebuild). */
export async function uploadOther(gate: Ktx2Gate, data: Uint8Array, u: OtherUpload): Promise<void> {
  const release = await gate.other(u.restore, u.held);
  let decoded: unknown;
  try {
    decoded = await u.decode(data);
  } finally {
    release();
  }
  const late = u.late;
  if (late && !u.restore) await new Promise<void>((go) => late.put(go, u.held));
  if (u.freed()) return;
  u.create(decoded);
}

/**
 * A KTX2 file without the levels the card won't get: in a match a character's over CHARACTER_TEXTURE_FAR (as before),
 * and any map's over the device's cap (`cap`, deviceBudget.ts currentCap; null on desktops). `character` and `device`
 * say how many levels each rule asked for; `data` is the file itself when nothing is dropped or it can't be (not KTX2).
 */
export function ktx2Trim(file: Uint8Array, url: string, at: { inMatch: boolean; cap: number | null }): { data: Uint8Array; character: number; device: number } {
  const character = at.inMatch && imageSource(url) ? ktx2LevelsOver(file, CHARACTER_TEXTURE_FAR) : 0;
  const device = at.cap === null ? 0 : ktx2LevelsOver(file, at.cap);
  const k = Math.max(character, device);
  const smaller = k > 0 ? dropKtx2Levels(file, k) : null;
  return { data: smaller ?? file, character: smaller ? character : 0, device: smaller ? device : 0 };
}
