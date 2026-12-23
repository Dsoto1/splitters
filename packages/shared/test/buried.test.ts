// Pickups and starts that lie in the ground (campus request 35): fifteen on our own maps do, and MapMaker said nothing.
import { describe, expect, it } from 'vitest';
import { MapEntity, buildMapGeometry, buriedIssues, newMapDocument, newTerrain, withGroundAsPlayed, type MapDocument } from '../src/index.ts';

type At = [number, number, number];
const pickup = (id: string, position: At) => MapEntity.parse({ id, kind: 'pickup', item: 'core.health_large', position });
const start = (id: string, position: At) => MapEntity.parse({ id, kind: 'spawn', position });

/** What is said of a map of these things on ground `height` high, north to south; `tiles` in it. */
function said(height: (z: number) => number, entities: MapEntity[], tiles: MapDocument['classicStructure']['tiles'] = []) {
  const blank = newMapDocument('Ground');
  const terrain = newTerrain(96, 2);
  for (let r = 0; r < terrain.rows; r++) for (let c = 0; c < terrain.cols; c++) terrain.heights[r * terrain.cols + c] = Math.round(height(terrain.origin[1] + r * terrain.spacing) * 100);
  const map = withGroundAsPlayed({ ...blank, terrain, entities, classicStructure: { ...blank.classicStructure, tiles } });
  return buriedIssues(map, buildMapGeometry(map));
}

describe('pickups and starts in the ground', () => {
  it('each is named with how deep it lies, but for a few centimetres', () => {
    const issues = said(() => 1, [pickup('disc', [0, 0.66, 0]), start('feet', [8, 0.9, 0]), pickup('lost', [16, -1.5, 0]), pickup('slope', [24, 0.97, 0]), start('level', [32, 1, 0]), pickup('over', [40, 2, 0])]);
    expect(issues.map((i) => i.message)).toEqual(['pickup disc lies 34 cm under the ground', 'spawn feet lies 10 cm under the ground', 'pickup lost lies 2.5 m under the ground']);
    // (Its line selects it: MapChecks.focusIssue.)
    expect(issues.map((i) => [i.severity, i.code, i.targetId])).toEqual([['warning', 'pickup.buried', 'disc'], ['warning', 'spawn.buried', 'feet'], ['warning', 'pickup.buried', 'lost']]);
  });

  it('what stands in a tunnel, or on a floor of its own below the ground, is not in it', () => {
    // A ridge 12 m high, a buried tunnel straight through it, and beside that a slab in the hill.
    const tiles = [-2, -1, 0, 1, 2].map((y) => ({ id: `t${y}`, tile: Math.abs(y) === 2 ? 'core.tunnel_portal' : 'core.tunnel_vault_buried', x: 0, y, z: 0, rotation: y === 2 ? 2 : 0 }) as const);
    const slab = MapEntity.parse({ id: 'slab', kind: 'block', position: [32, 1.5, 0], size: [4, 0.5, 4] });
    const issues = said((z) => Math.max(0, 12 - Math.abs(z) / 2), [slab, pickup('floor', [0, 0, 0]), start('hung', [0, 1.4, 8]), pickup('room', [32, 2, 0]), pickup('earth', [32, 2, 8])], tiles);
    expect(issues.map((i) => i.targetId)).toEqual(['earth']);
  });
});
