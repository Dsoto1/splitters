import { describe, expect, it } from 'vitest';
import { ImageProcessingConfiguration } from '@babylonjs/core/Materials/imageProcessingConfiguration';
import { edgeOfPage, edgeOfView } from '../src/game/graphicsSettings.ts';
import { viewRects } from '../src/game/viewsProbe.ts';

const W = 1280;
const H = 720;

/** How bright the edge leaves a pixel (1: untouched), worked out as Babylon's image processing shader does from what `bind` gives it. */
function light(ip: ImageProcessingConfiguration, w = W, h = H): (x: number, y: number) => number {
  const u: Record<string, number[]> = {};
  const effect = {
    getEngine: () => ({ getRenderWidth: () => w, getRenderHeight: () => h }),
    setFloat: () => {},
    setFloat2: (k: string, ...v: number[]) => void (u[k] = v),
    setFloat4: (k: string, ...v: number[]) => void (u[k] = v),
  };
  ip.bind(effect as never);
  const [ix, iy] = u.vInverseScreenSize as [number, number];
  const [sx, sy, ox, oy] = u.vignetteSettings1 as [number, number, number, number];
  const power = u.vignetteSettings2![3]!;
  return (x, y) => {
    const a = (x * ix * 2 - 1) * sx + ox;
    const b = (y * iy * 2 - 1) * sy + oy;
    return (a * a + b * b + 1) ** power;
  };
}

const config = () => {
  const ip = new ImageProcessingConfiguration();
  ip.vignetteEnabled = true;
  ip.vignetteWeight = 1;
  ip.vignetteStretch = 0.6;
  return ip;
};

describe('the darkened picture edge with several players on one screen (Low and Medium)', () => {
  for (const n of [2, 3, 4]) {
    it(`${n} views: each has the edge a page of its own size has`, () => {
      for (const v of viewRects(n)) {
        const ip = config();
        edgeOfView(ip, v, W, H);
        const at = light(ip);
        const own = light(config(), W * v.width, H * v.height);
        for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0.5], [0.5, 0.02], [0.5, 0.98], [0.02, 0.5], [0.98, 0.5]] as const) {
          expect(at((v.x + fx * v.width) * W, (v.y + fy * v.height) * H)).toBeCloseTo(own(fx * W * v.width, fy * H * v.height), 9);
        }
        // Untouched in the middle of the view, and alike on opposite sides.
        expect(at((v.x + v.width / 2) * W, (v.y + v.height / 2) * H)).toBeCloseTo(1, 9);
      }
    });
  }

  it('one player: the page as it was, and as it was again after a split', () => {
    const was = light(config());
    const ip = config();
    edgeOfView(ip, viewRects(2)[1]!, W, H);
    edgeOfPage(ip);
    const now = light(ip);
    for (const [x, y] of [[0, 0], [W, H], [W / 2, 3], [100, 500]] as const) expect(now(x, y)).toBe(was(x, y));
  });
});
