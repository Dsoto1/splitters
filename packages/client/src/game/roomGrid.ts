import { boxQuat, type WorldBox } from '@tiletrigger/shared';

/**
 * Where a map is indoors, worked out once from its boxes without a ray. A grid of half-metre
 * cells: what a box fills, what sees the sky straight up, and how far everything else is from the open along the floor
 * (through a doorway, not over a window's sill). Under a roof and FULL m or more in from the open counts as indoors (1), up
 * to NONE m not at all (0), so an outer wall under its eaves stays outdoors and a doorway fades over a metre.
 */
const DX = 0.5;
const DY = 0.5;
const NONE = 1;
const FULL = 2;
/** From here up a cell is filled; what is over it says how high its own top stands, in 32nds of a cell from a cell below its foot. */
const SOLID = 128;
const TOP = 32;
const WHOLE = SOLID + 2 * TOP;
/** A sill stands at least this far (m) over the floors on both its sides (a step or a threshold is less). */
const SILL = 0.6 / DY;
/** How far a cell is from the open, in quarter metres: 2 to the next cell, 3 across a corner (so an edge of light runs round, not in a diamond). */
const ALONG = 2;
const ACROSS = 3;
const UNIT = DX / ALONG;
const REACH = Math.round(FULL / UNIT);
/** A prop this big (m² across, or m high) counts as part of the building: a kit's roof or wall. */
const PROP_AREA = 2;
const PROP_TALL = 2;

export class RoomGrid {
  private readonly x0: number;
  private readonly y0: number;
  private readonly z0: number;
  private readonly nx: number;
  private readonly ny: number;
  private readonly nz: number;
  /** 0: indoors; 1 + quarter metres from the open sky; SOLID. */
  private readonly cells: Uint8Array;
  /** The lowest cell of each column that sees the sky (above it all do). */
  private readonly sky: Int32Array;
  readonly ms: number;

  constructor(boxes: readonly WorldBox[]) {
    const t0 = performance.now();
    const use = boxes.filter((b) => b.kind !== 'barrier' && !b.bodyOnly && b.sourceId !== 'ground' && (b.kind !== 'prop' || (b.max[0] - b.min[0]) * (b.max[2] - b.min[2]) >= PROP_AREA || b.max[1] - b.min[1] >= PROP_TALL));
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    const around = (b: WorldBox): [number, number, number, number, number, number] => {
      const h = [(b.max[0] - b.min[0]) / 2, (b.max[1] - b.min[1]) / 2, (b.max[2] - b.min[2]) / 2] as const;
      const c = [(b.max[0] + b.min[0]) / 2, (b.max[1] + b.min[1]) / 2, (b.max[2] + b.min[2]) / 2] as const;
      if (!b.yaw && !b.pitch && !b.roll) return [c[0], c[1], c[2], h[0], h[1], h[2]];
      const m = axes(b);
      return [c[0], c[1], c[2], ...([0, 1, 2].map((i) => Math.abs(m[i]!) * h[0] + Math.abs(m[3 + i]!) * h[1] + Math.abs(m[6 + i]!) * h[2]) as [number, number, number])];
    };
    const ab = use.map(around);
    for (const a of ab) for (let i = 0; i < 3; i++) (lo[i] = Math.min(lo[i]!, a[i]! - a[3 + i]!)), (hi[i] = Math.max(hi[i]!, a[i]! + a[3 + i]!));
    if (!use.length) lo.fill(0), hi.fill(0);
    this.x0 = lo[0]! - 1;
    this.y0 = lo[1]! - 1;
    this.z0 = lo[2]! - 1;
    this.nx = Math.ceil((hi[0]! + 1 - this.x0) / DX) + 1;
    this.ny = Math.ceil((hi[1]! + 1 - this.y0) / DY) + 1;
    this.nz = Math.ceil((hi[2]! + 1 - this.z0) / DX) + 1;
    const { nx, ny, nz } = this;
    const g = (this.cells = new Uint8Array(nx * ny * nz));
    // What the boxes fill: a cell whose middle lies in the box, thin ones thickened to half a cell each way so none slips through.
    const top = (y: number, iy: number): number => SOLID + Math.min(127, Math.max(0, Math.round(((y - this.y0) / DY - iy + 1) * TOP)));
    use.forEach((b, n) => {
      const a = ab[n]!;
      const turned = !!(b.pitch || b.roll || (b.yaw && Math.abs(Math.sin(2 * b.yaw)) > 1e-3));
      const least = turned ? DX * 0.71 : DX / 2 + 1e-4;
      const e = [Math.max(a[3], least), Math.max(a[4], DY / 2 + 1e-4), Math.max(a[5], least)] as const;
      const from = (v: number, o: number, d: number) => Math.max(0, Math.ceil((v - o) / d - 0.5));
      const ix0 = from(a[0] - e[0], this.x0, DX), ix1 = Math.min(nx - 1, Math.floor((a[0] + e[0] - this.x0) / DX - 0.5));
      const iy0 = from(a[1] - e[1], this.y0, DY), iy1 = Math.min(ny - 1, Math.floor((a[1] + e[1] - this.y0) / DY - 0.5));
      const iz0 = from(a[2] - e[2], this.z0, DX), iz1 = Math.min(nz - 1, Math.floor((a[2] + e[2] - this.z0) / DX - 0.5));
      const m = turned ? axes(b) : null;
      const h = m ? [Math.max((b.max[0] - b.min[0]) / 2, least), Math.max((b.max[1] - b.min[1]) / 2, b.pitch || b.roll ? 0.36 : DY / 2), Math.max((b.max[2] - b.min[2]) / 2, least)] : null;
      for (let ix = ix0; ix <= ix1; ix++) for (let iz = iz0; iz <= iz1; iz++) {
        const col = (ix * nz + iz) * ny;
        if (!m) {
          if (iy1 < iy0) continue;
          g.fill(WHOLE, col + iy0, col + iy1);
          g[col + iy1] = Math.max(g[col + iy1]!, top(a[1] + a[4], iy1));
          continue;
        }
        const dx = this.x0 + (ix + 0.5) * DX - a[0], dz = this.z0 + (iz + 0.5) * DX - a[2];
        for (let iy = iy0; iy <= iy1; iy++) {
          const dy = this.y0 + (iy + 0.5) * DY - a[1];
          if (Math.abs(dx * m[0]! + dy * m[1]! + dz * m[2]!) <= h![0]! && Math.abs(dx * m[3]! + dy * m[4]! + dz * m[5]!) <= h![1]! && Math.abs(dx * m[6]! + dy * m[7]! + dz * m[8]!) <= h![2]!) g[col + iy] = WHOLE;
        }
      }
    });
    // Straight up to the sky: open (1).
    const sky = (this.sky = new Int32Array(nx * nz));
    for (let c = 0; c < nx * nz; c++) {
      let i = (c + 1) * ny - 1;
      while (i >= c * ny && g[i]! < SOLID) i--;
      sky[c] = i + 1 - c * ny;
      g.fill(1, i + 1, (c + 1) * ny);
    }
    // In from the open, a cell a step, along the floor.
    const side = [ny, -ny, ny * nz, -ny * nz];
    // A window's sill keeps it out (a floor higher than on both its sides); a doorway, a porch or an open side lets it in.
    // (Each column remembers the last free run asked for: in a hall 60 m high every cell would look down all of it again.)
    const low = new Int32Array(nx * nz).fill(-1), high = new Int32Array(nx * nz).fill(-2), floor = new Float32Array(nx * nz);
    const foot = (i: number): number => {
      const c = Math.floor(i / ny), col = c * ny;
      if (i >= low[c]! && i <= high[c]!) return floor[c]!;
      let k = i;
      while (k > col && k - 1 !== high[c]! && g[k - 1]! < SOLID) k--;
      if (k - 1 === high[c]!) k = low[c]!;
      else floor[c] = k === col ? 0 : k - col - 2 + (g[k - 1]! - SOLID) / TOP;
      low[c] = k;
      high[c] = i;
      return floor[c]!;
    };
    const sill = (i: number, s: number): boolean => {
      const f = foot(i);
      if (f < foot(i - s) + SILL) return false;
      for (let k = 1; k <= 2; k++) if (g[i + k * s] !== undefined && g[i + k * s]! < SOLID && foot(i + k * s) + SILL <= f) return true;
      return false;
    };
    // Nearest first: `at[d]` holds the cells d quarter metres in.
    const at: number[][] = Array.from({ length: REACH + ACROSS + 1 }, () => []);
    const step = (i: number, s: number, d: number): void => {
      const k = i + s;
      if (g[k]! >= SOLID || (g[k] !== 0 && g[k]! <= d + 1) || d > REACH || sill(k, s)) return;
      g[k] = d + 1;
      at[d]!.push(k);
    };
    const cross = [[side[0]!, side[2]!], [side[0]!, side[3]!], [side[1]!, side[2]!], [side[1]!, side[3]!]] as const;
    const on = (i: number, d: number): void => {
      for (const s of side) step(i, s, d + ALONG);
      // Across a corner only where both ways round it are free.
      if (d + ACROSS > REACH) return;
      for (const [a, b] of cross) {
        // (Asked first what is cheap to ask: most corners are filled or nearer already.)
        const there = g[i + a + b]!;
        if (there >= SOLID || (there !== 0 && there <= d + ACROSS + 1) || g[i + a]! >= SOLID || g[i + b]! >= SOLID) continue;
        if (!sill(i + a, a) && !sill(i + b, b)) step(i, a + b, d + ACROSS);
      }
    };
    // From the open only where a column beside it is roofed at that height: below that column's own sky.
    for (let ix = 1; ix < nx - 1; ix++) for (let iz = 1; iz < nz - 1; iz++) {
      const c = ix * nz + iz;
      const to = Math.max(sky[c - 1]!, sky[c + 1]!, sky[c - nz]!, sky[c + nz]!, sky[c - nz - 1]!, sky[c - nz + 1]!, sky[c + nz - 1]!, sky[c + nz + 1]!);
      for (let i = c * ny + sky[c]!; i < c * ny + to; i++) on(i, 0);
    }
    for (let d = ALONG; d < REACH; d++) for (const i of at[d]!) if (g[i] === d + 1) on(i, d);
    this.ms = performance.now() - t0;
  }

  /**
   * The grid as a picture in space for the shader: how far indoors each cell is (0-255), rows along y, then z, then x,
   * cut to where anything is indoors with a cell of open round it. A filled cell takes the mean of the free ones beside
   * it, so a face's pixels, asked off the face, blend with nothing foreign. `tops`: how far up each row has anything
   * (z, then x). Null: nowhere indoors.
   */
  volume(): { data: Uint8Array; tops: Int32Array; size: [number, number, number]; origin: [number, number, number]; cell: [number, number, number]; ms: number } | null {
    const t0 = performance.now();
    const { nx, ny, nz, sky } = this;
    const g = this.cells;
    const lut = new Uint8Array(256);
    for (let c = 0; c < SOLID; c++) lut[c] = Math.round(255 * inside(c));
    // Where anything is indoors.
    let x0 = nx, x1 = -1, z0 = nz, z1 = -1, y0 = ny, y1 = -1;
    for (let ix = 1; ix < nx - 1; ix++) for (let iz = 1; iz < nz - 1; iz++) {
      const c = (ix * nz + iz) * ny;
      // (Most of a map is sky: nothing indoors from there up.)
      let hi = Math.min(ny - 2, sky[ix * nz + iz]! - 1);
      while (hi > 0 && lut[g[c + hi]!]! === 0) hi--;
      if (hi < 1) continue;
      let lo = 1;
      while (lut[g[c + lo]!]! === 0) lo++;
      (x0 = Math.min(x0, ix)), (x1 = Math.max(x1, ix)), (z0 = Math.min(z0, iz)), (z1 = Math.max(z1, iz)), (y0 = Math.min(y0, lo)), (y1 = Math.max(y1, hi));
    }
    if (x1 < 0) return null;
    x0--, y0--, z0--, x1++, y1++, z1++;
    const w = y1 - y0 + 1, h = z1 - z0 + 1, d = x1 - x0 + 1;
    const data = new Uint8Array(w * h * d), tops = new Int32Array(h * d);
    const near = [1, -1, ny, -ny, ny * nz, -ny * nz];
    for (let ix = x0; ix <= x1; ix++) for (let iz = z0; iz <= z1; iz++) {
      const from = (ix * nz + iz) * ny + y0;
      const to = ((ix - x0) * h + (iz - z0)) * w;
      const rim = ix === x0 || ix === x1 || iz === z0 || iz === z1;
      if (rim) continue;
      for (let k = Math.min(w - 2, sky[ix * nz + iz]! - 1 - y0), first = true; k > 0; k--) {
        const c = g[from + k]!;
        if (c < SOLID) {
          if ((data[to + k] = lut[c]!) && first) (first = false), (tops[(ix - x0) * h + (iz - z0)] = k + 1);
          continue;
        }
        let n = 0, sum = 0;
        for (const s of near) if (g[from + k + s]! < SOLID) n++, (sum += lut[g[from + k + s]!]!);
        // (Deep in something thick: a cell further each way.)
        if (!n) for (const s of near) if ((g[from + k + 2 * s] ?? SOLID) < SOLID) n++, (sum += lut[g[from + k + 2 * s]!]!);
        if ((data[to + k] = n ? sum / n : 0) && first) (first = false), (tops[(ix - x0) * h + (iz - z0)] = k + 1);
      }
    }
    return { data, tops, size: [w, h, d], origin: [this.x0 + x0 * DX, this.y0 + y0 * DY, this.z0 + z0 * DX], cell: [DX, DY, DX], ms: performance.now() - t0 };
  }
}

/** A cell's own share: 0 in the open and up to NONE m in, 1 from FULL m on. */
const inside = (c: number): number => (c === 0 ? 1 : Math.min(1, Math.max(0, ((c - 1) * UNIT - NONE) / (FULL - NONE))));

/** A box's own three axes in the world, one after the other. */
function axes(b: WorldBox): number[] {
  const q = boxQuat(b.yaw, b.pitch, b.roll);
  const { x, y, z, w } = q;
  return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];
}
