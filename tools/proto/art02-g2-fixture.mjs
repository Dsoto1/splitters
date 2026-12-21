// PROTO ART02-G2 (pictures only, branch proto/art02-frieze, never merged): puts in, and takes out again, the throwaway
// fixture the frieze pictures need: three picture-only styles (content/styles/proto_g2_*.json: the study's ochre plaster
// without and with a Jade Stepped Band frieze, and ivory tile with a Lapis Fan Tile frieze) and the map
// maps/art02_g2.json (four identical houses, one lifted 3.2 m on a terrace so its band's foot is at 6.20 m, written with
// MapMaker's own commands by tools/proto/art02-g2-map.test.ts), then the generated set-piece table. Never committed:
// `off` deletes the files and puts the generated table back as git has it.
//   node tools/proto/art02-g2-fixture.mjs on     (then pnpm build, a preview, tools/proto/art02-g2-pictures.mjs)
//   node tools/proto/art02-g2-fixture.mjs off
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const MAP = `${ROOT}maps/art02_g2.json`;
const GEN = 'packages/shared/src/content/setPieces.generated.ts';
const plaster = {
  stone: { material: 'core.plaster', tint: '#e8c078' }, trim: { material: 'core.temple_sandstone' }, floor: { material: 'core.pbr_limestone' },
  paving: { material: 'core.pbr_limestone' }, roof: { material: 'core.plaster' }, wood: { material: 'core.cedar' }, metal: { material: 'core.brass' },
  facade: 'temple', door: 'oak', glass: 'none',
};
const ivory = { ...plaster, stone: { material: 'core.white_tiles', tint: '#ffeec7' }, floor: { material: 'core.sandstone_tiles' }, paving: { material: 'core.sandstone_tiles' }, roof: { material: 'core.white_tiles', tint: '#ffeec7' } };
export const STYLES = {
  proto_g2_j0: ['PROTO G2 ochre plaster, no frieze', plaster, {}],
  proto_g2_j1: ['PROTO G2 ochre plaster, jade frieze', plaster, { frieze: { material: 'core.jade_band' } }],
  proto_g2_l1: ['PROTO G2 ivory tile, lapis frieze', ivory, { frieze: { material: 'core.lapis_fan' } }],
};
const file = (id) => `${ROOT}content/styles/${id}.json`;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
if (process.argv[2] === 'on') {
  let order = 990;
  for (const [id, [displayName, roles, trim]] of Object.entries(STYLES)) {
    writeFileSync(file(id), JSON.stringify({ order: order++, id, displayName, themes: [], roles, building: { trim } }, null, 2) + '\n');
  }
  run('node', ['tools/content/setpieces.mjs']);
  run('npx', ['vitest', 'run', '--config', 'tools/proto/art02-g2.vitest.config.ts']);
  console.log('FIXTURE_ON', existsSync(MAP));
} else if (process.argv[2] === 'off') {
  for (const id of Object.keys(STYLES)) rmSync(file(id), { force: true });
  rmSync(MAP, { force: true });
  run('git', ['checkout', '--', GEN]);
  console.log('FIXTURE_OFF');
} else console.log('usage: node tools/proto/art02-g2-fixture.mjs on|off');
