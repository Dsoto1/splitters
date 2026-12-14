// Tiles tab phase 4, vertical pieces, step 1: the stair tiles the Stair part already draws (STAIR_TILES: Stairs,
// Stairwell (and its Open under and Below ground options), Spiral Stair, Long Ramp, Open Stairs) are parts presets and Convert to parts takes them: the tile becomes
// that stair standing free on the tile's cells, climbing the tile's own way, and a bot has a route up it.
import { beforeAll, describe, expect, it } from 'vitest';
import { Match, initNavigation } from '../src/match.ts';
import {
  STAIR_TILES,
  applyCommand,
  buildingsOn,
  convertTileCommand,
  convertibleTile,
  coreCatalog,
  initPhysics,
  isCoveredTile,
  loadMap,
  mapGroundBores,
  newMapDocument,
  newTerrain,
  placePresetCommand,
  placeTileCommand,
  presetTiles,
  rulesForMode,
  serializeMap,
  stairExits,
  validateMap,
  type MapDocument,
  type Rotation,
} from '../src/index.ts';
import { stairBays } from '../src/editor/building.ts';
import { stairApproach, wideExit } from '../src/editor/buildingShapes.ts';
import { rotateXZ } from '../src/map/geometry.ts';
import { toMap as frameToMap } from '../src/editor/buildTool.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** The Stairwell's options, tiles of their own: placed ones convert; the preset is the plain Stairwell's. */
const TWINS = ['core.stairwell_open_under', 'core.stairwell_basement'];
const TILES = Object.keys(STAIR_TILES).filter((t) => !TWINS.includes(t));
const PRESETS = TILES;
const ROTS: Rotation[] = [0, 1, 2, 3];
/** A map bay's centre (m): bay b spans 4b - 4 to 4b. */
const centre = (b: number): number => 4 * b - 2;

const empty = (ground = false): MapDocument => {
  const d = newMapDocument('Stair presets');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: ground ? { ...newTerrain(160, 2), baseY: 0 } : null, entities: [] };
};
const placed = (doc: MapDocument, tile: string, rot: Rotation) => {
  const r = placePresetCommand(doc, tile, 3, 3, 0, rot);
  let after = doc;
  if ('error' in r) throw new Error(`${tile} r${rot}: ${r.error}`);
  after = applyCommand(after, r.command);
  const b = buildingsOn(after).find((x) => x.placement.id === r.placement)!;
  const stair = b.def.building.storeys.find((s) => s.z === 0)!.stairs![0]!;
  const toMap = ([x, y]: readonly [number, number]): [number, number] => frameToMap(b.placement, x, y);
  return { doc: after, b, stair, toMap };
};

describe('stair tiles as parts presets', () => {
  it('the seven are presets, out of the Tiles tab; the Stairwell\'s option tiles are not presets of their own; the shapes still to come stay tiles', () => {
    const ids = presetTiles().map((d) => d.id);
    for (const t of PRESETS) {
      expect(ids).toContain(t);
      expect(isCoveredTile(coreCatalog.get(t))).toBe(true);
    }
    // (The Watchtower became a preset with the Deck and Steps parts: decks.test.ts.)
    for (const t of [...TWINS, 'core.scaffold_bay', 'core.cavea', 'core.cavea_vomitorium', 'core.pit', 'core.drop']) expect(ids).not.toContain(t);
  });

  it('a placed Stairwell with an option on converts: Open under is the stair with open treads; Below ground the stair a level down, the ground over it cut', () => {
    const convert = (tile: string, z: number) => {
      const doc0 = empty(true);
      const t = placeTileCommand(doc0, tile, 3, 3, z, 0);
      if ('error' in t) throw new Error(t.error);
      const doc = applyCommand(doc0, t.command);
      const c = convertTileCommand(doc, doc.classicStructure.tiles[0]!.id);
      if ('error' in c) throw new Error(`${tile}: ${c.error}`);
      const after = applyCommand(doc, c.command);
      expect(after.classicStructure.tiles).toHaveLength(0);
      return { doc: after, b: buildingsOn(after)[0]! };
    };
    const open = convert('core.stairwell_open_under', 0);
    expect(open.b.def.building.storeys[0]!.stairs![0]).toMatchObject({ kind: 'u', turn: 'left', open: true });
    const down = convert('core.stairwell_basement', -1);
    expect(down.b.placement.z).toBe(-1);
    expect(down.b.def.building.storeys[0]!.stairs![0]).toMatchObject({ kind: 'u', turn: 'left' });
    expect(down.b.def.building.storeys[0]!.stairs![0]!.open).toBeUndefined();
    // Its pit is walled as the tile's is: one side left open, where the stair is stepped onto.
    expect(Object.values(down.b.def.building.storeys[0]!.edges ?? {}).filter((v) => v === 'open')).toHaveLength(1);
    expect(Object.values(open.b.def.building.storeys[0]!.edges ?? {}).filter((v) => v === 'open').length).toBeGreaterThan(1);
    const spawns = [40, 48].map((x, i) => ({ id: `sp_${i}`, kind: 'spawn', position: [x, 0, 40], yaw: 0, faction: null })) as MapDocument['entities'];
    const r = loadMap(serializeMap({ ...down.doc, entities: spawns }));
    if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
    expect(mapGroundBores(r.map).cuts.length).toBeGreaterThan(0);
    // The preset a level down is the same stair.
    const p = placePresetCommand(empty(true), 'core.stairwell', 3, 3, -1, 0);
    if ('error' in p) throw new Error(p.error);
    expect(buildingsOn(applyCommand(empty(true), p.command))[0]!.placement.z).toBe(-1);
  });

  for (const tile of TILES)
    for (const rot of ROTS)
      it(`${tile} turned ${rot}: its stair on the tile's own cells, no tile left, nothing wrong with the map`, () => {
        const { doc, b, stair, toMap } = placed(empty(), tile, rot);
        expect(doc.classicStructure.tiles).toHaveLength(0);
        expect(stair.kind).toBe(STAIR_TILES[tile]!.kind);
        // The tile's cells on the ground: one cell, the ramp two along its climb.
        const def = coreCatalog.get(tile)!;
        const cells = new Set<string>();
        for (const [cx, cy, cz] of def.cells) {
          if (cz !== 0) continue;
          const [rx, ry] = rotateXZ(cx!, cy!, rot);
          for (const ix of [0, 1]) for (const iy of [0, 1]) cells.add(`${2 * (3 + rx) + ix},${2 * (3 + ry) + iy}`);
        }
        const socket = stairBays(stair).map(toMap).map(([x, y]) => `${x},${y}`);
        for (const k of socket) expect(cells.has(k), `${k} in ${[...cells].join(' ')}`).toBe(true);
        // Two storeys: the stair's floor and its landing above.
        expect(b.def.building.storeys.map((s) => s.z).sort()).toEqual([0, 1]);
        expect(validateMap(doc).filter((i) => i.severity === 'error' && i.code !== 'spawn.none').map((i) => i.message)).toEqual([]);
      });

  it('each climbs the way its tile does: Stairs, Long Ramp and Open Stairs west to east, the Stairwell in and out on the west, the Spiral in on the north', () => {
    for (const tile of ['core.stairs', 'core.ramp', 'core.stairs_open', 'core.stairwell']) expect(placed(empty(), tile, 0).stair.dir).toBe('E');
    const well = placed(empty(), 'core.stairwell', 0);
    // Stepped onto from the west of its bottom bay, and arriving west of the cell on the floor above.
    expect(well.toMap(stairApproach(well.stair).bay)[0]).toBe(5);
    expect(well.toMap(stairExits(well.stair)[0]!)[0]).toBe(5);
    const spiral = placed(empty(), 'core.stair_spiral', 0);
    expect(spiral.toMap(stairApproach(spiral.stair).bay)[1]).toBe(7);
    // A wide stair's top steps off into both bays past it.
    const stairs = placed(empty(), 'core.stairs', 0);
    const up = stairs.b.def.building.storeys.find((s) => s.z === 1)!.bays;
    expect(up).toContain(stairExits(stairs.stair)[0]!.join(','));
    expect(up).toContain(wideExit(stairs.stair)!.join(','));
  });

  it('the Grand Flight is two wide flights side by side in one building; the Fire Escape an open metal U with handrails', () => {
    const grand = placed(empty(), 'core.stairs_grand', 0);
    const stairs = grand.b.def.building.storeys.find((s) => s.z === 0)!.stairs!;
    expect(stairs).toHaveLength(2);
    for (const s of stairs) expect(s).toMatchObject({ kind: 'straight', wide: true, rails: true });
    expect(new Set(stairs.flatMap((s) => stairBays(s).map(([x, y]) => `${x},${y}`))).size).toBe(8);
    expect(buildingsOn(grand.doc)).toHaveLength(1);
    expect(placed(empty(), 'core.fire_escape', 0).stair).toMatchObject({ kind: 'u', turn: 'left', open: true, look: 'metal', rails: true });
  });

  for (const tile of TILES)
    it(`${tile}: a bot has a route from where it is stepped onto to the floor above`, () => {
      const { doc, stair, toMap } = placed(empty(true), tile, 0);
      const from = toMap(stairApproach(stair).bay);
      const to = toMap(stairExits(stair)[0]!);
      const a = { x: centre(from[0]), y: 0, z: centre(from[1]) };
      const z = { x: centre(to[0]), y: 4, z: centre(to[1]) };
      const withSpawns: MapDocument = { ...doc, entities: [{ id: 'sp_a', kind: 'spawn', position: [a.x, 0, a.z], yaw: 0, faction: null }, { id: 'sp_b', kind: 'spawn', position: [a.x - 8, 0, a.z - 8], yaw: 0, faction: null }] as MapDocument['entities'] };
      const r = loadMap(serializeMap(withSpawns));
      if (!r.ok) throw new Error(r.issues.map((e) => e.message).join('; '));
      const match = new Match(r.map, { ...rulesForMode(r.map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 3);
      const nav = (match as unknown as { nav: { findPath(a: object, b: object): { x: number; y: number; z: number }[] | null } }).nav;
      const path = nav.findPath(a, z);
      expect(path).not.toBeNull();
      const last = path![path!.length - 1]!;
      expect(Math.hypot(last.x - z.x, last.z - z.z)).toBeLessThan(1.5);
      expect(last.y).toBeGreaterThan(3.5);
    });

  it('Convert to parts takes a placed stair tile (one undo step back to the tile), and says why when its landing has no room', () => {
    for (const tile of TILES) {
      const doc0 = empty();
      const t = placeTileCommand(doc0, tile, 3, 3, 0, 0);
      if ('error' in t) throw new Error(t.error);
      const doc = applyCommand(doc0, t.command);
      expect(convertibleTile(doc.classicStructure.tiles[0]!)).toBeNull();
      const c = convertTileCommand(doc, doc.classicStructure.tiles[0]!.id);
      if ('error' in c) throw new Error(`${tile}: ${c.error}`);
      const after = applyCommand(doc, c.command);
      expect(after.classicStructure.tiles).toHaveLength(0);
      expect(buildingsOn(after)).toHaveLength(1);
    }
    // Stairs with a room tile where its top would step off: refused, the tile kept.
    let doc = empty();
    for (const [tile, x] of [['core.stairs', 3], ['core.room', 4]] as const) {
      const t = placeTileCommand(doc, tile, x, 3, 0, 0);
      if ('error' in t) throw new Error(t.error);
      doc = applyCommand(doc, t.command);
    }
    const c = convertTileCommand(doc, doc.classicStructure.tiles[0]!.id);
    expect('error' in c && c.error).toMatch(/^Stairs as parts: /);
  });
});
