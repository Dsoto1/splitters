// Bots climb a winding stair wherever it lies on the navmesh's 20 cm grid (STAIR-SPIRAL-GRID; the owner, 2026-12-23, for
// St. Jasper's chapel). The grid starts at the lowest corner of the map's built geometry, so any piece set down further
// out moves it under the stair, and at some places the walked way up was cut in two: 12 of 100 on the kit's spiral stair,
// one in five on MapMaker's own. A small box past the map's corner stands for that piece here.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommand,
  buildMapGeometry,
  buildingsOn,
  builtInSetPieces,
  initPhysics,
  loadMap,
  mapBayCentre,
  mapTerrainMesh,
  newMapDocument,
  newTerrain,
  openingCommand,
  rotateXZ,
  roomCommand,
  rulesForMode,
  serializeMap,
  stairCommand,
  type EditCommand,
  type MapDocument,
  type Rotation,
  type SetPiecePlacement,
  type Side,
  type StairOptions,
  type Vec3,
  type WorldBox,
} from '../src/index.ts';
import { CORE_BOT_PROFILES } from '../src/bots/profile.ts';
import { stairArrival } from '../src/editor/building.ts';
import { Match, NavWorld, initNavigation } from '../src/match.ts';
import { windingTreads } from '../src/nav/winding.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type P3 = [number, number, number];
/** A level's boxes and ground, and a place at the foot of its winding stair and one at its head. */
interface Stair {
  boxes: WorldBox[];
  ground: ReturnType<typeof mapTerrainMesh>;
  foot: Vec3;
  head: Vec3;
}

const ROTATIONS = [0, 1, 2, 3] as const;
const tile = (id: string, name: string, x: number, y: number, z: number) => ({ id: `tile_${id}`, tile: name, x, y, z, rotation: 0 as Rotation });

/** Tiles as a level, turned by quarter turns round the first one, without the flat ground under them. */
function tiles(r: Rotation, placed: ReturnType<typeof tile>[], foot: P3, head: P3): Stair & { map: MapDocument } {
  const at = ([x, y, z]: P3): Vec3 => {
    const [tx, tz] = rotateXZ(x, z, r);
    return { x: tx + 0, y, z: tz + 0 };
  };
  const [a, b] = [at(foot), at(head)];
  const turned = placed.map((t) => {
    const [x, y] = rotateXZ(t.x, t.y, r);
    return { ...t, x: x + 0, y: y + 0, rotation: r };
  });
  const map = makeMap(turned, [[a.x, a.y, a.z]]);
  return { map, boxes: buildMapGeometry(map).filter((q) => q.sourceId !== 'ground'), ground: null, foot: a, head: b };
}
const spiralStair = (r: Rotation) => tiles(r, [tile('s', 'core.stair_spiral', 0, 0, 0), tile('a', 'core.room', 0, 1, 0), tile('b', 'core.room', 0, 1, 1)], [0, 0, 8], [0, 4, 8]);
/** The rounded end of a hall, a spiral stair in its corner: in from the hall, out into the hall over it. */
const roundEnd = (r: Rotation) => tiles(r, [tile('s', 'core.hall_end_round_stair', 0, 0, 0), tile('a', 'core.room', 0, -1, 0), tile('a2', 'core.room', 1, -1, 0), tile('b', 'core.room', 0, -1, 1), tile('b2', 'core.room', 1, -1, 1)], [4, 0, -8], [4, 4, -8]);

/** A set piece alone on flat ground, turned. */
function piece(id: string, r: Rotation, foot: P3, head: P3): Stair {
  expect(builtInSetPieces().pieces.has(id)).toBe(true);
  const doc: MapDocument = { ...makeMap([{ ...tile('home', 'core.room', -5, -5, 0) }], [[-40, 0, -40]]), setPieces: [{ id: 'piece', piece: id, x: 0, y: 0, z: 0, rotation: r, mirror: false, pack: 'collegiate' } as SetPiecePlacement], terrain: newTerrain(72, 2, [0, 0], 'grass') };
  const l = loadMap(serializeMap(doc));
  if (!l.ok) throw new Error(l.issues.map((i) => i.message).join('; '));
  const at = ([x, y, z]: P3): Vec3 => {
    const [tx, tz] = rotateXZ(x, z, r);
    return { x: tx, y, z: tz };
  };
  return { boxes: buildMapGeometry(l.map), ground: mapTerrainMesh(l.map), foot: at(foot), head: at(head) };
}

/** MapMaker's own spiral stair in a hall drawn there (7 × 7 bays, a door in its south wall), `storeys` of them one over the other. */
function drawn(dir: Side, options: StairOptions = {}, storeys = 1): Stair {
  const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
    if ('error' in r) throw new Error(r.error);
    return applyCommand(doc, r.command);
  };
  const d = newMapDocument('Winding');
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
  doc = run(doc, roomCommand(doc, { x0: 1, y0: 1, x1: 7, y1: 7 }, 0));
  doc = run(doc, openingCommand(doc, { bay: [4, 1], side: 'S' }, 0, 'door'));
  for (let z = 0; z < storeys; z++) doc = run(doc, stairCommand(doc, 4, 4, z, 'spiral', dir, undefined, { options }));
  const { building } = buildingsOn(doc)[0]!.def;
  const [bx, by] = stairArrival(building, storeys - 1, building.storeys[storeys - 1]!.stairs![0]!)!.split(',').map(Number) as [number, number];
  const l = loadMap(serializeMap(doc));
  if (!l.ok) throw new Error(l.issues.map((i) => i.message).join('; '));
  // (The building's own bays start at the hall's corner, map bay (1, 1).)
  const [[fx, fz], [hx, hz]] = [mapBayCentre(4, 1), mapBayCentre(bx + 1, by + 1)];
  return { boxes: buildMapGeometry(l.map), ground: mapTerrainMesh(l.map), foot: { x: fx, y: 0, z: fz }, head: { x: hx, y: storeys * 4, z: hz } };
}

/** The boxes with a small one past their lowest corner, `x` and `z` metres further out: it moves the navmesh's grid by as much. */
function shifted(boxes: readonly WorldBox[], x: number, z: number): WorldBox[] {
  const low = [0, 1, 2].map((a) => Math.min(...boxes.filter((b) => b.sourceId !== 'ground').map((b) => b.min[a as 0 | 1 | 2]))) as P3;
  const at: P3 = [low[0] - 2 - x, low[1], low[2] - 2 - z];
  return [...boxes, { min: at, max: [at[0] + 0.1, at[1] + 0.1, at[2] + 0.1], kind: 'solid', sourceId: 'further_out' }];
}

/** The ways, up and down, that are cut with the stair lying at each of the grid's places `step` cm apart. */
function cutWays(name: string, s: Stair, step: number): string[] {
  const cut: string[] = [];
  for (let i = 0; i < 20; i += step) {
    for (let k = 0; k < 20; k += step) {
      const nav = NavWorld.build(shifted(s.boxes, i / 100, k / 100), s.ground);
      for (const [way, a, b] of [['up', s.foot, s.head], ['down', s.head, s.foot]] as const) {
        const end = nav.findPath(a, b)?.at(-1);
        if (!end || Math.hypot(end.x - b.x, end.y - b.y, end.z - b.z) > 1.2) cut.push(`${way}, ${name}, grid ${i} and ${k} cm`);
      }
      nav.destroy();
    }
  }
  return cut;
}

describe('winding flights are told by their shape', () => {
  /** Each flight's newel, treads and angle; how many boxes each tread has. */
  const flights = (boxes: readonly WorldBox[]) => {
    const treads = windingTreads(boxes);
    expect(new Set(treads.map((t) => t.box)).size).toBe(treads.length);
    const by = new Map<string, { steps: Set<number>; boxes: number; angle: number; low: number }>();
    // (Flights over one another wind round the same newel: apart by the height each starts from.)
    for (const t of treads) {
      const riser = 0.25;
      const low = Math.round((t.box.max[1] - (t.step + 1) * riser) * 10) / 10 + 0;
      const k = `${t.newel.map((v) => (Math.round(v * 5) / 5 + 0).toFixed(1)).join(', ')}, from ${low.toFixed(1)}`;
      const f = by.get(k) ?? { steps: new Set(), boxes: 0, angle: t.angle, low };
      f.steps.add(t.step);
      f.boxes++;
      by.set(k, f);
    }
    return [...by].map(([at, f]) => ({ at, treads: f.steps.size, boxes: f.boxes, degrees: Math.round((f.angle * 1800) / Math.PI) / 10 })).sort((a, b) => a.at.localeCompare(b.at));
  };
  it("the kit's spiral stair in every turn: 16 treads of three boxes round its newel, those that lie straight on the axes too", () => {
    for (const r of ROTATIONS) {
      const [x, z] = rotateXZ(0, -0.25, r);
      const s = spiralStair(r);
      const treads = windingTreads(s.boxes);
      expect(treads).toHaveLength(48);
      expect(new Set(treads.map((t) => t.step)).size).toBe(16);
      for (const t of treads) {
        expect(Math.hypot(t.newel[0] - x, t.newel[1] - z)).toBeLessThan(0.01);
        expect(t.angle).toBeCloseTo(Math.PI / 8, 4);
        // Numbered from the foot: each tread 25 cm over the one before.
        expect(t.box.max[1]).toBeCloseTo((t.step + 1) * 0.25, 5);
      }
      expect(treads.some((t) => !t.box.yaw || Math.abs(Math.sin(2 * t.box.yaw)) < 1e-9)).toBe(true);
    }
  });
  it("MapMaker's own, either hand, with open treads and one over the other: the same 16 treads, no mark in the map", () => {
    for (const options of [{}, { turn: 'left' }, { open: true, look: 'wood' }] as StairOptions[]) expect(flights(drawn('N', options).boxes)).toMatchObject([{ treads: 16, boxes: 48, degrees: 16.9 }]);
    expect(flights(drawn('E', {}, 2).boxes)).toMatchObject([{ treads: 16, boxes: 48 }, { treads: 16, boxes: 48 }]);
  });
  it('nothing else: straight stairs, a ring of turned boxes, a few of them stepping up, treads that rise too high', () => {
    for (const name of ['core.stairs', 'core.stairs_open', 'core.stairs_grand', 'core.stairwell']) {
      const { boxes } = tiles(0, [tile('s', name, 0, 0, 0)], [0, 0, 0], [0, 4, 0]);
      expect(boxes.length, name).toBeGreaterThan(5);
      expect(windingTreads(boxes), name).toEqual([]);
    }
    const turnedBoxes = (n: number, riser: number, angle = Math.PI / 8): WorldBox[] =>
      Array.from({ length: n }, (_, k) => {
        const a = k * angle + 0.1;
        const [x, z, top] = [2 * Math.cos(a), 2 * Math.sin(a), (k + 1) * riser];
        return { min: [x - 0.4, 0, z - 0.8], max: [x + 0.4, Math.max(top, 0.2), z + 0.8], yaw: -(a + Math.PI / 2), kind: 'solid', sourceId: `b${k}` };
      });
    expect(windingTreads(turnedBoxes(16, 0))).toEqual([]);
    expect(windingTreads(turnedBoxes(4, 0.25))).toEqual([]);
    expect(windingTreads(turnedBoxes(16, 0.4))).toEqual([]);
    expect(windingTreads(turnedBoxes(16, 0.25))).toHaveLength(16);
  });
});

describe('bots go up and down a winding stair wherever it lies on the grid', () => {
  const sweep = (name: string, make: (r: Rotation) => Stair, step: number) =>
    it(name, { timeout: 60_000 }, () => {
      expect(ROTATIONS.flatMap((r) => cutWays(`turn ${r}`, make(r), step))).toEqual([]);
    });
  sweep("the kit's spiral stair", spiralStair, 4);
  sweep("the stair in a hall's rounded end", roundEnd, 5);
  sweep("the stair in the library's many-sided end", (r) => piece('setpiece.library_faceted_end', r, [4, 0, 3.5], [4, 4, 3.5]), 10);
  sweep("the wide narthex's stair", (r) => piece('setpiece.chapel_narthex_wide', r, [0, 0, 22.8], [0, 4, 16]), 10);
  it("MapMaker's own, in every direction, either hand, and two storeys of it", { timeout: 60_000 }, () => {
    const cut = (['N', 'E', 'S', 'W'] as const).flatMap((d) => cutWays(`foot ${d}`, drawn(d), 4));
    expect([...cut, ...cutWays('to the left', drawn('N', { turn: 'left' }), 4), ...cutWays('two storeys', drawn('N', {}, 2), 4)]).toEqual([]);
  });
});

it('a bot sent up a spiral stair and down again gets there where the grid used to cut it (it stayed below for good)', { timeout: 60_000 }, () => {
  const s = spiralStair(0);
  const low = [0, 2].map((a) => Math.min(...s.boxes.map((b) => b.min[a as 0 | 2]))) as [number, number];
  // The grid moved by 12 and 16 cm, by a small block past the map's lowest corner.
  const pebble = { id: 'pebble', kind: 'block', position: [low[0] - 1.95 - 0.12, 0, low[1] - 1.95 - 0.16], size: [0.1, 0.1, 0.1], yaw: 0, material: 'core.concrete', behaviour: 'solid' } as unknown as MapDocument['entities'][number];
  const map: MapDocument = { ...s.map, entities: [...s.map.entities, pebble] };
  const match = new Match(map, { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 7);
  const bot = match.addBot('climber', CORE_BOT_PROFILES[1]!)!;
  for (let n = 0; n < 30; n++) match.step();
  bot.move = { pos: { ...s.foot }, velY: 0, grounded: true };
  const trips: number[] = [];
  let since = 0;
  for (let n = 0; n < 60 * 40 && trips.length < 4; n++) {
    const goal = trips.length % 2 ? s.foot : s.head;
    bot.order = { kind: 'hold', leader: 99, pos: goal, until: match.tick + 600 };
    match.step();
    since++;
    if (Math.abs(bot.move.pos.y - goal.y) < 0.5 && Math.hypot(bot.move.pos.x - goal.x, bot.move.pos.z - goal.z) < 3.2) {
      trips.push(since / 60);
      since = 0;
    }
  }
  match.destroy();
  expect(trips).toHaveLength(4);
});
