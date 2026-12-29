// Paint on a building's roofs, and what is left out there, when a room is drawn against the building (editor/buildTool.ts
// roofsKept). A part there is held by its number along the whole roof: a flat one's parapet is counted run by run round
// the outline (`0:parapet:0#3`), a sloped one's parts from the south-west bay of the rectangle it stands on
// (`0:roof:0,0#8`). With another room the numbers are other parts: the north side's colour stood on the east side, and a
// gable lost its slopes' colours as the room came to its west.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  boxBounds,
  buildingsOn,
  builtInSetPieces,
  derivationOf,
  dressBuildingCommand,
  EditHistory,
  eraseCommand,
  expandSetPieces,
  loadMap,
  moveCommand,
  newMapDocument,
  openingCommand,
  pieceAsItStands,
  piecesFor,
  roomCommand,
  serializeMap,
  setRoofCommand,
  type BuildingData,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type Rotation,
  type SurfaceStyle,
} from '../src/index.ts';

const lib = builtInSetPieces();
type Block = Extract<MapEntity, { kind: 'block' }>;
type Rect = readonly [x0: number, y0: number, x1: number, y1: number, level?: number];
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const run = (doc: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => applyCommand(doc, ok(r).command);
const blank = (): MapDocument => {
  const d = newMapDocument('Roofs');
  return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
};
const room = (doc: MapDocument, [x0, y0, x1, y1, level = 0]: Rect): MapDocument => run(doc, roomCommand(doc, { x0, y0, x1, y1 }, level));
/** A room drawn, looked at from every side: saved and opened again it is the same, and undo gives the map back. */
const drawOn = (doc: MapDocument, rect: Rect): MapDocument => {
  const h = new EditHistory(doc);
  const [x0, y0, x1, y1, level = 0] = rect;
  h.execute('Room', ok(roomCommand(doc, { x0, y0, x1, y1 }, level)).command);
  const after = h.doc;
  const opened = loadMap(serializeMap(after), undefined, { forEditing: true, openWithErrors: true });
  expect(opened.ok && opened.map).toEqual(after);
  h.undo();
  expect(h.doc).toEqual(doc);
  expect(serializeMap(h.doc)).toBe(serializeMap(doc));
  return after;
};

/** The blocks of the roofs on the map: what each is, whose, and its number there. */
const roofs = (doc: MapDocument): { e: Block; rule: string; id: string; n: number }[] => {
  const x = expandSetPieces(doc, lib);
  return x.map.entities.flatMap((e) => {
    const id = x.partOf.get(e.id);
    if (e.kind !== 'block' || !id) return [];
    const n = Number(e.id.slice(e.id.lastIndexOf('_') + 1));
    const rule = derivationOf(pieceAsItStands(doc, piecesFor(doc, lib), doc.setPieces!.find((p) => p.id === id)!)!)!.rules[n]!;
    return rule === 'parapet' || rule === 'roof' ? [{ e, rule, id, n }] : [];
  });
};
const COLOURS = ['red', 'green', 'blue', 'yellow', 'pink', 'brown', 'grey', 'white'];
const style = (i: number): SurfaceStyle => ({ material: 'core.pbr_brick_red', tint: `#${(0x100000 + i).toString(16)}` });
/** Which colour a block has (its number for the ones that have no name); '–': none by hand. */
const colour = (e: Block): string => (e.material === style(0).material && e.tint ? (COLOURS[parseInt(e.tint.slice(1), 16) - 0x100000] ?? `${parseInt(e.tint.slice(1), 16) - 0x100000}`) : '–');
/** Paint put on by hand (held with the building, by address) or kept as it was ("Keep current look": on the copy, by number). */
const HOW = ['by hand', 'by number'] as const;
const painted = (doc: MapDocument, how: (typeof HOW)[number], of: (q: { e: Block; rule: string; id: string }) => number | null): MapDocument => {
  const on = roofs(doc).flatMap((q) => {
    const i = of(q);
    return i === null ? [] : [{ ...q, style: style(i) }];
  });
  if (how === 'by number') return { ...doc, setPieces: doc.setPieces!.map((p) => ({ ...p, overrides: { paint: Object.fromEntries(on.filter((q) => q.id === p.id).map((q) => [q.n, q.style])) } })) };
  return buildingsOn(doc).reduce((d, b) => {
    const { addresses } = derivationOf(b.def)!;
    const paint = on.filter((q) => q.id === b.placement.id).map((q) => ({ at: addresses[q.n]!, style: q.style }));
    return paint.length ? run(d, dressBuildingCommand(d, b.placement.id, { paint })) : d;
  }, doc);
};

describe('a flat roof’s parapet', () => {
  /** A run of it in words: the side of the bays it stands on ("N2": north of row 2, "E3": east of column 3), from which bay to which, on which level. */
  const words = (e: Block): string => {
    const [w, , d] = e.size;
    const [x, y, z] = e.position;
    const [along, len, across] = w > d ? [x, w, z] : [z, d, x];
    // (Bay b reaches from 4 b − 4 to 4 b metres; a parapet stands on its own bays' side of the line.)
    const line = Math.round(across / 4);
    const high = across < line * 4;
    const span = `${Math.round((along - len / 2) / 4) + 1}–${Math.round((along + len / 2) / 4)}`;
    return `${(w > d ? 'SN' : 'WE')[Number(high)]}${high ? line : line + 1} ${w > d ? 'x' : 'y'}${span}${y > 7 ? ` up ${Math.round(y / 4) - 1}` : ''}`;
  };
  /** The runs and their colours. Each coping has its own run's (checked here). */
  const runs = (doc: MapDocument): string[] => {
    const all = roofs(doc).filter((q) => q.rule === 'parapet').map((q) => q.e);
    const walls = all.filter((e) => e.size[1] > 0.5);
    const out = walls.map((e) => `${words(e)} ${colour(e)}`);
    expect(all.filter((e) => e.size[1] < 0.5).map((e) => `${words(e)} ${colour(e)}`)).toEqual(out);
    return out.sort();
  };
  const SIDES: Record<string, number> = { N: 0, E: 1, S: 2, W: 3 };
  /** 4 × 3 bays: the north side red, the east green, the south blue, the west yellow. */
  const house = (how: (typeof HOW)[number]): MapDocument => painted(room(blank(), [0, 0, 3, 2]), how, ({ e }) => SIDES[words(e)[0]!]!);

  const CASES: [string, Rect, string[]][] = [
    ['to its east, all of the side', [4, 0, 5, 2], ['E5 y0–2 –', 'N2 x0–5 red', 'S0 x0–5 blue', 'W0 y0–2 yellow']],
    ['to its west, all of the side', [-2, 0, -1, 2], ['E3 y0–2 green', 'N2 x-2–3 red', 'S0 x-2–3 blue', 'W-2 y0–2 –']],
    ['at its north-east corner', [4, 2, 4, 2], ['E3 y0–1 green', 'E4 y2–2 –', 'N2 x0–4 red', 'S0 x0–3 blue', 'S2 x4–4 –', 'W0 y0–2 yellow']],
    ['at its south-west corner', [-1, 0, -1, 0], ['E3 y0–2 green', 'N0 x-1–-1 –', 'N2 x0–3 red', 'S0 x-1–3 blue', 'W-1 y0–0 –', 'W0 y1–2 yellow']],
    ['against the middle of the north side: what is left of it on either side', [1, 3, 2, 4], ['E2 y3–4 –', 'E3 y0–2 green', 'N2 x0–0 red', 'N2 x3–3 red', 'N4 x1–2 –', 'S0 x0–3 blue', 'W0 y0–2 yellow', 'W1 y3–4 –']],
    ['over its south-east corner', [3, -1, 4, 0], ['E3 y1–2 green', 'E4 y-1–0 –', 'N0 x4–4 –', 'N2 x0–3 red', 'S-1 x3–4 –', 'S0 x0–2 blue', 'W0 y0–2 yellow', 'W3 y-1–-1 –']],
    ['on the roof, over its west half', [0, 0, 1, 2, 1], ['E1 y0–2 up 1 –', 'E3 y0–2 green', 'N2 x0–1 up 1 –', 'N2 x2–3 red', 'S0 x0–1 up 1 –', 'S0 x2–3 blue', 'W0 y0–2 up 1 –']],
  ];
  it.each(HOW.flatMap((how) => CASES.map(([where, rect, expected]) => [how, where, rect, expected] as const)))('painted %s, a room drawn %s: every side keeps its colour; where a side goes on it goes on, and a new side has none', (how, _where, rect, expected) => {
    const doc = house(how);
    expect(runs(doc)).toEqual(['E3 y0–2 green', 'N2 x0–3 red', 'S0 x0–3 blue', 'W0 y0–2 yellow']);
    expect(runs(drawOn(doc, rect))).toEqual([...expected].sort());
  });

  it('a side left out stays out, and no other goes', () => {
    const doc = house('by hand');
    const b = buildingsOn(doc)[0]!;
    const north = roofs(doc).filter(({ e }) => words(e).startsWith('N')).map(({ n }) => ({ at: derivationOf(b.def)!.addresses[n]!, hidden: true }));
    const out = run(doc, dressBuildingCommand(doc, b.placement.id, { hide: north }));
    expect(runs(out)).toEqual(['E3 y0–2 green', 'S0 x0–3 blue', 'W0 y0–2 yellow']);
    for (const [where, rect, expected] of CASES) expect(runs(drawOn(out, rect)), where).toEqual(expected.filter((r) => !r.endsWith(' red')).sort());
  });

  it('a bay taken off again: the sides left keep their colours, the new ones have none', () => {
    const doc = house('by hand');
    expect(runs(run(doc, eraseCommand(doc, { kind: 'bay', bay: [0, 0] }, 0)))).toEqual(['E3 y0–2 green', 'N2 x0–3 red', 'S0 x1–3 blue', 'S1 x0–0 –', 'W0 y1–2 yellow', 'W1 y0–0 –']);
  });

  it('a sloped roof (or none) for a while, then flat again: its sides have the colours they had', () => {
    const doc = house('by hand');
    const roof = (d: MapDocument, kind: BuildingData['roof']): MapDocument => run(d, setRoofCommand(d, d.setPieces![0]!.id, kind));
    for (const kind of ['gable', 'none'] as const) expect(runs(roof(roof(doc, kind), 'flat')), kind).toEqual(runs(doc));
  });

  it('an edit that leaves the roof as it is changes nothing in the paint', () => {
    const doc = house('by hand');
    const after = run(doc, openingCommand(doc, { bay: [1, 0], side: 'S' }, 0, 'window'));
    expect(buildingsOn(after)[0]!.def.building.paint).toEqual(buildingsOn(doc)[0]!.def.building.paint);
  });

  describe('of two buildings a room joins', () => {
    /** The house, and beside it one of 2 × 2 bays with its sides pink, brown, grey and white (north, east, south, west on the map), turned by quarters. */
    const two = (how: (typeof HOW)[number], rotation: Rotation, order: 'the house first' | 'the house last' = 'the house first'): MapDocument => {
      const doc = room(room(blank(), [0, 0, 3, 2]), [8, 1, 9, 2]);
      const [a, b] = doc.setPieces!;
      const both = [a!, { ...b!, rotation }];
      return painted({ ...doc, setPieces: order === 'the house first' ? both : both.reverse() }, how, ({ e, id }) => SIDES[words(e)[0]!]! + (id === a!.id ? 0 : 4));
    };
    it.each(HOW.flatMap((how) => ([0, 1, 2, 3] as const).map((r) => [how, r] as const)))('painted %s, the second turned %i quarters: every side of both keeps its colour', (how, rotation) => {
      const doc = two(how, rotation);
      expect(runs(doc)).toEqual(['E3 y0–2 green', 'E9 y1–2 brown', 'N2 x0–3 red', 'N2 x8–9 pink', 'S0 x0–3 blue', 'S1 x8–9 grey', 'W0 y0–2 yellow', 'W8 y1–2 white']);
      const after = drawOn(doc, [4, 1, 7, 1]);
      expect(after.setPieces).toHaveLength(1);
      expect(runs(after)).toEqual(['E3 y0–0 green', 'E3 y2–2 green', 'E9 y1–2 brown', 'N1 x4–7 –', 'N2 x0–3 red', 'N2 x8–9 pink', 'S0 x0–3 blue', 'S1 x4–9 grey', 'W0 y0–2 yellow', 'W8 y2–2 white']);
    });

    it('a side that is one with the other’s now has the longer one’s colour, whichever house was there first', () => {
      for (const order of ['the house first', 'the house last'] as const)
        expect(runs(drawOn(two('by hand', 0, order), [4, 1, 7, 2])), order).toEqual(['E3 y0–0 green', 'E9 y1–2 brown', 'N2 x0–9 red', 'S0 x0–3 blue', 'S1 x4–9 grey', 'W0 y0–2 yellow']);
    });
  });
});

it.each(HOW.flatMap((how) => (['flat', 'gable'] as const).map((roof) => [roof, how] as const)))('a house moved up a level and joined there with one of two storeys: its %s roof, painted %s, keeps its colours', (roof, how) => {
  let doc = room(room(room(blank(), [0, 0, 1, 1]), [0, 0, 1, 1, 1]), [5, 0, 8, 1]);
  doc = applyCommand(doc, ok(moveCommand(doc, { tiles: [], entities: [], setPieces: [doc.setPieces![1]!.id] }, 0, 0, 1)));
  const [tower, up] = doc.setPieces!.map((p) => p.id);
  doc = [tower!, up!].reduce((d, id) => run(d, setRoofCommand(d, id, roof)), doc);
  let i = 0;
  doc = painted(doc, how, ({ id }) => (id === up ? 100 + i++ : null));
  const wearing = (m: MapDocument): string[] => roofs(m).map(({ e }) => colour(e)).filter((c) => c !== '–').sort();
  expect(wearing(doc)).toHaveLength(i);
  const after = drawOn(doc, [1, -1, 5, -1, 1]);
  expect(after.setPieces!.map((p) => p.id)).toEqual([tower]);
  expect(wearing(after)).toEqual(wearing(doc));
});

describe('a sloped roof', () => {
  /**
   * The parts of a roof over one rectangle, by what they are: the side a slope falls to, which end of it, how thick (the
   * lining under the skin half a metre, on a flat slope a little more); the nth such from the eaves up. On a hip, whose
   * boards, cap and foot are as thick as its size asks: the board at which corner, the cap on it, the foot under it all.
   */
  const parts = (doc: MapDocument): Record<string, string> => {
    const all = roofs(doc).filter((q) => q.rule === 'roof').map((q) => q.e);
    const hip = buildingsOn(doc)[0]!.def.building.roof === 'hip';
    const level = all.filter((e) => !e.pitch && !e.roll).sort((p, q) => p.position[1] - q.position[1]);
    const foot = [...level].sort((p, q) => q.size[0] * q.size[2] - p.size[0] * p.size[2])[0];
    const middle = [0, 2].map((k) => (Math.min(...all.map((e) => e.position[k]!)) + Math.max(...all.map((e) => e.position[k]!))) / 2);
    const end = (v: number, m: number): string => (Math.abs(v - m) < 0.1 ? 'middle' : v < m ? 'low end' : 'high end');
    const seen = new Map<string, number>();
    return Object.fromEntries(
      all.map((e) => {
        if (hip && (e.yaw || e === foot || e === level.at(-1))) return [e.yaw ? `the board at the ${end(e.position[0], middle[0]!)} of x, the ${end(e.position[2], middle[1]!)} of z` : e === foot ? 'the foot' : 'the cap', colour(e)];
        const falls = e.pitch ? `falls ${e.pitch > 0 ? 'south' : 'north'}, ${end(e.position[0], middle[0]!)}` : e.roll ? `falls ${e.roll > 0 ? 'west' : 'east'}, ${end(e.position[2], middle[1]!)}` : 'level';
        const kind = `${falls}, ${!e.pitch && !e.roll ? e.size[1].toFixed(2) : e.size[1] > 0.46 ? 0.5 : e.size[1]} thick${e.yaw ? `, turned ${e.yaw.toFixed(2)}` : ''}`;
        const n = seen.get(kind) ?? 0;
        seen.set(kind, n + 1);
        return [`${kind} #${n}`, colour(e)];
      }),
    );
  };
  const SLOPED = ['gable', 'hip', 'lean_to', 'cone'] as const;
  const house = (roof: BuildingData['roof'], rect: Rect): MapDocument => {
    const doc = room(blank(), rect);
    return run(doc, setRoofCommand(doc, doc.setPieces![0]!.id, roof));
  };
  /** Every part of the roof in a colour of its own. */
  const each = (doc: MapDocument, how: (typeof HOW)[number]): MapDocument => {
    let i = 0;
    return painted(doc, how, ({ rule }) => (rule === 'roof' ? 100 + i++ : null));
  };

  it.each(HOW.flatMap((how) => SLOPED.map((roof) => [roof, how] as const)))('%s, painted %s: every part of the roof keeps its colour, the room drawn on any side', (roof, how) => {
    // 6 × 4 bays: the ridge runs east to west, also with a bay more to the north or south.
    const doc = each(house(roof, [0, 0, 5, 3]), how);
    const was = parts(doc);
    expect(Object.values(was)).not.toContain('–');
    for (const rect of [[6, 0, 7, 3], [-2, 0, -1, 3], [0, 4, 5, 4], [0, -1, 5, -1]] as const) expect(parts(drawOn(doc, rect)), `${roof}, a room at ${rect}`).toEqual(was);
  });

  it.each(HOW.flatMap((how) => SLOPED.map((roof) => [roof, how] as const)))('%s on a small room, painted %s, a long room drawn on any side: none of its colours goes (a dome moves to the middle of both)', (roof, how) => {
    const doc = each(house(roof, [0, 0, 1, 1]), how);
    const colours = (m: MapDocument): string[] => Object.values(parts(m)).filter((c) => c !== '–').sort();
    const was = colours(doc);
    expect(was).toHaveLength(Object.values(parts(doc)).length);
    for (const rect of [[2, 0, 7, 1], [-6, 0, -1, 1], [0, 2, 1, 7], [0, -6, 1, -1]] as const) expect(colours(drawOn(doc, rect)), `${roof}, a room at ${rect}`).toEqual(was);
  });

  it.each([
    ['', false],
    [', and a window put in meanwhile', true],
  ] as const)('another kind of roof tried on for a while%s: back on the first one, every part has the colour it had, and the part left out is the same', (_, window) => {
    for (const roof of SLOPED) {
      const whole = each(house(roof, [0, 0, 5, 3]), 'by hand');
      const b = buildingsOn(whole)[0]!;
      const id = b.placement.id;
      const last = derivationOf(b.def)!.addresses[Math.max(...roofs(whole).map(({ n }) => n))]!;
      const doc = run(whole, dressBuildingCommand(whole, id, { hide: [{ at: last, hidden: true }] }));
      expect(Object.keys(parts(doc))).toHaveLength(Object.keys(parts(whole)).length - 1);
      for (const other of ['flat', 'none', ...SLOPED].filter((k) => k !== roof)) {
        let tried = run(doc, setRoofCommand(doc, id, other as BuildingData['roof']));
        if (window) tried = run(tried, openingCommand(tried, { bay: [1, 0], side: 'S' }, 0, 'window'));
        expect(parts(run(tried, setRoofCommand(tried, id, roof))), `${roof}, ${other} for a while`).toEqual(parts(doc));
      }
    }
  });

  it('a gable whose ridge turns with the room: the south slope goes on as the west one, the north slope as the east one', () => {
    for (const how of HOW)
      for (const rect of [[0, 3, 3, 6], [0, -4, 3, -1]] as const) {
        const doc = painted(house('gable', [0, 0, 3, 2]), how, ({ e }) => (e.pitch && e.size[0] > 1 ? (e.position[2] < 2 ? 2 : 0) : null));
        const slopes = (m: MapDocument): string[] => roofs(m).filter(({ e }) => (e.pitch || e.roll) && e.size[1] < 0.3).sort((p, q) => p.e.position[0] + p.e.position[2] - q.e.position[0] - q.e.position[2]).map(({ e }) => `${e.pitch ? 'n–s' : 'e–w'} ${colour(e)}`);
        expect(slopes(doc)).toEqual(['n–s blue', 'n–s red']);
        expect(slopes(drawOn(doc, rect))).toEqual(['e–w blue', 'e–w red']);
      }
  });

  it('a hip roof that becomes square (no ridge) or long with the room: each strip of its four slopes keeps its colour, from the eaves up, and each board at its corners', () => {
    // A strip's colour: 100, 200, 300 or 400 for the side it falls to (south, east, north, west), and how many are below it; a board's 1 to 4, for its corner.
    const sideOf = (e: Block): number => (e.pitch ? (e.pitch > 0 ? 100 : 300) : e.roll! > 0 ? 400 : 200);
    const isStrip = (e: Block): boolean => !!(e.pitch || e.roll) && !e.yaw;
    const isBoard = (e: Block): boolean => !!e.pitch && !!e.yaw;
    const below = (all: Block[], e: Block): number => all.filter((q) => isStrip(q) && sideOf(q) === sideOf(e) && q.position[1] < e.position[1] - 0.01).length;
    const cornerOf = (all: Block[], e: Block): number => {
      const [x, z] = ([0, 2] as const).map((k) => all.filter(isBoard).reduce((n, q) => n + q.position[k] / 4, 0));
      return 1 + Number(e.position[0] > x!) + 2 * Number(e.position[2] > z!);
    };
    const is = (all: Block[], e: Block): number => (isStrip(e) ? sideOf(e) + below(all, e) : cornerOf(all, e));
    const all = (doc: MapDocument): Block[] => roofs(doc).filter(({ rule }) => rule === 'roof').map(({ e }) => e);
    /** What each side's strips wear, from the eaves up, and the boards at the four corners. */
    const worn = (doc: MapDocument) => {
      const on = all(doc);
      const of = (which: Block[]): string[] => which.sort((p, q) => is(on, p) - is(on, q)).map(colour);
      return { strips: [100, 200, 300, 400].map((side) => of(on.filter((e) => isStrip(e) && sideOf(e) === side))), boards: of(on.filter(isBoard)) };
    };
    // (How many strips a side has before and after: over 24 m they are laid 12 to a side, and wider.)
    for (const how of HOW)
      for (const [was, rect, n, m] of [[[0, 0, 3, 5], [4, 0, 5, 5], 12, 12], [[0, 0, 3, 3], [4, 0, 8, 3], 12, 12], [[0, 0, 1, 1], [2, 0, 6, 1], 8, 8], [[0, 0, 1, 4], [2, 0, 6, 4], 8, 12], [[0, 0, 0, 4], [1, 0, 1, 4], 4, 8]] as const) {
        const doc = house('hip', was);
        const on = all(doc);
        const dressed = painted(doc, how, ({ e, rule }) => (rule === 'roof' && (e.pitch || e.roll) ? 10 + is(on, e) : null));
        const boards = [11, 12, 13, 14].map(String);
        const strips = (count: number): string[][] => [110, 210, 310, 410].map((side) => Array.from({ length: count }, (_, j) => `${side + Math.round((j * (n - 1)) / (count - 1) - 1e-9)}`));
        expect(worn(dressed), `${was}, before`).toEqual({ strips: strips(n), boards });
        // (Each new strip the colour of the one at its height.)
        expect(worn(drawOn(dressed, rect)), `${how}, ${was} with a room at ${rect}`).toEqual({ strips: strips(m), boards });
      }
  });

  it('a lean-to that rises to another side with the room: each course of its wall keeps its colour, by its height', () => {
    const courses = (doc: MapDocument): string[] => roofs(doc).filter(({ e }) => !e.pitch && !e.roll).sort((p, q) => p.e.position[1] - q.e.position[1]).map(({ e }) => `${e.size[0] > e.size[2] ? 'to the north' : 'to the east'} ${colour(e)}`);
    const doc = painted(house('lean_to', [0, 0, 3, 2]), 'by hand', ({ e }) => (e.pitch || e.roll ? null : Math.round(e.position[1] * 2)));
    // (The seventh is the last strip of the high wall, up to the skin.)
    expect(courses(doc)).toEqual(['8', '9', '10', '11', '12', '13', '14'].map((c) => `to the north ${c}`));
    expect(courses(drawOn(doc, [0, 3, 3, 6]))).toEqual(['8', '9', '10', '11', '12', '13', '14'].map((c) => `to the east ${c}`));
  });

  it.each(HOW.flatMap((how) => ([0, 1, 2, 3] as const).map((r) => [how, r] as const)))('of a second house joined by a room at its corner, painted %s, the house turned %i quarters: every part keeps its colour', (how, rotation) => {
    let doc = room(house('gable', [0, 0, 3, 8]), [8, 2, 10, 3]);
    const second = doc.setPieces![1]!.id;
    doc = run(doc, setRoofCommand(doc, second, 'gable'));
    let i = 0;
    doc = painted({ ...doc, setPieces: doc.setPieces!.map((p) => (p.id === second ? { ...p, rotation } : p)) }, how, ({ rule, id }) => (rule === 'roof' && id === second ? 100 + i++ : null));
    // (Turned, a block is the same one by its bounds only.)
    const bounds = ({ position: [x, y, z], size: [w, h, d], yaw, pitch, roll }: Block): number[] => {
      const { min, max } = boxBounds({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], yaw, pitch, roll });
      return [...min, ...max];
    };
    const own = roofs(doc).filter((q) => q.id === second && q.rule === 'roof').map(({ e }) => ({ at: bounds(e), is: colour(e) }));
    expect(own).toHaveLength(i);
    const west = Math.round(Math.min(...own.map((q) => q.at[0]!)) / 4) + 1;
    const north = Math.round(Math.max(...own.map((q) => q.at[5]!)) / 4);
    const after = drawOn(doc, [4, north + 1, west, north + 1]);
    expect(after.setPieces).toHaveLength(1);
    const now = roofs(after).map(({ e }) => ({ at: bounds(e), is: colour(e) }));
    for (const q of own) expect(now.filter((o) => o.at.every((v, k) => Math.abs(v - q.at[k]!) < 0.02)).map((o) => o.is)).toEqual([q.is]);
    expect(now.filter((o) => o.is !== '–')).toHaveLength(i);
  });

  it('a roof cut into two by the room: both go on in the colours it had; one over the new room alone has none', () => {
    const slopes = (doc: MapDocument): string[] =>
      roofs(doc)
        .filter(({ e }) => (e.pitch || e.roll) && e.size[1] < 0.3)
        .map(({ e }) => `${e.pitch ? `x${Math.round((e.position[0] - e.size[0] / 2) / 4) + 1}–${Math.round((e.position[0] + e.size[0] / 2) / 4)}` : 'turned'} ${colour(e)}`)
        .sort();
    const doc = painted(house('gable', [0, 0, 5, 2]), 'by hand', ({ e }) => (e.pitch && e.size[1] < 0.3 ? (e.position[2] < 2 ? 2 : 0) : null));
    expect(slopes(doc)).toEqual(['x0–5 blue', 'x0–5 red']);
    // A bay to the west of the south-west corner: the south row is one roof with it, the two rows north of it another.
    expect(slopes(drawOn(doc, [-1, 0, -1, 0]))).toEqual(['x-1–5 blue', 'x-1–5 red', 'x0–5 blue', 'x0–5 red']);
    // Two bays to the north of it: a roof of their own.
    expect(slopes(drawOn(doc, [0, 3, 1, 3])).filter((s) => s.endsWith('–'))).toHaveLength(2);
  });
});
