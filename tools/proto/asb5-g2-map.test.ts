// PROTO AS-B5-WEAR (never merged; lane A's art03-g1-map.test.ts at 6393efa09, sized to 4 × 2 bays and split into a clean and a worn map). Was: PROTO ART03-G1 (pictures only; run by tools/proto/art03-g1-fixture.mjs on, never by the suite): writes the
// throwaway map maps/art03_g1.json with MapMaker's own commands: four identical houses (a Build-tool room of 3 × 2
// bays, one storey, flat roof, a square doorway in the middle of the south side and a window beside it), 40 m apart,
// each in one picture-only style (tools/proto/art03-g1-fixture.mjs), on flat ground with a path to each door; and the
// camera stops beside it (docs/design/art/2026-12-21-art03-g1/stops.json). The map is deleted again by `off`.
import { expect, test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { applyCommand, buildMapDecor, buildingDefinition, loadMap, newMapDocument, openingCommand, roomCommand, type MapDocument } from '../../packages/shared/src/index.ts';
const ROOT = new URL('../../', import.meta.url).pathname;
const LIFT = 3.2;
// BELOW=1: the terrace ends 4 m before the lifted house's wall and its path is left out, so its band is seen from the ground, 6.20 m up.
const BELOW = !!process.env.BELOW;
const MAPS: [string, [string, string, number][]][] = [['asb5_g2', [['p', 'proto_g2x_p_b', 0], ['s', 'proto_g2x_s_b', 0], ['u', 'proto_g2x_p_b', LIFT], ['j', 'proto_g2x_j_b', 0], ['k', 'proto_g2x_k_b', 0]]]];
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const r3 = (v: number) => Math.round(v * 1000) / 1000;
for (const [MAPID, HOUSES] of MAPS) test(`the AS-B5 map ${MAPID}`, () => {
  const d = newMapDocument(`AS-B5 ${MAPID} (proto)`, new Date('2026-12-21T00:00:00Z'));
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.prototype' }, entities: [] };
  const doors: Record<string, [number, number, number]> = {};
  const packs = new Map<string, [string, number]>();
  for (const [c, [key, style, lift]] of HOUSES.entries()) {
    const bx = c * 10;
    const laneA = key === 'j' || key === 'k'; // (lane A's G3 house: 3 × 2 bays, window, door, arch)
    const made = ok(roomCommand(doc, { x0: bx, y0: 0, x1: bx + (laneA ? 2 : 3), y1: 1 }, 0));
    doc = applyCommand(doc, made.command);
    packs.set(made.placement, [style, lift]);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 1, 0], side: 'S' }, 0, laneA ? 'door' : 'door_room')).command);
    if (laneA) doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 2, 0], side: 'S' }, 0, 'arch')).command);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx, 0], side: 'S' }, 0, 'window')).command);
    doors[key] = [bx * 4 + 2, lift, -4];
  }
  expect(doc.setPieces!.length).toBe(HOUSES.length);
  doc = {
    ...doc,
    setPieces: doc.setPieces!.map((p) => ({ ...p, pack: packs.get(p.id)![0], ...(packs.get(p.id)![1] ? { lift: packs.get(p.id)![1] } : {}) })),
    setPieceDefs: doc.setPieceDefs!.map((def) => buildingDefinition(def.id, def.displayName, { ...def.building!, posts: 'none' as const })),
  };
  // Flat ground 5 cm under the floors, a paved path 4 m wide to each door.
  const [OX, OZ, SP, COLS, ROWS] = [-40, -60, 2, 125, 50];
  const heights: number[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const [x, z] = [OX + c * SP, OZ + r * SP];
    heights.push(x >= 64 && x <= 106 && z >= (BELOW ? -8 : -34) && z <= 14 ? Math.round((LIFT - 0.05 + 1) * 100) : 95);
  }
  const entities: MapDocument['entities'] = [];
  let n = 0;
  for (const [x, y, z] of Object.values(doors)) {
    if (BELOW && y) continue;
    entities.push({ id: `path_${String(++n).padStart(3, '0')}`, kind: 'block', position: [x, y - 0.1, z - 12], size: [4, 0.1, 24], yaw: 0, material: 'core.pbr_limestone', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapDocument['entities'][number]);
  }
  entities.push({ id: 'spawn_a', kind: 'spawn', position: [-30, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  entities.push({ id: 'spawn_b', kind: 'spawn', position: [180, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  doc = {
    ...doc,
    metadata: { ...doc.metadata, id: MAPID, description: 'Throwaway measuring map (AS-B5-WEAR), never committed.', recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true } as MapDocument['metadata'],
    entities,
    terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights, materials: new Array((COLS - 1) * (ROWS - 1)).fill(0), groundTheme: 'ground.desert', grounds: [], boundary: true, foliage: [] } as unknown as MapDocument['terrain'],
    backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 } as unknown as MapDocument['backdrop'],
  };
  const read = loadMap(JSON.parse(JSON.stringify(doc)));
  if (!read.ok) throw new Error(JSON.stringify(read).slice(0, 2000));
  writeFileSync(`${ROOT}maps/${MAPID}.json`, JSON.stringify(doc) + '\n');
  const stops: Record<string, unknown[]> = {};
  for (const [k, [x, y, z]] of Object.entries(doors)) {
    stops[k] = k === 'j' || k === 'k' ? [
      { name: 'near', pos: [r3(x - 1), y, r3(z - 6)], yaw: 0, pitch: 0.14, note: "lane A's G3 stop" },
      { name: 'far', pos: [r3(x), y, r3(z - 18)], yaw: 0, pitch: 0.02, note: "lane A's G3 stop" },
      { name: 'inside', pos: [r3(x), y, r3(z + 7.2)], yaw: Math.PI, pitch: 0.2, note: "lane A's G3 stop" },
    ] : [
      { name: 'near', pos: [r3(x + 3), y, r3(z - 6)], yaw: 0, pitch: 0.02, note: '6 m from the south wall: foot to eaves' },
      { name: 'far', pos: [r3(x + 2), y, r3(z - 18)], yaw: 0, pitch: 0.02, note: '18 m from the south wall: the whole house' },
    ];
  }
  if (BELOW) {
    const [x, , z] = doors.u!;
    stops.u = [{ name: 'below6', pos: [r3(x + 8), 0, r3(z - 6)], yaw: 0, pitch: 0.5, note: 'on the ground, 6 m out, the band 6.20 m up' }, { name: 'below18', pos: [r3(x + 6), 0, r3(z - 18)], yaw: 0, pitch: 0.12, note: 'on the ground, 18 m out' }];
  }
  // The bands' own boxes on each house's south face, and the wall regions beside the door the numbers are read from.
  const trim = buildMapDecor(read.map).filter((b) => b.kind === 'trim' && !b.yaw);
  const regions: Record<string, unknown> = {};
  for (const [k, [x, y, z]] of Object.entries(doors)) {
    const mine = trim.filter((b) => b.max[0] > x - 5 && b.min[0] < x + 18);
    const z0 = Math.min(...mine.map((b) => b.min[2]));
    const front = mine.filter((b) => b.min[2] < z0 + 0.06 && b.max[2] < z0 + 1 && b.max[0] - b.min[0] > 0.05).map((b) => ({ x0: r3(b.min[0]), x1: r3(b.max[0]), y0: r3(b.min[1] - y), y1: r3(b.max[1] - y), z: r3(b.min[2]), m: b.surface?.material, t: b.surface?.tint, tex: b.texOrigin }));
    const damps = front.filter((b) => b.y1 < 0.45).sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0));
    // A plain bay's middle; on lane A's houses (no plain bay) the strip between the window and the door.
    const plain = damps.find((b) => b.x1 - b.x0 > 2 && b.x0 > x + 0.5);
    const strip = damps.find((b) => Math.abs(b.x0 - (x - 2)) < 0.05);
    const [a0, a1] = k === 'j' || k === 'k' ? [x - 2.55, (strip?.x1 ?? x - 2) - 0.2] : [plain!.x0 + 0.3, plain!.x1 - 0.3];
    console.log(k, 'damp pieces', damps.map((b) => `${r3(b.x0 - x)}..${r3(b.x1 - x)}`).join(' '), 'region', a0 - x, a1 - x);
    regions[k] = { all: mine.length, front, lift: y, x0: r3(a0), x1: r3(a1), z: z0 };
  }
  mkdirSync(`${ROOT}tools/proto/asb5-out`, { recursive: true });
  writeFileSync(`${ROOT}tools/proto/asb5-out/regions-${MAPID}.json`, JSON.stringify(regions, null, 1) + '\n');
    writeFileSync(`${ROOT}tools/proto/asb5-out/stops-${MAPID}.json`, JSON.stringify(stops, null, 1) + '\n');
});
