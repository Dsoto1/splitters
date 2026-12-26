// The night gate on St. Jasper's draws (pnpm perf:stjaspers: High, 64 players, at most 650 draws a picture) at the same starts on every map
// given, instead of at the one start the match draws by lot. It is the gate's own script, tools/perf/perf96.mjs, with one addition: a
// scenario "startN" holds the player on the N-th start of the list, looking the way that start looks, with everybody else where the match has
// them. The list: every STEP-th start with a side (3) that stands in the same place on the two maps named first.
//   [STEP=3 | START=<id>,<id>] [STAND=40] [KEPT=600] [KEPT_S=120] [PERF_MIN_FRAMES=12] [QUALITY=high] node gate-starts.mjs <a scratch checkout> <today's map.json> <the finished map.json> <out.json> <built client with a map in it> …
// Writes the counts, prints them beside each other (all draws, and those without the characters and what they hold) and leaves what drew them, by
// pass and mesh, in <out.json>.<build>.json for gate-who.mjs. Five minutes of warming up a map, then ten seconds a start. (A copy of the script
// stands beside the original while it runs: hence a scratch checkout.)
import { spawnSync } from 'node:child_process';
import { readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { watch } from './kept-shadow.mjs';
const [tree, mapA, mapB, out, ...dists] = process.argv.slice(2);
const starts = (f) => new Map(JSON.parse(readFileSync(f, 'utf8')).entities.filter((e) => e.kind === 'spawn' && (e.faction || process.env.START)).map((e) => [e.id, [...e.position, e.yaw ?? 0]]));
const a = starts(mapA), b = starts(mapB), STEP = +(process.env.STEP ?? 3);
const list = [...a].filter(([id, p]) => b.has(id) && p.every((v, i) => Math.abs(v - b.get(id)[i]) < 0.01)).filter(([id], i) => (process.env.START ? process.env.START.split(',').includes(id) : i % STEP === 0));
const own = `${tree}/tools/perf/perf96.mjs`, copy = `${tree}/tools/perf/gate-starts.tmp.mjs`;
let src = readFileSync(own, 'utf8');
const put = (at, text) => { if (src.split(at).length !== 2) throw new Error(`perf96.mjs has changed: ${at}`); src = src.replace(at, () => text + at); };
put('            await sim(PROFILE, true);\n', `            if (scenario.startsWith('start')) {
              const at = ${JSON.stringify(list.map(([, p]) => p))}[Number(scenario.slice(5))];
              // (Nobody can kill the player from here on. The gate keeps their health at 100, but one big hit still did it now and then, and a dead player's picture
              // is the killer's: four of 345 counts were that. So: alive first, two pictures for the new life's own look, and a check after the count.)
              for (let k = 0; !(await sim('(m, me) => { me.invulnerable = true; return me.alive; }')) && k < 240; k++) await sleep(250);
              await waitFrames(page, 2, FIXTURE_WAIT_MS);
              await sim(FIXTURES_PLACE, at);
              await page.evaluate((look) => Object.assign(window.__cs.input, look), { yaw: at[3], pitch: 0 });
              // (STAND pictures there before the count, the browser's draw calls empty meanwhile: what the page leaves out after a while of not being seen, the
              // pool's mirror after 30 pictures behind walls, still counts for somebody who has only just appeared.)
              if (${+(process.env.STAND ?? 0)}) {
                await page.evaluate(() => {
                  const G = WebGL2RenderingContext.prototype;
                  if (window.__empty === undefined) for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const real = G[f]; G[f] = function (...a) { if (!window.__empty) real.apply(this, a); }; }
                  window.__empty = true;
                  // Whether the pool's mirror is drawn, picture by picture (1, or 0 once walls have hidden the water long enough).
                  const sc = window.__cs.view.scene, mirror = sc.textures.find((t) => t.name === 'waterMirror');
                  window.__mirror = [];
                  const calls = sc.getEngine()._drawCalls, count = calls.addCount;
                  let n = 0;
                  calls.addCount = (v, f) => { n += v; return count.call(calls, v, f); };
                  window.__stand = [];
                  window.__unhook = () => { calls.addCount = count; };
                  window.__mirrorWatch = sc.onAfterRenderObservable.add(() => { window.__mirror.push(mirror?.refreshRate ?? -1); window.__stand.push(n); n = 0; });
                });
                const stood = await waitFrames(page, ${+(process.env.STAND ?? 0)}, FIXTURE_WAIT_MS);
                const mirror = await page.evaluate(() => {
                  window.__empty = false;
                  window.__unhook();
                  window.__each = [];
                  window.__cs.view.scene.onAfterRenderObservable.remove(window.__mirrorWatch);
                  return window.__mirror.join('') + ', draws ' + window.__stand.join(' ');
                });
                (row.stood ??= {})[scenario] = stood + ', mirror ' + mirror;
              }
              if (${+(process.env.KEPT ?? 0)}) (row.kept ??= {})[scenario] = await page.evaluate(${watch.toString()}, [${+(process.env.KEPT ?? 0)}, 6, ${+(process.env.KEPT_S ?? 120)}]);
              await waitFrames(page, 3, FIXTURE_WAIT_MS);
            }
`);
put("            if (scenario === 'fixtures') await sim(FIXTURES_END);\n", `            if (scenario.startsWith('start')) {
              (row.each ??= {})[scenario] = await page.evaluate(() => (window.__each ?? []).splice(0));
              (row.held ??= {})[scenario] = [...(await sim('(m, me) => [me.alive, me.move.pos.x, me.move.pos.z]')), await page.evaluate(() => window.__cs.input.yaw)];
              await sim(FIXTURES_END);
            }
`);
// Every picture's draws, not their mean alone: the sun's kept shadow is made afresh in a single picture now and then, and one such among five lifts the mean by dozens.
const each = '                s.draws.push(frameDraws);\n';
if (src.split(each).length !== 2) throw new Error('perf96.mjs has changed: draws.push');
src = src.replace(each, () => `${each}                (window.__each ??= []).push(frameDraws);\n`);
writeFileSync(copy, src);
const rows = {};
try {
  for (const dist of dists) {
    const json = `${out}.tmp.json`;
    const r = spawnSync(process.execPath, [copy, 'st_johns'], { cwd: tree, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, PERF_JSON: json, PERF_DIST: dist, ...(process.env.KEPT ? { PERF_SIM: 'main' } : {}), PERF_GRAPHICS: process.env.QUALITY ?? 'high', PERF_BOTS: '64', PERF_SCENARIOS: list.map((_, i) => `start${i}`).join(','), PERF_SECONDS: '2', PERF_SIZE: '480x270', PERF_MIN_FRAMES: '4', PERF_STALL_S: '900', PERF_PREWARM_WAIT_S: '900', PERF_BREAKDOWN: '1' } });
    writeFileSync(`${out}.${basename(dist)}.log`, r.stdout + r.stderr);
    const row = JSON.parse(readFileSync(json, 'utf8'))[0];
    renameSync(json, `${out}.${basename(dist)}.json`);
    rows[basename(dist)] = list.map(([id, p], i) => {
      const s = row[`start${i}`]?.scene;
      const [alive, x, z, yaw] = row.held?.[`start${i}`] ?? [];
      if (!alive || Math.hypot(x - p[0], z - p[2]) > 4 || Math.cos(yaw - p[3]) < 0.99) { console.log(`  NOT THIS START'S PICTURE, count it again: ${id} (alive ${alive}, at ${x}, ${z}, yaw ${yaw})`); process.exitCode = 1; }
      const people = (s?.breakdown ?? []).filter(([k]) => /\|(characters|held guns)\|/.test(k)).reduce((n, [, v]) => n + v, 0);
      return { id, at: p, draws: s?.draws, people: Math.round(people), shown: s?.shown, triangles: s?.tris, frames: s?.frames, kept: row.kept?.[`start${i}`], each: row.each?.[`start${i}`], stood: row.stood?.[`start${i}`] };
    });
    writeFileSync(out, JSON.stringify(rows));
    const w = rows[basename(dist)], mean = (k) => (w.reduce((n, x) => n + (x[k] ?? 0), 0) / w.length).toFixed(0);
    console.log(`${basename(dist)}: ${w.length} starts, mean ${mean('draws')} draws (${mean('people')} of them the characters'), ${w.filter((x) => x.draws > 650).length} starts over 650, dearest ${Math.max(...w.map((x) => x.draws))}`);
  }
} finally {
  unlinkSync(copy);
}
const names = Object.keys(rows);
for (const [i, [id, p]] of list.entries()) console.log(`  ${id} (${p.slice(0, 3).map((v) => v.toFixed(0)).join(', ')}): ${names.map((n) => `${rows[n][i].draws}, without characters ${rows[n][i].draws - rows[n][i].people} (${rows[n][i].shown} in view)`).join('  |  ')}`);
