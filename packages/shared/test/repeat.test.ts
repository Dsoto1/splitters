// Repeat (docs/MAPMAKER_BLOCKS.md 1.2 and 5, landing 5; the owner's answer 2a): commands that make ordinary openings and
// copies once, each free to change after, in one undo step. An opening: into every bay of its wall or every second one, on
// the opposite side, on the storeys above. What stands there already stays. No map format change.
import { describe, expect, it } from 'vitest';
import {
  OPENING_REPEATS,
  anchorBays,
  applyCommand,
  buildMapGeometry,
  buildingDefinition,
  buildingsOn,
  builtInSetPieces,
  doorButton,
  doorCommand,
  expandSetPieces,
  getProp,
  invertCommand,
  loadMap,
  mirroredWords,
  newMapDocument,
  newScenarioEntities,
  newTerrain,
  openerLogicCommand,
  openingCommand,
  openingRepeats,
  repeatOpeningCommand,
  repeatThingsCommand,
  roomCommand,
  seatCommand,
  serializeMap,
  settledPropY,
  structureDatum,
  wallAt,
  wallCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEdge,
  type MapEntity,
  type OpeningRepeat,
  type Selection,
  type SetPiecePlacement,
  type Side,
} from '../src/index.ts';

const lib = builtInSetPieces();
const sizeOf = (model: string): readonly [number, number, number] => getProp(model)!.size;
const prop = (id: string, model: string, x: number, z: number): MapEntity => ({ kind: 'prop', id, model, position: [x, 0, z], yaw: 0, scale: 1, solid: true, tint: null }) as MapEntity;
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (): MapDocument => {
  const d = newMapDocument('Repeat');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const edge = (x: number, y: number, side: Side): MapEdge => ({ bay: [x, y], side });
/** Ground rising 1 m every 8 m to the east. */
const hill = (): MapDocument['terrain'] => {
  const t = newTerrain(96, 2);
  return { ...t, heights: t.heights.map((_, i) => Math.round((100 * (t.origin[0] + (i % t.cols) * t.spacing)) / 8 - t.baseY * 100)) };
};
/** A house of 10 × 4 bays, map bays (1..10, 1..4), on `storeys` levels from 0 up. */
const house = (storeys = 1): MapDocument => {
  let doc = blank();
  for (let z = 0; z < storeys; z++) doc = run(doc, roomCommand(doc, { x0: 1, y0: 1, x1: 10, y1: 4 }, z));
  expect(buildingsOn(doc)).toHaveLength(1);
  return doc;
};
const put = (doc: MapDocument, e: MapEdge, style: Parameters<typeof openingCommand>[3], level = 0, corner = false): MapDocument => run(doc, openingCommand(doc, e, level, style, corner));
const repeat = (doc: MapDocument, e: MapEdge, how: OpeningRepeat, level = 0) => ok(repeatOpeningCommand(doc, e, level, how));
/** What stands along a side of the house, bay by bay from the west (or south): w wall, W window, S sash, D door, . nothing. */
const SIGN: Record<string, string> = { wall: 'w', window: 'W', window_sash: 'S', door: 'D', arch: 'A', windows: 'P', windows_school: 'C', none: '.' };
const along = (doc: MapDocument, side: Side, level = 0, at = side === 'S' || side === 'W' ? 1 : side === 'N' ? 4 : 10, n = side === 'S' || side === 'N' ? 10 : 4): string =>
  Array.from({ length: n }, (_, i) => wallAt(doc, side === 'S' || side === 'N' ? edge(1 + i, at, side) : edge(at, 1 + i, side), level)).map((w) => (w ? (SIGN[w.style] ?? '?') : '-')).join('');

describe('an opening repeated along its wall', () => {
  it('ten windows from one, in one undo step; the other walls stay plain', () => {
    const doc = put(house(), edge(4, 1, 'S'), 'window');
    const r = repeat(doc, edge(4, 1, 'S'), 'every');
    expect([r.made, r.kept]).toEqual([9, 0]);
    const after = applyCommand(doc, r.command);
    expect([along(after, 'S'), along(after, 'N'), along(after, 'E'), along(after, 'W')]).toEqual(['WWWWWWWWWW', 'wwwwwwwwww', 'wwww', 'wwww']);
    expect(serializeMap(applyCommand(after, invertCommand(r.command)))).toBe(serializeMap(doc));
    // Ordinary windows: one is changed by itself.
    expect(along(run(after, wallCommand(after, [edge(7, 1, 'S')], 0)), 'S')).toBe('WWWWWWwWWW');
  });

  it('every second bay, counted from the one picked', () => {
    const at = (x: number) => {
      const doc = put(house(), edge(x, 1, 'S'), 'window');
      return along(applyCommand(doc, repeat(doc, edge(x, 1, 'S'), 'second').command), 'S');
    };
    expect([at(4), at(1)]).toEqual(['wWwWwWwWwW', 'WwWwWwWwWw']);
  });

  it('what stands there stays: a door, another window, a bay left open', () => {
    let doc = put(put(put(house(), edge(4, 1, 'S'), 'window'), edge(6, 1, 'S'), 'door'), edge(8, 1, 'S'), 'window_sash');
    doc = run(doc, wallCommand(doc, [edge(9, 1, 'S')], 0, 'none'));
    const r = repeat(doc, edge(4, 1, 'S'), 'every');
    expect([along(applyCommand(doc, r.command), 'S'), r.made, r.kept]).toEqual(['WWWWWDWS.W', 6, 3]);
  });

  it('ends where the wall ends: at the corner, where the outline steps, where an inner wall stops', () => {
    // An L: the south wall goes on over bays 1..10, the wing to the north only stands over 1..3 (a wall between the two).
    let l = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 10, y1: 2 }, 0));
    l = run(l, roomCommand(l, { x0: 1, y0: 3, x1: 3, y1: 4 }, 0));
    l = put(l, edge(5, 2, 'N'), 'window');
    l = applyCommand(l, repeat(l, edge(5, 2, 'N'), 'every').command);
    expect([along(l, 'N', 0, 2), along(l, 'N', 0, 4, 3)]).toEqual(['wwwWWWWWWW', 'www']);
    // An inner wall over bays 2..6 with a door in it: doors in those five, none where no wall stands.
    let inner = house();
    inner = run(inner, wallCommand(inner, [2, 3, 4, 5, 6].map((x) => edge(x, 2, 'N')), 0));
    inner = put(inner, edge(3, 2, 'N'), 'door');
    expect(along(applyCommand(inner, repeat(inner, edge(3, 2, 'N'), 'every').command), 'N', 0, 2)).toBe('.DDDDD....');
  });

  it('one on a bay corner takes two bays, so its row goes by twos, and half a bay over stays wall', () => {
    const doc = put(house(), edge(4, 1, 'S'), 'windows', 0, true);
    expect(wallAt(doc, edge(5, 1, 'S'), 0)).toMatchObject({ style: 'windows', corner: true });
    const every = applyCommand(doc, repeat(doc, edge(5, 1, 'S'), 'every').command);
    // (Pairs at 2-3, 4-5, 6-7 and 8-9; bays 1 and 10 have no partner.)
    expect(along(every, 'S')).toBe('wPPPPPPPPw');
    expect(along(applyCommand(doc, repeat(doc, edge(4, 1, 'S'), 'second').command), 'S')).toBe('wwwPPwwPPw');
  });

  it('a place the building refuses is left out, not the whole row: a wall inside would cut that one’s glass', () => {
    let doc = house();
    doc = run(doc, wallCommand(doc, [edge(6, 1, 'E')], 0));
    doc = put(doc, edge(2, 1, 'S'), 'windows_school', 0, true);
    const r = repeat(doc, edge(2, 1, 'S'), 'every');
    expect([along(applyCommand(doc, r.command), 'S'), r.made, r.kept]).toEqual(['wCCCCwwCCw', 2, 1]);
  });

  it('nothing to put in says so, and the card is told before', () => {
    const one = put(house(), edge(4, 1, 'S'), 'window');
    const full = applyCommand(one, repeat(one, edge(4, 1, 'S'), 'every').command);
    expect(repeatOpeningCommand(full, edge(4, 1, 'S'), 0, 'every')).toEqual({ error: 'no bay of this wall is free for it' });
    expect(openingRepeats(full, edge(4, 1, 'S'), 0)).toEqual({ opposite: { made: 10, kept: 0 } });
    expect(repeatOpeningCommand(house(), edge(4, 1, 'S'), 0, 'every')).toEqual({ error: 'there is no opening here to repeat' });
    expect(openingRepeats(house(), edge(4, 1, 'S'), 0)).toEqual({});
    expect(repeatOpeningCommand(house(), edge(30, 30, 'S'), 0, 'every')).toEqual({ error: 'No building’s wall here' });
  });
});

describe('on the opposite side and the storeys above', () => {
  it('takes the whole row of openings like it across: the chapel’s five a side are one window, along, opposite', () => {
    let doc = put(put(house(), edge(2, 1, 'S'), 'window'), edge(5, 1, 'S'), 'door');
    doc = applyCommand(doc, repeat(doc, edge(2, 1, 'S'), 'second').command);
    expect(along(doc, 'S')).toBe('wWwWDWwWwW');
    const r = repeat(doc, edge(8, 1, 'S'), 'opposite');
    expect([along(applyCommand(doc, r.command), 'N'), r.made, r.kept]).toEqual(['wWwWwWwWwW', 5, 0]);
    // The door picked: the door alone.
    expect(along(applyCommand(doc, repeat(doc, edge(5, 1, 'S'), 'opposite').command), 'N')).toBe('wwwwDwwwww');
  });

  it('is the wall one meets going straight through, from any side; another opening there stays', () => {
    let l = run(blank(), roomCommand(blank(), { x0: 1, y0: 1, x1: 10, y1: 2 }, 0));
    l = run(l, roomCommand(l, { x0: 1, y0: 3, x1: 3, y1: 4 }, 0));
    l = put(put(l, edge(2, 1, 'S'), 'window'), edge(6, 1, 'S'), 'window');
    l = put(l, edge(6, 2, 'N'), 'arch');
    const r = repeat(l, edge(2, 1, 'S'), 'opposite');
    const after = applyCommand(l, r.command);
    expect([along(after, 'N', 0, 4, 3), along(after, 'N', 0, 2), r.made, r.kept]).toEqual(['wWw', 'wwwwwAwwww', 1, 1]);
    for (const [side, far] of [['N', 'S'], ['E', 'W'], ['W', 'E']] as const) {
      const from = side === 'N' ? edge(3, 4, 'N') : side === 'E' ? edge(10, 3, 'E') : edge(1, 3, 'W');
      const doc = put(house(), from, 'window');
      expect([side, along(applyCommand(doc, repeat(doc, from, 'opposite').command), far)]).toEqual([side, side === 'N' ? 'wwWwwwwwww' : 'wwWw']);
    }
  });

  it('on every storey above that has the wall; an inner wall has no opposite side', () => {
    let doc = put(house(3), edge(4, 1, 'S'), 'window');
    doc = put(doc, edge(4, 1, 'S'), 'window_sash', 1);
    doc = applyCommand(doc, repeat(doc, edge(4, 1, 'S'), 'second').command);
    const r = repeat(doc, edge(4, 1, 'S'), 'above');
    const after = applyCommand(doc, r.command);
    expect([along(after, 'S', 0), along(after, 'S', 1), along(after, 'S', 2), r.made, r.kept]).toEqual(['wWwWwWwWwW', 'wWwSwWwWwW', 'wWwWwWwWwW', 9, 1]);
    expect(openingRepeats(after, edge(4, 1, 'S'), 2)).toEqual({ every: { made: 5, kept: 0 }, opposite: { made: 5, kept: 0 } });
    let inner = house();
    inner = run(inner, wallCommand(inner, [edge(3, 2, 'N'), edge(4, 2, 'N')], 0));
    inner = put(inner, edge(3, 2, 'N'), 'door');
    expect(openingRepeats(inner, edge(3, 2, 'N'), 0)).toEqual({ every: { made: 1, kept: 0 } });
  });

  it('puts no way out where one would step into the air: a door goes to the storeys above only inside', () => {
    const doc = put(house(2), edge(4, 1, 'S'), 'door');
    expect(openingRepeats(doc, edge(4, 1, 'S'), 0).above).toBeUndefined();
    expect(repeatOpeningCommand(doc, edge(4, 1, 'S'), 0, 'above')).toEqual({ error: 'a way out on a storey above would lead into the air: repeat a window, or a door inside' });
    let inner = house(2);
    for (const z of [0, 1]) inner = run(inner, wallCommand(inner, [edge(3, 2, 'N'), edge(4, 2, 'N')], z));
    inner = put(inner, edge(3, 2, 'N'), 'door');
    expect(along(applyCommand(inner, repeat(inner, edge(3, 2, 'N'), 'above').command), 'N', 1, 2)).toBe('..Dw......');
  });
});

describe('a repeated door', () => {
  it('has the first one’s kind and lock, a name of its own, and the same button opens it', () => {
    let doc = put(house(), edge(4, 1, 'S'), 'door');
    const first = ok(doorCommand(doc, edge(4, 1, 'S'), 0, { kind: 'oak', locked: true, press: true }));
    doc = applyCommand(doc, first.command);
    doc = applyCommand(doc, openerLogicCommand(doc, first.doorId!, 'button_one')!);
    const r = repeat(doc, edge(4, 1, 'S'), 'opposite');
    const after = applyCommand(doc, r.command);
    const far = wallAt(after, edge(4, 4, 'N'), 0)!;
    expect(far.door).toMatchObject({ kind: 'oak', locked: true, press: true });
    expect([far.doorId === first.doorId, far.doorId === null]).toEqual([false, false]);
    expect([doorButton(after.logic, first.doorId!), doorButton(after.logic, far.doorId!)]).toEqual(['button_one', 'button_one']);
    expect(serializeMap(applyCommand(after, invertCommand(r.command)))).toBe(serializeMap(doc));
    // Its name is the one in play.
    const played = expandSetPieces(after, lib).map.entities.filter((e) => e.kind === 'door').map((e) => e.id);
    expect(played.sort()).toEqual([first.doorId, far.doorId].sort());
  });
});

describe('wherever the building stands', () => {
  const HALL: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '0,0:S': 'window' } }, { z: 1, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'] }] };
  const linked = (...at: Partial<SetPiecePlacement>[]): MapDocument => ({ ...blank(), setPieceDefs: [buildingDefinition('local.hall', 'Hall', HALL)], setPieces: at.map((q, i) => ({ id: `copy${'ABCD'[i]!}`, piece: 'local.hall', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...q })) });
  const boxes = (doc: MapDocument) => buildMapGeometry(expandSetPieces(doc, lib).map).length;

  it('turned any way and moved by a bay it does the same to the structure, for every linked copy', () => {
    const edges = new Set<string>();
    for (const at of [{}, { rotation: 1 }, { rotation: 2 }, { rotation: 3 }, { x: 5, bay: [1, 0] }, { rotation: 1, y: 4, bay: [0, 1] }] as Partial<SetPiecePlacement>[]) {
      const doc = linked(at, { x: 20 });
      const b = buildingsOn(doc).find((x) => x.placement.id === 'copyA')!;
      // Its window's place on the map: the one edge round it where a window stands.
      const found: MapEdge[] = [];
      for (let x = -12; x < 24; x++) for (let y = -12; y < 24; y++) for (const side of ['N', 'E', 'S', 'W'] as const) if (wallAt(doc, edge(x, y, side), 0)?.placement === 'copyA' && wallAt(doc, edge(x, y, side), 0)!.style === 'window') found.push(edge(x, y, side));
      expect(found.length, JSON.stringify(at)).toBeGreaterThan(0);
      let after = doc;
      for (const how of OPENING_REPEATS) if (how !== 'second') after = applyCommand(after, repeat(after, found[0]!, how).command);
      const def = after.setPieceDefs!.find((d) => d.id === b.def.id)!;
      edges.add(JSON.stringify(def.building!.storeys.map((s) => s.edges)));
      expect(boxes(after)).toBeGreaterThan(boxes(doc));
      expect(after.setPieces!.map((p) => [p.id, p.piece])).toEqual([['copyA', 'local.hall'], ['copyB', 'local.hall']]);
    }
    expect([...edges]).toHaveLength(1);
    const south = { '0,0:S': 'window', '1,0:S': 'window', '2,0:S': 'window' };
    expect(JSON.parse([...edges][0]!)).toEqual([{ ...south, '0,1:N': 'window', '1,1:N': 'window', '2,1:N': 'window' }, south]);
  });

  it('a mirrored one says why not, as every Build tool does', () => {
    const doc = linked({ mirror: true });
    expect(repeatOpeningCommand(doc, edge(2, 1, 'S'), 0, 'every')).toEqual({ error: mirroredWords(doc, 'Hall') });
  });

  it('saved and opened again, the same', () => {
    const doc = put(house(2), edge(4, 1, 'S'), 'window');
    const after = applyCommand(doc, repeat(doc, edge(4, 1, 'S'), 'every').command);
    const r = loadMap(serializeMap(after), undefined, { forEditing: true });
    if (!r.ok) throw new Error(r.issues[0]!.message);
    expect([along(r.map, 'S'), buildMapGeometry(expandSetPieces(r.map, lib).map)]).toEqual(['WWWWWWWWWW', buildMapGeometry(expandSetPieces(after, lib).map)]);
  });
});

describe('things repeated so many times, one way', () => {
  const FOUR: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '3,0', '0,1', '1,1', '2,1', '3,1'], edges: { '0,0:S': 'door' } }] };
  const THREE: BuildingData = { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0'] }] };
  const with_ = (b: BuildingData, at: Partial<SetPiecePlacement> = {}, more: Partial<MapDocument> = {}): MapDocument => ({ ...blank(), setPieceDefs: [buildingDefinition('local.hall', 'Hall', b)], setPieces: [{ id: 'copyA', piece: 'local.hall', x: 0, y: 0, z: 0, rotation: 0, mirror: false, ...at }], ...more });
  const only = (...setPieces: string[]) => ({ tiles: [], entities: [], setPieces });
  const again = (doc: MapDocument, sel: Selection, side: Side, times: number) => ok(repeatThingsCommand(doc, sel, side, times));
  const at = (doc: MapDocument) => doc.setPieces!.map((p) => [p.x, p.y, ...(p.bay ?? [0, 0])].join());

  it('a copy: three more to the east, touching, linked and as it is; one undo step', () => {
    const held = { pack: 'gothic', ground: 'fit', breakWalls: { health: 80 } } as unknown as Partial<SetPiecePlacement>;
    const doc = with_(FOUR, held);
    const r = again(doc, only('copyA'), 'E', 3);
    const after = applyCommand(doc, r.command);
    expect([at(after), r.made, r.stopped]).toEqual([['0,0,0,0', '2,0,0,0', '4,0,0,0', '6,0,0,0'], 3, undefined]);
    for (const p of after.setPieces!) expect(p).toMatchObject({ piece: 'local.hall', ...held });
    expect(new Set(after.setPieces!.map((p) => p.id)).size).toBe(4);
    expect(after.setPieces![0]).toBe(doc.setPieces![0]);
    expect(after.setPieceDefs).toBe(doc.setPieceDefs);
    // All of them are picked then: that row is repeated to the north, a grid in two steps.
    expect(r.selection.setPieces).toEqual(after.setPieces!.map((p) => p.id));
    const grid = applyCommand(after, again(after, r.selection, 'N', 2).command);
    expect(new Set(at(grid)).size).toBe(12);
    expect(serializeMap(applyCommand(after, invertCommand(r.command)))).toBe(serializeMap(doc));
  });

  it('every way, turned and moved by a bay: always the width it has that way', () => {
    const step = (at_: Partial<SetPiecePlacement>, side: Side) => {
      const doc = with_(FOUR, { x: 10, y: 10, ...at_ });
      const [a, b] = applyCommand(doc, again(doc, only('copyA'), side, 1).command).setPieces!.map((p) => [p.x * 2 + (p.bay?.[0] ?? 0), p.y * 2 + (p.bay?.[1] ?? 0)]);
      return [b![0]! - a![0]!, b![1]! - a![1]!];
    };
    expect([step({}, 'E'), step({}, 'W'), step({}, 'N'), step({}, 'S')]).toEqual([[4, 0], [-4, 0], [0, 2], [0, -2]]);
    expect([step({ rotation: 1 }, 'E'), step({ rotation: 1 }, 'N'), step({ rotation: 3 }, 'W')]).toEqual([[2, 0], [0, 4], [-2, 0]]);
    // (Half a cell over too: the copy and the first share a cell there, no bay.)
    expect(step({ bay: [1, 0] }, 'E')).toEqual([4, 0]);
  });

  it('three bays wide, they stand flush as well: every other one half a cell over, and the map opens again', () => {
    for (const bay of [0, 1]) {
      const doc = with_(THREE, bay ? { bay: [1, 0] } : {});
      const after = applyCommand(doc, again(doc, only('copyA'), 'E', 4).command);
      expect(after.setPieces!.map((p) => anchorBays(p)[0] - anchorBays(after.setPieces![0]!)[0])).toEqual([0, 3, 6, 9, 12]);
      const r = loadMap(serializeMap(after));
      expect(r.ok ? [] : r.issues.map((i) => i.message)).toEqual([]);
    }
  });

  it('as many as there is room for, and what is in the way', () => {
    const doc = with_(FOUR, {}, { classicStructure: { ...blank().classicStructure, tiles: [{ id: 'tile_wall', tile: 'core.platform', x: 5, y: 0, z: 0, rotation: 0 }] } });
    const r = again(doc, only('copyA'), 'E', 5);
    expect([r.made, r.stopped]).toEqual([1, expect.stringMatching(/overlaps Platform/)]);
    expect(repeatThingsCommand(applyCommand(doc, r.command), only('copyA'), 'E', 5)).toEqual({ error: expect.stringMatching(/^there is no room for one more: its footprint overlaps the Hall/) });
    expect(repeatThingsCommand(doc, only(), 'E', 5)).toEqual({ error: 'nothing selected' });
    expect(repeatThingsCommand(doc, only('copyA'), 'E', 0)).toEqual({ error: 'how many times? 1 to 24' });
  });

  it('snapped to the ground, each stands on its own, with what is in it', () => {
    let doc: MapDocument = { ...with_(FOUR), terrain: hill() };
    doc = run(doc, { command: ok(seatCommand(doc, 'copyA', { mode: 'snap', at: 'average' })) as EditCommand });
    const at = structureDatum(doc.setPieces![0]!);
    // Inside it, 1.2 m over its floor: a bale and a lamp.
    const [bx, by] = anchorBays(doc.setPieces![0]!);
    const inside = (e: MapEntity): MapEntity => ({ ...e, position: [(bx + 0.5) * 4, at + 1.2, (by + 0.5) * 4] }) as MapEntity;
    const lamp = { ...newScenarioEntities('light:area', [0, 0, 0], 0)[0]!, id: 'lamp' } as MapEntity;
    doc = { ...doc, entities: [inside(prop('bale', 'prop.straw_bale', 0, 0)), inside(lamp)] };
    const after = applyCommand(doc, again(doc, { ...only('copyA'), entities: ['bale', 'lamp'] }, 'E', 2).command);
    const heights = after.setPieces!.map((p) => structureDatum(p));
    expect([heights[1]! - heights[0]!, heights[2]! - heights[1]!].map((v) => Math.round(v * 10) / 10)).toEqual([2, 2]);
    after.entities.forEach((e, i) => expect(e.position[1] - heights[Math.floor(i / 2)]!).toBeCloseTo(1.2, 2));
  });

  it('a row of props follows the ground, as a drag puts them down; one hung in the air stays at its height', () => {
    const doc: MapDocument = { ...blank(), terrain: hill() };
    const bed = settledPropY(doc.terrain!, { model: 'prop.mv_wattle_fence', position: [2, 0, 3], yaw: 0, scale: 1 })!;
    const fence = { ...prop('fence', 'prop.mv_wattle_fence', 2, 3), position: [2, bed, 3] } as MapEntity;
    const sign = { ...prop('sign', 'prop.mv_shop_sign', 2, 5), position: [2, bed + 3, 5] } as MapEntity;
    const row = applyCommand({ ...doc, entities: [fence] }, again({ ...doc, entities: [fence] }, { tiles: [], entities: ['fence'] }, 'E', 6).command).entities as Extract<MapEntity, { kind: 'prop' }>[];
    expect(row).toHaveLength(7);
    row.forEach((e) => expect(e.position[1]).toBeCloseTo(settledPropY(doc.terrain!, e)!, 3));
    expect(row[6]!.position[1] - row[0]!.position[1]).toBeCloseTo((6 * sizeOf('prop.mv_wattle_fence')[0]) / 8, 1);
    const high = applyCommand({ ...doc, entities: [sign] }, again({ ...doc, entities: [sign] }, { tiles: [], entities: ['sign'] }, 'E', 3).command).entities;
    expect(high.map((e) => e.position[1])).toEqual([1, 1, 1, 1].map(() => sign.position[1]));
  });

  it('stops at what a map holds', () => {
    const many = Array.from({ length: 8188 }, (_, i) => prop(`bale_${i}`, 'prop.straw_bale', i, 90));
    const doc: MapDocument = { ...blank(), entities: many };
    const r = again(doc, { tiles: [], entities: ['bale_0', 'bale_1'] }, 'S', 5);
    expect([r.made, r.stopped]).toEqual([2, 'a map holds at most 8,192 things']);
    expect(repeatThingsCommand(applyCommand(doc, r.command), { tiles: [], entities: ['bale_0'] }, 'N', 1)).toEqual({ error: 'there is no room for one more: a map holds at most 8,192 things' });
  });

  it('a kit piece and tiles go by whole cells, props by their own size; a group’s copies are groups', () => {
    const base = blank();
    const tiles = [0, 1].map((x) => ({ id: `tile_${x}${x}`, tile: 'core.platform', x, y: 0, z: 0, rotation: 0 as const }));
    const doc: MapDocument = { ...base, classicStructure: { ...base.classicStructure, tiles } };
    const r = again(doc, { tiles: tiles.map((q) => q.id), entities: [] }, 'E', 2);
    expect(applyCommand(doc, r.command).classicStructure.tiles.map((q) => q.x)).toEqual([0, 1, 2, 3, 4, 5]);

    const props: MapDocument = { ...base, entities: [prop('bale_a', 'prop.straw_bale', 2, 3), prop('bale_b', 'prop.straw_bale', 4, 3)], groups: [{ id: 'group_one', name: 'Bales', members: ['bale_a', 'bale_b'] }] };
    const p = again(props, { tiles: [], entities: ['bale_a', 'bale_b'] }, 'E', 2);
    const row = applyCommand(props, p.command);
    row.entities.forEach((e, i) => expect(e.position[0]).toBeCloseTo((i % 2 ? 4 : 2) + Math.floor(i / 2) * (2 + sizeOf('prop.straw_bale')[0]), 3));
    expect(row.groups!.map((g) => [g.name, g.members.length])).toEqual([['Bales', 2], ['Bales', 2], ['Bales', 2]]);
    expect(new Set(row.groups!.flatMap((g) => g.members)).size).toBe(6);
  });

  it('a prop goes by its size as it is drawn: turned, larger, not solid; what has no size goes by the bay', () => {
    const fence = sizeOf('prop.mv_wattle_fence');
    const far = (e: MapEntity, side: Side): number => {
      const doc: MapDocument = { ...blank(), entities: [e] };
      const [, copy] = applyCommand(doc, again(doc, { tiles: [], entities: [e.id] }, side, 1).command).entities;
      return Math.abs(copy!.position[side === 'E' || side === 'W' ? 0 : 2] - e.position[side === 'E' || side === 'W' ? 0 : 2]);
    };
    const one = (more: Partial<Extract<MapEntity, { kind: 'prop' }>> = {}): MapEntity => ({ ...prop('fence', 'prop.mv_wattle_fence', 2, 3), ...more }) as MapEntity;
    expect(far(one(), 'E')).toBeCloseTo(fence[0], 3);
    expect(far(one({ yaw: Math.PI / 2 }), 'N')).toBeCloseTo(fence[0], 3);
    expect(far(one({ yaw: Math.PI / 2 }), 'E')).toBeCloseTo(fence[2], 3);
    expect(far(one({ scale: 2, solid: false }), 'W')).toBeCloseTo(fence[0] * 2, 3);
    const lamp = { ...newScenarioEntities('light:area', [2, 3, 2], 0)[0]!, id: 'lamp' } as MapEntity;
    expect(far(lamp, 'S')).toBe(4);
  });

  it('a building goes on by itself whatever hangs on its wall; with a garden round it, by the garden', () => {
    const doc = house();
    const id = doc.setPieces![0]!.id;
    const at = (more: MapEntity[]): number => {
      const with_: MapDocument = { ...doc, entities: more };
      const after = applyCommand(with_, again(with_, { tiles: [], entities: more.map((e) => e.id), setPieces: [id] }, 'E', 1).command);
      expect(after.entities).toHaveLength(more.length * 2);
      const step = (anchorBays(after.setPieces![1]!)[0] - anchorBays(after.setPieces![0]!)[0]) * 4;
      after.entities.slice(more.length).forEach((e, i) => expect(e.position[0] - more[i]!.position[0]).toBeCloseTo(step, 3));
      return step;
    };
    // (The house stands from x 0 to 40, half in its last 8 m cell: the next one starts there.)
    expect(at([])).toBe(40);
    expect(at([prop('sign', 'prop.straw_bale', 40.4, 8)])).toBe(40);
    expect(at([prop('left', 'prop.straw_bale', -7, 8), prop('right', 'prop.straw_bale', 47, 8)])).toBe(56);
  });

  it('things that carry others carry their own copies', () => {
    const lift = newScenarioEntities('mover:lift', [2, 0, 2], 0);
    const doc: MapDocument = { ...blank(), entities: lift };
    const after = applyCommand(doc, again(doc, { tiles: [], entities: lift.map((e) => e.id) }, 'N', 1).command);
    const carried = (of: readonly MapEntity[]) => of.flatMap((e) => (e.kind === 'mover' ? e.blocks : []));
    const copies = after.entities.slice(lift.length);
    expect(carried(lift).length).toBeGreaterThan(0);
    expect(carried(copies)).toEqual(carried(lift).map((id) => copies[lift.findIndex((e) => e.id === id)]!.id));
  });
});
