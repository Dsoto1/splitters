import { describe, expect, it } from 'vitest';
import { CardTurn, PROGRESS_BOARD_MS, PROGRESS_SECS } from '../src/game/cardTurn.ts';

/** The match ends at 0; the board has its first two seconds. */
const ended = (asked = false) => new CardTurn(PROGRESS_BOARD_MS, asked ? 0 : null);

describe('The post-match screen after the scoreboard', () => {
  it('without a vote: the board first, then the card for the last seconds, till the pause ends', () => {
    const turn = ended();
    expect(turn.up(1000, 5, null, false)).toBe(false);
    expect(turn.up(2000, PROGRESS_SECS + 1, null, false)).toBe(false);
    expect(turn.up(2100, PROGRESS_SECS, null, false)).toBe(true);
    // (A pause made longer by a second or two takes nothing back.)
    expect(turn.up(2200, PROGRESS_SECS + 2, null, false)).toBe(true);
  });

  it('offline and waiting for your choice: up as soon as the board has had its time', () => {
    expect(ended().up(1999, 600, null, true)).toBe(false);
    expect(ended().up(2000, 600, null, true)).toBe(true);
  });

  it('with a vote: the board stays while everyone votes, the card comes for the last seconds', () => {
    const turn = ended(true);
    // 16 s: the vote's 12, its result's 3 and one more.
    const seen: number[] = [];
    for (let s = 0; s < 16; s++) if (turn.up(s * 1000, 16 - s, Math.max(0, 12 - s), false)) seen.push(16 - s);
    expect(seen).toEqual([5, 4, 3, 2, 1]);
  });

  it('a slow page that asked for a vote and has not heard of it: the pause’s old end brings no card', () => {
    const turn = ended(true);
    // (One frame of over two seconds: the last thing heard is the six seconds the pause had, two of them gone.)
    expect(turn.up(2300, 4, null, false)).toBe(false);
    // The vote is there, the pause's new end not yet.
    expect(turn.up(4600, 4, 12, false)).toBe(false);
    expect(turn.up(6900, 12, 8, false)).toBe(false);
    expect(turn.up(13_800, 5, 1, false)).toBe(true);
  });

  it('a vote that was asked for and never opened: the card comes once that vote would be over', () => {
    const turn = ended(true);
    const seen: number[] = [];
    // (A mode with a pause of 14 s.)
    for (let s = 0; s < 14; s++) if (turn.up(s * 1000, 14 - s, null, false)) seen.push(14 - s);
    expect(seen).toEqual([4, 3, 2, 1]);
  });

  it('a friend’s page, whose host opens the vote late: the card came up on the old end and goes back for the vote', () => {
    const turn = ended();
    expect(turn.up(2000, 4, null, false)).toBe(true);
    expect(turn.up(2600, 4, 12, false)).toBe(false);
    expect(turn.up(8000, 10, 6, false)).toBe(false);
    expect(turn.up(13_000, 5, 1, false)).toBe(true);
    // The vote has closed: the winner's seconds are added to the pause, and the card stays.
    expect(turn.up(14_000, 7, 0, false)).toBe(true);
    expect(turn.up(14_100, 6, null, false)).toBe(true);
  });
});
