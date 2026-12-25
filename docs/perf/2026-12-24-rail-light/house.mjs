// RAIL-LIGHT's neutral test house, written as a map file: node house.mjs <out.json> <night|day|fog>. Two storeys on a street:
// a room with an open window and a shut front door, a doorway and a shut door between the two rooms, a window at the side, a
// storey above with a window of its own, some furniture. Nobody's map: it stands on nothing that ships.
import { readFileSync, writeFileSync } from 'node:fs';
const [OUT, TIME = 'night'] = process.argv.slice(2);
const base = JSON.parse(readFileSync(new URL('../../../maps/breakyard.json', import.meta.url), 'utf8'));
const e = [];
const PLASTER = ['core.pbr_plaster_white', '#d9d2c4'], BRICK = ['core.pbr_brick_old', '#b08a78'], WOOD = ['core.pbr_floorboards', null], ROAD = ['core.pbr_concrete', '#6d6f72'], WALK = ['core.pbr_concrete', '#b9b4a8'];
/** A solid block between two corners. */
const box = (x0, y0, z0, x1, y1, z1, [material, tint] = PLASTER) => e.push({ id: `block_${String(e.length).padStart(3, '0')}`, kind: 'block', position: [(x0 + x1) / 2, y0, (z0 + z1) / 2], size: [+(x1 - x0).toFixed(3), +(y1 - y0).toFixed(3), +(z1 - z0).toFixed(3)], yaw: 0, material, ...(tint ? { tint } : {}), behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
/** A wall along x at z (or along z at x) from `a` to `b`, floor `y`, `h` high, with holes [from, to, bottom, top]. */
const wall = (along, at, a, b, y, h, holes = [], mat = PLASTER, t = 0.24) => {
  const put = (p, q, lo, hi) => q - p > 0.01 && hi - lo > 0.01 && (along === 'x' ? box(p, lo, at - t / 2, q, hi, at + t / 2, mat) : box(at - t / 2, lo, p, at + t / 2, hi, q, mat));
  let from = a;
  for (const [p, q, lo, hi] of [...holes].sort((m, n) => m[0] - n[0])) { put(from, p, y, y + h); put(p, q, y, y + lo); put(p, q, y + hi, y + h); from = q; }
  put(from, b, y, y + h);
};
const prop = (model, x, z, yaw = 0, variant = null, y = 0) => e.push({ id: `prop_${String(e.length).padStart(3, '0')}`, kind: 'prop', model, ...(variant ? { variant } : {}), position: [x, y, z], yaw, scale: 1, solid: true, tint: null });
const door = (id, x, z, yaw) => e.push({ id, kind: 'door', position: [x, 0, z], yaw, startOpen: false, locked: true, auto: false });
box(-31, -0.5, -31, 31, 0, 31, ROAD); // the ground
box(-14, 0, -4, 14, 0.12, -0.12, WALK); // the pavement
box(-5.88, -0.08, 0.12, 5.88, 0.03, 8.88, WOOD);
wall('x', 0, -6.12, 6.12, 0, 3, [[-5.3, -4.3, 0, 2.2], [-3.4, -1.8, 0.9, 2.2], [2.2, 3.8, 0.9, 2.2]], BRICK);
wall('x', 9, -6.12, 6.12, 0, 3, [], BRICK);
wall('z', -6, 0, 9, 0, 3, [], BRICK);
wall('z', 6, 0, 9, 0, 3, [[4, 5.4, 0.9, 2.2]], BRICK);
wall('z', 0, 0.12, 8.88, 0, 3, [[2, 3, 0, 2.2], [6.4, 7.4, 0, 2.2]]);
door('door_front', -4.8, 0, 0); door('door_inner', 0, 2.5, Math.PI / 2);
box(-6.12, 3, -0.12, 6.12, 3.25, 9.12, WOOD); // the floor above
wall('x', 0, -6.12, 6.12, 3.25, 2.6, [[-0.8, 0.8, 0.8, 2.1]], BRICK); wall('x', 9, -6.12, 6.12, 3.25, 2.6, [], BRICK); wall('z', -6, 0, 9, 3.25, 2.6, [], BRICK); wall('z', 6, 0, 9, 3.25, 2.6, [], BRICK);
box(-6.4, 5.85, -0.4, 6.4, 6.05, 9.4, ['core.pbr_roof', '#5a4c44']);
box(-14, 0, -13, 14, 0.9, -12.7, BRICK); // across the street
prop('kit.table.desk', -3, 5.4, 0); prop('kit.seat.office', -3, 6.4, Math.PI); prop('kit.bookcase.wide', -5.6, 7.2, Math.PI / 2); prop('kit.sofa.two_seat', 4.4, 7.9, Math.PI); prop('kit.table.round', 3.2, 4.4, 0); prop('kit.bookcase.tall', 1.2, 8.6, Math.PI);
prop('kit.crate.framed', -8.5, -6.5, 0.3); prop('kit.crate.framed', 7.5, -7.4, 0.9); prop('kit.drum.steel', 9.6, -2, 0);
const spawn = (id, x, z, yaw, faction) => e.push({ id, kind: 'spawn', position: [x, 0.05, z], yaw, ...(faction ? { faction } : {}) });
spawn('spawn_1', -3, 3, Math.PI, null); spawn('spawn_2', 0, -9, 0, null); spawn('spawn_3', 10, -9, 0, null); spawn('spawn_4', -10, -9, 0, null); spawn('spawn_5', 12, 12, 0, null); spawn('spawn_6', -12, 12, 0, null);
const sky = { night: 'night', day: 'clear', fog: 'night' }[TIME];
const doc = { ...base, metadata: { id: 'rail_house', name: 'Test house', author: '', description: 'A neutral house for looking at light.', createdAt: '2026-12-24T00:00:00.000Z', updatedAt: '2026-12-24T00:00:00.000Z', parentId: null, recommendedPlayers: { min: 2, max: 8 }, supportedModes: ['core.deathmatch', 'core.tdm'] }, classicStructure: { ...base.classicStructure, tiles: [] }, entities: e, bounds: { min: [-30, -30], max: [30, 30], style: 'invisible', height: 12 }, backdrop: { sky, scenery: 'hills', ground: 'grass', haze: 0.3 }, ...(TIME === 'fog' ? { weather: { fall: 'none', amount: 0, wind: 0.1, fog: 0.7 } } : {}) };
writeFileSync(OUT, JSON.stringify(doc));
console.log(`${OUT}: ${e.length} things, ${TIME}`);
