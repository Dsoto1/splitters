// PROTO AS-B5/B6 JADE-D (run by tools/proto/asb5-jaded-fixture.mjs on, never by the suite): writes the throwaway map
// maps/asb5_jaded.json with MapMaker's own commands, after lane A's tools/proto/art02-g3-map.test.ts: seven identical
// houses in ONE row, 40 m apart (a Build-tool room of 3 x 2 bays, one storey, flat roof; on the south side a window,
// a 3 m door and a 3.4 m arch), so every house has the same light and the same background. The map's hour is 12.25
// with the day cycle off: the run script serves the built map with other hours by rewriting that number.
import { expect, test } from 'vitest';
import { writeFileSync } from 'node:fs';
import { applyCommand, buildingDefinition, loadMap, newMapDocument, openingCommand, roomCommand, type MapDocument } from '../../packages/shared/src/index.ts';
const ROOT = new URL('../../', import.meta.url).pathname;
export const HOUSES: [string, string][] = ['o0', 'oc', 'od', 'ob', 'i0', 'ic', 'id'].map((k) => [k, `proto_jd_${k}`]);
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
test('the JADE-D review map', () => {
  const d = newMapDocument('AS-B5/B6 Jade D review (proto)', new Date('2026-12-22T00:00:00Z'));
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.prototype' }, entities: [] };
  const doors: Record<string, [number, number, number]> = {};
  const packs = new Map<string, string>();
  for (const [c, [key, style]] of HOUSES.entries()) {
    const bx = c * 10;
    const made = ok(roomCommand(doc, { x0: bx, y0: 0, x1: bx + 2, y1: 1 }, 0));
    doc = applyCommand(doc, made.command);
    packs.set(made.placement, style);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx, 0], side: 'S' }, 0, 'window')).command);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 1, 0], side: 'S' }, 0, 'door')).command);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 2, 0], side: 'S' }, 0, 'arch')).command);
    doors[key] = [bx * 4 + 2, 0, -4];
  }
  expect(doc.setPieces!.length).toBe(HOUSES.length);
  doc = {
    ...doc,
    setPieces: doc.setPieces!.map((p) => ({ ...p, pack: packs.get(p.id)! })),
    setPieceDefs: doc.setPieceDefs!.map((def) => buildingDefinition(def.id, def.displayName, { ...def.building!, posts: 'none' as const })),
  };
  // Flat ground 5 cm under the floors, a paved path 4 m wide to each door (as lane A's).
  const [OX, OZ, SP, COLS, ROWS] = [-40, -60, 2, 170, 80];
  const heights: number[] = new Array(COLS * ROWS).fill(95);
  const entities: MapDocument['entities'] = [];
  let n = 0;
  for (const [x, y, z] of Object.values(doors)) {
    entities.push({ id: `path_${String(++n).padStart(3, '0')}`, kind: 'block', position: [x, y - 0.1, z - 12], size: [4, 0.1, 24], yaw: 0, material: 'core.pbr_limestone', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapDocument['entities'][number]);
  }
  // A plain crate against each south wall by the west corner (1 x 1.3 x 1 m): a fighter standing on it has head and
  // shoulders before the band.
  for (const [x, y, z] of Object.values(doors)) {
    entities.push({ id: `crate_${String(++n).padStart(3, '0')}`, kind: 'block', position: [x - 6 + 0.6, y, z - 0.6], size: [1, 1.3, 1], yaw: 0, material: 'core.pbr_limestone', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapDocument['entities'][number]);
  }
  entities.push({ id: 'spawn_a', kind: 'spawn', position: [-30, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  entities.push({ id: 'spawn_b', kind: 'spawn', position: [280, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  doc = {
    ...doc,
    timeOfDay: 12.25,
    dayCycle: 0,
    metadata: { ...doc.metadata, id: 'asb5_jaded', description: 'Throwaway review map (AS-B5/B6 Jade D), never committed.', recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true } as MapDocument['metadata'],
    entities,
    terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights, materials: new Array((COLS - 1) * (ROWS - 1)).fill(0), groundTheme: 'ground.desert', grounds: [], boundary: true, foliage: [] } as unknown as MapDocument['terrain'],
    backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 } as unknown as MapDocument['backdrop'],
  } as MapDocument;
  const read = loadMap(JSON.parse(JSON.stringify(doc)));
  if (!read.ok) throw new Error(JSON.stringify(read).slice(0, 2000));
  writeFileSync(`${ROOT}maps/asb5_jaded.json`, JSON.stringify(doc) + '\n');
});
