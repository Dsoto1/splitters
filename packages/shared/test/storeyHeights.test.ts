// Each storey of a stair that turns back above its own foot has its own height on the bots' floor (STOREY-HEIGHTS).
// Recast took the inner heights of a floor polygon from the lowest floor of its region in that column, and such a stair is
// one region from foot to head: the polygons of the upper flights lay at the lowest flight's height along their walls.
// Jumps meant for one storey hung on another, and a bot up there was sent down through the stair until it gave up: on
// Saltmarsh Harbor, Market Town and Vinefall Sanctum always at the same towers (docs/bots/2026-12-24-storey-heights.md).
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, type Rotation, type Vec3 } from '../src/index.ts';
import { NavWorld, initNavigation, mapNavigation } from '../src/match.ts';
import { lastSoloReport } from '../src/nav/solo.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Floor {
  corners: Vec3[];
  /** The height the floor gives at places along its edges, a little inside them. */
  inner: Vec3[];
}

/** Every walkable polygon of the bots' floor: its corners, and the heights it answers with between them. */
function floors(nav: NavWorld): Floor[] {
  const mesh = nav.navMesh;
  const tile = mesh.getTile(0);
  const base = mesh.getPolyRefBase(tile);
  const query = (nav as unknown as { query: { getPolyHeight(ref: number, p: Vec3): { success: boolean; height: number } } }).query;
  const out: Floor[] = [];
  for (let i = 0; i < tile.header()!.polyCount(); i++) {
    const p = tile.polys(i);
    if (p.getType() !== 0) continue;
    const corners = Array.from({ length: p.vertCount() }, (_, k) => {
      const v = p.verts(k) * 3;
      return { x: tile.verts(v), y: tile.verts(v + 1), z: tile.verts(v + 2) };
    });
    const mid = { x: 0, z: 0 };
    for (const c of corners) {
      mid.x += c.x / corners.length;
      mid.z += c.z / corners.length;
    }
    const inner: Vec3[] = [];
    corners.forEach((a, k) => {
      const b = corners[(k + 1) % corners.length]!;
      for (const t of [0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9]) {
        const x = (a.x + (b.x - a.x) * t) * 0.98 + mid.x * 0.02;
        const z = (a.z + (b.z - a.z) * t) * 0.98 + mid.z * 0.02;
        const h = query.getPolyHeight(base + i, { x, y: a.y, z });
        if (h.success) inner.push({ x, y: h.height, z });
      }
    });
    out.push({ corners, inner });
  }
  return out;
}

/** How far a floor's own heights lie above or below all of its corners, at most (m). */
const off = (f: Floor): number => {
  const ys = f.corners.map((c) => c.y);
  return Math.max(0, ...f.inner.map((p) => Math.max(Math.min(...ys) - p.y, p.y - Math.max(...ys))));
};

const at = (tile: string, rotation: Rotation = 0) => {
  const around = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => ({ x, y }))).filter((c) => c.x || c.y);
  return makeMap([{ id: 'tile_tower', tile, x: 0, y: 0, z: 0, rotation }, ...around.map((c, i) => ({ id: `tile_yard${i}`, tile: 'core.yard', ...c, z: 0, rotation: 0 as Rotation }))], [[8, 0, 8]]);
};

describe('a stair that turns back above its own foot', () => {
  it.each(['harbor.lighthouse', 'medieval.outside_stair', 'medieval.watchtower', 'medieval.bell_tower', 'jungle.watch_tower'])('%s: every storey lies at its own height', (tile) => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const { nav } = mapNavigation(at(tile, rotation));
      const all = floors(nav);
      expect(all.length).toBeGreaterThan(8);
      // (A tread's or a kerb's worth between corners is what the inner heights are for.)
      expect(Math.max(...all.map(off))).toBeLessThan(0.6);
    }
  });
});
