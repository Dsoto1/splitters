// PROTO ART02-G3 (pictures only; run by tools/proto/art02-g3-fixture.mjs on, never by the suite): writes the throwaway
// map maps/art02_g3.json with MapMaker's own commands: eight identical houses (a Build-tool room of 3 x 2 bays, one
// storey, flat roof; on the south side a window, a 3 m door and a 3.4 m arch), four Jade Empire looks in front and four
// Sunken Dynasty looks behind, 40 m apart. The camera stops go to docs/design/art/2026-12-22-art02-g3/stops.json.
import { expect, test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { applyCommand, buildingDefinition, loadMap, newMapDocument, openingCommand, roomCommand, type MapDocument } from '../../packages/shared/src/index.ts';
const ROOT = new URL('../../', import.meta.url).pathname;
const HOUSES: [string, string][] = ['j0', 'j1', 'j2', 'j3', 's0', 's1', 's2', 's3'].map((k) => [k, `proto_g3_${k}`]);
/** The second row stands this many bays behind the first. */
const BACK = 16;
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const r3 = (v: number) => Math.round(v * 1000) / 1000;
test('the ART02-G3 picture map', () => {
  const d = newMapDocument('ART02-G3 pictures (proto)', new Date('2026-12-22T00:00:00Z'));
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.prototype' }, entities: [] };
  const doors: Record<string, [number, number, number]> = {};
  const packs = new Map<string, string>();
  for (const [c, [key, style]] of HOUSES.entries()) {
    const bx = (c % 4) * 10;
    const by = c < 4 ? 0 : BACK;
    const made = ok(roomCommand(doc, { x0: bx, y0: by, x1: bx + 2, y1: by + 1 }, 0));
    doc = applyCommand(doc, made.command);
    packs.set(made.placement, style);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx, by], side: 'S' }, 0, 'window')).command);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 1, by], side: 'S' }, 0, 'door')).command);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 2, by], side: 'S' }, 0, 'arch')).command);
    doors[key] = [bx * 4 + 2, 0, by * 4 - 4];
  }
  expect(doc.setPieces!.length).toBe(HOUSES.length);
  doc = {
    ...doc,
    setPieces: doc.setPieces!.map((p) => ({ ...p, pack: packs.get(p.id)! })),
    setPieceDefs: doc.setPieceDefs!.map((def) => buildingDefinition(def.id, def.displayName, { ...def.building!, posts: 'none' as const })),
  };
  // Flat ground 5 cm under the floors, a paved path 4 m wide to each door.
  const [OX, OZ, SP, COLS, ROWS] = [-40, -60, 2, 100, 80];
  const heights: number[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    heights.push(95);
  }
  const entities: MapDocument['entities'] = [];
  let n = 0;
  for (const [x, y, z] of Object.values(doors)) {
    entities.push({ id: `path_${String(++n).padStart(3, '0')}`, kind: 'block', position: [x, y - 0.1, z - 12], size: [4, 0.1, 24], yaw: 0, material: 'core.pbr_limestone', tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapDocument['entities'][number]);
  }
  entities.push({ id: 'spawn_a', kind: 'spawn', position: [-30, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  entities.push({ id: 'spawn_b', kind: 'spawn', position: [80, 0, -50], yaw: 0, faction: null } as MapDocument['entities'][number]);
  doc = {
    ...doc,
    metadata: { ...doc.metadata, id: 'art02_g3', description: 'Throwaway picture map (ART02-G3), never committed.', recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true } as MapDocument['metadata'],
    entities,
    terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights, materials: new Array((COLS - 1) * (ROWS - 1)).fill(0), groundTheme: 'ground.desert', grounds: [], boundary: true, foliage: [] } as unknown as MapDocument['terrain'],
    backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 } as unknown as MapDocument['backdrop'],
  };
  const read = loadMap(JSON.parse(JSON.stringify(doc)));
  if (!read.ok) throw new Error(JSON.stringify(read).slice(0, 2000));
  writeFileSync(`${ROOT}maps/art02_g3.json`, JSON.stringify(doc) + '\n');
  // Stops (lane B's path format: feet, yaw 0 along +z, pitch up when positive): 6 m and 18 m out from the south wall,
  // a little left of the door (window, door and arch in view), and inside from the north wall looking at the door.
  const stops: Record<string, unknown[]> = {};
  for (const [k, [x, y, z]] of Object.entries(doors)) {
    stops[k] = [
      { name: 'near', pos: [r3(x - 1), y, r3(z - 6)], yaw: 0, pitch: 0.14, note: '6 m from the south wall: window, door and arch, the band over them' },
      { name: 'far', pos: [r3(x), y, r3(z - 18)], yaw: 0, pitch: 0.02, note: '18 m from the south wall: the whole front' },
      { name: 'inside', pos: [r3(x), y, r3(z + 7.2)], yaw: Math.PI, pitch: 0.2, note: 'inside, by the north wall, looking at the door: the band repeated inside' },
    ];
  }
  mkdirSync(`${ROOT}docs/design/art/2026-12-22-art02-g3`, { recursive: true });
  writeFileSync(`${ROOT}docs/design/art/2026-12-22-art02-g3/stops.json`, JSON.stringify(stops, null, 1) + '\n');
});
