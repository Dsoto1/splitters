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
    const width = /\.char-grid, \.char-jump, \.char-info \{ width: min\((\d+)px, (\d+)vw\); \}/.exec(block);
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
    for (const base of ['.char-grid { flex: 1 1 auto;', '.char-sec-tiles { display: grid;', '.char-info { flex: none;']) {
      expect(css.indexOf(base), base).toBeGreaterThan(0);
      expect(css.indexOf(base), base).toBeLessThan(at);
    }
  });

  it('leaves narrower windows and phones on their auto-filled counts', () => {
    expect(css).toContain('.char-sec-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 8px; }');
    expect(css).toContain('.char-sec-tiles { grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); gap: 6px; }');
  });
});
