// PROTO AS-B5-WEAR (lane B core-feel, never merged; after lane A's tools/proto/art03-g1-fixture.mjs on proto/art03-g1 6393efa09). Was: PROTO ART03-G1 (pictures only): puts in, and takes out again, the throwaway fixture the comparison pictures need:
// four picture-only styles (content/styles/proto_g1_*.json: ochre plaster and Desert City's sandstone ashlar, each
// without and with the `damp` and `salt` Trim bands) and the map maps/art03_g1.json (four identical houses, written
// with MapMaker's own commands by tools/proto/art03-g1-map.test.ts), then the generated set-piece table. None of it is
// ever committed: `off` deletes the files and puts the generated table back as git has it.
//   node tools/proto/asb5-g2-fixture.mjs on     (then pnpm build, a preview, tools/proto/art03-g1-pictures.mjs)
//   node tools/proto/asb5-g2-fixture.mjs off
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const MAPS = [`${ROOT}maps/asb5_g2.json`];
const GEN = 'packages/shared/src/content/setPieces.generated.ts';
const desert = JSON.parse(readFileSync(`${ROOT}content/styles/desert.json`, 'utf8'));
const plasterRoles = {
  stone: { material: 'core.plaster', tint: '#e8c078' }, trim: { material: 'core.temple_sandstone' }, floor: { material: 'core.pbr_limestone' },
  paving: { material: 'core.pbr_limestone' }, roof: { material: 'core.plaster' }, wood: { material: 'core.cedar' }, metal: { material: 'core.brass' },
  facade: 'temple', door: 'oak', glass: 'none',
};
// AS-B5-WEAR-G2: each house clean (c), weathered (w), with its frieze (f), with both (b), and both with a cornice (e).
// p and s: AS-B5-WEAR's two controls (jade friezes; no cornice of their own, so e is b). j and k: lane A's Jade Empire
// and Sunken Dynasty houses, roles and looks from proto/art02-g3 cc0c40b2d tools/proto/art02-g3-fixture.mjs, unchanged
// (j: c = their j0, f = j1, b = j2, damp only, e = j3; k: c = s0, f = s1, b = s2, e = s3, on plain ivory plaster).
const jade = { ...plasterRoles, trim: { material: 'core.pbr_limestone' } };
const ivoryTile = { ...jade, stone: { material: 'core.white_tiles', tint: '#ffeec7' }, trim: { material: 'core.temple_sandstone' }, floor: { material: 'core.sandstone_tiles' }, paving: { material: 'core.sandstone_tiles' }, roof: { material: 'core.white_tiles', tint: '#ffeec7' } };
const ivoryPlaster = { ...ivoryTile, stone: { material: 'core.plaster', tint: '#f1dab2' }, roof: { material: 'core.plaster', tint: '#f1dab2' } };
const DAMP = { damp: { role: 'stone' } }, EDGE = { cornice: { role: 'trim' } };
const JB = { frieze: { material: 'core.jade_band' } }, LB = { frieze: { material: 'core.lapis_fan' } };
const HOUSES = {
  p: [plasterRoles, { ...DAMP, salt: { material: 'core.plaster', tint: '#f4d49a' } }, JB],
  s: [desert.roles, { ...DAMP, salt: { material: 'core.whitewash', tint: '#e8d4ae' } }, JB],
  j: [jade, DAMP, JB, jade, { ...JB, ...DAMP, ...EDGE }],
  k: [ivoryTile, { ...DAMP, salt: { material: 'core.whitewash', tint: '#fff6e0' } }, LB, ivoryPlaster, { ...LB, ...DAMP, salt: { material: 'core.plaster', tint: '#fbeccd' }, ...EDGE }],
};
export const STYLES = Object.fromEntries(Object.entries(HOUSES).flatMap(([k, [roles, wear, frieze, eRoles, e]]) => [
  [`proto_g2x_${k}_c`, [`PROTO G2X ${k} clean`, roles, {}]],
  [`proto_g2x_${k}_w`, [`PROTO G2X ${k} weathered`, roles, wear]],
  [`proto_g2x_${k}_f`, [`PROTO G2X ${k} frieze`, roles, frieze]],
  [`proto_g2x_${k}_b`, [`PROTO G2X ${k} both`, roles, { ...wear, ...frieze }]],
  [`proto_g2x_${k}_e`, [`PROTO G2X ${k} both, cornice`, eRoles ?? roles, e ?? { ...wear, ...frieze }]],
]));
const file = (id) => `${ROOT}content/styles/${id}.json`;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
if (process.argv[2] === 'on') {
  let order = 990;
  for (const [id, [displayName, roles, trim]] of Object.entries(STYLES)) {
    writeFileSync(file(id), JSON.stringify({ order: order++, id, displayName, themes: [], roles, building: { trim } }, null, 2) + '\n');
  }
  run('node', ['tools/content/setpieces.mjs']);
  run('npx', ['vitest', 'run', '--config', 'tools/proto/asb5-g2.vitest.config.ts']);
  console.log('FIXTURE_ON', MAPS.map((m) => existsSync(m)));
} else if (process.argv[2] === 'off') {
  for (const id of Object.keys(STYLES)) rmSync(file(id), { force: true });
  for (const m of MAPS) rmSync(m, { force: true });
  run('git', ['checkout', '--', GEN]);
  console.log('FIXTURE_OFF');
} else console.log('usage: node tools/proto/asb5-g2-fixture.mjs on|off');
