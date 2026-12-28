// Collision boxes for round bodies (a generator's `boxes`: tools/content/kitprops.mjs). A shot counts only on drawn faces inside a piece's boxes
// (shared sim/propShotShapes.ts), so the boxes have to hold what is drawn; and a player is stopped by the boxes, so they may not reach far beyond it.
// Straight boxes nested in a circle do one or the other. Turned ones (a seventh number, the turn about the box's own middle in radians) do both.

/**
 * A turned shell's body (geom.mjs `lathe`, `cyl`: `sides` corners on the radius `r`, the first at the angle `phase` from +x to +z), from `y0` to `y1`: half as
 * many boxes as it has sides, each from one flat side through to the one opposite. Together they are that many-sided body exactly.
 */
export function around(r, y0, y1, sides, { phase = 0, cx = 0, cz = 0 } = {}) {
  const deep = r * Math.cos(Math.PI / sides);
  const half = r * Math.sin(Math.PI / sides);
  return Array.from({ length: sides / 2 }, (_, k) => [cx - deep, y0, cz - half, cx + deep, y1, cz + half, -(phase + ((k + 0.5) * 2 * Math.PI) / sides)]);
}

/**
 * Boxes that hold a solid, roughly round piece as it is drawn on the mesh `m`: in every band of height between two of `ys`, the many-sided body (`sides` flats,
 * the first facing `phase`) that just takes in all that is drawn there. `from`: only what `m` got from that vertex on.
 */
export function wrapped(m, ys, sides, { phase = 0, from = 0 } = {}) {
  const out = [];
  const dirs = Array.from({ length: sides }, (_, k) => phase + (k * 2 * Math.PI) / sides).map((a) => [Math.cos(a), Math.sin(a)]);
  const cut = (pts, y, keep) => pts.flatMap((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const [a, b] = [keep * (p[1] - y), keep * (q[1] - y)];
    const between = (a > 0 && b < 0) || (a < 0 && b > 0);
    return [...(a >= 0 ? [p] : []), ...(between ? [p.map((c, k) => c + ((q[k] - c) * a) / (a - b))] : [])];
  });
  for (let j = 0; j + 1 < ys.length; j++) {
    let reach = 0;
    for (let i = 0; i < m.I.length; i += 3) {
      if (m.I[i] < from) continue;
      const pts = cut(cut([0, 1, 2].map((k) => m.P.slice(m.I[i + k] * 3, m.I[i + k] * 3 + 3)), ys[j], 1), ys[j + 1], -1);
      for (const [x, , z] of pts) for (const [c, n] of dirs) reach = Math.max(reach, x * c + z * n);
    }
    if (reach > 0) out.push(...around(reach / Math.cos(Math.PI / sides), ys[j], ys[j + 1], sides, { phase: phase - Math.PI / sides }));
  }
  return out;
}
