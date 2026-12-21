// R03-ANIM (proto/r03-anim): freshWorld's time in sustain.mjs's CPU profiles (SUS_CPU), for the SUS_FW A/B: per
// profile, ms a frame inclusive under the outermost freshWorld/freshAll/freshOne/fresh frame (V8 may label the inlined
// walk `gripFitOn`, so that counts too), and the self time inside it split into the walk (freshWorld.ts) and Babylon
// (computeWorldMatrix and what it calls).
//
//   node tools/perf/fresh-profile.mjs <SUS_CPU dir> [<sustain log with "fw on|off round N t=T" lines>]
import { readdirSync, readFileSync } from 'node:fs';

const DIR = process.argv[2];
const LOG = process.argv[3];
const FRESH = new Set(['freshWorld', 'freshAll', 'freshOne', 'fresh', 'gripFitOn']);
const label = new Map();
if (LOG) for (const m of readFileSync(LOG, 'utf8').matchAll(/fw (on|off) round (\d+) t=(\d+)/g)) label.set(Number(m[3]), `${m[1]} r${m[2]}`);

const rows = [];
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.cpuprofile')).sort()) {
  const p = JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'));
  const meta = JSON.parse(readFileSync(`${DIR}/${f.replace('.cpuprofile', '.json')}`, 'utf8'));
  const byId = new Map(p.nodes.map((n) => [n.id, n]));
  const parent = new Map();
  for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
  const self = new Map();
  const dt = p.timeDeltas;
  for (let i = 0; i < p.samples.length; i++) self.set(p.samples[i], (self.get(p.samples[i]) ?? 0) + (dt[i + 1] ?? 0) / 1000);
  let incl = 0;
  let walk = 0;
  let babylon = 0;
  for (const [id, ms] of self) {
    // Inside a fresh frame? (any ancestor, or itself)
    let k = id;
    let inside = false;
    while (k != null) {
      if (FRESH.has(byId.get(k).callFrame.functionName)) {
        inside = true;
        break;
      }
      k = parent.get(k);
    }
    if (!inside) continue;
    incl += ms;
    if (FRESH.has(byId.get(id).callFrame.functionName)) walk += ms;
    else babylon += ms;
  }
  const t = Number(f.match(/-t(\d+)/)[1]);
  const frames = meta.frames;
  rows.push({ f, t, v: label.get(t) ?? '-', frames, incl: incl / frames, walk: walk / frames, babylon: babylon / frames, anim: meta.split.sys.anim });
}
for (const r of rows) console.log(`${r.f} ${r.v.padEnd(7)} frames ${r.frames}: fresh incl ${r.incl.toFixed(2)} ms/frame (walk self ${r.walk.toFixed(2)}, babylon ${r.babylon.toFixed(2)}); anim ${r.anim.toFixed(2)}`);
for (const v of ['off', 'on']) {
  const g = rows.filter((r) => r.v.startsWith(v));
  if (!g.length) continue;
  const m = (k) => (g.reduce((a, r) => a + r[k], 0) / g.length).toFixed(2);
  console.log(`${v}: n ${g.length}; fresh incl ${m('incl')} (walk ${m('walk')}, babylon ${m('babylon')}); anim ${m('anim')}`);
}
