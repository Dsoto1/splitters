// The Build tools at a mirrored building (docs/MAPMAKER_BUILD_TOOL.md, "A mirrored building"): none of them works on one,
// so each says that it is mirrored and the two ways out. Until 2026-12-22 most of them blamed its footprint ("pick a free
// spot, or move the Building"), Erase found no building there, and a wall, window or post pointed at from outside was
// built loose in front of its wall.
import { describe, expect, it } from 'vitest';
import {
  TilePlacement,
  applyCommand,
  buildingsToJoin,
  builtInSetPieces,
  ceilingCommand,
  deckCommand,
  designerMap,
  edgeAt,
  edgeStyleAt,
  eraseCommand,
  gridEdgeOf,
  holeCommand,
  isBuilding,
  mapBayAt,
  mirrorSetPieceCommand,
  newMapDocument,
  openingCommand,
  parseBay,
  placePoint,
  placeSide,
  postCommand,
  roomCommand,
  stairCommand,
  stepsCommand,
  wallCommand,
  type EditCommand,
  type MapDocument,
  type MapEdge,
  type Rotation,
  type Side,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Bay = [number, number];
type Said = { command: EditCommand } | { error: string };
const WORDS = 'the Building is mirrored, and no Build tool works on a mirrored building: select it and press M to turn it back';
const run = (doc: MapDocument, r: Said | EditCommand): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, 'command' in r ? r.command : r);
};
const said = (r: Said): string => ('error' in r ? r.error : 'built');
const rect = (x0: number, y0: number, x1 = x0, y1 = y0) => ({ x0, y0, x1, y1 });
const blank = (): MapDocument => {
  const d = newMapDocument('Mirrored');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] } };
};
/** A house of 4 × 3 bays from bay (x, x) with a window in its west wall and an inner wall, turned and mirrored; `linked`: another copy stands far off. */
const house = (x: number, rotation: Rotation = 0, linked = false): MapDocument => {
  let d = run(blank(), roomCommand(blank(), rect(x, x, x + 3, x + 2), 0, 'room', lib));
  d = run(d, openingCommand(d, { bay: [x, x + 1], side: 'W' }, 0, 'window', false, lib));
  d = run(d, wallCommand(d, [{ bay: [x + 1, x], side: 'E' }], 0, 'wall', lib));
  const p = { ...d.setPieces![0]!, rotation };
  d = { ...d, setPieces: linked ? [p, { ...p, id: 'other', x: p.x + 20 }] : [p] };
  return run(d, mirrorSetPieceCommand(d, p.id) as EditCommand);
};
/** Where the first building's bays stand on the map, as its parts are placed. */
const bays = (d: MapDocument): Bay[] => {
  const p = d.setPieces![0]!;
  const def = d.setPieceDefs!.find((x) => x.id === p.piece)!;
  if (!isBuilding(def)) throw new Error('no building');
  return def.building.storeys[0]!.bays.map((k) => {
    const [x, y] = parseBay(k);
    const at = placePoint(p, def, [x * 4 - 2, 0, y * 4 - 2]);
    return mapBayAt(at[0], at[2]);
  });
};
const has = (list: Bay[], [x, y]: Bay) => list.some((b) => b[0] === x && b[1] === y);

/** Every tool at a bay of the house (`i`) by its south wall, and at the bay outside that wall (`o`). */
const TOOLS: [string, (d: MapDocument, i: Bay, o: Bay) => Said][] = [
  ['Room over a part of it', (d, i) => roomCommand(d, rect(...i), 0, 'room', lib)],
  ['Room over its wall', (d, i, o) => roomCommand(d, rect(...o, ...i), 0, 'room', lib)],
  ['Floor', (d, i) => roomCommand(d, rect(...i), 0, 'floor', lib)],
  ['Wall inside', (d, i) => wallCommand(d, [{ bay: i, side: 'N' }], 0, 'wall', lib)],
  ['Wall on its wall', (d, i) => wallCommand(d, [{ bay: i, side: 'S' }], 0, 'wall', lib)],
  ['Wall on its wall from outside', (d, _i, o) => wallCommand(d, [{ bay: o, side: 'N' }], 0, 'wall', lib)],
  ['Window', (d, i) => openingCommand(d, { bay: i, side: 'S' }, 0, 'window', false, lib)],
  ['Window from outside', (d, _i, o) => openingCommand(d, { bay: o, side: 'N' }, 0, 'window', false, lib)],
  ['Door on a bay corner from outside', (d, _i, o) => openingCommand(d, { bay: o, side: 'N' }, 0, 'door', true, lib)],
  ['Leave open', (d, i) => openingCommand(d, { bay: i, side: 'S' }, 0, 'open', false, lib)],
  ['Ceiling', (d, i) => ceilingCommand(d, rect(...i), 0, 'ceiling', lib)],
  ['Roof', (d, i) => ceilingCommand(d, rect(...i), 0, 'roof', lib)],
  ['Stair', (d, i) => stairCommand(d, ...i, 0, 'straight', undefined, lib)],
  ['Deck', (d, i) => deckCommand(d, rect(...i), 0, 1.5, lib)],
  ['Steps', (d, i) => stepsCommand(d, ...i, 0, 'N', 1.5, 0, lib)],
  ['Floor hole', (d, i) => holeCommand(d, i[0] * 2 - 1, i[1] * 2 - 1, 0, lib)],
  ['Post', (d, i) => postCommand(d, ...i, 0, 'square', lib, { bay: i })],
  ['Post on its wall from outside', (d, i, o) => postCommand(d, ...i, 0, 'square', lib, { bay: o })],
  ['Post taken out', (d, i) => postCommand(d, ...i, 0, 'none', lib)],
  ...(['bay', 'stair', 'deck', 'hole', 'floor', 'ceiling'] as const).map((kind): [string, (d: MapDocument, i: Bay) => Said] => [`Erase ${kind}`, (d, i) => eraseCommand(d, { kind, bay: i }, 0, lib)]),
  ['Erase wall', (d, i) => eraseCommand(d, { kind: 'edge', edge: { bay: i, side: 'S' } }, 0, lib)],
  ['Erase wall from outside', (d, _i, o) => eraseCommand(d, { kind: 'edge', edge: { bay: o, side: 'N' } }, 0, lib)],
  ['Erase post', (d, i) => eraseCommand(d, { kind: 'post', corner: i }, 0, lib)],
];

describe('the Build tools at a mirrored building', () => {
  const HOUSES: [string, MapDocument][] = [
    ['a drawn one', house(2)],
    ['a linked copy', house(2, 0, true)],
    ['one a bay off the 8 m cells', house(1)],
    ...([1, 2, 3] as const).map((r): [string, MapDocument] => [`one turned ${r * 90}°`, house(2, r)]),
  ];
  describe.each(HOUSES)('%s', (_what, d) => {
    const all = bays(d);
    const i = all.find(([x, y]) => !has(all, [x, y - 1]) && has(all, [x + 1, y]) && has(all, [x, y + 1]))!;
    it.each(TOOLS)('%s says that it is mirrored, and the ways out', (_tool, at) => {
      expect(said(at(d, i, [i[0], i[1] - 1]))).toBe(`${WORDS}, or Open in designer`);
    });

    it('what stands on its bay edges is known, as drawn (the pointer on its wall is on that wall)', () => {
      const p = d.setPieces![0]!;
      const def = d.setPieceDefs!.find((x) => x.id === p.piece)!;
      if (!isBuilding(def)) throw new Error('no building');
      const st = def.building.storeys[0]!;
      const styles = st.bays.flatMap((k, n) =>
        (['N', 'E', 'S', 'W'] as Side[]).map((side) => {
          const now = edgeAt(st, new Set(st.bays), gridEdgeOf(...parseBay(k), side)).style;
          const edge: MapEdge = { bay: all[n]!, side: placeSide(p, side) };
          expect(edgeStyleAt(d, edge, 0, lib), `${k} ${side}`).toBe(now === 'none' ? null : now);
          return now;
        }),
      );
      expect(new Set(styles)).toEqual(new Set(['wall', 'window', 'none']));
    });
  });

  it('a room beside it is a building of its own where its bays are free, and says that it is mirrored where they aren’t', () => {
    const d = house(2);
    const next = rect(6, 2, 7, 4);
    const after = run(d, roomCommand(d, next, 0, 'room', lib));
    expect([after.setPieces![0], after.setPieceDefs![0], after.setPieces!.length]).toEqual([d.setPieces![0], d.setPieceDefs![0], 2]);
    // (What the Room card names: it stands next to one it doesn't join.)
    expect(buildingsToJoin(d, [[6, 2]], 0, lib)).toEqual([]);
    expect(buildingsToJoin(d, [[6, 2]], 0, lib, new Set(), undefined, true).map((j) => j.b.placement.id)).toEqual([d.setPieces![0]!.id]);
    // A bay off the cells it holds half of the cell beside it, and leaves the other half (HALF-CELL-FLUSH); not a bay of its own.
    const off = house(1);
    expect(said(roomCommand(off, rect(5, 1, 6, 3), 0, 'room', lib))).toBe('built');
    expect(said(roomCommand(off, rect(6, 1, 7, 3), 0, 'room', lib))).toBe('built');
    expect(said(roomCommand(off, rect(4, 1, 6, 3), 0, 'room', lib))).toBe(`${WORDS}, or Open in designer`);
  });

  it('what else is in the way keeps its own reason', () => {
    const d = house(2);
    const tile = TilePlacement.parse({ id: 'room_east', tile: 'core.room', x: 3, y: 1, z: 0, rotation: 0 });
    const full = { ...d, classicStructure: { ...d.classicStructure, tiles: [tile] } };
    expect(said(roomCommand(full, rect(6, 2, 7, 3), 0, 'room', lib))).toBe('its footprint overlaps Room on Ground: pick a free spot, or move or delete the Room first');
  });

  it('the building next to it takes its own openings, from either side of the wall between them', () => {
    const d = run(house(2), roomCommand(house(2), rect(6, 2, 7, 4), 0, 'room', lib));
    for (const edge of [{ bay: [6, 3], side: 'W' }, { bay: [5, 3], side: 'E' }] as MapEdge[]) {
      const after = run(d, openingCommand(d, edge, 0, 'window', false, lib));
      expect(edgeStyleAt(after, { bay: [6, 3], side: 'W' }, 0, lib)).toBe('window');
      expect([after.setPieces, after.setPieceDefs![0]]).toEqual([d.setPieces, d.setPieceDefs![0]]);
    }
  });

  it('in the Structure Designer nothing goes up beside, on or away from a mirrored structure: M turns it back', () => {
    const start = designerMap(house(2).setPieceDefs![0] as Parameters<typeof designerMap>[0]).doc;
    const id = start.setPieces![0]!.id;
    const d = run(start, mirrorSetPieceCommand(start, id) as EditCommand);
    const [x, y] = [Math.max(...bays(d).map((b) => b[0])), Math.min(...bays(d).map((b) => b[1]))];
    const parts = (on: MapDocument): Said[] => [
      roomCommand(on, rect(x + 1, y, x + 2, y + 2), 0, 'room', lib),
      roomCommand(on, rect(x + 7, y, x + 8, y), 0, 'room', lib),
      roomCommand(on, rect(x, y), 1, 'room', lib),
      wallCommand(on, [{ bay: [x + 7, y], side: 'N' }], 0, 'wall', lib),
      openingCommand(on, { bay: [x, y], side: 'S' }, 0, 'window', false, lib),
    ];
    expect(parts(d).map(said)).toEqual(Array(5).fill(WORDS));
    const back = run(d, mirrorSetPieceCommand(d, id) as EditCommand);
    expect(back).toEqual(start);
    expect(parts(back).map(said)).toEqual(Array(5).fill('built'));
  });
});
