/**
 * Weapon models' draw-time scale (game/weaponScale.ts): `view.modelScale` in every view, `view.modelScale3p` on top
 * everywhere but first person (owner, 2026-12-04: Valeria Sandstorm's spear far too large in Character Select; the
 * shields drawn at their old size there).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import { weaponModelScale } from '../src/game/weaponScale.ts';

const root = new URL('../../../', import.meta.url);
const src = (p: string) => readFileSync(new URL(p, root), 'utf8');

describe('weapon model scale', () => {
  it('the spear is a real spear in others\' hands (1.9 m, a 3 cm shaft), first person as tuned', () => {
    const spear = CORE_WEAPONS['core.spear']!;
    expect(weaponModelScale(spear, true)).toBeNull();
    const k = weaponModelScale(spear, false)!;
    // Built 2.0 m long with a 6.5 cm shaft (content/guns.json; its model's middle section).
    expect(2.0 * k[2]).toBeGreaterThan(1.8);
    expect(2.0 * k[2]).toBeLessThanOrEqual(2.0);
    expect(0.065 * k[0]).toBeLessThan(0.035);
    expect(0.065 * k[1]).toBeLessThan(0.035);
  });

  it('a weapon with neither keeps its built size; modelScale applies in every view', () => {
    expect(weaponModelScale(CORE_WEAPONS['core.rifle']!, false)).toBeNull();
    expect(weaponModelScale({ view: { modelScale: [2, 2, 2] } } as never, true)).toEqual([2, 2, 2]);
    expect(weaponModelScale({ view: { modelScale: [2, 2, 2], modelScale3p: [0.5, 1, 1] } } as never, false)).toEqual([1, 2, 2]);
  });

  it('Character Select, a pickup, a thrown spear and others\' hands draw weapons at that scale', () => {
    const menu = src('packages/client/src/frontend/menuScene.ts');
    expect(menu).toMatch(/scaleWeaponModel\?\.\(node, w\)/);
    expect(menu).toMatch(/scaleWeaponModel\?\.\(shieldNode, shield\)/);
    // (On demand there: not in the menu's first JS, whose gzip budget it tipped over; docs/LOADING.md.)
    expect(menu).not.toMatch(/^import .*weaponScale/m);
    expect(menu).toMatch(/import\('\.\.\/game\/shieldArm3p\.ts'\)[^\n]*m\.scaleWeaponModel/);
  });

  it('only melee weapons and shields have a draw-time scale (Character Select scales them with the melee holds)', () => {
    const scaled = Object.values(CORE_WEAPONS).filter((w) => w.view.modelScale || w.view.modelScale3p);
    expect(scaled.length).toBeGreaterThan(0);
    for (const w of scaled) expect(w.kind === 'melee' || !!w.guard, w.id).toBe(true);
    expect(src('packages/client/src/game/pickupVisuals.ts')).toMatch(/scaleWeaponModel\(model, getWeapon\(fx\.weapon\)\)/);
    const view = src('packages/client/src/game/view.ts');
    expect(view).toMatch(/scaleWeaponModel\(model, getWeapon\('core\.spear'\)\)/);
    expect(view).toMatch(/scaleWeaponModel\(node, def\);\n\s*\/\/ A held gun's shadow/);
    // Your own first-person shield: modelScale only.
    expect(view).toMatch(/scaleShieldModel\(node, sdef, true\)/);
  });
});
