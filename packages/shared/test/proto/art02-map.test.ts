// PROTO art02-a / art03-a (proto/art02-study, never merged): writes the throwaway study maps with MapMaker's own
// commands (a Build-tool room, a doorway, a window), one identical house per variant, each in a study style
// (content/styles/study_*.json):
//   maps/art02_study.json      the houses as built (flat roof)
//   maps/art02_study_cut.json  the same without roofs or ceilings, for the top-down cut
// and the camera stops in lane B's format: docs/design/art/art02a-paths/path-art02_study-<house>.json.
//   VITEST_MAX_WORKERS=1 pnpm exec vitest run packages/shared/test/proto/art02-map.test.ts
import { expect, test } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { applyCommand, buildingDefinition, loadMap, newMapDocument, openingCommand, roomCommand, type MapDocument } from '../../src/index.ts';
const ROOT = new URL('../../../../', import.meta.url).pathname;
/** Rows of houses: [key, style]. Columns are 28 m apart, rows 40 m. */
export const HOUSES: [string, string][][] = [
  [['j0', 'study_j0'], ['j1', 'study_j1'], ['j2', 'study_j2'], ['j3', 'study_j3'], ['g1', 'study_g1'], ['g2', 'study_g2']],
  [['s0', 'study_s0'], ['s1', 'study_s1'], ['s2', 'study_s2'], ['s3', 'study_s3'], ['s4', 'study_s4'], ['s5', 'study_s5']],
  [['p0', 'study_p0'], ['p1', 'study_p1'], ['p2', 'study_p2'], ['p3', 'study_p3'], ['p4', 'study_p4']],
  [['l0', 'study_l0'], ['l1', 'study_l1'], ['l2', 'study_l2'], ['l3', 'study_l3'], ['l4', 'study_l4']],
];
const PATH: Record<string, string> = { j: 'core.pbr_limestone', g: 'core.concrete', s: 'core.sandstone_tiles', p: 'core.pbr_limestone', l: 'core.sandstone_tiles' };
const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
const r3 = (v: number) => Math.round(v * 1000) / 1000;
function build(cut: boolean): { doc: MapDocument; doors: Record<string, [number, number]> } {
  const d = newMapDocument(cut ? 'ART02 study, cut (proto)' : 'ART02 study (proto)', new Date('2026-12-19T00:00:00Z'));
  let doc: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [], theme: 'core.prototype' }, entities: [] };
  const doors: Record<string, [number, number]> = {};
  const packs = new Map<string, string>();
  for (const [r, row] of HOUSES.entries()) for (const [c, [key, style]] of row.entries()) {
    const bx = c * 7, by = r * 10;
    const made = ok(roomCommand(doc, { x0: bx, y0: by, x1: bx + 2, y1: by + 1 }, 0));
    doc = applyCommand(doc, made.command);
    packs.set(made.placement, style);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx + 1, by], side: 'S' }, 0, 'door_room')).command);
    doc = applyCommand(doc, ok(openingCommand(doc, { bay: [bx, by], side: 'S' }, 0, 'window')).command);
    doors[key] = [bx * 4 + 2, by * 4 - 4];
  }
  expect(doc.setPieces!.length).toBe(HOUSES.flat().length);
  doc = {
    ...doc,
    setPieces: doc.setPieces!.map((p) => ({ ...p, pack: packs.get(p.id)! })),
    // The wear rows (plaster, limestone) without corner posts, so nothing clean stands beside a worn wall. The cut map: no roof, no ceilings.
    setPieceDefs: doc.setPieceDefs!.map((def) => {
      const used = doc.setPieces!.find((p) => p.piece === def.id)!;
      const wear = /^study_[pl]/.test(packs.get(used.id)!);
      return buildingDefinition(def.id, def.displayName, { ...def.building!, ...(wear ? { posts: 'none' as const } : {}), ...(cut ? { roof: 'none' as const, off: ['ceilings' as const] } : {}) });
    }),
  };
  // Flat ground 5 cm under the floors, a paved path 4 m wide to each door.
  const [OX, OZ, SP, COLS, ROWS] = [-24, -36, 2, 98, 96];
  const entities: MapDocument['entities'] = [];
  let n = 0;
  for (const [key, [x, z]] of Object.entries(doors)) {
    entities.push({ id: `path_${String(++n).padStart(3, '0')}`, kind: 'block', position: [x, -0.1, z - 8], size: [4, 0.1, 16], yaw: 0, material: PATH[key[0]!]!, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapDocument['entities'][number]);
  }
  entities.push({ id: 'spawn_a', kind: 'spawn', position: [-20, 0, -32], yaw: 0, faction: null } as MapDocument['entities'][number]);
  entities.push({ id: 'spawn_b', kind: 'spawn', position: [160, 0, -32], yaw: 0, faction: null } as MapDocument['entities'][number]);
  doc = {
    ...doc,
    metadata: { ...doc.metadata, id: cut ? 'art02_study_cut' : 'art02_study', description: 'Throwaway study map, proto/art02-study only.', recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true } as MapDocument['metadata'],
    entities,
    terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights: new Array(COLS * ROWS).fill(95), materials: new Array((COLS - 1) * (ROWS - 1)).fill(0), groundTheme: 'ground.desert', grounds: [], boundary: true, foliage: [] } as unknown as MapDocument['terrain'],
    backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 } as unknown as MapDocument['backdrop'],
  };
  return { doc, doors };
}
/** The stops of one house, door at [x, z] (the south wall's outer face), in lane B's path format. */
export function stops([x, z]: [number, number]) {
  return [
    { name: 'outside', pos: [x, 0, r3(z - 9)], yaw: 0, pitch: 0.04, note: 'on the path, 9 m from the doorway, looking at it' },
    { name: 'door', pos: [x, 0, r3(z - 4.2)], yaw: 0, pitch: 0.16, note: '4.2 m from the doorway, looking a little up at the band over it and through into the room' },
    { name: 'inside', pos: [x, 0, r3(z + 6.3)], yaw: 3.142, pitch: 0.1, note: 'inside at eye height, back to the far wall, looking at the doorway from within (the band repeated inside)' },
    { name: 'room', pos: [r3(x + 4.6), 0, r3(z + 1.4)], yaw: -1.25, pitch: -0.12, note: 'inside by the east wall, looking along the room: floor, walls, ceiling' },
    { name: 'foot', pos: [r3(x - 4.6), 0, r3(z - 3.4)], yaw: 0.2, pitch: -0.22, note: '3.4 m from the wall by the window, looking down at the wall foot and the path edge' },
    { name: 'cut', pos: [x, 15, r3(z + 3.2)], yaw: 0, pitch: -1.45, hold: true, note: '15 m over the room, looking down (on art02_study_cut: no roof or ceiling)' },
  ];
}
test('the study maps', () => {
  for (const cut of [false, true]) {
    const { doc, doors } = build(cut);
    const read = loadMap(JSON.parse(JSON.stringify(doc)));
    if (!read.ok) throw new Error(JSON.stringify(read).slice(0, 2000));
    writeFileSync(`${ROOT}maps/${doc.metadata.id}.json`, JSON.stringify(doc) + '\n');
    if (!cut) {
      mkdirSync(`${ROOT}docs/design/art/art02a-paths`, { recursive: true });
      for (const [k, at] of Object.entries(doors)) writeFileSync(`${ROOT}docs/design/art/art02a-paths/path-art02_study-${k}.json`, JSON.stringify(stops(at), null, 1) + '\n');
      writeFileSync(`${ROOT}docs/design/art/art02a-paths/doors.json`, JSON.stringify(doors) + '\n');
    }
  }
});
