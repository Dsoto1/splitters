/**
 * KTX2 maps that aren't a character's (a gun's, pickup's, vehicle's or prop's), on their way to the card
 * (docs/perf/2026-12-20-ktx2-feasibility.md; the perf session's review on notes-b). Today only characters ship KTX2,
 * so none of this runs yet: it is the loader made ready before guns and props do.
 *
 * - **Characters first on the transcoder.** Babylon has one page-wide pool of workers, first come first served. A
 *   non-character map's decode waits while any character map's decode is queued or running (before the gate too:
 *   the warm-up waits for bodies). In play, also one at a time. A lost context's rebuild never waits: the restore
 *   wants every map back at once.
 * - **Its upload goes in the late pictures' turn** (game/lateUploads.ts LateImages): behind character maps waiting
 *   for a frame, within each frame's budget, at once before the gate. Your own held gun goes at the head of that queue.
 *   A rebuild goes at once.
 * - **Levels over the device's cap are dropped before the transcoder** (ktx2Trim), as characters' were already dropped
 *   to 1024 in a match: the worker never decodes a level the card won't get. The same levels as before reach the card.
 */
import { CHARACTER_TEXTURE_FAR, dropKtx2Levels, imageSource, ktx2LevelsOver } from './characterTextures.ts';

/** Who goes next on the transcoder: characters first, a non-character map one at a time in play. */
export class Ktx2Gate {
  private characters = 0;
  private running = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly inPlay: () => boolean) {}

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
   * A non-character decode's turn: resolves when no character decode is in flight and, in play, no other of its own
   * runs; `restore` (a lost context's rebuild) at once. Call what it resolves to when the decode ends.
   */
  async other(restore: boolean): Promise<() => void> {
    if (restore) return () => {};
    if (this.mayGo()) this.running++;
    else await new Promise<void>((go) => this.waiting.push(go));
    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      this.running--;
      this.next();
    };
  }

  private mayGo(): boolean {
    return this.characters === 0 && (this.running === 0 || !this.inPlay());
  }

  private next(): void {
    while (this.waiting.length && this.mayGo()) {
      this.running++;
      this.waiting.shift()!();
    }
  }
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
  const release = await gate.other(u.restore);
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
