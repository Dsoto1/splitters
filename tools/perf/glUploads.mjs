// Texture uploads and shader builds, counted in the page by who they were for (docs/perf/2026-12-10-char-warmup.md):
// an init script wraps WebGL's upload and shader calls, and every upload is put down to the texture it went to (the
// texture bound at the time, named from the engine's own list a few times a second: a character's file, its sharp
// copy, the character atlas, gear, anything else). Shaders count as a body's when their source is skinned.
//
// Used by tools/perf/match-profile.mjs (PROF_STEPS=…,uploads). Counts don't depend on SwiftShader; the times do.

/** The init script (runs before the page's own code). */
export function glUploadsInit() {
  const g = (self.__gl = { ev: [], frame: 0, labels: new WeakMap(), on: true });
  const loop = () => {
    g.frame++;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  const srcOf = new WeakMap();
  const shadersOf = new WeakMap();
  const wrapProto = (P) => {
    if (!P) return;
    const unit = new WeakMap();
    const bound = new WeakMap();
    const wrap = (name, fn) => {
      const orig = P.prototype[name];
      if (!orig) return;
      P.prototype[name] = function (...a) {
        return fn.call(this, orig, a);
      };
    };
    wrap('activeTexture', function (orig, a) {
      unit.set(this, a[0]);
      return orig.apply(this, a);
    });
    wrap('bindTexture', function (orig, a) {
      let m = bound.get(this);
      if (!m) bound.set(this, (m = new Map()));
      m.set(`${unit.get(this) ?? 0}|${a[0]}`, a[1]);
      return orig.apply(this, a);
    });
    const upload = (kind) =>
      function (orig, a) {
        const t0 = performance.now();
        const r = orig.apply(this, a);
        if (g.on) {
          const tex = bound.get(this)?.get(`${unit.get(this) ?? 0}|${a[0]}`) ?? null;
          // (Width and height where the call has them: texImage2D's 9-argument form and the compressed ones.)
          const w = typeof a[3] === 'number' ? a[3] : 0;
          const h = typeof a[4] === 'number' ? a[4] : 0;
          g.ev.push({ t: t0, f: g.frame, k: kind, ms: performance.now() - t0, tex, level: typeof a[1] === 'number' ? a[1] : 0, w, h });
        }
        return r;
      };
    wrap('texImage2D', upload('tex'));
    wrap('texSubImage2D', upload('sub'));
    wrap('compressedTexImage2D', upload('ctex'));
    wrap('compressedTexSubImage2D', upload('csub'));
    wrap('texImage3D', upload('tex3'));
    wrap('generateMipmap', upload('mip'));
    wrap('shaderSource', function (orig, a) {
      srcOf.set(a[0], a[1]);
      return orig.apply(this, a);
    });
    wrap('attachShader', function (orig, a) {
      let l = shadersOf.get(a[0]);
      if (!l) shadersOf.set(a[0], (l = []));
      l.push(a[1]);
      return orig.apply(this, a);
    });
    const skinned = (src) => /#define NUM_BONE_INFLUENCERS [1-8]|#define BONETEXTURE/.test(src ?? "");
    wrap('compileShader', function (orig, a) {
      const t0 = performance.now();
      const r = orig.apply(this, a);
      if (g.on) g.ev.push({ t: t0, f: g.frame, k: 'compile', ms: performance.now() - t0, body: skinned(srcOf.get(a[0])) });
      return r;
    });
    wrap('linkProgram', function (orig, a) {
      const t0 = performance.now();
      const r = orig.apply(this, a);
      const srcs = (shadersOf.get(a[0]) ?? []).map((s) => srcOf.get(s) ?? '');
      const body = srcs.some((x) => skinned(x));
      // (A body's program: its defines, to tell which variant it is.)
      const defines = body ? [...new Set(srcs.flatMap((x) => x.match(/^#define [A-Z_0-9]+( [^\n]{0,12})?/gm) ?? []))].map((d) => d.slice(8)).sort().join(' ') : undefined;
      if (g.on) g.ev.push({ t: t0, f: g.frame, k: 'link', ms: performance.now() - t0, body, defines });
      return r;
    });
    // With parallel compiling, the wait for a program is in the first status read.
    for (const name of ['getProgramParameter', 'getShaderParameter'])
      wrap(name, function (orig, a) {
        const t0 = performance.now();
        const r = orig.apply(this, a);
        const ms = performance.now() - t0;
        if (g.on && ms > 0.2) g.ev.push({ t: t0, f: g.frame, k: 'wait', ms });
        return r;
      });
  };
  wrapProto(self.WebGL2RenderingContext);
  wrapProto(self.WebGLRenderingContext);
  // Names for the textures on the card, from the engine's own list (a sharp copy lingers 15 s: named before it goes).
  setInterval(() => {
    const scene = self.__cs?.view?.scene;
    const engine = scene?.getEngine?.();
    if (!engine?.getLoadedTexturesCache) return;
    const wrappers = new Map();
    for (const t of scene.textures ?? []) if (t._texture) wrappers.set(t._texture, t.name);
    for (const it of engine.getLoadedTexturesCache()) {
      const gl = it._hardwareTexture?.underlyingResource;
      if (!gl || g.labels.has(gl)) continue;
      g.labels.set(gl, `${it.url || wrappers.get(it) || it.name || ''}`.replace(/\?[^#]*/, '') || '(unnamed)');
    }
  }, 200);
}

/** Who an upload was for, from its texture's name. */
export function uploadOwner(label) {
  if (!label) return 'unknown';
  if (/characterAtlas/.test(label)) return 'character atlas';
  if (/\/characters\//.test(label)) return /#sharp/.test(label) ? 'character 2048' : 'character';
  if (/\/gear\//.test(label)) return 'gear';
  if (/\/models\//.test(label)) return 'models';
  if (/\/props\//.test(label)) return 'props';
  return 'other';
}

/**
 * Summarise the page's events between t0 and t1 (performance.now()): per second, by owner, and the frames that took
 * the most of it. `seconds` for the rates.
 */
export function summarise(events, t0, t1) {
  const seconds = Math.max(0.001, (t1 - t0) / 1000);
  const inWin = events.filter((e) => e.t >= t0 && e.t < t1);
  const by = {};
  const add = (key, ms) => {
    const b = (by[key] ??= { n: 0, ms: 0 });
    b.n++;
    b.ms += ms;
  };
  const frames = new Map();
  for (const e of inWin) {
    const owner = e.owner ?? 'unknown';
    if (e.k === 'compile' || e.k === 'link') add(`${e.k}${e.body ? ' (body)' : ''}`, e.ms);
    else if (e.k === 'wait') add('shader wait', e.ms);
    else if (e.level === 0 || e.k === 'mip') add(`${e.k} ${owner}`, e.ms);
    else add(`${e.k} ${owner} (levels)`, e.ms);
    const f = frames.get(e.f) ?? { f: e.f, ms: 0, uploads: 0, shaders: 0, owners: new Set() };
    f.ms += e.ms;
    if (e.k === 'compile' || e.k === 'link') f.shaders++;
    else if (e.k !== 'wait') f.uploads++;
    if (e.owner) f.owners.add(e.owner);
    frames.set(e.f, f);
  }
  const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
  const rows = Object.fromEntries(
    Object.entries(by)
      .sort((a, b) => b[1].ms - a[1].ms)
      .map(([k, v]) => [k, { n: v.n, perS: round(v.n / seconds), ms: round(v.ms, 1), msPerS: round(v.ms / seconds) }]),
  );
  const charUploads = inWin.filter((e) => e.owner && /^character/.test(e.owner) && e.k !== 'compile' && e.k !== 'link' && e.k !== 'wait');
  const bodyShaders = inWin.filter((e) => (e.k === 'compile' || e.k === 'link') && e.body);
  const worst = [...frames.values()].sort((a, b) => b.ms - a.ms).slice(0, 5).map((f) => ({ frame: f.f, ms: round(f.ms, 1), uploads: f.uploads, shaders: f.shaders, owners: [...f.owners].join(', ') }));
  // Frames with a character upload or a body's shader build in them.
  const charFrames = new Set([...charUploads, ...bodyShaders].map((e) => e.f));
  // The textures uploaded to most (by name, numbers folded), and their ms.
  const named = new Map();
  for (const e of inWin) {
    if (e.k === 'compile' || e.k === 'link' || e.k === 'wait') continue;
    const k = `${e.k} ${(e.label ?? '(unnamed)').replace(/^data:/, '').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '<id>').replace(/[0-9]+/g, '#').slice(-70)}`;
    const v = named.get(k) ?? { n: 0, ms: 0 };
    v.n++;
    v.ms += e.ms;
    named.set(k, v);
  }
  // Every model's map (a character's, a gun's, gear, props; their top level): how many, the frames with two or more,
  // and the worst frame's upload time (docs/perf/2026-12-10-char-warmup.md, "Step 2").
  const isMap = (e) => e.owner && e.owner !== 'unknown' && e.owner !== 'other' && e.owner !== 'character atlas';
  const mapUploads = inWin.filter((e) => isMap(e) && e.level === 0 && ['tex', 'ctex', 'csub', 'sub'].includes(e.k));
  const perFrame = new Map();
  for (const e of mapUploads) perFrame.set(e.f, (perFrame.get(e.f) ?? 0) + 1);
  // The maps' own time in each frame (every level and the mipmaps), not the frame's shader builds.
  const mapMs = new Map();
  for (const e of inWin) if (isMap(e) && e.k !== 'compile' && e.k !== 'link' && e.k !== 'wait') mapMs.set(e.f, (mapMs.get(e.f) ?? 0) + e.ms);
  const msList = [...mapMs.values()].sort((a, b) => b - a);
  return {
    seconds: round(seconds, 1),
    mapUploads: { n: mapUploads.length, guns: mapUploads.filter((e) => e.owner === 'models').length, framesWith2: [...perFrame.values()].filter((n) => n >= 2).length, mostInFrame: Math.max(0, ...perFrame.values()), worstMs: round(msList[0] ?? 0, 1), top5Ms: msList.slice(0, 5).map((x) => round(x, 1)), framesOver16Ms: msList.filter((x) => x > 16).length },
    textures: [...named].sort((a, b) => b[1].ms - a[1].ms).slice(0, 12).map(([k, v]) => `${k}: ${v.n} (${round(v.n / seconds)}/s), ${round(v.ms, 1)} ms`),
    characterUploads: { n: charUploads.length, perS: round(charUploads.length / seconds), ms: round(charUploads.reduce((a, e) => a + e.ms, 0), 1), levels0: charUploads.filter((e) => e.level === 0).length },
    bodyShaders: { n: bodyShaders.length, perS: round(bodyShaders.length / seconds), ms: round(bodyShaders.reduce((a, e) => a + e.ms, 0), 1) },
    framesWithCharacterWork: charFrames.size,
    worstCharacterFrameMs: round(Math.max(0, ...[...charFrames].map((f) => frames.get(f)?.ms ?? 0)), 1),
    all: rows,
    worst,
  };
}

/** The page's events since its load, each with its owner (read at the end: labels were taken while the textures lived). */
export async function readEvents(page) {
  return page.evaluate(() => {
    const g = self.__gl;
    if (!g) return [];
    return g.ev.map((e) => {
      const label = e.tex ? g.labels.get(e.tex) : undefined;
      return { t: e.t, f: e.f, k: e.k, ms: e.ms, level: e.level ?? 0, w: e.w, h: e.h, body: e.body, defines: e.defines, label: label ?? null };
    });
  });
}
