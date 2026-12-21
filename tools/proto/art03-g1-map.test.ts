// PROTO ART03-G1 (pictures only; run by tools/proto/art03-g1-fixture.mjs on, never by the suite): writes the
// throwaway map maps/art03_g1.json with MapMaker's own commands: four identical houses (a Build-tool room of 3 × 2
// bays, one storey, flat roof, a square doorway in the middle of the south side and a window beside it), 40 m apart,
// each in one picture-only style (tools/proto/art03-g1-fixture.mjs), on flat ground with a path to each door; and the
// camera stops beside it (docs/design/art/2026-12-21-art03-g1/stops.json). The map is deleted again by `off`.
import { expect, test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { applyCommand, buildingDefinition, loadMap, newMapDocument, openingCommand, roomCommand, type MapDocument } from '../../packages/shared/src/index.ts';
const ROOT = new URL('../../', import.meta.url).pathname;
const HOUSES: [string, string][] = [['p0', 'proto_g1_p0'], ['p1', 'proto_g1_p1'], ['s0', 'proto_g1_s0'], ['s1', 'proto_g1_s1']];
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const r3 = (v: number) => Math.round(v * 1000) / 1000;
test('the ART03-G1 picture map', () => {
  const d = newMapDocument('ART03-G1 pictures (proto)', new Date('2026-12-21T00:00:00Z'));
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.prototype' }, entities: [] };
  const doors: Record<string, [number, number]> = {};
  const packs = new Map<string, string>();
  for (const [c, [key, style]] of HOUSES.entries()) {
    const bx = c * 10;
    const made = ok(roomCommand(doc, { x0: bx, y0: 0, x1: bx + 2, y1: 1 }, 0));
    doc = applyCommand(doc, made.command);
    packs.set(made.placement, style);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 1, 0], side: 'S' }, 0, 'door_room')).command);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx, 0], side: 'S' }, 0, 'window')).command);
    doors[key] = [bx * 4 + 2, -4];
  }
  expect(doc.setPieces!.length).toBe(HOUSES.length);
  doc = {
    ...doc,
    setPieces: doc.setPieces!.map((p) => ({ ...p, pack: packs.get(p.id)! })),
    setPieceDefs: doc.setPieceDefs!.map((def) => buildingDefinition(def.id, def.displayName, { ...def.building!, posts: 'none' as const })),
  };
  // Flat ground 5 cm under the floors, a paved path 4 m wide to each door.
  const [OX, OZ, SP, COLS, ROWS] = [-40, -60, 2, 100, 50];
  const entities: MapDocument['entities'] = [];
  let n = 0;
  for (const [x, z] of Object.values(doors)) {
    entities.push({ id: `path_${String(++n).padStart(3, '0')}`, kind: 'block', position: [x, -0.1, z - 12], size: [4, 0.1, 24], yaw: 0, material: 'core.pbr_limestone', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapDocument['entities'][number]);
  }
  entities.push({ id: 'spawn_a', kind: 'spawn', position: [-30, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  entities.push({ id: 'spawn_b', kind: 'spawn', position: [140, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  doc = {
    ...doc,
    metadata: { ...doc.metadata, id: 'art03_g1', description: 'Throwaway picture map (ART03-G1), never committed.', recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true } as MapDocument['metadata'],
    entities,
    terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights: new Array(COLS * ROWS).fill(95), materials: new Array((COLS - 1) * (ROWS - 1)).fill(0), groundTheme: 'ground.desert', grounds: [], boundary: true, foliage: [] } as unknown as MapDocument['terrain'],
    backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 } as unknown as MapDocument['backdrop'],
  };
  const read = loadMap(JSON.parse(JSON.stringify(doc)));
  if (!read.ok) throw new Error(JSON.stringify(read).slice(0, 2000));
  writeFileSync(`${ROOT}maps/art03_g1.json`, JSON.stringify(doc) + '\n');
  // Stops (lane B's path format: feet, yaw 0 along +z, pitch up when positive): 6 m and 18 m out from the wall, a
  // little to the left of the door so the window, the doorway and a corner are in view.
  const stops: Record<string, unknown[]> = {};
  for (const [k, [x, z]] of Object.entries(doors)) {
    stops[k] = [
      { name: 'near', pos: [r3(x - 1.5), 0, r3(z - 6)], yaw: 0, pitch: -0.12, note: '6 m from the south wall, looking at its foot, the doorway and the window' },
      { name: 'far', pos: [r3(x - 1.5), 0, r3(z - 18)], yaw: 0, pitch: -0.03, note: '18 m from the south wall: the whole house' },
    ];
  }
  mkdirSync(`${ROOT}docs/design/art/2026-12-21-art03-g1`, { recursive: true });
  writeFileSync(`${ROOT}docs/design/art/2026-12-21-art03-g1/stops.json`, JSON.stringify(stops, null, 1) + '\n');
});
