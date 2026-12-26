// Runs in the game's own page, before the game: waits until the match has loaded, puts the camera at one place after the other and
// measures how long a picture takes until it is really finished. What it finds goes to start.mjs; the page around it is page.html.
(() => {
  const C = window.PHONE; // { step, copy, level ('own', 'low', 'high'), places, from, pictures, send?, stage?, others? }
  const now = () => performance.now();
  const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const tell = (m) => parent.postMessage({ phone: true, step: C.step, ...m }, location.origin);
  /** Until `f` gives something (looked at every `every` ms), or null after `s` seconds. */
  const until = (f, s, every = 100) => new Promise((ok) => {
    const t0 = now();
    const look = () => {
      let v = null;
      try { v = f(); } catch { /* not there yet */ }
      if (v) ok(v);
      else if (now() - t0 > s * 1000) ok(null);
      else setTimeout(look, every);
    };
    look();
  });
  async function send(path, body) {
    // (The private page, phone/page, has no computer beside it: it takes the numbers itself.)
    if (C.send) return C.send(path, { step: C.step, copy: window.__phoneCopy, ...body });
    for (let i = 0; ; i++) {
      try {
        const r = await fetch(`/-/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ step: C.step, copy: window.__phoneCopy, ...body }) });
        if (r.ok) return await r.json();
        throw new Error(await r.text());
      } catch (e) {
        if (i >= 5) throw e;
        await sleep(400 * 2 ** i);
      }
    }
  }
  let notes = 0;
  const note = (what) => { if (notes++ < 12) send('note', { what }).catch(() => {}); };
  addEventListener('error', (e) => note(`error: ${e.message ?? 'a file did not load'} ${e.filename ?? ''}:${e.lineno ?? ''}`));
  addEventListener('unhandledrejection', (e) => note(`rejected: ${e.reason?.message ?? e.reason}`));
  addEventListener('securitypolicyviolation', (e) => note(`kept from asking ${e.blockedURI}`));
  // The game's own words when a screen of its doesn't start (routeGuard.ts); its page then offers Retry and Back, and nobody is there to tap.
  let trouble = '';
  const complain = console.error.bind(console);
  console.error = (...a) => { if (/failed to load/.test(String(a[0]))) trouble = String(a[1]?.message ?? a[1] ?? a[0]).slice(0, 200); complain(...a); };
  const broken = () => { const e = document.getElementById('route-fail'); return e && !e.hidden && e.dataset.kind === 'failed'; };
  // The game asks before a match is left; nobody is there to answer.
  addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);

  // As on a first visit: the game picks the level and the scale for this phone (or Low, when this step asks for it).
  try {
    for (const k of ['setup', 'graphics', 'renderScale', 'frameCap', 'sim', 'optics']) localStorage.removeItem(`tiletrigger.${k}`);
    if (C.level !== 'own') localStorage.setItem('tiletrigger.graphics', C.level);
  } catch { note('no storage'); }
  // A scene of its own (`stage`: phone/page, make.mjs --scene): what it wants before the game starts.
  if (C.stage) window.SCENE.before();

  let view, scene, engine, gl, canvas;
  let draws = 0;
  let pose = null;
  let measuring = false;
  let quiet;
  const frames = [];

  async function load() {
    const gone = (id) => { const e = document.getElementById(id); return !e || e.hidden || getComputedStyle(e).display === 'none'; };
    const came = await until(() => (broken() ? 'broken' : window.__cs?.view && window.__cs.local?.inventory?.size > 0 && gone('loading-screen') && gone('boot')), 420);
    if (came === 'broken') throw new Error(`the game did not start: ${trouble || 'it gave no reason'}`);
    if (!came) throw new Error('the match did not load');
    const shown = now() / 1000;
    if (!(await until(() => window.__cs.phase() === 'playing', 120))) throw new Error('the match did not start');
    const playing = now() / 1000;
    if (window.__phoneCopy !== C.copy) throw new Error(`the wrong copy came: ${window.__phoneCopy}, not ${C.copy}`);
    view = window.__cs.view;
    scene = view.scene;
    engine = scene.getEngine();
    gl = engine._gl;
    canvas = engine.getRenderingCanvas();
    canvas.addEventListener('webglcontextlost', () => tell({ failed: 'the phone took the graphics away (context lost)' }));
    hold();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const store = (k) => { try { return localStorage.getItem(`tiletrigger.${k}`); } catch { return null; } };
    const game = {
      level: view.atmosphere?.quality ?? store('graphics') ?? 'unknown', scale: store('renderScale'), drawn: [engine.getRenderWidth(), engine.getRenderHeight()], page: [innerWidth, innerHeight], dpr: devicePixelRatio,
      chip: gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER), webgl: gl.getParameter(gl.VERSION), samples: gl.getParameter(gl.SAMPLES), touch: document.documentElement.classList.contains('touch'), match: window.__sim?.mode ?? null, secure: isSecureContext,
      entities: await window.__sim.eval('(m) => m.map.entities.length'),
    };
    if (C.stage) {
      const how = await Promise.race([window.SCENE.stage(C.stage).then(() => 'set'), sleep(90_000).then(() => 'late')]);
      if (how !== 'set') throw new Error(`the scene "${C.stage}" did not come together`);
    }
    await send('loaded', { load: { shown, playing }, game });
  }

  /** Nobody else in the match (unless the scene has others in it), nothing that moves by itself, and the game's own camera held where a place wants it (as tools/perf/client-perf.mjs does). */
  function hold() {
    const me = window.__cs.slot;
    const alone = () => window.__sim.eval('(m, me) => { for (const c of m.slots) if (c && c !== me && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 }); if (me) me.health = 100; return true; }').catch(() => {});
    if (!C.others) {
      alone();
      setInterval(alone, 1000);
    }
    const style = document.createElement('style');
    style.textContent = '#hud, #pause, #crosshair, #countdown, #toast, .toast { display: none !important; }';
    document.head.append(style);
    const counter = engine._drawCalls;
    const add = counter.addCount.bind(counter);
    counter.addCount = (n, f) => { draws += n; return add(n, f); };
    const setCamera = view.setCamera.bind(view);
    view.setCamera = (eye, yaw, pitch, fov, roll) => (pose ? setCamera(pose.eye, pose.yaw, pose.pitch, pose.fov, 0) : setCamera(eye, yaw, pitch, fov, roll));
    scene.particlesEnabled = false;
    /** Other players, and flames and smoke, out of the picture: how many it had to take out. */
    quiet = () => {
      let n = 0;
      if (!C.others) for (const [slot, a] of view.avatars ?? []) if (slot !== me) { if (a.root?.isEnabled()) n++; a.root?.setEnabled(false); a.placeholder?.setEnabled(false); a.ragdoll?.root?.setEnabled?.(false); }
      view.clearCorpses?.();
      for (const mesh of scene.meshes) if (mesh.isEnabled(false) && /^(gv_|sc_flame)/.test(mesh.name)) { mesh.setEnabled(false); n++; }
      return n;
    };
    // (Never while a place is measured: looking through every mesh would charge a fuller copy for this script's own work.)
    scene.onBeforeRenderObservable.add(() => { if (!measuring) quiet(); draws = 0; });
    scene.onAfterRenderObservable.add(() => {
      if (measuring) return;
      frames.push([draws, scene.getActiveMeshes().length, scene.meshes.length, scene.getActiveIndices() / 3, scene.materials.length]);
      if (frames.length > 200) frames.splice(0, 100);
    });
  }

  const middle = (a) => [...a].sort((p, q) => p - q)[Math.floor(a.length / 2)];
  /** The last eight pictures hold as much as the eight before them, on every count (within 1 %, or 2). */
  function steady() {
    if (frames.length < 16) return false;
    const late = frames.slice(-8);
    const early = frames.slice(-16, -8);
    return late[0].every((_, j) => { const a = middle(late.map((f) => f[j])); const b = middle(early.map((f) => f[j])); return Math.abs(a - b) <= Math.max(2, 0.01 * Math.max(a, b)); });
  }

  const pixel = new Uint8Array(4);
  const picture = () => { engine.beginFrame(); view.render(); engine.endFrame(); };
  /** One pixel of the picture asked back: the answer can't come before the graphics chip has finished it. */
  const finished = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  /** How fast the phone itself runs just now: a fixed piece of arithmetic, in ms, the quicker of two goes. A phone changes its pace for seconds or a minute and
   *  a half, whatever is drawn (results-2026-12-25.md); a place measured in such a moment says nothing about the map. */
  function pace() {
    let best = Infinity;
    for (let n = 0; n < 2; n++) {
      const t = now();
      let x = 1;
      for (let i = 0; i < 5e6; i++) x = (Math.imul(x ^ (x >>> 13), 1597334677) + i) | 0;
      best = Math.min(best, now() - t + (x === 1 ? 1e-9 : 0)); // (Its result is used, or the browser would leave the work out.)
    }
    return Math.round(best * 10) / 10;
  }
  /** The place drawn again and again for half a second or more, each picture finished before the next begins. */
  function draw() {
    quiet();
    measuring = true;
    for (let i = 0; i < 3; i++) { picture(); finished(); } // (The first ones may still build or upload something.)
    const took = [];
    const js = [];
    let d = 0;
    let tris = 0;
    const t0 = now();
    let t = t0;
    do {
      picture();
      const handed = now();
      finished();
      const done = now();
      js.push(handed - t);
      took.push(done - t);
      d += draws;
      tris += scene.getActiveIndices() / 3;
      t = done;
    } while ((t - t0 < 500 || took.length < 10) && (t - t0 < 4000 || took.length < 3));
    measuring = false;
    const woke = quiet();
    // The middle one of five stretches: one hiccup doesn't count, and a clock that only knows whole milliseconds (Safari's) is exact enough.
    const n = took.length;
    const stretch = (a) => { const s = Math.min(5, Math.floor(n / 2) || 1); return middle(Array.from({ length: s }, (_, i) => { const p = a.slice(Math.floor((i * n) / s), Math.floor(((i + 1) * n) / s)); return p.reduce((x, y) => x + y, 0) / p.length; })); };
    const round = (x, k = 1000) => Math.round(x * k) / k;
    return { ms: round(stretch(took)), js: round(stretch(js)), n, most: round(Math.max(...took), 10), draws: round(d / n, 10), tris: Math.round(tris / n), ...(woke ? { woke } : {}) };
  }
  /** A walk (`walk`: where it ends), 240 pictures long: every one finished, as it comes. Its mean, its longest picture, and how many took over 33.3 ms. */
  function stroll(p) {
    quiet();
    measuring = true;
    const from = { ...pose.eye };
    const took = [];
    const js = [];
    let d = 0;
    let tris = 0;
    let t = now();
    for (let i = 0; i < 240 && (i < 60 || took.reduce((a, b) => a + b, 0) < 20000); i++) {
      const w = i / 239;
      pose.eye = { x: from.x + (p.walk[0] - from.x) * w, y: from.y + (p.walk[1] - from.y) * w, z: from.z + (p.walk[2] - from.z) * w };
      picture();
      const handed = now();
      finished();
      const done = now();
      js.push(handed - t);
      took.push(done - t);
      d += draws;
      tris += scene.getActiveIndices() / 3;
      t = done;
    }
    measuring = false;
    const n = took.length;
    const mean = (a) => Math.round((a.reduce((x, y) => x + y, 0) / n) * 1000) / 1000;
    return { ms: mean(took), js: mean(js), n, most: Math.round(Math.max(...took) * 10) / 10, over: took.filter((x) => x > 1000 / 30).length, draws: Math.round((d / n) * 10) / 10, tris: Math.round(tris / n) };
  }
  const small = document.createElement('canvas');
  /** What the phone really drew: how bright and how varied it is, and in the first round a small picture. */
  function look() {
    picture();
    const w = 480;
    small.width = w;
    small.height = Math.round((w * canvas.height) / canvas.width);
    const g = small.getContext('2d', { willReadFrequently: true });
    g.drawImage(canvas, 0, 0, small.width, small.height);
    const px = g.getImageData(0, 0, small.width, small.height).data;
    let sum = 0, squares = 0, n = 0;
    for (let i = 0; i < px.length; i += 4 * 37) { const y = 0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]; sum += y; squares += y * y; n++; }
    const bright = sum / n;
    return { bright: Math.round(bright), varied: Math.round(Math.sqrt(Math.max(0, squares / n - bright * bright))), ...(C.pictures ? { picture: small.toDataURL('image/jpeg', 0.7) } : {}) };
  }

  async function place(k) {
    const p = C.places[k];
    // (`own`: the players' own cameras, four views on one screen.)
    const [dx, dy, dz] = p.own ? [0, 0, 1] : p.target.map((x, i) => x - p.eye[i]);
    const flat = Math.hypot(dx, dz);
    for (;;) {
      if (document.hidden) await until(() => !document.hidden, 36000, 500);
      let left = false;
      const leave = () => (left = true);
      document.addEventListener('visibilitychange', leave);
      pose = p.own ? null : { eye: { x: p.eye[0], y: p.eye[1], z: p.eye[2] }, yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, flat), fov: p.fov ?? 1.35 };
      const t0 = now();
      frames.length = 0;
      // Whatever this place asks for first (a file, a shader), then until the picture holds still.
      await until(() => frames.length >= 2 && scene.isReady() && !scene.isLoading, 20, 50);
      frames.length = 0;
      const settled = !!(await until(steady, 20, 30));
      const waited = Math.round(now() - t0);
      const before = pace();
      const took = p.walk ? stroll(p) : draw();
      const r = { k, ...took, pace: [before, pace()], ...look(), ...(C.stage && window.SCENE.tell ? window.SCENE.tell() : {}), settled, waited, at: Date.now(), fault: gl.getError() };
      await sleep(0); // (A screen that went dark meanwhile is only heard of now.)
      document.removeEventListener('visibilitychange', leave);
      if (!left && !document.hidden) return r;
      note(`the screen went dark or the page was left at place ${k + 1}: measured again`);
    }
  }

  C.leave = () => {
    try { window.__cs?.transport?.close?.(); } catch { /* it goes with the page */ }
    try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* it goes with the page */ }
  };
  (async () => {
    setInterval(() => tell({ alive: true }), 1000);
    await load();
    tell({ at: C.from });
    for (let k = C.from; k < C.places.length; k++) {
      await send('place', { place: await place(k) });
      tell({ at: k + 1 });
    }
    tell({ done: true });
  })().catch((e) => tell({ failed: String(e?.message ?? e) }));
})();
