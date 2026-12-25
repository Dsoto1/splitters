import { STREAK_REWARDS, type GameEvent } from '@tiletrigger/shared';
import type { Hud } from './hud.ts';
import type { Relation } from './soundCaptions.ts';

/** A kill streak: your own on your HUD, anybody else's in the feed by name, an enemy's marked as one. */
export function streakLine(ev: Extract<GameEvent, { e: 'streak' }>, me: number, hud: Pick<Hud, 'showMessage' | 'pickup' | 'name' | 'rewound' | 'say'>, side: Relation): void {
  const reward = STREAK_REWARDS[ev.r];
  if (!reward || ownLine(ev, me, hud)) return;
  hud.say(ev.s, `${reward.name} (${reward.kills} kill streak)${side(ev.s) === 'friend' ? '' : ' — enemy'}`);
}

/**
 * What an event says to the player it is about, on their own HUD: their kill streak, healing they got or gave, a
 * Rewind Mine under them. One rule
 * for every player on the screen (session.ts, seatPlayer.ts). True when it was theirs.
 */
export function ownLine(ev: GameEvent, me: number, hud: Pick<Hud, 'showMessage' | 'pickup' | 'name' | 'rewound'>): boolean {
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
  if (ev.e === 'rewind') {
    const back = ev.t.some(([slot]) => slot === me);
    if (!back && !ev.none?.includes(me)) return false;
    hud.rewound(back);
    return true;
  }
  return false;
}
