import { afterEach, describe, expect, it, vi } from 'vitest';
import { seatPad } from '../src/seatPad.ts';

const pad = (index: number, mapping = 'standard', connected = true) => ({ index, mapping, connected }) as unknown as Gamepad;
const withPads = (pads: (Gamepad | null)[]) => vi.stubGlobal('navigator', { getGamepads: () => pads });

describe("a seat's controller (split screen)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("'first' is the first connected pad with the standard layout, as one player has always had", () => {
    withPads([null, pad(1, ''), pad(2, 'standard', false), pad(3), pad(4)]);
    expect(seatPad()?.index).toBe(3);
    expect(seatPad('first')?.index).toBe(3);
  });

  it('a seat bound to a pad reads only that one', () => {
    withPads([pad(0), pad(1)]);
    expect(seatPad(1)?.index).toBe(1);
    expect(seatPad(2)).toBeNull();
  });

  it('a bound pad that is gone or has no standard layout reads as none (no falling back to another seat\'s pad)', () => {
    withPads([pad(0), pad(1, 'standard', false), pad(2, '')]);
    expect(seatPad(1)).toBeNull();
    expect(seatPad(2)).toBeNull();
  });

  it('no pads, or a browser without the gamepad API', () => {
    withPads([]);
    expect(seatPad()).toBeNull();
    vi.stubGlobal('navigator', {});
    expect(seatPad()).toBeNull();
  });
});
