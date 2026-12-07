/**
 * Smoke moves smoothly at any frame rate (owner, 2026-12-06: "smoke effects stutter and don't look smooth"). A smoke
 * grenade's cloud is sized by the match 30 times a second (its seconds rounded to tenths); drawn straight from that,
 * it grew and thinned in steps between frames. smoothSmoke eases it every frame.
 */
import { describe, expect, it } from 'vitest';
import { smoothSmoke } from '../src/game/arsenalVisuals.ts';
import { SMOKE, smokeRadius } from '@tiletrigger/shared';

describe('a smoke cloud drawn every frame (arsenalVisuals.ts smoothSmoke)', () => {
  for (const fps of [30, 60, 144]) {
    it(`grows without steps at ${fps} fps from the match's 30 Hz radius`, () => {
      const m: { radius: number; left?: number; goal?: number; at?: number } = { radius: 0 };
      const life = 12;
      const steps: number[] = [];
      let last = -1;
      let lastLeft = Infinity;
      for (let f = 0; f * (1000 / fps) < SMOKE.growSeconds * 1000; f++) {
        const ms = f * (1000 / fps);
        // The match's last snapshot (30 a second): its radius and seconds left (tenths).
        const snap = Math.floor(ms / (1000 / 30)) * (1 / 30);
        const r = smokeRadius(4, snap, life);
        smoothSmoke(m, r, Math.round((life - snap) * 10) / 10, ms);
        if (last >= 0) steps.push(m.radius - last);
        expect(m.left!).toBeLessThanOrEqual(lastLeft + 1e-9);
        lastLeft = m.left!;
        last = m.radius;
      }
      const grow = steps.slice(Math.ceil(fps / 30) + 2);
      // Every frame a little bigger (never a frame still, then a jump): no step much bigger than its neighbours.
      const bad = grow.filter((s, i) => !(s > 0) || (i > 0 && i + 1 < grow.length && s > 1.5 * Math.max(grow[i - 1]!, grow[i + 1]!)));
      expect(bad, JSON.stringify(grow.map((x) => +x.toFixed(5)))).toEqual([]);
    });
  }

  it('counts its seconds down every frame and follows the match when they part by more than the rounding', () => {
    const m: { radius: number; left?: number; goal?: number; at?: number } = { radius: 2 };
    smoothSmoke(m, 4, 5, 0);
    smoothSmoke(m, 4, 5, 50);
    expect(m.left).toBeCloseTo(4.95, 5);
    smoothSmoke(m, 4, 3, 100);
    expect(m.left).toBe(3);
    // Radius 0 (its last moment): it keeps the size it had.
    const r = m.radius;
    smoothSmoke(m, 0, 0.5, 116);
    expect(m.radius).toBeGreaterThanOrEqual(r);
  });
});
