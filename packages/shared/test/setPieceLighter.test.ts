// The dorm pieces' lighter choices (St. Jasper's, 2026-12; owner: "Free space before expanding the remaining interiors.
// Reuse building pieces ... where it has no effect on play"): a room's bunk, desks and closet fronts as one prop
// (kit.room.cadet, in a mirrored bay kit.room.cadet_mirrored; tools/content/kit/set.mjs) and its inner walls in one with the floor's tile (core.room_pair). They
// save a map's props, blocks and entities and must change nothing else: every solid box stands where it stood, of the
// same stuff, and a shot meets the same triangles.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommand, buildMapDecor, buildMapGeometry, builtInSetPieces, coreCatalog, expandSetPieces, faceSlot, getKitFamily, getProp, initPhysics, isListedTile, loadMap, mapTerrainMesh, navLinks, newTerrain, passageLinks, PhysicsWorld, propBoxes, resolveSurface, serializeMap, structurePaintCommand, structurePaintTarget, visibleFaces,
  type MapDocument, type Rotation, type StructureTarget, type Vec3, type WorldBox,
} from '../src/index.ts';
import { Match, NavWorld, initNavigation } from '../src/match.ts';
import { propMaterial } from '../src/sim/gunplay.ts';
import { glbShotMesh } from '../src/sim/propShotShapes.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const library = builtInSetPieces();
type Entity = MapDocument['entities'][number];
type Prop = Extract<Entity, { kind: 'prop' }>;

/** A bay by itself on a lawn, as MapMaker has it (the piece whole) and, below, loaded for play. */
function placed(piece: string, options: Record<string, string>, rotation: Rotation = 0, mirror = false): MapDocument {
  const map = makeMap([{ id: 'home', tile: 'core.room', x: -20, y: -20, z: 0, rotation: 0 }], [[-160, 0, -160]]);
  return { ...map, setPieces: [{ id: 'piece', piece, x: 0, y: 0, z: 0, rotation, mirror, pack: 'collegiate', overrides: { options } }], terrain: newTerrain(200, 2, [0, 0], 'grass') };
}

function bay(piece: string, options: Record<string, string>, rotation: Rotation = 0, mirror = false): MapDocument {
  const r = loadMap(serializeMap(placed(piece, options, rotation, mirror)));
  if (!r.ok) throw new Error(r.issues.filter((i) => i.severity === 'error').map((i) => i.message).join('; '));
  return r.map;
}

/**
 * Everything solid in a map: its kind, what it is made of, what may pass or break it, and its corners in the world (m, and a turn that isn't a quarter).
 * One thing is read over: the five walls of the room tile (core.room_pair) count as walls, the blocks they stand in for as floors, like every
 * solid block. Those five (`tile`) are compared as the blocks they were; every other box keeps the kind it has.
 */
function solid(map: MapDocument): { what: string; at: number[]; tile: boolean }[] {
  const by = new Map(map.entities.map((e) => [e.id, e]));
  const pairs = new Set(map.classicStructure.tiles.flatMap((t) => (t.tile.startsWith('core.room_pair') ? [t.id] : [])));
  const row = (b: WorldBox, breaks: boolean) => {
    let [x0, y0, z0] = b.min;
    let [x1, y1, z1] = b.max;
    let yaw = b.yaw ?? 0;
    const q = Math.round(yaw / (Math.PI / 2));
    if (Math.abs(yaw - (q * Math.PI) / 2) < 1e-4) {
      yaw = 0;
      if (q & 1) {
        const [cx, cz, hx, hz] = [(x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2];
        [x0, x1, z0, z1] = [cx - hz, cx + hz, cz - hx, cz + hx];
      }
    }
    const e = by.get(b.sourceId);
    const stuff = b.surface?.material ? `${b.surface.material} ${b.surface.tint ?? ''}` : e?.kind === 'prop' ? propMaterial(e.model) : 'the theme';
    const tile = pairs.has(b.sourceId) && b.kind === 'wall' && b.surface?.material === 'core.pbr_plaster_white';
    return { what: [tile ? 'floor' : b.kind, stuff, b.navThrough ? 'walk through' : '', b.step ? 'step' : '', b.lattice ? 'lattice' : '', breaks ? 'breaks' : ''].join('|'), at: [x0, y0, z0, x1, y1, z1, yaw], tile };
  };
  return [...buildMapGeometry(map).map((b) => row(b, false)), ...propBoxes(map, true).map((b) => row(b, true))];
}

/** The boxes of `a` that `b` lacks, a millimetre's difference allowed. */
function missing(a: ReturnType<typeof solid>, b: ReturnType<typeof solid>): string[] {
  const left = [...b];
  const out: string[] = [];
  for (const r of a) {
    const k = left.findIndex((s) => s.what === r.what && s.at.every((v, i) => Math.abs(v - r.at[i]!) < 0.001));
    if (k < 0) out.push(`${r.what} ${r.at.map((v) => v.toFixed(3)).join(' ')}`);
    else left.splice(k, 1);
  }
  return out;
}

const props = (map: MapDocument) => map.entities.filter((e): e is Prop => e.kind === 'prop' && e.id.startsWith('sp_'));
const blocks = (map: MapDocument) => map.entities.filter((e) => e.kind === 'block' && e.id.startsWith('sp_'));

/** Each piece: the parts it had before these choices, its rooms, and what each choice saves. */
const PIECES = {
  'setpiece.dorm_bay': { parts: 71, rooms: 4, walls: 10 },
  'setpiece.dorm_bay_closed': { parts: 65, rooms: 4, walls: 10 },
  'setpiece.dorm_corner_bay': { parts: 89, rooms: 3, walls: 0 },
  'setpiece.dorm_entry_bay': { parts: 51, rooms: 2, walls: 5 },
} as const;
const HEAVY = { roomDoors: 'slim', furniture: 'paired' };

for (const [piece, { parts, rooms, walls }] of Object.entries(PIECES)) {
  describe(`${piece}: its lighter choices`, () => {
    const light = { roomDoors: walls ? 'slim_room' : 'slim', furniture: 'set' };

    it('stop players, bots and shots in exactly the same places, in every turn and mirrored', () => {
      for (const mirror of [false, true]) {
        for (const rotation of [0, 1, 2, 3] as const) {
          const [before, after] = [solid(bay(piece, HEAVY, rotation, mirror)), solid(bay(piece, light, rotation, mirror))];
          expect(before.length).toBeGreaterThan(80);
          expect([before, after].map((boxes) => boxes.filter((b) => b.tile).length)).toEqual([0, walls]);
          expect(missing(before, after), `turn ${rotation}${mirror ? ', mirrored' : ''}: gone`).toEqual([]);
          expect(missing(after, before), `turn ${rotation}${mirror ? ', mirrored' : ''}: new`).toEqual([]);
        }
      }
    });

    it('stand the same furniture in the same places', () => {
      for (const mirror of [false, true]) {
        const [before, after] = [props(bay(piece, HEAVY, 0, mirror)), props(bay(piece, light, 0, mirror))];
        const model = mirror ? 'kit.room.cadet_mirrored' : 'kit.room.cadet';
        const sets = after.filter((p) => p.model === model);
        expect(sets).toHaveLength(rooms);
        const at = (p: Prop, [x, y, z]: readonly number[], turn: number) => {
          const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
          return { x: p.position[0] + x! * c + z! * s, y: p.position[1] + y!, z: p.position[2] - x! * s + z! * c, yaw: p.yaw + (turn * Math.PI) / 2 };
        };
        const held = sets.flatMap((p) => SETS[model]!.variants[p.variant ?? 0]!.set.of.map((o) => ({ model: o.prop, variant: o.variant, ...at(p, o.at, o.turn ?? 0) })));
        const gone = before.filter((p) => !after.some((q) => q.model === p.model && q.position.every((v, i) => Math.abs(v - p.position[i]!) < 1e-6)));
        expect(gone).toHaveLength(held.length);
        for (const p of gone) {
          const same = held.find((h) => h.model === p.model && h.variant === (p.variant ?? 0) && Math.hypot(h.x - p.position[0], h.y - p.position[1], h.z - p.position[2]) < 0.001 && Math.cos(h.yaw - p.yaw) > 0.999999);
          expect(same, `${p.model} at ${p.position.join(', ')}${mirror ? ', mirrored' : ''}`).toBeTruthy();
        }
      }
    });

    it('cost a map less, and nothing changes for a map that has not asked for them', () => {
      const [before, after] = [bay(piece, HEAVY), bay(piece, light)];
      expect(props(before).length - props(after).length).toBe(rooms * 2);
      expect(blocks(before).length - blocks(after).length).toBe(walls);
      expect(before.entities.length - after.entities.length).toBe(rooms * 2 + walls);
      // Every part from before stands at its number, and the new ones come after them.
      const def = library.pieces.get(piece)!;
      // (The bedroom for four, a look of the south room, is furnished with the same set: it isn't one of the lighter choices.)
      // (Nor is what One piece a room, its open door with it brings: tested below; nor the corner bay's other layout, nor a solid wall outside the shut rooms.)
      const lighter = def.parts.map((p) => (p.when?.south === 'cadets_four' || p.when?.furniture === 'set_door' || p.when?.corner === 'washroom' || p.when?.shut === 'wall' ? false : p.kind === 'prop' ? p.model === 'kit.room.cadet' && p.mirrorModel === 'kit.room.cadet_mirrored' : p.kind === 'tile' && p.tile === 'core.room_pair'));
      const added = lighter.filter(Boolean).length;
      expect(added).toBeGreaterThan(0);
      // (What a later choice brings stands behind those.)
      expect(lighter.slice(parts, parts + added)).toEqual(Array(added).fill(true));
      for (const p of def.parts.slice(0, parts)) expect(p.kind === 'prop' ? p.model : p.kind === 'tile' ? p.tile : '').not.toMatch(/kit\.room\.cadet|core\.room_pair/);
      for (const o of def.options!) expect(['set', 'slim_room'], o.name).not.toContain(o.choices[0]!.value);
      const first = bay(piece, {});
      expect(props(first).some((p) => p.model === 'kit.room.cadet')).toBe(false);
      expect(first.classicStructure.tiles.some((t) => t.tile === 'core.room_pair')).toBe(false);
    });
  });
}

/** The rooms whose door stands open: with One piece a room, its open door with it, that door is part of the room's piece. */
const OPEN_ROOMS = { 'setpiece.dorm_bay': 4, 'setpiece.dorm_bay_closed': 2, 'setpiece.dorm_corner_bay': 3, 'setpiece.dorm_entry_bay': 2 } as const;

for (const [piece, rooms] of Object.entries(OPEN_ROOMS)) {
  it(`${piece}: a room and its open door as one piece stop everything where the two did, keep the bots' links, and cost a prop less a room`, () => {
    const links = (map: MapDocument) => passageLinks(map.entities).map((l) => [l.start, l.end].map((q) => [q.x, q.y, q.z].map((v) => (Math.round(v * 100) / 100 || 0).toFixed(2)).join(' ')).join(' to ')).sort();
    const def = library.pieces.get(piece)!;
    const south = def.options!.find((o) => o.name === 'south')?.choices.map((c) => c.value) ?? [null];
    const slim = PIECES[piece as keyof typeof PIECES].walls ? ['slim', 'slim_room'] : ['slim'];
    for (const mirror of [false, true]) {
      for (const rotation of [0, 1, 2, 3] as const) {
        for (const roomDoors of rotation === 0 ? [...slim, 'wide'] : slim.slice(-1)) {
          for (const room of rotation === 0 ? south : south.slice(0, 1)) {
            const o = { roomDoors, ...(room ? { south: room } : {}) };
            const [two, one] = [bay(piece, { ...o, furniture: 'set' }, rotation, mirror), bay(piece, { ...o, furniture: 'set_door' }, rotation, mirror)];
            const where = `${JSON.stringify(o)}, turn ${rotation}${mirror ? ', mirrored' : ''}`;
            // (One thing differs, for bots only: a prop with a passage is cut out of their ground with 0.5 m round it, not kept off 0.8 m
            // like a wall (WorldBox.navThrough), and here that is the whole room's furniture, not the door's leaf alone.)
            const [a, b] = [solid(two), solid(one)].map((boxes) => boxes.map((q) => ({ ...q, what: q.what.replace('|walk through|', '||') })));
            expect([missing(a!, b!), missing(b!, a!)], where).toEqual([[], []]);
            expect(links(one), where).toEqual(links(two));
            // Bots get into every such room, from the hall to the floor between the desks and the bunk (the piece's own middle).
            if (rotation === 0 && roomDoors !== 'wide') {
              const nav = NavWorld.build(buildMapGeometry(one), mapTerrainMesh(one), navLinks(one.entities, new PhysicsWorld(buildMapGeometry(one), mapTerrainMesh(one))));
              for (const q of props(one).filter((e) => e.model.startsWith('kit.room.cadet_door'))) {
                const [x, y, z] = q.position;
                const hall = passageLinks([q])[0]!;
                const out = Math.hypot(hall.start.x - x, hall.start.z - z) > Math.hypot(hall.end.x - x, hall.end.z - z) ? hall.start : hall.end;
                const path = nav.findPath(out, { x, y, z });
                expect(path && Math.hypot(path.at(-1)!.x - x, path.at(-1)!.z - z), `${where}: into the room at ${x}, ${z}`).toBeLessThan(0.6);
              }
              nav.destroy();
            }
            const kept = room && !['cadets', 'cadets_four'].includes(room) ? rooms - 2 : rooms;
            expect(props(two).length - props(one).length, where).toBe(roomDoors === 'wide' ? 0 : kept);
            expect(props(one).filter((q) => q.model.startsWith('kit.room.cadet_door')).map((q) => q.model), where).toEqual(Array(roomDoors === 'wide' ? 0 : kept).fill(mirror ? 'kit.room.cadet_door_mirrored' : 'kit.room.cadet_door'));
          }
        }
      }
    }
  });
}

/** Two rooms beside each other as one piece (Furniture: One piece for two rooms): how many pairs each piece has. */
const ROOM_PAIRS = { 'setpiece.dorm_bay': 2, 'setpiece.dorm_bay_closed': 2, 'setpiece.dorm_entry_bay': 1 } as const;

for (const [piece, pairs] of Object.entries(ROOM_PAIRS)) {
  it(`${piece}: two rooms' furniture as one piece stands and stops as the two did, in every turn and mirrored; one prop less a pair`, () => {
    const furniture = (map: MapDocument) =>
      props(map).filter((p) => p.model.startsWith('kit.room.cadet')).flatMap((p) => {
        const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
        return SETS[p.model]!.variants[p.variant ?? 0]!.set.of.map((o) => ({ what: `${o.prop}#${o.variant}`, at: [p.position[0] + o.at[0]! * c + o.at[2]! * s, p.position[1] + o.at[1]!, p.position[2] - o.at[0]! * s + o.at[2]! * c], yaw: p.yaw + ((o.turn ?? 0) * Math.PI) / 2 }));
      });
    const south = library.pieces.get(piece)!.options!.find((o) => o.name === 'south')?.choices.map((c) => c.value) ?? [null];
    for (const mirror of [false, true]) {
      for (const rotation of [0, 1, 2, 3] as const) {
        for (const room of rotation === 0 ? south : south.slice(0, 1)) {
          for (const roomDoors of ['wide', 'slim_room']) {
            const o = { roomDoors, ...(room ? { south: room } : {}) };
            const [one, two] = [bay(piece, { ...o, furniture: 'set' }, rotation, mirror), bay(piece, { ...o, furniture: 'set_pair' }, rotation, mirror)];
            const where = `${JSON.stringify(o)}, turn ${rotation}${mirror ? ', mirrored' : ''}`;
            expect([missing(solid(one), solid(two)), missing(solid(two), solid(one))], where).toEqual([[], []]);
            const [a, b] = [furniture(one), furniture(two)];
            expect(b, where).toHaveLength(a.length);
            for (const p of a) expect(b.some((q) => q.what === p.what && q.at.every((v, i) => Math.abs(v - p.at[i]!) < 0.002) && Math.cos(q.yaw - p.yaw) > 0.999999), `${where}: ${p.what} at ${p.at.join(', ')}`).toBe(true);
            expect(props(one).length - props(two).length, where).toBe(room && !['cadets', 'cadets_four'].includes(room) ? pairs - 1 : pairs);
          }
        }
      }
    }
    expect(props(bay(piece, {})).some((p) => p.model.startsWith('kit.room.cadet_pair'))).toBe(false);
  });
}

/** Two rooms' washstands as one piece (Washstands: Paired): how many pairs each piece has. */
const PAIRED = { 'setpiece.dorm_bay': 2, 'setpiece.dorm_bay_closed': 1, 'setpiece.dorm_corner_bay': 1, 'setpiece.dorm_entry_bay': 1 } as const;

for (const [piece, pairs] of Object.entries(PAIRED)) {
  it(`${piece}: its washstands in pairs stand and stop as they did one by one, in every turn and mirrored; one prop less a pair`, () => {
    // Where each stands and looks: a pair's two are its set's, 2 m before and behind its middle.
    const stands = (map: MapDocument) =>
      props(map).flatMap((p) => {
        const of = p.model === 'kit.room.sink_pair' ? SETS[p.model]!.variants[0]!.set.of : p.model === 'kit.cabinet.sink_mirror' ? [{ at: [0, 0, 0] }] : [];
        const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
        return of.map(({ at: [x, y, z] }) => [p.position[0] + x! * c + z! * s, p.position[1] + y!, p.position[2] - x! * s + z! * c, c, s]);
      });
    for (const mirror of [false, true]) {
      for (const rotation of [0, 1, 2, 3] as const) {
        const [one, two] = [bay(piece, { washstands: 'each' }, rotation, mirror), bay(piece, { washstands: 'paired' }, rotation, mirror)];
        const where = `turn ${rotation}${mirror ? ', mirrored' : ''}`;
        expect([missing(solid(one), solid(two)), missing(solid(two), solid(one))], where).toEqual([[], []]);
        const [a, b] = [stands(one), stands(two)];
        expect(b, where).toHaveLength(a.length);
        for (const p of a) expect(b.some((q) => p.every((v, i) => Math.abs(v - q[i]!) < 0.001)), `${where}: one at ${p.slice(0, 3).join(', ')}`).toBe(true);
        expect(props(one).length - props(two).length, where).toBe(pairs);
      }
    }
    // A map that hasn't asked keeps them one by one, at their old numbers; the pairs are the piece's last parts.
    expect(props(bay(piece, {})).some((p) => p.model === 'kit.room.sink_pair')).toBe(false);
    // (Behind them only what One piece a room, its open door with it, One piece for two rooms, the corner bay's other layout the entry bay's round door, the end walls in the tiles and the solid wall outside the shut rooms bring.)
    const later = new Set(['set_door', 'set_pair', 'washroom', 'round', 'wall', 'slim_whole']);
    const last = library.pieces.get(piece)!.parts.filter((p) => ![p.when?.roomDoors, p.when?.furniture, p.when?.corner, p.when?.wayIn, p.when?.shut].some((v) => typeof v === 'string' && later.has(v))).map((p) => p.kind === 'prop' && p.model === 'kit.room.sink_pair');
    expect(last.lastIndexOf(false)).toBe(last.length - pairs - 1);
  });
}

describe('a dorm bay with every inner wall in its tiles (Room doors: slim_whole)', () => {
  for (const piece of ['setpiece.dorm_bay', 'setpiece.dorm_bay_closed'] as const) {
    const south = library.pieces.get(piece)!.options!.find((o) => o.name === 'south')!.choices.map((c) => c.value);
    it(`${piece}: stops everything where the bay with blocks for its end walls does, in every turn and mirrored, whatever the south room is`, () => {
      for (const mirror of [false, true]) {
        for (const rotation of [0, 1, 2, 3] as const) {
          for (const room of rotation === 0 ? south : south.slice(0, 1)) {
            const o = { furniture: 'set_pair', washstands: 'paired', south: room };
            const [before, after] = [bay(piece, { ...o, roomDoors: 'slim_room' }, rotation, mirror), bay(piece, { ...o, roomDoors: 'slim_whole' }, rotation, mirror)];
            const where = `${room}, turn ${rotation}${mirror ? ', mirrored' : ''}`;
            expect([missing(solid(before), solid(after)), missing(solid(after), solid(before))], where).toEqual([[], []]);
            expect(props(after).map((p) => [p.model, p.position, p.yaw]), where).toEqual(props(before).map((p) => [p.model, p.position, p.yaw]));
            // Two half walls a tile; the one large room to the south keeps its two as blocks.
            expect(blocks(before).length - blocks(after).length, where).toBe(room === 'cadets' ? 4 : 2);
            expect(after.classicStructure.tiles.filter((t) => t.tile === 'core.room_pair_ends'), where).toHaveLength(room === 'cadets' ? 2 : 1);
          }
        }
      }
    });

    it(`${piece}: draws the same walls, and two bays side by side leave nothing in one plane between them`, () => {
      // (To the centimetre: a face ends a millimetre further inside the wall it meets, or not, as the one or the other comes first.)
      const faces = (map: MapDocument) => {
        const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
        return visibleFaces(boxes).map((f) => f.corners.map((c) => c.map((v) => (Math.round(v * 100) / 100 || 0).toFixed(2)).join(' ')).sort().join(', ')).sort();
      };
      const pair = (roomDoors: string) => {
        const one = placed(piece, { roomDoors, furniture: 'set_pair', washstands: 'paired' });
        const r = loadMap(serializeMap({ ...one, setPieces: [one.setPieces![0]!, { ...one.setPieces![0]!, id: 'next', x: 1 }] }));
        if (!r.ok) throw new Error('not loaded');
        return r.map;
      };
      expect(faces(pair('slim_whole'))).toEqual(faces(pair('slim_room')));
    });
  }

  it('is nowhere a default, and a map that has not asked has no such tile', () => {
    for (const def of library.pieces.values()) for (const o of def.options ?? []) expect(o.choices[0]!.value, `${def.id} ${o.name}`).not.toBe('slim_whole');
    expect(bay('setpiece.dorm_bay', {}).classicStructure.tiles.some((t) => t.tile === 'core.room_pair_ends')).toBe(false);
  });
});

describe('Two Small Rooms (core.room_pair)', () => {
  const tile = coreCatalog.get('core.room_pair')!;

  it('counts its five boxes as walls, in the plaster they had as blocks', () => {
    expect(tile.solids!.filter((s) => s.kind !== 'trim').map((s) => [s.kind, s.surface?.material])).toEqual(Array.from({ length: 5 }, () => ['wall', 'core.pbr_plaster_white']));
  });

  it("has a skin over the hall's side of its wall in the tile's paint for solids: drawn only, level with the wall", () => {
    const walls = tile.solids!.filter((s) => s.kind === 'wall' && s.max[2] === 2.8);
    const skins = tile.solids!.filter((s) => s.kind === 'trim');
    expect(walls).toHaveLength(4);
    expect(skins.map((s) => [s.paint, s.surface])).toEqual(walls.map(() => ['solids', undefined]));
    // From 6 cm behind the rooms' side to the wall's own faces, 0.05 mm before them: one plane with them and with a plain
    // wall beside the tile (map/faces.ts, EPS), and what MapMaker's pointer meets first. A box wholly inside another isn't
    // drawn (containedIn), so each skin's end goes 2 cm into the slab under or over it.
    skins.forEach((s, i) => {
      const [w, over] = [walls[i]!, walls[i]!.min[1] > 0];
      expect([s.min[2], s.max[2] - w.max[2]], `skin ${i}`).toEqual([2.14, expect.closeTo(0.00005, 6)]);
      expect([w.min[1] - s.min[1], s.max[1] - w.max[1]], `skin ${i}`).toEqual(over ? [expect.closeTo(0.00005, 6), expect.closeTo(0.02, 6)] : [0.02, 0]);
      // The doorways' reveals likewise; at the tile's edge it ends with the wall.
      for (const [edge, d] of [[w.min[0], w.min[0] - s.min[0]], [w.max[0], s.max[0] - w.max[0]]] as const) expect(d, `skin ${i} at ${edge}`).toBeCloseTo(Math.abs(edge) === 4 ? 0 : 0.00005, 6);
    });
  });

  it('goes on into a plain wall beside it without an edge (a thin line of light on the wall, seen on 25 December)', () => {
    // The entry bay's south half has plain blocks for the hall's wall, the dorm bay beside it the tile.
    const one = placed('setpiece.dorm_entry_bay', { roomDoors: 'slim_room', furniture: 'set' });
    const r = loadMap(serializeMap({ ...one, setPieces: [one.setPieces![0]!, { ...one.setPieces![0]!, id: 'next', piece: 'setpiece.dorm_bay', x: 1 }] }));
    if (!r.ok) throw new Error('not loaded');
    const boxes = [...buildMapGeometry(r.map), ...buildMapDecor(r.map)];
    const skins = visibleFaces(boxes).filter((f) => boxes[f.box]!.paint === 'solids');
    // (A millimetre of a skin is drawn where wall and slab meet, inside both: nobody sees it.)
    const tall = (f: (typeof skins)[number]) => Math.max(...f.corners.map((c) => c[1])) - Math.min(...f.corners.map((c) => c[1])) > 0.0011;
    const at = (x: number) => skins.filter((f) => Math.abs(f.normal[0]) > 0.99 && Math.abs(f.corners[0]![0] - x) < 0.01 && tall(f)).map((f) => f.corners);
    expect(at(4)).toEqual([]);
    // (Where nothing stands beside the dorm bay its end shows.)
    expect(at(12).length).toBeGreaterThan(0);
  });

  const CREAM = { material: 'core.pbr_plaster_white', tint: '#ebe0c4' };
  /** Every face drawn of a map's room tiles: its place in the tile's own frame (how far towards the hall), its area and its look. */
  function drawn(map: MapDocument): { corners: string; toHall: number; z: [number, number]; area: number; look: string; tile: string }[] {
    const pairs = new Map(map.classicStructure.tiles.filter((t) => t.tile === 'core.room_pair').map((t) => [t.id, t]));
    const boxes = [...buildMapGeometry(map), ...buildMapDecor(map)];
    return visibleFaces(boxes).flatMap((f) => {
      const b = boxes[f.box]!;
      const t = pairs.get(b.sourceId);
      if (!t) return [];
      const turned = t.rotation === 2 ? -1 : 1;
      const zs = f.corners.map((c) => (c[2] - t.y * 8) * turned);
      const [p, q] = [1, 3].map((k) => f.corners[k]!.map((v, i) => v - f.corners[0]![i]!)) as [number[], number[]];
      const area = Math.hypot(p[1]! * q[2]! - p[2]! * q[1]!, p[2]! * q[0]! - p[0]! * q[2]!, p[0]! * q[1]! - p[1]! * q[0]!);
      const own = b.surface ? `${b.surface.material} ${b.surface.tint ?? ''}` : ((s) => `${s.material.id} ${s.tint ?? ''}`)(resolveSurface(map, t, faceSlot(b, f.normal)));
      return [{ corners: JSON.stringify(f.corners), toHall: f.normal[2] * turned, z: [Math.min(...zs), Math.max(...zs)] as [number, number], area, look: own.trim(), tile: t.id }];
    });
  }

  for (const [piece, { walls }] of Object.entries(PIECES).filter(([, p]) => p.walls)) {
    it(`${piece}: one click on the hall's wall in MapMaker paints the hall and its doorways, not the rooms behind`, () => {
      // (The closed bay has its shut rooms twice, with windows and with a solid wall, and every bay its rooms with the end walls in them too: painted alike, so that the look stays when one changes them.)
      const both = library.pieces.get(piece)!.parts.flatMap((p, i) => (p.kind === 'tile' && p.tile.startsWith('core.room_pair') ? [{ i, wall: p.when?.shut === 'wall' || p.tile === 'core.room_pair_ends' }] : []));
      const pairs = both.filter((p) => !p.wall).map((p) => p.i);
      expect(pairs).toHaveLength(walls / 5);
      const plain = placed(piece, { roomDoors: 'slim_room', furniture: 'set' });
      const expansion = expandSetPieces(plain, library);
      const skin = buildMapDecor(expansion.map).find((b) => b.sourceId === `sp_piece_${pairs[0]}` && b.paint === 'solids')!;
      const target = structurePaintTarget(plain, expansion, library, { box: skin, normal: [0, 0, 1] });
      expect(target).toMatchObject({ kind: 'part', index: pairs[0], slot: 'solids' });
      const after = applyCommand(plain, structurePaintCommand(plain, target as StructureTarget, CREAM, 'surface', 'piece'));
      expect(after.setPieces![0]!.overrides!.paint).toEqual(Object.fromEntries(both.map(({ i }) => [String(i), { solids: { ...CREAM } }])));
      const painted = expandSetPieces(after, library).map;
      // What stands there stays as it is, wood, stone and plaster (a round's way through it with it).
      expect(buildMapGeometry(painted)).toEqual(buildMapGeometry(expansion.map));
      const [a, b] = [drawn(expansion.map), drawn(painted)];
      expect(b.map((f) => f.corners)).toEqual(a.map((f) => f.corners));
      const changed = a.filter((f, i) => f.look !== b[i]!.look);
      // White before, and everything that changed lies on the hall's side or in a doorway, up to 6 cm from the rooms.
      expect([...new Set(changed.map((f) => f.look))]).toEqual(['core.pbr_plaster_white']);
      expect(Math.min(...changed.map((f) => f.z[0]))).toBeCloseTo(2.14, 3);
      expect(Math.max(...changed.map((f) => f.z[1]))).toBeCloseTo(2.8, 3);
      for (const i of pairs) {
        const own = changed.filter((f) => f.tile === `sp_piece_${i}`);
        // All of the wall (8 x 3.5 m) but its two doorways (1.5 x 2.6 m).
        expect(own.filter((f) => f.toHall > 0.99).reduce((n, f) => n + f.area, 0)).toBeCloseTo(28 - 2 * 3.9, 1);
        // The rooms' side of the same wall stands there as before, in white.
        const rooms = b.filter((f) => f.tile === `sp_piece_${i}` && f.toHall < -0.99 && Math.abs(f.z[0] - 2.08) < 0.001);
        expect(rooms.reduce((n, f) => n + f.area, 0)).toBeGreaterThan(18);
        expect([...new Set(rooms.map((f) => f.look))]).toEqual(['core.pbr_plaster_white']);
      }
    });
  }

  it('is a choice of the dorm pieces, not a tile MapMaker offers by itself (bots need the slim doors in its doorways)', () => {
    expect(tile.unlisted).toBe(true);
    expect(isListedTile(tile)).toBe(false);
    expect(isListedTile(coreCatalog.get('core.room'))).toBe(true);
    expect(isListedTile(undefined)).toBe(false);
    for (const [id, { walls }] of Object.entries(PIECES)) {
      const names = library.pieces.get(id)!.parts.flatMap((p) => (p.kind === 'tile' && p.tile === 'core.room_pair' ? [p.when?.roomDoors] : []));
      expect(names, id).toEqual(walls ? names.map(() => 'slim_room') : []);
      expect(names.length > 0, id).toBe(walls > 0);
    }
  });
});

type SetData = { id: string; variants: { set: { of: { prop: string; variant: number; at: [number, number, number]; turn?: number }[] } }[] };
const SETS: Record<string, SetData> = Object.fromEntries((JSON.parse(readFileSync(new URL('../../../content/kitprops/room.json', import.meta.url), 'utf8')) as { props: SetData[] }).props.map((p) => [p.id, p]));

describe('a room as one piece (kit-prop generator `set`)', () => {
  const mesh = (file: string) => glbShotMesh(new Uint8Array(readFileSync(new URL(`../../client/public/${file}`, import.meta.url))))!;
  const file = (id: string, variant: number) => getKitFamily(id)!.variants.find((v) => v.index === variant)!.file;
  /** Every triangle's three corners, in tenths of a millimetre, in an order of their own. */
  const triangles = (m: ReturnType<typeof mesh>, put: (x: number, y: number, z: number) => number[]) => {
    const out: number[][] = [];
    for (let i = 0; i < m.indices.length; i += 3) out.push([0, 1, 2].flatMap((k) => put(m.positions[m.indices[i + k]! * 3]!, m.positions[m.indices[i + k]! * 3 + 1]!, m.positions[m.indices[i + k]! * 3 + 2]!)));
    return out;
  };

  it("is its pieces' own triangles, each where the piece stood, so a shot meets what it met", () => {
    for (const [id, index, v] of Object.values(SETS).flatMap((f) => f.variants.map((x, i) => [f.id, i, x] as const))) {
      const set = triangles(mesh(file(id, index)), (x, y, z) => [x, y, z]);
      const pieces = v.set.of.flatMap((o) => {
        const [c, s] = [[1, 0], [0, 1], [-1, 0], [0, -1]][(o.turn ?? 0) & 3] as [number, number];
        return triangles(mesh(file(o.prop, o.variant)), (x, y, z) => [o.at[0] + x * c + z * s, o.at[1] + y, o.at[2] - x * s + z * c]);
      });
      expect(set.length).toBe(pieces.length);
      const far = set.map((t, i) => Math.max(...t.map((n, k) => Math.abs(n - pieces[i]![k]!))));
      expect(Math.max(...far), `${id}#${index}: the furthest corner (m)`).toBeLessThan(0.0006);
    }
  });

  it("has its pieces' collision boxes, never breaks by itself, and one surface with them", () => {
    for (const f of Object.values(SETS)) {
      const set = getProp(f.id)!;
      const own = f.variants[0]!.set.of.reduce((n, o) => n + (getProp(o.prop)!.collision ? (getProp(o.prop)!.boxes?.length ?? 1) : 0), 0);
      expect(set.boxes, f.id).toHaveLength(own);
      expect(set.breakable, f.id).toBeUndefined();
      for (const v of f.variants) for (const o of v.set.of) expect(propMaterial(o.prop), o.prop).toBe(propMaterial(f.id));
    }
  });
});

describe('rounds sent through the old room and the new one, the same ones from every side', () => {
  /** What a round asks a match about its way (Match.bulletSegment): what it strikes, of what stuff, where it comes out. */
  type Way = { physics: { raycastNormal(a: Vec3, u: Vec3, max: number): { dist: number; handle: number } | null }; materialAt(handle: number, at: Vec3): string; exitPoint(at: Vec3, u: Vec3): Vec3 | null };
  const matchOf = (map: MapDocument) => new Match(map, undefined, 1, { lean: true, propMeshes: (f) => readFileSync(new URL(`../../client/public/${f}`, import.meta.url)) }) as unknown as Way;
  const along = (a: Vec3, u: Vec3, d: number): Vec3 => ({ x: a.x + u.x * d, y: a.y + u.y * d, z: a.z + u.z * d });
  /** Everything one round meets in a row, up to five things: how far off, its stuff, how thick there. */
  function meets(m: Way, from: Vec3, u: Vec3): { at: number; stuff: string; thick: number }[] {
    const out: { at: number; stuff: string; thick: number }[] = [];
    let gone = 0;
    for (let k = 0; k < 5; k++) {
      const hit = m.physics.raycastNormal(along(from, u, gone), u, 30 - gone);
      if (!hit) break;
      gone += hit.dist;
      const at = along(from, u, gone);
      const exit = m.exitPoint(at, u);
      const thick = exit ? Math.hypot(exit.x - at.x, exit.y - at.y, exit.z - at.z) : Infinity;
      out.push({ at: gone, stuff: m.materialAt(hit.handle, at), thick });
      if (!exit) break;
      gone += thick + 0.01;
    }
    return out;
  }

  for (const [piece, { walls }] of Object.entries(PIECES)) {
    for (const mirror of [false, true]) {
      it(`${piece}${mirror ? ', mirrored' : ''}`, { timeout: 60_000 }, () => {
        const [old, light] = [matchOf(bay(piece, HEAVY, 0, mirror)), matchOf(bay(piece, { roomDoors: walls ? 'slim_room' : 'slim', furniture: 'set', washstands: 'paired' }, 0, mirror))];
        let seed = 7;
        const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
        let struck = 0;
        const other: string[] = [];
        for (let n = 0; n < 1600; n++) {
          // From all round (16 sides, shoulder height or lower and higher) at a place in one of the rooms.
          const side = ((n % 16) + rnd()) * (Math.PI / 8);
          const to: Vec3 = { x: -4 + rnd() * 8, y: 0.05 + rnd() * 2.4, z: -4 + rnd() * 16 };
          const from: Vec3 = { x: to.x + Math.cos(side) * 9, y: 0.4 + rnd() * 2.2, z: to.z + Math.sin(side) * 9 };
          const l = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
          const u: Vec3 = { x: (to.x - from.x) / l, y: (to.y - from.y) / l, z: (to.z - from.z) / l };
          const [a, b] = [meets(old, from, u), meets(light, from, u)];
          struck += a.length;
          const near = (x: number, y: number) => x === y || Math.abs(x - y) < 0.003;
          if (a.length !== b.length || a.some((t, i) => t.stuff !== b[i]!.stuff || !near(t.at, b[i]!.at) || !near(t.thick, b[i]!.thick))) other.push(`round ${n}: ${JSON.stringify(a)} and ${JSON.stringify(b)}`);
        }
        expect(struck).toBeGreaterThan(3000);
        // (A round along the very edge of a board may meet it or miss it: its corner lies up to half a millimetre off.)
        expect(other.length, other.join('\n')).toBeLessThanOrEqual(1);
      });
    }
  }
});
