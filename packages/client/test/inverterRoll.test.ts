import { describe, expect, it } from 'vitest';
import { floatRoll } from '../src/game/view.ts';

/** INVERTER-2: a body a Gravity Inverter lifted rolls a little (the model others see), and is upright before and after. */
describe('a lifted body\'s roll', () => {
  it('starts and ends upright, never past 8 degrees or so, never fast', () => {
    for (const slot of [0, 1, 7]) {
      expect([...floatRoll(0, 2000, slot), ...floatRoll(2000, 2000, slot), ...floatRoll(2500, 2000, slot)]).toEqual([0, 0, 0, 0, 0, 0]);
      let most = 0, last = floatRoll(0, 2000, slot);
      for (let t = 0; t <= 2000; t += 16) {
        const now = floatRoll(t, 2000, slot);
        most = Math.max(most, Math.hypot(...now));
        expect(Math.hypot(now[0] - last[0], now[1] - last[1])).toBeLessThan(0.02);
        last = now;
      }
      expect(most).toBeGreaterThan(0.1);
      expect(most).toBeLessThanOrEqual(0.1401);
    }
  });
});
