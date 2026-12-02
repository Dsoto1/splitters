// Build up (editor/buildUp.ts): one storey over a piece, its sides copied from the storey below.
import { describe, expect, it } from 'vitest';
import {
  MapEntity,
  applyCommand,
  buildMapGeometry,
  buildOccupancy,
  buildUpCommand,
  buildUpRefusal,
  buildUpTargetAt,
  invertCommand,
  newMapDocument,
  placementCells,
  resolveEdge,
  wayUpReaches,
  type MapDocument,
  type TilePlacement,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const withTiles = (tiles: TilePlacement[], entities: MapDocument['entities'] = []): MapDocument => {
  const d = newMapDocument('Build up');
  return { ...d, entities, classicStructure: { ...d.classicStructure, tiles } };
};
/** The owner's case: one Room, a door on the south, windows (one glazed) east and west, a wall north. */
const ownersRoom = (rotation: 0 | 1 | 2 | 3 = 0): TilePlacement => ({
  id: 'r',
  tile: 'core.room',
  x: 2,
  y: 3,
  z: 0,
  rotation,
  edges: { '0,0,0:S': 'door', '0,0,0:E': 'window', '0,0,0:W': 'windows', '0,0,0:N': 'wall' },
  glass: { '0,0,0:E': 'breakable' },
  surfaces: { wall: { material: 'core.brick', tint: null } } as TilePlacement['surfaces'],
});

describe('Build up', () => {
  it("the owner's case: a Room on Level 1 over the Room, walls and windows copied, the door a solid wall, one undo step", () => {
    for (const rotation of [0, 1, 2, 3] as const) {
      const d = withTiles([ownersRoom(rotation)]);
      expect(buildUpTargetAt(d, 2, 3, 1)?.id).toBe('r');
      const r = ok(buildUpCommand(d, ['r']));
      expect(r.refused).toEqual([]);
      expect(r.placements).toHaveLength(1);
      const up = r.placements[0]!;
      expect(up).toMatchObject({ tile: 'core.room', x: 2, y: 3, z: 1, rotation });
      expect(up.family).toBeUndefined();
      expect(up.edges).toEqual({ '0,0,0:S': 'wall', '0,0,0:E': 'window', '0,0,0:W': 'windows', '0,0,0:N': 'wall' });
      expect(up.glass).toEqual({ '0,0,0:E': 'breakable' });
      expect(up.surfaces).toEqual(ownersRoom().surfaces);
      expect(r.command.kind).toBe('addTiles');
      const built = applyCommand(d, r.command);
      expect(built.classicStructure.tiles).toHaveLength(2);
      // As built: the storey's sides resolve like the ones below, the door side a wall.
      const { cells } = buildOccupancy(built);
      const sides = (z: number) => (['N', 'E', 'S', 'W'] as const).map((s) => resolveEdge(cells, 2, 3, z, s));
      expect(sides(1)).toEqual(sides(0).map((s) => (s === 'door' ? 'wall' : s)));
      // Its own floor is the room below's ceiling: a floor slab at 4 m over the cell.
      expect(buildMapGeometry(built).some((b) => b.sourceId === up.id && b.min[1] <= 4 && b.max[1] >= 4 && b.max[1] - b.min[1] < 1 && b.max[0] - b.min[0] > 6)).toBe(true);
      // One undo step takes it away.
      expect(applyCommand(built, invertCommand(r.command)).classicStructure.tiles).toEqual(d.classicStructure.tiles);
      // Nothing to build over now: Level 1 is taken.
      expect(buildUpTargetAt(built, 2, 3, 1)).toBeNull();
      expect(buildUpRefusal(built, d.classicStructure.tiles[0]!)).toMatch(/Level 1 over Room is taken/);
    }
  });

  it('sides left on Auto stay Auto, a Room variant takes a plain Room, and a Long Room builds over its whole footprint', () => {
    const d = withTiles([
      { id: 'p', tile: 'core.room_pillar', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'l', tile: 'core.room_long', x: 5, y: 0, z: 0, rotation: 1, edges: { '0,1,0:N': 'door' } },
    ]);
    const r = ok(buildUpCommand(d, ['p', 'l']));
    expect(r.placements.map((p) => p.tile)).toEqual(['core.room', 'core.room_long']);
    expect(r.placements[0]!.edges).toBeUndefined();
    expect(r.placements[1]).toMatchObject({ x: 5, y: 0, z: 1, rotation: 1, edges: { '0,1,0:N': 'wall' } });
    for (const [x, y] of placementCells(d.classicStructure.tiles[1]!)!) expect(buildUpTargetAt(d, x, y, 1)?.id).toBe('l');
    expect(placementCells(r.placements[1]!)!.map((c) => c[2])).toEqual([1, 1]);
  });

  it('copies a side chosen on the neighbour, and leaves a two-storey wall open (it already stands there)', () => {
    const d = withTiles([
      { id: 'a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:N': 'high' } },
      { id: 'b', tile: 'core.corridor', x: 1, y: 0, z: 0, rotation: 0, edges: { '0,0,0:W': 'window' } },
    ]);
    const up = ok(buildUpCommand(d, ['a'])).placements[0]!;
    expect(up.edges).toEqual({ '0,0,0:N': 'open', '0,0,0:E': 'window' });
  });

  it("refuses what can't take a storey, saying why, and builds the rest of a selection", () => {
    const d = withTiles([
      { id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'stairs', tile: 'core.stairs', x: 3, y: 0, z: 0, rotation: 0 },
      { id: 'tall', tile: 'core.room_tall', x: 6, y: 0, z: 0, rotation: 0 },
      { id: 'yard', tile: 'core.yard', x: 9, y: 0, z: 0, rotation: 0 },
      { id: 'model', tile: 'city.brownstone', x: 20, y: 0, z: 0, rotation: 0 },
      { id: 'under', tile: 'core.room', x: 30, y: 0, z: 0, rotation: 0 },
      { id: 'over', tile: 'core.corridor', x: 30, y: 0, z: 1, rotation: 0 },
    ]);
    const why = (id: string) => buildUpRefusal(d, d.classicStructure.tiles.find((t) => t.id === id)!);
    expect(why('room')).toBeNull();
    expect(why('stairs')).toMatch(/way up/);
    expect(why('tall')).toMatch(/2 storeys/);
    expect(why('yard')).toMatch(/open ground/);
    expect(why('model')).toMatch(/model/);
    expect(why('under')).toMatch(/taken/);
    const r = ok(buildUpCommand(d, ['room', 'stairs', 'tall', 'yard', 'model', 'under']));
    expect(r.placements).toHaveLength(1);
    expect(r.refused.map((x) => x.id)).toEqual(['stairs', 'tall', 'yard', 'model', 'under']);
    expect(buildUpCommand(d, ['stairs'])).toEqual({ error: why('stairs') });
    expect(buildUpCommand(d, [])).toHaveProperty('error');
    // The hover finds nothing over pieces that can't take one.
    expect(buildUpTargetAt(d, 3, 0, 1)).toBeNull();
    expect(buildUpTargetAt(d, 9, 0, 1)).toBeNull();
  });

  it('says whether a way up reaches the new storey: a stair beside it through a doorway, or a ladder', () => {
    const lone = withTiles([{ id: 'r', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
    expect(ok(buildUpCommand(lone, ['r'])).wayUp).toBe(false);
    // A stair whose top storey (Level 1) opens towards the new storey (its top port meets the storey's Auto side: a
    // doorway between them) reaches it; turned the other way (a wall between them) it doesn't.
    const stair = (rotation: 0 | 2) =>
      withTiles([
        { id: 'r', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
        { id: 's', tile: 'core.stairs', x: 1, y: 0, z: 0, rotation },
      ]);
    const viaStair = ok(buildUpCommand(stair(2), ['r']));
    expect(viaStair.wayUp).toBe(true);
    expect(wayUpReaches(applyCommand(stair(2), viaStair.command), viaStair.placements[0]!)).toBe(true);
    expect(ok(buildUpCommand(stair(0), ['r'])).wayUp).toBe(false);
    const ladder = withTiles([{ id: 'r', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [MapEntity.parse({ id: 'ladder1', kind: 'ladder', position: [0, 0, 4.2], yaw: 0, height: 5 })]);
    expect(ok(buildUpCommand(ladder, ['r'])).wayUp).toBe(true);
  });
});
