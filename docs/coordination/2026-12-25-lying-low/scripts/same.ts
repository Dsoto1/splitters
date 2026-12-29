// same.ts <old checkout> <new checkout> <maps dir> <ids> <seconds>: the same bot matches on both codes: the first tick at which a body is elsewhere, and how often the guard holds a body that lay a hair inside.
import { readFileSync } from 'node:fs';
const [oldRoot, newRoot, dir, ids, secs] = process.argv.slice(2);
const load = async (root) => { const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`); await s.initPhysics(); await M.initNavigation(); return { s, M }; };
const A = await load(oldRoot), B = await load(newRoot);
for (const id of ids.split(',')) for (const seed of [1, 2]) {
  const doc = JSON.parse(readFileSync(`${dir}/${id}.json`, 'utf8'));
  const make = ({ s, M }) => { const { map } = s.loadMap(structuredClone(doc)); const mode = map.metadata.supportedModes.includes('core.tdm') ? 'core.tdm' : 'core.deathmatch'; const m = new M.Match(map, { ...s.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0 }, seed); for (let i = 0; i < 12; i++) m.addBot('Bot ' + i, s.CORE_BOT_PROFILES[i % s.CORE_BOT_PROFILES.length], s.BOT_DIFFICULTIES.normal); return m; };
  const a = make(A), b = make(B); let held = 0, freed = 0;
  const wrap = (m, on) => { const ph = m.physics; const orig = ph.moveCharacterNow.bind(ph); ph.moveCharacterNow = (c, feet, delta, h, r, g) => { const inside = !ph.headroom(feet, h, r); const out = orig(c, feet, delta, h, r, g); if (inside) on(out, feet, h, r, ph); return out; }; };
  wrap(a, () => { freed++; }); wrap(b, () => { held++; });
  let first = -1; const T = Number(secs) * 60;
  for (let t = 0; t < T; t++) { a.step(); b.step(); if (first < 0) { const ca = a.combatants(), cb = b.combatants(); for (let i = 0; i < ca.length; i++) { const p = ca[i]?.move?.pos, q = cb[i]?.move?.pos; if (p && q && (p.x !== q.x || p.y !== q.y || p.z !== q.z)) { first = t; console.log(`${id} seed ${seed}: first differs at ${(t / 60).toFixed(1)} s, body ${i} at ${p.x},${p.y},${p.z} / ${q.x},${q.y},${q.z}`); break; } } } }
  console.log(`${id} seed ${seed}: ${first < 0 ? 'the same to the last tick' : `differs from ${(first / 60).toFixed(1)} s`}; moves begun a hair or more inside: old ${freed}, new ${held}, of ${T * 12}`);
}
