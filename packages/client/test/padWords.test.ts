// A controller's own names for its buttons (seatPad.ts padWords), by what the browser calls it.
import { describe, expect, it } from 'vitest';
import { PAD_HINTS } from '../src/game/keyBindings.ts';
import { padLayout, padWords } from '../src/seatPad.ts';

const XBOX = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
const DS4 = 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)';
const DUALSENSE = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';
const SWITCH = 'Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)';

describe('the buttons by their controller’s own names', () => {
  it('knows the maker by its number or its name, and takes Xbox’s for any other', () => {
    expect([XBOX, DS4, DUALSENSE, SWITCH].map(padLayout)).toEqual(['xbox', 'playstation', 'playstation', 'nintendo']);
    // Firefox puts the numbers first; Safari gives the name alone.
    expect([padLayout('054c-0ce6-Wireless Controller'), padLayout('DUALSHOCK 4 Wireless Controller'), padLayout('Joy-Con (L/R)')]).toEqual(['playstation', 'playstation', 'nintendo']);
    expect(['Xbox 360 Controller (XInput STANDARD GAMEPAD)', 'USB Gamepad', '', null, undefined].map(padLayout)).toEqual(Array(5).fill('xbox'));
  });

  it('names every button of a hint, and leaves the d-pad and the sticks', () => {
    expect(['LT + B', 'Hold Y', 'RB', 'LT + D-pad down', 'Hold R3'].map((h) => padWords(h, DS4))).toEqual(['L2 + Circle', 'Hold Triangle', 'R1', 'L2 + D-pad down', 'Hold R3']);
    expect([padWords('View', DS4), padWords('View', DUALSENSE), padWords('Menu', DUALSENSE)]).toEqual(['Share', 'Create', 'Options']);
    // By place: the lower button is Xbox's A and Nintendo's B.
    expect(['A', 'B', 'X', 'Y', 'LT + L3', 'View'].map((h) => padWords(h, SWITCH))).toEqual(['B', 'A', 'Y', 'X', 'ZL + L3', '−']);
    for (const h of Object.values(PAD_HINTS)) expect(padWords(h, XBOX)).toBe(h);
    for (const h of Object.values(PAD_HINTS)) expect(padWords(h, DS4)).not.toMatch(/\b(LB|RB|LT|RT|[ABXY])\b/);
  });
});
