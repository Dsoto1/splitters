/**
 * Each chem lobber's shot in its model's colour (fix batch 2026-12-02, owner: "swap what they shoot"): the pink gun
 * (guns/bubble_blaster_pink.glb) fires the pink goo and is the Goo Gun; the green Tactical Biohazard gun
 * (guns/biohazard_goo_gun.glb) fires the green gas bubbles and is the Acid Blaster. The ids, codes and saved
 * loadouts stay; the models moved with what belongs to them (held copies, hold, muzzle, sights).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getWeapon, weaponCode } from '../src/index.ts';

const { models: entries } = JSON.parse(readFileSync(fileURLToPath(new URL('../../../content/guns.json', import.meta.url)), 'utf8')) as { models: { out: string; glow?: { color: string } }[] };

/** A #rrggbb colour's hue in degrees (0-360). */
function hue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}
const family = (hex: string): string => {
  const h = hue(hex);
  if (h >= 290 && h <= 345) return 'pink';
  if (h >= 70 && h <= 150) return 'green';
  return `other (${Math.round(h)}°)`;
};

describe("each chem lobber's shot in its model's colour", () => {
  const cases = [
    { id: 'core.goo_gun', code: 24, visual: 'goo', model: 'guns/bubble_blaster_pink.glb', colour: 'pink' },
    { id: 'core.bubble_blaster', code: 23, visual: 'bubble', model: 'guns/biohazard_goo_gun.glb', colour: 'green' },
  ];
  for (const c of cases) {
    it(`${c.id}: fires ${c.visual} from the ${c.colour} model, its tracer ${c.colour}`, () => {
      const w = getWeapon(c.id)!;
      expect(weaponCode(w)).toBe(c.code);
      expect(w.projectile?.visual).toBe(c.visual);
      expect(w.view.model).toBe(c.model);
      // Its held copies are the same model's.
      for (const tier of Object.values(w.view.held ?? {})) expect(tier.replace(/\.(medium|high)\.glb$/, '.glb')).toBe(c.model);
      const glow = entries.find((e) => e.out === c.model)?.glow?.color;
      expect(glow, `${c.model}'s glow in content/guns.json`).toBeTruthy();
      expect(family(glow!)).toBe(c.colour);
      expect(family(w.view.tracer)).toBe(c.colour);
    });
  }
});
