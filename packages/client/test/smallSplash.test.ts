import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, SplashThin } from '@tiletrigger/shared';
import { explosionFor, smallSplash, splashFor, splashSpecOf } from '../src/game/fxMap.ts';
import { SPLASH_MERGE, SplashMerge } from '../src/game/splashMerge.ts';

const lookup = (id: string) => CORE_WEAPONS[id];
const radius = (id: string, alt = false) => (alt ? CORE_WEAPONS[id]!.alt!.projectile! : CORE_WEAPONS[id]!.projectile!).splashRadius;

describe('small splashes (docs/LOOK.md, "Small splashes")', () => {
  it('are the splashes that throw no one: streams and pops, never rockets or grenades', () => {
    for (const id of ['core.flamethrower', 'core.goo_gun', 'core.bubble_blaster', 'core.singularity', 'core.plasma', 'core.flare_gun']) expect(smallSplash(id, radius(id), lookup), id).toBe(true);
    for (const id of ['core.rockets', 'core.launcher', 'core.swarm', 'core.guided', 'core.disc_launcher']) expect(smallSplash(id, radius(id), lookup), id).toBe(false);
  });

  it('tell a weapon\'s two fires apart by the radius: the plasma rifle\'s bolt is small, its charged orb a blast', () => {
    expect(smallSplash('core.plasma', radius('core.plasma'), lookup)).toBe(true);
    expect(smallSplash('core.plasma', radius('core.plasma', true), lookup)).toBe(false);
    // A singularity's collapse (5 m, 90 damage) is a blast, its orb landing (1 m) is not.
    expect(smallSplash('core.singularity', 5, lookup)).toBe(false);
    expect(splashSpecOf('core.singularity', 5, lookup)).toBeNull();
    // Blasts with no weapon, or a throwable's, are never small.
    expect(smallSplash(undefined, 2, lookup)).toBe(false);
    expect(smallSplash('core.frag', 4, lookup)).toBe(false);
  });

  it('look like what fired them, never the grenade\'s fireball', () => {
    const grenade = explosionFor('core.launcher', null, lookup).effect;
    for (const id of ['core.flamethrower', 'core.goo_gun', 'core.bubble_blaster', 'core.singularity', 'core.plasma']) {
      const fx = splashFor(id, radius(id), lookup);
      expect(fx.effect, id).not.toBe(grenade);
      expect(fx.effect, id).not.toMatch(/explosion/);
    }
    // The goo splash is Poison VFX's purple area, played as its two-second `oneshot` (docs/LOOK.md, "Goo and acid").
    expect(splashFor('core.goo_gun', radius('core.goo_gun'), lookup)).toMatchObject({ pack: 'poison_fx', effect: 'poison_area_vfx_03', anim: 'oneshot' });
    expect(splashFor('core.bubble_blaster', radius('core.bubble_blaster'), lookup)).toMatchObject({ pack: 'poison_fx', effect: 'poison_puddle_vfx_01', anim: 'oneshot' });
    expect(splashFor('core.flamethrower', radius('core.flamethrower'), lookup).tint).toBe('#ff7a1a');
    // The plasma bolt keeps its own map.explosions look.
    expect(splashFor('core.plasma', radius('core.plasma'), lookup)).toEqual(explosionFor('core.plasma', null, lookup));
    // Swarm rockets and a singularity's collapse have their own blasts, not the default.
    expect(explosionFor('core.swarm', null, lookup).effect).not.toBe(explosionFor(undefined, null, lookup).effect);
    expect(explosionFor('core.singularity', null, lookup).tint).toBe('#b07aff');
  });
});

describe('a stream\'s splashes merged (splashMerge.ts)', () => {
  const at = (x: number) => ({ x, y: 0, z: 0 });

  it('one look per shooter every 120 ms on one spot; a new spot or a new shooter gets its own', () => {
    const m = new SplashMerge();
    expect(m.take(3, 'core.flamethrower', at(0), 0)).toBe(true);
    expect(m.take(3, 'core.flamethrower', at(0.5), 50)).toBe(false);
    expect(m.take(4, 'core.flamethrower', at(0.5), 50)).toBe(true);
    expect(m.take(3, 'core.flamethrower', at(2), 60)).toBe(true);
    expect(m.take(3, 'core.flamethrower', at(2), 60 + SPLASH_MERGE.ms)).toBe(true);
    expect(m.take(3, 'core.goo_gun', at(2), 60 + SPLASH_MERGE.ms + 1)).toBe(true);
  });

  it('a flamethrower held on a wall (20 a second) shows about 8 a second; with Reduce flashing on, at most 3 a second', () => {
    const count = (calm: boolean) => {
      const m = new SplashMerge();
      let n = 0;
      for (let t = 0; t < 1000; t += 50) if (m.take(1, 'core.flamethrower', at(0), t, calm)) n++;
      return n;
    };
    expect(count(false)).toBeLessThanOrEqual(10);
    expect(count(false)).toBeGreaterThanOrEqual(6);
    expect(count(true)).toBeLessThanOrEqual(3);
  });

  it('draws every splash the match sent (shared SplashThin), timed by the snapshot\'s tick: none dropped twice', () => {
    // The match sends a held stream's splashes at least 120 ms apart on its ticks (60 a second); snapshots go every 2
    // ticks, so a splash's snapshot time is its tick rounded up to even: still at least 8 ticks (133 ms) apart.
    const thin = new SplashThin();
    const sentTicks: number[] = [];
    for (let tick = 1; tick < 600; tick += 3) if (thin.take(1, 'core.flamethrower', at(0), (tick * 1000) / 60)) sentTicks.push(tick);
    const m = new SplashMerge();
    const drawn = sentTicks.filter((tick) => m.take(1, 'core.flamethrower', at(0), (Math.ceil(tick / 2) * 2 * 1000) / 60));
    expect(sentTicks.length).toBeGreaterThan(50);
    expect(drawn).toEqual(sentTicks);
  });
});
