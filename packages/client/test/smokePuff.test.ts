/**
 * SAF01 (GPT MASTER.md "Safari on Mac"): the owner saw grids of rainbow dots across grenade smoke in Safari only. The
 * puff texture was a 2D canvas of white radial gradients uploaded without premultiplied alpha, and the unlit smoke
 * material multiplies its grey by the texture's colour (Babylon default.fragment: finalDiffuse = (emissive) *
 * baseColor.rgb). A canvas that dithers its gradients per channel (Core Graphics) leaves colour noise in the faint
 * edge; un-premultiplied on upload, a pixel of alpha 1/255 with channels 0 or 1 becomes 0 or 255: a saturated dot,
 * in the dither's grid, on every puff card. The puff is now made in code: white everywhere, only its alpha shaped, so
 * no browser's canvas can colour it.
 */
import { describe, expect, it } from 'vitest';
import { SMOKE_PUFF_PX, smokePuffPixels } from '../src/game/smokePuff.ts';

const at = (px: Uint8Array, x: number, y: number) => px.subarray((y * SMOKE_PUFF_PX + x) * 4, (y * SMOKE_PUFF_PX + x) * 4 + 4);

describe('the smoke puff texture (SAF01)', () => {
  const px = smokePuffPixels();

  it('is white in every pixel: only its alpha varies, so nothing can colour the smoke', () => {
    expect(px.length).toBe(SMOKE_PUFF_PX * SMOKE_PUFF_PX * 4);
    for (let i = 0; i < px.length; i += 4) {
      expect(px[i]).toBe(255);
      expect(px[i + 1]).toBe(255);
      expect(px[i + 2]).toBe(255);
    }
  });

  it('is a soft puff: a dense middle, falling to nothing at the corners', () => {
    const middle = at(px, 32, 32)[3]!;
    expect(middle).toBeGreaterThan(200);
    for (const [x, y] of [[0, 0], [63, 0], [0, 63], [63, 63]] as const) expect(at(px, x, y)[3]).toBeLessThan(8);
    // Falls off from the middle along a line out.
    let last = 256;
    let rises = 0;
    for (let x = 32; x < 64; x++) {
      const a = at(px, x, 32)[3]!;
      if (a > last + 6) rises++;
      last = a;
    }
    expect(rises).toBeLessThanOrEqual(2);
  });

  it('is the same every time (made once a scene, the same in every browser)', () => {
    expect(Buffer.from(smokePuffPixels()).equals(Buffer.from(px))).toBe(true);
  });
});
