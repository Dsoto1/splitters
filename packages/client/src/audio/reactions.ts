import reactions from '../../../../content/character-reactions.json';
import { CORE_LOOKS, RETIRED_LOOKS, type Vec3 } from '@tiletrigger/shared';
import type { PlayOptions, SoundId } from './audio.ts';

/**
 * Characters' wordless reactions (owner, 2026-12-30; docs/AUDIO.md, "Characters' reactions"): a short grunt when hurt,
 * a cry going down, an effort on a heavy landing or a long run of jumps. By the kind of character, from clips the sound
 * library already ships (content/character-reactions.json). The picture only: nothing is sent, the match knows nothing.
 *
 * Built for 64 players: a reaction is one more voice in a full mix, so few are let through. Hurts wait for the end of
 * the message (`settle`), so a hit that kills is only the cry; one person's hurts keep HURT_GAP apart; and at most
 * HURTS / DOWNS of them start within WINDOW on the whole screen, near by. What gives way costs nothing: no audio node.
 */
export interface Clip {
  id: string;
  /** Seconds of it played, faded out at the end. */
  s: number;
  rate?: number;
  gain?: number;
}
export type Moment = 'hurt' | 'down' | 'effort';
export type ReactionKind = keyof typeof reactions.kinds;

const KINDS = reactions.kinds as Record<ReactionKind, Record<Moment, readonly Clip[]>>;
const THEMES = reactions.themes as Record<string, ReactionKind>;
const BY_LOOK = reactions.byLook as Record<string, ReactionKind>;

/** Milliseconds between one person's hurts. */
export const HURT_GAP = 2200;
/** Starts within this window (ms) are counted together: at most HURTS hurts and DOWNS cries. */
export const WINDOW = 300;
export const HURTS = 2;
export const DOWNS = 3;
/** How far (m) a hurt and a cry are heard. */
export const HURT_REACH = 22;
export const DOWN_REACH = 35;
/** A landing this fast (m/s) is an effort; so is the JUMPS-th jump within JUMP_SPAN ms. Efforts keep EFFORT_GAP apart. */
export const HARD_LANDING = 9;
export const JUMPS = 4;
export const JUMP_SPAN = 6000;
export const EFFORT_GAP = 8000;
/** Your own voice, in your own head: under the world's. */
const OWN_GAIN = 0.65;
/** One person's voice is one voice: their next clip takes over from the last (PlayOptions.chain; far shots use the bare slot). */
const CHAIN = 1000;

const kinds = new Map<string, ReactionKind>();

/** What kind of voice a look has: named for it, by its theme, else by its body. */
export function reactionKind(look: string | undefined): ReactionKind {
  if (!look) return 'man';
  let kind = kinds.get(look);
  if (!kind) {
    const id = RETIRED_LOOKS[look] ?? look;
    const l = CORE_LOOKS.find((c) => c.id === id);
    kind = BY_LOOK[id] ?? (l?.nameTheme ? THEMES[l.nameTheme] : undefined) ?? (id === 'npc:zombie' ? 'undead' : l?.body === 'female' ? 'woman' : 'man');
    kinds.set(look, kind);
  }
  return kind;
}

/** Every clip a reaction may play: loaded with the game's sounds. */
export const reactionIds = (): string[] => [...new Set(Object.values(KINDS).flatMap((k) => Object.values(k).flatMap((clips) => clips.map((c) => c.id))))];

export interface ReactionOut {
  play(id: SoundId, opts: PlayOptions): void;
  /** Metres from the nearest player on this screen. */
  distance(at: Readonly<Vec3>): number;
}

/** Whose it is on this screen: undefined for someone else's (heard where they are), else what their own sounds carry. */
type Own = Pick<PlayOptions, 'heardAt' | 'by'> | true | null;

export class Reactions {
  private readonly hurtAt = new Map<number, number>();
  private readonly effortAt = new Map<number, number>();
  private readonly jumps = new Map<number, number[]>();
  private readonly waiting = new Map<number, { at: Vec3 | undefined; own: Own }>();
  private readonly takes = new Map<string, number>();
  private windowAt = -Infinity;
  private hurts = 0;
  private downs = 0;

  constructor(
    private readonly out: ReactionOut,
    private readonly lookOf: (slot: number) => string | undefined,
  ) {}

  /** Somebody was hit in the flesh: heard at the end of the message (`settle`), unless it killed them. */
  hurt(slot: number, at: Vec3 | undefined, own: Own, now: number): void {
    if (now - (this.hurtAt.get(slot) ?? -Infinity) < HURT_GAP) return;
    this.waiting.set(slot, { at, own });
  }

  /** Somebody went down. */
  down(slot: number, at: Vec3 | undefined, own: Own, now: number): void {
    this.waiting.delete(slot);
    this.hurtAt.set(slot, now);
    this.jumps.delete(slot);
    if (!own && (!at || this.out.distance(at) > DOWN_REACH)) return;
    this.open(now);
    if (!own && this.downs >= DOWNS) return;
    if (this.say(slot, 'down', at, own)) this.downs++;
  }

  /** The message is read: the hurts in it that killed nobody, as many as there is room for. */
  settle(now: number): void {
    if (!this.waiting.size) return;
    this.open(now);
    for (const [slot, w] of this.waiting) {
      if (!w.own && (this.hurts >= HURTS || !w.at || this.out.distance(w.at) > HURT_REACH)) continue;
      if (!this.say(slot, 'hurt', w.at, w.own)) continue;
      this.hurtAt.set(slot, now);
      this.hurts++;
    }
    this.waiting.clear();
  }

  /** A local player landed at `speed` (m/s). */
  landed(slot: number, speed: number, own: Own, now: number): void {
    if (speed >= HARD_LANDING) this.effort(slot, own, now);
  }

  /** A local player jumped. */
  jumped(slot: number, own: Own, now: number): void {
    const run = (this.jumps.get(slot) ?? []).filter((t) => now - t < JUMP_SPAN);
    run.push(now);
    this.jumps.set(slot, run);
    if (run.length < JUMPS) return;
    run.length = 0;
    this.effort(slot, own, now);
  }

  private effort(slot: number, own: Own, now: number): void {
    if (now - (this.effortAt.get(slot) ?? -Infinity) < EFFORT_GAP) return;
    if (this.say(slot, 'effort', undefined, own)) this.effortAt.set(slot, now);
  }

  private open(now: number): void {
    if (now - this.windowAt < WINDOW) return;
    this.windowAt = now;
    this.hurts = 0;
    this.downs = 0;
  }

  /** The next take of this kind's clips in turn (no clip twice running where there are two); false: it says nothing. */
  private say(slot: number, moment: Moment, at: Vec3 | undefined, own: Own): boolean {
    const kind = reactionKind(this.lookOf(slot));
    const clips = KINDS[kind][moment];
    if (!clips.length) return false;
    const key = `${kind}.${moment}`;
    const n = this.takes.get(key) ?? 0;
    this.takes.set(key, n + 1);
    const c = clips[n % clips.length]!;
    this.out.play(c.id as SoundId, {
      rate: c.rate ?? 1,
      gain: (c.gain ?? 1) * (own ? OWN_GAIN : 1),
      most: c.s,
      chain: CHAIN + slot,
      caption: 'reaction',
      ...(own ? (own === true ? {} : own) : { at: at!, by: slot, reach: (moment === 'down' ? DOWN_REACH : HURT_REACH) / 60 }),
    });
    return true;
  }
}
