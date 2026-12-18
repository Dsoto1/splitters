/**
 * The smoke grenade's puff picture (arsenalVisuals.ts smokeMaterial), made in code (SAF01, GPT MASTER.md "Safari on
 * Mac"): white in every pixel, only its alpha shaped. It was a 2D canvas of white radial gradients; the unlit smoke
 * material multiplies its grey by the texture's colour, and Safari showed grids of rainbow dots across the cloud. A
 * canvas that dithers gradients per channel leaves colour noise in the faint edge, and the upload without
 * premultiplied alpha divides it by that faint alpha: a pixel of alpha 1/255 with channels 0 or 1 comes out 0 or
 * 255. Here there is no colour to go wrong.
 *
 * The same puff as the canvas drew: 14 overlapping soft blobs (a big one in the middle, lumps toward the edge), each a
 * radial fall-off from its alpha at the centre to nothing at its radius, laid over each other ("source-over").
 */

/** The puff's size in pixels (square). */
export const SMOKE_PUFF_PX = 64;

/** The puff's pixels, RGBA bytes, rows from the top. */
export function smokePuffPixels(): Uint8Array {
  const n = SMOKE_PUFF_PX;
  const c = n / 2;
  // The blobs, from the same seeded sequence the canvas used.
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const blobs: { x: number; y: number; r: number; a: number }[] = [];
  for (let i = 0; i < 14; i++) {
    const r = i === 0 ? 30 : 10 + rnd() * 12;
    const ang = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : 6 + rnd() * 14;
    blobs.push({ x: c + Math.cos(ang) * d, y: c + Math.sin(ang) * d, r, a: i === 0 ? 0.8 : 0.45 });
  }
  const px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      // (A pixel's middle, as the canvas samples it.)
      const sx = x + 0.5;
      const sy = y + 0.5;
      let alpha = 0;
      for (const b of blobs) {
        const t = Math.hypot(sx - b.x, sy - b.y) / b.r;
        if (t >= 1) continue;
        const a = b.a * (1 - t);
        alpha = a + alpha * (1 - a);
      }
      const i = (y * n + x) * 4;
      px[i] = 255;
      px[i + 1] = 255;
      px[i + 2] = 255;
      px[i + 3] = Math.round(alpha * 255);
    }
  }
  return px;
}
