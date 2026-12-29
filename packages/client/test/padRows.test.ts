import { describe, expect, it } from 'vitest';
import { nextRow, type Stop } from '../src/frontend/design/padRows.ts';

/** Match Setup's panel in small, in the design's own units (docs/design/MENU_REDESIGN.md). */
const at = (left: number, right: number, top: number, height = 45, step = false): Stop => ({ left, top, width: right - left, height, step });

describe("the controller's ring over Match Setup's panel: up and down go row by row", () => {
  /** The Rules tab: tabs over rows whose choices end at the right, each as wide as it needs. */
  const rules: Stop[] = [
    at(792, 1012, 122, 67), // 0 to 3: the tabs
    at(1014, 1204, 122, 67),
    at(1206, 1363, 122, 67),
    at(1365, 1544, 122, 67),
    at(1378, 1448, 209), // 4, 5: Friendly fire
    at(1455, 1517, 209),
    at(1355, 1517, 262, 45, true), // 6: Respawn delay, a stepper
    at(1153, 1240, 315), // 7 to 9: Gravity, much wider
    at(1247, 1330, 315),
    at(1337, 1517, 315),
    at(819, 924, 639), // 10 to 12: the foot
    at(931, 1076, 639),
    at(1402, 1517, 649, 25),
  ];
  const go = (i: number, dir: 'up' | 'down') => nextRow(rules[i]!, rules, dir);
  it('no row is passed over because it is narrower or stands elsewhere', () => {
    expect(go(7, 'up')).toBe(6); // from Gravity's first choice, far to the left, to the stepper: not to the tabs
    expect(go(6, 'up')).toBe(4);
    expect(go(4, 'down')).toBe(6);
    expect(go(6, 'down')).toBe(9);
  });
  it('in the row it takes the control nearest across', () => {
    expect(go(4, 'up')).toBe(3);
    expect(go(1, 'down')).toBe(4);
    expect(go(7, 'down')).toBe(11);
    expect(go(12, 'up')).toBe(9);
  });
  it('a control of another height beside it is in its row, and the last row has nothing after it', () => {
    expect(go(11, 'down')).toBeNull(); // (never Spectate, whose box is lower but beside it)
    expect(go(12, 'down')).toBeNull();
    expect(go(0, 'up')).toBeNull();
  });

  /** The first tab: Change mode, two steppers side by side, then one alone as wide as both (Deathmatch's players), then sizes. */
  const match: Stop[] = [at(819, 1517, 206, 65), at(994, 1157, 285, 49, true), at(1354, 1517, 285, 49, true), at(819, 1517, 387, 49, true), at(819, 930, 451), at(1407, 1517, 451)];
  it('steppers side by side take left and right themselves: down leads from one to the other, and up back', () => {
    const walk = (i: number, dir: 'up' | 'down') => {
      const seen = [i];
      for (let n = nextRow(match[i]!, match, dir); n !== null; n = nextRow(match[n]!, match, dir)) seen.push(n);
      return seen;
    };
    expect(walk(0, 'down')).toEqual([0, 1, 2, 3, 4]);
    expect(walk(5, 'up')).toEqual([5, 3, 2, 1, 0]);
  });
});
