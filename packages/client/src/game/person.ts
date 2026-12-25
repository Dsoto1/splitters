import type { RosterEntry } from '@tiletrigger/shared';

/** A person's place: they play it, or they are idle and a bot plays it for them (`aw`; an older host doesn't say). */
export const isPerson = (p: Pick<RosterEntry, 'bot' | 'aw'>): boolean => !p.bot || !!p.aw;

/** A roster entry's own name: an idle person's without the "(away)" the match shows them with (what Mute goes by). */
export const ownName = (p: Pick<RosterEntry, 'name' | 'aw'>): string => p.aw ?? p.name;

/** What an idle player's own page says for as long as a bot plays for them: how to take over, by what they play with (a phone: in two rows). */
export const awayLine = (by: 'keys' | 'pad' | 'touch'): string =>
  by === 'touch' ? 'A bot plays for you.\nTouch the screen to take over.' : `A bot plays for you. Move or press a ${by === 'pad' ? 'button' : 'key'} to take over.`;
