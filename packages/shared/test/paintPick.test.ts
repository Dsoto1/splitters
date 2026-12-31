// Structure paint under the pointer: on a tile whose finish lies level with its floor slab, the ray met both at once and took the
// slab, so the paint was kept under the finish and never seen (ten kinds of tile; worst the Tomb Corridor).
import { expect, it } from 'vitest';
import { buildMapDecor, buildMapGeometry, coreCatalog, newMapDocument, raycastBoxes, structurePaintTarget, visibleFaces, builtInSetPieces, type MapDocument } from '../src/index.ts';

it('what the pointer takes for paint is what is drawn there: never a slab under a finish level with it', () => {
  const unseen = new Map<string, number>();
  let looked = 0;
  const base = newMapDocument('Paint', new Date(0));
  for (const def of coreCatalog.all()) {
    const doc: MapDocument = { ...base, terrain: null, entities: [], classicStructure: { ...base.classicStructure, tiles: [{ id: 'tile_a', tile: def.id, x: 0, y: 0, z: 0, rotation: 0 }] } };
    const boxes = [...buildMapGeometry(doc), ...buildMapDecor(doc)].filter((b) => b.kind !== 'barrier');
    // (A finish that lies on nothing of the tile's own can hide nothing.)
    if (!boxes.some((b) => b.surface)) continue;
    const faces = visibleFaces(boxes).filter((f) => f.corners.length === 4);
    for (const [dx, dy, dz] of [[0, -1, 0], [0.503, -0.704, 0.503], [-0.793, -0.463, 0.396]] as const)
      for (let x = -3.93; x < 4; x += 0.61) for (let z = -3.91; z < 4; z += 0.61) {
        const from = { x: x - dx * 40, y: 0.5 - dy * 40, z: z - dz * 40 };
        const hit = raycastBoxes(from, { x: dx, y: dy, z: dz }, boxes);
        if (!hit || hit.box.kind === 'prop') continue;
        const at = [from.x + dx * hit.distance, from.y + dy * hit.distance, from.z + dz * hit.distance];
        const drawn = faces.filter((f) => f.normal.every((v, k) => Math.abs(v - hit.normal[k]!) < 1e-3) && at.every((v, k) => v > Math.min(...f.corners.map((c) => c[k]!)) - 1e-3 && v < Math.max(...f.corners.map((c) => c[k]!)) + 1e-3));
        if (!drawn.length) continue;
        looked++;
        const target = structurePaintTarget(doc, { map: doc, partOf: new Map() }, builtInSetPieces(), hit);
        if (target.kind === 'tile' && drawn.every((f) => boxes[f.box]!.surface)) unseen.set(def.id, (unseen.get(def.id) ?? 0) + 1);
      }
  }
  expect(looked).toBeGreaterThan(5000);
  expect(Object.fromEntries(unseen)).toEqual({});
});
