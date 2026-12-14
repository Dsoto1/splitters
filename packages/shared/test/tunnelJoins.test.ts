// A tunnel joins a building on any level (owner, 2026-12-13; map/geometry.ts tunnelJoins): a passage's end that faces
// an opening on its centre line, with a floor at its own height, is left open (no closing face, no warning, no portal
// or Dead End from the tunnel tools), and bots walk through; a wall, or a door off the centre line, keeps the face.
import { beforeAll, describe, expect, it } from 'vitest';
import { Match, initNavigation } from '../src/match.ts';
import {
  addPortalsCommand,
  applyCommand,
  buildMapGeometry,
  buildingsOn,
  closeOpenEndsCommand,
  digBasementCommand,
  initPhysics,
  loadMap,
  mapAsPlayed,
  mapGroundBores,
  mapTerrainMesh,
  newMapDocument,
  newTerrain,
  openEnds,
  openingCommand,
  roomCommand,
  rulesForMode,
  serializeMap,
  validateMap,
  type EditCommand,
  type MapDocument,
  type Rotation,
} from '../src/index.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const played = (doc: MapDocument): MapDocument => {
  const r = loadMap(serializeMap(doc));
  if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
  return r.map;
};

/**
 * A 4 × 4-bay hall (map bays 2..5 both ways: x and z 4..20) with a storey on `level`, and a concrete tunnel in the cell
 * west of it (cell (0, 1): x -4..4, z 4..12) running east-west: its east end meets the hall's west wall at x 4, the
 * passage's centre line (z 8) on the corner between bays (2, 2) and (2, 3).
 */
function meeting(level: number, ground = true): MapDocument {
  const d = newMapDocument('Join');
  // (Flat ground at 0: the check of passages' ends reads the ground.)
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: ground ? { ...newTerrain(96, 2), baseY: 0 } : null, entities: [] };
  doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 5, y1: 5 }, 0));
  if (level < 0) doc = applyCommand(doc, ok(digBasementCommand(doc, buildingsOn(doc)[0]!.placement.id)).command);
  for (let z = 1; z <= level; z++) doc = run(doc, roomCommand(doc, { x0: 2, y0: 2, x1: 5, y1: 5 }, z));
  const tiles = [{ id: 'tile_run', tile: 'core.tunnel_concrete_straight', x: 0, y: 1, z: level, rotation: 1 as Rotation }];
  return { ...doc, classicStructure: { ...doc.classicStructure, tiles } };
}
const caps = (doc: MapDocument): number => buildMapGeometry(mapAsPlayed(doc)).filter((b) => b.endCap).length;
const mouthWarnings = (doc: MapDocument): string[] => validateMap(doc).filter((i) => i.code === 'tunnel.mouth_buried').map((i) => i.message);
// (These little maps have no spawn points: every other error counts, a tile in a building's cell first of all.)
const errors = (doc: MapDocument): string[] => validateMap(doc).filter((i) => i.severity === 'error' && i.code !== 'spawn.none').map((i) => i.message);

describe.each([-1, 0, 1])('a tunnel meeting a building on level %i', (level) => {
  it('a wall keeps the closing face; the tunnel tools leave the building\'s cell alone', () => {
    const doc = meeting(level);
    expect(caps(doc)).toBe(2);
    expect(mouthWarnings(doc)).toHaveLength(2);
    // Only the far (west) end is an open end: no portal or Dead End goes into the building's cell.
    expect(openEnds(doc).map((e) => [e.x, e.y, e.z, e.side])).toEqual([[-1, 1, level, 'W']]);
    const portals = ok(addPortalsCommand(doc));
    expect(portals.placed.map((t) => [t.x, t.y])).toEqual([[-1, 1]]);
    expect(errors(applyCommand(doc, portals.command))).toEqual([]);
    const ends = ok(closeOpenEndsCommand(doc));
    expect(ends.placed.map((t) => [t.x, t.y])).toEqual([[-1, 1]]);
    expect(errors(applyCommand(doc, ends.command))).toEqual([]);
  });

  it('a door in the middle of a bay is off the passage\'s centre line: still closed', () => {
    const doc = meeting(level);
    const door = run(doc, openingCommand(doc, { bay: [2, 2], side: 'W' }, level, 'door'));
    expect(caps(door)).toBe(2);
    expect(mouthWarnings(door)).toHaveLength(2);
    // The warning says what to do about it.
    expect(mouthWarnings(door).filter((m) => m.includes('ends at a wall on its E side') && m.includes('bay corner'))).toHaveLength(1);
  });

  it.each(['door', 'arch', 'open'] as const)('a %s on the bay corner the passage runs to: the end is open, with no warning, and nothing to close', (style) => {
    const doc = meeting(level);
    let joined = run(doc, openingCommand(doc, { bay: [2, 2], side: 'W' }, level, style, style !== 'open'));
    // (An open side is a bay's own: the passage runs to both bays' sides.)
    if (style === 'open') {
      expect(caps(joined)).toBe(2);
      joined = run(joined, openingCommand(joined, { bay: [2, 3], side: 'W' }, level, style));
    }
    expect(caps(joined)).toBe(1);
    expect(mouthWarnings(joined)).toHaveLength(1);
    expect(mouthWarnings(joined)[0]).toContain('W side');
    expect(openEnds(joined).map((e) => e.side)).toEqual(['W']);
    expect(errors(joined)).toEqual([]);
  });

  it('bots have a way from the passage into the building', () => {
    // (No ground here: the navmesh is the passage's and the building's floors alone.)
    const doc = meeting(level, false);
    const y = level * 4;
    const withSpawns: MapDocument = {
      ...run(doc, openingCommand(doc, { bay: [2, 2], side: 'W' }, level, 'door', true)),
      entities: [
        { id: 'sp_a', kind: 'spawn', position: [0, y, 8], yaw: 0, faction: null },
        { id: 'sp_b', kind: 'spawn', position: [14, y, 14], yaw: 0, faction: null },
      ] as MapDocument['entities'],
    };
    const map = played(withSpawns);
    const match = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
    const nav = (match as unknown as { nav: { findPath(a: object, b: object): { x: number; y: number; z: number }[] | null } }).nav;
    const path = nav.findPath({ x: 0, y, z: 8 }, { x: 14, y, z: 14 });
    expect(path).not.toBeNull();
    const last = path![path!.length - 1]!;
    expect(Math.hypot(last.x - 14, last.z - 14)).toBeLessThan(1);
    // Through the opening itself: it crosses the wall's line (x 4) within the passage's width.
    const before = path!.findIndex((p) => p.x > 4);
    expect(before).toBeGreaterThan(0);
    expect(Math.abs(path![before]!.z - 8)).toBeLessThan(4);
    expect(Math.abs(path![before - 1]!.z - 8)).toBeLessThan(1.8);
  });
});

it.each([0, 1])('the earth banked over a tunnel on level %i stays out of the building\'s rooms', (level) => {
  // Flat ground at 0: the tunnel stands on it (level 0) or over it (level 1), and earth is banked up over it, falling
  // away on every side, the building's too.
  const doc = meeting(level);
  const joined = run(doc, openingCommand(doc, { bay: [2, 2], side: 'W' }, level, 'door', true));
  const map = mapAsPlayed(joined);
  // Points of the ground's surface (each triangle's middle and its sides' middles) that lie inside the hall's rooms.
  const inRooms = (m: MapDocument): number => {
    const { positions: p, indices } = mapTerrainMesh(m)!;
    let n = 0;
    for (let i = 0; i < indices.length; i += 3) {
      const v = [0, 1, 2].map((k) => [p[indices[i + k]! * 3]!, p[indices[i + k]! * 3 + 1]!, p[indices[i + k]! * 3 + 2]!]);
      const mid = (a: number[], b: number[]) => a.map((x, k) => (x + b[k]!) / 2);
      for (const [x, y, z] of [mid(v[0]!, v[1]!), mid(v[1]!, v[2]!), mid(v[2]!, v[0]!), v[0]!.map((x, k) => (x + v[1]![k]! + v[2]![k]!) / 3)]) {
        if (x! > 4.05 && x! < 19.95 && z! > 4.05 && z! < 19.95 && y! > 0.1 && y! < (level + 1) * 4 - 0.05) n++;
      }
    }
    return n;
  };
  expect(inRooms(map)).toBe(0);
  // (Over the ground, the bank does lie in the rooms without their cuts: the check has something to find. On the
  // ground level the floor already holds the ground down under it.)
  if (level > 0) {
    const bare = JSON.parse(JSON.stringify(map)) as MapDocument & { basementCuts?: unknown };
    delete bare.basementCuts;
    expect(inRooms(bare)).toBeGreaterThan(0);
  }
});

it('blocks laid by hand count too: a floor at the passage\'s height past its end leaves it open, a block in the way closes it', () => {
  const d = newMapDocument('Join');
  const tiles = [{ id: 'tile_run', tile: 'core.tunnel_concrete_straight', x: 0, y: 1, z: -1, rotation: 1 as Rotation }];
  const base: MapDocument = { ...d, terrain: null, classicStructure: { ...d.classicStructure, tiles } };
  const block = (id: string, position: [number, number, number], size: [number, number, number]) => ({ id, kind: 'block', position, size, behaviour: 'solid' }) as unknown as MapDocument['entities'][number];
  const floor = { ...base, entities: [block('blk_f', [8, -4.3, 8], [8, 0.3, 8])] };
  expect(caps(base)).toBe(2);
  expect(caps(floor)).toBe(1);
  expect(caps({ ...floor, entities: [...floor.entities, block('blk_w', [4.2, -4, 8], [0.3, 3, 2])] })).toBe(2);
  // A floor a storey lower is no floor to step onto.
  expect(caps({ ...base, entities: [block('blk_f', [8, -8.3, 8], [8, 0.3, 8])] })).toBe(2);
});

it('a player\'s own view keeps the structures\' ground cuts: the map as played, read again from a welcome', () => {
  const doc = meeting(-1);
  const withSpawns: MapDocument = { ...doc, entities: [{ id: 'sp_a', kind: 'spawn', position: [10, 0, 10], yaw: 0, faction: null }] as MapDocument['entities'] };
  const map = played(withSpawns);
  const cuts = mapGroundBores(map).cuts;
  // The basement's cut and the ground storey's room, with the tunnel's own bore.
  expect(cuts.length).toBeGreaterThanOrEqual(3);
  const wire = JSON.parse(JSON.stringify(map)) as unknown;
  const again = loadMap(wire, undefined, { played: true });
  expect(again.ok && mapGroundBores(again.map).cuts).toEqual(cuts);
  // A map file is never read that way: what it says of cuts is dropped.
  const asFile = loadMap(wire);
  expect(asFile.ok && mapGroundBores(asFile.map).cuts.length).toBe(1);
  // Nonsense in their place is dropped too.
  const bad = loadMap({ ...(wire as object), basementCuts: [{ min: [0, 0], max: ['a', 0, 0] }] }, undefined, { played: true });
  expect(bad.ok && mapGroundBores(bad.map).cuts.length).toBe(1);
});
