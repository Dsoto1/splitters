import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@tiletrigger/shared';
import { SeatPlayer } from '../src/game/seatPlayer.ts';

/**
 * MODE-SCREEN: the match's own lines ("Time's up: last round", overtime, "The barrier is down") reach every player on
 * the screen. Only the first player's HUD showed them, and a further player's own ("Not over the drop zone") nobody's.
 */
describe('a further seat and the match’s message lines', () => {
  const shown = (ev: GameEvent): [string, number][] => {
    const lines: [string, number][] = [];
    const seat = Object.create(SeatPlayer.prototype) as SeatPlayer;
    Object.defineProperties(seat, { slot: { value: 6 }, modeHud: { value: null }, seat: { value: { hud: { showMessage: (text: string, secs: number) => lines.push([text, secs]) } } } });
    seat.event(ev);
    return lines;
  };

  it('shows a line for everyone', () => {
    expect(shown({ e: 'msg', text: "Time's up: last round", secs: 5 })).toEqual([["Time's up: last round", 5]]);
  });

  it('shows its own, and not another player’s', () => {
    expect(shown({ e: 'msg', text: "You're on Tide now", secs: 3, s: 6 })).toEqual([["You're on Tide now", 3]]);
    expect(shown({ e: 'msg', text: "You're on Tide now", secs: 3, s: 0 })).toEqual([]);
  });
});
