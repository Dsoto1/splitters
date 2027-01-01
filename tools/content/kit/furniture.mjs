// Seats of wood (kit-prop family `seat`; docs/PROCEDURAL_ENVIRONMENT.md §11 Phase 6 part 4): chairs and benches, a seat on four legs under a
// slatted, railed or padded back. Each fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2]; its front is +z (the sitter looks that way). A seat
// collides as two boxes, its back and the block under its seat (a generator's `boxes`: tools/content/kitprops.mjs).
//
// Level 1 keeps the outline (legs, seat, back as blocks); level 2 is the back and the seat.
//
// (The tables, the desk, the bookcases and the office chair that were here are drawn in kit/roomseats.mjs and kit/roomtables.mjs since KIT-REFRESH,
// docs/coordination/2026-12-29-kit-refresh.md; `seatMesh` still draws the chairs of the house and school sets, and gives the others their solid.)

import { rng } from '../env/rng.mjs';
import { Mesh, box, hex, scale3 } from './geom.mjs';
import { woodTone } from './crate.mjs';

const lerp = (p, q, t) => p + (q - p) * t;

/**
 * A chair or bench. Settings `g`: `seat` (seat height, m), `seatT` (seat thickness), `leg` (leg width), `back` (how
 * deep the back's collision is from the rear, m), `slats` (upright slats in the back; 0 for rails across), `rails`
 * (rails across the back when there are no slats). `look`: `wood`, `seat` (hex: a cushion or a painted seat), `back`
 * (hex: a padded panel in the back instead of slats or rails), `jitter`, `grime`.
 */
export function seatMesh(seed, size, g, look, level) {
  const [w, h, d] = size;
  const wood = hex(look.wood);
  if (level >= 2) {
    // The back and the seat as two blocks: a chair's outline, not its bounds.
    const m = new Mesh();
    box(m, [-w / 2, 0, -d / 2], [w / 2, h, -d / 2 + g.leg], scale3(wood, 0.85), ['ny']);
    box(m, [-w / 2, 0, -d / 2 + g.leg], [w / 2, g.seat, d / 2], scale3(wood, 0.8), ['ny', 'nz']);
    return m;
  }
  const r = rng(seed);
  const m = new Mesh();
  const tone = (c, k) => woodTone(c, r, look, seed + k);
  // Solid: the back, floor to top, and the block under the seat.
  m.boxes = [
    [-w / 2, 0, -d / 2, w / 2, h, -d / 2 + g.back],
    [-w / 2, 0, -d / 2 + g.back, w / 2, g.seat, d / 2],
  ];
  const leg = g.leg;
  const st = g.seatT;
  const ySeat = g.seat;
  const legC = tone(scale3(wood, 0.92), 1);
  // Legs: the back pair run up to the top as the back's posts.
  for (const sx of [-1, 1]) {
    const x = sx < 0 ? -w / 2 : w / 2 - leg;
    box(m, [x, 0, -d / 2], [x + leg, h, -d / 2 + leg], legC, ['ny']);
    box(m, [x, 0, d / 2 - leg], [x + leg, ySeat - st, d / 2], legC, ['ny', 'py']);
  }
  // The seat: a cushion's colour when the look gives one.
  const seatC = look.seat ? hex(look.seat) : null;
  box(m, [-w / 2, ySeat - st, -d / 2 + leg], [w / 2, ySeat, d / 2], seatC ? (p) => scale3(seatC, 0.9 + 0.1 * (p[1] >= ySeat ? 1 : 0)) : tone(wood, 2));
  // The back between the posts.
  const bx0 = -w / 2 + leg;
  const bx1 = w / 2 - leg;
  const bz0 = -d / 2 + leg * 0.2;
  const bz1 = -d / 2 + leg * 0.8;
  const top = h - leg * 1.2;
  box(m, [bx0, top, bz0], [bx1, h, bz1], tone(wood, 3), ['nx', 'px']);
  if (level === 0) {
    const slats = g.slats ?? 0;
    if (look.back) {
      // A padded panel between the posts, a little proud of the rail it hangs under.
      const pad = hex(look.back);
      box(m, [bx0 + 0.004, ySeat + (h - ySeat) * 0.24, bz0], [bx1 - 0.004, top, bz1 + 0.01], (p, n) => scale3(pad, n[1] < -0.5 ? 0.7 : n[2] < -0.5 ? 0.8 : 1), ['py']);
    } else if (slats > 0) {
      const low = ySeat + (h - ySeat) * 0.22;
      box(m, [bx0, low, bz0], [bx1, low + leg, bz1], tone(wood, 4), ['nx', 'px']);
      const sw = Math.min(0.045, ((bx1 - bx0) / slats) * 0.5);
      for (let k = 0; k < slats; k++) {
        const x = lerp(bx0, bx1, (k + 0.5) / slats);
        box(m, [x - sw / 2, low + leg, bz0 + 0.004], [x + sw / 2, top, bz1 - 0.004], tone(scale3(wood, 1.04), 10 + k), ['ny', 'py']);
      }
    } else {
      const rails = Math.max(1, g.rails ?? 2);
      for (let k = 0; k < rails; k++) {
        const y = lerp(ySeat + (h - ySeat) * 0.2, top, k / rails);
        box(m, [bx0, y, bz0], [bx1, y + (top - ySeat) / rails * 0.55, bz1], tone(wood, 10 + k), ['nx', 'px']);
      }
    }
    // Stretchers between the legs, low down.
    const sy = ySeat * 0.3;
    const sT = leg * 0.5;
    for (const sx of [-1, 1]) {
      const x = sx < 0 ? -w / 2 + (leg - sT) / 2 : w / 2 - (leg + sT) / 2;
      box(m, [x, sy, -d / 2 + leg], [x + sT, sy + sT, d / 2 - leg], legC, ['nz', 'pz']);
    }
  } else {
    // One panel for the back.
    box(m, [bx0, ySeat + (h - ySeat) * 0.25, bz0], [bx1, top, bz1], look.back ? scale3(hex(look.back), 0.92) : tone(wood, 4), ['nx', 'px', 'py']);
  }
  return m;
}
