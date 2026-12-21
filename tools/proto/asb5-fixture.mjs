// PROTO AS-B5-WEAR (lane B core-feel, never merged; after lane A's tools/proto/art03-g1-fixture.mjs on proto/art03-g1 6393efa09). Was: PROTO ART03-G1 (pictures only): puts in, and takes out again, the throwaway fixture the comparison pictures need:
// four picture-only styles (content/styles/proto_g1_*.json: ochre plaster and Desert City's sandstone ashlar, each
// without and with the `damp` and `salt` Trim bands) and the map maps/art03_g1.json (four identical houses, written
// with MapMaker's own commands by tools/proto/art03-g1-map.test.ts), then the generated set-piece table. None of it is
// ever committed: `off` deletes the files and puts the generated table back as git has it.
//   node tools/proto/asb5-fixture.mjs on     (then pnpm build, a preview, tools/proto/art03-g1-pictures.mjs)
//   node tools/proto/asb5-fixture.mjs off
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const MAPS = [`${ROOT}maps/asb5_clean.json`, `${ROOT}maps/asb5_wear.json`];
const GEN = 'packages/shared/src/content/setPieces.generated.ts';
const desert = JSON.parse(readFileSync(`${ROOT}content/styles/desert.json`, 'utf8'));
const plasterRoles = {
  stone: { material: 'core.plaster', tint: '#e8c078' }, trim: { material: 'core.temple_sandstone' }, floor: { material: 'core.pbr_limestone' },
  paving: { material: 'core.pbr_limestone' }, roof: { material: 'core.plaster' }, wood: { material: 'core.cedar' }, metal: { material: 'core.brass' },
  facade: 'temple', door: 'oak', glass: 'none',
};
// The bands as a style would give them: damp in the wall's own role (the default shade); salt a small lift over the
// wall: the plaster itself a step paler, or (the ashlar has no tint to lift) Whitewash tinted near the stone's colour.
const WEAR_P = { damp: { role: 'stone' }, salt: { material: 'core.plaster', tint: '#f4d49a' } };
const WEAR_S = { damp: { role: 'stone' }, salt: { material: 'core.whitewash', tint: '#e8d4ae' } };
export const STYLES = {
  proto_b5_p0: ['PROTO B5 ochre plaster, clean', plasterRoles, {}],
  proto_b5_p1: ['PROTO B5 ochre plaster, damp and salt', plasterRoles, WEAR_P],
  proto_b5_s0: ['PROTO B5 sandstone ashlar, clean', desert.roles, {}],
  proto_b5_s1: ['PROTO B5 sandstone ashlar, damp and salt', desert.roles, WEAR_S],
};
const file = (id) => `${ROOT}content/styles/${id}.json`;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
if (process.argv[2] === 'on') {
  let order = 990;
  for (const [id, [displayName, roles, trim]] of Object.entries(STYLES)) {
    writeFileSync(file(id), JSON.stringify({ order: order++, id, displayName, themes: [], roles, building: { trim } }, null, 2) + '\n');
  }
  run('node', ['tools/content/setpieces.mjs']);
  run('npx', ['vitest', 'run', '--config', 'tools/proto/asb5.vitest.config.ts']);
  console.log('FIXTURE_ON', MAPS.map((m) => existsSync(m)));
} else if (process.argv[2] === 'off') {
  for (const id of Object.keys(STYLES)) rmSync(file(id), { force: true });
  for (const m of MAPS) rmSync(m, { force: true });
  run('git', ['checkout', '--', GEN]);
  console.log('FIXTURE_OFF');
} else console.log('usage: node tools/proto/asb5-fixture.mjs on|off');
