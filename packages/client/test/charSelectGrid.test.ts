/**
 * Character Select on a wide screen (owner, 2026-11-30: "should be able to show 10 to a row comfortably when in wide
 * screen"): from about 1920 across at 16:9 (and ultrawide) the panel widens into the room left of the model and the
 * grid is 10 to a row; narrower windows and phones keep their auto-filled counts. The browser checks the drawn rows
 * (pictures at 1920 × 1080, 2560 × 1080 and a phone in the fix batch's HANDOFF note); this pins the rule itself.
 *
 * Characters and the Armory have pages and sheets of their own since December 2026 (frontend/design/collection.css, armoryPage.css: the parts below).
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const css = readFileSync(fileURLToPath(new URL('../src/style.css', import.meta.url)), 'utf8');

describe('Character Select: 10 to a row on a wide screen', () => {
  const at = css.indexOf('@media (min-width: 1800px) and (min-aspect-ratio: 16/9) and (min-height: 700px)');
  const block = css.slice(at, css.indexOf('\n}\n', at));

  it('is 10 columns in a wider panel, only on a wide 16:9-or-wider screen', () => {
    expect(at).toBeGreaterThan(0);
    expect(block).toContain('.char-sec-tiles { grid-template-columns: repeat(10, minmax(0, 1fr)); }');
    const width = /#menu \.screen\.characters \{ --char-w: min\((\d+)px, (\d+)vw\); \}/.exec(block);
    expect(width).not.toBeNull();
    const [px, vw] = [Number(width![1]), Number(width![2])];
    // 10 tiles of at least ~100 px (names readable) at 1920 and 2560 × 1080, with the model's room kept to the right.
    for (const screen of [1920, 2560]) {
      const panel = Math.min(px, (vw / 100) * screen);
      expect((panel - 20 - 9 * 8) / 10, String(screen)).toBeGreaterThan(100);
      expect(panel / screen, String(screen)).toBeLessThanOrEqual(0.62);
    }
  });

  it('comes after the base rules it widens (a later rule of the same weight wins)', () => {
    for (const base of ['#menu .screen.characters { display: flex; flex-direction: column; --char-w:', '.char-grid { flex: 1 1 auto;', '.char-sec-tiles { display: grid;', '.char-info { flex: none;']) {
      expect(css.indexOf(base), base).toBeGreaterThan(0);
      expect(css.indexOf(base), base).toBeLessThan(at);
    }
  });

  // Fix batch 2026-12-02 (owner: "unable to select 10th character in a row and half of 9th tile"): the drag-to-turn
  // zone over the model was placed for the 900 px panel and lay over the wide panel's right columns. The panel's
  // strip, grid and info and the turn zone read one width, --char-w.
  it('keeps the turn zone right of the panel at every width', () => {
    for (const part of ['.char-jump {', '.char-grid {', '.char-info { flex: none;']) {
      const rule = css.slice(css.indexOf(part), css.indexOf('}', css.indexOf(part)));
      expect(rule, part).toContain('width: var(--char-w');
    }
    const spin = css.slice(css.indexOf('.char-spin { position: fixed;'), css.indexOf('}', css.indexOf('.char-spin { position: fixed;')));
    expect(spin).toMatch(/left: calc\(var\(--char-w[^)]*\)\) \+ 64px\)/);
    // Nothing sets the panel's width but --char-w (a width set on its own would leave the zone behind).
    expect(css).not.toMatch(/\.char-grid, \.char-jump, \.char-info \{ width:/);
  });

  it('leaves narrower windows and phones on their auto-filled counts', () => {
    expect(css).toContain('.char-sec-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; }');
    expect(css).toContain('.char-sec-tiles { grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; }');
  });
});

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
    // Where each face begins, in parts of its painting's width (read off the paintings: a snout, the goggles, a cheek, the beak, the skull; the ear in Ziggy's variants, his goggles as a pilot: that ear reaches 5 px further).
    const faces: Record<string, number> = {
      'core.aztecjaguar': 0.523, 'core.crewpilot': 0.56, 'core.crystalalien': 0.525, 'core.flamingo': 0.534, 'core.t350': 0.565,
      'core.chimp': 0.537, 'core.chimpanzee': 0.559, 'core.chimp_aztec': 0.55, 'core.chimp_cowboy': 0.567, 'core.chimp_cyber': 0.562, 'core.chimp_disco': 0.559,
      'core.chimp_egyptian': 0.59, 'core.chimp_ninja': 0.455, 'core.chimp_roman': 0.581, 'core.chimp_scrapper': 0.587, 'core.chimp_vietnam': 0.592,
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
