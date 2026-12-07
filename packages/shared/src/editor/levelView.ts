import { BAY } from './building.ts';
import type { BayRect, MapEdge } from './buildTool.ts';

/**
 * MapMaker's level view (docs/STRUCTURE_DESIGNER.md section 17; QUEUE plan item 1.5, "Part B scope" (3)): the maths
 * behind the one grid round the pointer, the preview's outline on the active floor, its drop line and PgUp/PgDn's
 * glide. Pure, so the client draws it and the tests check it.
 */

/** The grid round the pointer: solid within `solid` metres, gone by `gone` (a few 4 m bays). */
export const LEVEL_GRID_FADE = { solid: 1.5 * BAY, gone: 5 * BAY } as const;

/** How strongly the grid (and the level's tint) shows `d` metres from the pointer: 1 near it, 0 from `gone` out (smooth). */
export function gridFade(d: number, fade: { solid: number; gone: number } = LEVEL_GRID_FADE): number {
  if (d <= fade.solid) return 1;
  if (d >= fade.gone) return 0;
  const t = (d - fade.solid) / (fade.gone - fade.solid);
  return 1 - t * t * (3 - 2 * t);
}

/** A line on the floor: from (x0, z0) to (x1, z1), metres. */
export type FloorSegment = readonly [number, number, number, number];

/** What a Build tool preview acts on (its `at`): a rectangle of bays, bay edges (a wall run), one edge or one bay. */
export interface PreviewFootprint {
  rect?: BayRect;
  edges?: readonly MapEdge[];
  edge?: MapEdge;
  bay?: readonly [number, number];
}

/** A map bay's sides (metres): x0, x1, z0, z1 (bay B spans 4B − 4 … 4B). */
const baySpan = (bx: number, by: number): [number, number, number, number] => [(bx - 1) * BAY, bx * BAY, (by - 1) * BAY, by * BAY];

/** One bay edge as a line on the floor. */
export function edgeSegment(e: MapEdge): FloorSegment {
  const [x0, x1, z0, z1] = baySpan(e.bay[0], e.bay[1]);
  switch (e.side) {
    case 'N':
      return [x0, z1, x1, z1];
    case 'S':
      return [x0, z0, x1, z0];
    case 'E':
      return [x1, z0, x1, z1];
    default:
      return [x0, z0, x0, z1];
  }
}

const box = (x0: number, x1: number, z0: number, z1: number): FloorSegment[] => [
  [x0, z0, x1, z0],
  [x1, z0, x1, z1],
  [x1, z1, x0, z1],
  [x0, z1, x0, z0],
];

/**
 * The preview's outline on the active floor (lines in metres): a rectangle round the bays a Room, Floor, Ceiling or
 * Roof drag covers; the edges of a wall run; the bay a stair or an erase takes; a bay edge's line for an opening.
 */
export function previewOutline(at: PreviewFootprint): FloorSegment[] {
  if (at.rect) {
    const r = at.rect;
    const [x0, z0] = [(Math.min(r.x0, r.x1) - 1) * BAY, (Math.min(r.y0, r.y1) - 1) * BAY];
    const [x1, z1] = [Math.max(r.x0, r.x1) * BAY, Math.max(r.y0, r.y1) * BAY];
    return box(x0, x1, z0, z1);
  }
  if (at.edges?.length) return at.edges.map(edgeSegment);
  if (at.edge) return [edgeSegment(at.edge)];
  if (at.bay) {
    const [x0, x1, z0, z1] = baySpan(at.bay[0], at.bay[1]);
    return box(x0, x1, z0, z1);
  }
  return [];
}

/** The middle of an outline's extent (where its drop line falls), or null for none. */
export function outlineCentre(segs: readonly FloorSegment[]): [number, number] | null {
  if (!segs.length) return null;
  let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [ax, az, bx, bz] of segs) {
    x0 = Math.min(x0, ax, bx);
    x1 = Math.max(x1, ax, bx);
    z0 = Math.min(z0, az, bz);
    z1 = Math.max(z1, az, bz);
  }
  return [(x0 + x1) / 2, (z0 + z1) / 2];
}

/** Lines cut into dashes `dash` long with `gap` between (a hidden part of the outline: drawn dashed, dimmer). */
export function dashSegments(segs: readonly FloorSegment[], dash = 0.6, gap = 0.4): FloorSegment[] {
  const out: FloorSegment[] = [];
  for (const [ax, az, bx, bz] of segs) {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-6) continue;
    const ux = (bx - ax) / len;
    const uz = (bz - az) / len;
    for (let s = 0; s < len - 1e-6; s += dash + gap) {
      const e = Math.min(len, s + dash);
      out.push([ax + ux * s, az + uz * s, ax + ux * e, az + uz * e]);
    }
  }
  return out;
}

/** Whether the active floor stands high enough over the ground at a point to want a drop line (more than this). */
export const DROP_LINE_MIN = 0.5;

/** PgUp / PgDn's glide: how long the camera takes to move a storey (seconds). */
export const LEVEL_GLIDE_SECONDS = 0.3;

/** The glide's share done `t` seconds into one `seconds` long (0 … 1, eased in and out; 1 from the end on). */
export function glideAt(t: number, seconds: number = LEVEL_GLIDE_SECONDS): number {
  if (t >= seconds) return 1;
  if (t <= 0) return 0;
  const u = t / seconds;
  return u * u * (3 - 2 * u);
}
