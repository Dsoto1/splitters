import type { GameEvent } from '@tiletrigger/shared';
import type { OneShot } from './characterAnimator.ts';

/** The match's events that a body on the screen acts out: a swing, punch or kick, a throw, a shield planted or taken back. */
export type ActedEvent = Extract<GameEvent, { e: 'melee' | 'throw' | 'plant' }>;

/**
 * The motion the body of the one who did it plays for an event of the match (GameView.avatarAction draws it), or null
 * for none. `own`: the first player's slot. `punch`: jab or cross, in turn, for that player.
 */
export function eventClip(ev: ActedEvent, own: number, punch: (slot: number) => 'jab' | 'melee'): OneShot | null {
  if (ev.s === own) return null;
  if (ev.e === 'throw') return 'throw';
  if (ev.e === 'plant') return 'interact';
  // Punches alternate jab and cross; a kick is the legs' own motion.
  return ev.u === 2 ? 'kick' : ev.u === 1 ? punch(ev.s) : 'melee';
}
