// The Canyon, rough draft: packages/server/node_modules/.bin/tsx docs/handoffs/map-mergers/canyon/canyon.mts <out.json>. MapMaker's own commands only. Drawn along z and turned a quarter as it is written (x, z -> z, -x), so the sun reaches both bases: Embers west, Tide east, mirrored; ledge north, ruins south.
import { writeFileSync } from 'node:fs';
import { MapActions, applyCommand, createRng, loadMap, setIdRandom, groupCommand, newTerrain, newMapDocument } from '../../../../packages/shared/src/index.ts';
const out = process.argv[2]!; setIdRandom(createRng(3012));
let doc: any = { ...newMapDocument('The Canyon', new Date('2026-12-30T12:00:00Z')), terrain: newTerrain(260, 2, [0, 0], 'ground.meadow') };
doc = applyCommand(doc, { kind: 'removeTiles', tiles: doc.classicStructure.tiles } as any); doc = applyCommand(doc, { kind: 'removeEntities', entities: doc.entities } as any);
const m: any = new MapActions(doc); const run = (l: string, c: any) => m.run(l, c);
type S = [string, string | null];
const CON: S = ['core.pbr_concrete', '#a39a8c'], FLOOR: S = ['core.pbr_concrete', '#8b8478'], ORANGE: S = ['core.pbr_concrete', '#c4622a'], BLUE: S = ['core.pbr_concrete', '#3f78b8'], RAIL: S = ['core.pbr_steel', '#3a3c40'], RUIN: S = ['core.pbr_castle_stone', '#b3a68f'], WOOD: S = ['core.pbr_weathered_planks', null];
let things: any[] = [], n = 0; const groups: [string, any[]][] = []; const r = (v: number) => Math.round(v * 1000) / 1000; const id = (k: string) => `${k}_c${(++n).toString(36).padStart(4, '0')}`;
const group = (name: string, f: () => void) => { const old = things; things = []; f(); groups.push([name, things]); things = old; };
/** The quarter turn. */
const Q = (x: number, z: number): [number, number] => [r(z), r(-x)], turn = (e: any) => { const [a, b] = Q(e.position[0], e.position[2]); return { ...e, position: [a, e.position[1], b], ...(e.yaw !== undefined && e.kind !== 'block' ? { yaw: r((e.yaw + Math.PI / 2) % (2 * Math.PI)) } : {}), ...(e.size ? { size: [e.size[2], e.size[1], e.size[0]] } : {}) }; };
const ground = (x0: number, z0: number) => { const [x, z] = Q(x0, z0); const t = m.doc.terrain; const c = Math.round((x - t.origin[0]) / t.spacing), q = Math.round((z - t.origin[1]) / t.spacing); return t.baseY + (t.heights[q * t.cols + c] ?? 0) / 100; };
const low = (x: number, z: number, d: number) => Math.min(...[[0, 0], [d, 0], [-d, 0], [0, d], [0, -d]].map(([a, b]) => ground(x + a!, z + b!)));
/** The half's own z: the base 12 m nearer than first drawn, the valley drawn in to match. */
let RAW = false;
const Z = (z: number) => RAW ? z : Math.abs(z) >= 46 ? z - 12 * Math.sign(z) : r(z * 34 / 46);
let s = -1; // which half: -1 south, 1 north
/** A block from two corners, given for the north half and mirrored for the south one. */
const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, look: S) => { z0 = Z(z0); z1 = Z(z1); const a = s > 0 ? z0 : -z1, b = s > 0 ? z1 : -z0;
  things.push({ id: id('block'), kind: 'block', position: [r((x0 + x1) / 2), r(y0), r((a + b) / 2)], size: [r(x1 - x0), r(y1 - y0), r(b - a)], yaw: 0, material: look[0], tint: look[1], behaviour: 'solid', trigger: 'step', delay: 0, health: 100 }); };
const prop = (model: string, x: number, z: number, scale = 1, yaw = 0, sink = 0.1, o: any = {}) => { z = Z(z); things.push({ id: id('prop'), kind: 'prop', position: [x, r(low(x, s * z, model.startsWith('env.rock') ? scale * (model.endsWith('outcrop') ? 2 : 1.2) : 1.3) - sink * scale), s * z], model, yaw: r(s > 0 ? yaw : Math.PI - yaw), scale, solid: true, tint: null, ...o }); };
// ---- The ground: cliffs all round, a grassy rise in the middle, a ledge in the west, a dry stream bed under it
const plat = (x0: number, z0: number, x1: number, z1: number, y: number, blend: number) => m.plateau({ from: Q(x0, z0), to: Q(x1, z1), y, snap: false, blend });
// Sheer cliffs first (blend 0: the ground steps up within one 2 m square), then the soft shapes on the valley floor.
plat(-130, -130, -58, 130, 19, 0); plat(56, -130, 130, 130, 12, 0); plat(-130, 76, 130, 130, 21, 0); plat(-130, -130, 130, -76, 21, 0);
plat(-130, -130, -72, 130, 27, 0); plat(74, -130, 130, 130, 18, 0); plat(50, -76, 56, 76, 7, 0); // upper steps, and a low one in the east
plat(-14, -7, 12, 7, 3.2, 12);
plat(-39, -42, -35, 42, -1.8, 3); // stream bed
plat(-58, -30, -47, 30, 5, 0); // ledge
for (const q of [-1, 1]) m.ramp({ from: Q(-52, 45 * q), to: Q(-52, 29 * q), width: 6, fromY: 0, toY: 5, blend: 0 });
// ---- The vehicle loop, 9 m wide, and the way out to each base
const style = process.env.STYLE ?? 'dirt'; const loop = m.drawPath([[-23, 0], [-22, 16], [-14, 28], [2, 33], [17, 28], [23, 15], [24, 0], [23, -15], [17, -28], [2, -33], [-14, -28], [-22, -16]].map(([x, z]) => Q(x!, z!)), { style, width: 8 });
run('Closed path', { kind: 'setPaths', before: m.doc.paths, after: m.doc.paths.map((p: any) => p.id === loop ? { ...p, closed: true } : p) });
// ---- Bases, ruins, lookout: one half, then the other
const starts: any[] = [], mounts: any[] = [], flags: any[] = [], picks: any[] = [];
const yawTo = (dx: number, dz: number) => r(Math.atan2(dx, dz * s)); const pick = (item: string, x: number, y: number | null, z: number) => picks.push({ id: id('pickup'), position: [x, y ?? r(ground(x, s * Z(z))), s * Z(z)], kind: 'pickup', item: `core.${item}`, respawnSeconds: null });
for (s of [-1, 1]) { const T = s < 0 ? ORANGE : BLUE, team = s < 0 ? 'embers' : 'tide';
  group(`${s < 0 ? 'West' : 'East'} base`, () => {
    box(-12, 12, -0.6, 0.08, 60, 77, FLOOR); box(-24, 28, -0.6, 0.05, 50, 60, FLOOR); box(12, 28, -0.6, 0.05, 60, 70, FLOOR); // floor, yard
    const front = (x0: number, x1: number) => { box(x0, x1, 0, 3.1, 60, 60.5, CON); }; front(-12, -9.5); front(-4.5, -1.5); front(3.5, 12); box(-12, 12, 3.1, 4, 60, 60.5, T); // garage front with its colour band
    for (const x of [-12, 11.5]) { box(x, x + 0.5, 0, 4, 60.5, 68.5, CON); box(x, x + 0.5, 0, 4, 71.5, 77, CON); box(x, x + 0.5, 2.7, 4, 68.5, 71.5, CON); }
    box(-11.5, 11.5, 0, 4, 76.5, 77, CON); box(-11.5, -10.6, 0, 4, 68, 68.5, CON); box(-10.6, -8.1, 2.6, 4, 68, 68.5, CON); box(-8.1, 7.5, 0, 4, 68, 68.5, CON); box(-11.5, -6.5, 0, 2.6, 65.2, 65.6, CON); box(10, 11.5, 0, 4, 68, 68.5, CON); box(7.5, 10, 2.6, 4, 68, 68.5, CON); box(5.5, 11.5, 0, 2.6, 65.2, 65.6, CON); // inner wall, its door, a screen before it
    box(-12, 12, 4, 4.4, 60, 77, FLOOR); for (const x of [-12, 11.7]) box(x, x + 0.3, 4.4, 5.4, x < 0 ? 63 : 60, 77, CON); box(-12, 12, 4.4, 5.4, 60, 60.3, CON); box(-12, 12, 4.4, 5.4, 76.7, 77, CON); box(-3, 3, 4.4, 5.9, 66, 66.5, CON);
    for (let i = 0; i < 15; i++) box(-14.6, -12, i ? 0 : -0.2, 0.293 * (i + 1), 51.5 + 0.6 * i, 52.1 + 0.6 * i, CON); box(-14.6, -12, 0, 4.4, 60.5, 63, CON); // stair to the roof
    for (const x of [-17, 16.4]) box(x, x + 0.6, 0, 3, x < 0 ? 60.5 : 59, 74, CON); // side doors' screens
    for (const [x, z] of [[-9, 73], [-6.4, 73], [-3.8, 73], [-1.2, 73], [1.4, 73], [4, 73], [6.6, 73], [9.2, 73]] as const) starts.push({ id: id('spawn'), position: [x, 0.08, s * Z(z)], kind: 'spawn', yaw: yawTo((x < 0 ? -9.4 : 8.8) - x, -5), faction: team });
    flags.push({ id: id('flag'), position: [0, 0.08, s * Z(66.6)], kind: 'flag', yaw: yawTo(0, -1), team });
    for (const [model, x, z] of [['gun_jeep', -7, 63.6], ['troop_buggy', 18, 63], ...(process.env.TANK === '0' ? [] : [['tank', 24, 63]])] as any) mounts.push({ id: id('mount'), position: [x, 0.08, s * Z(z)], kind: 'mount', model, yaw: yawTo(0, -1), faction: team, respawnSeconds: null });
    pick('weapon_rifle', -8, 0.08, 72.5); pick('weapon_burst_rifle', 5, 0.08, 72.5); pick('ammo_rifle', 9, 0.08, 74); pick('grenades', -10, 0.08, 72); pick('weapon_smg', -1, 0.08, 71); pick('health_small', 3, 4.4, 72);
  });
  group(`${s < 0 ? 'West' : 'East'} ruins`, () => {
    // the covered way in the east: broken walls and boulders from the base's side door to the tower
    for (const [x0, x1, h, z0, z1] of [[27.5, 28.3, 1.5, 49, 58], [30, 30.8, 1.9, 36, 46], [27.6, 28.4, 1.4, 27, 34], [28, 28.8, 2.4, 13, 24], [28, 28.8, 1.3, 4.5, 10], [36, 42, 1.5, 38.5, 39.3], [35, 35.8, 1.4, 48, 53], [33, 42, 2.6, 20, 20.8], [44.5, 45.3, 2.2, 8, 20], [36, 38.5, 1.3, 28, 28.8]] as const) { const y = Math.min(ground(x0, s * Z(z0)), ground(x1, s * Z(z1)), ground(x0, s * Z(z1))) - 0.3; const long = z1 - z0 > x1 - x0;
      if (long) { const mid = z0 + (z1 - z0) * 0.6; box(x0, x1, y, y + h + 0.3, z0, mid, RUIN); box(x0, x1, y, y + h * 0.62 + 0.3, mid, z1, RUIN); } else { const mid = x0 + (x1 - x0) * 0.55; box(x0, mid, y, y + h * 0.62 + 0.3, z0, z1, RUIN); box(mid, x1, y, y + h + 0.3, z0, z1, RUIN); } }
    // two walls that close the open stretch between the base and each covered way
    RAW = true; for (const [x0, x1, h, z0, z1] of [[-31, -24.5, 1.7, 41, 41.8], [-24, -19, 2, 39.4, 40.2], [28, 28.8, 1.9, 47.5, 58], [34, 40, 1.8, 42, 42.8], [29.6, 30.4, 1.8, 2.5, 8], [-46, -40, 2, 46, 46.8]] as const) box(x0, x1, -0.3, h, z0, z1, RUIN); RAW = false;
    // the tower's half: door, windows, floor
    RAW = true; box(34.4, 41.6, 0, 7.6, 3.2, 3.8, RUIN); RAW = false;
    for (const [x, z, k, a] of [[21, 72, 2.4, 1], [30, 64, 2.2, 2], [33.5, 43, 1.7, 0.4], [40, 45, 1.8, 2.2], [32, 33, 1.6, 0.9], [41, 32, 1.9, 1.4], [46, 26, 2.2, 0.2]] as const) prop('env.rock.boulder_round', x, z, k, a);
  });
  group(`${s < 0 ? 'West' : 'East'} rocks`, () => {
    // from the base's west side door to the stream bed, along the bed, and on the ledge
    for (const [x, z, k, a] of [[-21, 70, 2.3, 0.4], [-26, 65, 2.4, 1.8], [-30.5, 58, 2.3, 0.9], [-31.5, 44, 2.0, 2], [-31, 30, 2.2, 0.3], [-31.5, 16, 2.1, 1.1], [-49.5, 26, 1.8, 0.4], [-50, 12, 2, 1.6]] as const) prop('env.rock.boulder_round', x, z, k, a);
    for (const [x, z, k, a] of [[-37, 50, 1.1, 1], [-38, 36, 1.2, 2], [-36, 22, 1.2, 0.5], [-38, 9, 1.1, 1.5], [4, 24, 1.6, 0.7], [-8, 30, 1.7, 1.9], [10, 12, 1.5, 0.2]] as const) prop('env.rock.boulder_angular', x, z, k, a);
    for (const [x, z, k, a] of [[-11, 9, 1.8, 0.4], [9, 9, 1.7, 1.7], [-1, 14, 1.6, 2.6]] as const) prop('env.rock.outcrop', x, z, k, a, 0.25);
    for (const [x, z] of [[-27, 74], [-44, 66], [-52, 70], [38, 70], [45, 62], [47, 44], [-28, 82], [32, 80], [-55, 34], [-55, 18]] as const) prop('env.conifer.pine_tall', x, z, 1.1, x, 0);
    for (const [x, z] of [[-26, 51], [33, 59], [47, 34], [-29, 24], [-5, 19], [13, 28]] as const) prop('env.shrub.laurel', x, z, 1.1, x, 0);
  });
  for (const [x, z] of [[-37, 42], [-37, 18], [36, 30], [40, 10], [-52, 24], [0, 30]] as const) starts.push({ id: id('spawn'), position: [x, r(ground(x, s * Z(z))), s * Z(z)], kind: 'spawn', yaw: yawTo(0, -1), faction: null });
  pick('health_small', -37, null, 30); pick('health_small', 38, null, 24); pick('ammo_explosive', 14, null, 26); pick('weapon_shotgun', 39, null, 14); pick('weapon_marksman', -52, null, 20); pick('armor_small', -37, null, 12);
}
s = 1; RAW = true; group('Watch tower', () => { for (const [x0, x1, y0, y1] of [[34.4, 35, 0, 7.6]] as const) { box(x0, x1, y0, y1, 1.2, 3.2, RUIN); box(x0, x1, y0, y1, -3.2, -1.2, RUIN); box(x0, x1, 2.6, 4.8, -1.2, 1.2, RUIN); box(x0, x1, 6.8, 7.6, -1.2, 1.2, RUIN); }
  box(41, 41.6, 0, 4.8, -3.2, -1, RUIN); box(41, 41.6, 0, 4.8, 1, 3.2, RUIN); box(41, 41.6, 2.6, 4, -1, 1, RUIN); box(41, 41.6, 6.8, 7.6, -3.2, 3.2, RUIN); box(41, 41.6, 4.8, 6.8, 2, 3.2, RUIN); box(41, 41.6, 4.8, 6.8, -3.2, -2, RUIN); box(35, 41, 3.6, 4, -3.2, 3.2, WOOD);
  for (let i = 0; i < 14; i++) box(41.6, 43.8, -0.3, 0.2857 * (i + 1), -11.4 + 0.6 * i, -10.8 + 0.6 * i, RUIN); box(41.6, 43.8, -0.3, 4, -3, 1.6, RUIN); });
group('Lookout', () => { box(-48, -40, 4.7, 5, -4, 4, WOOD); for (const [x, z] of [[-40.6, -3.8], [-40.6, 3.4], [-44, -3.8], [-44, 3.4]] as const) box(x, x + 0.4, -2.2, 4.7, z, z + 0.4, WOOD); for (const z of [-4, 3.85]) for (const y of [5.5, 6]) box(-47, -40, y, y + 0.1, z, z + 0.15, RAIL); box(-40.15, -40, 5, 6, -4, 4, WOOD); });
pick('weapon_sniper', -43, 5, 0); pick('weapon_rockets', 0, null, 0); pick('health_large', 38, 4, 0); pick('armor_large', -37, null, 0);
// steps back 1 cm where two looks share a plane come with the dressing.
for (const g of groups) g[1] = g[1].map(turn);
for (const [name, list] of groups) { run(name, { kind: 'addEntities', entities: list }); const g = groupCommand(m.doc, { tiles: [], setPieces: [], entities: list.map((e: any) => e.id) } as any, name); if ('error' in g) console.log('group', name, g.error); else run('Group', g.command); }
run('Starts', { kind: 'addEntities', entities: [...starts, ...flags, ...mounts].map(turn) }); run('Pickups', { kind: 'addEntities', entities: picks.map(turn) });
run('Hills', { kind: 'addEntities', entities: ([[0, null, 0, 7], [38, 0, 0, 5], [-37, null, 0, 5]] as const).map(([x, y, z, radius]) => ({ id: id('hill'), position: [x, y ?? r(ground(x, z)), z], kind: 'hill', radius })).map(turn) });
run('Bounds', { kind: 'setBounds', before: m.doc.bounds, after: { min: [-80, -58], max: [80, 62], style: 'invisible', height: 40 } });
run('Backdrop', { kind: 'setBackdrop', before: m.doc.backdrop, after: { sky: 'clear', scenery: 'mountains', ground: 'grass', haze: 0.35, border: 'cliffs' } });
run('Modes', { kind: 'setMetadata', before: { supportedModes: m.doc.metadata.supportedModes, recommendedPlayers: m.doc.metadata.recommendedPlayers }, after: { supportedModes: ['core.ctf', 'core.tdm', 'core.koth', 'core.deathmatch'], recommendedPlayers: { min: 8, max: 16 } } }); m.setTimeOfDay(Number(process.env.HOUR ?? 12)); m.setDayCycle(0);
m.paintRules('starter'); if (typeof m.settle === 'function') m.settle();
const text = m.exportJson(); writeFileSync(out, text); const l: any = loadMap(text); const c: any = {}; for (const e of m.doc.entities) c[e.kind] = (c[e.kind] ?? 0) + 1;
console.log(l.ok ? 'opens' : 'REFUSED', JSON.stringify(c), text.length, 'bytes'); for (const i of (l.issues ?? []).slice(0, 25)) console.log(i.severity, i.code, i.message.slice(0, 200));
