// A far planet (kit-prop type `planet`, docs/CONTENT_PIPELINE.md, "Kit props"): scenery for a map in space, stood well past its
// boundary. Drawn here from numbers: no picture, no real planet's map, no text.
//
// Only what the map sees of it is there (+Z; the piece's yaw turns it), since nobody gets round it: from so near a ball shows
// less than its half, so the piece ends at the limb seen from there, and the thin air stands round that. The light on it is
// part of its colours: a lit limb, a soft edge into a dark side. So every normal points straight up: the map's own light
// then brightens or dims it evenly, wherever the map's sun stands. The thin air past its edge fades into a night sky's
// near black, so the piece is for the dark skies (space, night).

import { noise3 } from '../env/noise.mjs';
import { Mesh, bare, clamp01, hex, mix3, scale3 } from './geom.mjs';

const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/**
 * `rings` from the middle to the limb, `seg` round it (closer together on the lit side), `air` the thin air's width as a share
 * of the disc's radius, `from` how many of its radii off it is looked at, `light` where its sun stands.
 */
export function planetMesh(seed, size, g, look) {
  const m = new Mesh();
  const [seg, rings] = [g.seg, g.rings];
  const tMax = Math.acos(1 / g.from);
  // The disc's radius, and the ball's.
  const D = size[1] / 2 / (1 + g.air);
  const R = D / Math.sin(tMax);
  const back = -size[2] / 2 - R * Math.cos(tMax);
  const L = Math.hypot(...g.light);
  const sun = g.light.map((v) => v / L);
  const n = noise3(seed);
  const wisps = noise3(seed + 7);
  const [sea, deep, land, cloud, rim, dark, sky] = ['sea', 'deep', 'land', 'cloud', 'rim', 'dark', 'sky'].map((k) => hex(look[k]));
  // (About 0 to 1, its middle at a half.)
  const fbm = (f, p, k) => 0.5 + 0.55 * (f(p[0] * k, p[1] * k, p[2] * k) + 0.45 * f(p[0] * k * 2.1, p[1] * k * 2.1, p[2] * k * 2.1) + 0.12 * f(p[0] * k * 4.3, p[1] * k * 4.3, p[2] * k * 4.3));
  const day = (d) => smooth(-0.22, 0.85, d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2]) ** 1.3;
  const colour = (d) => {
    let c = mix3(deep, sea, smooth(0.25, 0.8, fbm(n, [d[1], d[2], d[0]], 1.6)));
    c = mix3(c, land, 0.5 * smooth(0.58, 0.72, fbm(n, d, 2.2)));
    // Clouds in long thin bands, bent by a broader swirl.
    const bend = 0.3 * n(d[0] * 2 + 5, d[1] * 2, d[2] * 2) + 0.35 * d[0];
    c = mix3(c, cloud, 0.62 * smooth(0.46, 0.8, fbm(wisps, [d[0], (d[1] + bend) * 3, d[2]], 3)));
    // The air is thickest toward the limb: a broad pale veil, and a thin bright line at the very edge.
    const r = Math.hypot(d[0], d[1]) / Math.sin(tMax);
    c = mix3(c, rim, 0.55 * smooth(0.72, 1, r));
    c = mix3(c, [1, 1, 1], 0.85 * smooth(0.965, 0.995, r));
    return mix3(dark, c, day(d));
  };
  const up = [0, 1, 0];
  // Seven spokes in ten on the lit half.
  const lit = Math.atan2(sun[1], sun[0]);
  const angle = (s) => { const a = (s / seg) * Math.PI * 2; return lit + a - 0.62 * Math.sin(a); };
  const at = (r, z, s) => { const a = angle(s); return [Math.cos(a) * r, size[1] / 2 + Math.sin(a) * r, z]; };
  bare(m, () => {
    const rows = [];
    for (let i = 0; i <= rings; i++) {
      // Even steps of angle: seen from the front they crowd toward the limb, where the air thickens.
      const t = (i / rings) * tMax;
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const p = at(Math.sin(t) * R, Math.cos(t) * R + back, s);
        row.push(m.vertex(p, up, [0, 0], colour([p[0] / R, (p[1] - size[1] / 2) / R, Math.cos(t)])));
      }
      rows.push(row);
    }
    // The thin air past the limb: bright at the edge on the lit side, gone at its outer end.
    for (const [k, glow] of [[0.12, 0.85], [0.35, 0.36], [0.65, 0.1], [1, 0]]) {
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const a = angle(s);
        row.push(m.vertex(at(D * (1 + g.air * k), -size[2] / 2, s), up, [0, 0], mix3(sky, scale3(rim, 1), glow * day([Math.cos(a) * Math.sin(tMax), Math.sin(a) * Math.sin(tMax), 1 / g.from]))));
      }
      rows.push(row);
    }
    const light = (a, b) => Math.abs(m.C[a * 3 + 1] - m.C[b * 3 + 1]);
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let s = 0; s < seg; s++) {
        const [a, b, c, d] = [rows[i][s], rows[i + 1][s], rows[i + 1][s + 1], rows[i][s + 1]];
        if (i === 0) m.tri(a, b, c);
        // Split along the diagonal whose ends are the more alike, or a cloud's edge comes out as a saw.
        else if (light(a, c) <= light(b, d)) m.quad(a, b, c, d);
        else m.quad(b, c, d, a);
      }
    }
  });
  return m;
}
