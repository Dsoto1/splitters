import { describe, expect, it } from 'vitest';
import { seatsAfterMenuMove } from '../src/couchSeats.ts';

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
