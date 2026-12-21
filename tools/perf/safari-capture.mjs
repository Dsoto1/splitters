#!/usr/bin/env node
// Reads a Safari capture and says where the frame goes (docs/perf/2026-12-20-safari-levers.md; the owner's checklist in
// docs/perf/2026-12-19-safari-capture.md). Four inputs, each optional:
//   --recording <file>  the game's perf recording (Shift+F9 ... the recorder's JSON: tiletrigger-perf-recording)
//   --trace <file>      the game's own frame trace (Chrome trace format, `tiletrigger` events)
//   --timelines <file>  Safari Web Inspector → Timelines → Export (JSON): what Safari itself does in a frame (script,
//                       style and layout, paint and composite, garbage collection), the part our trace can't see
//   --graphics <file>   Safari Web Inspector → Graphics → a WebGL canvas recording → Export (JSON): every WebGL call
//                       of the recorded frames, so draws ranked by program (material) and pass
// The draws are named from the programs' sources (Babylon writes `#define SHADER_NAME vertex:<name>` and the material's
// defines into each one) when the recording holds the compile calls, or from a marker the game can issue on demand,
// `getUniformLocation(program, "__tt:<kind>|<name>|<defines>")`, else they're grouped by program only. Output: a
// report on stdout; `--json <file>` writes the numbers too.
// Safari's two export formats are read from WebKit's Web Inspector shapes (TimelineRecording.exportData and
// Recording.toJSON) and tested here on synthetic files (`--self-test`) until a real export comes in: a field read
// wrongly shows up as a count of zero in the report, not as a wrong ranking.
import { readFileSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const round = (n, d = 1) => (Number.isFinite(n) ? Math.round(n * 10 ** d) / 10 ** d : null);
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);

// ---------------------------------------------------------------------------------------------------------------
// The game's perf recording: frame time, the busy split, time outside our code, draws, the governor.

export function readRecording(rec) {
  const f = rec.secondFields;
  const at = (k) => f.indexOf(k);
  const rows = rec.perSecond.filter((r) => r[at('frames')] > 0);
  const w = (k) => {
    const i = at(k);
    if (i < 0) return null;
    let s = 0;
    let n = 0;
    for (const r of rows) if (r[i] >= 0) (s += r[i] * r[at('frames')]), (n += r[at('frames')]);
    return n ? s / n : null;
  };
  const plain = (k) => {
    const i = at(k);
    return i < 0 ? null : mean(rows.map((r) => r[i]).filter((x) => x >= 0));
  };
  const parts = ['characters', 'effects', 'ragdolls', 'flames', 'hud', 'net', 'game', 'renderScene', 'renderCull', 'renderShadow', 'renderPost'];
  const split = Object.fromEntries(parts.map((p) => [p, round(w(`${p}Avg`), 2)]));
  const frameMs = w('frameAvg');
  return {
    map: rec.match?.map ?? null,
    browser: rec.machine?.browser ?? null,
    graphics: rec.settings?.graphics ?? null,
    // The uniform path the engine drew with (SAF-UBO): 'unknown' for a capture recorded before the field (2026-12-21).
    uniformBuffers: rec.settings?.uniformBuffers === true ? 'on' : rec.settings?.uniformBuffers === false ? 'off' : 'unknown',
    renderSize: rec.view?.renderSize ?? null,
    scaling: rec.view?.scaling ?? null,
    samples: rec.view?.samples?.chosen ?? null,
    seconds: rec.seconds,
    fps: round(1000 / frameMs, 1),
    frameMs: round(frameMs, 1),
    split,
    // (renderScene includes the culling, renderCull: shown, not added.)
    busyMs: round(Object.entries(split).reduce((s, [k, x]) => s + (k === 'renderCull' ? 0 : (x ?? 0)), 0), 1),
    outsideMs: round(plain('outsideMs'), 1),
    draws: round(plain('draws'), 0),
    meshes: round(plain('meshes'), 0),
    casters: round(plain('casters'), 0),
    governLevel: round(plain('governLevel'), 2),
    gpuTextureMB: round(plain('gpuTextureMB'), 0),
  };
}

// ---------------------------------------------------------------------------------------------------------------
// The game's own trace: time per named phase, per frame.

export function readTrace(trace) {
  const ev = (trace.traceEvents ?? trace).filter((e) => e.ph === 'X' && e.cat === 'tiletrigger');
  const frames = ev.filter((e) => e.name === 'frame').length || 1;
  const by = new Map();
  for (const e of ev) by.set(e.name, (by.get(e.name) ?? 0) + (e.dur ?? 0));
  // (Durations are in microseconds, as Chrome's trace format has them.)
  return { frames, perFrameMs: Object.fromEntries([...by].sort((a, b) => b[1] - a[1]).map(([k, us]) => [k, round(us / 1000 / frames, 2)])) };
}

// ---------------------------------------------------------------------------------------------------------------
// Safari Timelines export: { version, recording: { records: [...] } }. Records carry `type`
// ("timeline-record-type-script", "-layout", "-rendering-frame", "-cpu", ...), `eventType` for script and layout
// records, and `startTime`/`endTime` in seconds.

const SHORT = (t) => String(t ?? '').replace(/^timeline-record-type-/, '');

export function readTimelines(tl) {
  const records = tl.recording?.records ?? tl.records ?? [];
  const dur = (r) => (Number.isFinite(r.endTime) && Number.isFinite(r.startTime) ? (r.endTime - r.startTime) * 1000 : 0);
  const frames = records.filter((r) => SHORT(r.type) === 'rendering-frame').sort((a, b) => a.startTime - b.startTime);
  const span = frames.length ? (frames.at(-1).endTime - frames[0].startTime) * 1000 : 0;
  const byKind = new Map();
  for (const r of records) {
    const t = SHORT(r.type);
    if (t !== 'script' && t !== 'layout') continue;
    const key = `${t}:${r.eventType ?? '?'}`;
    const k = byKind.get(key) ?? { ms: 0, n: 0 };
    k.ms += dur(r);
    k.n++;
    byKind.set(key, k);
  }
  const perFrame = (ms) => round(frames.length ? ms / frames.length : NaN, 2);
  const sum = (re) => [...byKind].filter(([k]) => re.test(k)).reduce((s, [, v]) => s + v.ms, 0);
  const frameMs = frames.map(dur);
  const script = sum(/^script:/) - sum(/^script:garbage-collected$/);
  const gc = sum(/^script:garbage-collected$/);
  const style = sum(/^layout:(invalidate-styles|recalculate-styles|force-layout|layout|invalidate-layout)$/);
  const paint = sum(/^layout:(paint|composite|render-layer-tree|composite-layer|display)/);
  const cpu = records.filter((r) => SHORT(r.type) === 'cpu');
  return {
    frames: frames.length,
    fps: round(span ? (frames.length * 1000) / span : NaN, 1),
    frameMs: round(mean(frameMs), 1),
    frameP95Ms: round(frameMs.sort((a, b) => a - b)[Math.floor(frameMs.length * 0.95)] ?? NaN, 1),
    perFrameMs: { script: perFrame(script), gc: perFrame(gc), styleLayout: perFrame(style), paintComposite: perFrame(paint) },
    kinds: Object.fromEntries([...byKind].sort((a, b) => b[1].ms - a[1].ms).map(([k, v]) => [k, { perFrameMs: perFrame(v.ms), count: v.n }])),
    cpuUsage: cpu.length ? round(mean(cpu.map((r) => r.usage ?? 0)), 1) : null,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Safari Graphics (canvas) recording: { version, type: "canvas-webgl"/"canvas-webgl2", initialState, frames:
// [{ actions: [[nameIndex, params, swizzleTypes, trace, snapshot], ...], duration }], data: [...] }. A name is
// `data[nameIndex]`; a string parameter is an index into `data`; a WebGL object parameter is a value standing for
// that object (we use it only as an identity).

const DRAWS = new Set(['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements', 'drawElementsInstancedANGLE', 'drawArraysInstancedANGLE']);
const STRING_SWIZZLE = 3;

/** A shader's name and defines from its source (Babylon's `#define SHADER_NAME …` and its `#define` lines). */
export function shaderInfo(source) {
  const name = /#define SHADER_NAME (?:vertex|fragment):(\S+)/.exec(source)?.[1] ?? null;
  // (A define set to 0 is off: Babylon writes `#define NUM_BONE_INFLUENCERS 0` into unskinned programs.)
  const defines = [...source.matchAll(/^#define (\w+)(?:[ \t]+(\S+))?/gm)].filter((m) => m[2] !== '0').map((m) => m[1]).filter((d) => d !== 'SHADER_NAME');
  return { name, defines };
}

/** What a program draws, from its name and defines. */
export function kindOf(name, defines) {
  const n = (name ?? '').toLowerCase();
  const d = new Set(defines);
  if (/shadowmap|depth|shadow/.test(n)) return 'shadows and depth';
  // (Our effects: the Godot packs' `gv_…` materials, the muzzle star `ttFlash`, the prop flames `patchFire`.)
  if (/^gv_|particle|sprite|gpuparticle|flare|trail|vfx|godot|muzzle|ttflash|flame|patchfire|fire|smoke|spark/.test(n)) return 'effects';
  if (/postprocess|fxaa|imageprocessing|tonemap|bloom|blur|pass|ssao|sharpen|kernel|chromatic|grain|volumetric|shaft|copy|highlight|merge/.test(n)) return 'post and passes';
  if (d.has('NUM_BONE_INFLUENCERS') || d.has('BONES_VELOCITY_ENABLED') || [...d].some((x) => /^BONE|SKINNING/.test(x))) return 'characters (skinned)';
  if (/grass|foliage|tree|leaf|env/.test(n)) return 'plants';
  if (/sky|cloud|atmos/.test(n)) return 'sky';
  if (/glass|water/.test(n)) return 'glass and water';
  if (/gui|hud|text|line|color/.test(n)) return 'lines and overlays';
  if (d.has('INSTANCES') || d.has('THIN_INSTANCES')) return 'instanced level and props';
  return 'level, props and other';
}

export function readGraphics(rec) {
  const data = rec.data ?? [];
  const str = (p, s) => (typeof p === 'string' ? p : s === STRING_SWIZZLE && typeof p === 'number' && typeof data[p] === 'string' ? data[p] : typeof p === 'number' && typeof data[p] === 'string' ? data[p] : null);
  const id = (p) => JSON.stringify(p);
  const shaders = new Map(); // shader id → info
  const programs = new Map(); // program id → { name, defines, kind }
  const attached = new Map(); // program id → shader ids
  const perFrame = [];
  let program = null;
  let fb = 'screen';
  for (const frame of rec.frames ?? []) {
    const count = { draws: 0, byProgram: new Map(), byPass: new Map() };
    for (const a of frame.actions ?? []) {
      const [nameIdx, params = [], swizzles = []] = a;
      const name = typeof nameIdx === 'number' ? data[nameIdx] : nameIdx;
      if (name === 'shaderSource') {
        const src = str(params[1], swizzles[1]);
        if (src) shaders.set(id(params[0]), shaderInfo(src));
      } else if (name === 'attachShader') {
        const list = attached.get(id(params[0])) ?? [];
        list.push(id(params[1]));
        attached.set(id(params[0]), list);
      } else if (name === 'linkProgram') {
        const infos = (attached.get(id(params[0])) ?? []).map((s) => shaders.get(s)).filter(Boolean);
        if (infos.length) {
          const nameOf = infos.find((i) => i.name)?.name ?? null;
          const defines = [...new Set(infos.flatMap((i) => i.defines))];
          programs.set(id(params[0]), { name: nameOf, defines, kind: kindOf(nameOf, defines) });
        }
      } else if (name === 'getUniformLocation') {
        // The game's marker: `__tt:<kind>|<name>|<defines>`.
        const s = str(params[1], swizzles[1]);
        if (s?.startsWith('__tt:')) {
          const [kind, pname, defs = ''] = s.slice(5).split('|');
          const defines = defs ? defs.split(',') : [];
          programs.set(id(params[0]), { name: pname || null, defines, kind: kind || kindOf(pname, defines) });
        }
      } else if (name === 'useProgram') {
        program = id(params[0]);
      } else if (name === 'bindFramebuffer') {
        // (null, or a value standing for the default framebuffer: the screen; any other: an offscreen pass.)
        fb = params[1] === null || params[1] === undefined || params[1] === 0 ? 'screen' : `target ${id(params[1])}`;
      } else if (DRAWS.has(name)) {
        count.draws++;
        const instanced = /Instanced/.test(name);
        const n = name.startsWith('drawElements') || name === 'drawRangeElements' ? params[name === 'drawRangeElements' ? 3 : 1] : params[2];
        const inst = instanced ? params[name.startsWith('drawElements') ? 4 : 3] : 1;
        const p = count.byProgram.get(program) ?? { draws: 0, vertices: 0, instances: 0 };
        p.draws++;
        p.vertices += Number(n) || 0;
        p.instances += Number(inst) || 1;
        count.byProgram.set(program, p);
        count.byPass.set(fb, (count.byPass.get(fb) ?? 0) + 1);
      }
    }
    perFrame.push({ ...count, ms: frame.duration ?? null });
  }
  // Mean per recorded frame.
  const n = perFrame.length || 1;
  const progTotals = new Map();
  for (const f of perFrame)
    for (const [k, v] of f.byProgram) {
      const t = progTotals.get(k) ?? { draws: 0, vertices: 0, instances: 0 };
      t.draws += v.draws;
      t.vertices += v.vertices;
      t.instances += v.instances;
      progTotals.set(k, t);
    }
  const label = (k) => programs.get(k) ?? { name: null, defines: [], kind: 'unnamed program' };
  const byProgram = [...progTotals]
    .map(([k, v]) => ({ program: k, ...label(k), draws: round(v.draws / n, 1), vertices: round(v.vertices / n, 0), instances: round(v.instances / n, 0) }))
    .sort((a, b) => b.draws - a.draws);
  const byKind = new Map();
  for (const p of byProgram) {
    const k = byKind.get(p.kind) ?? { draws: 0, vertices: 0, programs: 0 };
    k.draws += p.draws;
    k.vertices += p.vertices;
    k.programs++;
    byKind.set(p.kind, k);
  }
  const passes = new Map();
  for (const f of perFrame) for (const [k, v] of f.byPass) passes.set(k, (passes.get(k) ?? 0) + v);
  return {
    type: rec.type ?? null,
    frames: perFrame.length,
    drawsPerFrame: round(mean(perFrame.map((f) => f.draws)), 1),
    frameMs: round(mean(perFrame.map((f) => f.ms).filter((x) => x !== null)), 2),
    named: byProgram.filter((p) => p.name).length,
    programs: byProgram.length,
    byKind: Object.fromEntries([...byKind].sort((a, b) => b[1].draws - a[1].draws).map(([k, v]) => [k, { draws: round(v.draws, 1), vertices: round(v.vertices, 0), programs: v.programs }])),
    byPass: Object.fromEntries([...passes].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, round(v / n, 1)])),
    topPrograms: byProgram.slice(0, 25).map(({ program, ...p }) => ({ ...p, defines: p.defines.filter((d) => /BONE|INSTANCES|SHADOW|ALPHA|NORMAL|LIGHT\d|CLUSTER|MORPH|VERTEXCOLOR|FOG|PBR|LOD/.test(d)).slice(0, 8) })),
  };
}

// ---------------------------------------------------------------------------------------------------------------

function report(out) {
  const lines = [];
  const r = out.recording;
  if (r) {
    lines.push(`Recording: ${r.map}, ${r.graphics}, ${r.renderSize?.join('×')} (scale ${r.scaling}, ${r.samples}× MSAA), uniform buffers ${r.uniformBuffers}, ${r.seconds} s`);
    lines.push(`  ${r.fps} FPS, frame ${r.frameMs} ms = busy ${r.busyMs} + outside our code ${r.outsideMs}; draws ${r.draws}, meshes ${r.meshes}, casters ${r.casters}; governor ${r.governLevel}; textures ~${r.gpuTextureMB} MB`);
    lines.push(`  busy: ${Object.entries(r.split).filter(([k]) => k !== 'renderCull').sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}${k === 'renderScene' ? ` (of which culling ${r.split.renderCull})` : ''}`).join(', ')}`);
  }
  if (out.trace) lines.push(`Game trace (${out.trace.frames} frames), ms a frame: ${Object.entries(out.trace.perFrameMs).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  const t = out.timelines;
  if (t) {
    lines.push(`Safari Timelines: ${t.frames} frames, ${t.fps} FPS, frame ${t.frameMs} ms (p95 ${t.frameP95Ms}); CPU ${t.cpuUsage ?? '?'} %`);
    lines.push(`  a frame: script ${t.perFrameMs.script}, GC ${t.perFrameMs.gc}, style and layout ${t.perFrameMs.styleLayout}, paint and composite ${t.perFrameMs.paintComposite} ms`);
    lines.push(`  by kind: ${Object.entries(t.kinds).slice(0, 10).map(([k, v]) => `${k} ${v.perFrameMs}`).join(', ')}`);
  }
  const g = out.graphics;
  if (g) {
    lines.push(`Safari Graphics (${g.type}): ${g.frames} frames, ${g.drawsPerFrame} draws a frame; ${g.named} of ${g.programs} programs named`);
    lines.push(`  by kind: ${Object.entries(g.byKind).map(([k, v]) => `${k} ${v.draws} (${v.programs} programs)`).join(', ')}`);
    lines.push(`  by pass: ${Object.entries(g.byPass).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    lines.push('  top programs (draws a frame, vertices, kind, name, key defines):');
    for (const p of g.topPrograms) lines.push(`    ${String(p.draws).padStart(6)} ${String(p.vertices).padStart(9)}  ${p.kind} · ${p.name ?? '?'} ${p.defines.join(' ')}`);
  }
  if (r && t) lines.push(`Outside our code (${r.outsideMs} ms by the recorder) against Safari's own: GC ${t.perFrameMs.gc}, style and layout ${t.perFrameMs.styleLayout}, paint and composite ${t.perFrameMs.paintComposite} ms a frame (the rest: the GPU wait and the compositor, which Timelines doesn't time)`);
  return lines.join('\n');
}

// ---------------------------------------------------------------------------------------------------------------

function selfTest() {
  const fail = [];
  const eq = (a, b, what) => JSON.stringify(a) !== JSON.stringify(b) && fail.push(`${what}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
  // Recording: two seconds, 10 and 30 frames.
  const rec = {
    secondFields: ['t', 'frames', 'frameAvg', 'renderSceneAvg', 'charactersAvg', 'outsideMs', 'draws', 'governLevel'],
    perSecond: [
      [1, 10, 100, 40, 20, 30, 500, 1],
      [2, 30, 50, 20, 10, 10, 300, 0.5],
    ],
    match: { map: 'X' },
    seconds: 2,
  };
  const r = readRecording(rec);
  eq(r.frameMs, 62.5, 'recording frame (frame-weighted)');
  eq(r.split.renderScene, 25, 'recording renderScene');
  eq(r.busyMs, 37.5, 'recording busy (renderScene + characters)');
  eq(r.outsideMs, 20, 'recording outside (per second)');
  eq(r.draws, 400, 'recording draws');
  // Trace: two frames.
  const tr = readTrace({ traceEvents: [
    { ph: 'X', cat: 'tiletrigger', name: 'frame', dur: 50000 },
    { ph: 'X', cat: 'tiletrigger', name: 'frame', dur: 50000 },
    { ph: 'X', cat: 'tiletrigger', name: 'render', dur: 30000 },
    { ph: 'X', cat: 'tiletrigger', name: 'render', dur: 10000 },
  ] });
  eq(tr.perFrameMs.render, 20, 'trace render a frame');
  // Timelines: two frames of 50 ms, script, GC, layout, paint.
  const tl = readTimelines({ version: 1, recording: { records: [
    { type: 'timeline-record-type-rendering-frame', startTime: 0, endTime: 0.05 },
    { type: 'timeline-record-type-rendering-frame', startTime: 0.05, endTime: 0.1 },
    { type: 'timeline-record-type-script', eventType: 'animation-frame-fired', startTime: 0, endTime: 0.03 },
    { type: 'timeline-record-type-script', eventType: 'animation-frame-fired', startTime: 0.05, endTime: 0.08 },
    { type: 'timeline-record-type-script', eventType: 'garbage-collected', startTime: 0.03, endTime: 0.034 },
    { type: 'timeline-record-type-layout', eventType: 'recalculate-styles', startTime: 0.034, endTime: 0.036 },
    { type: 'timeline-record-type-layout', eventType: 'paint', startTime: 0.036, endTime: 0.04 },
    { type: 'timeline-record-type-layout', eventType: 'composite', startTime: 0.086, endTime: 0.09 },
    { type: 'timeline-record-type-cpu', timestamp: 0.05, usage: 120 },
  ] } });
  eq(tl.frames, 2, 'timelines frames');
  eq(tl.fps, 20, 'timelines FPS');
  eq(tl.perFrameMs, { script: 30, gc: 2, styleLayout: 1, paintComposite: 4 }, 'timelines a frame');
  eq(tl.cpuUsage, 120, 'timelines CPU');
  // Graphics: shaders compiled in the frame for one program, a marker for another, one unnamed; a shadow pass.
  const vs = '#version 300 es\n#define SHADER_NAME vertex:pbr\n#define NUM_BONE_INFLUENCERS 4\n#define NORMAL\nvoid main(){}';
  const fs = '#version 300 es\n#define SHADER_NAME fragment:pbr\n#define ALPHATEST\nvoid main(){}';
  const data = ['shaderSource', 'attachShader', 'linkProgram', 'useProgram', 'drawElements', 'bindFramebuffer', 'getUniformLocation', 'drawElementsInstanced', vs, fs, '__tt:|default|INSTANCES,NORMAL'];
  const A = (name, params, swizzles = []) => [data.indexOf(name), params, swizzles];
  const g = readGraphics({ type: 'canvas-webgl2', data, frames: [{ duration: 40, actions: [
    A('shaderSource', [100, 8], [16, 3]),
    A('shaderSource', [101, 9], [16, 3]),
    A('attachShader', [200, 100], [17, 16]),
    A('attachShader', [200, 101], [17, 16]),
    A('linkProgram', [200], [17]),
    A('getUniformLocation', [201, 10], [17, 3]),
    A('bindFramebuffer', [36160, 300], [1, 13]),
    A('useProgram', [202], [17]),
    A('drawElements', [4, 600, 5123, 0]),
    A('bindFramebuffer', [36160, null], [1, 13]),
    A('useProgram', [200], [17]),
    A('drawElements', [4, 3000, 5123, 0]),
    A('drawElements', [4, 3000, 5123, 0]),
    A('useProgram', [201], [17]),
    A('drawElementsInstanced', [4, 36, 5123, 0, 50]),
  ] }] });
  eq(g.drawsPerFrame, 4, 'graphics draws');
  eq(g.named, 2, 'graphics named programs');
  eq(g.byKind['characters (skinned)'], { draws: 2, vertices: 6000, programs: 1 }, 'graphics skinned kind');
  eq(g.byKind['instanced level and props']?.draws, 1, 'graphics marker kind');
  eq(g.byKind['unnamed program']?.draws, 1, 'graphics unnamed');
  eq(g.byPass, { screen: 3, 'target 300': 1 }, 'graphics passes');
  eq(g.topPrograms[0].name, 'pbr', 'graphics top program');
  eq(kindOf('shadowMap', []), 'shadows and depth', 'kind: shadow');
  eq(kindOf('gv_glow+gv_glow', ['INSTANCES']), 'effects', 'kind: a Godot pack effect, instanced');
  eq(kindOf('patchFire+patchFire', ['INSTANCES']), 'effects', 'kind: prop flames');
  eq(kindOf('default', ['INSTANCES']), 'instanced level and props', 'kind: instanced');
  eq(shaderInfo('#define SHADER_NAME vertex:fire\n#define NUM_BONE_INFLUENCERS 0\n#define INSTANCES\n').defines, ['INSTANCES'], 'a define set to 0 is off');
  if (fail.length) {
    console.error(`self-test: ${fail.length} failed\n  ${fail.join('\n  ')}`);
    process.exit(1);
  }
  console.log('self-test: passed (recording, trace, Timelines, Graphics on synthetic files)');
}

if (args.includes('--self-test')) selfTest();
else if (import.meta.url === `file://${process.argv[1]}`) {
  const out = {};
  if (opt('recording')) out.recording = readRecording(read(opt('recording')));
  if (opt('trace')) out.trace = readTrace(read(opt('trace')));
  if (opt('timelines')) out.timelines = readTimelines(read(opt('timelines')));
  if (opt('graphics')) out.graphics = readGraphics(read(opt('graphics')));
  if (!Object.keys(out).length) {
    console.error('usage: node tools/perf/safari-capture.mjs [--recording r.json] [--trace t.json] [--timelines tl.json] [--graphics g.json] [--json out.json] | --self-test');
    process.exit(2);
  }
  console.log(report(out));
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(out, null, 1));
}
