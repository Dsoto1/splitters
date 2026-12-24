// The parapets of fronts drawn from models (map/parapets.ts) are kept from one edit to the next (map/geometry.ts roofWalls;
// MM-EDIT-GROWTH, 2026-12-24: MapMaker worked them out anew from every box of the map after every edit, wherever it was).
// Kept means the very same objects, so that nothing of them is clipped or drawn again; and never kept when anything that
// opens or shuts a way changed: a kept answer is held against one worked out from nothing.
import { describe, expect, it } from 'vitest';
import { MapEntity, buildFacades, buildMapDecor, buildMapGeometry, createRng, type Facade, type MapDocument, type WorldBox } from '../src/index.ts';
import { makeMap } from './helpers.ts';

type Tile = MapDocument['classicStructure']['tiles'][number];
type P3 = [number, number, number];
const room = (id: string, x: number, y: number, facade: Facade, z = 0): Tile => ({ id, tile: 'core.room', x, y, z, rotation: 0, options: { facade, ceiling: 'roof' } });
const town = (tiles: Tile[], entities: object[] = []): MapDocument => ({ ...makeMap(tiles), entities: entities.map((e) => MapEntity.parse(e)) });
const block = (id: string, position: P3, size: P3, more: object = {}) => ({ id, kind: 'block', position, size, yaw: 0, behaviour: 'solid', ...more });
/** Level with the roof of a room at the origin, over its north front, out to a landing. */
const PLANK = block('plank', [0, 3.75, 6], [2, 0.25, 4]);
const HALL = [room('hall', 0, 0, 'brick')];
const FAR = block('crate', [60, 0, 60], [1, 1, 1]);

const walls = (map: MapDocument): WorldBox[] => buildMapGeometry(map).filter((b) => b.kind === 'prop' && b.surface && b.sourceId.startsWith('hall'));
/** What is drawn with them (the strip of roof to the front, the posts at an opening). */
const drawn = (map: MapDocument): WorldBox[] => buildMapDecor(map).filter((b) => b.kind === 'trim' && b.sourceId.startsWith('hall') && b.min[1] > 3.9);
const all = (map: MapDocument) => ({ level: buildMapGeometry(map), trim: buildMapDecor(map), fronts: buildFacades(map) });
/** The same map worked out from nothing: other towns in between push out all that is kept of it. */
const anew = (map: MapDocument) => {
  for (let i = 0; i < 8; i++) all(town([room(`other${i}`, 30 + i, 0, 'glass')]));
  return all(map);
};
const same = (a: readonly WorldBox[], b: readonly WorldBox[]) => a.length > 0 && a.length === b.length && a.every((v, i) => v === b[i]);
const add = (map: MapDocument, ...more: object[]): MapDocument => ({ ...map, entities: [...map.entities, ...more.map((e) => MapEntity.parse(e))] });
const aims = (map: MapDocument, target: string): MapDocument => ({ ...map, logic: { ...map.logic, rules: [{ id: 'rule_one', name: '', when: {}, if: [], do: [{ target }] }] as never } });

describe('parapets kept from one edit to the next', () => {
  it('an edit elsewhere leaves them the very objects they were', () => {
    const map = town(HALL, [PLANK]);
    const edits: [string, MapDocument][] = [
      ['a crate put down far off', add(map, FAR)],
      ['a crate at the foot of the front', add(map, block('foot', [3, 0, 4.9], [1, 1, 1]))],
      ['a crate on the roof, out of the way', add(map, block('atop', [-1, 4, -1], [1, 1, 1]))],
      ['another room, far off', { ...map, classicStructure: { ...map.classicStructure, tiles: [...map.classicStructure.tiles, room('shed', 8, 8, 'none')] } }],
      ['a ladder far off', add(map, { id: 'ladder', kind: 'ladder', position: [60, 0, 64], yaw: 0, height: 4 })],
      ['a rule for a block far off', aims(add(map, FAR), 'crate')],
      ['everything on the map breakable', { ...map, metadata: { ...map.metadata, destruction: true } }],
    ];
    for (const [what, edited] of edits) {
      const [solid, trim] = [walls(map), drawn(map)];
      expect(same(walls(edited), solid), what).toBe(true);
      expect(same(drawn(edited), trim), what).toBe(true);
      expect(all(edited), what).toEqual(anew(edited));
    }
  });

  it('whatever opens or shuts a way there works them out again', () => {
    const closed = town(HALL);
    const open = town(HALL, [PLANK]);
    const count = (map: MapDocument) => walls(map).length;
    const whole = count(closed);
    expect(count(open)).toBeGreaterThan(whole);
    const across = block('rail', [0, 4, 4.4], [2.4, 1.2, 0.2]);
    const crate = { id: 'stack', kind: 'prop', model: 'kit.container.shipping', position: [60, 0, 60], yaw: 0, scale: 1, solid: true };
    expect(count(add(closed, { id: 'ladder', kind: 'ladder', position: [0, 0, 4.45], yaw: 0, height: 4.2 }))).toBeGreaterThan(whole);
    // A wall across the plank shuts the way; one that logic moves is never in the way (nothing on the map but a rule changed).
    const shut = add(open, across);
    expect(count(shut)).toBe(whole);
    expect(count(aims(shut, 'rail'))).toBe(count(open));
    expect(count(shut)).toBe(whole);
    // A lift's floor counts wherever it rests, here sixty metres down the road: the lift takes it to the roof.
    const lift = (width: number): MapDocument => add(closed, block('deck', [60, 0, 60], [width, 0.25, 3]), { id: 'lift', kind: 'mover', position: [60, 0, 60], yaw: 0, blocks: ['deck'], points: [[0, 0, 0], [-60, 3.75, -54.2]], mode: 'loop', speed: 1 });
    const narrow = lift(0.5);
    const wide = { ...narrow, entities: narrow.entities.map((e) => (e.kind === 'block' ? { ...e, size: [2, 0.25, 3] as P3 } : e)) };
    expect(count(narrow)).toBe(whole);
    expect(count(wide)).toBeGreaterThan(whole);
    expect(count(narrow)).toBe(whole);
    // One that breaks is a floor while it is there; a force field is none.
    const weak = town(HALL, [{ ...PLANK, behaviour: 'breakable' }]);
    const field = town(HALL, [{ ...PLANK, field: true }]);
    expect(count(weak)).toBeGreaterThan(whole);
    expect(count(field)).toBe(whole);
    // The same with things that everybody can shoot apart: a prop is no floor to walk in on then.
    const prop = add(closed, { ...crate, position: [0, 0, 4.36 + 1.3] });
    const top = Math.max(...buildMapGeometry(prop).filter((b) => b.sourceId === 'stack').map((b) => b.max[1]));
    const under = { ...prop, entities: prop.entities.map((e) => (e.id === 'stack' ? { ...e, position: [e.position[0], 4 - top, e.position[2]] as P3 } : e)) } as MapDocument;
    const broken: MapDocument = { ...under, metadata: { ...under.metadata, destruction: true } };
    expect(count(under)).toBeGreaterThan(whole);
    expect(count(broken)).toBe(whole);
    for (const map of [closed, open, shut, aims(shut, 'rail'), narrow, wide, weak, field, under, broken]) expect(all(map)).toEqual(anew(map));
  });

  it('so does a tile put beside them, and a side that is opened', () => {
    const map = town(HALL);
    const whole = walls(map).length;
    const tiles = (list: Tile[]): MapDocument => ({ ...map, classicStructure: { ...map.classicStructure, tiles: list } });
    // A floor on the next level, right up to the north front: one walks in from it over the whole side.
    const deck: Tile = { id: 'deck', tile: 'core.platform', x: 0, y: 1, z: 1, rotation: 0 };
    const beside = tiles([...HALL, deck]);
    expect(walls(beside).length).toBeLessThan(whole);
    expect(walls(map).length).toBe(whole);
    // The north side open: no front there, and no parapet, but the same corner columns.
    const open = tiles([{ ...HALL[0]!, edges: { '0,0,0:N': 'open' } }]);
    expect(walls(open).length).toBeLessThan(whole);
    expect(walls(map).length).toBe(whole);
    // A low wall wears the front as well, and with it the corners have their columns; an open side has none.
    const east = (style: string) => tiles([{ ...HALL[0]!, edges: { '0,0,0:E': style } } as Tile]);
    expect(walls(east('half')).length).toBeGreaterThan(walls(east('open')).length);
    expect(walls(east('open')).length).toBeLessThan(walls(east('half')).length);
    for (const m of [beside, open, east('half'), east('open'), map]) expect(all(m)).toEqual(anew(m));
  });

  it('two hundred edits in a small town, one after the other: always as worked out from nothing', () => {
    const rng = createRng(2412);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rng() * list.length)]!;
    const between = (a: number, b: number) => Math.round((a + rng() * (b - a)) * 20) / 20;
    const fronts = ['brick', 'storefront', 'plaster', 'hull', 'glass', 'neon'] as const;
    const tiles = [room('hall_a', 0, 0, 'brick'), room('hall_b', 1, 0, 'brick'), room('hall_c', 0, 2, 'plaster'), room('hall_d', 3, 0, 'neon'), room('hall_e', 3, 0, 'neon', 1), room('yard', 1, 2, 'none')];
    let map = town(tiles);
    let n = 0;
    const thing = (): object => {
      const id = `thing_${n++}`;
      // Somewhere round the houses (their roofs at 4 m and 8 m), one in three far away from them.
      const far = rng() < 0.33 ? 100 : 0;
      const [x, z] = [between(-8, 32) + far, between(-8, 24)];
      const roof = pick([4, 4, 8]);
      const kind = pick(['plank', 'plank', 'plank', 'rail', 'ladder', 'lift', 'loose'] as const);
      const yaw = pick([0, 0, Math.PI / 2, 0.4]);
      if (kind === 'ladder') return { id, kind: 'ladder', position: [x, roof - 4, z], yaw: pick([0, Math.PI / 2, Math.PI, -Math.PI / 2]), height: pick([4, 4.4]), width: pick([0.9, 2.4]) };
      if (kind === 'rail') return block(id, [x, roof, z], [between(0.2, 3), between(0.3, 1.4), 0.2], { yaw });
      if (kind === 'loose') return block(id, [x, roof - 0.25, z], [between(1, 4), 0.25, between(1, 4)], { yaw, behaviour: pick(['breakable', 'crumble', 'trapdoor']) });
      return block(id, [x, roof - 0.25, z], [between(1, 6), 0.25, between(1, 6)], { yaw });
    };
    let [kept, changed] = [0, 0];
    for (let step = 0; step < 200; step++) {
      const what = rng();
      const before = walls(map);
      const { entities } = map;
      const blocks = entities.filter((e) => e.kind === 'block');
      if (what < 0.42 || entities.length < 4) map = add(map, thing());
      else if (what < 0.56) {
        const gone = pick(entities);
        map = { ...map, entities: entities.filter((e) => e !== gone) };
      } else if (what < 0.7) {
        const e = pick(entities);
        const to = [between(-8, 32), e.position[1], between(-8, 24)] as P3;
        map = { ...map, entities: entities.map((o) => (o === e ? ({ ...o, position: to } as typeof o) : o)) };
      } else if (what < 0.77) map = aims(map, blocks.length ? pick(blocks).id : 'none');
      else if (what < 0.8) map = { ...map, metadata: { ...map.metadata, destruction: !map.metadata.destruction } };
      else if (what < 0.86 && blocks.length) {
        const rides = pick(blocks);
        const id = `lift_${n++}`;
        map = add(map, { id, kind: 'mover', position: rides.position, yaw: 0, blocks: [rides.id], points: [[0, 0, 0], [0, pick([-2, 2]), pick([0, 1.5])]], mode: 'loop', speed: 1 });
      } else {
        const t = Math.floor(rng() * tiles.length);
        const how = rng();
        const old = map.classicStructure.tiles;
        const list =
          how < 0.4
            ? old.map((o, i) => (i === t ? { ...o, options: { ...o.options, facade: pick(fronts) } } : o))
            : how < 0.7
              ? old.map((o, i) => (i === t ? { ...o, edges: { [`0,0,0:${pick(['N', 'E', 'S', 'W'])}`]: pick(['open', 'door', 'window'] as const) } } : o))
              : old.length > tiles.length
                ? old.slice(0, tiles.length)
                : [...old, { id: `deck_${n++}`, tile: 'core.platform', x: pick([-1, 0, 1, 2]), y: 1, z: 1, rotation: 0 } as Tile];
        map = { ...map, classicStructure: { ...map.classicStructure, tiles: list } };
      }
      const now = all(map);
      const after = walls(map);
      if (same(before, after)) kept++;
      else changed++;
      expect(now, `after edit ${step}`).toEqual(anew(map));
      // (Worked out again, so that the next edit starts from what is kept.)
      all(map);
    }
    // Both happened often: the test would say nothing if the ways never changed, or if nothing was ever kept.
    expect(changed).toBeGreaterThan(40);
    expect(kept).toBeGreaterThan(40);
  });
});
