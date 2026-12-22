// PROTO AS-B5/B6 JADE-D (independent review, branch proto/as-b5-jade-d, never merged): look D of the Jade Empire
// building style (jade frieze band + damp foot + cornice) against its controls, after lane A's
// tools/proto/art02-g3-fixture.mjs (origin/proto/art02-g3). Puts in, and takes out again, seven picture-only styles
// (content/styles/proto_jd_*.json), the map maps/asb5_jaded.json (seven identical neutral houses in one row,
// tools/proto/asb5-jaded-map.test.ts) and the generated set-piece table. What it makes is never committed.
//   node tools/proto/asb5-jaded-fixture.mjs on     (then pnpm build, then tools/proto/asb5-jaded-run.mjs)
//   node tools/proto/asb5-jaded-fixture.mjs off    (before every commit; then check git status)
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
const ROOT = new URL('../../', import.meta.url).pathname;
const MAP = `${ROOT}maps/asb5_jaded.json`;
const GEN = 'packages/shared/src/content/setPieces.generated.ts';
// Lane A's roles, unchanged: the Jade Empire house (ochre plaster, limestone trim) and its plain ivory plaster wall.
const ochre = {
  stone: { material: 'core.plaster', tint: '#e8c078' }, trim: { material: 'core.pbr_limestone' }, floor: { material: 'core.pbr_limestone' },
  paving: { material: 'core.pbr_limestone' }, roof: { material: 'core.plaster' }, wood: { material: 'core.cedar' }, metal: { material: 'core.brass' },
  facade: 'temple', door: 'oak', glass: 'none',
};
const ivory = { ...ochre, stone: { material: 'core.plaster', tint: '#f1dab2' }, trim: { material: 'core.temple_sandstone' }, floor: { material: 'core.sandstone_tiles' }, paving: { material: 'core.sandstone_tiles' }, roof: { material: 'core.plaster', tint: '#f1dab2' } };
const BAND = { frieze: { material: 'core.jade_band' } };
const DAMP = { damp: { role: 'stone' } };
const EDGE = { cornice: { role: 'trim' } };
// Ids: proto_jd_<wall><version>. Wall o ochre, i ivory. Version 0 plain, c cornice alone, d look D (band, damp and
// cornice), b band and damp without the cornice. (The run script serves the built map with every house in one version
// by rewriting the last letter: keep the ids this shape.)
export const STYLES = {
  proto_jd_o0: ['PROTO JD ochre: plain', ochre, {}],
  proto_jd_oc: ['PROTO JD ochre: cornice alone', ochre, { ...EDGE }],
  proto_jd_od: ['PROTO JD ochre: D (band, damp and cornice)', ochre, { ...BAND, ...DAMP, ...EDGE }],
  proto_jd_ob: ['PROTO JD ochre: band and damp, no cornice', ochre, { ...BAND, ...DAMP }],
  proto_jd_i0: ['PROTO JD ivory: plain', ivory, {}],
  proto_jd_ic: ['PROTO JD ivory: cornice alone', ivory, { ...EDGE }],
  proto_jd_id: ['PROTO JD ivory: D (band, damp and cornice)', ivory, { ...BAND, ...DAMP, ...EDGE }],
};
const file = (id) => `${ROOT}content/styles/${id}.json`;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit' });
if (process.argv[2] === 'on') {
  let order = 980;
  for (const [id, [displayName, roles, trim]] of Object.entries(STYLES)) {
    writeFileSync(file(id), JSON.stringify({ order: order++, id, displayName, themes: [], roles, building: { trim } }, null, 2) + '\n');
  }
  run('node', ['tools/content/setpieces.mjs']);
  run('npx', ['vitest', 'run', '--config', 'tools/proto/asb5-jaded.vitest.config.ts']);
  console.log('FIXTURE_ON', existsSync(MAP));
} else if (process.argv[2] === 'off') {
  for (const id of Object.keys(STYLES)) rmSync(file(id), { force: true });
  rmSync(MAP, { force: true });
  run('git', ['checkout', '--', GEN]);
  console.log('FIXTURE_OFF');
} else console.log('usage: node tools/proto/asb5-jaded-fixture.mjs on|off');
