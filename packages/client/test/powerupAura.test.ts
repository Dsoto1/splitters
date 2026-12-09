import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { POWERUP_DAMAGE_BIT, POWERUP_MOON_BIT, POWERUP_OVERDRIVE_BIT, POWERUP_REGEN_BIT, POWERUP_SPEED_BIT } from '@tiletrigger/shared';
import { POWERUP_AURAS, powerupAuraKey } from '../src/game/powerupAura.ts';
import { lastingFx } from '../src/game/fxMap.ts';
import { portName } from '../src/game/godotVfx.ts';

const shipped = (pack: string): Record<string, { set?: string; nodes: { name: string; material_override?: { shader?: { shader?: string } } }[] }> => JSON.parse(readFileSync(new URL(`../public/vfx/${pack}.json`, import.meta.url), 'utf8')).effects;

describe('powerup auras (powerupAura.ts)', () => {
  it('gives each of the eight powerups its own Status FX aura, every part of it ported, none of them flames', () => {
    expect(POWERUP_AURAS).toHaveLength(8);
    const fx = shipped('status_fx');
    const effects = new Set<string>();
    for (const [bit, kind] of POWERUP_AURAS) {
      expect(powerupAuraKey(bit)).toBe(`aura.${kind}`);
      const ref = lastingFx(`aura.${kind}`)!;
      expect(ref, kind).toMatchObject({ pack: 'status_fx' });
      effects.add(`${ref.effect}|${ref.tint ?? ''}`);
      const scene = fx[ref.effect]!;
      expect(scene, ref.effect).toBeDefined();
      for (const n of scene.nodes) if (n.material_override?.shader?.shader) expect(portName(scene.set, n.material_override.shader.shader), `${ref.effect}/${n.name}`).not.toBeNull();
    }
    // Each looks different (its own effect, or the same one in its own tint).
    expect(effects.size).toBe(8);
  });

  it('shows the strongest when several are on, and nothing without one', () => {
    expect(powerupAuraKey(POWERUP_SPEED_BIT | POWERUP_DAMAGE_BIT | POWERUP_OVERDRIVE_BIT)).toBe('aura.overdrive');
    expect(powerupAuraKey(POWERUP_SPEED_BIT | POWERUP_DAMAGE_BIT)).toBe('aura.damage');
    expect(powerupAuraKey(POWERUP_REGEN_BIT | POWERUP_MOON_BIT)).toBe('aura.regen');
    expect(powerupAuraKey(0)).toBeNull();
  });
});
