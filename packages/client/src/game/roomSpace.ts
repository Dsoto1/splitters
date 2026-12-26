import { RoomGrid } from './roomGrid.ts';
import type { WorldBox } from '@tiletrigger/shared';

/**
 * Where a map is indoors as the graphics card keeps it. Most of a map is wholly outdoors or
 * deep in a room, so it is kept in blocks of BLOCK cells a side: `index` has a texel a block, which either says the block's
 * one answer (alpha 0, the answer in red) or where in `atlas` its own cells are (alpha 255). Each block there has a rim of
 * its neighbours' cells, so reading between cells never looks into the next block. St. Jasper's: 5 MB, 28 as one picture.
 * Both run along y, then z, then x.
 */
export const BLOCK = 8;
const RIM = BLOCK + 2;

export type Three = [number, number, number];

export class RoomSpace {
  /** Where it begins in the world (x, y, z), and a cell's side (m). */
  readonly from: Three;
  readonly cell: number;
  /** Cells along y, z and x. */
  readonly size: Three;
  readonly index: Uint8Array;
  readonly indexSize: Three;
  readonly atlas: Uint8Array;
  readonly atlasSize: Three;
  readonly blocks: number;
  readonly ms: { grid: number; volume: number; blocks: number };

  private constructor(grid: RoomGrid, v: NonNullable<ReturnType<RoomGrid['volume']>>) {
    const t0 = performance.now();
    const { data, tops, size } = v;
    const [w, h, d] = size;
    this.from = v.origin;
    this.cell = v.cell[0];
    this.size = size;
    const [bw, bh, bd] = (this.indexSize = size.map((n) => Math.ceil(n / BLOCK)) as Three);
    this.index = new Uint8Array(bw * bh * bd * 4);
    const own: number[] = [];
    for (let z = 0; z < bd; z++) for (let y = 0; y < bh; y++) {
      // How far up these blocks and their rims have anything: all outdoors over it (index 0).
      let top = 0;
      for (let k = Math.max(0, z * BLOCK - 1); k <= Math.min(d - 1, (z + 1) * BLOCK); k++) for (let j = Math.max(0, y * BLOCK - 1); j <= Math.min(h - 1, (y + 1) * BLOCK); j++) top = Math.max(top, tops[k * h + j]!);
      for (let x = 0; x < bw && x * BLOCK - 1 < top; x++) {
        const i = ((z * bh + y) * bw + x) * 4;
        const first = data[((z * h + y) * w + x) * BLOCK]!;
        if ((first !== 0 && first !== 255) || !one(data, w, h, d, x * BLOCK, y * BLOCK, z * BLOCK, first)) own.push(i);
        else this.index[i] = first;
      }
    }
    this.blocks = own.length;
    // As near a cube as they go.
    const a = Math.max(1, Math.ceil(Math.cbrt(own.length))), b = Math.max(1, Math.ceil(Math.sqrt(own.length / a))), c = Math.max(1, Math.ceil(own.length / (a * b)));
    const [aw, ah] = (this.atlasSize = [a * RIM, b * RIM, c * RIM]);
    this.atlas = new Uint8Array(aw * ah * c * RIM);
    own.forEach((i, n) => {
      const at: Three = [n % a, Math.floor(n / a) % b, Math.floor(n / (a * b))];
      this.index.set([...at, 255], i);
      const block = i / 4;
      const x0 = (block % bw) * BLOCK - 1, y0 = (Math.floor(block / bw) % bh) * BLOCK - 1, z0 = Math.floor(block / (bw * bh)) * BLOCK - 1;
      for (let k = 0; k < RIM; k++) for (let j = 0; j < RIM; j++) {
        const z = z0 + k, y = y0 + j;
        if (z < 0 || y < 0 || z >= d || y >= h) continue;
        const row = (z * h + y) * w, to = ((at[2] * RIM + k) * ah + at[1] * RIM + j) * aw + at[0] * RIM;
        for (let q = 0; q < RIM; q++) if (x0 + q >= 0 && x0 + q < w) this.atlas[to + q] = data[row + x0 + q]!;
      }
    });
    this.ms = { grid: grid.ms, volume: v.ms, blocks: performance.now() - t0 };
  }

  /** From a map's boxes; null: nothing of it is indoors. */
  static of(boxes: readonly WorldBox[]): RoomSpace | null {
    const grid = new RoomGrid(boxes);
    const v = grid.volume();
    return v && new RoomSpace(grid, v);
  }

  get bytes(): number {
    return this.index.length + this.atlas.length;
  }

  /** How far indoors a point is (0-1), as the shader reads it (roomSun.ts). */
  at(x: number, y: number, z: number): number {
    const p = [(y - this.from[1]) / this.cell, (z - this.from[2]) / this.cell, (x - this.from[0]) / this.cell].map((v, i) => Math.min(this.size[i]! - 0.01, Math.max(0, v)));
    const b = p.map((v) => Math.floor(v / BLOCK));
    const e = ((b[2]! * this.indexSize[1] + b[1]!) * this.indexSize[0] + b[0]!) * 4;
    if (!this.index[e + 3]) return this.index[e]! / 255;
    const q = p.map((v, i) => this.index[e + i]! * RIM + v - b[i]! * BLOCK + 0.5);
    let sum = 0;
    for (let k = 0; k < 8; k++) {
      let share = 1, i = 0;
      for (const a of [2, 1, 0] as const) {
        const f = Math.floor(q[a]!), up = (k >> a) & 1;
        share *= up ? q[a]! - f : 1 - (q[a]! - f);
        i = i * this.atlasSize[a] + f + up;
      }
      if (share) sum += share * this.atlas[i]!;
    }
    return sum / 255;
  }
}

/** Whether a block and the cells round it all say the same (beyond the edge: outdoors). */
function one(data: Uint8Array, w: number, h: number, d: number, x0: number, y0: number, z0: number, first: number): boolean {
  const edge = x0 === 0 || y0 === 0 || z0 === 0 || x0 + BLOCK >= w || y0 + BLOCK >= h || z0 + BLOCK >= d;
  if (edge && first !== 0) return false;
  for (let z = Math.max(0, z0 - 1); z <= Math.min(d - 1, z0 + BLOCK); z++) for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y0 + BLOCK); y++) {
    const row = (z * h + y) * w;
    for (let i = row + Math.max(0, x0 - 1), to = row + Math.min(w - 1, x0 + BLOCK); i <= to; i++) if (data[i] !== first) return false;
  }
  return true;
}
