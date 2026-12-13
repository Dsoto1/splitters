import { describe, expect, it } from 'vitest';
import { tuneParticles, type VfxOptions } from '../src/game/godotVfx.ts';
import { LastingFx } from '../src/game/lastingFx.ts';
import { lastingFx } from '../src/game/fxMap.ts';
import type { GodotVfx } from '../src/game/godotVfx.ts';

describe('particle parts tuned (content/vfx.json `tune`, godotVfx.ts tuneParticles)', () => {
  const bubbles = { name: 'Bubbles', type: 'GPUParticles3D', amount: 24, lifetime: 4, process_material: { initial_velocity_min: 0.1, initial_velocity_max: 1.2, spread: 5 } };

  it('shares of the amount, lifetime and starting speed, the pack node left as it was', () => {
    const t = tuneParticles(bubbles, { amount: 0.4, lifetime: 0.6, speed: 0.7 });
    expect(t.amount).toBe(10);
    expect(t.lifetime).toBeCloseTo(2.4);
    const pm = t.process_material as Record<string, number>;
    expect(pm.initial_velocity_min).toBeCloseTo(0.07);
    expect(pm.initial_velocity_max).toBeCloseTo(0.84);
    expect(pm.spread).toBe(5);
    expect(bubbles.amount).toBe(24);
    expect(bubbles.process_material.initial_velocity_max).toBe(1.2);
  });

  it('never fewer than one particle; what it does not name stays the pack\'s', () => {
    expect(tuneParticles(bubbles, { amount: 0.001 }).amount).toBe(1);
    const t = tuneParticles(bubbles, { lifetime: 0.5 });
    expect(t.amount).toBe(24);
    expect(t.process_material).toBe(bubbles.process_material);
  });

  it("the goo puddle's bubbles are fewer and end lower than the pack's (owner, 2026-12-11), and the puddle starts with them so", () => {
    const tune = lastingFx('puddle.goo')?.tune?.Bubbles;
    expect(tune).toBeDefined();
    expect(tune!.amount!).toBeLessThan(0.5);
    // How high a bubble gets: its speed times its life.
    expect((tune!.lifetime ?? 1) * (tune!.speed ?? 1)).toBeLessThan(0.5);
    const started: VfxOptions[] = [];
    const vfx = {
      loopRoom: 4,
      start(_p: string, _e: string, _at: unknown, opts: VfxOptions = {}) {
        started.push(opts);
        return { move() {}, setLevel() {}, setOpen() {}, stop() {}, done: false };
      },
    } as unknown as GodotVfx;
    const fx = new LastingFx(vfx);
    fx.want('zone:1', 'puddle.goo', { x: 0, y: 0, z: 0 });
    fx.update({ x: 0, y: 0, z: 0 });
    expect(started[0]?.tune?.Bubbles).toEqual(tune);
  });
});
