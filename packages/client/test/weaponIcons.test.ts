/**
 * Every weapon in the game ships its icon (public/weapon-icons/, captured by tools/content/capture-weapon-icons.mjs,
 * the "Capture portraits" workflow): the kill feed, the loadout, the weapon wheel and the Weapon Manager show it
 * without building the weapon's model. A weapon whose model changes needs its icon captured again
 * (`node tools/content/capture-weapon-icons.mjs <url> <model>`, docs/CONTENT_PIPELINE.md); until then the
 * Manager shows "no picture" and the kill feed builds the model mid-match. The Armory has larger ones of what it
 * lists (public/weapon-pictures/), taken by the same call.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, THROWABLES, throwableModel } from '@tiletrigger/shared';
import { armorySections } from '../src/frontend/armoryData.ts';
import { sideDistance } from '../src/frontend/modelThumbs.ts';
import { SHIPPED_WEAPON_ICONS } from '../src/frontend/weaponIconIndex.ts';
import { WEAPON_PICTURES } from '../src/frontend/weaponPictureIndex.ts';

const PUBLIC = join(dirname(fileURLToPath(import.meta.url)), '../public');
const ICONS = join(PUBLIC, 'weapon-icons');
const weapons = Object.values(CORE_WEAPONS);

describe('weapon icons', () => {
  it('every weapon has a shipped icon for its model', () => {
    const missing = weapons.filter((w) => !SHIPPED_WEAPON_ICONS[w.view.model]).map((w) => `${w.id} (${w.view.model})`);
    expect(missing, 'capture them with tools/content/capture-weapon-icons.mjs').toEqual([]);
  });

  it("every icon in the index is a file that ships, with its hash", () => {
    for (const [model, entry] of Object.entries(SHIPPED_WEAPON_ICONS)) {
      const [file, query] = entry.split('?');
      expect(query, model).toMatch(/^v=[0-9a-f]{10}$/);
      expect(existsSync(join(ICONS, file!)), `${model}: ${file}`).toBe(true);
    }
  });

  it('every throwable with a model has its icon too (the Weapon Manager; sound pass 2)', () => {
    const missing = THROWABLES.map((k) => throwableModel(k)).filter((m): m is string => !!m && !SHIPPED_WEAPON_ICONS[m]);
    expect(missing, 'capture them with tools/content/capture-weapon-icons.mjs').toEqual([]);
  });

  it("no weapon's model, so no picture in the kill feed, is one of the old packs' that ours replaced", () => {
    // (The tank's cannon and the speeder's guns showed the old tank and the old speeder at every kill, 2026-12-25.)
    const old = readFileSync(new URL('../../../content/legacy-packs.json', import.meta.url), 'utf8');
    expect(weapons.filter((w) => old.includes(`"models/${w.view.model}"`)).map((w) => `${w.id} (${w.view.model})`)).toEqual([]);
  });

  it('the index names no model a weapon or throwable no longer uses', () => {
    const used = new Set([...weapons.map((w) => w.view.model), ...THROWABLES.map((k) => throwableModel(k)).filter((m): m is string => !!m)]);
    expect(Object.keys(SHIPPED_WEAPON_ICONS).filter((m) => !used.has(m))).toEqual([]);
  });
});

describe("the Armory's pictures", () => {
  const listed = armorySections().flatMap((s) => s.weapons);

  it('every weapon it lists has one, and nothing else has', () => {
    const missing = listed.filter((w) => !WEAPON_PICTURES[w.view.model]).map((w) => `${w.id} (${w.view.model})`);
    expect(missing, 'capture them with tools/content/capture-weapon-icons.mjs').toEqual([]);
    const used = new Set(listed.map((w) => w.view.model));
    expect(Object.keys(WEAPON_PICTURES).filter((m) => !used.has(m))).toEqual([]);
  });

  it('every one in the list is a file that ships, with its hash; no other file is there', () => {
    const files = Object.entries(WEAPON_PICTURES).map(([model, [entry]]) => {
      const [file, query] = entry.split('?');
      expect(query, model).toMatch(/^v=[0-9a-f]{10}$/);
      return file!;
    });
    expect(readdirSync(join(PUBLIC, 'weapon-pictures')).sort()).toEqual(files.sort());
  });

  it('shows each whole and large: along its width or up its height, never to the edge', () => {
    // (In a picture of 384 x 168: at most 96 % of the width, 84 % of the height, which is 0.3675 of the width; a pixel more or less at the edges.)
    for (const [model, [, long, tall]] of Object.entries(WEAPON_PICTURES)) {
      expect(long, model).toBeLessThan(0.97);
      expect(tall, model).toBeLessThan(0.375);
      expect(Math.max(long / 0.96, tall / 0.3675), model).toBeGreaterThan(0.97);
    }
  });
});

describe('the small pictures', () => {
  /** How much of a strip's width and height what is in this box takes, from as far as its camera stands (at its near side, where it is largest). */
  const takes = (x: number, y: number, z: number) => {
    const away = (sideDistance({ x, y, z }, 128 / 56) - x / 2) * Math.tan(0.3);
    return { wide: z / 2 / (away * (128 / 56)), high: y / 2 / away };
  };

  it('a weapon is as long as its picture is wide', () => {
    // (The AK, and the revolver: they took 71 % and 55 % of it from 17 December to 26 December 2026, when the way back was reckoned with their length.)
    for (const { wide, high } of [takes(0.06, 0.26, 0.88), takes(0.04, 0.15, 0.34)]) {
      expect(wide).toBeGreaterThan(0.8);
      expect(wide).toBeLessThan(1);
      expect(high).toBeLessThan(1);
    }
  });

  it('what is as tall as it is long keeps its top and its bottom', () => {
    const { wide, high } = takes(0.4, 0.4, 0.4);
    expect(high).toBeGreaterThan(0.85);
    expect(high).toBeLessThan(1);
    expect(wide).toBeLessThan(high);
  });
});
