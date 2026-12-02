/**
 * The first-person gun's own lens (game/gunLens.ts; docs/GUNPLAY_SPEC.md, "The gun in your hands: its own lens"):
 * every gun drawn larger at the hip than the world's wide lens draws it, back to the world's at full aim (sights and
 * optics line up as built), melee weapons, shields and mounted guns untouched; and your own hands in full-body first
 * person capped at a real hand's size (characterAnimator.ts fpHandScale). Owner, 2026-11-29: the Blast Rockets
 * "small and short in the hands", the Gilded Pistol tiny between two huge gloved hands.
 */
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, getWeapon } from '@tiletrigger/shared';
import { GUN_FOV, GUN_LENS, gunLens, hasGunLens } from '../src/game/gunLens.ts';
import { HIP_FOV } from '../src/game/optics.ts';
import { DEFAULT_FOV } from '../src/game/view.ts';
import { FP_HAND_MOST, fpHandScale } from '../src/game/characterAnimator.ts';
import guns from '../../../content/guns.json';

const deg = (r: number) => (r * 180) / Math.PI;

describe("the gun's lens", () => {
  it('is narrower than the world lens: about 61° against 77°, a gun drawn about 1.35 times larger', () => {
    expect(HIP_FOV).toBe(DEFAULT_FOV);
    expect(deg(GUN_FOV)).toBeGreaterThan(55);
    expect(deg(GUN_FOV)).toBeLessThan(65);
    expect(GUN_LENS).toBeGreaterThan(1.3);
    expect(GUN_LENS).toBeLessThan(1.45);
    expect(GUN_LENS).toBeCloseTo(Math.tan(DEFAULT_FOV / 2) / Math.tan(GUN_FOV / 2), 9);
  });

  it('draws every gun larger at the hip, easing back to the world lens at full aim', () => {
    const lensed = Object.values(CORE_WEAPONS).filter(hasGunLens);
    for (const id of ['core.blast_rockets', 'core.gilded_pistol', 'core.pistol', 'core.rifle', 'core.shotgun', 'core.sniper', 'core.smg', 'core.machine_pistol', 'core.lmg']) {
      expect(lensed.map((d) => d.id), id).toContain(id);
    }
    for (const def of lensed) {
      expect(gunLens(def, 0), def.id).toBeCloseTo(GUN_LENS, 9);
      expect(gunLens(def, 1), def.id).toBe(1);
      // (By 0.9 aimed, where a model's optic starts to take the eye, under 1 % is left.)
      expect(gunLens(def, 0.9) - 1, def.id).toBeLessThan(0.01);
      let last = Infinity;
      for (let a = 0; a <= 1; a += 0.1) {
        const k = gunLens(def, a);
        expect(k, def.id).toBeLessThanOrEqual(last);
        last = k;
      }
    }
  });

  it('leaves melee weapons, shields and mounted or vehicle guns on the world lens', () => {
    for (const id of ['core.knife', 'core.katana', 'core.medkit', 'core.grapple', 'core.riot_shield', 'core.mount_mg', 'core.tank_cannon', 'core.speeder_guns']) {
      expect(hasGunLens(getWeapon(id)), id).toBe(false);
      expect(gunLens(getWeapon(id), 0), id).toBe(1);
    }
  });

  it('is applied to real-size guns: every lensed gun model is its real length (content/guns.json)', () => {
    const lengths = new Map((guns as { models: { out: string; length?: number }[] }).models.map((m) => [m.out, m.length]));
    // A reference length per kind (m): what each real gun measures, so a model drawn shrunken in the file fails here.
    const real: Record<string, [number, number]> = {
      'core.pistol': [0.17, 0.22], 'core.gilded_pistol': [0.15, 0.2], 'core.covert_pistol': [0.15, 0.2], 'core.duty_pistol': [0.17, 0.21],
      'core.hand_cannon': [0.25, 0.3], 'core.revolver': [0.28, 0.38], 'core.smg': [0.33, 0.6], 'core.rifle': [0.85, 0.95],
      'core.sniper': [1.05, 1.2], 'core.shotgun': [0.9, 1.1], 'core.blast_rockets': [0.9, 1.0], 'core.m1_garand': [1.05, 1.15],
    };
    for (const [id, [lo, hi]] of Object.entries(real)) {
      const len = lengths.get(getWeapon(id).view.model);
      expect(len, id).toBeGreaterThanOrEqual(lo);
      expect(len, id).toBeLessThanOrEqual(hi);
    }
  });
});

describe('your own hands in first person', () => {
  it('keep 0.85 of their size, and a big hand comes down to a real hand (wrist to knuckles)', () => {
    // An ordinary hand (0.11 m at its own size) keeps 0.85.
    expect(fpHandScale(0.11)).toBe(0.85);
    // Ricochet's gloves (0.134 m) and a gorilla's (0.155 m) come down to FP_HAND_MOST.
    for (const len of [0.134, 0.155, 0.2]) {
      expect(fpHandScale(len) * len, String(len)).toBeCloseTo(FP_HAND_MOST, 9);
      expect(fpHandScale(len)).toBeLessThan(0.85);
    }
    // A hand with no measure (no fingers) keeps the plain scale.
    expect(fpHandScale(0)).toBe(0.85);
    expect(FP_HAND_MOST).toBeGreaterThanOrEqual(0.1);
    expect(FP_HAND_MOST).toBeLessThanOrEqual(0.11);
  });
});
