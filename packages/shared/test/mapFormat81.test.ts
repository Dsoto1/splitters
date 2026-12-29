// Map format v81 (the next format step of 28 Dec 2026: docs/design/2026-12-28-next-format.md): single walls marked
// breakable on a set piece (`breakWalls.sides`), the look of a block's frames (`frames`), groups in groups and what
// furnished a room (`in`, `from`, `own`), and doors of room size (`size`, the Painted door, a door in a structure's Room
// doorway). All optional: a v80 map opens as it was. Through the real path: JSON -> loadMap -> an edit -> serializeMap -> loadMap.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DOOR,
  MAP_FORMAT_VERSION,
  MIGRATIONS,
  applyCommand,
  doorCommand,
  doorway,
  groupCommand,
  groupTree,
  loadMap,
  mapFormatRefusal,
  newMapDocument,
  openingCommand,
  releaseCurrent,
  roomCommand,
  serializeMap,
  type EditCommand,
  type MapDocument,
  type MapEntity,
} from '../src/index.ts';

type Raw = Record<string, unknown>;
const ok = (r: { command: EditCommand } | { error: string }): EditCommand => {
  if ('error' in r) throw new Error(r.error);
  return r.command;
};
const open = (raw: unknown): MapDocument => {
  const r = loadMap(raw, undefined, { forEditing: true });
  if (!r.ok) throw new Error(r.issues.map((i) => `${i.code}: ${i.message}`).join('; '));
  return r.map;
};
const savedAt = (doc: MapDocument, v: number): Raw => ({ ...(JSON.parse(serializeMap(doc)) as Raw), formatVersion: v });
const prop = (id: string, x: number) => ({ id, kind: 'prop', model: 'kit.crate.wood', position: [x, 0, 12], yaw: 0, scale: 1, tint: null, solid: true }) as MapEntity;
const door = (id: string, extra: object = {}) => ({ id, kind: 'door', position: [0, 0, -3.75], yaw: 0, startOpen: false, locked: false, auto: true, ...extra }) as MapEntity;
const EDGE = { bay: [6, 6] as const, side: 'S' as const };

/** What a map of format 80 could hold of the same things: a marked piece, a house with an empty Room doorway, a full-size door, two groups. */
const old = (): MapDocument => {
  let doc: MapDocument = newMapDocument('Eighty', new Date(0));
  doc = { ...doc, terrain: null, classicStructure: { ...doc.classicStructure, tiles: [{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }] }, entities: [...doc.entities, prop('crate_a', -2), prop('crate_b', 0), prop('crate_c', 2), door('door_old')] };
  doc = applyCommand(doc, ok(roomCommand(doc, { x0: 5, y0: 6, x1: 7, y1: 8 }, 0)));
  doc = applyCommand(doc, ok(openingCommand(doc, EDGE, 0, 'door_room')));
  doc = { ...doc, setPieces: doc.setPieces!.map((p) => ({ ...p, breakWalls: {} })) as MapDocument['setPieces'] };
  return { ...doc, groups: [{ id: 'crates', name: 'Crates', members: ['crate_a', 'crate_b'] }] };
};

describe('map format v81', () => {
  it('a v80 map opens as it was, field for field, with a step that changes nothing', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(81);
    const raw = savedAt(old(), 80);
    expect(MIGRATIONS.get(80)!(raw)).toEqual(raw);
    const map = open(raw);
    expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect({ ...map, formatVersion: 80 }).toEqual(raw);
  });

  it('what a v80 map leaves out means what it meant: doors of full size, an empty Room doorway, every wall marked, groups side by side', () => {
    const map = open(savedAt(old(), 80));
    const doors = map.entities.filter((e): e is Extract<MapEntity, { kind: 'door' }> => e.kind === 'door');
    expect(doors.map((d) => [d.id, d.size, doorway(d).half.x * 2])).toEqual([['door_old', undefined, DOOR.width]]);
    const played = loadMap(savedAt(old(), 80));
    expect(played.ok && played.map.entities.filter((e) => e.kind === 'door').map((e) => e.id)).toEqual(['door_old']);
    expect(map.setPieces![0]!.breakWalls).toEqual({});
    expect([...groupTree(map.groups).parent]).toEqual([]);
  });

  it('a released map of v80 keeps its stamp', () => {
    // (A map nobody is working on: the campus is saved anew with every step list.)
    const raw = JSON.parse(readFileSync(new URL('../../../maps/ravenscroft_hall.json', import.meta.url), 'utf8')) as Raw;
    expect(raw.formatVersion).toBe(80);
    expect(releaseCurrent(open(raw))).toBe(true);
  });

  it('everything new is saved and opened again the same, after an edit too', () => {
    let doc = old();
    doc = applyCommand(doc, ok(doorCommand(doc, EDGE, 0, { kind: 'painted', press: true })));
    doc = applyCommand(doc, ok(groupCommand(doc, { tiles: [], entities: ['crate_a', 'crate_c'] }, 'Yard')));
    const outer = doc.groups!.find((g) => g.name === 'Yard')!;
    doc = {
      ...doc,
      entities: [...doc.entities.map((e) => (e.id === 'door_old' ? ({ ...e, size: 'room', style: 'oak' } as MapEntity) : e)), { id: 'block_1', kind: 'block', position: [20, 0, 0], size: [6, 3.5, 0.5], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, startHidden: false, doorways: [{ style: 'door_room', at: 0 }], frames: { material: 'core.oak_beam', tint: null } } as MapEntity],
      setPieces: doc.setPieces!.map((p) => ({ ...p, breakWalls: { sides: ['0,0,0:S'] } })) as MapDocument['setPieces'],
      groups: doc.groups!.map((g) => (g.id === outer.id ? { ...g, from: { room: 'storage', roll: 2, at: [0, 0, 12], yaw: 0, size: [6, 4] }, own: true } : g)) as MapDocument['groups'],
    };
    const text = serializeMap(doc);
    const again = open(JSON.parse(text));
    expect(JSON.parse(serializeMap(again))).toEqual(JSON.parse(text));
    expect(again.groups!.find((g) => g.id === 'crates')!.in).toBe(outer.id);
    expect(again.groups!.find((g) => g.id === outer.id)).toMatchObject({ from: { room: 'storage', roll: 2 }, own: true });
    const edited = applyCommand(again, { kind: 'addEntities', entities: [prop('crate_d', 6)] });
    expect(JSON.parse(serializeMap(open(JSON.parse(serializeMap(edited)))))).toEqual(JSON.parse(serializeMap(edited)));
    const played = loadMap(JSON.parse(text));
    expect(played.ok && played.map.entities.flatMap((e) => (e.kind === 'door' ? [[e.style, e.size, e.auto]] : []))).toEqual([['oak', 'room', true], ['painted', 'room', false]]);
  });

  it('a map of the next format is refused, here and by a page at a newer game', () => {
    const next = MAP_FORMAT_VERSION + 1;
    const r = loadMap(savedAt(old(), next));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues[0]).toMatchObject({ code: 'format.version', message: expect.stringContaining(`v${next} is newer than this game supports (v${MAP_FORMAT_VERSION})`) });
    expect(mapFormatRefusal(81, 80)).toContain('This game runs a newer map format (v81; yours reads up to v80)');
    expect(mapFormatRefusal(80, 81)).toBeNull();
  });
});
