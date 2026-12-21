// R03-CHAR (proto/r03-char only, never merged): read sustain.mjs's CPU profiles (SUS_CPU) and split them by the
// frame's stages, the way perfProbe's SYS spans do: each sample goes to the nearest stage on its stack:
//   avatars  GameView.updateAvatars (the characters' update in the game frame)
//   anim     Scene.animate (clips, then the after-animation aim and grip)
//   skin     Skeleton.prepare (bone matrices; perfProbe counts it apart from mesh evaluation)
//   cull     Scene._evaluateActiveMeshes (mesh evaluation, skinning taken out as above)
//   render   Scene.render's remainder, frame  the rest of the game frame, gc  (garbage collector), other
// Per stage: the top functions by self time and by inclusive time (within the stage), in ms a frame, each mapped to
// its source file and line through the build's sourcemaps (build with --sourcemap, --minify false).
//
//   node tools/perf/char-profile.mjs <dir of .cpuprofile + .json> [dist dir, default packages/client/dist-prof] [top N]
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
let SourceMapConsumer = null;
try {
  ({ SourceMapConsumer } = require('source-map-js'));
} catch {
  try {
    ({ SourceMapConsumer } = require(require.resolve('source-map-js', { paths: [new URL('../../node_modules/.pnpm/source-map-js@1.2.2/node_modules', import.meta.url).pathname] })));
  } catch {}
}
const DIR = process.argv[2];
const DIST = process.argv[3] ?? new URL('../../packages/client/dist-prof', import.meta.url).pathname;
const TOP = Number(process.argv[4] ?? 15);

const maps = new Map();
function mapFrame(cf) {
  const file = (cf.url || '').split('/').pop();
  if (!file || !SourceMapConsumer) return null;
  let c = maps.get(file);
  if (c === undefined) {
    const p = `${DIST}/assets/${file}.map`;
    c = existsSync(p) ? new SourceMapConsumer(JSON.parse(readFileSync(p, 'utf8'))) : null;
    maps.set(file, c);
  }
  if (!c) return null;
  const o = c.originalPositionFor({ line: cf.lineNumber + 1, column: cf.columnNumber });
  if (!o.source) return null;
  const src = o.source.replace(/^.*node_modules\/\.pnpm\/[^/]+\/node_modules\//, '').replace(/^.*?packages\/client\/src\//, 'client/').replace(/^.*?packages\/shared\/src\//, 'shared/');
  return `${src}:${o.line}`;
}

const STAGES = [
  ['skin', (n, at) => n === 'prepare' && /Bones\/skeleton/.test(at ?? '')],
  ['avatars', (n) => n === 'updateAvatars'],
  ['anim', (n, at) => n === 'animate' && /scene/.test(at ?? '')],
  ['cull', (n) => n === '_evaluateActiveMeshes'],
  ['render', (n, at) => n === 'render' && /scene\.pure|scene\.js|\/scene\./.test(at ?? '')],
];

const files = readdirSync(DIR).filter((f) => f.endsWith('.cpuprofile')).sort();
const tot = {};
let frames = 0;
let totalMs = 0;
for (const f of files) {
  const profile = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'));
  const side = JSON.parse(readFileSync(`${DIR}/${f.replace(/\.cpuprofile$/, '.json')}`, 'utf8'));
  frames += side.frames;
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const info = new Map();
  for (const n of profile.nodes) {
    const at = mapFrame(n.callFrame);
    const name = n.callFrame.functionName || '(anonymous)';
    info.set(n.id, { name, at, key: `${name} ${at ?? (n.callFrame.url || '').split('/').pop() + ':' + (n.callFrame.lineNumber + 1)}` });
  }
  const self = new Map();
  for (let i = 0; i < profile.samples.length; i++) self.set(profile.samples[i], (self.get(profile.samples[i]) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000);
  for (const [id, ms] of self) {
    totalMs += ms;
    const me = info.get(id);
    // The stack, leaf first.
    const stack = [];
    for (let x = id; x !== undefined; x = parent.get(x)) stack.push(x);
    let stage = me.name === '(garbage collector)' ? 'gc' : me.name === '(idle)' || me.name === '(program)' ? me.name : null;
    let cut = stack.length;
    if (!stage) {
      for (let i = 0; i < stack.length && !stage; i++) {
        const s = info.get(stack[i]);
        for (const [k, test] of STAGES) if (test(s.name, s.at)) {
          stage = k;
          cut = i + 1;
          break;
        }
      }
      if (!stage) stage = stack.some((x) => info.get(x).name === 'frame' || /session/.test(info.get(x).at ?? '')) ? 'frame' : 'other';
    }
    const t = (tot[stage] ??= { ms: 0, self: new Map(), incl: new Map() });
    t.ms += ms;
    t.self.set(me.key, (t.self.get(me.key) ?? 0) + ms);
    const seen = new Set();
    for (const x of stack.slice(0, cut)) {
      const k = info.get(x).key;
      if (seen.has(k)) continue;
      seen.add(k);
      t.incl.set(k, (t.incl.get(k) ?? 0) + ms);
    }
  }
}
const pf = (ms) => (ms / frames).toFixed(3);
console.log(`${files.length} profiles, ${frames} frames, ${(totalMs / 1000).toFixed(1)} s sampled; ms a frame (V8 time, headless Chromium, SwiftShader in its own process)`);
for (const [k, t] of Object.entries(tot).sort((a, b) => b[1].ms - a[1].ms)) console.log(`  ${k.padEnd(20)} ${pf(t.ms)}`);
for (const stage of ['avatars', 'anim', 'skin', 'cull']) {
  const t = tot[stage];
  if (!t) continue;
  console.log(`\n== ${stage}: ${pf(t.ms)} ms a frame`);
  console.log('  self:');
  for (const [k, ms] of [...t.self].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`    ${pf(ms).padStart(7)}  ${k}`);
  console.log('  inclusive (within the stage):');
  for (const [k, ms] of [...t.incl].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`    ${pf(ms).padStart(7)}  ${k}`);
}
