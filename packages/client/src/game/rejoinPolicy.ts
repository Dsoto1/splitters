import { REPLACED_REASON } from '@tiletrigger/shared';

/**
 * What an online page does when its match link ends (main.ts afterOnline): try again, or go back to the menu and say
 * why. Kept apart from the app so it can be tested.
 */

/** How long a lost link keeps trying to get back in (the server or host keeps the place for about as long). */
export const RECONNECT_FOR_MS = 60_000;

/**
 * Following the host to the next map (a vote's winner, the rotation, Change map): the host's browser loads that map
 * before its next match lets anyone in, which on a slow machine takes a while (on a loaded CI runner, over 40 s from
 * the travel to the match). A friend keeps trying this long, whatever each try says.
 */
export const FOLLOW_TRAVEL_MS = 120_000;

/** The game is gone (the host closed it): nothing to get back into, unless the host is only changing map. */
export const gameGoneReason = (reason: string | undefined): boolean => !!reason && /^no game open with code/.test(reason);

/** The same browser joined this game again from another tab or window, and that one took this tab's place. */
export const replacedReason = (reason: string | undefined): boolean => !!reason && reason.startsWith(REPLACED_REASON);

/**
 * This page can't open the map the host plays (session.ts, the welcome). The host runs it, so the map is right there: it
 * has something this build doesn't know yet, a map format (shared map/migrate.ts: "map format vN is newer than this game
 * supports (vM)"; GPT audit MV03, docs/ADMISSION_COMPATIBILITY.md) or a piece or a tile added since this page was opened.
 * Final for this build: trying again gets the same map; only reloading the page to a newer build helps.
 */
const BAD_MAP = 'invalid map: ';
const FORMAT_TOO_NEW = /map format v(\d+) is newer than this game supports \(v(\d+)\)/;
export const badMapReason = (reason: string | undefined): boolean => !!reason && (reason.startsWith(BAD_MAP) || FORMAT_TOO_NEW.test(reason));
/** The reason the session leaves with then: the map check's first error (a warning before it isn't what stopped the map). */
export const badMapExit = (issues: readonly { severity: string; message: string }[]): string => `${BAD_MAP}${(issues.find((i) => i.severity === 'error') ?? issues[0])?.message ?? 'no reason given'}`;

/** The host had no room (its player cap, or the map's). */
const fullReason = (reason: string): boolean => /^(server|match) full\b/.test(reason);

/**
 * The menu's line for a link that ended on a refusal it can name (owner, 2026-12-15: every refusal here says why in
 * a short message): another tab took the place, a map newer than this page, the host filled up while getting back in, a
 * ban. Null: the menu's usual "Disconnected: …" (main.ts afterOnline).
 */
export function leaveMessage(reason: string | undefined, rejoining: boolean): string | null {
  if (!reason) return null;
  if (replacedReason(reason)) return 'You joined this game from another tab or window, so this one left it.';
  const f = FORMAT_TOO_NEW.exec(reason);
  if (f) return `This game runs a newer map format (v${f[1]}; yours reads up to v${f[2]}). Reload the page to update.`;
  if (badMapReason(reason)) return "This game's map has something your page doesn't know yet. Reload the page to update.";
  if (rejoining && fullReason(reason)) return 'The server filled up before you got back in. Try again.';
  // The host's own words already say it ("You are banned from this server…", "You were banned from this game").
  if (/\bbanned from this\b/.test(reason)) return reason;
  return null;
}

/**
 * `retry`: try again (a lost link, or any failed try while getting back in or following the host to its next map);
 * `menu`: a refusal, leaving on purpose, a game that's gone, a first join that failed, or another tab of this browser
 * that took the place (final, so two tabs don't trade it back and forth), or a map this build can't open
 * (final: every try gets the same map).
 * `rejoining`: a reconnect or a travel is under way; `following`: that one is a travel (the host changing map).
 */
export function afterLinkEnds(o: { reason: string | undefined; how: 'lost' | 'rejected' | undefined; rejoining: boolean; following: boolean }): 'retry' | 'menu' {
  if (o.how === 'rejected' || !o.reason || replacedReason(o.reason) || badMapReason(o.reason)) return 'menu';
  // Between the host's matches its join code can be briefly unanswered or turn a friend away: only a travel waits it out.
  if (o.following) return 'retry';
  if (gameGoneReason(o.reason)) return 'menu';
  return o.how === 'lost' || o.rejoining ? 'retry' : 'menu';
}
