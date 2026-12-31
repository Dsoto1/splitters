// The vaulted roof's end cut round a corner tower (kit/roofend.mjs; docs/coordination/2026-12-30-roof-end.md): nothing of
// it past the tower's stone, no gap along the joint, the rest of the bay as the ordinary end has it.
import { describe, expect, it } from 'vitest';
import { hex } from '../kit/geom.mjs';
import { KINDS, load, validate } from '../kitprops.mjs';

const { families } = validate(load());
const family = (id) => families.find((f) => f.id === id);
const made = (id, name, level) => {
  const f = family(id);
  const v = f.variants.find((q) => q.name === name);
  return KINDS[f.generator.kind](v.seed, f.size, { ...f.generator, ...(v.set ?? {}) }, v.look, level);
};
const tris = (m) => Array.from({ length: m.I.length / 3 }, (_, t) => [0, 1, 2].map((k) => m.P.slice(m.I[t * 3 + k] * 3, m.I[t * 3 + k] * 3 + 3)));
/** Heights of the faces a plumb line meets at (x, z). */
const plumb = (T) => (x, z) => {
  const ys = [];
  for (const [a, b, c] of T) {
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(area) < 1e-9) continue;
    const u = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / area;
    const v = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / area;
    if (u >= 0 && v >= 0 && u + v <= 1) ys.push(a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
  }
  return ys.sort((p, q) => q - p);
};
const ENDS = [['kit.roof.vault_end_tower', 1], ['kit.roof.vault_end_tower_mirrored', -1]];
const { r, sides, inset } = family(ENDS[0][0])?.generator.tower ?? {};
const [cx, cz] = [12 - inset, -4 + inset];
/** How far (x, z) lies outside the tower's facets (negative: in the stone). */
const outside = (x, z, side) => Math.max(...Array.from({ length: sides }, (_, i) => (i * 2 * Math.PI) / sides).map((a) => Math.cos(a) * (x * side - cx) + Math.sin(a) * (z - cz))) - r;
/** In the bay's corner past the tower's middle, both ways. */
const corner = (x, z, side) => x * side > cx && z < cz;

describe("the vault's end round a corner tower", () => {
  it("nothing of it stands past the tower's stone, where the ordinary end stands a metre past it", () => {
    for (const level of [0, 1, 2]) {
      const past = (m, side) => Math.max(...tris(m).flat().filter(([x, , z]) => corner(x, z, side)).map(([x, , z]) => outside(x, z, side)), -1);
      expect(past(made('kit.roof.vault_bay', 'arch_end_colour', level), 1)).toBeGreaterThan(0.95);
      for (const [id, side] of ENDS) for (const name of ['colour', 'clear']) expect(past(made(id, name, level), side), `${id} ${name} ${level}`).toBeLessThan(0.001);
    }
    for (const [id, side] of ENDS) {
      const boxes = made(id, 'colour', 0).boxes;
      for (const [x0, y0, z0, x1, y1, z1] of boxes) {
        expect(x1 > x0 && y1 > y0 && z1 > z0).toBe(true);
        for (const x of [x0, x1]) if (corner(x, z0, side) && Math.abs(x) > cx + 0.001) expect(outside(x, z0, side)).toBeLessThan(0.001);
      }
    }
  });

  it('the sheet and the boards run into the stone all along the joint, under a dark flashing', () => {
    for (const level of [0, 1, 2]) for (const [id, side] of ENDS) {
      const at = plumb(tris(made(id, 'colour', level)));
      let tried = 0;
      for (let a = 0; a < 2 * Math.PI; a += 0.05) for (const off of [0.004, -0.02]) {
        const c = Math.max(...Array.from({ length: sides }, (_, i) => Math.cos(a - (i * 2 * Math.PI) / sides)));
        const [x, z] = [(cx + (Math.cos(a) * (r + off)) / c) * side, cz + (Math.sin(a) * (r + off)) / c];
        if (corner(x, z, side) || Math.abs(x) > 11.9 || z < -3.9) continue;
        const ys = at(x, z);
        tried++;
        // The boards, the sheet 6 cm over them and the flashing's top 16 cm over that.
        expect(ys.length, `${id} ${level} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBeGreaterThanOrEqual(off > 0 ? 3 : 2);
        if (off > 0) expect(ys[0] - Math.min(...ys.filter((y) => ys[0] - y < 0.3))).toBeGreaterThan(0.2);
      }
      expect(tried).toBeGreaterThan(140);
    }
  });

  it('away from the tower it is the ordinary end: the same roof, the same window, the same boxes', () => {
    for (const [id, side] of ENDS) for (const level of [0, 1, 2]) {
      const [now, old] = [made(id, 'colour', level), made('kit.roof.vault_bay', 'arch_end_colour', level)];
      const [a, b] = [plumb(tris(now)), plumb(tris(old))];
      for (let x = -11.9; x < 12; x += 0.83) for (let z = -3.7; z < 4; z += 0.61) {
        if (outside(x, z, side) < 0.2 || corner(x, z, side)) continue;
        const [p, q] = [a(x, z), b(x, z)];
        expect([p[0], p.at(-1)].map((y) => y.toFixed(3)), `${id} ${level} at ${x}, ${z}`).toEqual([q[0], q.at(-1)].map((y) => y.toFixed(3)));
      }
      // The window's colours reach the upright and stop there; so do the sill and the bars.
      const look = family(id).variants[0].look;
      const same = (m, i, c) => c.every((v, k) => Math.abs(v - m.C[m.I[i] * 3 + k]) < 1e-6);
      const edge = (cx - Math.tan(Math.PI / sides) * r - 0.09);
      for (const c of [look.glass, look.glass2, look.rib].map((h) => hex(h))) {
        const reach = [];
        for (let i = 0; i < now.I.length; i += 3) if (same(now, i, c)) for (let k = 0; k < 3; k++) {
          const [x, , z] = now.P.slice(now.I[i + k] * 3, now.I[i + k] * 3 + 3);
          if (z < -3.905) reach.push(x * side);
        }
        expect(Math.max(...reach)).toBeLessThan(edge + 1e-6);
      }
      if (level === 0) for (const box of old.boxes) if (side > 0 ? box[3] <= cx : box[0] >= -cx) expect(now.boxes.map(String)).toContain(String(box));
    }
  });

  it('the eave beside the tower is shut, and no lamp hangs in the stone', () => {
    for (const [id, side] of ENDS) for (const level of [0, 1, 2]) {
      const T = tris(made(id, 'colour', level));
      const eave = T.filter((t) => t.every(([x, y]) => Math.abs(x * side - 12) < 1e-6 && y > 1.59 && y < 1.67)).flat().map((p) => p[2]);
      expect([Math.min(...eave), Math.max(...eave)].map((z) => +z.toFixed(2)), `${id} ${level}`).toEqual([-1, 4]);
      // (Under the vault and its flashing nothing is left within the tower or a hand from it.)
      const hung = T.flat().filter(([x, y, z]) => y < 1.2 && outside(x, z, side) < 0.1);
      expect(hung).toEqual([]);
    }
  });
});
