// R03-SUSTAIN (owner, 2026-12-21; proto/r03-sustain only, never merged): at equal workload, do costs grow over a match?
// One offline bot match; the same camera route (the player held at spawn in god mode, eight headings a quarter-turn
// apart, SUS_HOLD_S seconds each) run at each of SUS_PASSES seconds into the match; per pass the frame split, the
// per-frame counts, the scene's totals, the page's live timers and Babylon observers, every Array/Map/Set on the view,
// the session and the match (worker) by name, and the page's heap after a forced GC. SUS_MATCHES matches in turn.
//
//   node tools/perf/sustain.mjs   (after `pnpm build`)
//   SUS_MAP=st_johns SUS_BOTS=63 SUS_MODE=core.tdm SUS_GRAPHICS=high SUS_PASSES=30,240,480,720 SUS_HOLD_S=2
//   SUS_MATCHES=3 SUS_SEED=1 SUS_SIZE=640x360 SUS_QUERY=… SUS_JSON=<file> SUS_PORT=4893 CHROMIUM=<path>
//   SUS_COST=1  with SUS_STAGE: after the last pass, what the corpses and pooled bodies cost: the route again with
//      scene._animate, onAfterAnimationsObservable and Skeleton.prepare timed (and prepare, the active animatables and
//      the shadow list counted by whose body: live, corpse, pooled), then the corpses cleared and the pool disposed and
//      the same route a third time (the 63 live alone, same view)
//   SUS_CPU=<dir>  a V8 CPU profile over each pass's route (<dir>/m<match>-t<s>.cpuprofile, 250 µs sampling), with the
//      pass's frame count beside it (.json); SUS_DIST=dist-prof serves another build (e.g. `vite build --minify false
//      --sourcemap --outDir dist-prof`, so the profile's functions have names)
//   SUS_PROTO=off,hidden,frustum,hidden+frustum  with SUS_STAGE: after the last pass, the R03-CULL prototype
//               (meshSelection.ts __protoCand) A/B: SUS_PROTO_ROUNDS rounds of the route per variant, interleaved,
//               then a picture check at 4 headings: the render loop stopped and time held, each variant rendered
//               and its pixels compared with the first 'off' frame (and a second 'off' as the noise floor).
//   SUS_CULL=1  mesh-evaluation census: every 4th frame, each active-mesh candidate by kind (its root's name) and by
//               what Babylon's _evaluateActiveMeshes does with it (blocked, not ready, hidden, layer mask, level of
//               detail none, out of the frustum, drawn), and whether its world matrix is frozen.
//   SUS_COUNT=1  calls a frame of the characters' top functions (CharacterAnimator afterAnimations, pose, placeHands,
//      placeWeapon, update; TorsoSurface.measure and points) by whose body: on screen last frame or not, culled, and
//      distance (<15, 15-40, >40 m); TorsoSurface.measure's look keys, cache misses (points) and ms
//   SUS_STAGE=1  equal workload: for each pass every living bot is held (no movement, no fire: e2e's holdBots) and put
//      at the same spot of a ring round the player (the i-th bot by slot at the i-th spot), 3 s to settle, then the route;
//      released after, so the match goes on fighting (corpses, pools and caches build up) between passes
//
// SwiftShader draws on the CPU: render times are the CPU drawing pixels. Compare counts and growth, not frame rates.
import { spawn } from 'node:child_process';
import { writeFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.SUS_PORT ?? '4893';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.SUS_MAP ?? 'st_johns';
const BOTS = Number(process.env.SUS_BOTS ?? 63);
const MODE = process.env.SUS_MODE ?? 'core.tdm';
const GRAPHICS = process.env.SUS_GRAPHICS ?? 'high';
const PASSES = (process.env.SUS_PASSES ?? '30,240,480,720').split(',').map(Number);
const HOLD_S = Number(process.env.SUS_HOLD_S ?? 2);
const MATCHES = Number(process.env.SUS_MATCHES ?? 3);
const SEED = Number(process.env.SUS_SEED ?? 1);
const STAGE = process.env.SUS_STAGE === '1';
const COST = process.env.SUS_COST === '1';
const CPU = process.env.SUS_CPU;
const COUNT = process.env.SUS_COUNT === '1';
const CULL = process.env.SUS_CULL === '1';
const PROTO = process.env.SUS_PROTO ? process.env.SUS_PROTO.split(',') : null;
const PROTO_ROUNDS = Number(process.env.SUS_PROTO_ROUNDS ?? 3);
// R03-ANIM (proto/r03-anim): SUS_NODRAW=1 with SUS_STAGE, after the last pass: the no-draw skip (view.ts
// window.__protoNoDraw) A/B, SUS_PROTO_ROUNDS rounds of the route per variant ('count' decides and counts, 'skip'
// skips), interleaved; then the replay proof: the render loop stopped, the clock and Math.random held, the same
// sequence of frames (facing, turned away, facing again) drawn for count, skip, count, skip from the same clock, every
// frame's picture compared with the first count run's (SUS_NODRAW_SEQ=warm,away,back frames; SUS_NODRAW_HEADS headings).
const NODRAW = process.env.SUS_NODRAW === '1';
// R03-ANIM (b): SUS_FW=1 with SUS_STAGE, after the last pass: window.__protoFw off/on A/B (SUS_AB=tier: window.__protoFingerTier = SUS_TIER_D m instead; SUS_AB=coarse: window.__protoCoarse = SUS_COARSE_SHARE, default 0.075, the coarse detail from 15 m), SUS_FW_ROUNDS rounds (order alternating); SUS_FWCHECK=1 turns on __freshCheck from the start.
const FWAB = process.env.SUS_FW === '1';
const NODRAW_SEQ = (process.env.SUS_NODRAW_SEQ ?? '20,30,24').split(',').map(Number);
const NODRAW_HEADS = Number(process.env.SUS_NODRAW_HEADS ?? 3);
let matchNo = 0;
const LOG = process.env.SUS_LOG;
const log = (s) => {
  console.log(s);
  if (LOG) appendFileSync(LOG, `${s}\n`);
};

try {
  await fetch(CLIENT);
  console.error(`sustain: something already serves ${CLIENT}`);
  process.exit(2);
} catch {}
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', process.env.SUS_DIST ?? 'dist', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);

/** Live timers on the page (setInterval, pending setTimeout, rAF callbacks). */
const timerHook = () => {
  const live = { intervals: new Set(), timeouts: new Set(), raf: 0 };
  const si = window.setInterval.bind(window);
  const st = window.setTimeout.bind(window);
  const ci = window.clearInterval.bind(window);
  const ct = window.clearTimeout.bind(window);
  window.setInterval = (fn, ms, ...a) => {
    const id = si(fn, ms, ...a);
    live.intervals.add(id);
    return id;
  };
  window.setTimeout = (fn, ms, ...a) => {
    const id = st((...b) => {
      live.timeouts.delete(id);
      if (typeof fn === 'function') fn(...b);
    }, ms, ...a);
    live.timeouts.add(id);
    return id;
  };
  window.clearInterval = (id) => (live.intervals.delete(id), ci(id));
  window.clearTimeout = (id) => (live.timeouts.delete(id), ct(id));
  window.__susTimers = () => ({ intervals: live.intervals.size, timeouts: live.timeouts.size });
};

/** Every Array/Map/Set reachable one or two steps from the roots, by path: sizes. */
const collections = (roots, depth) => {
  const out = {};
  const seen = new Set();
  const size = (v) => (Array.isArray(v) ? v.length : v instanceof Map || v instanceof Set ? v.size : ArrayBuffer.isView(v) ? -1 : null);
  const walk = (o, path, d) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    let keys;
    try {
      keys = Object.keys(o);
    } catch {
      return;
    }
    for (const k of keys.slice(0, 400)) {
      let v;
      try {
        v = o[k];
      } catch {
        continue;
      }
      if (!v || typeof v !== 'object') continue;
      const s = size(v);
      if (s !== null && s >= 0) out[`${path}.${k}`] = s;
      else if (s === null && d > 1 && !(v.getClassName && /Mesh|Material|Texture|Node|Camera|Light|Engine|Scene/.test(v.getClassName?.() ?? ''))) walk(v, `${path}.${k}`, d - 1);
    }
  };
  for (const [name, o] of Object.entries(roots)) walk(o, name, depth);
  return out;
};

/** The scene's totals and the page's retained things, now. */
const census = (collectionsSrc) => {
  const cs = window.__cs;
  const v = cs.view;
  const scene = v.scene;
  const engine = scene.getEngine();
  let observers = 0;
  const obsBy = {};
  for (const [owner, o] of [['scene', scene], ['engine', engine]]) {
    for (const k of Object.keys(o)) {
      if (!/Observable$/.test(k)) continue;
      const n = o[k]?.observers?.length ?? 0;
      observers += n;
      if (n) obsBy[`${owner}.${k}`] = n;
    }
  }
  let meshObs = 0;
  for (const m of scene.meshes) for (const k of ['onDisposeObservable', 'onBeforeRenderObservable', 'onAfterRenderObservable', 'onAfterWorldMatrixUpdateObservable']) meshObs += m[`_${k}`]?.observers?.length ?? m[k]?.observers?.length ?? 0;
  const coll = new Function(`return (${collectionsSrc})`)()({ view: v, cs, scenario: v.scenario }, 2);
  const avatars = [...v.avatars.values()];
  const tally = (list) => {
    const t = {};
    for (const x of list) {
      const k = String(x.name ?? '?').replace(/[0-9]+/g, '#').slice(0, 48);
      t[k] = (t[k] ?? 0) + 1;
    }
    return t;
  };
  return {
    byName: { materials: tally(scene.materials), textures: tally(scene.textures), skeletons: tally(scene.skeletons), animationGroups: tally(scene.animationGroups) },
    bodyPool: { ...(window.__bodyPool ?? {}) },
    scene: {
      meshes: scene.meshes.length,
      enabledMeshes: scene.meshes.filter((m) => m.isEnabled()).length,
      materials: scene.materials.length,
      multiMaterials: scene.multiMaterials.length,
      textures: scene.textures.length,
      engineTextures: engine.getLoadedTexturesCache().length,
      skeletons: scene.skeletons.length,
      geometries: scene.geometries.length,
      transformNodes: scene.transformNodes.length,
      animationGroups: scene.animationGroups.length,
      animatables: scene.animatables.length,
      particleSystems: scene.particleSystems.length,
      lights: scene.lights.length,
      postProcesses: scene.postProcesses.length,
      morphTargetManagers: scene.morphTargetManagers.length,
    },
    observers,
    obsBy,
    meshObs,
    timers: window.__susTimers?.() ?? null,
    avatars: avatars.length,
    avatarsAlive: avatars.filter((a) => a.wasAlive).length,
    avatarsCulled: avatars.filter((a) => a.culled).length,
    shadowList: v.atmosphere?.shadows?.getShadowMap?.()?.renderList?.length ?? 0,
    fx: {
      vfx: v.vfx?.count ?? 0,
      effects: v.effects?.length ?? 0,
      lasting: v.lasting?.count ?? 0,
      splats: v.splats?.count ?? 0,
      debris: v.debrisBodies?.length ?? 0,
      corpses: v.corpses?.length ?? 0,
      ragdolls: avatars.filter((a) => a.ragdoll && !a.ragdoll.frozen).length,
    },
    coll,
  };
};

/** The match's side (worker): its actors, live things and every collection on it. */
const matchCensus = `(m, me, arg) => {
  const out = {};
  const seen = new Set();
  const walk = (o, path, d) => {
    if (!o || typeof o !== 'object' || seen.has(o)) return;
    seen.add(o);
    let keys; try { keys = Object.keys(o); } catch { return; }
    for (const k of keys.slice(0, 400)) {
      let v; try { v = o[k]; } catch { continue; }
      if (!v || typeof v !== 'object') continue;
      const s = Array.isArray(v) ? v.length : v instanceof Map || v instanceof Set ? v.size : null;
      if (s !== null) out[path + '.' + k] = s;
      else if (d > 1 && !ArrayBuffer.isView(v)) walk(v, path + '.' + k, d - 1);
    }
  };
  walk(m, 'match', 2);
  const actors = m.actors();
  return { coll: out, actors: actors.length, alive: actors.filter((a) => a.alive).length, tick: m.tick, me: me ? { x: me.move.pos.x, y: me.move.pos.y, z: me.move.pos.z, alive: me.alive } : null,
    heap: typeof performance !== 'undefined' && performance.memory ? performance.memory.usedJSHeapSize : null };
}`;

/** Hold every living bot (e2e/run.mjs holdBots) and put the i-th by slot at the i-th spot of a ring round the player. */
const STAGE_SRC = `(m, me) => {
  // The player back on the spot of the first pass (god mode keeps them alive, but a blast or a shove moves them).
  m.__susHome ??= { ...me.move.pos };
  Object.assign(me.move.pos, m.__susHome);
  if (me.move.vel) Object.assign(me.move.vel, { x: 0, y: 0, z: 0 });
  const bots = m.combatants().filter((c) => c.bot).sort((a, b) => a.slot - b.slot);
  let placed = 0;
  bots.forEach((c, i) => {
    if (!c.queue.held) {
      c.queue.push = (...inputs) => Array.prototype.push.apply(c.queue, inputs.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 })));
      c.queue.held = true;
    }
    if (!c.alive) return;
    const a = i * 2.39996;
    const r = 5 + (i % 8) * 3;
    Object.assign(c.move.pos, { x: me.move.pos.x + Math.cos(a) * r, y: me.move.pos.y + 0.3, z: me.move.pos.z + Math.sin(a) * r });
    if (c.move.vel) Object.assign(c.move.vel, { x: 0, y: 0, z: 0 });
    placed++;
  });
  return { placed, total: bots.length };
}`;
const RELEASE_SRC = `(m) => { for (const c of m.combatants()) if (c.queue.held) { delete c.queue.push; c.queue.held = false; } }`;

/** Counts calls of the characters' top functions by the body's state (installed once a page; reset each route). */
const counter = () => {
  if (window.__susC) return true;
  const v = window.__cs.view;
  const scene = v.scene;
  const anims = [...v.avatars.values()].map((a) => a.anim).filter((x) => x?.ch);
  const AP = Object.getPrototypeOf(anims[0]);
  const TS = anims.find((x) => x.torso)?.torso?.constructor;
  const C = (window.__susC = { calls: {}, ms: {}, looks: {}, misses: 0, measures: 0, missMs: 0, measureMs: 0, nullTorso: 0, undefTorso: 0, haveTS: !!TS });
  let frame = -1;
  let active = new Set();
  const ownerOf = new Map();
  // Meshes the shadow map drew, this frame's and last frame's (the cascades may not all redraw every frame).
  const sg = v.atmosphere?.shadows;
  let shadowSet = new Set();
  let shadowPrev = new Set();
  let sframe = -1;
  C.haveShadows = !!sg?.onBeforeShadowMapRenderMeshObservable;
  sg?.onBeforeShadowMapRenderMeshObservable?.add((m) => {
    const f = scene.getFrameId();
    if (f !== sframe) {
      sframe = f;
      shadowPrev = shadowSet;
      shadowSet = new Set();
    }
    shadowSet.add(m);
  });
  const stateOf = (anim) => {
    const f = scene.getFrameId();
    if (f !== frame) {
      frame = f;
      const am = scene.getActiveMeshes();
      active = new Set(am.data.slice(0, am.length));
      ownerOf.clear();
      for (const a of v.avatars.values()) if (a.anim) ownerOf.set(a.anim, a);
    }
    const a = ownerOf.get(anim);
    const on = anim.ch.meshes.some((m) => active.has(m));
    const sh = anim.ch.meshes.some((m) => shadowSet.has(m) || shadowPrev.has(m));
    const eye = scene.activeCamera.globalPosition;
    const p = anim.ch.root.getAbsolutePosition();
    const d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
    return `${a ? (a.culled ? 'culled' : 'live') : 'noavatar'}${anim.dormant ? '-dormant' : ''}|${on ? 'onscreen' : 'offscreen'}${on ? '' : sh ? '+shadow' : '+noshadow'}|${window.__susBands ? (() => { const b = window.__susBands; const i = b.findIndex((x) => d < x); return i < 0 ? `>${b[b.length - 1]}` : `${i ? b[i - 1] : 0}-${b[i]}`; })() : d < 15 ? '<15' : d < 40 ? '15-40' : '>40'}`;
  };
  const tally = (name, st, ms) => {
    const k = `${name}|${st}`;
    C.calls[k] = (C.calls[k] ?? 0) + 1;
    C.ms[k] = (C.ms[k] ?? 0) + ms;
  };
  for (const name of ['afterAnimations', 'pose', 'placeHands', 'placeWeapon', 'update']) {
    const orig = AP[name];
    if (typeof orig !== 'function') continue;
    AP[name] = function (...args) {
      const t = performance.now();
      const r = orig.apply(this, args);
      tally(name, stateOf(this), performance.now() - t);
      return r;
    };
  }
  if (TS) {
    const measure = TS.measure;
    TS.measure = function (ch, look) {
      const t = performance.now();
      const r = measure.call(this, ch, look);
      const ms = performance.now() - t;
      C.measures++;
      C.measureMs += ms;
      const k = String(look);
      C.looks[k] = (C.looks[k] ?? 0) + 1;
      if (r === null) C.nullTorso++;
      return r;
    };
    const points = TS.points;
    TS.points = function (...a) {
      const t = performance.now();
      const r = points.apply(this, a);
      C.misses++;
      C.missMs += performance.now() - t;
      return r;
    };
  }
  C.undefTorso = anims.filter((x) => x.torso === undefined).length;
  return true;
};

/** Mesh-evaluation census: each candidate by kind and by its fate in _evaluateActiveMeshes (every 4th frame). */
const cullCensus = () => {
  if (window.__susK) return true;
  const scene = window.__cs.view.scene;
  const K = (window.__susK = { frames: 0, cand: 0, fate: {}, kinds: {}, frozen: { yes: 0, no: 0 }, staticUnfrozen: {}, worldDirty: 0 });
  const kindOf = (m) => {
    let r = m;
    while (r.parent) r = r.parent;
    const n = String(r.name).replace(/[0-9#.]+/g, '#').split(/[_/ ]/).filter(Boolean).slice(0, 2).join('_');
    return (m.skeleton ? 'skin:' : '') + (m.isAnInstance ? 'inst:' : '') + n;
  };
  const STATIC = /^(map|prop|static|env|envshadow|foliage|path|backdrop)/;
  scene.onAfterRenderObservable.add(() => {
    if (scene.getFrameId() % 2) return;
    const cam = scene.activeCamera;
    if (!cam) return;
    const list = scene.getActiveMeshCandidates();
    const planes = scene.frustumPlanes;
    const active = scene.getActiveMeshes();
    const act = new Set(active.data.slice(0, active.length));
    K.frames++;
    K.cand += list.length;
    for (let i = 0; i < list.length; i++) {
      const m = list.data[i];
      let fate;
      if (m.isBlocked) fate = 'blocked';
      else if (!m.isReady() || !m.isEnabled() || m.scaling.hasAZeroComponent) fate = 'notready/off/zero';
      else if (!m.isVisible) fate = 'isVisible=false';
      else if (!(m.visibility > 0)) fate = 'visibility0';
      else if ((m.layerMask & cam.layerMask) === 0) fate = 'layerMask';
      else if (act.has(m)) fate = 'drawn';
      else if (m.getLOD && m.getLOD(cam) == null) fate = 'lod-none';
      else if (!m.alwaysSelectAsActiveMesh && planes && !m.isInFrustum(planes)) fate = 'outOfFrustum';
      else fate = 'other(bodycull?)';
      K.fate[fate] = (K.fate[fate] ?? 0) + 1;
      const k = kindOf(m);
      const e = (K.kinds[k] ??= { n: 0 });
      e.n++;
      e[fate] = (e[fate] ?? 0) + 1;
      const fz = m.isWorldMatrixFrozen;
      K.frozen[fz ? 'yes' : 'no']++;
      if (!fz && STATIC.test(k.replace(/^(skin:|inst:)+/, ''))) K.staticUnfrozen[k] = (K.staticUnfrozen[k] ?? 0) + 1;
    }
  });
  return true;
};

/** Times the frame's animation step, its after-animation callbacks and skeleton preparing (once a page). */
const instrument = () => {
  const v = window.__cs.view;
  const scene = v.scene;
  const I = (window.__susI = { animMs: 0, animCalls: 0, afterMs: 0, prepMs: 0, prepCalls: 0, prepBy: {} });
  const animProto = Object.getPrototypeOf(scene)._animate;
  scene._animate = function (...a) {
    const t = performance.now();
    const r = animProto.apply(this, a);
    I.animMs += performance.now() - t;
    I.animCalls++;
    return r;
  };
  const obs = scene.onAfterAnimationsObservable;
  const notify = obs.notifyObservers.bind(obs);
  obs.notifyObservers = (...a) => {
    const t = performance.now();
    const r = notify(...a);
    I.afterMs += performance.now() - t;
    return r;
  };
  const SkP = Object.getPrototypeOf(scene.skeletons[0]);
  const prep = SkP.prepare;
  SkP.prepare = function (...a) {
    const t = performance.now();
    const r = prep.apply(this, a);
    I.prepMs += performance.now() - t;
    I.prepCalls++;
    const st = window.__susOwner?.get(this) ?? 'other';
    I.prepBy[st] = (I.prepBy[st] ?? 0) + 1;
    return r;
  };
};

/** Whose body each skeleton, mesh and joint is (live, corpse, pooled), and the animatables and shadow list by it. */
const owners = () => {
  const v = window.__cs.view;
  const scene = v.scene;
  const own = (window.__susOwner = new Map());
  const add = (anim, st) => {
    if (!anim?.ch) return;
    own.set(anim.ch.root, st);
    for (const m of anim.ch.meshes ?? []) {
      own.set(m, st);
      if (m.skeleton) own.set(m.skeleton, st);
    }
    for (const j of anim.ch.joints?.values?.() ?? []) own.set(j, st);
  };
  for (const a of v.avatars.values()) add(a.anim, 'live');
  for (const c of v.corpses) add(c.a.anim, 'corpse');
  for (const an of v.pooled.keys()) add(an, 'pooled');
  const whose = (n) => {
    for (let x = n, i = 0; x && i < 64; x = x.parent, i++) if (own.has(x)) return own.get(x);
    return 'other';
  };
  const anims = {};
  for (const an of scene._activeAnimatables) {
    const k = `${whose(an.target)}${an._paused ? ' paused' : ''}`;
    anims[k] = (anims[k] ?? 0) + 1;
  }
  const shadow = {};
  for (const m of v.atmosphere?.shadows?.getShadowMap?.()?.renderList ?? []) {
    const w = whose(m);
    if (w === 'other') continue;
    const k = `${w}${m.isEnabled() ? '' : ' disabled'}`;
    shadow[k] = (shadow[k] ?? 0) + 1;
  }
  const skeletons = {};
  for (const sk of scene.skeletons) {
    const k = own.get(sk) ?? 'other';
    skeletons[k] = (skeletons[k] ?? 0) + 1;
  }
  return { live: v.avatars.size, corpses: v.corpses.length, pooled: v.pooled.size, anims, shadow, skeletons, observers: scene.onAfterAnimationsObservable.observers.length, activeAnimatables: scene._activeAnimatables.length, animationGroups: scene.animationGroups.length };
};

async function pass(page, cdp, t) {
  // Equal route: eight headings, HOLD_S each; the frames of the whole route and one sample a heading.
  await page.evaluate(() => {
    const p = window.__perf;
    p.keep = 0;
    p.use('profile', true);
    p.reset();
    const I = window.__susI;
    if (I) Object.assign(I, { animMs: 0, animCalls: 0, afterMs: 0, prepMs: 0, prepCalls: 0, prepBy: {} });
    if (window.__fwStats) for (const k of Object.keys(window.__fwStats)) window.__fwStats[k] = 0;
  });
  if (COUNT) {
    await page.evaluate(counter);
    await page.evaluate(() => {
      const C = window.__susC;
      Object.assign(C, { calls: {}, ms: {}, looks: {}, misses: 0, measures: 0, missMs: 0, measureMs: 0, nullTorso: 0 });
      const anims = [...window.__cs.view.avatars.values()].map((a) => a.anim).filter((x) => x?.ch);
      C.undefTorso = anims.filter((x) => x.torso === undefined).length;
      C.torsoStates = { undef: C.undefTorso, null: anims.filter((x) => x.torso === null).length, set: anims.filter((x) => x.torso).length, ik: anims.filter((x) => x.torso === undefined).map((x) => +(x.ik ?? -1).toFixed(2)).slice(0, 20), looks: anims.filter((x) => x.torso === undefined).map((x) => x.torsoLook).slice(0, 10) };
    });
  }
  if (CULL) {
    await page.evaluate(cullCensus);
    await page.evaluate(() => Object.assign(window.__susK, { frames: 0, cand: 0, fate: {}, kinds: {}, frozen: { yes: 0, no: 0 }, staticUnfrozen: {} }));
  }
  if (CPU) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 250 });
    await cdp.send('Profiler.start');
  }
  const heads = [];
  for (let k = 0; k < 8; k++) {
    await page.evaluate((y) => {
      window.__susYaw = y;
    }, (k * Math.PI) / 4);
    await sleep(Math.max(500, HOLD_S * 1000 - 500));
    heads.push(
      await page.evaluate(() => {
        const c = window.__cs.view.perfCounts();
        return { draws: c.draws, active: c.meshes, casters: c.casters, characters: c.characters };
      }),
    );
    await sleep(500);
  }
  let profile = null;
  if (CPU) profile = (await cdp.send('Profiler.stop')).profile;
  const split = await page.evaluate((sysNames) => {
    const p = window.__perf;
    const f = p.frames.slice();
    p.use('profile', false);
    const avg = (get) => f.reduce((a, x) => a + get(x), 0) / Math.max(1, f.length);
    const p95 = (get) => f.map(get).sort((a, b) => a - b)[Math.floor(f.length * 0.95)] ?? 0;
    return {
      frames: f.length,
      frameMs: avg((x) => x.dt),
      frameP95: p95((x) => x.dt),
      hitchPct: (100 * f.filter((x) => x.dt > 50).length) / Math.max(1, f.length),
      js: avg((x) => x.js),
      render: avg((x) => x.render),
      msg: avg((x) => x.msg),
      sys: Object.fromEntries(sysNames.map((k, i) => [k, avg((x) => x.sys[i] ?? 0)])),
      n: Object.fromEntries(['animated', 'skinned', 'ragdolls', 'lasting', 'effects', 'built'].map((k, i) => [k, avg((x) => x.n[i] ?? 0)])),
    };
  }, ['avatars', 'anim', 'skin', 'fx', 'ragdoll', 'flames', 'hud', 'shadow', 'post', 'cull', 'hands']);
  // The median of the eight headings (one heading's sample can catch a frame whose shadow list holds everything).
  if (profile) {
    mkdirSync(CPU, { recursive: true });
    writeFileSync(`${CPU}/m${matchNo}-t${t}.cpuprofile`, JSON.stringify(profile));
    writeFileSync(`${CPU}/m${matchNo}-t${t}.json`, JSON.stringify({ t, frames: split.frames, split }));
  }
  const fw = await page.evaluate(() => (window.__fwStats ? { ...window.__fwStats } : null));
  if (fw) log(`  freshWorld t=${t}: per frame ${Object.entries(fw).map(([k, v]) => `${k} ${(v / Math.max(1, split.frames)).toFixed(1)}`).join(', ')}`);
  const count = COUNT ? await page.evaluate(() => JSON.parse(JSON.stringify(window.__susC))) : null;
  if (count) log(`  count t=${t}: frames ${split.frames}; measure ${count.measures} (misses ${count.misses}, ${count.missMs.toFixed(0)} ms in points, null ${count.nullTorso}); torso states ${JSON.stringify(count.torsoStates)}; looks ${JSON.stringify(count.looks).slice(0, 600)}`);
  const cull = CULL ? await page.evaluate(() => JSON.parse(JSON.stringify(window.__susK))) : null;
  if (cull) {
    const per = (x) => (x / Math.max(1, cull.frames)).toFixed(1);
    const fates = Object.entries(cull.fate).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${per(v)}`).join(', ');
    const kinds = Object.entries(cull.kinds).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([k, e]) => `${k} ${per(e.n)} (${Object.entries(e).filter(([f]) => f !== 'n').map(([f, v]) => `${f} ${per(v)}`).join(' ')})`).join('\n      ');
    log(`  cull t=${t}: ${cull.frames} frames sampled; candidates ${per(cull.cand)}/frame; fates: ${fates}; frozen ${per(cull.frozen.yes)} not ${per(cull.frozen.no)}; static kinds not frozen: ${JSON.stringify(Object.fromEntries(Object.entries(cull.staticUnfrozen).map(([k, v]) => [k, per(v)])))}\n      ${kinds}`);
  }
  const inst = await page.evaluate(() => (window.__susI ? JSON.parse(JSON.stringify(window.__susI)) : null));
  const mean = (k) => heads.map((h) => h[k]).sort((a, b) => a - b)[4];
  await cdp.send('HeapProfiler.collectGarbage');
  const heap = await cdp.send('Runtime.getHeapUsage');
  const page1 = await page.evaluate(census, collections.toString());
  const match = await page.evaluate((src) => window.__sim.eval(src), matchCensus);
  return { t, split, inst, count, cull, route: { draws: mean('draws'), active: mean('active'), casters: mean('casters'), characters: mean('characters'), heads }, heapMB: heap.usedSize / 1048576, ...page1, match };
}

async function oneMatch(browser, m) {
  matchNo = m;
  const [vw, vh] = (process.env.SUS_SIZE ?? '640x360').split('x').map(Number);
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
    } catch {}
  }, GRAPHICS);
  await ctx.addInitScript(timerHook);
  if (process.env.SUS_FWCHECK === '1') await ctx.addInitScript(() => (window.__freshCheck = true));
  if (process.env.SUS_BANDS) await ctx.addInitScript((b) => (window.__susBands = b), process.env.SUS_BANDS.split(',').map(Number));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => log(`  page error: ${e.message}`));
  const q = `offline=${MAP}&gamemode=${MODE}&bots=${BOTS}&test=1&seed=${SEED}&god=1&govern=0${process.env.SUS_QUERY ? `&${process.env.SUS_QUERY}` : ''}`;
  await page.goto(`${CLIENT}/?${q}`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__sim, null, { timeout: 900000, polling: 1000 });
  const t0 = Date.now();
  const cdp = await ctx.newCDPSession(page);
  // The route's camera: the player's yaw held to the heading asked, pitch level (a steady quarter-turn between passes).
  await page.evaluate(() => {
    window.__susYaw = 0;
    setInterval(() => {
      const i = window.__cs.input;
      if (window.__cs.local?.state) {
        i.yaw = window.__susYaw;
        i.pitch = 0;
      }
    }, 16);
  });
  const rules = await page.evaluate(() =>
    window.__sim.eval(`(m) => { const r = m.rules; const before = { time: r.timeLimitSeconds, score: r.scoreLimit, endTick: m.phaseEndTick, tick: m.tick };
      try { r.scoreLimit = 0; } catch (e) {} m.phaseEndTick = Infinity; try { r.timeLimitSeconds = 0; } catch (e) {}
      return { before, after: { time: r.timeLimitSeconds, score: r.scoreLimit, endTick: m.phaseEndTick } }; }`),
  );
  log(`match ${m}: ${q}; rules ${JSON.stringify(rules)}; thread ${await page.evaluate(() => window.__sim.mode)}`);
  const out = [];
  for (const at of PASSES) {
    const wait = t0 + at * 1000 - Date.now();
    if (wait > 0) await sleep(wait);
    let staged = null;
    let restage = null;
    if (STAGE) {
      // Until every bot is alive (nobody fires while held: the dead respawn) and at its spot, then 3 s to settle;
      // and again every second through the route (a bot that slid or respawned goes back to its spot).
      const until = Date.now() + 20000;
      do {
        staged = await page.evaluate((s) => window.__sim.eval(s), STAGE_SRC);
        if (staged.placed === staged.total) break;
        await sleep(1000);
      } while (Date.now() < until);
      await sleep(3000);
      restage = setInterval(() => page.evaluate((s) => window.__sim.eval(s), STAGE_SRC).catch(() => {}), 1000);
    }
    const phase = await page.evaluate(() => window.__cs.phase());
    const r = await pass(page, cdp, Math.round((Date.now() - t0) / 1000));
    r.phase = phase;
    if (restage) clearInterval(restage);
    if (STAGE) {
      r.staged = staged;
      r.stagedAfter = await page.evaluate(() => window.__sim.eval(`(m, me) => m.combatants().filter((c) => c.bot && c.alive).map((c) => Math.round(Math.hypot(c.move.pos.x - me.move.pos.x, c.move.pos.z - me.move.pos.z)))`));
      await page.evaluate((s) => window.__sim.eval(s), RELEASE_SRC);
    }
    out.push(r);
    const s = r.split.sys;
    log(
      `  t=${r.t}s [${phase}] frame ${r.split.frameMs.toFixed(1)} (p95 ${r.split.frameP95.toFixed(0)}, hitch ${r.split.hitchPct.toFixed(0)}%) js ${r.split.js.toFixed(1)} render ${r.split.render.toFixed(1)} msg ${r.split.msg.toFixed(2)}; cull ${s.cull.toFixed(2)} shadow ${s.shadow.toFixed(2)} chars ${(s.avatars + s.anim + s.skin).toFixed(2)} (av ${s.avatars.toFixed(2)} anim ${s.anim.toFixed(2)} skin ${s.skin.toFixed(2)}) fx ${s.fx.toFixed(2)} hud ${s.hud.toFixed(2)}; animated/f ${r.split.n.animated.toFixed(1)} skinned/f ${r.split.n.skinned.toFixed(1)}; route draws ${r.route.draws.toFixed(0)} active ${r.route.active.toFixed(0)} casters ${r.route.casters.toFixed(1)} chars-in-view ${r.route.characters.toFixed(1)}; heap ${r.heapMB.toFixed(1)} MB; scene ${JSON.stringify(r.scene)}; observers ${r.observers} meshObs ${r.meshObs}; timers ${JSON.stringify(r.timers)}; avatars ${r.avatars} (alive ${r.avatarsAlive}); fx ${JSON.stringify(r.fx)}; match actors ${r.match.actors} alive ${r.match.alive} me ${JSON.stringify(r.match.me)}`,
    );
  }
  if (COST && STAGE) {
    const line = (label, r) =>
      log(`  ${label}: frame ${r.split.frameMs.toFixed(1)} js ${r.split.js.toFixed(2)} render ${r.split.render.toFixed(1)}; chars ${(r.split.sys.avatars + r.split.sys.anim + r.split.sys.skin).toFixed(2)} (av ${r.split.sys.avatars.toFixed(2)} anim ${r.split.sys.anim.toFixed(2)} skin ${r.split.sys.skin.toFixed(2)}) shadow ${r.split.sys.shadow.toFixed(2)} cull ${r.split.sys.cull.toFixed(2)}; per frame: _animate ${(r.inst.animMs / r.split.frames).toFixed(2)} ms, after-animations ${(r.inst.afterMs / r.split.frames).toFixed(2)} ms, Skeleton.prepare ${(r.inst.prepMs / r.split.frames).toFixed(2)} ms x${(r.inst.prepCalls / r.split.frames).toFixed(1)} ${JSON.stringify(Object.fromEntries(Object.entries(r.inst.prepBy).map(([k, n]) => [k, +(n / r.split.frames).toFixed(1)])))}; animated/f ${r.split.n.animated.toFixed(1)} skinned/f ${r.split.n.skinned.toFixed(1)}; chars-in-view ${r.route.characters} casters ${r.route.casters} draws ${r.route.draws}; frames ${r.split.frames}`);
    const stage = async () => {
      for (let i = 0; i < 20; i++) {
        const st = await page.evaluate((s) => window.__sim.eval(s), STAGE_SRC);
        if (st.placed === st.total) break;
        await sleep(1000);
      }
      await sleep(3000);
      return setInterval(() => page.evaluate((s) => window.__sim.eval(s), STAGE_SRC).catch(() => {}), 1000);
    };
    await page.evaluate(instrument);
    let h = await stage();
    const ownA = await page.evaluate(owners);
    log(`  cost A (with corpses and pool): ${JSON.stringify(ownA)}`);
    const a = await pass(page, cdp, Math.round((Date.now() - t0) / 1000));
    clearInterval(h);
    line('cost A', a);
    // The 63 live alone: every body cleared (retired into the pool, as a new round does), then the pool disposed.
    await page.evaluate(() => window.__cs.view.clearCorpses());
    for (let i = 0; i < 120 && (await page.evaluate(() => window.__cs.view.retiring?.steps?.length ?? 0)) > 0; i++) await sleep(1000);
    await page.evaluate(() => {
      const v = window.__cs.view;
      for (const an of v.pooled.keys()) an.dispose();
      v.pooled.clear();
      v.bodyPool.clear();
    });
    await sleep(3000);
    h = await stage();
    const ownB = await page.evaluate(owners);
    log(`  cost B (live alone): ${JSON.stringify(ownB)}`);
    const b = await pass(page, cdp, Math.round((Date.now() - t0) / 1000));
    clearInterval(h);
    line('cost B', b);
    out.push({ costA: a, ownA, costB: b, ownB });
  }
  if (FWAB && STAGE) {
    const stage = async () => {
      for (let i = 0; i < 20; i++) {
        const st = await page.evaluate((s) => window.__sim.eval(s), STAGE_SRC);
        if (st.placed === st.total) break;
        await sleep(1000);
      }
      await sleep(3000);
      return setInterval(() => page.evaluate((s) => window.__sim.eval(s), STAGE_SRC).catch(() => {}), 1000);
    };
    const h = await stage();
    const res = {};
    for (let r = 0; r < Number(process.env.SUS_FW_ROUNDS ?? 3); r++) {
      for (const vName of r % 2 ? ['on', 'off'] : ['off', 'on']) {
        await page.evaluate(([x, ab, d]) => {
          if (ab === 'tier') window.__protoFingerTier = x === 'on' ? d : undefined;
          else if (ab === 'coarse') window.__protoCoarse = x === 'on' ? d : undefined;
          else window.__protoFw = x === 'on';
          if (window.__freshCheck && typeof window.__freshCheck === 'object') Object.assign(window.__freshCheck, { calls: 0, differing: 0, worst: 0 });
        }, [vName, process.env.SUS_AB ?? 'fw', Number(process.env.SUS_AB === 'coarse' ? (process.env.SUS_COARSE_SHARE ?? 0.075) : (process.env.SUS_TIER_D ?? 15))]);
        await sleep(1500);
        const t = Math.round((Date.now() - t0) / 1000);
        const p = await pass(page, cdp, t);
        const fw = await page.evaluate(() => ({ fw: window.__fwStats ? { ...window.__fwStats } : null, check: window.__freshCheck && typeof window.__freshCheck === 'object' ? { ...window.__freshCheck } : null }));
        const f = Math.max(1, p.split.frames);
        const per = fw.fw ? Object.fromEntries(Object.entries(fw.fw).map(([k, v]) => [k, v / f])) : null;
        const row = { t, anim: p.split.sys.anim, skin: p.split.sys.skin, avatars: p.split.sys.avatars, hands: p.split.sys.hands, js: p.split.js, frame: p.split.frameMs, frames: p.split.frames, fw: per, check: fw.check, inst: p.inst };
        (res[vName] ??= []).push(row);
        log(`  fw ${vName} round ${r + 1} t=${t}: anim ${row.anim.toFixed(2)} skin ${row.skin.toFixed(2)} avatars ${row.avatars.toFixed(2)} hands ${row.hands.toFixed(2)} js ${row.js.toFixed(2)} frame ${row.frame.toFixed(0)}; per frame ${per ? Object.entries(per).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' ') : '-'}; check ${JSON.stringify(fw.check)}; frames ${row.frames}`);
      }
    }
    clearInterval(h);
    out.push({ fwab: res });
  }
  if (NODRAW && STAGE) {
    const stage = async () => {
      for (let i = 0; i < 20; i++) {
        const st = await page.evaluate((s) => window.__sim.eval(s), STAGE_SRC);
        if (st.placed === st.total) break;
        await sleep(1000);
      }
      await sleep(3000);
      return setInterval(() => page.evaluate((s) => window.__sim.eval(s), STAGE_SRC).catch(() => {}), 1000);
    };
    const h = await stage();
    // Leaks: a skipped body drawn anyway this frame (a camera's active meshes or the shadow map).
    await page.evaluate(() => {
      const v = window.__cs.view;
      const scene = v.scene;
      const P = window.__protoNoDrawStats;
      const L = (window.__protoLeak = { frames: 0, main: 0, shadow: 0, mainMeshes: [] });
      const drawnShadow = new Set();
      v.atmosphere?.shadows?.onBeforeShadowMapRenderMeshObservable?.add((m) => drawnShadow.add(m));
      const owner = new Map();
      scene.onAfterRenderObservable.add(() => {
        if (!P.now.size) {
          drawnShadow.clear();
          return;
        }
        L.frames++;
        const am = scene.getActiveMeshes();
        const active = new Set(am.data.slice(0, am.length));
        for (const anim of P.now) {
          const ms = anim.ch.root.getChildMeshes(false);
          const inMain = ms.find((m) => active.has(m));
          if (inMain) {
            L.main++;
            if (L.mainMeshes.length < 8) L.mainMeshes.push(inMain.name);
          }
          if (ms.some((m) => drawnShadow.has(m))) L.shadow++;
        }
        drawnShadow.clear();
      });
    });
    const res = {};
    for (let r = 0; r < Number(process.env.SUS_NODRAW_ROUNDS ?? PROTO_ROUNDS); r++) {
      for (const vName of ['count', 'skip']) {
        await page.evaluate((x) => {
          window.__protoNoDraw = x;
          Object.assign(window.__protoNoDrawStats, { frames: 0, eligible: 0, skipped: 0, refused: 0, casterOut: 0 });
          if (window.__protoRefuse) Object.assign(window.__protoRefuse, { unstarted: 0, paused: 0, oneoff: 0 });
          Object.assign(window.__protoLeak, { frames: 0, main: 0, shadow: 0, mainMeshes: [] });
        }, vName);
        await sleep(1500);
        const t = Math.round((Date.now() - t0) / 1000);
        const p = await pass(page, cdp, t);
        const st = await page.evaluate(() => {
          const { frames, eligible, skipped, refused, casterOut } = window.__protoNoDrawStats;
          return { frames, eligible, skipped, refused, casterOut, why: { ...(window.__protoRefuse ?? {}) }, leak: { ...window.__protoLeak } };
        });
        const f = Math.max(1, st.frames);
        const row = { anim: p.split.sys.anim, skin: p.split.sys.skin, avatars: p.split.sys.avatars, hands: p.split.sys.hands, js: p.split.js, frame: p.split.frameMs, frames: p.split.frames, eligible: st.eligible / f, skipped: st.skipped / f, refused: st.refused / f, casterOut: st.casterOut / f, why: st.why, leakMain: st.leak.main, leakShadow: st.leak.shadow, leakMeshes: st.leak.mainMeshes, inst: p.inst };
        (res[vName] ??= []).push(row);
        log(`  nodraw ${vName} round ${r + 1}: anim ${row.anim.toFixed(2)} skin ${row.skin.toFixed(2)} avatars ${row.avatars.toFixed(2)} hands ${row.hands.toFixed(2)} js ${row.js.toFixed(2)} frame ${row.frame.toFixed(0)}; per frame eligible ${row.eligible.toFixed(2)} skipped ${row.skipped.toFixed(2)} refused ${row.refused.toFixed(2)} ${JSON.stringify(row.why)} casters-out ${row.casterOut.toFixed(2)}; leaks main ${row.leakMain} shadow ${row.leakShadow} ${JSON.stringify(row.leakMeshes)}; frames ${row.frames}`);
      }
    }
    // The replay proof.
    const proofs = [];
    if (process.env.SUS_NODRAW_DUMP) await page.evaluate(() => (window.__nodrawDump = true));
    for (let k = 0; k < NODRAW_HEADS; k++) {
      await page.evaluate((y) => (window.__susYaw = y), (k * 2 * Math.PI) / NODRAW_HEADS + 0.2);
      await sleep(2500);
      const proof = await page.evaluate(
        async ({ seq, yaw0 }) => {
          const v = window.__cs.view;
          const scene = v.scene;
          const engine = scene.getEngine();
          const loops = engine._activeRenderLoops.slice();
          engine.stopRenderLoop();
          const loop = loops[0];
          const pn = performance.now.bind(performance);
          const dn = Date.now;
          const rnd = Math.random;
          const T = pn() + 1000;
          const D = dn() + 1000;
          let clock = 0;
          performance.now = () => T + clock;
          Date.now = () => D + Math.floor(clock);
          const canvas = engine.getRenderingCanvas();
          const P = window.__protoNoDrawStats;
          const [warm, away, back] = seq;
          const run = (mode) => {
            window.__protoNoDraw = mode;
            // Same random numbers for every run (mulberry32 from one seed).
            let a = 0x9e3779b9;
            Math.random = () => {
              a |= 0;
              a = (a + 0x6d2b79f5) | 0;
              let t = Math.imul(a ^ (a >>> 15), 1 | a);
              t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
              return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
            };
            clock = 0;
            const shots = [];
            const skipped = [];
            const n = warm + away + back;
            for (let i = 0; i < n; i++) {
              const turned = i >= warm && i < warm + away;
              const yaw = yaw0 + (turned ? Math.PI : 0);
              window.__susYaw = yaw;
              const inp = window.__cs.input;
              if (inp) {
                inp.yaw = yaw;
                inp.pitch = 0;
              }
              clock += 1000 / 60;
              const before = P.skipped;
              loop();
              skipped.push(P.skipped - before);
              shots.push(i >= warm - 4 ? canvas.toDataURL('image/png') : null);
            }
            return { shots, skipped };
          };
          const runs = { count: run('count'), skip: run('skip'), count2: run('count'), skip2: run('skip') };
          window.__protoNoDraw = undefined;
          performance.now = pn;
          Date.now = dn;
          Math.random = rnd;
          for (const f of loops) engine.runRenderLoop(f);
          const px = async (u) => {
            const img = new Image();
            img.src = u;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext('2d');
            g.drawImage(img, 0, 0);
            return g.getImageData(0, 0, c.width, c.height).data;
          };
          const base = runs.count.shots;
          const out = {};
          for (const name of ['count2', 'skip', 'skip2']) {
            const r = runs[name];
            let same = 0;
            let differ = 0;
            const bad = [];
            for (let i = 0; i < base.length; i++) {
              if (!base[i]) continue;
              if (base[i] === r.shots[i]) {
                same++;
                continue;
              }
              differ++;
              if (bad.length < 6) {
                const a1 = await px(base[i]);
                const b1 = await px(r.shots[i]);
                let d = 0;
                let mx = 0;
                for (let j = 0; j < a1.length; j += 4) {
                  const m = Math.max(Math.abs(a1[j] - b1[j]), Math.abs(a1[j + 1] - b1[j + 1]), Math.abs(a1[j + 2] - b1[j + 2]));
                  if (m) d++;
                  if (m > mx) mx = m;
                }
                bad.push({ frame: i, phase: i < seq[0] ? 'warm' : i < seq[0] + seq[1] ? 'away' : 'back', diffPx: d, maxDelta: mx });
              }
            }
            out[name] = { same, differ, skippedFrames: r.skipped.filter((x) => x > 0).length, skippedBodies: r.skipped.reduce((x, y) => x + y, 0), bad };
          }
          const dump = window.__nodrawDump ? { a: base.find(Boolean), b: runs.count2.shots.find(Boolean) } : null;
          return { frames: base.filter(Boolean).length, out, dump };
        },
        { seq: NODRAW_SEQ, yaw0: (k * 2 * Math.PI) / NODRAW_HEADS + 0.2 },
      );
      if (proof.dump && process.env.SUS_NODRAW_DUMP) {
        mkdirSync(process.env.SUS_NODRAW_DUMP, { recursive: true });
        for (const [n, u] of Object.entries(proof.dump)) writeFileSync(`${process.env.SUS_NODRAW_DUMP}/h${k}-${n}.png`, Buffer.from(u.split(',')[1], 'base64'));
      }
      delete proof.dump;
      proofs.push(proof);
      log(`  nodraw proof heading ${k}: ${JSON.stringify(proof)}`);
    }
    clearInterval(h);
    out.push({ nodraw: res, proofs });
  }
  if (PROTO && STAGE) {
    const stage = async () => {
      for (let i = 0; i < 20; i++) {
        const st = await page.evaluate((s) => window.__sim.eval(s), STAGE_SRC);
        if (st.placed === st.total) break;
        await sleep(1000);
      }
      await sleep(3000);
      return setInterval(() => page.evaluate((s) => window.__sim.eval(s), STAGE_SRC).catch(() => {}), 1000);
    };
    const h = await stage();
    const res = {};
    for (let r = 0; r < PROTO_ROUNDS; r++) {
      for (const vName of PROTO) {
        await page.evaluate((x) => {
          window.__protoCand = x === 'off' ? undefined : x;
          Object.assign(window.__protoSkipped ?? {}, { hidden: 0, frustum: 0 });
        }, vName);
        await sleep(1500);
        const t = Math.round((Date.now() - t0) / 1000);
        const p = await pass(page, cdp, t);
        const sk = await page.evaluate(() => ({ ...(window.__protoSkipped ?? {}) }));
        const cand = p.cull ? p.cull.cand / Math.max(1, p.cull.frames) : null;
        (res[vName] ??= []).push({ cull: p.split.sys.cull, frame: p.split.frameMs, js: p.split.js, render: p.split.render, draws: p.route.draws, active: p.route.active, frames: p.split.frames, skipped: { hidden: sk.hidden / p.split.frames, frustum: sk.frustum / p.split.frames }, cand });
        log(`  proto ${vName} round ${r + 1}: cull ${p.split.sys.cull.toFixed(2)} frame ${p.split.frameMs.toFixed(0)} js ${p.split.js.toFixed(2)} render ${p.split.render.toFixed(1)}; draws ${p.route.draws} active ${p.route.active}; skipped/frame hidden ${(sk.hidden / p.split.frames).toFixed(1)} frustum ${(sk.frustum / p.split.frames).toFixed(1)}${cand != null ? `; candidates ${cand.toFixed(0)}` : ''}; frames ${p.split.frames}`);
      }
    }
    await page.evaluate(() => (window.__protoCand = undefined));
    // Picture check: same frame, every variant.
    const pics = [];
    for (let k = 0; k < 4; k++) {
      await page.evaluate((y) => (window.__susYaw = y), (k * Math.PI) / 2 + 0.3);
      await sleep(2500);
      pics.push(
        await page.evaluate(async (variants) => {
          const scene = window.__cs.view.scene;
          const engine = scene.getEngine();
          const loops = engine._activeRenderLoops.slice();
          engine.stopRenderLoop();
          const anim = scene.animationsEnabled;
          scene.animationsEnabled = false;
          const pn = performance.now.bind(performance);
          const dn = Date.now;
          const T = pn();
          const D = dn();
          performance.now = () => T;
          Date.now = () => D;
          const canvas = engine.getRenderingCanvas();
          // What mesh evaluation hands the renderer: each drawn mesh, the level of detail it draws, and the skeletons.
          const sigs = {};
          const sign = () => {
            const cam = scene.activeCamera;
            const am = scene.getActiveMeshes();
            const rows = [];
            for (let i = 0; i < am.length; i++) {
              const m = am.data[i];
              const lod = m._internalAbstractMeshDataInfo?._currentLOD?.get(cam)?.[0];
              rows.push(`${m.uniqueId}:${lod ? lod.uniqueId : '-'}`);
            }
            rows.sort();
            return { n: am.length, skeletons: scene._activeSkeletons?.length ?? -1, key: rows.join(',') };
          };
          const shot = (x, name) => {
            window.__protoCand = x === 'off' ? undefined : x;
            scene.render();
            sigs[name] = sign();
            return canvas.toDataURL('image/png');
          };
          const urls = [['off', shot('off', 'off')], ['off2', shot('off', 'off2')], ...variants.filter((x) => x !== 'off').flatMap((x) => [[x, shot(x, x)], [`${x}-b`, shot(x, `${x}-b`)]]), ['off3', shot('off', 'off3')]];
          window.__protoCand = undefined;
          performance.now = pn;
          Date.now = dn;
          scene.animationsEnabled = anim;
          for (const f of loops) engine.runRenderLoop(f);
          const px = async (u) => {
            const img = new Image();
            img.src = u;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const g = c.getContext('2d');
            g.drawImage(img, 0, 0);
            return g.getImageData(0, 0, c.width, c.height).data;
          };
          const base = await px(urls[0][1]);
          const out = {};
          for (const [name, u] of urls.slice(1)) {
            const d = await px(u);
            let diff = 0;
            let max = 0;
            for (let i = 0; i < d.length; i += 4) {
              const m = Math.max(Math.abs(d[i] - base[i]), Math.abs(d[i + 1] - base[i + 1]), Math.abs(d[i + 2] - base[i + 2]));
              if (m) diff++;
              if (m > max) max = m;
            }
            out[name] = { diffPx: diff, maxDelta: max, active: sigs[name].n, skeletons: sigs[name].skeletons, sameActiveAsOff: sigs[name].key === sigs.off.key };
          }
          return { pixels: base.length / 4, offActive: sigs.off.n, out };
        }, PROTO),
      );
      log(`  proto picture heading ${k}: ${JSON.stringify(pics[k])}`);
    }
    clearInterval(h);
    out.push({ proto: res, pics });
  }
  await ctx.close();
  return out;
}

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const all = [];
for (let m = 1; m <= MATCHES; m++) {
  const res = await oneMatch(browser, m);
  all.push(res);
  if (process.env.SUS_JSON) writeFileSync(process.env.SUS_JSON, JSON.stringify(all, null, 1));
  // What grew from the first pass to the last, in the collections (page and match) by name.
  const passes = res.filter((x) => x.coll);
  const a = passes[0];
  const z = passes[passes.length - 1];
  const grew = (x, y) =>
    Object.keys(y)
      .filter((k) => (y[k] ?? 0) - (x[k] ?? 0) >= 5)
      .map((k) => [k, x[k] ?? 0, y[k]])
      .sort((p, q) => q[2] - q[1] - (p[2] - p[1]))
      .slice(0, 25);
  log(`  match ${m} collections grown by 5+ (page): ${JSON.stringify(grew(a.coll, z.coll))}`);
  log(`  match ${m} collections grown by 5+ (match): ${JSON.stringify(grew(a.match.coll, z.match.coll))}`);
  log(`  match ${m} materials by name grown: ${JSON.stringify(grew(a.byName.materials, z.byName.materials))}`);
  log(`  match ${m} textures by name grown: ${JSON.stringify(grew(a.byName.textures, z.byName.textures))}`);
  log(`  match ${m} observers grown: ${JSON.stringify(Object.keys(z.obsBy).filter((k) => z.obsBy[k] !== (a.obsBy[k] ?? 0)).map((k) => [k, a.obsBy[k] ?? 0, z.obsBy[k]]))}`);
}
await browser.close();
stop();
process.exit(0);
