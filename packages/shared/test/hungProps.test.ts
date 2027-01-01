// HUNG-FLOATS (2026-12-25): MapMaker's problem list called whatever hangs on a wall "floating" ("3 props float above the
// ground") and its button "Settle them on the ground" took banners, boards and lamps off their wall and laid them down; one
// in a room went under the room's floor, onto the ground below it. What is fastened to something hangs there on purpose now,
// and what does float comes down onto the floor, block or thing under it.
import { describe, expect, it } from 'vitest';
import {
  EditHistory,
  MapEntity,
  applyCommand,
  builtInSetPieces,
  expandSetPieces,
  floatingProps,
  getProp,
  issueFix,
  loadMap,
  newMapDocument,
  newTerrain,
  openingCommand,
  roomCommand,
  serializeMap,
  settledPropY,
  settlePropsCommand,
  supportBoxes,
  terrainHeightAt,
  validateMap,
  withGroundAsPlayed,
  type EditCommand,
  type MapDocument,
  type PropEntity,
} from '../src/index.ts';
import { block } from './kit20.ts';

const lib = builtInSetPieces();
const prop = (id: string, model: string, position: [number, number, number], yaw = 0): PropEntity => ({ id, kind: 'prop', model, position, yaw, scale: 1, solid: true, tint: null });
const run = (d: MapDocument, r: { command: EditCommand } | { error: string }): MapDocument => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(d, r.command);
};
/** A room of the Build tool's (x and z from -4 to 4, floor at 0, ceiling at 3.5) on open ground 15 cm lower. */
function house(...entities: PropEntity[]): MapDocument {
  const doc = newMapDocument('Hung', new Date(0));
  const t = newTerrain(96, 2);
  t.baseY = -0.15;
  let d: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, tiles: [] }, terrain: t, entities };
  d = run(d, roomCommand(d, { x0: 0, y0: 0, x1: 1, y1: 1 }, 0));
  return run(d, openingCommand(d, { bay: [1, 1], side: 'N' }, 0, 'window'));
}
const played = (d: MapDocument): MapDocument => expandSetPieces(d, lib).map;
const floats = (d: MapDocument): string[] => floatingProps(played(d)).map((f) => f.id);
const at = (d: MapDocument, id: string) => d.entities.find((e) => e.id === id)!.position;
const settled = (d: MapDocument, ids?: string[]): MapDocument => applyCommand(d, settlePropsCommand(d, ids, played(d)));

/** Hung by hand: on the house's walls outside and inside, whichever way they face, and from its ceiling. */
const HUNG = [
  prop('board_n', 'kit.board.chalk', [-2, 1, 4.05]),
  prop('shelf_n', 'kit.shelf.wall', [0, 1.4, 4.08]),
  prop('board_e', 'kit.board.chalk', [4.05, 1, 0], Math.PI / 2),
  prop('board_s', 'kit.board.chalk', [0, 1, -4.05], Math.PI),
  prop('board_w', 'kit.board.chalk', [-4.05, 1, 0], -Math.PI / 2),
  prop('board_in', 'kit.board.chalk', [0, 1, -3.45]),
  prop('shelf_off', 'kit.shelf.wall', [2.5, 1.6, -3.36]), // 7 cm off its wall
  prop('turned_in', 'kit.shelf.wall', [-3.4, 1, 1], -Math.PI / 2), // its face to the wall
  prop('lamp', 'kit.lamp.chandelier_bowl', [1, 3.4 - getProp('kit.lamp.chandelier_bowl')!.size[1], 1]),
];

describe('what hangs', () => {
  it('on a wall, whichever way it faces, or from a ceiling, does not float: no line in the problem list', () => {
    const d = house(...HUNG);
    expect(floats(d)).toEqual([]);
    expect(validateMap(played(d)).filter((i) => i.code === 'prop.floating')).toEqual([]);
  });

  it('“Settle all props on ground” leaves it where it hangs', () => {
    const d = house(...HUNG);
    expect(settlePropsCommand(d, undefined, played(d))).toMatchObject({ after: [] });
  });

  it('picked and settled by hand it does come down: outside to the ground, inside onto the floor', () => {
    const d = house(...HUNG);
    const after = settled(d, ['shelf_n', 'board_in']);
    expect(at(after, 'shelf_n')[1]).toBe(settledPropY(d.terrain!, HUNG[1]!));
    expect(at(after, 'board_in')[1]).toBe(0);
    expect(at(after, 'board_e')).toEqual(at(d, 'board_e'));
  });

  it('only what is flat or walked through, not a crate or a bush with its back to a wall', () => {
    const bush = getProp('env.shrub.broadleaf')!.size[2] / 2;
    const d = house(prop('crate', 'kit.crate.wood', [-2, 1, 4.31]), prop('bush', 'env.shrub.broadleaf', [-3, 1, 4.02 + bush]), prop('frames', 'kit.school.pictures', [-2, 1, 4.04]), ...HUNG);
    expect(floats(d)).toEqual(['crate', 'bush']);
    expect(getProp('kit.school.pictures')!.collision).not.toBeNull();
  });

  it('what lies flat hangs on no wall: a rug in the air beside one floats, and Settle all lays it on the floor', () => {
    const d = house(prop('rug', 'prop.rug', [0, 1, 3.4 - getProp('prop.rug')!.size[2] / 2]), prop('mirror', 'kit.cabinet.mirror_wall', [-2, 1, 3.45], Math.PI), ...HUNG);
    expect(floats(d)).toEqual(['rug']);
    const after = settled(d);
    expect(at(after, 'rug')[1]).toBeCloseTo(0, 6);
    expect(at(after, 'mirror')).toEqual(at(d, 'mirror'));
  });

  it('a lamp drawn hanging from the ceiling (its chain reaches up to it) hangs as far down as it is drawn', () => {
    const lamp = getProp('prop.hp_ceiling_light')!;
    const d = house(prop('light', lamp.id, [1, 2.4 - lamp.size[1], 1]), prop('light_out', lamp.id, [20, 2.4 - lamp.size[1], 1]), prop('bowl', 'kit.lamp.chandelier_bowl', [-1, 2.8 - getProp('kit.lamp.chandelier_bowl')!.size[1], -1]));
    expect(floats(d)).toEqual(['light_out', 'bowl']);
  });

  it('only on something: the same board in the open air floats, and so does one 30 cm off its wall or over the top of a low one', () => {
    const d = house(prop('open', 'kit.board.chalk', [20, 1, 20]), prop('frames', 'kit.school.pictures', [30, 1, 20]), prop('off', 'kit.board.chalk', [-2, 1, 4.35]), prop('low', 'kit.wall.fieldstone', [12, -0.18, 0]), prop('high', 'kit.board.chalk', [12, 1.2, 0.3]), ...HUNG);
    expect(floats(d)).toEqual(['open', 'frames', 'off', 'high']);
  });

  it('in an opening, both ends at its jambs (a window), but not beside one wall or in a row of its own kind', () => {
    const jamb = (id: string, x: number, z: number) => block(id, [x, -0.15, z], { size: [0.5, 3, 0.5] });
    const d = house(prop('between', 'kit.board.chalk', [20, 1, 0]), prop('beside', 'kit.board.chalk', [20, 1, 10]), prop('row_1', 'kit.fence.rail', [30, 1, 0]), prop('row_2', 'kit.fence.rail', [31.17, 1, 0]), prop('row_3', 'kit.fence.rail', [32.34, 1, 0]));
    d.entities.push(jamb('w', 18.25, 0), jamb('e', 21.75, 0), jamb('w2', 18.25, 10));
    expect(floats(d)).toEqual(['beside', 'row_1', 'row_2', 'row_3']);
  });
});

describe('what rests on things to either side of it, with nothing under its middle', () => {
  const crate = getProp('kit.crate.wood')!.size;
  /** Stands on the open ground, `top` its top (a wall 8 m long, unless `size` says; `z` its middle). */
  const wall = (id: string, x: number, top: number, [w, d] = [0.6, 8], z = 0) => block(id, [x, -0.15, z], { size: [w!, top + 0.15, d!] });
  /** A roof's bay, 17.4 m across: it lies on its walls 1.7 m over its own base, and that is 2 m up in the air. */
  const roof = (...walls: ReturnType<typeof wall>[]): MapDocument => {
    const d = house(prop('bay', 'kit.roof.ridge_bay', [-30, 1.9, 0]));
    d.entities.push(...walls);
    return d;
  };

  it('a roof on two walls does not float, and stays there, by the button for all and picked by hand', () => {
    const d = roof(wall('west', -37.7, 3.7), wall('east', -22.3, 3.7));
    expect(floats(d)).toEqual([]);
    expect(settlePropsCommand(d, undefined, played(d))).toMatchObject({ after: [] });
    expect(settlePropsCommand(d, ['bay'], played(d))).toMatchObject({ after: [] });
  });

  it('on one wall alone, or with the other too low or beside it, it would tip: it floats and comes down', () => {
    const west = wall('west', -37.7, 3.7);
    for (const walls of [[west], [west, wall('low', -22.3, 3.3)], [west, wall('beside', -22.3, 3.7, [0.6, 2], 5.02)], []]) {
      const d = roof(...walls);
      expect(floats(d)).toEqual(['bay']);
      expect(at(settled(d), 'bay')[1]).toBe(settledPropY(d.terrain!, d.entities[0] as PropEntity));
    }
  });

  it('a crate over the gap between two others stays; one with its middle past the only one under it does not', () => {
    const [w, h] = [crate[0], crate[1]];
    const d = house(prop('one', 'kit.crate.wood', [20, -0.18, 0]), prop('two', 'kit.crate.wood', [20 + w * 1.4, -0.18, 0]), prop('over', 'kit.crate.wood', [20 + w * 0.7, h - 0.18, 0]), prop('past', 'kit.crate.wood', [20 - w * 0.7, h - 0.18, 0]));
    expect(floats(d)).toEqual(['past']);
    expect(at(settled(d), 'over')).toEqual(at(d, 'over'));
  });

  it('near the ground too: across two kerbs it is not bedded between them', () => {
    const kerbs = (...ids: string[]) => ids.map((id, i) => wall(id, i ? 20.3 : 19.7, -0.05, [0.2, 4]));
    const slab = prop('slab', 'prop.hp_floor_tile', [20, -0.05, 0]);
    const on = house(slab);
    on.entities.push(...kerbs('left', 'right'));
    expect(settlePropsCommand(on, undefined, played(on))).toMatchObject({ after: [] });
    const off = house(slab);
    off.entities.push(...kerbs('left'));
    expect(at(settled(off), 'slab')[1]).toBe(-0.18);
  });
});

describe('what a solid plant carries (LOGS-ON-LOGS, 2026-12-26: the hurdles of a drill course)', () => {
  const LOG = 'env.deadwood.log';
  /** On the open ground; each log lies as deep in the one under it as round logs do. */
  const stack = (scale: number, x = 20): PropEntity[] =>
    [0, 1, 2].map((i) => ({ ...prop(`log_${i}`, LOG, [x, -0.18 + i * 0.44 * scale, 0], i % 2 ? Math.PI : 0), scale }));
  const across = (y: number, ...z: number[]): PropEntity[] => [...z.map((at, i) => ({ ...prop(`foot_${i}`, LOG, [30, -0.18, at], Math.PI / 2), scale: 0.7 })), { ...prop('beam', LOG, [30, y, 0]), scale: 1.35 }];

  it('logs on logs, small and big, and one across two others do not float; neither button moves them', () => {
    for (const d of [house(...stack(1)), house(...stack(1.2)), house(...stack(2.5)), house(...across(0.12, -0.95, 0.95))]) {
      expect(floats(d)).toEqual([]);
      expect(settlePropsCommand(d, undefined, played(d))).toMatchObject({ after: [] });
      expect(settlePropsCommand(d, d.entities.map((e) => e.id), played(d))).toMatchObject({ after: [] });
    }
  });

  it('nor does a crate on a boulder, wherever the boulder is turned', () => {
    const rock = getProp('env.rock.slab')!;
    for (const yaw of [0, 0.7, 2]) {
      const base = { ...prop('rock', rock.id, [20, -0.18, 0], yaw), scale: 1.5 };
      const top = supportBoxes(played(house(base))).find((b) => b.sourceId === 'rock')!.max[1];
      expect(top).toBeGreaterThan(0.1);
      expect(floats(house(base, prop('crate', 'kit.crate.wood', [20, top, 0])))).toEqual([]);
    }
  });

  it('beside it, too high over it, or over what one walks through (a fern), a thing floats and comes down', () => {
    const d = house(...stack(1), prop('beside', 'kit.crate.wood', [21.2, 0.3, 0]), prop('end', 'kit.crate.wood', [20, 0.3, 2]), prop('fern', 'env.fern.bracken', [40, -0.18, 0]), prop('over', 'kit.crate.wood', [40, 0.3, 0]), ...across(0.9, -0.95, 0.95));
    expect(floats(d)).toEqual(['beside', 'end', 'over', 'beam']);
    const after = settled(d);
    for (const id of ['beside', 'end', 'over']) expect(at(after, id)[1], id).toBe(-0.18);
    for (const id of ['log_1', 'log_2']) expect(at(after, id), id).toEqual(at(d, id));
  });

  it('a log across one other alone would tip: it floats', () => {
    expect(floats(house(...across(0.12, -0.95)))).toEqual(['beam']);
  });

  it('the trunk of a tree carries nothing beside it, and its crown holds nothing up', () => {
    const d = house(prop('oak', 'env.broadleaf.oak', [20, -0.18, 0]), prop('crate', 'kit.crate.wood', [21.5, 1, 0]));
    expect(floats(d)).toEqual(['crate']);
  });
});

describe('what floats comes down onto what is under it', () => {
  it('not onto what lies buried there: a crate a little over the lawn is bedded into the lawn', () => {
    // (A slab between four points of the ground, so play pulls no lawn away over it.)
    for (const top of [-0.17, -0.25]) {
      const d = house(prop('crate', 'kit.crate.wood', [21, -0.1, 1]));
      d.entities.push(block('buried', [21, top - 0.5, 1], { size: [1, 0.5, 1] }));
      expect(at(settled(d), 'crate')[1]).toBe(-0.18);
    }
  });

  it('but onto a slab whose top play lays open: the lawn is pulled away over any floor that holds a point of it', () => {
    for (const top of [-0.17, -0.25]) {
      const d = house(prop('crate', 'kit.crate.wood', [20, 1.5, 0]));
      d.entities.push(block('slab', [20, top - 0.5, 0], { size: [8, 0.5, 8] }));
      expect(terrainHeightAt(withGroundAsPlayed(played(d)).terrain!, 20, 0)!).toBeLessThan(top);
      expect(at(settled(d), 'crate')[1]).toBeCloseTo(top, 3);
    }
  });

  it('in a room onto its floor, not under it; on a crate; outside on the ground, or on a floor just over that', () => {
    const d = house(prop('in', 'kit.crate.wood', [1, 1.5, 0]), prop('base', 'kit.crate.wood', [-1, 0, -1]), prop('over', 'kit.board.notice', [-1, 1.4, -1]), prop('out', 'kit.crate.wood', [20, 1.5, 0]), prop('low', 'kit.crate.wood', [30, 1.5, 0]));
    d.entities.push(block('slab', [30, -0.63, 0], { size: [4, 0.5, 4] })); // 2 cm over the ground
    expect(floats(d)).toEqual(['in', 'over', 'out', 'low']);
    const fix = issueFix(d, { code: 'prop.floating', message: '3 props float' })!.run();
    if ('error' in fix) throw new Error(fix.error);
    const after = applyCommand(d, fix.command);
    expect(at(after, 'in')).toEqual([1, 0, 0]);
    expect(at(after, 'base')).toEqual([-1, 0, -1]);
    expect(at(after, 'over')[1]).toBeCloseTo(supportBoxes(played(d)).find((b) => b.sourceId === 'base')!.max[1], 3);
    expect(at(after, 'out')[1]).toBe(settledPropY(d.terrain!, prop('x', 'kit.crate.wood', [20, 0, 0])));
    expect(at(after, 'low')[1]).toBe(-0.13);
    expect(floats(after)).toEqual([]);
  });

  it('the button beside hung things: they stay, one undo puts the rest back, saved and opened again all hang as before', () => {
    const d = house(...HUNG, prop('outside', 'kit.crate.wood', [20, 1.5, 0]));
    d.entities.push(MapEntity.parse({ id: 'spawn', kind: 'spawn', position: [20, 0, -20], yaw: 0, faction: null }));
    const history = new EditHistory(d);
    const fix = issueFix(d, { code: 'prop.floating', message: '1 prop floats' })!.run();
    if ('error' in fix) throw new Error(fix.error);
    history.execute('Settle', fix.command);
    for (const h of HUNG) expect(at(history.doc, h.id)).toEqual(h.position);
    const opened = loadMap(serializeMap(history.doc), undefined, { forEditing: true });
    if (!opened.ok) throw new Error(JSON.stringify(opened.issues));
    for (const h of HUNG) expect(at(opened.map, h.id)).toEqual(h.position);
    expect(floats(opened.map)).toEqual([]);
    history.undo();
    expect(history.doc.entities).toEqual(d.entities);
  });
});
