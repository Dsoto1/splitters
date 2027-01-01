import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { dressMapRoom, newMapDocument, ROOM_TYPES, type MapDocument, type MapEntity, type RoomType } from '../src/index.ts';

/**
 * A tile room is dressed as it always was: every room type in four rooms, each prop with its place, turn and all, against
 * fixtures/dress-rooms.json (written on 27 December 2026, before rooms could be read from what is built round them). A change to an
 * arrangement on purpose writes it anew: DRESS_WRITE=1 npx vitest run packages/shared/test/dressingKept.test.ts
 */
const FILE = new URL('./fixtures/dress-rooms.json', import.meta.url);
const base = newMapDocument('Rooms', new Date(0));
const room = (tiles: unknown[], entities: MapEntity[] = []): MapDocument => ({ ...base, entities, classicStructure: { ...base.classicStructure, tiles: tiles as never } });
const tile = (edges: Record<string, string>, more: Record<string, unknown> = {}) => ({ id: 'tile_room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, edges: Object.fromEntries(Object.entries(edges).map(([k, v]) => [`0,0,0:${k}`, v])), ...more });
const pickup: MapEntity = { id: 'pickup1', kind: 'pickup', position: [2, 0, -1.5], item: 'core.health_small', respawnSeconds: null };
const crate: MapEntity = { id: 'crate1', kind: 'prop', model: 'kit.crate.wood', position: [-2.4, 0, 1.2], yaw: 0.4, scale: 1, solid: true, tint: null };
const ROOMS: Record<string, MapDocument> = {
  'one door': room([tile({ N: 'wall', E: 'wall', S: 'door', W: 'wall' })]),
  'two doors, two windows, turned': room([tile({ N: 'door', E: 'windows', S: 'window', W: 'arch' }, { rotation: 1 })]),
  'a spawn, a pickup and a crate in it': room([tile({ N: 'wide', E: 'wall', S: 'half', W: 'door' })], [{ id: 'spawn1', kind: 'spawn', position: [0.5, 0, 2], yaw: 0, faction: null }, pickup, crate]),
  'a hall of two by one': room([{ id: 'tile_hall', tile: 'core.hall', x: 0, y: 0, z: 0, rotation: 0 }]),
};
const now = (): Record<string, Record<string, string[]>> =>
  Object.fromEntries(Object.entries(ROOMS).map(([name, doc]) => [name, Object.fromEntries(ROOM_TYPES.map((type: RoomType) => [type, dressMapRoom(doc, [0, 0, 0], type, { seed: 'kept' }).map((p) => JSON.stringify(p))]))]));

describe('a tile room is dressed as it was before rooms were read from what is built', () => {
  if (process.env.DRESS_WRITE) writeFileSync(FILE, `${JSON.stringify(now(), null, 1)}\n`);
  const kept = JSON.parse(readFileSync(FILE, 'utf8')) as ReturnType<typeof now>;
  const today = now();
  it.each(Object.keys(ROOMS))('%s: every room type, prop for prop', (name) => {
    expect(Object.keys(kept[name]!)).toEqual([...ROOM_TYPES]);
    expect(Object.values(kept[name]!).filter((p) => p.length).length, 'room types with something in them').toBeGreaterThan(20);
    expect(today[name]).toEqual(kept[name]);
  });
});
