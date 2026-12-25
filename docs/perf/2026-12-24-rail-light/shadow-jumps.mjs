// RAIL-LIGHT: do its shadows jump as the gun turns or its holder walks? The prototype's own sum (railLightPlan.ts) against the
// exact answer, in three small rooms of boxes: node docs/perf/2026-12-24-rail-light/shadow-jumps.mjs   (Node 22.18 or later)
const { RAIL, RAIL_CELLS, RAIL_NUMBERS, RAIL_TAN, beamAcross, beamAlong, beamFrame, castGrid, seenAt } = await import(process.argv[2] ?? '../../../packages/client/src/game/railLightPlan.ts');
const floor = [-6, -0.2, -4, 6, 0, 8], ceiling = [-6, 3, -4, 6, 3.2, 8];
const rooms = {
  // A wall at 3 m with a doorway 1 m wide and 2.1 m high, the next room's far wall at 7 m.
  doorway: { far: 7, boxes: [[-6, 0, 3, -0.5, 3, 3.2], [0.5, 0, 3, 6, 3, 3.2], [-0.5, 2.1, 3, 0.5, 3, 3.2], [-6, 0, 7, 6, 3, 7.2], floor, ceiling] },
  // The same with a window 1.4 m wide, 0.9 to 2 m high.
  window: { far: 7, boxes: [[-6, 0, 3, -0.7, 3, 3.2], [0.7, 0, 3, 6, 3, 3.2], [-0.7, 2, 3, 0.7, 3, 3.2], [-0.7, 0, 3, 0.7, 0.9, 3.2], [-6, 0, 7, 6, 3, 7.2], floor, ceiling] },
  // A table top, a cupboard and a post 12 cm thick before a wall at 6 m.
  furniture: { far: 6, boxes: [[-0.8, 0.7, 2.6, 0.8, 0.76, 3.6], [1.3, 0, 3, 2.2, 1.9, 3.5], [-1.4, 0, 3.4, -1.28, 3, 3.52], [-6, 0, 6, 6, 3, 6.2], floor, ceiling] },
};
/** A ray at boxes: how far it gets, and which way what it meets faces. */
const caster = (list) => (o, d, max, normal) => {
  let best = null, face = 0;
  const from = [o.x, o.y, o.z], way = [d.x, d.y, d.z];
  for (const box of list) {
    let a = 0, b = max, on = 0;
    for (let i = 0; i < 3 && a <= b; i++) {
      if (Math.abs(way[i]) < 1e-12) { if (from[i] < box[i] || from[i] > box[i + 3]) b = -1; continue; }
      const p = (box[i] - from[i]) / way[i], q = (box[i + 3] - from[i]) / way[i];
      if (Math.min(p, q) > a) { a = Math.min(p, q); on = i; }
      b = Math.min(b, Math.max(p, q));
    }
    if (a <= b && (best === null || a < best)) { best = a; face = on; }
  }
  if (normal && best !== null) { [normal.x, normal.y, normal.z] = [0, 1, 2].map((i) => (i === face ? -Math.sign(way[i]) : 0)); }
  return best;
};
const moves = {
  'turning, 60 degrees a second': (t) => ({ o: { x: 0.3, y: 1.45, z: 0 }, yaw: -0.5 + t * 1.047 }),
  'walking across, 3 m/s': (t) => ({ o: { x: -1.5 + 3 * t, y: 1.45, z: 0.4 }, yaw: 0 }),
  'walking up to it, 3 m/s': (t) => ({ o: { x: 0.2, y: 1.45, z: -2 + 3 * t }, yaw: 0.05 }),
};
const cells = new Float32Array(RAIL_NUMBERS), grid = new Float32Array(RAIL_CELLS), F = 60, A = 0.0025;
for (const [room, { far, boxes }] of Object.entries(rooms)) {
  const cast = caster(boxes), points = [];
  for (let x = -3; x <= 3; x += 0.05) { for (let y = 0.05; y < 3; y += 0.05) points.push({ x, y, z: far - 0.001 }); for (let z = 3.3; z < far; z += 0.05) points.push({ x, y: 0.001, z }); }
  for (const [name, at] of Object.entries(moves)) {
    let was = null, wasTrue = null, wrong = 0, n = 0, most = 0, sum = 0, mostTrue = 0, sumTrue = 0, rays = 0;
    for (let f = 0; f <= F; f++) {
      const { o, yaw } = at(f / F), pitch = -0.04, b = beamFrame(o, { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) });
      rays += castGrid(b, cast, grid, cells);
      const now = new Float32Array(points.length), exact = new Float32Array(points.length);
      points.forEach((p, i) => {
        const d = { x: p.x - o.x, y: p.y - o.y, z: p.z - o.z }, z = d.x * b.d.x + d.y * b.d.y + d.z * b.d.z, l = Math.hypot(d.x, d.y, d.z), q = z > 0.05 ? Math.sqrt(Math.max(0, l * l - z * z)) / (z * RAIL_TAN) : 1;
        if (q >= 1) return;
        const light = beamAcross(q) * beamAlong(z), hit = cast(o, { x: d.x / l, y: d.y / l, z: d.z / l }, l * 1.01);
        exact[i] = hit === null || hit >= l * 0.995 ? light : 0;
        now[i] = light * seenAt(b, cells, p);
        n++;
        if (Math.abs(now[i] - exact[i]) > 0.15) wrong++;
      });
      const jump = (a, c) => a.reduce((s, v, i) => s + (Math.abs(v - c[i]) > 0.08 ? A : 0), 0);
      if (was) { const j = jump(now, was), k = jump(exact, wasTrue); most = Math.max(most, j); sum += j; mostTrue = Math.max(mostTrue, k); sumTrue += k; }
      was = now; wasTrue = exact;
    }
    console.log(`${room.padEnd(10)} ${name.padEnd(29)} changes in one frame: most ${most.toFixed(2)} m2 (exact ${mostTrue.toFixed(2)}), on average ${(sum / F).toFixed(3)} (exact ${(sumTrue / F).toFixed(3)}); lit wrongly by more than 15 %: ${((100 * wrong) / n).toFixed(1)} % of what it shines on; ${Math.round(rays / (F + 1))} rays`);
  }
}
