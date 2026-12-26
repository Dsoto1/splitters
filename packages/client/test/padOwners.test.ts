import { describe, expect, it } from 'vitest';
import { PadOwners, type PadLike } from '../src/game/padOwners.ts';

/** A browser controller list with holes: `pads[i]` is the pad at index i, or null. */
const pad = (index: number, id: string, a = false): PadLike => ({ index, id, connected: true, mapping: 'standard', buttons: [{ pressed: a }] });
const list = (...p: (PadLike | null)[]) => p;

describe('somebody sits down in a running match on a free controller (COUCH-MIDMATCH)', () => {
  const open = (seats: ('none' | number)[], now: (PadLike | null)[]) => {
    const o = new PadOwners(seats, now);
    o.open = true;
    return o;
  };
  it('A on a controller nobody has says so; player 1\'s own never does, nor a button held since before', () => {
    const o = open([0], list(pad(0, 'X'), pad(1, 'Y', true)));
    expect(o.frame(list(pad(0, 'X', true), pad(1, 'Y', true))).joined).toBeUndefined();
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y'))).joined).toBeUndefined();
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y', true))).joined).toBe(1);
  });
  it('player 1 on the keyboard: any controller; two pressed in one frame sit one player down', () => {
    const o = open(['none'], list(pad(0, 'X'), pad(1, 'Y')));
    expect(o.frame(list(pad(0, 'X', true), pad(1, 'Y', true))).joined).toBe(0);
  });
  it('closed, it says nothing: in play a free controller is a free controller', () => {
    const o = new PadOwners([0], list(pad(0, 'X'), pad(1, 'Y')));
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y', true))).joined).toBeUndefined();
  });
  it('a seat that waits for its controller goes first: A gives it to them, and nobody new sits down', () => {
    const o = open([0, 1], list(pad(0, 'X'), pad(1, 'Y')));
    o.frame(list(pad(0, 'X'), null));
    o.frame(list(pad(0, 'X'), pad(1, 'Y')));
    const got = o.frame(list(pad(0, 'X'), pad(1, 'Y', true)));
    expect([got.found, got.joined]).toEqual([[{ seat: 1, pad: 1 }], undefined]);
  });
  it('the controller a seat chose, there or not', () => {
    const o = new PadOwners([0, 'none'], list(pad(0, 'X')));
    o.frame(list(null));
    expect([o.padOf(0), o.chosen(0), o.chosen(1)]).toEqual(['none', 0, 'none']);
  });
});

describe('each seat keeps its own controller through a match (padOwners.ts; I01, I03)', () => {
  it('a seat whose controller goes waits; the other seat keeps theirs; A on a free controller takes the seat', () => {
    const o = new PadOwners([0, 1], list(pad(0, 'X'), pad(1, 'Y')));
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y')))).toEqual({ lost: [], found: [] });
    // The guest's goes: only seat 1 waits, seat 0 still reads pad 0.
    expect(o.frame(list(pad(0, 'X'), null))).toEqual({ lost: [1], found: [] });
    expect([o.padOf(0), o.padOf(1)]).toEqual([0, 'none']);
    // Player 1 pressing A on their own controller takes nothing.
    o.frame(list(pad(0, 'X', true), null));
    expect(o.lostSeats()).toEqual([1]);
    // Back at index 1: seen first (a held A doesn't count), then A pressed takes it.
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y', true))).found).toEqual([]);
    o.frame(list(pad(0, 'X'), pad(1, 'Y')));
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y', true))).found).toEqual([{ seat: 1, pad: 1 }]);
    expect([o.padOf(0), o.padOf(1)]).toEqual([0, 1]);
  });

  it('gone and back between two frames (gamepaddisconnected): still gone, and a held button on return does nothing', () => {
    const o = new PadOwners([0, 1], list(pad(0, 'X'), pad(1, 'Y')));
    o.drop(1);
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y', true))).lost).toEqual([1]);
    // (Its A was held when it came back: not a press.)
    expect(o.frame(list(pad(0, 'X'), pad(1, 'Y', true))).found).toEqual([]);
    expect(o.padOf(1)).toBe('none');
  });

  it('another controller at the same index is not the seat\'s: it waits for a press (no inherited seat)', () => {
    const o = new PadOwners(['none', 1], list(null, pad(1, 'Y')));
    expect(o.frame(list(null, pad(1, 'Z'))).lost).toEqual([1]);
    expect(o.padOf(1)).toBe('none');
  });

  it('swapped indices: both seats wait, and each takes the controller its player presses A on', () => {
    const o = new PadOwners([0, 1], list(pad(0, 'X'), pad(1, 'Y')));
    // Same model? Names can match; here they differ, and both moved.
    expect(o.frame(list(pad(0, 'Y'), pad(1, 'X'))).lost).toEqual([0, 1]);
    // Player 2 (who had Y, now at index 0) presses A: the seat that had Y takes it.
    expect(o.frame(list(pad(0, 'Y', true), pad(1, 'X'))).found).toEqual([{ seat: 1, pad: 0 }]);
    expect(o.frame(list(pad(0, 'Y'), pad(1, 'X', true))).found).toEqual([{ seat: 0, pad: 1 }]);
    expect([o.padOf(0), o.padOf(1)]).toEqual([1, 0]);
  });

  it('a seat seated without its controller starts waiting; the keyboard\'s seat never does', () => {
    const o = new PadOwners(['none', 2], list(pad(0, 'X')), [1]);
    expect(o.lostSeats()).toEqual([1]);
    expect(o.padOf(0)).toBe('none');
    // Pad 0 was nobody's: A on it takes seat 1.
    expect(o.frame(list(pad(0, 'X', true))).found).toEqual([{ seat: 1, pad: 0 }]);
    expect(o.lostSeats()).toEqual([]);
  });

  it('a controller another seat has is never taken', () => {
    const o = new PadOwners([0, 1, 2], list(pad(0, 'X'), pad(1, 'Y'), pad(2, 'W')));
    o.frame(list(pad(0, 'X'), pad(1, 'Y'), null));
    expect(o.lostSeats()).toEqual([2]);
    expect(o.frame(list(pad(0, 'X', true), pad(1, 'Y', true), null)).found).toEqual([]);
    expect([o.padOf(0), o.padOf(1), o.padOf(2)]).toEqual([0, 1, 'none']);
  });
});
