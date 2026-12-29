import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  bedsOn,
  buildingDefinition,
  builtInSetPieces,
  expandSetPieces,
  fitGroundToSelectionCommand,
  floatingProps,
  newMapDocument,
  newTerrain,
  placeStructureCommand,
  plateauCommand,
  replacePropsCommand,
  settledPropY,
  settlePropsCommand,
  settleSelectionOnGroundCommand,
  structureDatum,
  supportBoxes,
  supportUnder,
  terrainHeightAt,
  transformCommand,
  withGroundAsPlayed,
  type EditCommand,
  type MapDocument,
  type PropEntity,
  type Selection,
  type Transform,
} from '../src/index.ts';
import { MapActions } from '../src/editor/mapActions.ts';
import { block } from './kit20.ts';

/**
 * Things bed on the ground as it is played (settle.ts bedsOn): in a room the ground is kept under the floor, however
 * far the ground as made comes up through it, and round a building that levels its pad it is the pad. MapMaker went by
 * the bare ground: an armchair dragged across its room climbed 17 cm onto ground nobody sees, and a crate set down
 * beside a house on a hill lay half a metre deep in the pad.
 */

const lib = builtInSetPieces();
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error as string);
  return r as T;
};
const prop = (id: string, position: [number, number, number], extra: Partial<PropEntity> = {}): PropEntity => ({ id, kind: 'prop', model: 'prop.crate', position, yaw: 0, scale: 1, solid: true, tint: null, ...extra });
const things = (...ids: string[]): Selection => ({ tiles: [], entities: ids });
const at = (d: MapDocument, id: string) => d.entities.find((e) => e.id === id)!.position;
const move = (d: MapDocument, sel: Selection, t: Transform) => applyCommand(d, ok<EditCommand>(transformCommand(d, sel, t)));
const metres = (x: number, z: number): Transform => ({ by: { metres: [x, 0, z] } });
const view = (d: MapDocument) => expandSetPieces(d, lib).map;
/** The map as a match loads it: set pieces in, the ground under the floors, props bedded again on it. */
const played = (d: MapDocument): MapDocument => withGroundAsPlayed(view(d));

describe('in a room whose floor the ground as made comes up through', () => {
  /** One room (floor at 0, x and z from -4 to 4) on ground 20 cm over its floor as far as 6 m out, 15 cm under it further off. */
  function buried(...entities: MapDocument['entities']): MapDocument {
    const doc = newMapDocument('Buried', new Date(0));
    const t = newTerrain(96, 2);
    t.baseY = -0.15;
    const near = (k: number) => Math.abs(t.origin[0] + k * t.spacing) <= 6;
    t.heights = t.heights.map((_, i) => (near(i % t.cols) && near(Math.floor(i / t.cols)) ? 35 : 0));
    return { ...doc, classicStructure: { ...doc.classicStructure, tiles: [{ id: 'room', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 }] }, terrain: t, entities };
  }

  it('the ground there is over the floor as made, and under it as played', () => {
    const d = buried();
    expect(terrainHeightAt(d.terrain!, 1, 1)).toBeCloseTo(0.2, 5);
    expect(terrainHeightAt(played(d).terrain!, 1, 1)!).toBeLessThan(0);
  });

  it('a chair moved about its room stays on the floor', () => {
    const d = buried(prop('chair', [0, 0, 0]), prop('rug', [2, 0.01, 0]));
    expect(at(move(d, things('chair'), metres(1.5, -1)), 'chair')).toEqual([1.5, 0, -1]);
    expect(at(move(d, things('chair'), { set: { id: 'chair', axis: 0, value: -2 } }), 'chair')).toEqual([-2, 0, 0]);
    // (A rug a hair over its floor stays that hair over it.)
    expect(at(move(d, things('rug'), metres(0, 1)), 'rug')).toEqual([2, 0.01, 1]);
  });

  it('out on the lawn it stands on the lawn, brought in again on the floor', () => {
    const d = buried(prop('chair', [0, 0, 0]));
    const out = move(d, things('chair'), metres(0, 5));
    expect(at(out, 'chair')).toEqual([0, 0.17, 5]);
    expect(at(move(out, things('chair'), metres(1, -4)), 'chair')).toEqual([1, 0, 1]);
    const far = move(d, things('chair'), metres(0, 16));
    expect(at(far, 'chair')).toEqual([0, -0.18, 16]);
    expect(at(move(far, things('chair'), metres(0, -15)), 'chair')).toEqual([0, 0, 1]);
  });

  it('Settle leaves it on the floor, and lays on it what hovers over it', () => {
    const d = buried(prop('chair', [0, 0, 0]), prop('rug', [2, 0.01, 0]), prop('bush', [5, 0.17, 5]));
    expect(settlePropsCommand(d, undefined, view(d))).toMatchObject({ after: [] });
    expect(settlePropsCommand(d, ['chair', 'rug'], view(d))).toMatchObject({ after: [] });
    const high = buried(prop('chair', [0, 0.6, 0]));
    expect(at(applyCommand(high, settlePropsCommand(high, ['chair'], view(high))), 'chair')).toEqual([0, 0, 0]);
  });

  it('the problem list names what hovers over the floor, by the same rule as its button', () => {
    const d = buried(prop('chair', [0, 0.3, 0]), prop('stool', [2, 0, 0]));
    expect(floatingProps(view(d))).toEqual([{ id: 'chair', gap: 0.35 }]);
    const after = applyCommand(d, settlePropsCommand(d, undefined, view(d)));
    expect(after.entities.map((e) => e.position)).toEqual([[0, 0, 0], [2, 0, 0]]);
    expect(floatingProps(view(after))).toEqual([]);
  });

  it('Fit ground leaves it on the floor, whichever way the ground goes', () => {
    const d = buried(prop('chair', [0, 0, 0]), prop('bush', [5, 0.17, 0]));
    const fit = applyCommand(d, ok(fitGroundToSelectionCommand(d, { tiles: ['room'], entities: [] })).command);
    expect(terrainHeightAt(fit.terrain!, 0, 0)).toBeCloseTo(0, 5);
    expect(at(fit, 'chair')).toEqual([0, 0, 0]);
    expect(at(fit, 'bush')[1]).toBeCloseTo(-0.03, 5);
    // The ground lowered a metre under the room, and raised again over its floor.
    const low = applyCommand(d, ok(plateauCommand(d, { from: [-8, -8], to: [8, 8], y: -1 })).command);
    expect(terrainHeightAt(low.terrain!, 0, 0)).toBeCloseTo(-1, 5);
    expect(at(low, 'chair')).toEqual([0, 0, 0]);
    expect(at(low, 'bush')[1]).toBeCloseTo(-1.03, 5);
    const back = applyCommand(low, ok(plateauCommand(low, { from: [-8, -8], to: [8, 8], y: 0.3 })).command);
    expect(terrainHeightAt(back.terrain!, 0, 0)).toBeCloseTo(0.3, 5);
    expect(at(back, 'chair')).toEqual([0, 0, 0]);
    expect(at(back, 'bush')[1]).toBeCloseTo(0.27, 5);
  });

  it('at the wall outside things go by the ground as made, so that they follow it when it is sculpted', () => {
    const d = buried(prop('pot', [4.6, 0.17, 0]));
    expect(bedsOn(view(d))(d.entities[0] as PropEntity)).toBe(0.17);
    expect(at(move(d, things('pot'), metres(0, 2)), 'pot')).toEqual([4.6, 0.17, 2]);
  });
});

describe('beside a building that levels the ground round it', () => {
  const crate = (x: number, y: number, z: number) => prop('crate', [x, y, z], { model: 'prop.cargo_wooden_crate' });

  /** A hillside rising 1 m every 10 m eastward, 10 m high at x = 0, with a house 12 m by 8 m on it (x and z from -4). */
  function hillside(ground: 'fit' | 'none' = 'fit'): { d: MapDocument; datum: number } {
    const doc = newMapDocument('Hillside', new Date(0));
    const t = newTerrain(128, 2);
    t.heights = t.heights.map((_, i) => Math.round((10 + 0.1 * (t.origin[0] + (i % t.cols) * t.spacing)) * 100));
    const house = {
      ...buildingDefinition('local.house', 'House', { roof: 'flat', storeys: [{ z: 0, bays: ['0,0', '1,0', '2,0', '0,1', '1,1', '2,1'], edges: { '1,0:S': 'door' } }] }),
      category: 'My structures',
    };
    const bare: MapDocument = { ...doc, classicStructure: { ...doc.classicStructure, tiles: [] }, terrain: t, setPieceDefs: [house] };
    const r = ok(placeStructureCommand(bare, house, { x: 0, y: 0, rotation: 0, seat: { mode: 'snap', at: 'average' }, ground }, lib));
    return { d: applyCommand(bare, r.command), datum: structureDatum(r.placement) };
  }
  /** In play a thing lies bedded in the ground there: its base a hair under the lowest ground beneath it. */
  const onGround = (d: MapDocument, id: string) => {
    const map = played(d);
    const e = map.entities.find((q) => q.id === id) as PropEntity;
    expect(e.position[1] - settledPropY(map.terrain!, e)!).toBeCloseTo(0, 2);
  };

  it('the pad is well over the ground as made downhill of the house, and under it uphill', () => {
    const { d } = hillside();
    const levelled = (x: number) => terrainHeightAt(view(d).terrain!, x, 0)! - terrainHeightAt(d.terrain!, x, 0)!;
    expect(levelled(-7)).toBeGreaterThan(0.3);
    expect(levelled(11)).toBeLessThan(-0.3);
  });

  it('a crate placed there stands on the pad', () => {
    const acts = new MapActions(hillside().d);
    for (const [x, z] of [[-7, 0], [-5.5, -6], [11, 0], [30, 20]] as const) {
      const id = acts.placeProp('prop.cargo_wooden_crate', x, z);
      onGround(acts.doc, id);
    }
  });

  it('dragged there from far off, and from the pad into the house and out again', () => {
    const { d, datum } = hillside();
    const y = settledPropY(d.terrain!, crate(30, 0, 20))!;
    const far: MapDocument = { ...d, entities: [...d.entities, crate(30, y, 20)] };
    onGround(far, 'crate');
    const down = move(far, things('crate'), metres(-37, -20));
    onGround(down, 'crate');
    const inside = move(down, things('crate'), metres(8, 0));
    expect(at(inside, 'crate')[1]).toBeCloseTo(datum, 5);
    expect(at(move(far, things('crate'), metres(-28, -20)), 'crate')[1]).toBeCloseTo(datum, 5);
    onGround(move(inside, things('crate'), metres(10, 0)), 'crate');
    onGround(move(inside, things('crate'), metres(28, 20)), 'crate');
  });

  it('Settle, the checks and Replace go by the pad too', () => {
    const { d } = hillside();
    const y = settledPropY(view(d).terrain!, crate(-7, 0, 0))!;
    const on: MapDocument = { ...d, entities: [...d.entities, crate(-7, y, 0)] };
    expect(settlePropsCommand(on, ['crate'], view(on))).toMatchObject({ after: [] });
    // Sunk into the pad, as it was placed before, it comes up; hovering over it, down.
    for (const off of [-0.47, 0.5]) {
      const wrong: MapDocument = { ...d, entities: [...d.entities, crate(-7, y + off, 0)] };
      expect(at(applyCommand(wrong, settlePropsCommand(wrong, ['crate'], view(wrong))), 'crate')[1]).toBeCloseTo(y, 5);
    }
    expect(floatingProps(view(on))).toEqual([]);
    const pallet = applyCommand(on, replacePropsCommand(on, 'prop.cargo_wooden_crate', 'prop.pallet', 'scale', 0, view(on)));
    onGround(pallet, 'crate');
  });

  it('things that stand on the pad keep to it when the house and they move together', () => {
    const { d } = hillside();
    const y = settledPropY(view(d).terrain!, crate(-7, 0, 0))!;
    const on: MapDocument = { ...d, entities: [...d.entities, crate(-7, y, 0)] };
    const both = move(on, { tiles: [], entities: ['crate'], setPieces: [d.setPieces![0]!.id] }, { by: { cells: [0, 2, 0] } });
    expect(at(both, 'crate')[2]).toBe(16);
    onGround(both, 'crate');
  });

  it('Fit ground and a block settled on the ground beside it leave things on the pad', () => {
    const { d } = hillside();
    const y = settledPropY(view(d).terrain!, crate(-7, 0, 0))!;
    const on: MapDocument = { ...d, entities: [...d.entities, crate(-7, y, 0), block('slab', [-20, 9, 0], { size: [8, 0.5, 8] }), block('post', [-7, 12, 2], { size: [0.4, 2, 0.4] })] };
    // The slab stands by the pad: the ground is brought to it, and the pad with what stands on it stays as it is.
    const fit = applyCommand(on, ok(fitGroundToSelectionCommand(on, { tiles: [], entities: ['slab'] }, 6, undefined, lib)).command);
    onGround(fit, 'crate');
    const down = applyCommand(on, ok(settleSelectionOnGroundCommand(on, { tiles: [], entities: ['post'] }, undefined, lib)).command);
    const base = at(down, 'post')[1];
    const ground = Math.min(...[[-7.2, 1.8], [-6.8, 1.8], [-7.2, 2.2], [-6.8, 2.2]].map(([x, z]) => terrainHeightAt(view(on).terrain!, x!, z!)!));
    expect(base).toBeCloseTo(ground, 1);
  });

  it('a house that leaves the ground as it is changes nothing', () => {
    const { d } = hillside('none');
    const acts = new MapActions(d);
    const id = acts.placeProp('prop.cargo_wooden_crate', -7, 0);
    const e = acts.doc.entities.find((q) => q.id === id) as PropEntity;
    expect(e.position[1]).toBe(settledPropY(d.terrain!, e));
  });
});
