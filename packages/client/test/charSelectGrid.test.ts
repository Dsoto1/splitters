/**
 * Character Select on a wide screen (owner, 2026-11-30: "should be able to show 10 to a row comfortably when in wide
 * screen"): from about 1920 across at 16:9 (and ultrawide) the panel widens into the room left of the model and the
 * grid is 10 to a row; narrower windows and phones keep their auto-filled counts. The browser checks the drawn rows
 * (pictures at 1920 × 1080, 2560 × 1080 and a phone in the fix batch's HANDOFF note); this pins the rule itself.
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
  // strip, grid and info and both turn zones (Character Select's and the Armory's) read one width, --char-w.
  it('keeps the turn zone right of the panel at every width', () => {
    const armory = readFileSync(fileURLToPath(new URL('../src/frontend/armory.css', import.meta.url)), 'utf8');
    for (const part of ['.char-jump {', '.char-grid {', '.char-info { flex: none;']) {
      const rule = css.slice(css.indexOf(part), css.indexOf('}', css.indexOf(part)));
      expect(rule, part).toContain('width: var(--char-w');
    }
    const spin = css.slice(css.indexOf('.char-spin { position: fixed;'), css.indexOf('}', css.indexOf('.char-spin { position: fixed;')));
    expect(spin).toMatch(/left: calc\(var\(--char-w[^)]*\)\) \+ 64px\)/);
    expect(armory).toMatch(/\.armory \.armory-spin \{ left: calc\(var\(--char-w[^)]*\)\) \+ 64px\); \}/);
    // Nothing sets the panel's width but --char-w (a width set on its own would leave the zone behind).
    expect(css).not.toMatch(/\.char-grid, \.char-jump, \.char-info \{ width:/);
  });

  it('leaves narrower windows and phones on their auto-filled counts', () => {
    expect(css).toContain('.char-sec-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; }');
    expect(css).toContain('.char-sec-tiles { grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; }');
  });
});
