import { describe, expect, it } from 'vitest';
import { couchPress, lineupOf, openingState, stepLook, type CouchState } from '../src/frontend/couchScreen.ts';
import { lineupPads } from '../src/couchSeats.ts';
import { PAD } from '../src/inputMode.ts';

// The couch screen (docs/SPLIT_SCREEN.md section 3): who sits where, on which controller, as whom.
const looks = ['a', 'b', 'c'];
const empty: CouchState = { p1Pad: null, guests: [] };

describe('couch screen', () => {
  it('A on a free controller seats Player 2 with a character Player 1 is not playing', () => {
    const r = couchPress(empty, 0, PAD.a, looks, 'a', 2);
    expect(r.state.guests).toEqual([{ pad: 0, look: 'b' }]);
    expect(r.act).toBeNull();
  });

  it("Player 1's controller never joins, and seats run out at the most that can play", () => {
    expect(couchPress({ p1Pad: 0, guests: [] }, 0, PAD.a, looks, 'a', 2).state.guests).toEqual([]);
    const one = couchPress(empty, 1, PAD.a, looks, 'a', 2).state;
    expect(couchPress(one, 2, PAD.a, looks, 'a', 2).state).toBe(one);
  });

  it('LB / RB step the character past the ones taken; B leaves; Menu goes on', () => {
    const s: CouchState = { p1Pad: null, guests: [{ pad: 1, look: 'b' }] };
    expect(couchPress(s, 1, PAD.rb, looks, 'a', 2).state.guests[0]!.look).toBe('c');
    expect(couchPress(s, 1, PAD.lb, looks, 'a', 2).state.guests[0]!.look).toBe('c');
    expect(couchPress(s, 1, PAD.b, looks, 'a', 2).state.guests).toEqual([]);
    expect(couchPress(s, 1, PAD.start, looks, 'a', 2).act).toBe('go');
    expect(couchPress(s, 3, PAD.b, looks, 'a', 2).state).toBe(s);
  });

  it('stepLook wraps both ways and keeps its place when nothing else is free', () => {
    expect(stepLook(looks, 'c', 1)).toBe('a');
    expect(stepLook(looks, 'a', -1)).toBe('c');
    expect(stepLook(['a', 'b'], 'b', 1, ['a'])).toBe('b');
  });

  it("the match's seats: Player 1 on the keyboard or their controller, then each guest's", () => {
    expect(lineupOf({ p1Pad: null, guests: [{ pad: 0, look: 'b' }] })).toEqual([{ pad: 'none' }, { pad: 0, look: 'b' }]);
    expect(lineupOf({ p1Pad: 1, guests: [{ pad: 0, look: 'b' }] })).toEqual([{ pad: 1 }, { pad: 0, look: 'b' }]);
  });

  it('opening again keeps the players whose controllers are still here', () => {
    const last = [{ pad: 'none' as const }, { pad: 2, look: 'c' }];
    expect(openingState(null, [0, 2], looks, last).guests).toEqual([{ pad: 2, look: 'c' }]);
    expect(openingState(null, [0], looks, last).guests).toEqual([]);
    expect(openingState(2, [2], looks, last).guests).toEqual([]);
  });

  it("a match takes the screen's controllers only for its number of players, and only while they're connected", () => {
    const seats = [{ pad: 'none' as const }, { pad: 1 }];
    expect(lineupPads(2, [0, 1], seats)).toEqual(['none', 1]);
    expect(lineupPads(2, [0], seats)).toBeNull();
    expect(lineupPads(3, [0, 1], seats)).toBeNull();
    expect(lineupPads(2, [0, 1], null)).toBeNull();
  });
});
