// PROTO ART02-G3 (pictures only, branch proto/art02-g3, never merged): the owner's picture review for the first use of
// the frieze (ART02-G2) and the damp and salt bands (ART03-G1) in the Jade Empire and Sunken Dynasty looks. Puts in,
// and takes out again, eight picture-only styles (content/styles/proto_g3_*.json) and the map maps/art02_g3.json (eight
// identical houses, tools/proto/art02-g3-map.test.ts), then the generated set-piece table. Never committed.
//   node tools/proto/art02-g3-fixture.mjs on     (then pnpm build, a preview, tools/proto/art02-g3-pictures.mjs)
//   node tools/proto/art02-g3-fixture.mjs off
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const MAP = `${ROOT}maps/art02_g3.json`;
const GEN = 'packages/shared/src/content/setPieces.generated.ts';
// The approved study's colours (GPT PLAN.md, "One courtyard, two looks"): ochre plaster, matte limestone, the jade band;
// ivory tile, sandstone, the lapis fan.
const jade = {
  stone: { material: 'core.plaster', tint: '#e8c078' }, trim: { material: 'core.pbr_limestone' }, floor: { material: 'core.pbr_limestone' },
  paving: { material: 'core.pbr_limestone' }, roof: { material: 'core.plaster' }, wood: { material: 'core.cedar' }, metal: { material: 'core.brass' },
  facade: 'temple', door: 'oak', glass: 'none',
};
const ivoryTile = { ...jade, stone: { material: 'core.white_tiles', tint: '#ffeec7' }, trim: { material: 'core.temple_sandstone' }, floor: { material: 'core.sandstone_tiles' }, paving: { material: 'core.sandstone_tiles' }, roof: { material: 'core.white_tiles', tint: '#ffeec7' } };
const ivoryPlaster = { ...ivoryTile, stone: { material: 'core.plaster', tint: '#f1dab2' }, roof: { material: 'core.plaster', tint: '#f1dab2' } };
const JB = { frieze: { material: 'core.jade_band' } };
const LB = { frieze: { material: 'core.lapis_fan' } };
const DAMP = { damp: { role: 'stone' } };
const EDGE = { cornice: { role: 'trim' } };
const SALT_T = { salt: { material: 'core.whitewash', tint: '#fff6e0' } };
const SALT_P = { salt: { material: 'core.plaster', tint: '#fbeccd' } };
export const STYLES = {
  proto_g3_j0: ['PROTO G3 Jade Empire: as today', jade, {}],
  proto_g3_j1: ['PROTO G3 Jade Empire: band', jade, { ...JB }],
  proto_g3_j2: ['PROTO G3 Jade Empire: band and damp', jade, { ...JB, ...DAMP }],
  proto_g3_j3: ['PROTO G3 Jade Empire: band, damp and cornice', jade, { ...JB, ...DAMP, ...EDGE }],
  proto_g3_s0: ['PROTO G3 Sunken Dynasty: as today', ivoryTile, {}],
  proto_g3_s1: ['PROTO G3 Sunken Dynasty: band', ivoryTile, { ...LB }],
  proto_g3_s2: ['PROTO G3 Sunken Dynasty: band, damp and salt', ivoryTile, { ...LB, ...DAMP, ...SALT_T }],
  proto_g3_s3: ['PROTO G3 Sunken Dynasty: the same on plain ivory plaster, with a cornice', ivoryPlaster, { ...LB, ...DAMP, ...SALT_P, ...EDGE }],
};
const file = (id) => `${ROOT}content/styles/${id}.json`;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
if (process.argv[2] === 'on') {
  let order = 990;
  for (const [id, [displayName, roles, trim]] of Object.entries(STYLES)) {
    writeFileSync(file(id), JSON.stringify({ order: order++, id, displayName, themes: [], roles, building: { trim } }, null, 2) + '\n');
  }
  run('node', ['tools/content/setpieces.mjs']);
  run('npx', ['vitest', 'run', '--config', 'tools/proto/art02-g3.vitest.config.ts']);
  console.log('FIXTURE_ON', existsSync(MAP));
} else if (process.argv[2] === 'off') {
  for (const id of Object.keys(STYLES)) rmSync(file(id), { force: true });
  rmSync(MAP, { force: true });
  run('git', ['checkout', '--', GEN]);
  console.log('FIXTURE_OFF');
} else console.log('usage: node tools/proto/art02-g3-fixture.mjs on|off');
