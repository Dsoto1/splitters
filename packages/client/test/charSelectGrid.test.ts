/**
 * Characters and the Armory on a wide screen (owner, 2026-11-30: "should be able to show 10 to a row comfortably when in wide screen"): how many stand
 * in a row, in the sheets of the two pages (frontend/design/collection.css, armoryPage.css); the browser checks the drawn rows (e2e `characters`, `armorypage`).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

describe('the Armory, in the same design (design/armoryPage.css)', () => {
  const sheet = readFileSync(fileURLToPath(new URL('../src/frontend/design/armoryPage.css', import.meta.url)), 'utf8');

  it("has two weapons to a row as the picture has them, and five where the characters stand ten to a row", () => {
    const at = sheet.indexOf('@media (min-width: 1800px) and (min-aspect-ratio: 16/9) and (min-height: 700px)');
    expect(at).toBeGreaterThan(0);
    const row = (rules: string) => Number(/ main \{[^}]*--c-n: (\d+);/.exec(rules)![1]);
    expect(row(sheet.slice(0, at))).toBe(2);
    expect(row(sheet.slice(at, sheet.indexOf('\n}\n', at)))).toBe(5);
  });
});

describe('Characters, in the design of December 2026 (design/collection.css)', () => {
  const sheet = readFileSync(fileURLToPath(new URL('../src/frontend/design/collection.css', import.meta.url)), 'utf8');
  const WIDE = '@media (min-width: 1800px) and (min-aspect-ratio: 16/9) and (min-height: 700px)';
  const [narrow, wide] = [sheet.slice(0, sheet.indexOf(WIDE)), sheet.slice(sheet.indexOf(WIDE), sheet.indexOf('\n}\n', sheet.indexOf(WIDE)))];
  /** What the list's rule says there, in a window of that size (px): its sums worked out. (`--u`: a unit of the pictures' page, menuDesign.css.) */
  const said = (rules: string, name: string, [w, h]: readonly [number, number]): number => {
    const unit = Math.min(1.6, Math.max(0.64, Math.min(w / 1600, h / 900)));
    const sum = new RegExp(`\\.c-main \\{[^}]*${name}: ([^;]+);`).exec(rules)![1]!;
    return new Function('min', `return ${sum.replaceAll('calc', '').replaceAll('var(--u)', String(unit)).replaceAll('100vw', String(w))}`)(Math.min) as number;
  };
  const tile = (rules: string, size: readonly [number, number]) => (said(rules, '--c-list', size) - (said(rules, '--c-n', size) - 1) * said(rules, '--c-gap', size)) / said(rules, '--c-n', size);

  it("is the pictures' four to a row in their window, 1600 × 900", () => {
    expect(said(narrow, '--c-n', [1600, 900])).toBe(4);
    // (1024 × 576 in the pictures: 99.4 px a portrait.)
    expect(tile(narrow, [1600, 900])).toBeCloseTo(99.4 * 1.5625, 0);
  });

  it("is ten to a row from about 1920 across, each over 100 px, and leaves the figure and their painted face the window's right", () => {
    expect(sheet.indexOf(WIDE)).toBeGreaterThan(0);
    for (const size of [[1920, 1080], [2560, 1080], [2560, 1440], [3440, 1440]] as const) {
      expect(said(wide, '--c-n', size)).toBe(10);
      expect(tile(wide, size), String(size)).toBeGreaterThan(100);
      expect(listEnd(size) / size[0], String(size)).toBeLessThanOrEqual(0.6201);
    }
  });

  /** Where the list ends on a wide screen (px from the window's left). */
  const listEnd = (size: readonly [number, number]) => {
    const unit = Math.min(1.6, Math.min(size[0] / 1600, size[1] / 900));
    return (size[0] - Math.min(size[0], 1600 * unit)) / 2 + 55 * unit + said(wide, '--c-list', size);
  };

  it('has no painted face under the ten, Pilot Ziggy’s goggles the nearest', () => {
    // Where each face begins, in parts of its painting's width (read off the paintings: a snout, the goggles, a cheek, the beak, the skull; the ear in Ziggy's variants, his goggles as a pilot: that ear reaches 5 px further). The 28 of the third hand-off to the nearest half of a hundredth.
    const faces: Record<string, number> = {
      'core.aztecjaguar': 0.523, 'core.crewpilot': 0.56, 'core.crystalalien': 0.525, 'core.flamingo': 0.534, 'core.t350': 0.565,
      'core.chimp': 0.537, 'core.chimpanzee': 0.559, 'core.chimp_aztec': 0.55, 'core.chimp_cowboy': 0.567, 'core.chimp_cyber': 0.562, 'core.chimp_disco': 0.559,
      'core.chimp_egyptian': 0.59, 'core.chimp_ninja': 0.455, 'core.chimp_roman': 0.581, 'core.chimp_scrapper': 0.587, 'core.chimp_vietnam': 0.592,
      'core.abe': 0.265, 'core.apexscrapper': 0.44, 'core.badgeragent': 0.295, 'core.cheetah': 0.65, 'core.coachtortoise_future': 0.6, 'core.darkastronaut': 0.06,
      'core.goblinwarlord': 0.63, 'core.grizzelda': 0.47, 'core.karen': 0.595, 'core.knight': 0.6, 'core.merc_gladiator': 0.57, 'core.merc_hunter': 0.54,
      'core.merc_smuggler': 0.6, 'core.merc_wasteland': 0.585, 'core.officeworker': 0.6, 'core.ricochet_pearl': 0.54, 'core.salaryman': 0.71, 'core.skeleton_civilwar': 0.7,
      'core.skeletonbiker': 0.645, 'core.snikkit': 0.62, 'core.t350_disco': 0.565, 'core.t350_lifeguard': 0.59, 'core.t350_suit': 0.58, 'core.t350_tourist': 0.58,
      'core.t350_tutu': 0.595, 'core.unclesam': 0.2, 'core.zombiesoldier1': 0.585, 'core.zombiesoldier2': 0.65,
    };
    const { looks } = JSON.parse(readFileSync(fileURLToPath(new URL('../../../content/character-art.json', import.meta.url)), 'utf8')) as { looks: Record<string, { backdrop: [x: number, y: number, width: number] }> };
    expect(Object.keys(looks).sort()).toEqual(Object.keys(faces).sort());
    const share = Number(/\.c-art \{[^}]*width: min\(100%, (\d+)vw\)/.exec(wide)![1]) / 100;
    for (const size of [[1920, 1080], [1920, 950], [2560, 1080], [3440, 1440]] as const) {
      const unit = Math.min(1.6, Math.min(size[0] / 1600, size[1] / 900));
      const art = Math.min(985 * unit, share * size[0]);
      for (const [look, { backdrop: [x, , width] }] of Object.entries(looks)) {
        const face = size[0] - art + art * ((x / 100) * (1 - width / 100) + (faces[look]! * width) / 100);
        expect(face, `${look} at ${size.join(' × ')}`).toBeGreaterThan(listEnd(size));
      }
    }
  });
});
