import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultPads, padName, padNameAt, seatPad, splitScreenOffered, standardPads } from '../src/seatPad.ts';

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

  it("'none' never reads a pad (the keyboard and mouse's seat while the pads are others')", () => {
    withPads([pad(0)]);
    expect(seatPad('none')).toBeNull();
  });

  it('who plays what when nobody chose: fewer pads than seats puts the first seat on keyboard and mouse', () => {
    withPads([null, pad(1), pad(2, ''), pad(3)]);
    expect(standardPads()).toEqual([1, 3]);
    expect(defaultPads(1, [1, 3])).toEqual(['first']);
    expect(defaultPads(2, [])).toEqual(['none', 'none']);
    expect(defaultPads(2, [1])).toEqual(['none', 1]);
    // A pad each: the first seat keeps the keyboard and mouse as well as its pad.
    expect(defaultPads(2, [1, 3])).toEqual([1, 3]);
    expect(defaultPads(3, [1, 3])).toEqual(['none', 1, 3]);
  });
});

describe('split screen offered on this device', () => {
  it('a TV or computer always; a phone or tablet only with a controller connected', () => {
    expect(splitScreenOffered(false, 0)).toBe(true);
    expect(splitScreenOffered(false, 2)).toBe(true);
    expect(splitScreenOffered(true, 0)).toBe(false);
    expect(splitScreenOffered(true, 1)).toBe(true);
  });
});

describe("a controller's name on the couch screen", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("the browser's name without its numbers, the maker where it gives none, or nothing", () => {
    // Chromium, Firefox, Safari.
    expect(padName('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('Xbox Wireless Controller');
    expect(padName('045e-0b13-Xbox Wireless Controller')).toBe('Xbox Wireless Controller');
    expect(padName('DualSense Wireless Controller')).toBe('DualSense Wireless Controller');
    expect(padName('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')).toBe('DualSense Wireless Controller');
    // A name that says nothing: the maker by its vendor id.
    expect(padName('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe('PlayStation controller');
    expect(padName('054c-09cc-Wireless Controller')).toBe('PlayStation controller');
    expect(padName('Unknown Gamepad (Vendor: 057e Product: 2009)')).toBe('Nintendo controller');
    expect(padName('Unknown Gamepad (Vendor: 1234 Product: 5678)')).toBeNull();
    expect(padName('')).toBeNull();
    expect(padName(undefined)).toBeNull();
    // A long name is cut to fit a card.
    expect(padName('Super Ultra Professional Wireless Gaming Controller Edition')!.length).toBeLessThanOrEqual(32);
  });

  it('padNameAt reads the browser\'s controller at that index', () => {
    vi.stubGlobal('navigator', { getGamepads: () => [null, { index: 1, id: '045e-0b13-Xbox Wireless Controller' }] });
    expect(padNameAt(1)).toBe('Xbox Wireless Controller');
    expect(padNameAt(0)).toBeNull();
    expect(padNameAt(3)).toBeNull();
  });
});
