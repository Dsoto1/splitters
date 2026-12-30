// The Canyon, second draft: packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/canyon/canyon.mts <out.json>. MapMaker's own commands only. x east, z north. The valley is the same turned by half a circle; only the two bases both turn their fronts to the sun.
import { writeFileSync } from 'node:fs';
import { MapActions, applyCommand, createRng, loadMap, setIdRandom, groupCommand, newTerrain, newMapDocument } from '../../../../packages/shared/src/index.ts';
const out = process.argv[2]!; setIdRandom(createRng(3012));
let doc: any = { ...newMapDocument('The Canyon', new Date('2026-12-30T12:00:00Z')), terrain: newTerrain(244, 2, [10, 10], 'ground.lawn', 196) };
doc = applyCommand(doc, { kind: 'removeTiles', tiles: doc.classicStructure.tiles } as any); doc = applyCommand(doc, { kind: 'removeEntities', entities: doc.entities } as any);
const m: any = new MapActions(doc); const run = (l: string, c: any) => m.run(l, c);
type S = [string, string | null];
const CON: S = ['core.pbr_concrete', '#e2d9ca'], FLOOR: S = ['core.pbr_concrete', '#a59c8d'], ORANGE: S = ['core.pbr_concrete', '#e8702a'], BLUE: S = ['core.pbr_concrete', '#4a90e0'], RAIL: S = ['core.pbr_steel', '#3a3c40'], RUIN: S = ['core.pbr_rough_sandstone', process.env.RUINT ?? '#fff2da'], WOOD: S = ['core.pbr_weathered_planks', null], OLIVE: S = ['core.pbr_weathered_planks', '#8a9a5a'], LAMP: S = ['core.lamp_glow', '#ffd9a0'];
let things: any[] = [], n = 0; const groups: [string, any[]][] = []; const r = (v: number) => Math.round(v * 1000) / 1000; const id = (k: string) => `${k}_c${(++n).toString(36).padStart(4, '0')}`;
const group = (name: string, f: () => void) => { const old = things; things = []; f(); groups.push([name, things]); things = old; };
const sm = process.env; const cos = Math.cos, sin = Math.sin, A = Number(sm.TURN ?? 40) * Math.PI / 180;
const ground = (x: number, z: number) => { const t = m.doc.terrain; const c = Math.round((x - t.origin[0]) / t.spacing), q = Math.round((z - t.origin[1]) / t.spacing); return t.baseY + (t.heights[q * t.cols + c] ?? 0) / 100; };
const low = (x: number, z: number, d: number) => Math.min(...[[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].map(([a, b]) => ground(x + a!, z + b!)));
const block = (p: number[], size: number[], yaw: number, look: S) => things.push({ id: id('block'), kind: 'block', position: p.map(r), size: size.map(r), yaw: r(yaw), material: look[0], tint: look[1], behaviour: 'solid', trigger: 'step', delay: 0, health: 100 });
/** A block by its corners in the valley's own x, z. */
const wbox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: S) => block([(x0 + x1) / 2, y0, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], 0, look);
const prop = (model: string, x: number, z: number, scale = 1, yaw = 0, sink = 0.1, o: any = {}) => things.push({ id: id('prop'), kind: 'prop', position: [r(x), r(low(x, z, model.startsWith('env.rock') ? scale * (model.endsWith('outcrop') ? 2 : 1.2) : 1.3) - sink * scale), r(z)], model, yaw: r(yaw), scale, solid: true, tint: null, ...o });
/** The same thing twice, the second turned by half a circle about the valley's middle. */
const both = (model: string, x: number, z: number, scale = 1, yaw = 0, sink = 0.1, o: any = {}) => { prop(model, x, z, scale, yaw, sink, o); prop(model, -x, -z, scale, yaw + Math.PI, sink, o); };
// ---- The ground. Aprons first (grass up to the rock's foot), then the cliffs in steps (blend 0), then the soft shapes on the floor.
const plat = (x0: number, z0: number, x1: number, z1: number, y: number, blend: number) => m.plateau({ from: [x0, z0], to: [x1, z1], y, snap: false, blend });
const E = 132, Wm = -112, N = 108, So = -88;
plat(Wm, 58, E, N, 3, 12); plat(Wm, So, E, -56, 2.4, 10); plat(Wm, So, -88, N, 2.6, 10); plat(120, -40, E, 44, -4, 30);
// north, highest: foot, height; two steps back
for (const [x0, x1, z, y] of [[Wm, -92, 24, 13], [-92, -78, 46, 10], [-78, -62, 58, 11], [-62, -44, 64, 9], [-44, -20, 61, 10], [-20, 4, 66, 9], [4, 26, 62, 11], [26, 46, 67, 9], [46, 64, 60, 10], [64, 82, 54, 9], [82, 100, 44, 12], [100, 122, 48, 14], [122, E, 40, 12]] as const) plat(x0, z, x1, N, y, 0);
for (const [x0, x1, z, y] of [[Wm, -104, 40, 27], [-104, -84, 62, 24], [-84, -56, 74, 26], [-56, -30, 80, 21], [-30, 0, 78, 25], [0, 24, 84, 20], [24, 50, 80, 24], [50, 78, 74, 21], [78, 106, 62, 27], [106, 130, 66, 32], [130, E, 56, 26]] as const) plat(x0, z, x1, N, y, 0);
for (const [x0, x1, z, y] of [[Wm, -110, 60, 38], [-110, -66, 92, 36], [-66, -10, 100, 33], [-10, 40, 104, 37], [40, 90, 96, 34], [90, E, 88, 42]] as const) plat(x0, z, x1, N, y, 0);
// south, lower, so the sun comes in
for (const [x0, x1, z, y] of [[Wm, -92, -30, 9], [-92, -74, -46, 7], [-74, -52, -57, 6], [-52, -28, -62, 7], [-28, -4, -58, 6], [-4, 22, -63, 7], [22, 48, -59, 6], [48, 70, -55, 7], [70, 90, -46, 6], [90, 112, -38, 8], [112, E, -30, 10]] as const) plat(x0, So, x1, z, y, 0);
for (const [x0, x1, z, y] of [[Wm, -100, -50, 17], [-100, -60, -74, 14], [-60, -20, -80, 13], [-20, 30, -84, 14], [30, 76, -76, 13], [76, 110, -64, 16], [110, E, -48, 20]] as const) plat(x0, So, x1, z, y, 0);
// west end closed
for (const [z0, z1, x, y] of [[-34, -12, -96, 9], [-12, 8, -92, 11], [8, 30, -96, 12]] as const) plat(Wm, z0, x, z1, y, 0); for (const [z0, z1, x, y] of [[-50, -8, -110, 20], [-8, 50, -106, 25]] as const) plat(Wm, z0, x, z1, y, 0);
plat(-12, -7, 2, 2, 2.6, 9); plat(-2, -2, 12, 7, 2.6, 9); // the rise, two humps
plat(-46, 24, -20, 28, -2.2, 3); plat(-24, 26, -16, 34, -2.2, 3); plat(-20, 31, 44, 35, -2.2, 3); // stream bed
plat(-8, 42, 38, 58, 5, 0); m.ramp({ from: [-24, 48], to: [-7, 48], width: 6, fromY: 0, toY: 5, blend: 0 }); m.ramp({ from: [54, 48], to: [37, 48], width: 6, fromY: 0, toY: 5, blend: 0 }); // ledge
// ---- The farm road: an S up the valley and back, closed for driving
const half = [[-32, 8], [-40, -1], [-37, -11], [-27, -18], [-12, -24], [6, -21], [20, -12]] as const; const loop = m.drawPath([...half.map(([x, z]) => [x, z]), ...half.map(([x, z]) => [-x, -z])], { style: sm.STYLE ?? 'dirt', width: 8 });
run('Closed path', { kind: 'setPaths', before: m.doc.paths, after: m.doc.paths.map((p: any) => p.id === loop ? { ...p, closed: true } : p) });
const starts: any[] = [], mounts: any[] = [], flags: any[] = [], picks: any[] = []; const face = (dx: number, dz: number) => r(Math.atan2(dx, dz));
const pick = (item: string, x: number, y: number | null, z: number) => picks.push({ id: id('pickup'), position: [r(x), r(y ?? ground(x, z)), r(z)], kind: 'pickup', item: `core.${item}`, respawnSeconds: null });
// ---- Bases: x across (minus is the stair's side, north), v back from the garage front
for (const s of [-1, 1]) { const T = s < 0 ? ORANGE : BLUE, team = s < 0 ? 'embers' : 'tide', name = s < 0 ? 'West' : 'East';
  const at = (x: number, v: number): [number, number] => [s * (56 + v * cos(A) + x * sin(A)), -2 * -s + v * sin(A) - x * cos(A)], way = (dx: number, dv: number) => face(s * (dv * cos(A) + dx * sin(A)), dv * sin(A) - dx * cos(A));
  const box = (x0: number, x1: number, y0: number, y1: number, v0: number, v1: number, look: S) => { const [X, Z] = at((x0 + x1) / 2, (v0 + v1) / 2); block([X, y0, Z], [v1 - v0, y1 - y0, x1 - x0], s < 0 ? A : -A, look); };
  group(`${name} base`, () => {
    box(-12, 12, -0.6, 0.08, 0, 17, FLOOR); box(-15, 28, -0.6, 0.05, -10, 0, FLOOR); box(12, 28, -0.6, 0.05, 0, 10, FLOOR);
    for (const [a, b] of [[-12, -9.5], [-4.5, -1.5], [3.5, 12]] as const) box(a, b, 0, 3.1, 0, 0.5, CON); box(-12, 12, 3.1, 4, 0, 0.5, T);
    for (const x of [-12, 11.5]) { box(x, x + 0.5, 0, 4, 0.5, 8.5, CON); box(x, x + 0.5, 0, 4, 11.5, 17, CON); box(x, x + 0.5, 2.7, 4, 8.5, 11.5, CON); }
    box(-11.5, 11.5, 0, 4, 16.5, 17, CON); for (const [a, b, y] of [[-11.5, -8.6, 0], [-8.6, -6.1, 2.6], [-6.1, 6, 0], [6, 8.5, 2.6], [8.5, 11.5, 0]] as const) box(a, b, y, 4, 8, 8.5, CON); // inner wall, two doors
    box(-9.8, -4.6, 0, 2.6, 5.2, 5.6, CON); box(4.6, 10, 0, 2.6, 5.2, 5.6, CON); for (const x of [-9.3, 9]) box(x, x + 0.3, 0, 2.7, 8.5, 13.2, CON); // screens before the inner doors, and a turn behind each side door
    box(-12, 12, 4, 4.4, 0, 17, FLOOR); for (const x of [-12, 11.7]) box(x, x + 0.3, 4.4, 5.4, x < 0 ? 10.6 : 0, 17, CON); box(-12, -11.7, 4.4, 5.4, 0, 8, CON); box(-12, 12, 4.4, 5.4, 0, 0.3, CON); box(-12, 12, 4.4, 5.4, 16.7, 17, CON); box(-3, 3, 4.4, 5.9, 6, 6.5, CON);
    for (let i = 0; i < 15; i++) box(-14.6, -12, i ? 0 : -0.2, 0.293 * (i + 1), -1 + 0.6 * i, -0.4 + 0.6 * i, CON); box(-14.6, -12, 4, 4.4, 8, 10.6, CON); box(-14.6, -14, 0, 4, 10, 10.6, CON); // stair to the roof
    for (const x of [-17, 16.4]) box(x, x + 0.6, -0.3, 3, x < 0 ? 0.5 : -1, 14, CON);
    for (const x of [-7.7, -5.5, -3.3, -1.1, 1.1, 3.3, 5.5, 7.7]) { const [X, Z] = at(x, 14.4); starts.push({ id: id('spawn'), position: [r(X), 0.08, r(Z)], kind: 'spawn', yaw: way((x < 0 ? -7.4 : 7.2) - x, -6), faction: team }); }
    // dressing: railings on the parapet, two lamps on the band, a flagpole, olive crates by the doors
    box(-12, 12, 5.95, 6.05, 0.1, 0.18, RAIL); box(-12, 12, 5.65, 5.75, 0.1, 0.18, RAIL); for (let i = 0; i <= 8; i++) box(-12 + i * 2.99, -11.93 + i * 2.99, 5.4, 5.95, 0.1, 0.18, RAIL);
    box(-14.6, -14.53, 5.3, 5.4, 8, 10.6, RAIL); for (const v of [8, 10.53]) box(-14.6, -14.53, 4.4, 5.33, v, v + 0.07, RAIL); for (let i = 0; i < 15; i += 2) box(-14.6, -14.53, 0.293 * (i + 1), 0.293 * (i + 1) + 0.95, -0.75 + 0.6 * i, -0.68 + 0.6 * i, RAIL);
    box(-10.6, -10.5, 4.4, 9.4, 3.4, 3.5, RAIL); box(-10.57, -10.51, 8.3, 9.3, 3.5, 5.1, T);
    for (const x of [-2.9, 5]) { box(x - 0.45, x + 0.45, 3.4, 3.78, -0.16, 0, RAIL); box(x - 0.38, x + 0.38, 3.46, 3.72, -0.22, -0.16, LAMP); }
    for (const [x0, x1, y0, y1, v0, v1] of [[4.2, 5.6, 0.05, 0.75, -1.2, -0.4], [4.3, 5.5, 0.75, 1.35, -1.15, -0.45], [6, 7.2, 0.05, 0.7, -1.3, -0.5], [-11.6, -10.4, 0.05, 0.75, -1.2, -0.4]] as const) box(x0, x1, y0, y1, v0, v1, OLIVE);
    const put = (x: number, v: number) => { const [X, Z] = at(x, v); return [r(X), 0.08, r(Z)]; };
    flags.push({ id: id('flag'), position: put(0, 6.6), kind: 'flag', yaw: way(0, -1), team });
    for (const [model, x, v] of [['gun_jeep', -7, 2.6], ['troop_buggy', 19, 2], ['tank', 24.5, 0]] as const) mounts.push({ id: id('mount'), position: put(x, v), kind: 'mount', model, yaw: way(0, -1), faction: team, respawnSeconds: null });
    for (const [item, x, v, y] of [['weapon_rifle', -4, 11.5, 0.08], ['weapon_burst_rifle', 4, 11.5, 0.08], ['ammo_rifle', 2, 10.5, 0.08], ['health_small', 3, 12, 4.4]] as const) { const [X, Z] = at(x, v); pick(item, X, y, Z); }
  });
}
// ---- The ruins: broken walls toward the road, cross walls with a way through at their north end, walls at the back
/** A wall in two steps, as if the top had fallen: long side along x or z, higher at the first end (or the last, `back`). */
const wall = (x0: number, x1: number, z0: number, z1: number, h: number, back = false) => { const y = Math.min(ground(x0, z0), ground(x1, z1), ground(x0, z1), ground(x1, z0)) - 0.4, along = x1 - x0 > z1 - z0, k = back ? 0.42 : 0.58, hi = y + 0.4 + h, lo = y + 0.4 + h * 0.62;
  if (along) { const c = x0 + (x1 - x0) * k; wbox(x0, c, y, back ? lo : hi, z0, z1, RUIN); wbox(c, x1, y, back ? hi : lo, z0, z1, RUIN); } else { const c = z0 + (z1 - z0) * k; wbox(x0, x1, y, back ? lo : hi, z0, c, RUIN); wbox(x0, x1, y, back ? hi : lo, c, z1, RUIN); } };
group('Ruins', () => {
  for (const [x0, x1, z0, z1, h, back] of [[-47, -39, -27.4, -26.6, 1.7, 0], [-36, -27, -30.6, -29.8, 1.9, 1], [-23.5, -17.6, -31.4, -30.6, 2.4, 0], [-10.4, -5, -31.4, -30.6, 1.6, 1], [-2, 7.5, -30.4, -29.6, 2.2, 0], [10.5, 18.5, -27.4, -26.6, 1.6, 1], [21.5, 30.5, -24.4, -23.6, 2, 0], [33.5, 42, -22.4, -21.6, 1.7, 1],
    [-42, -41.2, -40, -34, 1.6, 0], [-30.4, -29.6, -42, -34.2, 2.5, 0], [-4.4, -3.6, -43, -34.6, 2.4, 1], [11.6, 12.4, -38, -31, 2, 0], [27.6, 28.4, -34, -29.4, 1.6, 1], [-28, -21, -46.4, -45.6, 2.4, 1], [0, 9, -43.4, -42.6, 2.6, 0], [19, 26, -38.4, -37.6, 1.6, 1], [-63, -54, -34.4, -33.6, 1.9, 0], [-52, -47.6, -31, -30.2, 2.1, 1], [44.5, 52, -19.4, -18.6, 1.9, 0], [55, 60, -23.4, -22.6, 1.8, 1]] as const) wall(x0, x1, z0, z1, h, !!back); });
group('Watch tower', () => { const X = -14, t = (a0: number, a1: number, y0: number, y1: number, d0: number, d1: number, look: S) => wbox(X + a0, X + a1, y0, y1, -d1, -d0, look); // a across, d south
  t(-3.8, -1.2, 0, 7.6, 34.6, 35.2, RUIN); t(1.2, 3.8, 0, 7.6, 34.6, 35.2, RUIN); t(-1.2, 1.2, 2.6, 4.8, 34.6, 35.2, RUIN); t(-1.2, 1.2, 6.8, 7.6, 34.6, 35.2, RUIN); // door and window to the north
  for (const [a0, a1] of [[-3.8, -3.2], [3.2, 3.8]] as const) { t(a0, a1, 0, 4.8, 35.2, 41.8, RUIN); t(a0, a1, 6.8, 7.6, 35.2, 41.8, RUIN); t(a0, a1, 4.8, 6.8, 35.2, 37.3, RUIN); t(a0, a1, 4.8, 6.8, 39.7, 41.8, RUIN); }
  t(-3.8, -1, 0, 4, 41.8, 42.4, RUIN); t(1, 3.8, 0, 4, 41.8, 42.4, RUIN); t(-1, 1, 2.6, 4, 41.8, 42.4, RUIN); t(-3.8, -1.2, 4, 7.6, 41.8, 42.4, RUIN); t(1.6, 3.8, 4, 7.6, 41.8, 42.4, RUIN); t(-1.2, 1.6, 6.8, 7.6, 41.8, 42.4, RUIN); t(-3.2, 3.2, 3.6, 4, 35.2, 41.8, WOOD);
  for (let i = 0; i < 14; i++) t(-9.7 + 0.6 * i, -9.1 + 0.6 * i, -0.3, 0.2857 * (i + 1), 42.4, 44.6, RUIN); t(-1.3, 2, 3.6, 4, 42.4, 44.6, WOOD); t(1.4, 2, -0.3, 3.6, 42.4, 44.6, RUIN); });
group('Lookout', () => { wbox(10, 18, 4.7, 5, 36, 44, WOOD); for (const x of [10.2, 17.4]) for (const z of [36.2, 39.6]) wbox(x, x + 0.4, -2.2, 4.7, z, z + 0.4, WOOD); for (const x of [10, 17.85]) for (const y of [5.5, 6]) wbox(x, x + 0.15, y, y + 0.1, 36, 43, RAIL); wbox(10, 18, 5, 6, 36, 36.15, WOOD); });
// ---- Rocks: the same turned by half a circle on the open floor; along the bed and between the walls each its own
group('Valley rocks', () => { for (const [k, x, z, c, a] of [['outcrop', -8, -3, 1.5, 0.4], ['boulder_round', 1, -7.5, 1.6, 1.2], ['boulder_round', -17, 3, 1.5, 0.3], ['boulder_angular', -22, -6, 1.6, 0.7], ['boulder_round', -30, 18, 2, 1.4], ['boulder_angular', -6, 14, 1.5, 2.1], ['boulder_round', 30, -20, 2.1, 0.8]] as const) both(`env.rock.${k}`, x, z, c, a, k === 'outcrop' ? 0.25 : 0.1); });
group('Stream rocks', () => { for (const [k, x, z, c, a] of [['boulder_round', -48.5, 14.5, 2.2, 0.4], ['boulder_round', -52, 22, 2, 1.8], ['boulder_round', -40, 19.5, 2.2, 0.9], ['boulder_round', -28, 20.5, 2, 2], ['boulder_round', -10, 28.8, 1.9, 0.3], ['boulder_round', -3, 28.9, 1.7, 1.3], ['boulder_round', 31, 28.9, 1.9, 2.2], ['boulder_round', 24, 28.8, 2, 1.1], ['boulder_round', 37, 28.6, 2.1, 0.2], ['boulder_round', 48, 24, 2.3, 1.6], ['boulder_round', 53, 32, 2.1, 0.6], ['boulder_angular', -34, 26.5, 1, 1], ['boulder_angular', -12, 32.4, 1.1, 2], ['boulder_angular', 6, 34, 1, 0.5], ['boulder_angular', 27, 32, 1.1, 1.5], ['boulder_round', 2, 47, 1.8, 0.4], ['boulder_round', 28, 46, 1.9, 1.6]] as const) prop(`env.rock.${k}`, x, z, c, a); });
group('Ruins rocks', () => { for (const [k, x, z, c, a] of [['boulder_round', -57, -25, 2.3, 1], ['boulder_round', -51, -33, 2, 2], ['boulder_round', -35, -38, 1.7, 0.4], ['boulder_angular', 4, -37, 1.6, 2.2], ['boulder_round', 20, -33, 1.7, 0.9], ['boulder_round', 34, -30, 1.8, 1.4], ['boulder_round', 49, -20, 2.2, 0.2], ['boulder_round', 58, -31, 2.1, 2.6]] as const) prop(`env.rock.${k}`, x, z, c, a); });
// ---- Dressing at the board's three places: behind the west base, its garage, the west end of the ruins
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
/** A patch of flowers: `count` of one variant (0 white, 1 yellow, 2 purple) round a spot. */
const flowers = (x: number, z: number, rad: number, count: number, variant: number, scale = 1.3) => { for (let i = 0; i < count; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * rad; prop('env.flower.meadow', x + d * cos(a), z + d * sin(a), r(scale * (0.8 + rnd() * 0.5)), a, 0.02, { solid: false, ...(variant ? { variant } : {}) }); } };
group('Flowers', () => { flowers(-74, 23, 2.2, 14, 2, 1.7); flowers(-65, 26, 3.5, 12, 1); flowers(-58, 27, 3, 8, 0); flowers(-37, -7, 2.5, 10, 1); flowers(-41, -15, 2.5, 8, 2); flowers(-46, -13.5, 2, 6, 0); flowers(-37, -31.8, 1.4, 9, 2, 1.7); flowers(-28, -33, 2.5, 10, 1); flowers(-20, -29, 2.5, 8, 0); flowers(-24, 2, 4, 12, 1); flowers(-8, 9, 4, 10, 1); flowers(10, -12, 4, 10, 0); });
group('Undergrowth', () => { for (const [x, z, c] of [[-72, 24, 1.3], [-78, 21, 1.1], [-64, 25, 1.2], [-34, -8.5, 1], [-26.5, -29, 1.2], [-18, -33, 1], [-45, 20, 1.2], [17, 28.4, 1.1], [44, -16, 1.2], [-52, 36, 1.3], [38, 44, 1.2]] as const) prop('env.shrub.laurel', x, z, c, x, 0); prop('env.deadwood.log', -25, -27.6, 2.2, 1.1, 0); });
group('Ruins gate', () => { wbox(-37.4, -36.6, -0.4, 4.2, -33.9, -33, RUIN); wbox(-37.4, -36.6, -0.4, 3.3, -35.4, -33.9, RUIN); wbox(-37.4, -36.6, -0.4, 2.2, -37, -35.4, RUIN); });
group('Trees', () => { for (const [x, z, c] of [[-78, 26, 1.2], [-78, 34, 1.3], [-56, 42, 1], [-40, 44, 1.2], [-20, 56, 1.2], [33, 53, 1.2], [58, 38, 1.1], [72, 42, 1.3], [-80, -26, 1.2], [-58, -46, 1.3], [52, -44, 1.1],] as const) prop('env.conifer.pine_tall', x, z, c, x, 0); });
for (const [x, z] of [[-36, 26], [0, 33], [34, 33], [-20, -34], [6, -33], [35, -27], [30, 45], [-48, 34], [50, -34], [-22, 14], [22, -14], [-2, -12]] as const) starts.push({ id: id('spawn'), position: [x, r(ground(x, z)), z], kind: 'spawn', yaw: face(-x, -z), faction: null });
for (const [item, x, y, z] of [['weapon_rockets', 14, null, 33], ['weapon_sniper', -14, 4, -38], ['weapon_shotgun', -34, null, 26], ['weapon_marksman', 30, null, -27], ['armor_large', 2, null, 33], ['health_large', 0, null, -36], ['health_small', -26, null, -33], ['health_small', 30, null, 33], ['health_small', 18, null, -31], ['health_small', -20, null, 31], ['armor_small', 14, 5, 40], ['ammo_explosive', -6, null, 33], ['ammo_sniper', -8, null, -33], ['ammo', 24, null, 46], ['grenades', 0, null, 0]] as const) pick(item, x, y, z);
for (const [name, list] of groups) { run(name, { kind: 'addEntities', entities: list }); const g = groupCommand(m.doc, { tiles: [], setPieces: [], entities: list.map((e: any) => e.id) } as any, name); if ('error' in g) console.log('group', name, g.error); else run('Group', g.command); }
run('Starts', { kind: 'addEntities', entities: [...starts, ...flags, ...mounts] }); run('Pickups', { kind: 'addEntities', entities: picks });
run('Hills', { kind: 'addEntities', entities: ([[0, null, 0, 7], [-14, null, -32, 5], [14, null, 33, 5]] as const).map(([x, y, z, radius]) => ({ id: id('hill'), position: [x, y ?? r(ground(x, z)), z], kind: 'hill', radius })) });
run('Bounds', { kind: 'setBounds', before: m.doc.bounds, after: { min: [-88, -57], max: [88, 60], style: 'invisible', height: 40 } });
run('Backdrop', { kind: 'setBackdrop', before: m.doc.backdrop, after: { sky: sm.SKY ?? 'clear', scenery: sm.SCENE ?? 'mountains', ground: 'grass', haze: 0.25 } });
run('Weather', { kind: 'setWeather', before: m.doc.weather ?? null, after: { fall: 'none', amount: 0, wind: 0.25, fog: 0, clouds: 0.12 } });
run('Modes', { kind: 'setMetadata', before: { supportedModes: m.doc.metadata.supportedModes, recommendedPlayers: m.doc.metadata.recommendedPlayers }, after: { supportedModes: ['core.ctf', 'core.tdm', 'core.koth', 'core.deathmatch'], recommendedPlayers: { min: 8, max: 16 } } }); m.setTimeOfDay(Number(process.env.HOUR ?? 12.75)); m.setDayCycle(0);
for (const [x0, z0, x1, z1] of [[-45, 26, -23, 26], [-22, 27, -18, 32], [-18, 33, 43, 33]] as const) { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 2.5); for (let i = 0; i <= n; i++) m.brush('paint', x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, { radius: 2 + (i % 3) * 0.4, ground: 'core.pbr_gravel', holdMs: 0 }); }
// the crests roughened, and drier grass in loose patches
for (const [x, z] of [[-86, 54], [-70, 66], [-54, 72], [-40, 70], [-24, 70], [-8, 74], [10, 71], [28, 74], [42, 75], [56, 68], [72, 62], [88, 52], [104, 55], [-60, 86], [-30, 90], [0, 90], [30, 92], [62, 86], [92, 74], [-100, 0], [-100, 18], [-104, -20], [-64, -65], [-40, -70], [-16, -66], [8, -71], [34, -67], [58, -63], [80, -54], [100, -46], [118, 58], [120, -38]] as const) m.brush('roughen', x, z, { radius: 9, strength: 1, holdMs: 900, seed: Math.round(Math.abs(x * 7 + z)) + 1 });
for (const [x, z, R] of [[-30, 40, 8], [-60, 34, 7], [-6, 18, 6], [16, 4, 7], [-20, -9, 5], [40, 18, 6], [44, -38, 8], [-52, -44, 7], [8, -48, 7], [68, -14, 7], [90, 10, 12], [112, -12, 14], [-22, 50, 6], [132, 22, 16], [58, 40, 8], [-75, -8, 5], [76, 28, 8]] as const) for (let i = 0; i < 7; i++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * R; m.brush('paint', x + d * cos(a), z + d * sin(a) * 0.7, { radius: 2 + rnd() * R * 0.3, ground: 'core.pbr_forest', holdMs: 0 }); }
m.paintRules([{ ground: sm.ROCK ?? 'core.rippled_sand', slope: [42, 90], plants: 0 }, { ground: 'base', height: [1.1, 80], plants: 0 }, { ground: 'base', height: [-20, -0.5], plants: 0 }, { ground: 'base', plants: Number(sm.PLANTS ?? 1) }]); if (typeof m.settle === 'function') m.settle();
const text = m.exportJson(); writeFileSync(out, text); const l: any = loadMap(text); const c: any = {}; for (const e of m.doc.entities) c[e.kind] = (c[e.kind] ?? 0) + 1;
console.log(l.ok ? 'opens' : 'REFUSED', JSON.stringify(c), text.length, 'bytes'); for (const i of (l.issues ?? []).slice(0, 25)) console.log(i.severity, i.code, i.message.slice(0, 200));
