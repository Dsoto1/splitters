/**
 * How far each point of a water surface's grid is from a shore (m), for its foam (waterVisuals.ts; SHALLOW-WHITE,
 * 2026-12-23). The foam went by depth alone, so a wide sheet shallower than it is wide was white from edge to edge.
 *
 * `depths`: the water's depth at each point, `cols` to a row, `dx` and `dz` m apart. A shore is a dry point, or the
 * surface's own edge where it is shallower than `foam` (the water ends there on ground just under it). A point next to a
 * shore counts as on it (the waterline runs somewhere between the two), so a bank keeps all the foam it had.
 */
export function shoreDistances(depths: readonly number[], cols: number, rows: number, dx: number, dz: number, foam: number): Float32Array {
  const out = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const at = j * cols + i;
    const edge = i === 0 || j === 0 || i === cols - 1 || j === rows - 1;
    out[at] = depths[at]! <= 1e-3 || (edge && depths[at]! < foam) ? 0 : Infinity;
  }
  // Two sweeps, there and back, each point from the neighbours already done (a chamfer distance).
  const both = Math.hypot(dx, dz);
  const from = (at: number, i: number, j: number, di: number, dj: number, len: number) => {
    if (i + di < 0 || i + di >= cols || j + dj < 0 || j + dj >= rows) return;
    const d = out[at + dj * cols + di]! + len;
    if (d < out[at]!) out[at] = d;
  };
  for (const way of [-1, 1]) {
    for (let n = 0; n < out.length; n++) {
      const at = way < 0 ? n : out.length - 1 - n;
      const i = at % cols;
      const j = (at - i) / cols;
      from(at, i, j, way, 0, dx);
      from(at, i, j, 0, way, dz);
      from(at, i, j, way, way, both);
      from(at, i, j, -way, way, both);
    }
  }
  // (No shore at all: far from one, but a number a graphics card can blend.)
  const cell = Math.max(dx, dz);
  for (let at = 0; at < out.length; at++) out[at] = Math.min(1000, Math.max(0, out[at]! - cell));
  return out;
}
