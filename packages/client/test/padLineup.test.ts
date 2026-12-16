import { describe, expect, it } from 'vitest';
import { lineupPads, type CouchSeat } from '../src/couchSeats.ts';
import { defaultPads } from '../src/seatPad.ts';

/**
 * GPT audit I01 (P0): a chosen controller gone between Continue and the match must not hand the survivor to another
 * seat. The session seats with `lineupPads(...)?.pads ?? defaultPads(...)`, as sitCouch does.
 */
const seatsFor = (n: number, connected: number[], lineup: CouchSeat[] | null) => lineupPads(n, connected, lineup)?.pads ?? defaultPads(n, connected);
const pairs: [number, number][] = [];
for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) pairs.push([a, b]);

describe('seating keeps each chosen controller with its player (I01)', () => {
  it.each(pairs)('Player 1 on pad %i, the guest on pad %i: either one gone, nobody gets the other\'s', (a, b) => {
    const lineup: CouchSeat[] = [{ pad: a }, { pad: b, name: 'Guest' }];
    // The guest's gone: Player 1 keeps theirs; the guest waits for theirs.
    expect(seatsFor(2, [a], lineup)).toEqual([a, b]);
    expect(lineupPads(2, [a], lineup)?.missing).toEqual([1]);
    // Player 1's gone: the guest keeps theirs.
    expect(seatsFor(2, [b], lineup)).toEqual([a, b]);
    expect(lineupPads(2, [b], lineup)?.missing).toEqual([0]);
    // Both there: as chosen, nobody waiting.
    expect(lineupPads(2, [a, b].sort(), lineup)).toEqual({ pads: [a, b], missing: [] });
  });

  it.each([0, 1, 2, 3])('Player 1 on the keyboard, the guest on pad %i gone: the guest waits, the keyboard stays Player 1\'s', (b) => {
    const lineup: CouchSeat[] = [{ pad: 'none' }, { pad: b, name: 'Guest' }];
    expect(seatsFor(2, [], lineup)).toEqual(['none', b]);
    expect(lineupPads(2, [], lineup)?.missing).toEqual([1]);
    // Another controller there is no one's until someone presses A on it (padOwners.ts).
    const other = (b + 1) % 4;
    expect(seatsFor(2, [other], lineup)).toEqual(['none', b]);
  });

  it('no lineup chosen (or one for another count): the controllers go in order, as before', () => {
    expect(seatsFor(2, [0, 1], null)).toEqual([0, 1]);
    expect(seatsFor(2, [1], null)).toEqual(['none', 1]);
    expect(seatsFor(3, [0, 1], [{ pad: 0 }, { pad: 1 }])).toEqual(['none', 0, 1]);
  });
});
