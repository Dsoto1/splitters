import { describe, expect, it } from 'vitest';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { STAGE_BACK, STAGE_EYE, stageLens, type Stand } from '../src/frontend/menuScene.ts';

// Where the live figure stands on the stage of Characters (frontend/design/stage.ts says it, menuScene.ts aims the camera so).

/** Where a point of the scene comes to in the canvas, in its pixels, through the camera menuScene.ts aims with that lens. */
function seen(p: Vector3, s: Stand): { x: number; y: number } {
  const { fov, x, y } = stageLens(s);
  const view = Matrix.LookAtLH(new Vector3(0, STAGE_EYE, STAGE_BACK), new Vector3(0, STAGE_EYE, 0), Vector3.Up());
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
