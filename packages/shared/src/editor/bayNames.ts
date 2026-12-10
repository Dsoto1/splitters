/**
 * Bay names (MapMaker 2a, docs/MAPMAKER_SHELL.md; docs/EXPERIENCE_REVIEW.md 7.1): every 4 m bay of a map has a name,
 * a row letter and a column number ("C4"), so a place can be called by its name and sizes read in bays. Rows run
 * from the north edge (A, B, … Z, then AA, AB, … as a spreadsheet's columns do), columns from the west edge (1, 2, …).
 * The edges are the map's playable boundary (its bounds, else its terrain); a map with neither (a sky map without a
 * boundary) names the 40 × 40 bays round the middle. Bays outside them have no name: they are the scenery zone.
 * Pure: nothing is stored in the map, so old maps read the same.
 */
import { BAY, mapBayAt } from './building.ts';
import { playableRect } from './buildArea.ts';
import type { MapDocument } from '../map/schema.ts';

/** Without a boundary, the named bays are this many each way round the middle (a 160 m square). */
export const UNBOUNDED_BAYS = 40;

/** Where the names start: the west column's and the north row's map bays, and how many there are. */
export interface BayFrame {
  /** Map bay x of column 1 (the west edge). */
  west: number;
  /** Map bay y of row A (the north edge: north is +z, so the highest bay y). */
  north: number;
  cols: number;
  rows: number;
}

/** The named bays of a map: inside its playable boundary, or the middle 160 m when it has none. */
export function bayFrame(doc: Pick<MapDocument, 'bounds' | 'terrain'>): BayFrame {
  const r = playableRect(doc);
  if (!r) {
    const half = UNBOUNDED_BAYS / 2;
    return { west: 1 - half, north: half, cols: UNBOUNDED_BAYS, rows: UNBOUNDED_BAYS };
  }
  // A bay is named when most of it is inside (a boundary a little off the 4 m lines still names its edge bays).
  const e = BAY / 2 - 1e-6;
  const [w] = mapBayAt(r.min[0] + e, 0);
  const [east] = mapBayAt(r.max[0] - e, 0);
  const [, s] = mapBayAt(0, r.min[1] + e);
  const [, n] = mapBayAt(0, r.max[1] - e);
  return { west: w, north: n, cols: Math.max(1, east - w + 1), rows: Math.max(1, n - s + 1) };
}

/** A row's letters: 0 → A, 25 → Z, 26 → AA, 27 → AB … */
export function rowLetters(i: number): string {
  let n = Math.max(0, Math.floor(i));
  let out = '';
  do {
    out = String.fromCharCode(65 + (n % 26)) + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

/** A row's index from its letters (A → 0, AA → 26), or -1. */
export function rowIndex(letters: string): number {
  if (!/^[A-Z]+$/.test(letters)) return -1;
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** Map bay (bx, by)'s name in a frame ("C4"), or null outside the named bays. */
export function bayNameIn(f: BayFrame, bx: number, by: number): string | null {
  const col = bx - f.west;
  const row = f.north - by;
  if (col < 0 || row < 0 || col >= f.cols || row >= f.rows) return null;
  return `${rowLetters(row)}${col + 1}`;
}

/** Map bay (bx, by)'s name ("C4"), or null outside the playable boundary. */
export function bayName(doc: Pick<MapDocument, 'bounds' | 'terrain'>, bx: number, by: number): string | null {
  return bayNameIn(bayFrame(doc), bx, by);
}

/** The name of the bay a point (metres) is in, or null. */
export function bayNameAt(doc: Pick<MapDocument, 'bounds' | 'terrain'>, x: number, z: number): string | null {
  const [bx, by] = mapBayAt(x, z);
  return bayName(doc, bx, by);
}

/** The map bay a name stands for in a frame ("C4" → its bx, by), or null. */
export function bayFromName(f: BayFrame, name: string): [number, number] | null {
  const m = /^([A-Z]+)(\d+)$/.exec(name.trim().toUpperCase());
  if (!m) return null;
  const row = rowIndex(m[1]!);
  const col = Number(m[2]) - 1;
  if (row < 0 || col < 0 || row >= f.rows || col >= f.cols) return null;
  return [f.west + col, f.north - row];
}

/** A rectangle of map bays by its corner names ("C4 to F7"; one bay: "C4"), or null when a corner has no name. */
export function bayRangeName(doc: Pick<MapDocument, 'bounds' | 'terrain'>, x0: number, y0: number, x1: number, y1: number): string | null {
  const f = bayFrame(doc);
  // North-west corner first, as the names read (row A is north).
  const a = bayNameIn(f, Math.min(x0, x1), Math.max(y0, y1));
  const b = bayNameIn(f, Math.max(x0, x1), Math.min(y0, y1));
  if (!a || !b) return null;
  return a === b ? a : `${a} to ${b}`;
}

/** A size in bays and metres: "6 × 4 bays · 24 × 16 m" (one bay: "1 bay · 4 × 4 m"). */
export function baySize(w: number, d: number): string {
  return `${w} × ${d} bay${w * d === 1 ? '' : 's'} · ${w * BAY} × ${d * BAY} m`;
}

/** A length in metres as bays ("about 6 bays", "24 m · 6 bays"): `m` rounded to the nearest half bay. */
export function metresInBays(m: number): string {
  const b = Math.round((m / BAY) * 2) / 2;
  return `${b} bay${b === 1 ? '' : 's'}`;
}

/** The map's size in bays ("40 × 40 bays · 160 × 160 m"), or null with no boundary. */
export function mapSizeInBays(doc: Pick<MapDocument, 'bounds' | 'terrain'>): string | null {
  if (!playableRect(doc)) return null;
  const f = bayFrame(doc);
  return baySize(f.cols, f.rows);
}
