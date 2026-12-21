// PROTO (proto/art01-study, never merged): writes maps/art01_study.json, a throwaway study map for ART01's
// (proto/art01-integrated-b: the tint controls, not on main, swapped for existing grounds; only the jp and sp courtyards are measured.)
// bank-to-path comparison. Four identical courtyards, one per variant, under one fixed light:
//   J-tint (-30,-30)  J-pattern (30,-30)  S-tint (-30,30)  S-pattern (30,30)
// The tint quadrants are the controls (existing grounds recoloured or tinted); the pattern quadrants hold the three
// ART01-a samples core.red_clay, core.river_silt, core.rippled_sand.
// Each: a watercourse on the left (−x), a pale limestone path up the middle toward +z, three broad steps and a square
// gateway ahead, a shaded gallery on the right.
import { writeFileSync } from 'node:fs';
const COLS = 121, ROWS = 121, SP = 1, OX = -60, OZ = -60;
const Q = [
  { key: 'jt', c: [-30, -30], theme: 'jade', clay: 'core.root_cover', silt: 'core.pbr_moss' },
  { key: 'jp', c: [30, -30], theme: 'jade', clay: 'core.red_clay', silt: 'core.river_silt' },
  { key: 'st', c: [-30, 30], theme: 'sunken', sand: 'core.root_cover', silt: 'core.pbr_moss' },
  { key: 'sp', c: [30, 30], theme: 'sunken', sand: 'core.rippled_sand', silt: 'core.river_silt' },
];
const grounds = ['core.red_clay', 'core.river_silt', 'core.rippled_sand', 'core.root_cover', 'core.pbr_moss'];
const gi = (id) => grounds.indexOf(id) + 1;
const quad = (x, z) => Q.find((q) => Math.abs(x - q.c[0]) <= 30 && Math.abs(z - q.c[1]) <= 30) ?? Q[0];
// Channel profile across local x: bed −0.9 between −17 and −12, sloping banks a metre each side.
const depth = (lx) => (lx < -18 || lx > -11 ? 0 : lx < -17 ? -(lx + 18) * 0.9 : lx > -12 ? -(-11 - lx) * 0.9 : -0.9);
const heights = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  const x = OX + c * SP, z = OZ + r * SP, q = quad(x, z);
  heights.push(Math.round((depth(x - q.c[0]) + 1) * 100));
}
const materials = [];
for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) {
  const x = OX + (c + 0.5) * SP, z = OZ + (r + 0.5) * SP, q = quad(x, z);
  const lx = x - q.c[0], lz = z - q.c[1];
  const wob = Math.sin(lz * 0.45) * 0.7 + Math.sin(lz * 1.3 + 1) * 0.3;
  let g;
  if (q.theme === 'jade') {
    // Silt on the banks and bed, clay above; moss in the gallery's shade.
    g = lx < -6 + wob * 1.2 ? q.silt : q.clay;
    if (lx > 8.5 && lx < 14 && lz > -16 && lz < 6 && Math.sin(lx * 1.7) * Math.cos(lz * 0.9) > 0.1) g = 'core.pbr_moss';
    // Root Cover (a control) as a strip along the gallery's outer posts.
    if (lx > 6.5 && lx <= 8.5 && lz > -16 && lz < 6 && Math.sin(lz * 0.8 + 2) > -0.2) g = 'core.root_cover';
  } else {
    // Rippled sand everywhere, narrowing to a thin silt strip along the water.
    const edge = -10.2 + ((30 - lz) / 60) * 1.8 + wob * 0.4; // about 2.8 m wide at the back, 1 m by the gate
    g = lx < edge ? q.silt : q.sand;
  }
  materials.push(gi(g));
}
let n = 0;
const id = (k) => `${k}_${String(++n).padStart(3, '0')}`;
const entities = [];
const block = (q, lx, y, lz, size, material, tint = null) =>
  entities.push({ id: id('block'), position: [q.c[0] + lx, y, q.c[1] + lz], kind: 'block', size, yaw: 0, material, tint, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
for (const q of Q) {
  const jade = q.theme === 'jade';
  const wall = jade ? 'core.temple_sandstone' : 'core.ashlar';
  const roof = jade ? 'core.palm_thatch' : 'core.cedar';
  const post = jade ? 'core.temple_sandstone' : 'core.stucco';
  entities.push({ id: id('water'), position: [q.c[0] - 14.5, -0.9, q.c[1]], kind: 'water', size: [5, 0.72, 60], liquid: 'water' });
  // The pale limestone walking strip (existing paving: Dressed Limestone), 3 m wide, up to the steps.
  block(q, 0, 0, -11, [3, 0.1, 38], 'core.pbr_limestone');
  // Three broad steps and the platform.
  for (let k = 0; k < 3; k++) block(q, 0, 0, 8.5 + k, [8, 0.3 * (k + 1), 1], 'core.pbr_limestone');
  block(q, 0, 0, 16.5, [14, 0.9, 11], 'core.pbr_limestone');
  // The square gateway and the wall either side.
  block(q, -2.6, 0.9, 13, [1.2, 4, 1.2], wall);
  block(q, 2.6, 0.9, 13, [1.2, 4, 1.2], wall);
  block(q, 0, 4.9, 13, [6.4, 1, 1.4], wall);
  block(q, -7.1, 0.9, 13, [7.8, 4, 0.8], wall);
  block(q, 7.1, 0.9, 13, [7.8, 4, 0.8], wall);
  // The shaded gallery on the right.
  for (let z = -15; z <= 5; z += 4) block(q, 9.3, 0, z, [0.5, 3, 0.5], post);
  block(q, 13.6, 0, -5, [0.6, 3.3, 22], wall);
  block(q, 11.5, 3, -5, [5, 0.3, 22], roof);
}
entities.push({ id: 'spawn_a', position: [-59, 0, -59], kind: 'spawn', yaw: 0, faction: null });
entities.push({ id: 'spawn_b', position: [59, 0, -59], kind: 'spawn', yaw: 0, faction: null });
const now = '2026-12-18T00:00:00.000Z';
const doc = {
  format: 'tiletrigger.map', formatVersion: 50,
  metadata: { id: 'art01_study', name: 'ART01 study (proto)', author: '', description: 'Throwaway study map, proto/art01-study only.', createdAt: now, updatedAt: now, parentId: null, recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true },
  classicStructure: { cellSize: 8, levelHeight: 4, theme: 'core.prototype', tiles: [] },
  entities, factions: [], logic: { variables: [], timers: [], objectives: [], rules: [] },
  terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights, materials, groundTheme: 'ground.desert', grounds, boundary: true, foliage: [] },
  bounds: null, backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 }, physics: null, blood: null, teamSetup: null, dependencies: [],
};
writeFileSync(new URL('../../maps/art01_study.json', import.meta.url), JSON.stringify(doc) + '\n');
console.log('wrote maps/art01_study.json', entities.length, 'entities');
