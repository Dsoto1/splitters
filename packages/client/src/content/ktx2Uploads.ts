/**
 * KTX2 maps that aren't a character's (a gun's, pickup's, vehicle's or prop's), on their way to the card
 * (docs/perf/2026-12-20-ktx2-feasibility.md; the perf session's review on notes-b). Today only characters ship KTX2,
 * so none of this runs yet: it is the loader made ready before guns and props do.
 *
 * - **The gate owns the transcoder's queue, characters first.** Babylon has one page-wide pool of workers, first come
 *   first served, so the gate hands it at most its worker count of KTX2 decodes at once (characters' too) and picks
 *   the next: in play a map that has waited OTHER_WAIT_MS (2 s, real time; your own held gun first), then characters,
 *   then other maps. A slot never stays free while something waits.
 *   A lost context's rebuild goes right after the characters', ahead of every other map, and to the card at once. It is known by the maps alive at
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

/** One decode waiting for its turn at the gate. */
interface Waiting {
  go: () => void;
  since: number;
  held: boolean;
  /** Handed over for having waited OTHER_WAIT_MS in play. */
  aged?: boolean;
}

/**
 * Who goes next on the transcoder. Babylon's KTX2 pool is first come, first served, so whatever is handed to it goes in
 * that order: the gate owns the queue and hands it at most `slots` decodes at once (its worker count, so nothing waits
 * inside it), picking the next one itself:
 * 1. in play, a non-character map that has waited OTHER_WAIT_MS (real time), your own held gun first: one at a time
 *    (on a one-worker pool never twice in a row while a character waits), so a backlog of aged maps (the loading
 *    screen's) never holds the characters back either;
 * 2. a character map (first come, first served among them);
 * 3. any other map, your own held gun first.
 * After a lost context the characters' rebuilds go first, then every non-character rebuild, ahead of maps waiting from
 * before (counted like any decode: they would otherwise fill Babylon's queue ahead of the character rebuilds).
 * Whenever a slot is free and something waits, it goes: the pool is never left idle (so play starting needs no timer: a
 * map waiting with a slot free goes at once). A map's wait counts from when it was queued, so the loading screen's
 * backlog is aged as play starts: in play the first seconds drain it one map at a time beside the characters.
 * (The first gate handed every gun map over on the loading screen: in the KTX2 fixture probe about 120 decodes sat in
 * Babylon's queue, and in play characters and aged gun maps waited ~95 s behind them.)
 */
export class Ktx2Gate {
  private handedOver = 0;
  private charactersRunning = 0;
  private othersRunningCount = 0;
  private agedRunning = 0;
  private lastWasAged = false;
  private readonly characters: Waiting[] = [];
  /** Your own held gun's maps before other maps. */
  private readonly others: Waiting[] = [];
  /** A lost context's non-character rebuilds. */
  private readonly rebuilds: Waiting[] = [];

  constructor(
    private readonly inPlay: () => boolean,
    private readonly clock: GateClock = pageClock,
    /** Decodes handed to the pool at once: its workers (KhronosTextureContainer2.DefaultNumWorkers). */
    readonly slots = 2,
  ) {}

  /** Character decodes waiting at the gate or running. */
  get charactersInFlight(): number {
    return this.characters.length + this.charactersRunning;
  }

  /** Non-character decodes handed to the pool (for the KTX2 probe's trace). */
  get othersRunning(): number {
    return this.othersRunningCount;
  }

  /** Decodes waiting at the gate for a slot. */
  get waiting(): number {
    return this.characters.length + this.others.length + this.rebuilds.length;
  }

  /** A character map's decode: resolves on its turn; call what it resolves to when the decode ends (once). */
  async character(): Promise<() => void> {
    const entry: Waiting = { go: () => {}, since: this.clock.now(), held: false };
    const turn = new Promise<void>((go) => (entry.go = go));
    this.characters.push(entry);
    this.next();
    await turn;
    this.charactersRunning++;
    return this.release(() => this.charactersRunning--);
  }

  /**
   * A non-character map's decode: resolves on its turn (`restore`, a lost context's rebuild: right after the
   * characters'); `held` is your own held gun. Call what it resolves to when the decode ends (once).
   */
  async other(restore: boolean, held = false): Promise<() => void> {
    const entry: Waiting = { go: () => {}, since: this.clock.now(), held };
    const turn = new Promise<void>((go) => (entry.go = go));
    if (restore) this.rebuilds.push(entry);
    else {
      const at = held ? this.others.findIndex((w) => !w.held) : -1;
      this.others.splice(at === -1 ? this.others.length : at, 0, entry);
    }
    this.next();
    if (this.others.includes(entry) && this.inPlay()) this.clock.later(() => this.next(), OTHER_WAIT_MS);
    await turn;
    this.othersRunningCount++;
    return this.release(() => {
      this.othersRunningCount--;
      if (entry.aged) this.agedRunning--;
    });
  }

  private release(count: () => void): () => void {
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      count();
      this.handedOver--;
      this.next();
    };
  }

  /** The next decode to hand over, taken off its queue. */
  private pick(): Waiting | undefined {
    // A lost context's restore: characters first, then every non-character rebuild (no bound, not one at a time: the
    // restore wants them all back), ahead of any map waiting from before.
    if (this.rebuilds.length) return this.characters.shift() ?? this.rebuilds.shift();
    const characterWaits = this.characters.length > 0;
    if (this.inPlay() && this.agedRunning === 0 && !(this.slots === 1 && this.lastWasAged && characterWaits)) {
      const now = this.clock.now();
      const i = this.others.findIndex((w) => now - w.since >= OTHER_WAIT_MS);
      if (i >= 0) {
        const w = this.others.splice(i, 1)[0]!;
        // (An aged map counts against the one-at-a-time rule as soon as it is handed over.)
        w.aged = true;
        this.agedRunning++;
        this.lastWasAged = true;
        return w;
      }
    }
    this.lastWasAged = false;
    return this.characters.shift() ?? this.others.shift();
  }

  private next(): void {
    while (this.handedOver < this.slots) {
      const w = this.pick();
      if (!w) return;
      this.handedOver++;
      w.go();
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
  /** A lost context's rebuild: right after the characters' turn at the transcoder, to the card at once. */
  restore: boolean;
  /** The late pictures' queue (null: `?perfoff=latemaps`, at once). */
  late: { put(go: () => void, first?: boolean): void } | null;
  /** Your own held gun: at the head of the late queue. */
  held: boolean;
}

/** Decode in the transcoder's turn, then upload in the late pictures' turn (both at once for a rebuild). */
export async function uploadOther(gate: Ktx2Gate, data: Uint8Array, u: OtherUpload): Promise<void> {
  const release = await gate.other(u.restore, u.held);
  // Freed while it waited: nothing to decode for, the turn goes on.
  if (u.freed()) return release();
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
