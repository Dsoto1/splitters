import { STREAK_REWARDS, type GameEvent } from '@tiletrigger/shared';
import type { Hud } from './hud.ts';

/**
 * What an event says to the player it is about, on their own HUD: their kill streak, healing they got or gave. One rule
 * for every player on the screen (session.ts, seatPlayer.ts). True when it was theirs.
 */
export function ownLine(ev: GameEvent, me: number, hud: Pick<Hud, 'showMessage' | 'pickup' | 'name'>): boolean {
  if (ev.e === 'streak') {
    const reward = STREAK_REWARDS[ev.r];
    if (ev.s !== me || !reward) return false;
    hud.showMessage(`${reward.name}! ${reward.kills} kill streak`, 3);
    return true;
  }
  if (ev.e === 'heal') {
    if (ev.t === me) hud.pickup(ev.s === me ? `+${ev.n} health` : `${hud.name(ev.s)} healed you +${ev.n}`);
    else if (ev.s === me) hud.pickup(`Healed ${hud.name(ev.t)} +${ev.n}`);
    else return false;
    return true;
  }
  return false;
}
