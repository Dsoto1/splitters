import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  BoxesByPlace,
  OVER_BED,
  applyCommand,
  builtInSetPieces,
  expandSetPieces,
  fitGroundToSelectionCommand,
  floatingProps,
  issueFix,
  newMapDocument,
  newTerrain,
  settledPropY,
  settlePropsCommand,
  supportBoxes,
  supportUnder,
  transformCommand,
  type EditCommand,
  type MapDocument,
  type PropEntity,
  type Selection,
  type Transform,
} from '../src/index.ts';
import { block } from './kit20.ts';

/**
 * A prop near the ground keeps to what it stands on when it is moved sideways: bedded again where it stands on the
 * terrain, at the same height over a floor (a room's, a block's, a set piece's), and in its place on a thing that moves
 * along. Maps keep their ground 15 cm under their floors, so one bedded "again" from a floor sank 18 cm into it.
 */

const cmd = (c: EditCommand | { error: string }): EditCommand => {
  if ('error' in c) throw new Error(c.error);
  return c;
};
const prop = (id: string, position: [number, number, number], extra: Partial<PropEntity> = {}): PropEntity => ({ id, kind: 'prop', model: 'prop.crate', position, yaw: 0, scale: 1, solid: true, tint: null, ...extra });
const things = (...ids: string[]): Selection => ({ tiles: [], entities: ids });
const at = (d: MapDocument, id: string) => d.entities.find((e) => e.id === id)!.position;
const move = (d: MapDocument, sel: Selection, t: Transform) => applyCommand(d, cmd(transformCommand(d, sel, t)));
const metres = (x: number, z: number): Transform => ({ by: { metres: [x, 0, z] } });

/** One room (floor at 0, x and z from -4 to 4) on open ground 15 cm lower, rising to the east from x = 8 on (1 m in 10). */
function yard(...entities: MapDocument['entities']): MapDocument {
  const doc = newMapDocument('Yard', new Date(0));
  const t = newTerrain(96, 2);
  t.baseY = -0.15;
  t.heights = t.heights.map((_, i) => Math.max(0, (i % t.cols) * t.spacing + t.origin[0] - 8) * 10);
  return { ...doc, classicStructure: { ...doc.classicStructure, tiles: [{ id: 'room', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 }] }, terrain: t, entities };
}

describe('moving a prop sideways', () => {
  it('on a floor it keeps its height: dragged, typed or by the arrow keys', () => {
    const d = yard(prop('desk', [0, 0, 0]), prop('cone', [2, 0.01, 0]));
    expect(at(move(d, things('desk'), metres(1.5, -1)), 'desk')).toEqual([1.5, 0, -1]);
    expect(at(move(d, things('desk'), { set: { id: 'desk', axis: 0, value: -2 } }), 'desk')).toEqual([-2, 0, 0]);
    expect(at(move(d, things('desk'), { set: { id: 'desk', axis: 2, value: 3 } }), 'desk')).toEqual([0, 0, 3]);
    // A hair over the floor, or typed in: that much over it still.
    expect(at(move(d, things('cone'), metres(0, 1)), 'cone')).toEqual([2, 0.01, 1]);
  });

  it('out of the door it is bedded into the ground, and back inside it stands on the floor', () => {
    const d = yard(prop('desk', [0, 0, 0]));
    const out = move(d, things('desk'), metres(0, 7));
    expect(at(out, 'desk')).toEqual([0, -0.18, 7]);
    expect(at(out, 'desk')[1]).toBe(settledPropY(out.terrain!, out.entities[0] as PropEntity));
    expect(at(move(out, things('desk'), metres(0, -6)), 'desk')).toEqual([0, 0, 1]);
  });

  it('on the open ground it is bedded again, uphill and down, as before', () => {
    const d = yard(prop('crate', [10, 0, 0]));
    d.entities = [{ ...d.entities[0]!, position: [10, settledPropY(d.terrain!, d.entities[0] as PropEntity)!, 0] } as PropEntity];
    const up = move(d, things('crate'), metres(12, 3));
    expect(at(up, 'crate')[1]).toBe(settledPropY(up.terrain!, up.entities[0] as PropEntity));
    expect(at(up, 'crate')[1]).toBeCloseTo(at(d, 'crate')[1] + 1.2, 2);
    expect(at(move(up, things('crate'), metres(-12, -3)), 'crate')).toEqual(at(d, 'crate'));
  });

  it('a floor level with the ground, or a few centimetres over it, carries as well', () => {
    for (const top of [-0.15, -0.13, -0.1]) {
      const d = yard(prop('desk', [-20, top, 0]), prop('cone', [-30, -0.18, 0]), block('slab', [-20, top - 0.5, 0], { size: [8, 0.5, 8] }));
      expect(at(move(d, things('desk'), metres(1.5, -1)), 'desk')).toEqual([-18.5, top, -1]);
      expect(at(move(d, things('desk'), { set: { id: 'desk', axis: 0, value: -21 } }), 'desk')).toEqual([-21, top, 0]);
      // In from the lawn it stands on it, out again it is bedded.
      const inside = move(d, things('cone'), metres(9, 1));
      expect(at(inside, 'cone')).toEqual([-21, top, 1]);
      expect(at(move(inside, things('cone'), metres(-9, 0)), 'cone')).toEqual([-30, -0.18, 1]);
      expect(settlePropsCommand(d)).toMatchObject({ after: [] });
    }
  });

  it('Settle lays what hovers over a floor near the ground onto it, not into it', () => {
    // [the floor's top, how far over it, where to]: a rug a centimetre over its floor stays, and so does what is higher up.
    for (const [top, over, y] of [[-0.14, 0.14, -0.14], [-0.1, 0.1, -0.1], [-0.14, 0.01, -0.13], [-0.1, 0.04, -0.06], [0.2, 0.14, 0.34]] as const) {
      const d = yard(prop('desk', [-20, top + over, 0]), block('slab', [-20, top - 0.5, 0], { size: [8, 0.5, 8] }));
      const after = applyCommand(d, settlePropsCommand(d));
      expect(at(after, 'desk')).toEqual([-20, expect.closeTo(y, 9), 0]);
      expect(settlePropsCommand(after)).toMatchObject({ after: [] });
    }
  });

  it('up the slope onto a slab it stands on the slab', () => {
    // (2 m up the hill from where the crate stands, its top 15 cm over the ground there, as our floors are.)
    const d = yard(prop('crate', [0, -0.18, 8]), block('slab', [28, 1.65, 8], { size: [6, 0.35, 6] }));
    expect(supportUnder(supportBoxes(d), 28, 8, 3, '')).toBeCloseTo(2, 5);
    expect(at(move(d, things('crate'), metres(28, 0)), 'crate')).toEqual([28, 2, 8]);
  });

  it('with what it stands on it keeps its place there, up a slope too; without it, not', () => {
    // A pallet bedded on the slope and a crate on it: the pallet's top is 15 cm up, near enough to the ground to be re-bedded.
    const low = settledPropY(yard().terrain!, prop('pallet', [10, 0, 0], { model: 'prop.pallet' }))!;
    const d = yard(prop('pallet', [10, low, 0], { model: 'prop.pallet' }), prop('box', [10, low + 0.15, 0]));
    expect(supportUnder(supportBoxes(d), 10, 0, low + 0.15, 'box')).toBeCloseTo(low + 0.15, 5);
    const both = move(d, things('pallet', 'box'), metres(9, 2));
    expect(at(both, 'pallet')[1]).toBeCloseTo(low + 0.9, 2);
    expect(at(both, 'box')[1] - at(both, 'pallet')[1]).toBeCloseTo(0.15, 3);
    // The crate alone, off its pallet: into the ground.
    const alone = move(d, things('box'), metres(9, 2));
    expect(at(alone, 'box')[1]).toBe(settledPropY(alone.terrain!, alone.entities[1] as PropEntity));
  });

  it('from the ground it climbs onto floors and blocks, not onto a low prop in its way', () => {
    const d = yard(prop('bush', [6, -0.18, 2]), prop('pallet', [6, -0.18, 6], { model: 'prop.pallet' }));
    expect(supportUnder(supportBoxes(d), 6, 6, 0, 'bush')).toBeCloseTo(-0.03, 5);
    expect(at(move(d, things('bush'), metres(0, 4)), 'bush')).toEqual([6, -0.18, 6]);
  });

  it('on a floor it stands on the floor, whatever low thing stands there too', () => {
    // A parasol on a terrace, through the foot (7.5 cm high) of its table.
    const d = yard(prop('foot', [2, 0, 2], { model: 'prop.pallet', scale: 0.5 }), prop('parasol', [2, 0, 2], { model: 'prop.parasol' }));
    expect(supportUnder(supportBoxes(d), 2, 2, 0, 'parasol')).toBeCloseTo(0.075, 5);
    expect(at(move(d, things('parasol'), metres(0.01, 0)), 'parasol')).toEqual([2.01, 0, 2]);
    expect(at(move(d, things('parasol'), metres(-3, 0)), 'parasol')).toEqual([-1, 0, 2]);
    expect(at(move(d, things('parasol', 'foot'), metres(-3, 0)), 'parasol')).toEqual([-1, 0, 2]);
  });

  it('with its room it keeps its height, over ground that rises too', () => {
    const d = yard(prop('desk', [0, 0, 0]), prop('bush', [6, -0.18, 0]));
    const moved = move(d, { tiles: ['room'], entities: ['desk'] }, { by: { cells: [0, 2, 0] } });
    expect(at(moved, 'desk')).toEqual([0, 0, 16]);
    // What stood on the ground beside it is bedded where it lands.
    const all = move(d, { tiles: ['room'], entities: ['desk', 'bush'] }, { by: { cells: [1, 0, 0] } });
    expect(at(all, 'desk')).toEqual([8, 0, 0]);
    expect(at(all, 'bush')[1]).toBe(settledPropY(all.terrain!, all.entities[1] as PropEntity));
  });
});

describe("a set piece's floor carries props like any other", () => {
  const lib = builtInSetPieces();
  /** An entry bay (floor at 0) on ground 15 cm lower, with a crate of the map's own on its floor. */
  function hall(): MapDocument {
    const d = yard(prop('desk', [0, 0, 2]));
    return { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, setPieces: [{ id: 'bay', piece: 'setpiece.dorm_entry_bay', x: 0, y: 0, z: 0, rotation: 0, mirror: false }] };
  }

  it('moved on it a prop keeps its height, and so it does when the set piece moves with it', () => {
    const d = hall();
    expect(supportUnder(supportBoxes(expandSetPieces(d, lib).map), 0, 2, 0, 'desk')).toBe(0);
    expect(at(move(d, things('desk'), metres(0.5, 0.5)), 'desk')).toEqual([0.5, 0, 2.5]);
    expect(at(move(d, { tiles: [], entities: ['desk'], setPieces: ['bay'] }, { by: { cells: [0, 3, 0] } }), 'desk')).toEqual([0, 0, 26]);
  });

  it('Settle, the checks’ own fix and Fit ground leave it on the floor', () => {
    const d = hall();
    const boxes = supportBoxes(expandSetPieces(d, lib).map);
    expect(settlePropsCommand(d, ['desk'], boxes)).toMatchObject({ after: [] });
    // Something does float outside: the fix settles that one alone.
    const float: MapDocument = { ...d, entities: [...d.entities, prop('kite', [20, 2, 20])] };
    expect(floatingProps(expandSetPieces(float, lib).map).map((f) => f.id)).toEqual(['kite']);
    const fixed = issueFix(float, { code: 'prop.floating', message: '1 prop floats' })!.run();
    if ('error' in fixed) throw new Error(fixed.error);
    const after = applyCommand(float, fixed.command);
    expect(at(after, 'desk')).toEqual([0, 0, 2]);
    expect(at(after, 'kite')[1]).toBeLessThan(1.5);
    const fit = fitGroundToSelectionCommand(d, { tiles: [], entities: [], setPieces: ['bay'] });
    if ('error' in fit) throw new Error(fit.error);
    expect(at(applyCommand(d, fit.command), 'desk')).toEqual([0, 0, 2]);
  });
});

it('the lookup by place finds what a look at every box finds', () => {
  const doc = JSON.parse(readFileSync(new URL('../../../maps/norman_shores.json', import.meta.url), 'utf8')) as MapDocument;
  const boxes = supportBoxes(expandSetPieces(doc, builtInSetPieces()).map);
  expect(boxes.filter((b) => b.yaw && b.kind !== 'barrier').length).toBeGreaterThan(100);
  const places = new BoxesByPlace(boxes);
  const points = doc.entities.flatMap((e) => [0, 7.99, -40].map((by): [number, number, number] => [e.position[0] + by, e.position[1], e.position[2] - by]));
  const off = points.filter(([x, y, z]) => supportUnder(places.at(x, z), x, z, y, '') !== supportUnder(boxes, x, z, y, ''));
  expect(points.length).toBeGreaterThan(1000);
  expect(off).toEqual([]);
  // And round a point: every (unturned) box that comes nearer to it than `r`.
  const near = (r: number) => ([x, , z]: [number, number, number]) => {
    const found = new Set(places.round(x, z, r));
    return boxes.filter((b) => b.kind !== 'barrier' && Math.hypot(Math.max(b.min[0] - x, x - b.max[0], 0), Math.max(b.min[2] - z, z - b.max[2], 0)) < r && !b.yaw && !found.has(b));
  };
  for (const r of [0.5, 9]) expect(points.slice(0, 200).flatMap(near(r))).toEqual([]);
});

it('no prop standing on a floor of our maps changes height when it is moved a centimetre', () => {
  let carried = 0;
  for (const id of ['capitol_mall', 'norman_shores', 'apex_ring', 'runway_nine', 'st_johns']) {
    const doc = JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')) as MapDocument;
    const boxes = supportBoxes(expandSetPieces(doc, builtInSetPieces()).map);
    const near = doc.entities.filter((e): e is PropEntity => {
      if (e.kind !== 'prop') return false;
      const bed = settledPropY(doc.terrain!, e);
      if (bed === null || Math.abs(e.position[1] - bed) > 0.2) return false;
      const top = supportUnder(boxes, e.position[0], e.position[2], e.position[1], e.id);
      // (Not by the edge of what carries it: a centimetre further it may stand on something else.)
      return top > bed + OVER_BED && top >= e.position[1] - 0.02 && supportUnder(boxes, e.position[0] + 0.01, e.position[2], e.position[1], e.id) === top;
    });
    carried += near.length;
    const moved = move(doc, things(...near.map((e) => e.id)), metres(0.01, 0));
    const now = new Map(moved.entities.map((e) => [e.id, e.position[1]]));
    expect(near.filter((e) => Math.abs(now.get(e.id)! - e.position[1]) > 1e-6).map((e) => `${id} ${e.id}`)).toEqual([]);
  }
  expect(carried).toBeGreaterThan(500);
});
