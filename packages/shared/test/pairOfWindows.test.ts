// WINDOW-ON-A-WALL (2026-12-25): a pair of windows at a bay corner spans two bays, one window for the bay on each side.
// Where an inner wall meets it at that corner, the pair was moved off the wall, had no room there and was cut: two halves
// of a window without their frames, and nothing said so (the campus's rectory, 2026-12-24). The wall has room between the
// two windows, so the pair stays where it is, whichever of the two is drawn first (editor/building.ts piersOf). Classroom
// windows and a Shopfront leave a wall no room: refused with a word (windowsRefusal).
import { describe, expect, it } from 'vitest';
import {
  BUILDING_EDGE_STYLES,
  EditHistory,
  POST_LOOKS,
  applyCommand,
  buildMapDecor,
  buildMapGeometry,
  buildingDefinition,
  buildingsOn,
  builtInSetPieces,
  boxBounds,
  deriveBuilding,
  derivationOf,
  designedStructure,
  designerMap,
  expandSetPieces,
  loadMap,
  newMapDocument,
  openingCommand,
  partRuleOf,
  piecesFor,
  pieceAsItStands,
  roomCommand,
  serializeMap,
  setPostsCommand,
  setRoofCommand,
  wallCommand,
  type BuildingData,
  type BuildingEdgeStyle,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PostLook,
  type Side,
  type SurfaceStyle,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Block = Extract<MapEntity, { kind: 'block' }>;
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (): MapDocument => {
  const d = newMapDocument('Pair of windows');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};

/** Which way the wall with the windows runs: along x (they are drawn first as they are), or along z. */
const WAYS = ['along x', 'along z'] as const;
type Way = (typeof WAYS)[number];
const bay = (way: Way, x: number, y: number): [number, number] => (way === 'along x' ? [x, y] : [y, x]);
const side = (way: Way, s: 'S' | 'N' | 'E'): Side => (way === 'along x' ? s : ({ S: 'W', N: 'E', E: 'N' } as const)[s]);
/** The wall the windows go in: the hall's long outer wall, or one inside that parts it into two halls. */
const WALLS = ['an outer wall', 'an inner wall'] as const;
type Where = (typeof WALLS)[number];

/** A hall of 4 × 2 bays, with a wall along its middle for windows in an inner one. */
const hall = (way: Way, where: Where = 'an outer wall'): MapDocument => {
  const [x1, y1] = bay(way, 3, 1);
  const doc = run(blank(), roomCommand(blank(), { x0: 0, y0: 0, x1, y1 }, 0));
  return where === 'an outer wall' ? doc : run(doc, wallCommand(doc, [0, 1, 2, 3].map((x) => ({ bay: bay(way, x, 0), side: side(way, 'N') })), 0));
};
/** Windows (or any opening) on the corner between the hall's two middle bays. */
const open = (doc: MapDocument, way: Way, style: BuildingEdgeStyle, where: Where = 'an outer wall') => openingCommand(doc, { bay: bay(way, 1, 0), side: side(way, where === 'an outer wall' ? 'S' : 'N') }, 0, style, true);
/** The inner wall that meets that corner: on both sides of an inner wall. */
const across = (doc: MapDocument, way: Way, where: Where = 'an outer wall') => wallCommand(doc, (where === 'an outer wall' ? [0] : [0, 1]).map((y) => ({ bay: bay(way, 1, y), side: side(way, 'E') })), 0);
/** Both of them, in either order. */
const both = (way: Way, style: BuildingEdgeStyle, first: 'the wall' | 'the windows', where: Where = 'an outer wall'): MapDocument => {
  const doc = hall(way, where);
  if (first === 'the wall') {
    const walled = run(doc, across(doc, way, where));
    return run(walled, open(walled, way, style, where));
  }
  const opened = run(doc, open(doc, way, style, where));
  return run(opened, across(opened, way, where));
};
const blocks = (doc: MapDocument): Block[] => expandSetPieces(doc, lib).map.entities.filter((e): e is Block => e.kind === 'block');
const isOpened = (e: Block): boolean => !!e.doorways?.length;
/** Every box of the wall with the windows, solid and drawn, as the game builds it. */
const boxesOf = (doc: MapDocument): string[] => {
  const { map } = expandSetPieces(doc, lib);
  const ids = new Set(map.entities.filter((e) => e.kind === 'block' && isOpened(e)).map((e) => e.id));
  return [...buildMapGeometry(map), ...buildMapDecor(map)]
    .filter((b) => ids.has(b.sourceId ?? ''))
    .map((b) => [b.kind, ...Object.values(boxBounds(b)).flatMap((v) => (Array.isArray(v) ? v.map((n: number) => (n + 0).toFixed(3)) : []))].join(' '))
    .sort();
};
const only = (doc: MapDocument) => buildingsOn(doc)[0]!;

describe('Twin windows where an inner wall meets the corner they stand on', () => {
  for (const way of WAYS)
    for (const where of WALLS)
      it.each(['windows', 'windows_sash'] as const)(`${way}, in ${where}: %s stand as they do with no wall there, whichever is drawn first`, (style) => {
        const free = hall(way, where);
        const alone = boxesOf(run(free, open(free, way, style, where)));
        // (Two windows: the wall's pieces round them and each one's frame.)
        expect(alone.length).toBeGreaterThanOrEqual(15);
        for (const first of ['the wall', 'the windows'] as const) {
          const doc = both(way, style, first, where);
          expect(boxesOf(doc), `${first} first`).toEqual(alone);
          // The inner wall is there, up to the face of the wall it meets (0.5 m thick; an inner one stands on its line)
          // and not into it: its end never shows on the other side.
          const [u, v] = way === 'along x' ? ([0, 2] as const) : ([2, 0] as const);
          const ends = blocks(doc)
            .filter((e) => e.size[1] === 3.5 && e.size[u] === 0.5 && e.position[u] === 4)
            .flatMap((e) => [e.position[v] - e.size[v] / 2, e.position[v] + e.size[v] / 2])
            .sort((p, q) => p - q);
          expect(ends).toHaveLength(where === 'an outer wall' ? 2 : 4);
          expect(where === 'an outer wall' ? [ends[0]] : ends.slice(1, 3)).toEqual(where === 'an outer wall' ? [-3.5] : [-0.25, 0.25]);
        }
      });

  it('so with every look of posts, and none', () => {
    for (const way of WAYS)
      for (const look of ['none', ...POST_LOOKS] as (PostLook | 'none')[]) {
        const set = (doc: MapDocument) => run(doc, setPostsCommand(doc, doc.setPieces![0]!.id, look));
        const free = hall(way);
        for (const style of ['windows', 'windows_sash'] as const) expect(boxesOf(set(both(way, style, 'the wall'))), `${way}, ${style}, posts ${look}`).toEqual(boxesOf(set(run(free, open(free, way, style)))));
      }
  });

  it('every other opening there stands as it did', () => {
    for (const way of WAYS)
      for (const where of WALLS)
        for (const style of BUILDING_EDGE_STYLES) {
          if (style === 'open' || style === 'windows' || style === 'windows_sash') continue;
          const { building } = only(both(way, 'windows', 'the wall', where)).def;
          const [storey] = building.storeys as [BuildingData['storeys'][number]];
          const [key] = Object.entries(storey.edges!).find(([, e]) => typeof e === 'object' && e.style === 'windows')!;
          const b: BuildingData = { ...building, storeys: [{ ...storey, edges: { ...storey.edges, [key]: { style, anchor: 'corner' } } }] };
          expect(deriveBuilding(b).parts, `${style}, ${way}, in ${where}`).toEqual(deriveBuilding(b, undefined, 1).parts);
        }
  });
});

describe('windows that leave a wall no room between them', () => {
  const NAMES = { windows_school: 'Classroom windows', shopfront: 'Shopfront' } as const;
  for (const [style, name] of Object.entries(NAMES) as [keyof typeof NAMES, string][]) {
    const word = { error: `An inner wall would cut the ${name} in two here: Twin windows leave room for it between them` };
    it(`${name}: refused with a word where a wall meets their middle, and so is such a wall`, () => {
      for (const way of WAYS)
        for (const where of WALLS) {
          const free = hall(way, where);
          const walled = run(free, across(free, way, where));
          expect(open(walled, way, style, where), `${way}, ${where}: the wall first`).toEqual(word);
          const opened = run(free, open(free, way, style, where));
          expect(across(opened, way, where), `${way}, ${where}: the windows first`).toEqual(word);
          // Twin windows made these on the wall's card: the same word.
          expect(open(both(way, 'windows', 'the wall', where), way, style, where)).toEqual(word);
        }
    });
  }

  it('a wall beside them, or meeting the end of theirs, goes up', () => {
    for (const way of WAYS)
      for (const style of ['windows_school', 'shopfront'] as const) {
        const free = hall(way);
        const opened = run(free, open(free, way, style));
        // (A post comes at the end of theirs: the windows themselves stand as they did.)
        const frames = (doc: MapDocument) => boxesOf(doc).filter((b) => b.startsWith('trim'));
        const alone = frames(opened);
        expect(alone.length).toBeGreaterThan(8);
        for (const x of [0, 2]) expect(frames(run(opened, wallCommand(opened, [{ bay: bay(way, x, 0), side: side(way, 'E') }], 0)))).toEqual(alone);
      }
  });

  it('two houses joined, the wall of one meeting the middle of the other’s: refused, whichever has them; Twin windows are whole', () => {
    // Two halls 8 m wide side by side, 16 m long: the windows in the west one's east wall, the wall across the east one.
    const west = hall('along z');
    const east = (doc: MapDocument, walled: boolean) => {
      const two = run(doc, roomCommand(doc, { x0: 6, y0: 0, x1: 7, y1: 3 }, 0));
      const drawn = walled ? run(two, wallCommand(two, [6, 7].map((x) => ({ bay: [x, 1] as [number, number], side: 'N' as const })), 0)) : two;
      return { ...drawn, setPieces: drawn.setPieces!.map((p, i) => (i ? { ...p, x: p.x - 2 } : p)) };
    };
    /** Both, and a room against the south ends of them joins them. */
    const joined = (style: BuildingEdgeStyle, walled: boolean, turned: boolean) => {
      const doc = east(run(west, openingCommand(west, { bay: [1, 1], side: 'E' }, 0, style, true)), walled);
      const map = turned ? { ...doc, setPieces: [...doc.setPieces!].reverse() } : doc;
      expect(buildingsOn(map)).toHaveLength(2);
      return { map, room: roomCommand(map, { x0: 1, y0: -1, x1: 2, y1: -1 }, 0) };
    };
    for (const turned of [false, true]) {
      for (const style of ['windows_school', 'shopfront'] as const) {
        expect(joined(style, true, turned).room, `${style}, ${turned ? 'the other' : 'their'} house first`).toEqual({ error: `An inner wall would cut the ${NAMES[style]} in two here: Twin windows leave room for it between them` });
        const { map, room } = joined(style, false, turned);
        expect(buildingsOn(run(map, room))).toHaveLength(1);
      }
      const { map, room } = joined('windows', true, turned);
      const after = run(map, room);
      expect(buildingsOn(after)).toHaveLength(1);
      expect(blocks(after).filter(isOpened).map((e) => [e.position, e.size, e.doorways![0]!.at])).toEqual([[[4, 0, 4], [0.5, 3.5, 8], 0]]);
    }
  });

  it('a house that has them cut from before can still be edited', () => {
    const free = hall('along x');
    const doc = run(free, across(free, 'along x'));
    const def = doc.setPieceDefs![0]!;
    const storey = def.building!.storeys[0]!;
    const building: BuildingData = { ...def.building!, storeys: [{ ...storey, edges: { ...storey.edges, '1,0:S': { style: 'windows_school', anchor: 'corner' } } }] };
    const old = { ...doc, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building, undefined, 1).parts }] };
    const after = run(old, openingCommand(old, { bay: [0, 0], side: 'W' }, 0, 'door'));
    expect(blocks(after).filter(isOpened).map((e) => e.doorways![0]!.style).sort()).toEqual(['door', 'windows_school']);
    // (A second one like it is refused: where a wall meets it, and only there.)
    expect(openingCommand(after, { bay: [1, 1], side: 'N' }, 0, 'windows_school', true)).toHaveProperty('command');
    const walled = run(after, wallCommand(after, [{ bay: [1, 1], side: 'E' }], 0));
    expect(openingCommand(walled, { bay: [1, 1], side: 'N' }, 0, 'windows_school', true)).toMatchObject({ error: expect.stringContaining('Classroom windows') });
  });
});

describe('a house saved before, its pair of windows cut in two', () => {
  const load = (text: string): MapDocument => {
    const r = loadMap(text, undefined, { forEditing: true });
    if (!r.ok) throw new Error(JSON.stringify(r.issues));
    return r.map;
  };
  const RED: SurfaceStyle = { material: 'core.pbr_brick_red', tint: '#101010' };
  const BLUE: SurfaceStyle = { material: 'core.pbr_brick_red', tint: '#202020' };
  type Dress = { half?: SurfaceStyle; rest?: SurfaceStyle; hideHalf?: boolean; hideRest?: boolean };
  /** The hall as it was stored then (`age`: by the rules of which day), its cut wall dressed: the half with the windows, the rest of it. */
  const saved = (dress: Dress = {}, on: 'the building' | 'the copy' = 'the building', age: 1 | 2 = 1, roof: BuildingData['roof'] = 'flat', style: BuildingEdgeStyle = 'windows_sash'): MapDocument => {
    const flat = both('along x', 'windows', 'the wall');
    const doc = roof === 'flat' ? flat : run(flat, setRoofCommand(flat, flat.setPieces![0]!.id, roof));
    // (The style in the file: the tool would refuse some today.)
    const drawn = doc.setPieceDefs![0]!;
    const [storey] = drawn.building!.storeys as [BuildingData['storeys'][number]];
    const def = { ...drawn, building: { ...drawn.building!, storeys: [{ ...storey, edges: { ...storey.edges, '1,0:S': { style, anchor: 'corner' as const } } }] } };
    const plain = deriveBuilding(def.building!, undefined, age);
    const half = plain.parts.findIndex((q) => q.kind === 'block' && q.doorways?.length);
    const [site] = plain.addresses[half]![0]!.split('#');
    const rest = plain.addresses.findIndex(([a], i) => i !== half && a!.split('#')[0] === site);
    expect([half, rest].map((i) => plain.addresses[i]![0])).toEqual([`${site}#1`, site]);
    const paint = [...(dress.half ? [[half, dress.half] as const] : []), ...(dress.rest ? [[rest, dress.rest] as const] : [])];
    const hide = [...(dress.hideHalf ? [half] : []), ...(dress.hideRest ? [rest] : [])];
    if (on === 'the copy') return { ...doc, setPieceDefs: [{ ...def, parts: plain.parts }], setPieces: [{ ...doc.setPieces![0]!, overrides: { ...(paint.length ? { paint: Object.fromEntries(paint) } : {}), ...(hide.length ? { hide } : {}) } }] };
    const building = { ...def.building!, ...(paint.length ? { paint: Object.fromEntries(paint.map(([i, s]) => [plain.addresses[i]![0]!, s])) } : {}), ...(hide.length ? { hide: hide.map((i) => plain.addresses[i]![0]!) } : {}) };
    return { ...doc, setPieceDefs: [{ ...def, building, parts: deriveBuilding(building, undefined, age).parts }] };
  };
  const door = (doc: MapDocument) => openingCommand(doc, { bay: [3, 1], side: 'N' }, 0, 'door');
  const mm = (n: number): number => Math.round(n * 1000) / 1000 + 0;
  /** The blocks of the long south wall's middle two bays: from where to where, whether the windows are in it, and its colour. */
  const wall = (doc: MapDocument, dx = 0): [number, number, boolean, string | null][] =>
    blocks(doc)
      .filter((e) => e.size[1] === 3.5 && e.position[2] === -3.75 && e.size[0] > 0.7 && e.position[0] - dx > 0 && e.position[0] - dx < 8)
      .map((e): [number, number, boolean, string | null] => [mm(e.position[0] - dx - e.size[0] / 2), mm(e.position[0] - dx + e.size[0] / 2), isOpened(e), e.material === RED.material ? (e.tint ?? null) : null])
      .sort((p, q) => p[0] - q[0]);

  it.each([
    [1, 'flat'],
    [1, 'gable'],
    [2, 'gable'],
    [2, 'lean_to'],
  ] as const)('stored by the rules of %s, its roof %s: it opens, is drawn and is saved again as it is; the next edit mends it, and undone it is as it was', (age, roof) => {
    for (const style of ['windows', 'windows_sash'] as const) {
      const doc = load(serializeMap(saved({}, 'the building', age, roof, style)));
      const text = serializeMap(doc);
      expect(serializeMap(load(text))).toBe(text);
      const b = only(doc);
      const was = deriveBuilding(b.def.building, undefined, age);
      expect(b.def.parts).toEqual(was.parts);
      expect(was.parts).not.toEqual(deriveBuilding(b.def.building).parts);
      expect(derivationOf(b.def)!.addresses).toEqual(was.addresses);
      was.parts.forEach((_, i) => expect([i, partRuleOf(doc, `sp_${b.placement.id}_${i}`)]).toMatchObject([i, { rule: was.rules[i], stale: false }]));
      expect(wall(doc).map((w) => w[2])).toEqual([false, true]);
      const h = new EditHistory(doc);
      h.execute('Door', ok(door(doc)).command);
      expect(wall(h.doc)).toEqual([[0, 8, true, null]]);
      h.undo();
      expect(h.doc).toEqual(doc);
      expect(serializeMap(h.doc)).toBe(text);
    }
  });

  for (const on of ['the building', 'the copy'] as const)
    it.each<[string, Dress, string | null | 'gone']>([
      ['the half with the windows red, the rest blue: red', { half: RED, rest: BLUE }, RED.tint!],
      ['only the half with the windows painted: that', { half: RED }, RED.tint!],
      ['only the rest painted: that', { rest: BLUE }, BLUE.tint!],
      ['the rest left out by hand: the wall is there', { hideRest: true }, null],
      ['the half with the windows left out: the wall is there', { hideHalf: true, rest: BLUE }, BLUE.tint!],
      ['both left out: it stays left out', { hideHalf: true, hideRest: true }, 'gone'],
    ])(`dressed by hand (held by ${on}), %s after the next edit`, (_, dress, expected) => {
      const doc = saved(dress, on);
      // (Until then each half is as it was dressed.)
      const halves = [...(dress.hideRest ? [] : [dress.rest?.tint ?? null]), ...(dress.hideHalf ? [] : [dress.half?.tint ?? null])];
      expect(wall(doc).map((w) => w[3])).toEqual(halves);
      const after = run(doc, door(doc));
      expect(wall(after)).toEqual(expected === 'gone' ? [] : [[0, 8, true, expected]]);
      const { building } = only(after).def;
      const site = Object.keys(building.storeys[0]!.edges!).find((k) => k === '1,0:S')! && '0:wall:h1,0';
      expect(building.paint).toEqual(expected && expected !== 'gone' ? { [site]: { material: RED.material, tint: expected } } : undefined);
      if (expected !== 'gone') expect(building.hide).toBeUndefined();
      // The Structure Designer opens it so, and what is saved from there is so on the map.
      const start = designerMap(only(doc).def, { map: doc });
      const whole = (d: MapDocument) => blocks(d).filter(isOpened).map((e) => [e.size[0], e.material === RED.material ? e.tint : null]);
      expect(whole(start.doc)).toEqual(expected === 'gone' ? [] : [[8, expected]]);
      const { def } = only(doc);
      const again = { ...doc, setPieces: [{ ...doc.setPieces![0]!, overrides: undefined }], setPieceDefs: [buildingDefinition(def.id, def.displayName, designedStructure(start.doc)!.building)] };
      expect(wall(again)).toEqual(wall(after));
    });

  it('two linked copies side by side: the halves wear their colours on both, before the edit and after', () => {
    const one = saved({ half: RED, rest: BLUE });
    const doc = { ...one, setPieces: [one.setPieces![0]!, { ...one.setPieces![0]!, id: 'copyB', x: one.setPieces![0]!.x + 2 }] };
    const pieces = piecesFor(doc, lib);
    // (The second leaves its west wall to the first: its parts are counted anew.)
    expect(doc.setPieces.map((p) => pieceAsItStands(doc, pieces, p) !== pieces.get(p.piece))).toEqual([false, true]);
    expect(wall(doc).map((w) => w[3])).toEqual([BLUE.tint, RED.tint]);
    expect(wall(doc, 16)).toEqual(wall(doc));
    const after = run(doc, door(doc));
    expect(wall(after)).toEqual([[0, 8, true, RED.tint]]);
    expect(wall(after, 16)).toEqual(wall(after));
  });

  it('a room joined on, and the house joined to another one, whichever stood there first: its wall is whole, in its colour', () => {
    const doc = saved({ half: RED, rest: BLUE });
    const larger = run(doc, roomCommand(doc, { x0: 4, y0: 0, x1: 4, y1: 1 }, 0));
    // (The first of the houses a room touches takes the others in: another one 4 m east of ours, before it on the list.)
    const other = run(blank(), roomCommand(blank(), { x0: 5, y0: 0, x1: 6, y1: 1 }, 0));
    const first = { ...other.setPieceDefs![0]!, id: 'local.first' };
    const both: MapDocument = { ...doc, setPieceDefs: [first, ...doc.setPieceDefs!], setPieces: [{ ...other.setPieces![0]!, id: 'first', piece: first.id }, ...doc.setPieces!] };
    expect(wall(both).map((w) => w[3])).toEqual([BLUE.tint, RED.tint]);
    const taken = run(both, roomCommand(both, { x0: 4, y0: 0, x1: 4, y1: 1 }, 0));
    expect(taken.setPieces!.map((p) => p.id)).toEqual(['first']);
    // (And the other way round: ours first, the other taken in.)
    const turned: MapDocument = { ...both, setPieces: [...both.setPieces!].reverse() };
    const takes = run(turned, roomCommand(turned, { x0: 4, y0: 0, x1: 4, y1: 1 }, 0));
    expect(takes.setPieces!.map((p) => p.id)).toEqual([doc.setPieces![0]!.id]);
    for (const after of [larger, taken, takes]) {
      expect(buildingsOn(after)).toHaveLength(1);
      expect(wall(after)).toEqual([[0, 8, true, RED.tint]]);
      expect(Object.values(only(after).def.building.paint!)).toEqual([RED]);
    }
  });

  it('windows that stay cut keep the colours of both their halves', () => {
    // (Classroom windows, on a hall whose gable is older than its ends were closed: the next edit mends that only.)
    for (const on of ['the building', 'the copy'] as const) {
      const doc = saved({ half: RED, rest: BLUE }, on, 2, 'gable', 'windows_school');
      const was = wall(doc);
      expect(was.map((w) => w.slice(2))).toEqual([[false, BLUE.tint], [true, RED.tint]]);
      const after = run(doc, door(doc));
      const { def } = only(after);
      expect(def.parts).toEqual(deriveBuilding(def.building).parts);
      expect(wall(after)).toEqual(was);
    }
  });
});
