// PROTO (proto/art02-early-b, never merged): writes maps/art02_early.json and maps/art02_ctrl.json, throwaway study
// maps for lane A's first two ART02 finishes (core.jade_band, core.lapis_fan; lane A's wip/art02-finishes).
// Five bays along z = 10, each a 6 m plaster wall 4.5 m high facing −z, with a 0.5 m band proud of its face:
//   A (x −14) Temple Inlay band at 3.0 m (the catalog's band today: the control)
//   B (x −7)  Jade Stepped Band at 3.0 m (on the 0.5 m grid)
//   C (x 0)   Jade Stepped Band at 3.2 m (off the grid: does the band keep its rules?)
//   D (x 7)   Lapis Fan Tile at 3.0 m
//   E (x 14)  whole-wall panels 3 × 3 m: jade band (left), lapis fan (right): the laid-wrong case
// art02_ctrl: the same geometry, every band and panel Plaster (the cost baseline).
// Materials are per-part here (a block's own material): the study's only way to place them; in a map they belong on
// a style's trim or accent role (AS-B5), noted in the write-up.
import { writeFileSync } from 'node:fs';
const COLS = 61, ROWS = 61, SP = 1, OX = -30, OZ = -30;
function make(id, ctrl) {
  const heights = new Array(COLS * ROWS).fill(100);
  const materials = new Array((COLS - 1) * (ROWS - 1)).fill(1);
  let n = 0;
  const nid = (k) => `${k}_${String(++n).padStart(3, '0')}`;
  const entities = [];
  const block = (x, y, z, size, material) => entities.push({ id: nid('block'), position: [x, y, z], kind: 'block', size, yaw: 0, material, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
  const m = (want) => (ctrl ? 'core.plaster' : want);
  const WZ = 10;
  const face = WZ - 0.3; // the wall's front face (walls 0.6 m thick)
  for (const x of [-14, -7, 0, 7, 14]) block(x, 0, WZ, [6, 4.5, 0.6], 'core.plaster');
  block(-14, 3.0, face - 0.05, [6, 0.5, 0.1], m('core.temple_inlay'));
  block(-7, 3.0, face - 0.05, [6, 0.5, 0.1], m('core.jade_band'));
  block(0, 3.2, face - 0.05, [6, 0.5, 0.1], m('core.jade_band'));
  block(7, 3.0, face - 0.05, [6, 0.5, 0.1], m('core.lapis_fan'));
  block(12.5, 0.5, face - 0.05, [3, 3, 0.1], m('core.jade_band'));
  block(15.5, 0.5, face - 0.05, [3, 3, 0.1], m('core.lapis_fan'));
  entities.push({ id: 'spawn_a', position: [0, 0, -20], kind: 'spawn', yaw: 0, faction: null });
  entities.push({ id: 'spawn_b', position: [20, 0, -25], kind: 'spawn', yaw: 0, faction: null });
  const now = '2026-12-21T00:00:00.000Z';
  const doc = {
    format: 'tiletrigger.map', formatVersion: 50,
    metadata: { id, name: `ART02 early look${ctrl ? ' (control)' : ''} (proto)`, author: '', description: 'Throwaway study map, proto/art02-early-b only.', createdAt: now, updatedAt: now, parentId: null, recommendedPlayers: { min: 1, max: 4 }, supportedModes: ['core.tdm'], testOnly: true },
    classicStructure: { cellSize: 8, levelHeight: 4, theme: 'core.prototype', tiles: [] },
    entities, factions: [], logic: { variables: [], timers: [], objectives: [], rules: [] },
    terrain: { origin: [OX, OZ], spacing: SP, cols: COLS, rows: ROWS, baseY: -1, heights, materials, groundTheme: 'ground.desert', grounds: ['core.pbr_limestone'], boundary: true, foliage: [] },
    bounds: null, backdrop: { sky: 'clear', scenery: 'none', ground: 'sand', haze: 0.2 }, physics: null, blood: null, teamSetup: null, dependencies: [],
  };
  writeFileSync(new URL(`../../maps/${id}.json`, import.meta.url), JSON.stringify(doc) + '\n');
  console.log(`wrote maps/${id}.json`, entities.length, 'entities');
}
make('art02_early', false);
make('art02_ctrl', true);
