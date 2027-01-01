// The level drawn away from the page (levelDrawing.ts): MapMaker's check draws the map it has just checked, and a Test of
// that map takes the drawing; every other match, and a Test of another map, works its own out.
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { buildMapGeometry, cachedWallSections, loadMap, mapAsPlayed, newTerrain, visibleFaces, type MapDocument, type MapEntity, type TilePlacement } from '@tiletrigger/shared';
import { breakableApart, drawLevel, handLevel, levelBoxes, levelPrint, type LevelDrawing } from '../src/levelDrawing.ts';
import { MapStyler } from '../src/mapMeshes.ts';
import { runMapTest, type FromMapTest } from '../src/editor/mapTestWorkerCore.ts';
import { makeMap } from '../../shared/test/helpers.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  handLevel(null);
  for (const e of engines.splice(0)) e.dispose();
});

const block = (id: string, at: [number, number, number], more: object = {}) =>
  ({ id, kind: 'block', position: at, size: [1, 1, 1], yaw: 0, material: 'core.red_brick', behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 100, ...more }) as unknown as MapEntity;

/** Two rooms side by side, one painted, two blocks between them (one turned), on open ground. */
function rooms(a: Partial<TilePlacement> = {}): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, surfaces: { walls: { material: 'core.plaster' }, floor: { material: 'core.oak_beam', tint: '#aa8844' } }, ...a } as TilePlacement,
      { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, 0]],
  );
  map.entities.push(block('block_a', [1, 0, 2]), block('block_b', [2, 0, -2], { yaw: 0.3, tint: '#336699' }));
  map.terrain = newTerrain(40, 2, [0, 0], 'grass', 30);
  return map;
}

/** The map as a match gets it: written, read and checked again. */
function received(map: MapDocument): MapDocument {
  const l = loadMap(JSON.stringify(map));
  if (!l.ok) throw new Error(JSON.stringify(l.issues));
  return l.map;
}

/** What MapMaker's check hands on for a Test of `map`. */
async function checked(map: MapDocument): Promise<{ print: number; level: LevelDrawing }> {
  const got: FromMapTest[] = [];
  await runMapTest({ k: 'nav', doc: map, computed: false, token: 1 }, (m) => got.push(m));
  return got.find((m) => m.k === 'level') as Extract<FromMapTest, { k: 'level' }>;
}

/** A match's level meshes of `map`, by name: their vertices. `lit`: the sun casts shadows (Medium, High). */
function drawn(map: MapDocument, lit = true): Map<string, unknown[]> {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  if (lit) Object.assign(scene, { getLightByName: () => ({ getShadowGenerator: () => ({}) }) });
  const boxes = buildMapGeometry(map);
  new MapStyler(scene).build(map, boxes, 'map', breakableApart(cachedWallSections(map, boxes)));
  return new Map(scene.meshes.map((m) => [m.name, [...['position', 'normal', 'uv'].map((k) => m.getVerticesData(k)), m.getIndices()].map((a) => a && [...a])]));
}

/** The drawing with its first corner moved far away: a match that takes it shows it. */
function marked<T extends { level: LevelDrawing }>(of: T): T {
  of.level.parts[0]!.positions[0] = 4321;
  return of;
}
const shows = (meshes: Map<string, unknown[]>): boolean => [...meshes.values()].some((m) => (m[0] as number[])[0] === 4321);

describe("a Test's level comes from MapMaker's check", () => {
  for (const [name, map] of [
    ['a small town', rooms()],
    ['a wall that breaks, which play draws apart', rooms({ breakWalls: { sides: ['0,0,0:E'] } })],
  ] as const) {
    it(`${name}: the very meshes and sun strips the match would work out itself`, async () => {
      const played = received(map);
      const own = drawn(played);
      expect(own.size).toBeGreaterThan(5);
      expect((own.get('map_skirts')![0] as number[]).length).toBeGreaterThan(100);
      handLevel(await checked(map));
      expect(drawn(played)).toEqual(own);
      // And they were the check's.
      handLevel(marked(await checked(map)));
      expect(shows(drawn(played))).toBe(true);
    });
  }

  it('is taken once, and never by another map', async () => {
    const map = received(rooms());
    const other = received({ ...rooms(), classicStructure: { ...rooms().classicStructure, theme: 'core.castle' } });
    handLevel(marked(await checked(rooms())));
    expect(shows(drawn(other))).toBe(false);
    expect(shows(drawn(map))).toBe(true);
    expect(shows(drawn(map))).toBe(false);
  });

  it('on Low, where nothing casts a shadow, the strips stay away', async () => {
    const map = received(rooms());
    handLevel(marked(await checked(rooms())));
    const low = drawn(map, false);
    expect(shows(low)).toBe(true);
    expect(low.has('map_skirts')).toBe(false);
    expect(drawLevel(map, levelBoxes(map, buildMapGeometry(map)), undefined, false).skirts).toBeNull();
  });
});

describe("a level's print", () => {
  const print = (map: MapDocument): number => levelPrint(map, levelBoxes(map, buildMapGeometry(map)));
  const edited = (change: (map: MapDocument) => void): MapDocument => {
    const map = structuredClone(rooms());
    change(map);
    return map;
  };
  const tile = (map: MapDocument) => map.classicStructure.tiles[0]!;
  const blocks = (map: MapDocument) => map.entities.filter((e) => e.kind === 'block') as unknown as { position: number[]; yaw: number; material: string; tint?: string }[];

  it('changes with everything the level is drawn from', () => {
    const changes: Record<string, (map: MapDocument) => void> = {
      theme: (m) => (m.classicStructure.theme = 'core.castle'),
      "a room's walls": (m) => (tile(m).surfaces!.walls = { material: 'core.red_brick', tint: null }),
      'a tint alone': (m) => (tile(m).surfaces!.floor!.tint = '#aa8845'),
      'the roof painted': (m) => (tile(m).surfaces!.roof = { material: 'core.red_brick', tint: null }),
      "a block's material": (m) => (blocks(m)[0]!.material = 'core.plaster'),
      "a block's tint": (m) => (blocks(m)[1]!.tint = '#336698'),
      'a block a millimetre on': (m) => (blocks(m)[0]!.position[0]! += 0.001),
      'a block turned': (m) => (blocks(m)[1]!.yaw = 0.301),
      'a dip in the ground': (m) => (m.terrain = { ...m.terrain!, heights: m.terrain!.heights.map((h, i) => (i === 40 ? h - 10 : h)) }),
      'another room': (m) => m.classicStructure.tiles.push({ id: 'room_c', tile: 'core.room', x: 0, y: 1, z: 0, rotation: 0 }),
    };
    const prints = Object.values(changes).map((c) => print(edited(c)));
    expect(new Set([print(rooms()), ...prints]).size).toBe(prints.length + 1);
  });

  it('and with nothing else: a map read again, its paint in another order, things that are not drawn as boxes', () => {
    const same: ((map: MapDocument) => void)[] = [
      (m) => (tile(m).surfaces = { floor: tile(m).surfaces!.floor, roof: undefined, walls: tile(m).surfaces!.walls }),
      (m) => (m.metadata.name = 'Another name'),
      (m) => m.entities.push({ id: 'spawn_9', kind: 'spawn', position: [1, 0, 1], yaw: 0, faction: null } as MapEntity),
    ];
    for (const c of same) expect(print(edited(c))).toBe(print(rooms()));
    // (The check has the map as MapMaker holds it, a match has it written, sent and read: both as it is played.)
    expect(print(received(rooms()))).toBe(print(mapAsPlayed(rooms())));
  });
});

it("a level's faces are the visible ones, each in one mesh", () => {
  const map = received(rooms());
  const boxes = levelBoxes(map, buildMapGeometry(map));
  const corners = visibleFaces(boxes).reduce((n, f) => n + f.corners.length, 0);
  const { parts } = drawLevel(map, boxes);
  expect(parts.reduce((n, p) => n + p.positions.length / 3, 0)).toBe(corners);
  expect(new Set(parts.map((p) => `${p.material}|${p.tint}`)).size).toBe(parts.length);
});
