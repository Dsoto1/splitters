// Lantern Hall's roof (St. Jasper's; tools/content/kit/library.mjs): a ridge bay between a rounded spire and a rounded hip end, set together
// as on the map. Nobody outside looks through a seam at the pale panels inside, or past them at the sky (ROOF-MARKS).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KINDS } from '../kitprops.mjs';

const props = JSON.parse(readFileSync(new URL('../../../content/kitprops/roof.json', import.meta.url), 'utf8')).props;
/** A piece's triangles, moved to its place (none of the three has a front the turn of which matters here). */
function piece(id, variant, [dx, dy, dz], level = 0) {
  const p = props.find((x) => x.id === id);
  const v = p.variants.find((x) => x.name === variant);
  const m = KINDS[p.generator.kind](v.seed, p.size, { ...p.generator, ...v.set }, v.look, level);
  const at = (i) => [m.P[m.I[i] * 3] + dx, m.P[m.I[i] * 3 + 1] + dy, m.P[m.I[i] * 3 + 2] + dz];
  return Array.from({ length: m.I.length / 3 }, (_, i) => [at(i * 3), at(i * 3 + 1), at(i * 3 + 2)]);
}
const sub = (a, b) => a.map((v, k) => v - b[k]);
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** The first face turned to the eye along a look, as the screen draws it: its normal, or null. */
function first(tris, eye, dir) {
  let best = Infinity;
  let normal = null;
  for (const [a, b, c] of tris) {
    const [u, v] = [sub(b, a), sub(c, a)];
    const n = cross(u, v);
    const d = dot(n, dir);
    if (d >= 0) continue;
    const t = dot(n, sub(a, eye)) / d;
    if (t <= 0 || t >= best) continue;
    const q = sub(eye.map((e, k) => e + dir[k] * t), a);
    const [uu, uv, vv, qu, qv] = [dot(u, u), dot(u, v), dot(v, v), dot(q, u), dot(q, v)];
    const den = uu * vv - uv * uv;
    const [s, r] = [(vv * qu - uv * qv) / den, (uu * qv - uv * qu) / den];
    if (s < -1e-7 || r < -1e-7 || s + r > 1 + 1e-7) continue;
    best = t;
    normal = n.map((x) => x / Math.hypot(...n));
  }
  return normal;
}

describe("Lantern Hall's roof", () => {
  // The walls' top at y = 0; the ridge bay from z = -8 to 0, the spire's middle at 0, the hip end from -8 back.
  const hall = (spire) => [...piece('kit.roof.ridge_bay', 'one_truss', [0, -1.8, -4]), ...piece(spire, 'hall', [0, 0, 0]), ...piece('kit.roof.hip_round', 'shingle', [0, 0, -8 - 8.7 / 2])];
  const roofAt = (x) => (x > 7.4 ? (0.75 * (8.7 - x)) / 1.3 : 0.75 + 4.85 * (1 - x / 7.4));
  it.each([['the spire', 0, 'kit.roof.spire_round'], ['the faceted spire', 0, 'kit.roof.spire_faceted'], ['the hip end', -8, 'kit.roof.spire_round']])('has no hole where the ridge roof meets %s', (_, z, spire) => {
    const tris = hall(spire);
    const through = [];
    for (const s of [-1, 1])
      for (let x = 0.4; x <= 8.4; x += 0.1)
        for (const up of [0.01, 0.03, 0.05, 0.08])
          for (const along of [-1.5, -0.5, 0, 0.5, 1.5])
            for (const slope of [-0.15, 0.1, 0.4]) {
              // Looks in from that side of the hall, from a little under the eaves to well above it, at the seam.
              const dir = [-s, slope * -1, along];
              const p = [s * x, roofAt(x) + up, z];
              const eye = p.map((v, k) => v - dir[k] * 12);
              const n = first(tris, eye, dir);
              if (n && n[1] < -0.05) through.push(`${s < 0 ? 'west' : 'east'} side, ${x.toFixed(1)} m out, ${up} m up`);
            }
    expect([...new Set(through)]).toEqual([]);
  });

  it('has no slit under its own edge where the hip end lies a little lower (seen from the hip, near the eaves)', () => {
    const tris = hall('kit.roof.spire_round');
    const through = [];
    for (const s of [-1, 1])
      for (let x = 0.4; x <= 8.6; x += 0.05)
        for (const off of [-0.02, -0.01, -0.005, 0, 0.005, 0.01])
          for (const along of [0.5, 1.5])
            for (const slope of [0.15, 0.3]) {
              const dir = [-s, -slope, along];
              const eye = [s * x, roofAt(x) + 0.01, -8 + off].map((v, k) => v - dir[k] * 10);
              const n = first(tris, eye, dir);
              if (!n || n[1] < -0.05) through.push(`${s < 0 ? 'west' : 'east'} side, ${x.toFixed(1)} m out`);
            }
    expect([...new Set(through)]).toEqual([]);
  });
});
