import { BUILDER_WEAPON, type GameEvent, type WeaponDefinition } from '@tiletrigger/shared';
import type { OneShot } from './characterAnimator.ts';

/** The match's events that a body on the screen acts out: a swing, punch or kick, a throw, a shield planted or taken back. */
export type ActedEvent = Extract<GameEvent, { e: 'melee' | 'throw' | 'plant' }>;

/**
 * A shot of this weapon is a swing, which the match answers with `melee` (Match.fireNow). Not the tools held like a blade
 * (`kind: 'melee'`) that throw a hook or heal: the match says nothing of a swing for them, so nobody's body makes one; nor the builder,
 * whose click places a piece in Fort Wars (the mode takes it): where it does swing, the match's word plays it.
 */
export const isSwing = (def: WeaponDefinition, alt = false): boolean => def.kind === 'melee' && !alt && !def.grapple && !def.heal && def.id !== BUILDER_WEAPON;

/** How long a swing drawn as it was made waits for the match's word on it (ms): past that the match didn't take it. */
const SWING_WORD_MS = 1500;

/**
 * The first player's swings already drawn on their body as they made them (GameView.kick), waiting for the match's word:
 * that word then plays nothing more. A swing the prediction doesn't make (the quick melee key with a blade in hand) has
 * none waiting, so the match's word plays it.
 */
export class OwnSwings {
  private readonly waiting: number[] = [];

  /** One was drawn now (ms). */
  drawn(now: number): void {
    this.waiting.push(now);
  }

  /** The match's word on one of their swings came: true if it was drawn already. */
  settle(now: number): boolean {
    while (this.waiting.length && now - this.waiting[0]! > SWING_WORD_MS) this.waiting.shift();
    return this.waiting.shift() !== undefined;
  }
}

/**
 * The motion the body of the one who did it plays for an event of the match, or null for none (GameView.avatarAction
 * draws it, on a body drawn for somebody). `own`: the first player's slot, whose swings may be drawn already (`swings`,
 * at `now` ms). `punch`: jab or cross, in turn, for that player.
 */
export function eventClip(ev: ActedEvent, own: number, swings: OwnSwings, now: number, punch: (slot: number) => 'jab' | 'melee'): OneShot | null {
  if (ev.e === 'throw') return 'throw';
  if (ev.e === 'plant') return 'interact';
  // Punches alternate jab and cross; a kick is the legs' own motion.
  if (ev.u) return ev.u === 2 ? 'kick' : punch(ev.s);
  return ev.s === own && swings.settle(now) ? null : 'melee';
}
