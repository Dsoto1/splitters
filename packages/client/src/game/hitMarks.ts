import { FX_PROTECTED, POWERUP_OVERDRIVE_BIT, type GameEvent } from '@tiletrigger/shared';
import { ArmorBreakWatch } from './armorBreak.ts';
import { blowKind, hitKind, landKind, landShot, type HitKind } from './hitKind.ts';

/** When one marker speaks for several hits: a head before armour before the body before what a shield took (as hitCues.ts). */
const RANK: Readonly<Record<HitKind, number>> = { shield: 0, body: 1, armor: 2, head: 3 };

/** Kills no further apart than this (ms) are in a row: each makes the kill marker bigger (GUNPLAY_SPEC §22). */
export const MULTI_KILL_MS = 4000;

type Slot = number | null | undefined;

/** What one message of the match puts on one player's crosshair. */
export interface HitMark {
  hit: HitKind | null;
  /** A round of theirs broke the armour of someone who still stands. */
  broke: boolean;
  /** They killed: how many in a row by now; 0: nobody. */
  kill: number;
}

/**
 * One local player's hits, as they are seen (GUNPLAY_SPEC §21; HIT-FEEDBACK, 2026-12-27): the sounds' rules (hitCues.ts)
 * for the crosshair, the same for every player on the screen. A message may tell the kill before or after the shot that
 * made it, so its events are noted and drawn once it is read to its end (Hud.settleHits; nothing waits longer):
 * - one mark a message, for the most that was hit; later pellets of a shot show only if they struck more;
 * - the shot that kills is told by the kill marker alone. Any other hit shows at once, however soon after a kill.
 */
export class HitMarks {
  private readonly breaks = new ArmorBreakWatch();
  /** Counts the messages: the watch pairs a break with its round within one. */
  private message = 0;
  private readonly landed: { kind: HitKind; on: readonly Slot[]; shot: number | undefined }[] = [];
  private readonly downed: number[] = [];
  private readonly broken: number[] = [];
  /** The last hit shown: its shot and how much it said. */
  private shot: number | undefined;
  private rank = -1;
  private kills: number[] = [];

  /** An event of the match, for the player in slot `me`; `guarded`: who is under spawn protection now. */
  event(ev: GameEvent, me: number, guarded: (slot: number) => boolean): void {
    if (this.breaks.event(ev, me, this.message)) this.broken.push(...this.breaks.just);
    if (ev.e === 'shot') {
      if (ev.s === me) this.hit(hitKind(ev.hit, ev.z, !!ev.ar, guarded), ev.hit, ev.q);
    } else if (ev.e === 'impact') {
      if (ev.s === me) this.hit(hitKind([ev.hit], [ev.z ?? 0], !!ev.ar, guarded), [ev.hit], ev.q);
    } else if (ev.e === 'land') {
      if (ev.s === me) this.hit(landKind(ev, guarded), [ev.hit], landShot(ev));
    } else if (ev.e === 'melee') {
      if (ev.s === me && ev.hit !== null) this.hit(blowKind(ev.hit, !!ev.bl, guarded), [ev.hit]);
    } else if (ev.e === 'knock') {
      if (ev.s === me) this.hit('body', [ev.t]);
    } else if (ev.e === 'kill') {
      // (A team kill confirms nothing: no marker, not one of a row.)
      if (ev.killer === me && ev.victim !== me && !ev.tk) this.downed.push(ev.victim);
    }
  }

  private hit(kind: HitKind | null, on: readonly Slot[], shot?: number): void {
    if (kind) this.landed.push({ kind, on, shot });
  }

  /** The message is read to its end: what to draw for it (null: nothing). */
  take(now: number): HitMark | null {
    this.message++;
    if (!this.landed.length && !this.broken.length && !this.downed.length) return null;
    const down = (s: Slot): boolean => s !== null && s !== undefined && this.downed.includes(s);
    let best: { kind: HitKind; shot: number | undefined } | null = null;
    for (const h of this.landed) {
      if (h.on.some(down)) continue;
      if (h.shot !== undefined && h.shot === this.shot && RANK[h.kind] <= this.rank) continue;
      if (!best || RANK[h.kind] > RANK[best.kind]) best = h;
    }
    const broke = this.broken.some((s) => !down(s));
    const killed = this.downed.length;
    if (killed) this.kills = [...this.kills.filter((k) => now - k < MULTI_KILL_MS), ...this.downed.map(() => now)];
    this.landed.length = this.downed.length = this.broken.length = 0;
    if (best) {
      this.shot = best.shot;
      this.rank = RANK[best.kind];
    }
    return best || broke || killed ? { hit: best?.kind ?? null, broke, kill: killed ? this.kills.length : 0 } : null;
  }

  /** A new match: nothing of the last one's is still to be shown, or counts for a row. */
  clear(): void {
    this.landed.length = this.downed.length = this.broken.length = 0;
    this.kills = [];
    this.shot = undefined;
  }
}

/**
 * Who is under spawn protection in a snapshot, the first player of this screen too: another player of it may shoot them.
 */
export const protectedSlots = (players: readonly { s: number; fx?: number }[]): Set<number> => new Set(players.filter((p) => ((p.fx ?? 0) & FX_PROTECTED) !== 0).map((p) => p.s));

/** Who takes nothing from a hit in a snapshot, whose hits show the ring: under spawn protection, or in Overdrive. */
export const blockedSlots = (players: readonly { s: number; fx?: number; pu?: number }[]): Set<number> => {
  const out = protectedSlots(players);
  for (const p of players) if ((p.pu ?? 0) & POWERUP_OVERDRIVE_BIT) out.add(p.s);
  return out;
};
