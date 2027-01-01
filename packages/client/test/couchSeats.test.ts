import { describe, expect, it } from 'vitest';
import { couchMaxHere, couchOthers, couchSeats, couchLineup, couchSide, couchTeams, seatName, seatSecond, setCouchSeats, setCouchSide, unseatSecond, seatsAfterMenuMove } from '../src/couchSeats.ts';
import { BROWSER_MAX_PLAYERS } from '@tiletrigger/shared';
import { who } from '../src/frontend/design/teams.ts';
import { COUCH_FOUR_MAX_PLAYERS, deviceMaxPlayers } from '../src/touchDevice.ts';

describe('players on this screen as the menu moves (split screen)', () => {
  it('back on the main menu from Split screen (Match setup) is one player again', () => {
    expect(seatsAfterMenuMove(2, 'play', 'home')).toBe(1);
  });
  it('Match setup to Character Select and back keeps the two', () => {
    expect(seatsAfterMenuMove(2, 'play', 'characters')).toBe(2);
    expect(seatsAfterMenuMove(2, 'characters', 'play')).toBe(2);
  });
  it('the main menu redrawn keeps what it has (the entry sets it)', () => {
    expect(seatsAfterMenuMove(2, 'home', 'home')).toBe(2);
    expect(seatsAfterMenuMove(1, 'play', 'home')).toBe(1);
  });
});

describe('three and four on one screen (split screen, step 3)', () => {
  it('a screen of 1280 x 720 or more seats four; a smaller one two', () => {
    expect(couchMaxHere(1280, 720)).toBe(4);
    expect(couchMaxHere(1920, 1080)).toBe(4);
    expect(couchMaxHere(1280, 719)).toBe(2);
    expect(couchMaxHere(1024, 768)).toBe(2);
  });
  it('with three or four seated a match holds 16 at most; with one or two the computer\'s own limit', () => {
    setCouchSeats(2);
    expect(deviceMaxPlayers()).toBe(BROWSER_MAX_PLAYERS);
    setCouchSeats(3);
    expect(deviceMaxPlayers()).toBe(Math.min(BROWSER_MAX_PLAYERS, COUCH_FOUR_MAX_PLAYERS));
    setCouchSeats(9);
    expect(couchSeats()).toBe(4);
    expect(deviceMaxPlayers()).toBe(16);
    setCouchSeats(1);
  });
});

describe('the players of one screen on different sides (COUCH-SIDES)', () => {
  it('together unless chosen; the choice goes with the seat into the match', () => {
    setCouchSeats(3);
    expect(couchTeams(3, [8, 8], 1)).toEqual([1, 1, 1]);
    expect(couchOthers().some((o) => 'side' in o)).toBe(false);
    setCouchSide(2, 1);
    expect(couchTeams(3, [8, 8], 0)).toEqual([0, 0, 1]);
    expect(couchOthers().map((o) => o.side)).toEqual([undefined, 1]);
  });

  it('counted from player 1\'s side: it holds as they change theirs, and goes round on a map with fewer teams', () => {
    expect(couchTeams(3, [8, 8], 1)).toEqual([1, 1, 0]);
    setCouchSide(2, 2);
    expect(couchTeams(3, [4, 4, 4], 0)).toEqual([0, 0, 2]);
    expect(couchTeams(3, [8, 8], 0)).toEqual([0, 0, 0]);
  });

  it('a side without room, and a mode without teams', () => {
    setCouchSide(2, 0);
    expect(couchTeams(3, [2, 6], 0)).toEqual([0, 0, 1]);
    expect(couchTeams(3, [], 0)).toEqual([]);
  });

  it('lasts as long as they sit here', () => {
    setCouchSide(1, 1);
    setCouchSide(2, 1);
    setCouchSeats(2);
    setCouchSeats(3);
    expect([couchSide(1), couchSide(2)]).toEqual([1, 0]);
    setCouchSeats(1);
    setCouchSeats(2);
    expect(couchSide(1)).toBe(0);
    setCouchSeats(1);
  });

  it('the setup\'s cards say who is on each side, the bots without the people', () => {
    // (A side of this screen's players alone names no bots.)
    expect([who(4, true, 3), who(1, false, 1), who(2, true, 1)]).toEqual(['you + 3', '1 player', 'you + 1']);
    expect([who(4, true), who(1, true), who(4, false), who(2, true)]).toEqual(['3 bots + you', '0 bots + you', '4 bots', '1 bot + you']);
    expect([who(4, true, 1), who(4, false, 1), who(4, true, 2), who(4, false, 2)]).toEqual(['2 bots + you + 1', '3 bots + 1 player', '1 bot + you + 2', '2 bots + 2 players']);
  });
});

describe('a second player in a running match (COUCH-MIDMATCH)', () => {
  it('sits down as player 2 with their own card, on player 1\'s side; leaving, the screen is player 1\'s alone', () => {
    setCouchSeats(2);
    setCouchSide(1, 1);
    setCouchSeats(1);
    seatSecond('none', { pad: 1, name: 'Robin', look: 'core.knight' } as Parameters<typeof seatSecond>[1]);
    expect([couchSeats(), couchSide(1), seatName(1)]).toEqual([2, 0, 'Robin']);
    expect(couchLineup()?.map((s) => s.pad)).toEqual(['none', 1]);
    unseatSecond();
    expect([couchSeats(), couchLineup()]).toEqual([1, null]);
  });
});
