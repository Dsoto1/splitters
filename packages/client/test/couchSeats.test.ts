import { describe, expect, it } from 'vitest';
import { couchMaxHere, couchSeats, setCouchSeats, seatsAfterMenuMove } from '../src/couchSeats.ts';
import { BROWSER_MAX_PLAYERS } from '@tiletrigger/shared';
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
