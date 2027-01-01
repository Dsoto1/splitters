#!/usr/bin/env node
// Summarise a performance recording (Pause → Settings → Record performance; docs/PERF_TOOLS.md), or compare two
// (before / after).
//
//   node tools/perf/compare.mjs recording.json
//   node tools/perf/compare.mjs before.json after.json
//   options: --json (machine-readable), --worst=N (worst places listed, default 8)
//
// Per system: the average a frame (weighted by frames) and the p95 frame (from the recording's histograms);
// frame times; hitches (count, per minute, the worst, and where they cluster: 10 m cells of the map); draws,
// shadow casters and the counts.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** p-quantile from a histogram (bucket edges `edges`, counts one longer: the last is "above the top edge"). */
export function histQuantile(edges, counts, q) {
  const total = counts.reduce((s, n) => s + n, 0);
  if (!total) return 0;
  const want = q * total;
  let seen = 0;
  for (let i = 0; i < counts.length; i++) {
    const n = counts[i];
    if (seen + n >= want && n > 0) {
      const lo = i === 0 ? 0 : edges[i - 1];
      const hi = i < edges.length ? edges[i] : edges[edges.length - 1] * 2;
      return lo + ((want - seen) / n) * (hi - lo);
    }
    seen += n;
  }
  return edges[edges.length - 1];
}

const SYSTEMS = [
  ['frame', 'frame time'],
  ['characters', 'characters (update + clips + skinning)'],
  ['charAnim', '  of which clips + aim'],
  ['charSkin', '  of which skinning'],
  ['charHands', '  of which hands on guns (in clips + aim)'],
  ['effects', 'effects'],
  ['ragdolls', 'ragdolls + effects physics'],
  ['flames', 'prop flames'],
  ['hud', 'HUD'],
  ['net', 'net in'],
  ['game', 'other game JS'],
  ['renderScene', 'render: scene / meshes'],
  ['renderCull', '  of which mesh evaluation'],
  ['renderShadow', 'render: shadow + depth maps'],
  ['renderPost', 'render: post-processing'],
];

/**
 * A first frame measured from a stale timestamp (recordings before 2026-12-15: the probe kept its last frame from the
 * previous time it was on, so a recording opened with a "frame" as long as the gap since the last one: 99 s, 139 s).
 * Over this, a first second's frame or a hitch in it is left out of the averages and hitches here.
 */
export const STALE_FIRST_MS = 10_000;

export function summarise(rec, worstN = 8) {
  if (rec.format !== 'tiletrigger-perf-recording') throw new Error('not a Tile Trigger performance recording');
  const f = rec.secondFields;
  // (Before 2026-12-15 two fields were named `meshes`: the meshes drawn first, the memory readout's alive later.)
  const col = (name) => (name === 'meshesAlive' && f.indexOf(name) < 0 ? f.lastIndexOf('meshes') : f.indexOf(name));
  const staleFirst = rec.perSecond.length && rec.perSecond[0][col('frameMax')] > STALE_FIRST_MS;
  const rows = staleFirst ? rec.perSecond.slice(1) : rec.perSecond;
  const frames = rows.reduce((s, r) => s + r[col('frames')], 0) || 1;
  const wavg = (name) => {
    const i = col(name);
    if (i < 0) return null;
    let s = 0;
    let n = 0;
    for (const r of rows) {
      if (r[i] < 0) continue;
      s += r[i] * r[col('frames')];
      n += r[col('frames')];
    }
    return n ? s / n : null;
  };
  const sum = (name) => {
    const i = col(name);
    return rows.reduce((s, r) => s + Math.max(0, r[i] ?? 0), 0);
  };
  const most = (name) => {
    const i = col(name);
    return rows.reduce((m, r) => Math.max(m, r[i] ?? -1), -1);
  };
  const systems = {};
  for (const [k] of SYSTEMS) {
    const h = rec.histograms[k];
    systems[k] = { avg: k === 'frame' ? wavg('frameAvg') : wavg(`${k}Avg`), p95: h ? histQuantile(rec.buckets, h, 0.95) : null };
  }
  const counts = {};
  for (const k of ['draws', 'meshes', 'casters', 'characters', 'effectsDrawn', 'animated', 'skinned', 'ragdolls', 'lasting', 'effects', 'built']) counts[k] = wavg(k);
  const shadersNew = rows.reduce((s, r) => s + Math.max(0, r[col('shadersNew')] ?? 0), 0);
  const serverTick = wavg('serverTickAvg');
  // Hitches: the worst, and where they cluster (10 m cells).
  const hitches = (rec.hitches ?? []).filter((h) => !(staleFirst && h.t < 2 && h.dt > STALE_FIRST_MS));
  const dropped = (rec.hitches?.length ?? 0) - hitches.length;
  const cells = new Map();
  for (const h of hitches) {
    if (!h.pos) continue;
    const key = `${Math.round(h.pos[0] / 10) * 10},${Math.round(h.pos[2] / 10) * 10}`;
    const c = cells.get(key) ?? { at: key, hitches: 0, worst: 0, sum: 0 };
    c.hitches++;
    c.worst = Math.max(c.worst, h.dt);
    c.sum += h.dt;
    cells.set(key, c);
  }
  const worst = [...hitches].sort((a, b) => b.dt - a.dt).slice(0, worstN).map((h) => {
    const top = Object.entries(h.split ?? {})
      .filter(([k]) => !['charAnim', 'charSkin', 'charHands', 'renderCull'].includes(k))
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${v.toFixed(1)}`);
    // Round 4's recordings say what the main thread did over the frame: long tasks, and the browser's long frames
    // (blocked time, the longest scripts). Outside time with neither: the main thread waited (the GPU, the compositor).
    const main = h.main ? { longTasks: h.main.longTasks, blocked: h.main.frames?.reduce((t, f) => t + (f.blocking ?? 0), 0) ?? 0, scripts: h.main.frames?.flatMap((f) => f.scripts ?? []).slice(0, 3) } : undefined;
    return { t: h.t, dt: h.dt, outside: h.outside, pos: h.pos, top: top.join(', '), inView: h.inView, shadersNew: h.shadersNew, server: h.server, ...(main ? { main } : {}) };
  });
  return {
    file: rec.match?.map,
    app: rec.app,
    machine: `${rec.machine?.gpu ?? '?'}; ${rec.machine?.cores ?? '?'} cores`,
    settings: `${rec.settings?.graphics}, render scale ${rec.settings?.renderScale}, cap ${rec.settings?.frameCap ?? 'none'}${rec.settings?.perfOff?.length ? `, perfoff=${rec.settings.perfOff.join(',')}` : ''}`,
    match: `${rec.match?.map}, ${rec.match?.mode}, ${rec.match?.players} players (${rec.match?.match})`,
    seconds: rec.seconds,
    frames: rec.frames,
    fps: staleFirst ? rows.reduce((t, r) => t + r[col('frames')], 0) / Math.max(1, rows.length) : rec.frames / Math.max(1, rec.seconds),
    systems,
    counts,
    shadersNew,
    serverTick,
    // The memory readout (fix 3a, recordings from 2026-11-15 on): first and last second, and the most; the tab's toll.
    memory: col('heapMB') < 0 ? null : Object.fromEntries(['heapMB', 'gpuTextures', 'gpuTextureMB', 'meshesAlive', 'materials', 'geometries', 'domNodes', 'workers'].map((k) => { const i = col(k); const xs = rows.map((r) => r[i]).filter((x) => x >= 0); return [k, xs.length ? { first: xs[0], last: xs[xs.length - 1], most: Math.max(...xs) } : null]; })),
    outside: wavg('outsideMs'),
    tabSlowing: rec.memory?.tabSlowing?.told ?? null,
    staleFirst: !!staleFirst,
    // Recordings from 2026-12-15: seats, what was drawn to, each camera's draws and meshes, the snapshot backlog, the
    // unacknowledged inputs, the main thread's long tasks, the tab, and the pose check (null where not recorded).
    seats: rec.match?.seats ?? null,
    view: rec.view ?? null,
    cameras: col('drawsCam1') < 0 ? null : [1, 2, 3, 4].map((i) => ({ draws: wavg(`drawsCam${i}`), meshes: wavg(`meshesCam${i}`) })).filter((c) => c.draws !== null),
    snapshots: col('snapMerged') < 0 ? null : { merged: sum('snapMerged'), most: most('snapMost'), late: sum('snapLate'), mergeMs: sum('snapMergeMs') },
    pendingMax: col('pendingMax') < 0 ? null : most('pendingMax'),
    main: col('longTaskMs') < 0 ? null : { longTaskMs: sum('longTaskMs'), blockingMs: sum('blockingMs') },
    tab: col('hiddenMs') < 0 ? null : { hiddenMs: sum('hiddenMs'), visChanges: sum('visChanges'), focusChanges: sum('focusChanges') },
    // T01b/N11 (recordings from late 2026-12-15): the match's own people and bots (not avatars + 1), the team sizes, and
    // the match worker's messages: how many, their mean age and the oldest (ms from posting to handling).
    roster: rec.match?.roster ?? null,
    teamSizes: rec.match?.teamSizes ?? null,
    messages: col('msgs') < 0 ? null : ((n) => ({ n, ageAvg: n ? rows.reduce((t, r) => t + (r[col('msgs')] > 0 ? r[col('msgAgeAvg')] * r[col('msgs')] : 0), 0) / n : null, ageMax: most('msgAgeMax') }))(sum('msgs')),
    // Body readiness (recordings from 2026-12-19, GPT MASTER.md "Safari on Mac"): the most characters standing as a
    // capsule and on screen in any second, the oldest capsule, the seconds with one on screen, the most uploads waiting,
    // and the loading gate's warm-up against the start of play (null before).
    bodies: col('capsules') < 0 ? null : { capsulesMost: most('capsules'), inViewMost: most('capsulesInView'), oldestMs: most('capsuleOldestMs'), secondsInView: rows.filter((r) => r[col('capsulesInView')] > 0).length, uploadsWaitingMost: most('uploadsWaiting'), warmUp: rec.warmUp ?? null },
    // The graphics chip's own time (recordings from 2026-12-27, gpuTimes.ts; null before and where the browser has no timer):
    // the pictures timed whole, all and the late ones, each part, and the seconds timing rested beside the others.
    gpu: gpuOf(rec, rows, col),
    weaponSet: rec.match?.weaponSet ?? null,
    // The shader programs built while recording, named (shaderNames.ts); null in an older recording.
    shadersBuilt: Array.isArray(rec.shadersBuilt) ? { count: rec.shadersBuilt.length, byShader: Object.entries(rec.shadersBuilt.reduce((m, x) => ((m[`${x.shader} ${x.users[0] ?? '?'}`] = (m[`${x.shader} ${x.users[0] ?? '?'}`] ?? 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 8) } : null,
    poseReports: rec.poseReports ? rec.poseReports.map((r) => `${r.reason} ${r.forMs} ms (${r.state ?? '?'}${r.fromPool ? ', from the pool' : ''}${r.lod ? `, ${r.lod}` : ''}${r.awaitingPose ? ', awaiting its pose' : ''})`) : null,
    hitches: { count: rec.hitchCount - dropped, perMinute: ((rec.hitchCount - dropped) / Math.max(1, rec.seconds)) * 60, over100: hitches.filter((h) => h.dt > 100).length, over250: hitches.filter((h) => h.dt > 250).length, worst, places: [...cells.values()].sort((a, b) => b.sum - a.sum).slice(0, worstN) },
  };
}

/** The parts of a picture the recorder times on the graphics chip, in its row's names. */
const GPU_PARTS = [['Shadows', 'shadow maps'], ['Depth', 'depth picture'], ['Targets', 'half-size and helper pictures'], ['Main', 'the main picture'], ['Ao', 'ambient occlusion'], ['Bloom', 'bloom'], ['Air', 'fog and sun shafts'], ['Haze', 'heat haze'], ['Look', 'the final look']];

/** The chip's time beside the page's: of each picture timed whole, its length, the game's own work and the chip's. */
export function gpuOf(rec, rows, col) {
  if (!rec.gpu) return null;
  const mean = (v) => (v.length ? v.reduce((t, x) => t + x, 0) / v.length : null);
  const of = (v) => ({ n: v.length, dt: mean(v.map((p) => p[1])), work: mean(v.map((p) => p[2])), gpu: mean(v.map((p) => p[3])) });
  const part = (k) => mean(rows.map((r) => r[col(`gpu${k}Ms`)]).filter((x) => x >= 0));
  const rested = (on) => mean(rows.filter((r) => r[col('gpuRested')] === on).map((r) => r[col('frameAvg')]));
  return { all: of(rec.gpu.pictures), late: of(rec.gpu.pictures.filter((p) => p[1] > 40)), disjoint: rec.gpu.disjoint, parts: GPU_PARTS.map(([k, label]) => [label, part(k)]), frameTimed: rested(0), frameRested: rested(1) };
}

/** A comparison of High's passes (compareRun.ts) in words: what each part costs a picture, with how far off that may be. */
export function passLines(r) {
  const n = (x) => (x === null || x === undefined ? '–' : x.toFixed(1));
  // Told apart from nothing at 95 of 100: few turns need a larger multiple of the standard error (Student's t).
  const T = [0, 0, 12.7, 4.3, 3.2, 2.8, 2.6];
  const told = ([m, e], turns) => `${n(m)} ± ${n(e)}${m !== null && e !== null && Math.abs(m) < (T[turns] ?? 2.4) * e ? ' (not told apart from nothing)' : ''}`;
  return [
    `High's passes compared on ${r.match?.map}, ${r.match?.mode}, weapon set ${r.match?.weaponSet ?? '?'}; ${r.app}; ${r.machine?.gpu}; drawn at ${r.view?.renderSize?.join('×') ?? '?'}`,
    `  ${r.rounds} rounds of ${(r.turnMs / 1000).toFixed(1)} s turns${r.whole ? '' : ', stopped early'}${r.stoodStill ? '' : `; the player moved ${n(r.movedM)} m: the views differ`}${r.chipTimed ? '' : '; this browser can\'t time the chip'}`,
    `  an ordinary picture: ${n(r.ordinary.dt)} ms long, the game's own work ${n(r.ordinary.work)}, the graphics chip ${n(r.ordinary.gpu)}`,
    '  a picture without the part is shorter by (ms):',
    ...r.parts.map((p) => `    ${p.name.padEnd(26)} chip ${told(p.gpu, p.turns)}; own work ${told(p.work, p.turns)}; length ${told(p.dt, p.turns)}; ${p.turns} turns`),
  ];
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();

function main() {
const args = process.argv.slice(2);
  const files = args.filter((a) => !a.startsWith('--'));
  const asJson = args.includes('--json');
  const worstN = Number(args.find((a) => a.startsWith('--worst='))?.slice(8) ?? 8);
  if (!files.length || files.length > 2) {
    console.error('usage: node tools/perf/compare.mjs <recording.json> [after.json] [--json] [--worst=N]');
    process.exit(2);
  }
  const fmt = (x, d = 1) => (x === null || x === undefined ? '–' : x.toFixed(d));
  const delta = (a, b) => {
    if (a === null || b === null || a === undefined || b === undefined) return '';
    if (!a) return b ? ' (new)' : '';
    const p = ((b - a) / a) * 100;
    return ` (${p >= 0 ? '+' : ''}${p.toFixed(0)} %)`;
  };

  const read = files.map((p) => JSON.parse(readFileSync(p, 'utf8')));
  if (read.every((r) => r.format === 'tiletrigger-pass-compare')) {
    for (const r of read) console.log(asJson ? JSON.stringify(r, null, 2) : passLines(r).join('\n'));
    return;
  }
  const sums = read.map((r) => summarise(r, worstN));
  if (asJson) {
    console.log(JSON.stringify(sums.length === 1 ? sums[0] : { before: sums[0], after: sums[1] }, null, 2));
    return;
  }
  const [a, b] = sums;
  const head = (s, label) => console.log(`${label}${s.match}\n  ${s.app}; ${s.machine}; ${s.settings}\n  ${s.seconds.toFixed(0)} s, ${s.frames} frames, ${s.fps.toFixed(1)} fps`);
  head(a, b ? 'before: ' : '');
  if (b) head(b, 'after:  ');
  for (const [s, label] of b ? [[a, 'before'], [b, 'after']] : [[a, '']]) {
    const v = s.view;
    const bits = [
      s.staleFirst ? 'its first second left out (a stale first frame, recorded before 2026-12-15)' : '',
      s.seats !== null ? `${s.seats} seat${s.seats === 1 ? '' : 's'}` : '',
      v?.renderSize ? `drawn at ${v.renderSize.join('×')} (scaling ${v.scaling}${v.renderSizeAtEnd && v.renderSizeAtEnd.join() !== v.renderSize.join() ? `; ${v.renderSizeAtEnd.join('×')} at the end` : ''})` : '',
      v ? `GPU timer ${v.gpuTimer ? 'available' : 'not available'}` : '',
      s.cameras?.length ? `draws per camera ${s.cameras.map((c) => `${c.draws.toFixed(0)} (${c.meshes.toFixed(0)} meshes)`).join(' + ')} (the first with the shadow maps)` : '',
      s.snapshots ? `snapshots merged ${s.snapshots.merged} (most at once ${s.snapshots.most}, over a second behind ${s.snapshots.late}, ${s.snapshots.mergeMs.toFixed(1)} ms merging)` : '',
      s.pendingMax !== null ? `unacknowledged inputs at most ${s.pendingMax}` : '',
      s.main ? `long tasks ${s.main.longTaskMs.toFixed(0)} ms, long frames blocking ${s.main.blockingMs.toFixed(0)} ms` : '',
      s.roster ? `roster ${s.roster.humans} people + ${s.roster.bots} bots${s.teamSizes ? ` (teams ${s.teamSizes.join(' v ')})` : ''}` : '',
      s.messages?.n ? `worker messages ${s.messages.n}, mean age ${s.messages.ageAvg.toFixed(1)} ms, oldest ${s.messages.ageMax.toFixed(0)} ms` : '',
      s.tab ? `tab hidden ${s.tab.hiddenMs.toFixed(0)} ms, ${s.tab.visChanges} visibility and ${s.tab.focusChanges} focus changes` : '',
      s.poseReports ? `pose check: ${s.poseReports.length ? s.poseReports.join('; ') : 'nothing'}` : '',
      s.shadersBuilt ? `shaders built while recording: ${s.shadersBuilt.count}${s.shadersBuilt.count ? ` (${s.shadersBuilt.byShader.map(([k, n]) => `${k}${n > 1 ? ` ×${n}` : ''}`).join(', ')})` : ''}` : '',
      s.bodies ? `capsules: at most ${s.bodies.capsulesMost} standing, ${s.bodies.inViewMost} on screen, ${s.bodies.secondsInView} s with one on screen, the oldest ${(s.bodies.oldestMs / 1000).toFixed(1)} s; uploads waiting at most ${s.bodies.uploadsWaitingMost}${s.bodies.warmUp ? `; warm-up ${s.bodies.warmUp.beforePlay === null ? 'not finished' : s.bodies.warmUp.beforePlay ? 'finished before play' : `finished ${((s.bodies.warmUp.afterPlayMs ?? 0) / 1000).toFixed(1)} s into play`}` : ''}` : '',
    ].filter(Boolean);
    if (bits.length) console.log(`  ${label ? `${label}: ` : ''}${bits.join('; ')}`);
    if (s.weaponSet) console.log(`  weapon set ${s.weaponSet}`);
    if (s.gpu) {
      const row = (g) => `${g.n} pictures of ${fmt(g.dt, 1)} ms: the game's own work ${fmt(g.work, 1)}, the graphics chip ${fmt(g.gpu, 1)}`;
      console.log(`  the graphics chip: ${row(s.gpu.all)}; the late ones (over 40 ms) ${row(s.gpu.late)}; ${s.gpu.disjoint} readings disturbed`);
      console.log(`    its parts, ms: ${s.gpu.parts.filter(([, v]) => v !== null).map(([l, v]) => `${l} ${v.toFixed(1)}`).join(', ')}`);
      const together = s.gpu.parts.reduce((t, [, v]) => t + (v ?? 0), 0);
      if (s.gpu.all.gpu && together > 1.15 * s.gpu.all.gpu) console.log(`    together ${together.toFixed(0)} ms, more than the whole picture: on this chip the parts overlap, so they are no shares and no order of cost. Compare graphics passes (docs/PERF_TOOLS.md) says what each costs.`);
      console.log(`    a picture ${fmt(s.gpu.frameTimed, 1)} ms long in the seconds it was timed, ${fmt(s.gpu.frameRested, 1)} in those it wasn't`);
    }
  }
  console.log('');
  console.log(`${'ms a frame'.padEnd(40)}${b ? 'avg before → after'.padEnd(34) + 'p95 before → after' : 'avg      p95'}`);
  for (const [k, label] of SYSTEMS) {
    const x = a.systems[k];
    if (!b) console.log(`${label.padEnd(40)}${fmt(x.avg, 2).padEnd(9)}${fmt(x.p95, 2)}`);
    else {
      const y = b.systems[k];
      console.log(`${label.padEnd(40)}${`${fmt(x.avg, 2)} → ${fmt(y.avg, 2)}${delta(x.avg, y.avg)}`.padEnd(34)}${fmt(x.p95, 2)} → ${fmt(y.p95, 2)}${delta(x.p95, y.p95)}`);
    }
  }
  console.log('');
  console.log('per frame (avg)');
  for (const k of Object.keys(a.counts)) console.log(`  ${k.padEnd(14)}${b ? `${fmt(a.counts[k])} → ${fmt(b.counts[k])}${delta(a.counts[k], b.counts[k])}` : fmt(a.counts[k])}`);
  console.log(`  ${'shaders built in play'.padEnd(14)} ${b ? `${a.shadersNew} → ${b.shadersNew}` : a.shadersNew}`);
  for (const [s, label] of b ? [[a, 'before'], [b, 'after']] : [[a, '']]) {
    if (s.outside !== null) console.log(`  outside our script on late frames ${fmt(s.outside, 1)} ms a frame${s.tabSlowing ? ' (the match said the tab is slowing)' : ''}${label ? ` (${label})` : ''}`);
    if (s.memory) console.log(`  memory${label ? ` ${label}` : ''}: ${Object.entries(s.memory).filter(([, v]) => v).map(([k, v]) => `${k} ${v.first} → ${v.last} (most ${v.most})`).join(', ')}`);
  }
  if (a.serverTick !== null || b?.serverTick) console.log(`  server tick ms ${b ? `${fmt(a.serverTick, 2)} → ${fmt(b.serverTick, 2)}` : fmt(a.serverTick, 2)}`);
  for (const [s, label] of b ? [[a, 'before'], [b, 'after']] : [[a, '']]) {
    console.log('');
    const h = s.hitches;
    console.log(`hitches ${label}: ${h.count} over 50 ms (${h.perMinute.toFixed(1)} a minute), ${h.over100} over 100 ms, ${h.over250} over 250 ms`);
    for (const w of h.worst) console.log(`  ${w.dt.toFixed(0).padStart(5)} ms at ${w.t.toFixed(0)} s, ${w.pos ? `(${w.pos.join(', ')})` : '?'}: ${w.top}${w.outside > w.dt / 2 ? `; ${w.outside.toFixed(0)} ms outside the frame` : ''}; in view ${w.inView.characters} characters, ${w.inView.draws} draws, ${w.inView.casters} casters, ${w.inView.effects} effects, ${w.inView.ragdolls} ragdolls${w.shadersNew ? `; ${w.shadersNew} shaders built` : ''}${w.server ? `; server tick ${w.server.tickAvg} / ${w.server.tickMax} ms` : ''}${w.main ? `; main thread: long tasks ${w.main.longTasks} ms, frames blocked ${w.main.blocked} ms${w.main.scripts?.length ? ` (${w.main.scripts.join('; ')})` : ''}` : ''}`);
    if (h.places.length) console.log(`  places (10 m cells, by hitch time): ${h.places.map((c) => `${c.at} ×${c.hitches} (worst ${c.worst.toFixed(0)})`).join('; ')}`);
  }
}
