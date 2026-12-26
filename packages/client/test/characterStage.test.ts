import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { stageWay } from '../src/frontend/design/stage.ts';
import { stageLens, type Stand } from '../src/frontend/menuScene.ts';

// The character page's stage, a trial behind `?stage=` (frontend/design/stage.ts, docs/design/2026-12-24-collection-brief.md, step 1).

/** Where a point of the scene comes to in the canvas, in its pixels, through the camera menuScene.ts aims with that lens. */
function seen(p: Vector3, s: Stand): { x: number; y: number } {
  const { fov, x, y } = stageLens(s);
  const view = Matrix.LookAtLH(new Vector3(0, 0.7, 4.4), new Vector3(0, 0.7, 0), Vector3.Up());
  const lens = Matrix.PerspectiveFovLH(fov, s.width / s.height, 0.05, 100).multiply(Matrix.Translation(x, y, 0));
  const c = Vector3.TransformCoordinates(p, view.multiply(lens));
  return { x: ((c.x + 1) / 2) * s.width, y: ((1 - c.y) / 2) * s.height };
}

describe("the stage's lens (menuScene.ts)", () => {
  it('stands the feet where the page says and draws a metre as long as it says, in any canvas', () => {
    const stands: Stand[] = [
      { x: 750.6, y: 612, metre: 264.6, width: 985, height: 750 }, // the stage at 1600 × 900, the canvas in it
      { x: 1365.6, y: 697, metre: 264.6, width: 1600, height: 900 }, // the same place in the whole window
      { x: 288.2, y: 254, metre: 111.8, width: 390, height: 317 }, // a phone's
      { x: 288.2, y: -40, metre: 111.8, width: 390, height: 844 }, // and scrolled off its upper edge
    ];
    for (const s of stands) {
      const feet = seen(Vector3.Zero(), s);
      const head = seen(new Vector3(0, 2.124, 0), s);
      expect(feet.x).toBeCloseTo(s.x, 2);
      expect(feet.y).toBeCloseTo(s.y, 2);
      expect(head.x).toBeCloseTo(s.x, 2);
      expect(s.y - head.y).toBeCloseTo(2.124 * s.metre, 2);
    }
  });

  it("sees a circle on the floor as flat as the page's ring", () => {
    const s: Stand = { x: 750.6, y: 612, metre: 264.6, width: 985, height: 750 };
    const at = (x: number, z: number) => seen(new Vector3(x, 0, z), s);
    const wide = Math.abs(at(0.6, 0).x - at(-0.6, 0).x);
    const deep = Math.abs(at(0, 0.6).y - at(0, -0.6).y);
    expect(deep / wide).toBeCloseTo(0.157, 1);
  });
});

describe('the switch and the sheet (design/stage.ts, stage.css)', () => {
  it('is off without its word in the address', () => {
    expect(stageWay('')).toBeNull();
    expect(stageWay('?stage=')).toBeNull();
    expect(stageWay('?stage=1')).toBeNull();
    expect(stageWay('?test=1&stage=move')).toBe('move');
    expect(stageWay('?stage=under')).toBe('under');
  });

  it("has no rule that could touch today's page or the Armory's", () => {
    const css = readFileSync(new URL('../src/frontend/design/stage.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const heads = [...css.matchAll(/([^{};]+)\{/g)].map((m) => m[1]!.trim()).filter((h) => !h.startsWith('@media'));
    expect(heads.length).toBeGreaterThan(30);
    expect(heads.filter((h) => !/#menu.*\.staged\b|#menu.*\.staged-under\b/.test(h))).toEqual([]);
    expect(css).not.toMatch(/@keyframes|\banimation\b|\btransition\b/);
  });

  it('shares no class name with another sheet of the design', () => {
    // (Match Setup's `.d-body` has 28 px of padding: the figure stood that far beside its ring.)
    const names = (file: string) => new Set([...readFileSync(new URL(`../src/frontend/design/${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(d-[a-z-]+)/g)].map((m) => m[1]!));
    const own = names('stage.css');
    expect(own.size).toBeGreaterThan(5);
    const others = readdirSync(new URL('../src/frontend/design/', import.meta.url)).filter((f) => f.endsWith('.css') && f !== 'stage.css');
    expect(others.length).toBeGreaterThan(0);
    for (const f of others) expect([...names(f)].filter((n) => own.has(n)), f).toEqual([]);
  });
});
