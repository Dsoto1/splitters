import { describe, expect, it, vi } from 'vitest';
import { CORE_WEAPONS, ROUND_IMPACT_LOOKS, type ProjectileVisual, type WeaponDefinition } from '@tiletrigger/shared';
import { landStyle } from '../src/game/projectileLand.ts';
import { GameView } from '../src/game/view.ts';

// How a projectile with no blast lands (owner, 2026-11-25): every gun's no-splash look has an impact, and the X-42's
// energy splash is calm under Reduce flashing (unlit, dimmer, slower, fewer sparks).
describe('projectile landings', () => {
  it("every gun's projectile with no blast of its own has an impact", () => {
    const looks = new Set<ProjectileVisual>();
    for (const w of Object.values(CORE_WEAPONS))
      for (const p of [w.projectile, w.alt?.projectile])
        if (p && p.splashRadius <= 0 && !p.zone && !p.cover && !p.emp && !p.ammoBox && !p.cluster && !p.airstrike && !p.ignites) looks.add(p.visual);
    expect([...looks].sort()).toEqual(expect.arrayContaining(['arrow', 'blasterBolt', 'disc', 'nail', 'shard', 'stinger']));
    for (const look of looks) expect(landStyle(look, false), look).not.toBeNull();
  });

  it("the Blaster X-42's bolt: a glowing orange splash and a scorch; calm, an unlit dimmer slower puff and fewer sparks", () => {
    const loud = landStyle('blasterBolt', false)!;
    const calm = landStyle('blasterBolt', true)!;
    if ('round' in loud.surface || 'round' in calm.surface) throw new Error('the bolt has its own splash');
    expect(loud.surface.glow?.glow).toBe(true);
    expect(loud.surface.scorch).toBeGreaterThan(1);
    expect(calm.surface.glow?.glow).toBe(false);
    expect(calm.surface.glow!.life).toBeGreaterThan(loud.surface.glow!.life);
    expect(calm.surface.glow!.size).toBeLessThan(loud.surface.glow!.size);
    expect(calm.surface.sparks).toBeLessThan(loud.surface.sparks);
    expect(calm.body.glow?.glow).toBe(false);
  });

  it('a blast draws nothing of its own here', () => {
    expect(landStyle('grenade', false)).toBeNull();
    expect(landStyle('rocket', true)).toBeNull();
  });

  it("a gun's own impact look (the Weapon Manager's Ballistics choice): each is a landing look, calm under Reduce flashing", () => {
    for (const look of ROUND_IMPACT_LOOKS) {
      const loud = landStyle(look, false);
      const calm = landStyle(look, true);
      expect(loud, look).not.toBeNull();
      // Calm: nothing lit, on a surface or a body.
      if (!('round' in calm!.surface)) expect(calm!.surface.glow?.glow ?? false, look).toBe(false);
      expect(calm!.body.glow?.glow ?? false, look).toBe(false);
    }
    // No gun ships with one yet: the choice is the owner's, through the Weapon Manager.
    expect(Object.values(CORE_WEAPONS).filter((w) => w.view.impact).map((w) => w.id)).toEqual([]);
  });

  it('a round from a gun with an impact look lands as that look; without one, as a round on the surface', () => {
    const view = Object.create(GameView.prototype) as GameView;
    const projectileLand = vi.fn(() => 'surface' as const);
    Object.assign(view, { projectileLand, physics: null, movingRagdolls: () => [], restingBodyOnRay: () => null, scenario: { glass: { strike: () => { throw new Error('the surface path'); } } } });
    const smg = CORE_WEAPONS['core.smg']!;
    const scorched = { ...smg, view: { ...smg.view, impact: 'blasterBolt' } } as WeaponDefinition;
    const eye = { x: 0, y: 1.6, z: 0 };
    const to = { x: 0, y: 1.6, z: 10 };
    expect(view.landRound({ eye, to, victim: null, zone: 0, strength: 1, def: scorched })).toBeNull();
    expect(projectileLand).toHaveBeenCalledWith({ look: 'blasterBolt', from: eye, to, victim: null });
    projectileLand.mockClear();
    // (The surface's own path starts with the glass; stubbed to stop there.)
    expect(() => view.landRound({ eye, to, victim: null, zone: 0, strength: 1, def: smg })).toThrow('the surface path');
    expect(projectileLand).not.toHaveBeenCalled();
  });
});
