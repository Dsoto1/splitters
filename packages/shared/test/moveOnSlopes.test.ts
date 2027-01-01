// On a slope, what is moved, turned, copied or pasted stays together and on the ground. Only a prop near the ground was
// bedded again where it landed: the crate on a table, the light of a lamp post, a pickup and a player start kept the height
// they had, and so did every prop of a copy or of a group turned round, metres over the ground or under it.
import { describe, expect, it } from 'vitest';
import {
  applyCommand,
  builtInSetPieces,
  copySelection,
  duplicateCommand,
  flipCommand,
  getProp,
  mirrorCommand,
  mirrorHalfCommand,
  newMapDocument,
  newTerrain,
  parseClipboard,
  pasteCommand,
  reseatCommand,
  roomCommand,
  rotateCommand,
  seatCommand,
  settledPropY,
  structureDatum,
  terrainHeightAt,
  transformCommand,
  withStructuresReseated,
  type EditCommand,
  type MapDocument,
  type MapEntity,
  type PropEntity,
  type Selection,
} from '../src/index.ts';
import { block } from './kit20.ts';

const lib = builtInSetPieces();
const cmd = (c: EditCommand | { error: string }): EditCommand => {
  if ('error' in c) throw new Error(c.error);
  return c;
};
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error((r as { error: string }).error);
  return r as T;
};
const high = (model: string): number => getProp(model)!.size[1];
const prop = (id: string, model: string, x: number, y: number, z: number): PropEntity => ({ id, kind: 'prop', model, position: [x, y, z], yaw: 0, scale: 1, solid: true, tint: null });
const light = (id: string, x: number, y: number, z: number): MapEntity => ({ id, kind: 'light', position: [x, y, z], yaw: 0, color: '#fff1d6', intensity: 1, range: 10, fixture: 'ceiling' }) as MapEntity;
const things = (...ids: string[]): Selection => ({ tiles: [], entities: ids });

/** Open ground that rises 1 m every 8 m to the east. */
function hill(...entities: MapEntity[]): MapDocument {
  const doc = newMapDocument('Hill', new Date(0));
  const t = newTerrain(96, 2);
  const terrain = { ...t, heights: t.heights.map((_, i) => Math.round((100 * (t.origin[0] + (i % t.cols) * t.spacing)) / 8 - t.baseY * 100)) };
  return { ...doc, classicStructure: { ...doc.classicStructure, tiles: [] }, terrain, entities };
}
const ground = (x: number, z = 3): number => terrainHeightAt(hill().terrain!, x, z)!;
/** A prop bedded on the hill at (x, 3). */
const bedded = (id: string, model: string, x: number, z = 3): PropEntity => {
  const e = prop(id, model, x, 0, z);
  return { ...e, position: [x, settledPropY(hill().terrain!, e)!, z] };
};
/** How far each thing rose. */
const rose = (was: MapDocument, now: MapDocument): Record<string, number> => Object.fromEntries(was.entities.map((e, i) => [e.id, Math.round((now.entities[i]!.position[1] - e.position[1]) * 100) / 100]));
const east = (doc: MapDocument, sel: Selection, metres: number): MapDocument => applyCommand(doc, cmd(transformCommand(doc, sel, { by: { metres: [metres, 0, 0] } }, undefined, lib)));

describe('moved up a slope', () => {
  it('a stack goes up as one: each on what it stood on, however high', () => {
    const bale = bedded('bale', 'prop.straw_bale', 2);
    const top = bale.position[1] + high('prop.straw_bale');
    const crate = prop('crate', 'prop.ammo_crate', 2, top, 3);
    const box = prop('box', 'prop.ammo_crate', 2.1, top + high('prop.ammo_crate'), 3);
    const doc = hill(box, crate, bale);
    const after = east(doc, things('bale', 'crate', 'box'), 16);
    expect(rose(doc, after)).toEqual({ bale: 2, crate: 2, box: 2 });
    expect(after.entities[2]!.position[1]).toBe(settledPropY(doc.terrain!, after.entities[2] as PropEntity));
    // The crate alone, off its bale: at its height, as before.
    expect(rose(doc, east(doc, things('crate'), 16))).toEqual({ bale: 0, crate: 0, box: 0 });
  });

  it('a lamp post takes its light along; a light on its own keeps its height', () => {
    const post = bedded('post', 'prop.hb_lamp_post', 2);
    const doc = hill(post, light('lamp', 2.3, post.position[1] + 4, 3), light('sky', 30, 9, 3));
    expect(rose(doc, east(doc, things('post', 'lamp', 'sky'), 16))).toEqual({ post: 2, lamp: 2, sky: 0 });
    expect(rose(doc, east(doc, things('lamp'), 16))).toEqual({ post: 0, lamp: 0, sky: 0 });
  });

  it('a pickup, a player start and a barrel stay on the ground, at the height they had over it', () => {
    const at = (x: number, over: number): [number, number, number] => [x, Math.round((ground(x) + over) * 1000) / 1000, 3];
    const doc = hill(
      { id: 'health', kind: 'pickup', position: at(2, 0), pickup: 'health', respawnSeconds: 20 } as unknown as MapEntity,
      { id: 'start', kind: 'spawn', position: at(4, 0.05), yaw: 0, faction: null } as MapEntity,
      { id: 'barrel', kind: 'destructible', model: 'barrel', position: at(6, 0), yaw: 0, health: null, explosiveOnly: false } as MapEntity,
      { id: 'hung', kind: 'pickup', position: at(8, 2), pickup: 'health', respawnSeconds: 20 } as unknown as MapEntity,
    );
    expect(rose(doc, east(doc, things('health', 'start', 'barrel', 'hung'), 16))).toEqual({ health: 2, start: 2, barrel: 2, hung: 0 });
  });

  it('a pickup that hovers hovers as high over the ground, or over the floor it comes to', () => {
    // Two floors of 6 m, their tops 15 cm over the ground at their middles, and open ground between and past them.
    const floor = (id: string, x: number): MapEntity => block(id, [x, ground(x) + 0.15 - 0.3, 3], { size: [6, 0.3, 6] });
    const gun = (x: number, y: number): MapEntity => ({ id: 'gun', kind: 'pickup', position: [x, y, 3], pickup: 'health', respawnSeconds: 20 }) as unknown as MapEntity;
    const over = ground(0) + 0.15;
    const doc = hill(floor('low', 0), floor('high', 16), gun(0, over + 0.3));
    const height = (d: MapDocument): number => d.entities[2]!.position[1];
    expect(height(east(doc, things('gun'), 1))).toBeCloseTo(over + 0.3, 3);
    expect(height(east(doc, things('gun'), 16))).toBeCloseTo(ground(16) + 0.15 + 0.3, 3);
    const out = east(doc, things('gun'), 8);
    expect(height(out)).toBeCloseTo(ground(8) + 0.3, 3);
    expect(height(east(out, things('gun'), 8))).toBeCloseTo(ground(16) + 0.15 + 0.3, 3);
    expect(height(east(out, things('gun'), 16))).toBeCloseTo(ground(24) + 0.3, 3);
  });

  it('what hangs on a prop goes with it', () => {
    // A sign on the side of an outhouse, over the ground.
    const hut = bedded('hut', 'prop.outhouse', 2);
    const [, , deep] = getProp('prop.outhouse')!.size;
    const sign = prop('sign', 'prop.wanted_board', 2, hut.position[1] + 1, 3 + deep / 2 + 0.05);
    const doc = hill(hut, sign);
    expect(rose(doc, east(doc, things('hut', 'sign'), 16))).toEqual({ hut: 2, sign: 2 });
  });
});

/** Every prop of these on the ground, as placing it there would put it. */
const onTheGround = (doc: MapDocument, ids: readonly string[]): void => {
  for (const id of ids) {
    const e = doc.entities.find((q) => q.id === id) as PropEntity;
    expect([id, e.position[1]]).toEqual([id, settledPropY(doc.terrain!, e)]);
  }
};
/** A bale with a crate on it, and a lamp post 8 m to the east with its light: each thing's height over what it stands on. */
const camp = (): { doc: MapDocument; all: Selection; over: (doc: MapDocument, ids?: readonly string[]) => number[] } => {
  const bale = bedded('bale', 'prop.straw_bale', 2);
  const crate = prop('crate', 'prop.ammo_crate', 2, bale.position[1] + high('prop.straw_bale'), 3);
  const post = bedded('post', 'prop.hb_lamp_post', 10);
  const doc = hill(bale, crate, post, light('lamp', 10.3, post.position[1] + 4, 3));
  const over = (d: MapDocument, ids: readonly string[] = ['bale', 'crate', 'post', 'lamp']): number[] => {
    const [b, c, p, l] = ids.map((id) => d.entities.find((e) => e.id === id)!.position[1]);
    return [c! - b!, l! - p!].map((v) => Math.round(v * 100) / 100);
  };
  return { doc, all: things('bale', 'crate', 'post', 'lamp'), over };
};

describe('turned, mirrored and copied on a slope', () => {
  it('several turned round their middle stand on the ground there, each with what is on it; one alone turns where it stands', () => {
    const { doc, all, over } = camp();
    const turned = applyCommand(doc, cmd(rotateCommand(doc, all, undefined, { library: lib })));
    expect(turned.entities.map((e) => e.position[0])).not.toEqual(doc.entities.map((e) => e.position[0]));
    onTheGround(turned, ['bale', 'post']);
    expect(over(turned)).toEqual(over(doc));
    const one = applyCommand(doc, cmd(rotateCommand(doc, things('post'), undefined, { library: lib })));
    expect(one.entities.map((e) => e.position)).toEqual(doc.entities.map((e) => e.position));
  });

  it('flipped over, and mirrored as a copy, too', () => {
    const { doc, all, over } = camp();
    const flipped = applyCommand(doc, ok(flipCommand(doc, all, 'eastWest')).command);
    expect(flipped.entities[0]!.position[0]).toBeGreaterThan(9);
    onTheGround(flipped, ['bale', 'post']);
    expect(over(flipped)).toEqual(over(doc));
    const r = ok(mirrorCommand(doc, all, { across: 'eastWest', at: [20, 0] }, { copy: true }));
    const both = applyCommand(doc, r.command);
    onTheGround(both, [r.selection.entities[0]!, r.selection.entities[2]!]);
    expect(over(both, r.selection.entities)).toEqual(over(doc));
  });

  it('half the map mirrored: on the ground of the other half, or on this half’s where the ground is mirrored too', () => {
    const { doc, over } = camp();
    for (const ground of [false, true]) {
      const r = ok(mirrorHalfCommand(doc, { across: 'eastWest', at: [0, 0] }, 'east', { ground }));
      const both = applyCommand(doc, r.command);
      onTheGround(both, ['bale', 'post', r.selection.entities[0]!, r.selection.entities[2]!]);
      expect(over(both, r.selection.entities)).toEqual(over(doc));
      const up = both.entities[4]!.position[1] - both.entities[0]!.position[1];
      expect(Math.abs(up) < 0.05).toBe(ground);
    }
  });

  it('duplicated: the copies stand on the ground beside', () => {
    const { doc, all, over } = camp();
    const r = ok(duplicateCommand(doc, all));
    const after = applyCommand(doc, r.command);
    expect(after.entities[4]!.position[0]).toBe(10);
    onTheGround(after, [r.selection.entities[0]!, r.selection.entities[2]!]);
    expect(over(after, r.selection.entities)).toEqual(over(doc));
  });

  it('pasted: on the ground where they land, whatever level is edited; on another map too; a copy made before keeps its heights', () => {
    const { doc, all, over } = camp();
    const clip = ok(copySelection(doc, all));
    const again = parseClipboard(JSON.parse(JSON.stringify(clip)))!;
    for (const level of [0, 1]) {
      const r = ok(pasteCommand(doc, again, [4, 1], level));
      const after = applyCommand(doc, r.command);
      onTheGround(after, [r.selection.entities[0]!, r.selection.entities[2]!]);
      expect(over(after, r.selection.entities)).toEqual(over(doc));
    }
    // Onto a flat map, and onto a floor of the level edited there.
    const flat: MapDocument = { ...hill(block('deck', [32, 3.7, 8], { size: [24, 0.3, 24] })), terrain: newTerrain(96, 2) };
    const low = ok(pasteCommand(flat, again, [-2, 1], 0));
    onTheGround(applyCommand(flat, low.command), [low.selection.entities[0]!, low.selection.entities[2]!]);
    const up = ok(pasteCommand(flat, again, [4, 1], 1));
    const deck = applyCommand(flat, up.command);
    expect(up.selection.entities.map((id) => deck.entities.find((e) => e.id === id)!.position[1]).filter((_, i) => i % 2 === 0)).toEqual([4, 4]);
    expect(over(deck, up.selection.entities)).toEqual(over(doc));
    // (Without the note of how they stood.)
    const { stood: _stood, ...before } = again;
    void _stood;
    const old = ok(pasteCommand(doc, before as typeof again, [4, 1], 0));
    expect(applyCommand(doc, old.command).entities.slice(4).map((e) => e.position[1])).toEqual(doc.entities.map((e) => e.position[1]));
  });

  it('a house that snaps to the ground takes what is in it along: moved, turned, flipped, copied and pasted', () => {
    const start = hill();
    const room = applyCommand(start, ok(roomCommand(start, { x0: 0, y0: 0, x1: 3, y1: 1 }, 0)).command);
    const house = room.setPieces![0]!.id;
    const seated = applyCommand(room, cmd(seatCommand(room, house, { mode: 'snap', at: 'average' })));
    const floor = structureDatum(seated.setPieces![0]!);
    // On its floor, on what stands there, under its ceiling, in the middle of the room; and a bush on the lawn beside.
    const desk = prop('desk', 'prop.straw_bale', 4, floor, 2);
    const doc: MapDocument = { ...seated, entities: [desk, prop('book', 'prop.ammo_crate', 4, floor + high('prop.straw_bale'), 2), light('lamp', 8, floor + 3.2, 3), { id: 'gun', kind: 'pickup', position: [10, floor + 0.6, 3], pickup: 'health', respawnSeconds: 20 } as unknown as MapEntity, bedded('bush', 'prop.straw_bale', 8, 14)] };
    const all: Selection = { tiles: [], entities: doc.entities.map((e) => e.id), setPieces: [house] };
    const inside = (d: MapDocument, id: string, entities: readonly string[]): number[] => entities.slice(0, 4).map((e) => Math.round((d.entities.find((q) => q.id === e)!.position[1] - structureDatum(d.setPieces!.find((p) => p.id === id)!)) * 100) / 100);
    const as = inside(doc, house, all.entities);
    const rises = (d: MapDocument, id = house): number => structureDatum(d.setPieces!.find((p) => p.id === id)!) - floor;
    const check = (d: MapDocument, id: string, entities: readonly string[]): void => {
      expect(inside(d, id, entities)).toEqual(as);
      onTheGround(d, [entities[4]!]);
      expect(applyCommand(d, reseatCommand(d) ?? { kind: 'batch', commands: [] }).setPieces).toEqual(d.setPieces);
    };
    const moved = applyCommand(doc, cmd(transformCommand(doc, all, { by: { cells: [3, 0, 0] } }, undefined, lib)));
    expect(rises(moved)).toBeCloseTo(3, 1);
    check(moved, house, all.entities);
    const turned = applyCommand(doc, cmd(rotateCommand(doc, all, undefined, { library: lib })));
    check(turned, house, all.entities);
    check(applyCommand(doc, ok(flipCommand(doc, all, 'eastWest')).command), house, all.entities);
    for (const r of [ok(duplicateCommand(doc, all)), ok(pasteCommand(doc, ok(copySelection(doc, all)), [5, 1], 0)), ok(mirrorCommand(doc, all, { across: 'eastWest', at: [20, 0] }, { copy: true }))]) {
      const after = applyCommand(doc, r.command);
      expect(rises(after, r.selection.setPieces![0]!)).toBeGreaterThan(1.5);
      check(after, r.selection.setPieces![0]!, r.selection.entities);
    }
  });
});

describe('a house that goes up or down', () => {
  /** A house of four bays by two that snaps to flat ground: a bale on its floor with a crate on it, a lamp under its ceiling, a sign on its wall outside, and a bush beside it. */
  const home = (): MapDocument => {
    const flat: MapDocument = { ...hill(), terrain: newTerrain(96, 2) };
    const room = applyCommand(flat, ok(roomCommand(flat, { x0: 0, y0: 0, x1: 3, y1: 1 }, 0)).command);
    const seated = applyCommand(room, cmd(seatCommand(room, room.setPieces![0]!.id, { mode: 'snap', at: 'average' })));
    expect(structureDatum(seated.setPieces![0]!)).toBe(0);
    return { ...seated, entities: [prop('desk', 'prop.straw_bale', 4, 0, 2), prop('book', 'prop.ammo_crate', 4, high('prop.straw_bale'), 2), light('lamp', 8, 3.2, 3), prop('sign', 'prop.mv_shop_sign', 4, 2.2, 4.3), prop('bush', 'prop.straw_bale', 4, -0.03, 14)] };
  };

  it('given a height of its own it takes what is in it along, and what hangs on it', () => {
    const doc = home();
    const id = doc.setPieces![0]!.id;
    const up = applyCommand(doc, cmd(seatCommand(doc, id, { mode: 'free' }, 3)));
    expect(rose(doc, up)).toEqual({ desk: 3, book: 3, lamp: 3, sign: 3, bush: 0 });
    // Back on the ground.
    expect(rose(doc, applyCommand(up, cmd(seatCommand(up, id, { mode: 'snap', at: 'average' }))))).toEqual({ desk: 0, book: 0, lamp: 0, sign: 0, bush: 0 });
  });

  it('and so it does when the ground is raised or lowered under it', () => {
    const doc = home();
    for (const by of [2, -1.5]) {
      const terrain = { ...doc.terrain!, heights: doc.terrain!.heights.map((h) => h + by * 100) };
      const now = applyCommand(doc, withStructuresReseated(doc, { kind: 'setTerrain', before: doc.terrain, after: terrain }));
      expect(structureDatum(now.setPieces![0]!)).toBe(by);
      expect(rose(doc, now)).toEqual({ desk: by, book: by, lamp: by, sign: by, bush: 0 });
    }
  });
});
