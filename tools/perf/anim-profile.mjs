// R03-ANIM (proto/r03-anim only, never merged): the anim stage of sustain.mjs's CPU profiles (SUS_CPU), split finer
// than char-profile.mjs: every sample under Scene.animate goes to the nearest bucket on its stack (leaf first), so
//   clips       Babylon's clip evaluation (scene._animate → animatables → runtime animations → keyframes and blends)
//   after.<fn>  the game's after-animation work (CharacterAnimator.afterAnimations), by the innermost named step of it
//               (pose's own lines, fromClips, warpStride, standLegs, chestFix, applyReactions, hoverFeet, placeWeapon,
//               gripOne, reachShoulder, settleHand, blendGun, …)
// and, across the whole stage, what the leaves are: world matrices (computeWorldMatrix/freshWorld), Babylon math
// (Vector3/Quaternion/Matrix), allocation-heavy constructors, the game's own lines. Lines with the most self time in
// the game's after-animation code are listed, sourcemapped (positionTicks).
//
//   node tools/perf/anim-profile.mjs <dir of .cpuprofile + .json> [dist dir] [top N]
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
const TOP = Number(process.argv[4] ?? 25);
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;

const maps = new Map();
function consumer(url) {
  const file = (url || '').split('/').pop();
  if (!file || !SourceMapConsumer) return null;
  let c = maps.get(file);
  if (c === undefined) {
    const p = `${DIST}/assets/${file}.map`;
    c = existsSync(p) ? new SourceMapConsumer(JSON.parse(readFileSync(p, 'utf8'))) : null;
    maps.set(file, c);
  }
  return c;
}
function mapPos(url, line0, col) {
  const c = consumer(url);
  if (!c) return null;
  const o = c.originalPositionFor({ line: line0 + 1, column: col ?? 0 });
  if (!o.source) return null;
  const src = o.source.replace(/^.*node_modules\/\.pnpm\/[^/]+\/node_modules\//, '').replace(/^.*?packages\/client\/src\//, 'client/').replace(/^.*?packages\/shared\/src\//, 'shared/').replace(/^(\.\.\/)+src\//, 'client/');
  return `${src}:${o.line}`;
}

const files = readdirSync(DIR).filter((f) => f.endsWith('.cpuprofile') && (!ONLY || ONLY.test(f))).sort();
let frames = 0;
const bucket = new Map();
const leaf = new Map();
const afterIncl = new Map();
const lines = new Map();
let animMs = 0;
const add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);
for (const f of files) {
  const profile = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'));
  const side = JSON.parse(readFileSync(`${DIR}/${f.replace(/\.cpuprofile$/, '.json')}`, 'utf8'));
  frames += side.frames;
  const parent = new Map();
  for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const info = new Map();
  for (const n of profile.nodes) {
    const cf = n.callFrame;
    const at = mapPos(cf.url, cf.lineNumber, cf.columnNumber);
    info.set(n.id, { name: cf.functionName || '(anonymous)', at, url: cf.url, node: n });
  }
  const self = new Map();
  for (let i = 0; i < profile.samples.length; i++) add(self, profile.samples[i], (profile.timeDeltas[i] ?? 0) / 1000);
  // Per node: ms per tick, for the positionTicks split.
  for (const [id, ms] of self) {
    const stack = [];
    for (let x = id; x !== undefined; x = parent.get(x)) stack.push(x);
    const anim = stack.findIndex((x) => info.get(x).name === 'animate' && /scene/.test(info.get(x).at ?? ''));
    if (anim < 0) continue;
    // Skinning inside animate (rare) is the skin stage in char-profile; kept out here too.
    if (stack.slice(0, anim).some((x) => info.get(x).name === 'prepare' && /Bones\/skeleton/.test(info.get(x).at ?? ''))) continue;
    animMs += ms;
    const inner = stack.slice(0, anim);
    const afterAt = inner.findIndex((x) => info.get(x).name === 'afterAnimations');
    let b;
    if (afterAt >= 0) {
      // The innermost game-code function (client/) between the leaf and afterAnimations.
      let name = 'afterAnimations';
      for (let i = 0; i <= afterAt; i++) {
        const s = info.get(inner[i]);
        if (/^client\//.test(s.at ?? '') && !/freshWorld/.test(s.at ?? '') && s.name !== '(anonymous)') {
          name = s.name;
          break;
        }
      }
      b = `after.${name}`;
      const seen = new Set();
      for (let i = 0; i <= afterAt; i++) {
        const s = info.get(inner[i]);
        if (!/^client\//.test(s.at ?? '')) continue;
        const k = `${s.name} ${s.at}`;
        if (seen.has(k)) continue;
        seen.add(k);
        add(afterIncl, k, ms);
      }
    } else if (inner.some((x) => /Animations\//.test(info.get(x).at ?? '') || /^_animate$/.test(info.get(x).name))) b = 'clips';
    else b = `other:${info.get(inner[0] ?? id).name}`;
    add(bucket, b, ms);
    // What the leaf is.
    const me = info.get(id);
    const onStack = (re) => inner.some((x) => re.test(info.get(x).name));
    let l;
    if (onStack(/^(computeWorldMatrix|freshWorld|fresh|getWorldMatrix|getAbsolutePosition)$/)) l = 'world matrices (computeWorldMatrix / freshWorld)';
    else if (/Maths\//.test(me.at ?? '')) l = 'Babylon math (Vector3/Quaternion/Matrix)';
    else if (/^client\//.test(me.at ?? '')) l = 'game code, own lines';
    else if (/Animations\//.test(me.at ?? '')) l = 'Babylon animation';
    else l = `other: ${me.name} ${(me.at ?? '').split(':')[0]}`;
    add(leaf, l, ms);
    // Lines (positionTicks) of the game's after-animation code.
    if (afterAt >= 0 && /^client\//.test(me.at ?? '') && me.node.positionTicks) {
      const ticks = me.node.positionTicks.reduce((a, p) => a + p.ticks, 0);
      for (const p of me.node.positionTicks) {
        const at = mapPos(me.url, p.line - 1, 0) ?? `${me.name}:${p.line}`;
        add(lines, `${at} (${me.name})`, (ms * p.ticks) / ticks);
      }
    }
  }
}
const pf = (ms) => (ms / frames).toFixed(3).padStart(7);
console.log(`${files.length} profiles, ${frames} frames; anim stage ${pf(animMs)} ms a frame (V8, headless)`);
console.log('\n== buckets');
for (const [k, ms] of [...bucket].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${pf(ms)}  ${k}`);
console.log('\n== leaves');
for (const [k, ms] of [...leaf].sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${pf(ms)}  ${k}`);
console.log('\n== after-animation, inclusive by function');
for (const [k, ms] of [...afterIncl].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${pf(ms)}  ${k}`);
console.log('\n== after-animation, hottest lines (self)');
for (const [k, ms] of [...lines].sort((a, b) => b[1] - a[1]).slice(0, TOP)) console.log(`  ${pf(ms)}  ${k}`);
