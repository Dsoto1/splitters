/**
 * The drawn shapes of wrapped splats (owner, 2026-12-05: "ground splats become wrapped splats, with a better look";
 * docs/LOOK.md, "Splats"): pure fields, no Babylon, so tests read them. A shape is a square field `size` × `size` of
 * thickness, 0 outside the splat and up to 1 in its thickest part: an irregular main blob (its edge wobbled by a few
 * low harmonics of seeded noise) with droplets thrown round it, or, on a wall, a blob with drips running down from it
 * (`drip`). splatDecals.ts turns a field into the colour (a thicker, darker rim), the alpha and the normal map
 * (thickness as height) it draws with.
 */

/** A small seeded random number source (mulberry32): the same variant draws the same every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type SplatForm = 'pool' | 'drip';

export interface SplatShape {
  size: number;
  /** Thickness 0..1 per texel, row by row from the top (v = 1 at row 0). */
  thick: Float32Array;
}

/** How much of the field's half-width the main blob reaches at most (the droplets go out to the edge). */
const MAIN = 0.62;
/** The thickness rises over this share of the blob's radius in from its edge (the rim stays thin and dark). */
const EDGE = 0.3;

/**
 * Variant `variant` of a splat's shape (`form`): `pool` (the ground: a blob and droplets) or `drip` (a wall: the blob
 * high in the square and drips running down from its lower edge).
 */
export function splatShape(form: SplatForm, variant: number, size = 128): SplatShape {
  const rnd = seeded(0x5eed + variant * 7919 + (form === 'drip' ? 104729 : 0));
  // The main blob's edge: its radius by angle, a few low harmonics with random phases (an irregular, wet outline).
  const harmonics = [2, 3, 5, 7].map((k, i) => ({ k, amp: (0.16 / (i + 1)) * (0.6 + rnd() * 0.8), phase: rnd() * Math.PI * 2 }));
  const cx = 0;
  const cy = form === 'drip' ? 0.28 : 0;
  const base = form === 'drip' ? 0.42 : MAIN * (0.82 + rnd() * 0.12);
  const radius = (a: number) => base * (1 + harmonics.reduce((s, h) => s + h.amp * Math.sin(h.k * a + h.phase), 0));
  // Droplets: small round spots thrown out past the blob (pool), or the drips below it (drip).
  const drops: { x: number; y: number; r: number }[] = [];
  const runs: { x: number; top: number; bottom: number; w: number }[] = [];
  if (form === 'pool') {
    const n = 5 + Math.floor(rnd() * 5);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = radius(a) * (1.08 + rnd() * 0.45);
      drops.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: 0.025 + rnd() * 0.05 });
    }
  } else {
    const n = 3 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() * 2 - 1) * base * 0.75;
      const w = 0.03 + rnd() * 0.035;
      const bottom = -0.35 - rnd() * 0.6;
      runs.push({ x, top: cy - base * 0.5, bottom, w });
      drops.push({ x, y: bottom, r: w * 1.5 });
    }
  }
  const thick = new Float32Array(size * size);
  for (let row = 0; row < size; row++) {
    const y = 1 - ((row + 0.5) / size) * 2;
    for (let col = 0; col < size; col++) {
      const x = ((col + 0.5) / size) * 2 - 1;
      const dx = x - cx;
      const dy = y - cy;
      const d = Math.hypot(dx, dy);
      const r = radius(Math.atan2(dy, dx));
      let t = r > 0 ? Math.min(1, Math.max(0, (r - d) / (r * EDGE))) : 0;
      for (const p of drops) {
        const q = Math.hypot(x - p.x, y - p.y);
        if (q < p.r) t = Math.max(t, Math.min(1, ((p.r - q) / p.r) * 1.6) * 0.7);
      }
      for (const s of runs) {
        if (y > s.top || y < s.bottom) continue;
        // A drip narrows as it runs down, a bead at its foot (above, in `drops`).
        const along = (s.top - y) / (s.top - s.bottom);
        const w = s.w * (1 - along * 0.45);
        const q = Math.abs(x - s.x);
        if (q < w) t = Math.max(t, Math.min(1, ((w - q) / w) * 1.5) * 0.6);
      }
      thick[row * size + col] = t;
    }
  }
  return { size, thick };
}

/** The share of a shape's field that the splat covers (thickness over 0): tests, and a check on a variant. */
export function coverage(shape: SplatShape): number {
  let n = 0;
  for (const t of shape.thick) if (t > 0) n++;
  return n / shape.thick.length;
}

/**
 * The texels of a shape as RGBA bytes, rows from the bottom (v = 0 first, as a texture is uploaded): `color` (0..1
 * each) in the middle, the rim (thin) down to `rim` of it, so a splat reads thicker and darker at its edge as a drying
 * puddle does; alpha the coverage (eased in over the edge); and with `sheen` a faint rainbow over the thick middle
 * (oil's thin film), added on, so it shows on near-black.
 */
export function shapeColours(shape: SplatShape, o: { color: readonly [number, number, number]; rim: number; sheen?: number }): Uint8Array {
  const n = shape.size;
  const out = new Uint8Array(n * n * 4);
  const rnd = seeded(n * 31 + Math.round(o.rim * 1000));
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      const t = shape.thick[row * n + col]!;
      // The rim: a darker ring where the fluid has pooled against its edge (thin in thickness, a band in from it).
      const rimBand = t > 0 && t < 0.45 ? 1 - Math.abs(t - 0.22) / 0.23 : 0;
      // A little grain, so a big splat doesn't read flat.
      const g = (1 - (1 - o.rim) * Math.max(0, rimBand)) * (0.94 + rnd() * 0.06);
      const c = [o.color[0] * g, o.color[1] * g, o.color[2] * g];
      if (o.sheen && t > 0.4) {
        // Thin-film colours: bands of hue that wander over the pool (as a film's thickness does), faint.
        const x = col / n;
        const y = row / n;
        const h = t * 3 + Math.sin(x * 9 + y * 3) * 1.6 + Math.sin(y * 11 - x * 4 + 1.3) * 1.3 + Math.sin((x + y) * 23) * 0.4;
        const s = o.sheen * 0.14 * Math.min(1, (t - 0.4) / 0.3) * (0.4 + 0.6 * Math.max(0, Math.sin(h * 0.7 + 0.5)));
        c[0]! += s * (0.5 + 0.5 * Math.sin(h));
        c[1]! += s * (0.5 + 0.5 * Math.sin(h + 2.1));
        c[2]! += s * (0.5 + 0.5 * Math.sin(h + 4.2));
      }
      // Row 0 of the field is its top: it goes last.
      const i = ((n - 1 - row) * n + col) * 4;
      for (let k = 0; k < 3; k++) out[i + k] = Math.max(0, Math.min(255, Math.round(c[k]! * 255)));
      out[i + 3] = t > 0 ? Math.round(Math.min(1, t / 0.12) * 255) : 0;
    }
  }
  return out;
}

/**
 * A normal map (tangent space, RGBA bytes, rows from the bottom) from a shape's thickness as height (`depth`: how
 * strongly it bulges): the rim's slope catches the light, the middle lies flat.
 */
export function shapeNormals(shape: SplatShape, depth = 1.2): Uint8Array {
  const n = shape.size;
  const out = new Uint8Array(n * n * 4);
  const h = (r: number, c: number) => shape.thick[Math.max(0, Math.min(n - 1, r)) * n + Math.max(0, Math.min(n - 1, c))]!;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const dx = (h(r, c + 1) - h(r, c - 1)) * depth;
      // (Row 0 is the top: up the texture is down the rows.)
      const dy = (h(r - 1, c) - h(r + 1, c)) * depth;
      const len = Math.hypot(dx, dy, 1);
      const i = ((n - 1 - r) * n + c) * 4;
      out[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      out[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      out[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      out[i + 3] = 255;
    }
  }
  return out;
}
