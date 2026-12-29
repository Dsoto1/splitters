// The market counter (kit-prop family `stall`): a long plank counter, panelled or draped. It collides as its box.

import { rng } from '../env/rng.mjs';
import { Mesh, box, groundShade, hex, scale3, standIn } from './geom.mjs';
import { woodTone } from './crate.mjs';

const lerp = (p, q, t) => p + (q - p) * t;

/**
 * A market counter: a long plank top on a panelled or draped front. Settings `g`: `top` (thickness, m), `over` (how
 * far the top overhangs the body), `posts` (uprights along a side). `look`: `wood`, `top` (hex), `cloth` (hex: draped
 * to the ground instead of panels), `jitter`, `grime`.
 */
export function counterMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const wood = hex(look.wood);
  const topC = hex(look.top ?? look.wood);
  if (level >= 2) return standIn(size, topC, scale3(look.cloth ? hex(look.cloth) : wood, 0.8));
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  const alongZ = d >= w;
  const L = alongZ ? d : w;
  const T = alongZ ? w : d;
  const P = (u, y, v) => (alongZ ? [v, y, u] : [u, y, v]);
  const bx = (u0, y0, v0, u1, y1, v1, c, skip = []) => {
    const a = P(u0, y0, v0);
    const b = P(u1, y1, v1);
    // (Face names are in world axes: the long axis swaps x and z.)
    const sw = (k) => (alongZ ? { px: 'pz', nx: 'nz', pz: 'px', nz: 'nx' }[k] ?? k : k);
    box(m, [Math.min(a[0], b[0]), y0, Math.min(a[2], b[2])], [Math.max(a[0], b[0]), y1, Math.max(a[2], b[2])], c, skip.map(sw));
  };
  const t = g.top;
  const over = g.over ?? 0.04;
  const boards = level === 0 ? 3 : 1;
  for (let i = 0; i < boards; i++) bx(-L / 2, h - t, -T / 2 + (T * i) / boards, L / 2, h, -T / 2 + (T * (i + 1)) / boards, tone(topC, 10 + i), [...(i > 0 ? ['nz'] : []), ...(i < boards - 1 ? ['pz'] : [])]);
  if (look.cloth) {
    const c = hex(look.cloth);
    bx(-L / 2 + over, 0, -T / 2 + over, L / 2 - over, h - t, T / 2 - over, (p) => scale3(c, groundShade(p[1], 0.4, 0.7)), ['ny', 'py']);
    return m;
  }
  bx(-L / 2 + over, 0, -T / 2 + over, L / 2 - over, h - t, T / 2 - over, tone(scale3(wood, 0.85), 1), ['ny', 'py']);
  if (level === 0) {
    // Uprights and a kick board proud of the panels.
    const posts = Math.max(2, g.posts ?? 5);
    for (const sv of [-1, 1])
      for (let k = 0; k < posts; k++) {
        const u = lerp(-L / 2 + over, L / 2 - over - 0.07, k / (posts - 1));
        bx(u, 0, sv < 0 ? -T / 2 + over - 0.02 : T / 2 - over, u + 0.07, h - t, sv < 0 ? -T / 2 + over : T / 2 - over + 0.02, tone(wood, 20 + k), ['ny', 'py', sv < 0 ? 'pz' : 'nz']);
      }
  }
  return m;
}
