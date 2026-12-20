// PROTO (proto/art01-study, never merged): writes maps/art01_study.json, a throwaway study map for ART01's
// bank-to-path comparison. Four identical courtyards, one per variant, under one fixed light:
//   J-tint (-30,-30)  J-pattern (30,-30)  S-tint (-30,30)  S-pattern (30,30)
// proto/as-span adds four neutral span courtyards to the south (ART01-a span, docs/design/art/2026-12-20-as-span.md),
// on the 8 m grid so one set piece (the map's own `local.as_span`) sits in each at the same local frame:
//   J-clean (-32,-88)  D-clean (32,-88)  J-worn (-32,-152)  D-worn (32,-152)
// Packed Dirt ground, the same watercourse, path, steps, platform, flanking walls and gallery in fixed neutral
// materials; only the set piece's style (Jungle Ruins / Desert City) and its trim (style's own / Worn Paving) differ.
// The tint quadrants are the controls (existing grounds recoloured or tinted); the pattern quadrants hold the three
// ART01-a samples core.red_clay, core.river_silt, core.rippled_sand.
// Each: a watercourse on the left (−x), a pale limestone path up the middle toward +z, three broad steps and a square
// gateway ahead, a shaded gallery on the right.
import { writeFileSync } from 'node:fs';
const COLS = 121, ROWS = 245, SP = 1, OX = -60, OZ = -184;
const Q = [
  { key: 'jt', c: [-30, -30], theme: 'jade', clay: 'core.study_clay_dirt', silt: 'core.study_silt_dirt' },
  { key: 'jp', c: [30, -30], theme: 'jade', clay: 'core.red_clay', silt: 'core.river_silt' },
  { key: 'st', c: [-30, 30], theme: 'sunken', sand: 'core.study_sand_sand', silt: 'core.study_silt_sand' },
  { key: 'sp', c: [30, 30], theme: 'sunken', sand: 'core.rippled_sand', silt: 'core.river_silt' },
];
// The span courtyards (proto/as-span): pack = the set piece's style, worn = its trim role overridden to Worn Paving.
export const SPAN = [
  { key: 'jc', c: [-32, -88], theme: 'neutral', pack: 'jungle', worn: false },
  { key: 'dc', c: [32, -88], theme: 'neutral', pack: 'desert', worn: false },
  { key: 'jw', c: [-32, -152], theme: 'neutral', pack: 'jungle', worn: true },
  { key: 'dw', c: [32, -152], theme: 'neutral', pack: 'desert', worn: true },
];
const ALL = [...Q, ...SPAN];
const grounds = ['core.red_clay', 'core.river_silt', 'core.rippled_sand', 'core.study_clay_dirt', 'core.study_silt_dirt', 'core.study_sand_sand', 'core.study_silt_sand', 'core.pbr_moss', 'core.root_cover', 'core.packed_dirt'];
const gi = (id) => grounds.indexOf(id) + 1;
const quad = (x, z) => ALL.find((q) => Math.abs(x - q.c[0]) <= 32 && Math.abs(z - q.c[1]) <= 32 && (q.theme === 'neutral' || (Math.abs(x - q.c[0]) <= 30 && Math.abs(z - q.c[1]) <= 30))) ?? Q[0];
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
  if (q.theme === 'neutral') g = 'core.packed_dirt';
  else if (q.theme === 'jade') {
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
for (const q of ALL) {
  const neutral = q.theme === 'neutral';
  const jade = q.theme === 'jade';
  const wall = neutral ? 'core.pbr_plaster' : jade ? 'core.temple_sandstone' : 'core.ashlar';
  const roof = neutral ? 'core.pbr_planks' : jade ? 'core.palm_thatch' : 'core.cedar';
  const post = neutral ? 'core.pbr_plaster' : jade ? 'core.temple_sandstone' : 'core.stucco';
  entities.push({ id: id('water'), position: [q.c[0] - 14.5, -0.9, q.c[1]], kind: 'water', size: [5, 0.72, 60], liquid: 'water' });
  // The pale limestone walking strip (existing paving: Dressed Limestone), 3 m wide, up to the steps.
  block(q, 0, 0, -11, [3, 0.1, 38], 'core.pbr_limestone');
  // Three broad steps and the platform.
  for (let k = 0; k < 3; k++) block(q, 0, 0, 8.5 + k, [8, 0.3 * (k + 1), 1], 'core.pbr_limestone');
  block(q, 0, 0, 16.5, [14, 0.9, 11], 'core.pbr_limestone');
  // The square gateway and the wall either side (in the span courtyards the gateway is the set piece's span).
  if (!neutral) {
    block(q, -2.6, 0.9, 13, [1.2, 4, 1.2], wall);
    block(q, 2.6, 0.9, 13, [1.2, 4, 1.2], wall);
    block(q, 0, 4.9, 13, [6.4, 1, 1.4], wall);
  }
  block(q, -7.1, 0.9, 13, [7.8, 4, 0.8], wall);
  block(q, 7.1, 0.9, 13, [7.8, 4, 0.8], wall);
  // The shaded gallery on the right.
  for (let z = -15; z <= 5; z += 4) block(q, 9.3, 0, z, [0.5, 3, 0.5], post);
  block(q, 13.6, 0, -5, [0.6, 3.3, 22], wall);
  block(q, 11.5, 3, -5, [5, 0.3, 22], roof);
}
// ---- proto/as-span: the span set piece, the map's own definition (what MapMaker's "Make set piece" would store, plus
// the accents option, which MapMaker can't author). Frame: metres from the anchor cell's centre on level 0's floor;
// the anchor cell is the courtyard's centre (all four on multiples of 8 m), so a part's position is its courtyard-local one.
// Reference (Aqueduct of the Rainbird, ANCIENT-SUNS.md Lane A): 3.80 m between the feet, flat underside 6.20 m over
// the anchor, upper surface 8.00 m.
const R = (role) => ({ role });
const part = (position, size, material, extra = {}) => ({ kind: 'block', position, size, yaw: 0, material, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, ...extra });
const SPAN_Z = 13, SPAN_D = 1.4, PIER_W = 1.2, GAP = 3.8, UNDER = 6.2, TOP = 8.0, CAP_H = 0.25, CAP_OVER = 0.15;
const pierX = GAP / 2 + PIER_W / 2; // 2.5
const spanW = GAP + 2 * PIER_W; // 6.2
const faceZ = SPAN_Z - SPAN_D / 2; // 12.3, the approach face
const parts = [
  part([-pierX, 0, SPAN_Z], [PIER_W, UNDER, SPAN_D], R('stone')), // 0 west pier (foot to underside)
  part([pierX, 0, SPAN_Z], [PIER_W, UNDER, SPAN_D], R('stone')), // 1 east pier
  part([0, UNDER, SPAN_Z], [spanW, TOP - CAP_H - UNDER, SPAN_D], R('stone')), // 2 span, flat underside at 6.20
  part([0, TOP - CAP_H, SPAN_Z], [spanW + 2 * CAP_OVER, CAP_H, SPAN_D + 2 * CAP_OVER], R('trim')), // 3 cap, upper surface 8.00
  // 4-6 step edges: a nosing on each of the three steps (1 cm proud of the tread and the riser, 1 cm in from each end so it stays in its cell, so no z-fighting).
  ...[0, 1, 2].map((k) => part([0, 0.3 * (k + 1) - 0.09, 8 + k + 0.1], [7.98, 0.1, 0.22], R('trim'))),
  part([-10.75, 0, -11], [0.5, 0.12, 38], R('floor')), // 7 water lip: a 12 cm coping along the bank, the path's length
  // 8-10 accents: three diamonds on the approach face, 45 deg roll, 3 cm proud; in only while the accents option is on.
  ...[-1.5, 0, 1.5].map((x) => part([x, (UNDER + TOP - CAP_H) / 2 - 0.275, faceZ - 0.02], [0.55, 0.55, 0.1], R('metal'), { roll: Math.PI / 4, when: { accents: 'on' } })),
];
const spanDef = {
  id: 'local.as_span', displayName: 'AS span (study)', family: 'custom', category: 'My pieces', packs: ['jungle', 'desert'],
  footprint: { cells: [[-1, -4], [-1, -3], [-1, -2], [-1, -1], [-1, 0], [-1, 1], [0, 1], [0, 2]], levels: [0, 1] },
  mirror: 'free', ports: [], parts,
  options: [{ name: 'accents', label: 'Accents', choices: [{ value: 'on', label: 'Three diamonds' }, { value: 'off', label: 'None' }] }],
};
const setPieces = SPAN.map((q) => ({
  id: `span_${q.key}`, piece: 'local.as_span', x: q.c[0] / 8, y: q.c[1] / 8, z: 0, rotation: 0, mirror: false, pack: q.pack,
  // The intentional per-part override: the middle diamond hand-painted Lapis, on every copy (it must survive a restyle).
  overrides: { ...(q.worn ? { roles: { trim: { material: 'core.worn_paving', tint: null } } } : {}), paint: { 9: { material: 'core.lapis', tint: null } } },
}));
entities.push({ id: 'spawn_a', position: [-59, 0, -59], kind: 'spawn', yaw: 0, faction: null });
entities.push({ id: 'spawn_b', position: [59, 0, -59], kind: 'spawn', yaw: 0, faction: null });
const now = '2026-12-18T00:00:00.000Z';
const doc = {
  format: 'tiletrigger.map', formatVersion: 50,
  metadata: { id: 'art01_study', name: 'ART01 study (proto)', author: '', description: 'Throwaway study map, proto/art01-study only.', createdAt: now, updatedAt: now, parentId: null, recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true },
  classicStructure: { cellSize: 8, levelHeight: 4, theme: 'core.prototype', tiles: [] },
  entities, setPieces, setPieceDefs: [spanDef], factions: [], logic: { variables: [], timers: [], objectives: [], rules: [] },
  terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights, materials, groundTheme: 'ground.desert', grounds, boundary: true, foliage: [] },
  bounds: null, backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 }, physics: null, blood: null, teamSetup: null, dependencies: [],
};
writeFileSync(new URL('../../maps/art01_study.json', import.meta.url), JSON.stringify(doc) + '\n');
console.log('wrote maps/art01_study.json', entities.length, 'entities');
