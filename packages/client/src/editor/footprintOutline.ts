// One outline of a footprint per level (owner, 2026-12-11: "what are the yellow lines that outline a tile … seems
// visually noisy"): a selected or hovered set piece (a building), or a tile of several cells, is drawn as the outer
// edges of the union of its cells on each level, not a box round every cell. Lines along the outline at the level's
// floor and at its top (the top left out where the level above has the same cells: its floor line draws it), and
// upright lines only at the outline's corners. Each line is a thin box set just outside the footprint, so a wall
// standing on the outline doesn't swallow it. A building is outlined round its 4 m bays (buildingBays), other pieces
// and tiles round their grid cells. Pure: editorView.ts turns the boxes into one mesh.
import { BAY, toMap, type SetPieceDefinition, type SetPiecePlacement } from '@tiletrigger/shared';

/**
 * A building's bays on the map ([bx, by, level]; map bay (bx, by) spans world x (bx-1)·4..bx·4), each storey at its
 * level: what its outline goes round. Null for a piece that isn't a building, or a mirrored one (its grid cells then).
 */
export function buildingBays(p: SetPiecePlacement, def: SetPieceDefinition): [number, number, number][] | null {
  const b = def.building;
  if (!b || p.mirror) return null;
  const out: [number, number, number][] = [];
  for (const st of b.storeys) {
    for (const k of st.bays) {
      const [fx, fy] = k.split(',').map(Number) as [number, number];
      const [bx, by] = toMap(p, fx, fy);
      out.push([bx, by, p.z + st.z]);
    }
  }
  return out;
}

/** footprintOutline for map bays (buildingBays). */
export const bayOutline = (bays: readonly (readonly [number, number, number])[], levelHeight: number): OutlineBox[] => footprintOutline(bays, BAY, levelHeight, { shift: -BAY / 2 });

/** A line as a box (world min and max). */
export interface OutlineBox {
  min: [number, number, number];
  max: [number, number, number];
}

const key = (x: number, y: number) => `${x},${y}`;

/**
 * The outline boxes of these cells ([x, y, z]: cell (x, y) on level z, centred at (x·cellSize + shift, ·,
 * y·cellSize + shift)), each line `thick` metres across, set `out` metres outside the footprint.
 */
export function footprintOutline(cells: readonly (readonly [number, number, number])[], cellSize: number, levelHeight: number, opts: { thick?: number; out?: number; shift?: number } = {}): OutlineBox[] {
  const { thick = 0.14, out = 0.22, shift = 0 } = opts;
  const levels = new Map<number, Set<string>>();
  for (const [x, y, z] of cells) {
    let s = levels.get(z);
    if (!s) levels.set(z, (s = new Set()));
    s.add(key(x, y));
  }
  const same = (a: Set<string> | undefined, b: Set<string> | undefined) => !!a && !!b && a.size === b.size && [...a].every((k) => b.has(k));
  const boxes: OutlineBox[] = [];
  const h = thick / 2;
  for (const [z, set] of [...levels].sort((a, b) => a[0] - b[0])) {
    const shape = outlineOf(set);
    // Grid corner (i, j) in world X/Z: the cell (x, y) spans corners x..x+1, y..y+1.
    const wx = (i: number) => (i - 0.5) * cellSize + shift;
    const floor = z * levelHeight;
    const top = (z + 1) * levelHeight;
    const heights = [floor + h + 0.02];
    if (!same(set, levels.get(z + 1))) heights.push(top - h);
    for (const y of heights) {
      for (const r of shape.runs) {
        const off = r.outside * out;
        if (r.axis === 'x') {
          const a = wx(r.from) + r.endOut[0] * out;
          const b = wx(r.to) + r.endOut[1] * out;
          const zc = wx(r.at) + off;
          boxes.push({ min: [Math.min(a, b) - h, y - h, zc - h], max: [Math.max(a, b) + h, y + h, zc + h] });
        } else {
          const a = wx(r.from) + r.endOut[0] * out;
          const b = wx(r.to) + r.endOut[1] * out;
          const xc = wx(r.at) + off;
          boxes.push({ min: [xc - h, y - h, Math.min(a, b) - h], max: [xc + h, y + h, Math.max(a, b) + h] });
        }
      }
    }
    for (const c of shape.corners) {
      const x = wx(c.i) + c.nx * out;
      const zz = wx(c.j) + c.ny * out;
      boxes.push({ min: [x - h, floor + 0.02, zz - h], max: [x + h, top, zz + h] });
    }
  }
  return boxes;
}

/** A straight run of outline along X (at grid row `at`) or along Z (at grid column `at`), from corner `from` to `to`. */
interface Run {
  axis: 'x' | 'z';
  at: number;
  from: number;
  to: number;
  /** Which way is outside, across the run (+1 or -1). */
  outside: number;
  /** How far each end reaches past its corner, in `out`s (so two runs meet at the outset corner). */
  endOut: [number, number];
}

/** The outline of a set of cells: its straight runs and its corners (with the way out at each). */
export function outlineOf(set: ReadonlySet<string>): { runs: Run[]; corners: { i: number; j: number; nx: number; ny: number }[] } {
  const has = (x: number, y: number) => set.has(key(x, y));
  const xs: number[] = [];
  const ys: number[] = [];
  for (const k of set) {
    const [x, y] = k.split(',').map(Number) as [number, number];
    xs.push(x);
    ys.push(y);
  }
  if (!xs.length) return { runs: [], corners: [] };
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Unit edges on the outline. Along X at row j (between cells (i, j-1) and (i, j)): outside +1 (toward +j) when the
  // cell below is in. Along Z at column i (between (i-1, j) and (i, j)): outside +1 when the cell to -i is in.
  const hEdge = new Map<string, number>();
  const vEdge = new Map<string, number>();
  for (let j = y0; j <= y1 + 1; j++) {
    for (let i = x0; i <= x1; i++) {
      const a = has(i, j - 1);
      const b = has(i, j);
      if (a !== b) hEdge.set(key(i, j), a ? 1 : -1);
    }
  }
  for (let i = x0; i <= x1 + 1; i++) {
    for (let j = y0; j <= y1; j++) {
      const a = has(i - 1, j);
      const b = has(i, j);
      if (a !== b) vEdge.set(key(i, j), a ? 1 : -1);
    }
  }
  // Corners: a grid corner where an X edge and a Z edge of the outline meet. Its way out: the X edge's outside (in Z)
  // and the Z edge's (in X).
  const corners: { i: number; j: number; nx: number; ny: number }[] = [];
  const cornerAt = new Map<string, { nx: number; ny: number }>();
  for (let j = y0; j <= y1 + 1; j++) {
    for (let i = x0; i <= x1 + 1; i++) {
      const h = hEdge.get(key(i - 1, j)) ?? hEdge.get(key(i, j));
      const v = vEdge.get(key(i, j - 1)) ?? vEdge.get(key(i, j));
      if (h === undefined || v === undefined) continue;
      const c = { nx: v, ny: h };
      cornerAt.set(key(i, j), c);
      corners.push({ i, j, ...c });
    }
  }
  const runs: Run[] = [];
  // Runs along X: consecutive edges on a row with the same outside, broken at corners.
  for (let j = y0; j <= y1 + 1; j++) {
    let i = x0;
    while (i <= x1) {
      const o = hEdge.get(key(i, j));
      if (o === undefined) {
        i++;
        continue;
      }
      const from = i;
      i++;
      while (i <= x1 && hEdge.get(key(i, j)) === o && !cornerAt.has(key(i, j))) i++;
      runs.push({ axis: 'x', at: j, from, to: i, outside: o, endOut: [cornerAt.get(key(from, j))?.nx ?? 0, cornerAt.get(key(i, j))?.nx ?? 0] });
    }
  }
  for (let i = x0; i <= x1 + 1; i++) {
    let j = y0;
    while (j <= y1) {
      const o = vEdge.get(key(i, j));
      if (o === undefined) {
        j++;
        continue;
      }
      const from = j;
      j++;
      while (j <= y1 && vEdge.get(key(i, j)) === o && !cornerAt.has(key(i, j))) j++;
      runs.push({ axis: 'z', at: i, from, to: j, outside: o, endOut: [cornerAt.get(key(i, from))?.ny ?? 0, cornerAt.get(key(i, j))?.ny ?? 0] });
    }
  }
  return { runs, corners };
}
