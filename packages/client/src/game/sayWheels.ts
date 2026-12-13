import { ORDER_ACKS, ORDER_KINDS, ORDER_LABELS, PING, PING_KINDS, PING_KIND_BASE, QUICK_MESSAGES, SAY_FOLLOW, SAY_HOLD, SPACING_ACKS, SQUAD_SPACINGS, nextSpacing, spacingLabel, type GameEvent, type OrderKind, type SquadSpacing } from '@tiletrigger/shared';
import { pingStyle } from './pings.ts';
import type { WheelEntry } from './weaponWheel.ts';

/**
 * What the order, quick-chat and ping wheels show (the rings of weaponWheel.ts with words on them, no icons), and the
 * words a squad's order and its answer are called out with: the same for the first player's wheels (session.ts) and a
 * split-screen player's own (seatPlayer.ts).
 */

/** A wheel's slice that opens something else (the chat wheel's "Type…", the ping wheel's "Quick chat…"), not a line to send. */
export const CHAT_WHEEL_TYPE = 99;
/** The quick-chat wheel's middle lines when a controller opened it from the ping wheel (no button is held for it). */
export const LATCHED_HINT = 'A: send\nD-pad up: close';

export const ORDER_HINTS: Readonly<Record<OrderKind, string>> = { follow: 'On you', hold: 'Where you stand', go: 'Where you aim or ping', attack: 'The enemy you aim at or ping', defend: "The mode's objective", regroup: 'To you, now', spacing: 'Further apart' };

const entry = (code: number, name: string, hint: string, more: Partial<WheelEntry> = {}): WheelEntry => ({ code, name, ammo: hint, empty: false, held: false, weaponId: '', ...more });

/**
 * Fireteams' order wheel: the orders (code: its place in ORDER_KINDS, from 1), the squad's current one ringed, Defend
 * the objective dimmed where the mode has none; Spread out / Stay tight is one entry, named for what it does now.
 */
export function orderEntries(spacing: SquadSpacing, held: OrderKind | null, noObjective: boolean): WheelEntry[] {
  return ORDER_KINDS.map((k, i) =>
    entry(i + 1, k === 'spacing' ? spacingLabel(spacing) : ORDER_LABELS[k], k === 'spacing' ? (nextSpacing(spacing) === 'spread' ? 'Further apart' : 'Closer together') : ORDER_HINTS[k], { empty: k === 'defend' && noObjective, held: k === held }),
  );
}

/** The order a wheel's pick stands for (orderEntries' codes), or undefined. */
export const orderOfPick = (pick: number | null): OrderKind | undefined => (pick ? ORDER_KINDS[pick - 1] : undefined);

/** The quick-chat wheel: the quick messages (code: the message's number), and with `type` a last slice to type a line. */
export function chatEntries(type: boolean): WheelEntry[] {
  const entries = QUICK_MESSAGES.map((m, i) => entry(i + 1, m as string, i + 1 === SAY_FOLLOW || i + 1 === SAY_HOLD ? 'Orders bots too' : ''));
  if (type) entries.push(entry(CHAT_WHEEL_TYPE, 'Type…', 'A line of text'));
  return entries;
}

/** The ping wheel: Mark (what you aim at, as a tap does) and the callouts; with `quickChat` a last slice opens the quick-chat wheel. */
export function pingEntries(quickChat: boolean): WheelEntry[] {
  const entries = [entry(PING, 'Mark', 'What you aim at'), ...PING_KINDS.map((k, i) => entry(PING_KIND_BASE + i, pingStyle(k).name, pingStyle(k).hint))];
  if (quickChat) entries.push(entry(CHAT_WHEEL_TYPE, 'Quick chat…', 'The quick messages'));
  return entries;
}

/**
 * What a squad's news is called out with in the feed: a leader's order ("Hold here!"; not the match's own, as a squad
 * forms up or an order ends) or a squadmate's answer to one ("Holding here!"). Null: nothing is said.
 */
export function squadCallout(ev: Extract<GameEvent, { e: 'squad' }>): { slot: number; text: string } | null {
  const kind = ev.k !== undefined ? ORDER_KINDS[ev.k] : undefined;
  if (!kind) return null;
  if (ev.a === 'order') {
    if (ev.auto) return null;
    return { slot: ev.s, text: `${kind === 'spacing' ? spacingLabel(SQUAD_SPACINGS[ev.n ?? 0] === 'spread' ? 'normal' : 'spread') : ORDER_LABELS[kind]}!` };
  }
  if (ev.a === 'ack') return { slot: ev.s, text: kind === 'spacing' ? SPACING_ACKS[SQUAD_SPACINGS[ev.n ?? 0] ?? 'spread'] : ORDER_ACKS[kind] };
  return null;
}
