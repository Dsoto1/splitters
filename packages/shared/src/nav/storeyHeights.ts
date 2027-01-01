import { Raw, type RecastCompactHeightfield, type RecastPolyMesh, type RecastPolyMeshDetail } from 'recast-navigation';

/** Recast's "no vertex" in a polygon's list of corners. */
const NO_VERTEX = 0xffff;
/**
 * How much nearer to the polygon's own corners another floor must lie before it is taken (m). Two storeys are at least a
 * body's height apart (1.8 m), and what the detail mesh is there for, a step or a bump of the ground, is far less than this.
 */
export const STOREY_APART = 1;

/**
 * Heights inside a floor polygon from the storey the polygon lies on. Returns how many it put right.
 *
 * Recast reads a polygon's inner heights by its region: in each column of the grid the first span of that region counts.
 * A region can lie over itself, though: a stair that turns back above its own foot, two or three storeys high. Then the
 * polygons of the upper storeys got the lowest one's heights along their walls (Saltmarsh Harbor's lighthouse: 6 m off),
 * and everything that asks for a height or the nearest floor there answered with the wrong storey: a jump meant for the
 * first storey hung on the third, and a bot up there was sent down through the stair until it gave up
 * (docs/bots/2026-12-24-storey-heights.md).
 *
 * So each of those inner points is held against the polygon's own corners, which Recast has right, and where another
 * span of the same region in that column lies nearer to them by STOREY_APART it gives the height instead. Nothing else
 * is touched: a map whose floors don't lie over themselves keeps its navmesh to the last bit.
 */
export function ownStoreyHeights(chf: RecastCompactHeightfield, mesh: RecastPolyMesh, detail: RecastPolyMeshDetail): number {
  const grid = chf.raw;
  const w = grid.get_width();
  const h = grid.get_height();
  const cs = grid.get_cs();
  const ch = grid.get_ch();
  const { x: x0, y: y0, z: z0 } = chf.bmin();
  if (!grid.get_spanCount()) return 0;
  const cellsPtr = Raw.Module.getPointer(grid.get_cells(0)) >>> 2;
  const spansPtr = Raw.Module.getPointer(grid.get_spans(0)) >>> 2;
  const heap = Raw.Module.HEAPU32;
  const polys = mesh.raw;
  const d = detail.raw;
  const most = polys.get_nvp();
  let righted = 0;
  for (let p = 0; p < polys.get_npolys(); p++) {
    const corners: { x: number; y: number; z: number }[] = [];
    for (let k = 0; k < most; k++) {
      const v = polys.get_polys(p * most * 2 + k);
      if (v === NO_VERTEX) break;
      corners.push({ x: x0 + polys.get_verts(v * 3) * cs, y: y0 + polys.get_verts(v * 3 + 1) * ch, z: z0 + polys.get_verts(v * 3 + 2) * cs });
    }
    const from = d.get_meshes(p * 4);
    const region = polys.get_regs(p);
    // (Its corners come first in the detail mesh and keep their own heights.)
    for (let i = from + corners.length; i < from + d.get_meshes(p * 4 + 1); i++) {
      const x = d.get_verts(i * 3);
      const y = d.get_verts(i * 3 + 1);
      const z = d.get_verts(i * 3 + 2);
      const own = heightAmong(corners, x, z);
      const off = Math.abs(y - own);
      if (off <= STOREY_APART) continue;
      let best = off - STOREY_APART;
      let height = y;
      // (A point on the polygon's edge lies between cells, and the one it falls in can be a wall's.)
      const cx = Math.floor((x - x0) / cs);
      const cz = Math.floor((z - z0) / cs);
      for (let gz = Math.max(0, cz - 1); gz <= Math.min(h - 1, cz + 1); gz++) {
        for (let gx = Math.max(0, cx - 1); gx <= Math.min(w - 1, cx + 1); gx++) {
          const cell = heap[cellsPtr + gx + gz * w]!;
          const first = cell & 0xffffff;
          for (let s = first; s < first + (cell >>> 24); s++) {
            const span = heap[spansPtr + s * 2]!;
            if (span >>> 16 !== region) continue;
            // (Recast sets its detail heights one cell up.)
            const at = y0 + ((span & 0xffff) + 1) * ch;
            if (Math.abs(at - own) >= best) continue;
            best = Math.abs(at - own);
            height = at;
          }
        }
      }
      if (height === y) continue;
      d.set_verts(i * 3 + 1, height);
      righted++;
    }
  }
  return righted;
}

/** The height of a polygon's corners' surface at (x, z): of the triangle of its fan that holds the point, or comes nearest to. */
function heightAmong(corners: readonly { x: number; y: number; z: number }[], x: number, z: number): number {
  const a = corners[0]!;
  let most = -Infinity;
  let y = a.y;
  for (let k = 1; k + 1 < corners.length; k++) {
    const b = corners[k]!;
    const c = corners[k + 1]!;
    const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
    if (!area) continue;
    const v = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / area;
    const t = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / area;
    const least = Math.min(v, t, 1 - v - t);
    if (least <= most) continue;
    most = least;
    y = a.y + (b.y - a.y) * v + (c.y - a.y) * t;
  }
  return y;
}
