import type { Entrance } from '../bots/entrances.ts';
import { blockRun } from '../map/blockDoorways.ts';
import { coreCatalog, type TileCatalog } from '../map/catalog.ts';
import { shapeOf, type ResolvedEdge } from '../map/edgeShapes.ts';
import { buildOccupancy, resolveEdge } from '../map/geometry.ts';
import type { MapDocument } from '../map/schema.ts';
import { doorway } from './scenarioDefs.ts';

/** Openings narrower are slits; wider ones are open ground to a fight (m). */
const NARROWEST = 0.8;
const WIDEST = 6;
/** Two closer than this (m) are one: a door in its doorway, the two faces of one tile wall. */
const SAME = 1;

/**
 * The doorways of a map as played (its set pieces built in): those cut in walls, the tiles' sides with one and the doors,
 * for the bots' memory of entrances (bots/entrances.ts). Windows (a sill) aren't among them. Once per match, at setup.
 */
export function entrancesOf(map: MapDocument, catalog: TileCatalog = coreCatalog): Entrance[] {
  const out: Entrance[] = [];
  const add = (e: Entrance): void => {
    if (e.half * 2 < NARROWEST || e.half * 2 > WIDEST) return;
    if (!out.some((o) => Math.abs(o.pos.y - e.pos.y) < SAME && Math.hypot(o.pos.x - e.pos.x, o.pos.z - e.pos.z) < SAME)) out.push(e);
  };
  const openings = (style: ResolvedEdge) => (shapeOf(style)?.openings ?? []).filter(([, , sill]) => sill <= 0);
  for (const e of map.entities) {
    if (e.kind === 'door') {
      const d = doorway(e);
      add({ pos: { x: d.center.x, y: d.center.y - d.half.y, z: d.center.z }, nx: Math.sin(d.yaw), nz: Math.cos(d.yaw), half: d.half.x });
    } else if (e.kind === 'block' && e.doorways?.length) {
      const { along } = blockRun(e);
      const c = Math.cos(e.yaw);
      const s = Math.sin(e.yaw);
      for (const w of e.doorways) {
        for (const [u0, u1] of openings(w.style)) {
          const u = w.at + (u0 + u1) / 2;
          const [ox, oz, nx, nz] = along === 'x' ? [u * c, -u * s, s, c] : [u * s, u * c, c, -s];
          add({ pos: { x: e.position[0] + ox, y: e.position[1] + (w.y ?? 0), z: e.position[2] + oz }, nx, nz, half: (u1 - u0) / 2 });
        }
      }
    }
  }
  if (map.classicStructure.tiles.length) {
    const { cellSize, levelHeight } = map.classicStructure;
    const { cells } = buildOccupancy(map, catalog);
    for (const key of cells.keys()) {
      const [gx, gy, gz] = key.split(',').map(Number) as [number, number, number];
      for (const side of ['N', 'E', 'S', 'W'] as const) {
        for (const [u0, u1] of openings(resolveEdge(cells, gx, gy, gz, side))) {
          const u = (u0 + u1) / 2;
          const [x, z, nx, nz] = side === 'N' ? [u, cellSize / 2, 0, 1] : side === 'S' ? [u, -cellSize / 2, 0, 1] : side === 'E' ? [cellSize / 2, u, 1, 0] : [-cellSize / 2, u, 1, 0];
          add({ pos: { x: gx * cellSize + x, y: gz * levelHeight, z: gy * cellSize + z }, nx, nz, half: (u1 - u0) / 2 });
        }
      }
    }
  }
  return out;
}
