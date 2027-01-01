import { describe, expect, it } from 'vitest';
import { couchLineOf, couchLineShown, type CouchLineNow } from '../src/game/couchJoin.ts';

const now = (o: Partial<CouchLineNow> = {}) => couchLineOf({ seats: 1, ownPad: false, asked: false, busy: null, by: 0, second: 'Robin', sure: false, refused: null, ...o });

describe('the pause menu\'s line for a second player (couchJoin.ts)', () => {
  it('alone: on the keyboard the button asks first; on a controller of their own it listens at once', () => {
    expect(now()).toEqual({ text: 'Players on this screen: 1', button: 'Add a player' });
    expect(now({ asked: true })).toEqual({ text: 'Add a player: press A on a free controller', button: null });
    expect(now({ ownPad: true })).toEqual({ text: 'Add a player: press A on a free controller', button: null });
  });
  it('two: player 1 lets player 2 go, player 2 leaves; either is asked once', () => {
    expect(now({ seats: 2 }).button).toBe('Remove Robin');
    expect(now({ seats: 2, by: 1 }).button).toBe('Leave this screen');
    expect(now({ seats: 2, sure: true }).button).toBe('Press again: a bot takes the place');
  });
  it('on the way it only says so; refused, it says why and may be asked again', () => {
    expect(now({ busy: 'Robin is joining…', seats: 2 })).toEqual({ text: 'Robin is joining…', button: null });
    expect(now({ refused: "Robin can't join: The match is full" })).toEqual({ text: "Robin can't join: The match is full", button: 'Add a player' });
  });
  it('is there in a local match in play; not where it can\'t be done, nor with three or four', () => {
    const s = { local: true, special: false, playing: true, offered: true, seats: 1 };
    expect(couchLineShown(s)).toBe(true);
    for (const no of [{ local: false }, { special: true }, { playing: false }, { offered: false }, { seats: 3 }]) expect(couchLineShown({ ...s, ...no }), JSON.stringify(no)).toBe(false);
    // Whoever sits here may always leave.
    expect(couchLineShown({ ...s, seats: 2, playing: false, offered: false })).toBe(true);
  });
});
