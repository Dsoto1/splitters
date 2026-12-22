// The B1 evening's drill (LAGCOMP-ROUND; docs/perf/2026-12-21-lagcomp-b1): one person shoots, the other seat's body runs
// to cover and back by itself, and the page counts. A plain script with no imports, added to the index.html of BOTH
// builds before the game's own scripts by the local server; the builds' files stay as they are.
//
//   /?offline=iron_compound&gamemode=core.deathmatch&seats=2&bots=1&look=core.dale&drill=1&shooter=1|2&fps=30|60
//   &runner=hand   a second person runs (shooter=1: with the controller; shooter=2: with mouse and keys, and the
//                  shooter has the controller)
//   &look2=<id>    the second player's character (the game's address has one for the first only)
//   &rounds=60     how many rounds a run has
//   &seed=n        the runner's uneven moments (else by the clock)
//
// With the runner by itself the mouse drives the shooter in both seats (for seat 2 its look and buttons are handed on in
// the same frame), so the two seat orders can be shot with the same mouse. A controller works in seat 2 as well.
//
// No ?test=1: the match, its worker, the frame clock and the frame cap (Options → Display, set here from &fps) are the
// game's own. The drill reads the page's own debug handles (__cs, __couch, __sim), which every build has, and changes
// this in the match, the same in both builds: no time or score limit, both players' health filled each tick, the
// shooter's spare ammunition kept full, and the shooter put back in place as each run starts.
// AIM ASSIST IS OFF for both seats while the drill runs. The game gives it to a player on a controller, and it takes the
// second seat for one even while the mouse drives it: it would turn that seat's crosshair onto the runner and not the
// first seat's, and the two seat orders could not be compared.
//
// WHAT IT COUNTS, by the match's own code:
//   fired, hit          the shooter's rounds; those that struck the runner.
//   onBody, onBodyHit   rounds with the crosshair on the runner AS LAST DRAWN before the input was read, and in sight of
//                       that camera: within 0.4 m of the middle and 0.45 to 1.7 m up (the rectangle of the report's
//                       aims; its edges are beside the body, so a perfect score is not 100). Those that struck.
//   afterCover          hits while the runner was already fully behind cover for the shooter's eye on the host (none of
//                       12 points over the body in sight), where the match had them at the end of the last whole tick.
//   paired*             every round is judged twice, the same bullet with the same spread at the same moment: at today's
//                       stamp (the tick of the frame that read the input) and at B1's (that of the frame drawn before
//                       it). Whichever build runs, it sends one of the two; the other is worked out. pairedToday and
//                       pairedB1 are the hits among the onBody rounds; pairedAfterCover* among all of them.
// `stampOff` counts rounds that reached the match with another tick than the shooting seat's frame was given: 0.
// The end of a run goes to window.__trialBuild.home + '/result', JSON as text/plain (so the browser asks no permission
// first). window.__trialBuild = { name: 'today' | 'b1', sha, home } has to be set before this script: which of the two
// stamps a build sends is read from its name.
(() => {
  const q = new URLSearchParams(location.search);
  if (q.get('drill') !== '1') return;
  const FPS = q.get('fps') === '30' ? 30 : 60;
  const SHOOTER = q.get('shooter') === '2' ? 1 : 0; // the seat, from 0
  const RUNNER = 1 - SHOOTER;
  const HAND = q.get('runner') === 'hand';
  const ROUNDS = Math.max(1, Number(q.get('rounds')) || 60);
  const build = { name: 'unnamed', sha: '', home: 'http://127.0.0.1:5200', ...window.__trialBuild };
  // Read by the game as it starts.
  try {
    localStorage.setItem('tiletrigger.frameCap', String(FPS));
  } catch {
    // Private window: the game's default, 60; the card shows what is measured.
  }
  // The game asks "Leave this game?" when a page with a match in it closes: not for the card's own link back.
  let leaving = false;
  addEventListener('beforeunload', (e) => { if (leaving) e.stopImmediatePropagation(); }, true);
  // Player 2's character goes into the message that seats them, where the game's own Split screen menu puts it.
  const look2 = q.get('look2');
  if (look2) {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (m) {
      if (m?.k === 'seat' && m.i === 1 && !m.look) m.look = look2;
      return post.apply(this, arguments);
    };
  }
  let s = (Number(q.get('seed')) || Date.now()) >>> 0;
  const random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);

  // Iron Compound: the lane past the flatbed truck. The runner turns somewhere in the open and stops behind the cab.
  const EYE = [74, -30], LANE = -21, OPEN = [57.5, 62], HIDDEN = 69;

  const api = (window.__drill = { done: false, result: null, rounds: [], frame: () => null });

  /** In the match (its worker): every round judged at each stamp it could carry. */
  const install = (m, me, [shooter, target, eyeAt, lane]) => {
    const g = globalThis;
    m.rules.scoreLimit = 0;
    m.rules.timeLimitSeconds = 0;
    m.phaseEndTick = m.tick + 60 * 60 * 60 * 5;
    const put = (slot, x, z) => void (m.slots[slot].move = { pos: { x, y: 0.2, z }, velY: 0, grounded: false });
    g.__drillPlace = () => put(shooter, eyeAt[0], eyeAt[1]);
    g.__drillPlace();
    put(target, 60, lane);
    const clear = (a, b) => {
      const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, len = Math.hypot(d.x, d.y, d.z);
      const h = m.physics.raycastNormal(a, { x: d.x / len, y: d.y / len, z: d.z / len }, len);
      return !h || h.dist >= len - 0.05;
    };
    g.__drillClear = (pairs) => pairs.map(([a, b]) => clear({ x: a[0], y: a[1], z: a[2] }, { x: b[0], y: b[1], z: b[2] }));
    const seen = (eye, p) => { for (const y of [0.3, 0.9, 1.3, 1.65]) for (const dx of [-0.3, 0, 0.3]) if (clear(eye, { x: p.x + dx, y: p.y + y, z: p.z })) return true; return false; };
    const seg = m.bulletSegment, fly = m.flyTick, fireB = m.fireBullets, reload = m.advanceReload;
    const zone = (r) => (!r || r.victim?.slot !== target ? '-' : 'thlas'[r.zone] ?? '?');
    const shots = (g.__drillShots = []);
    let shot = null, judging = false, cur = null;
    const judge = (c, b, from, to, lag) => {
      const nb = { ...b, pos: { ...b.pos }, vel: { ...b.vel }, marks: [], born: m.tick };
      let end = seg.call(m, nb, from, to, m.targetsFor(c, m.tick - lag));
      for (let k = 1; !end && k <= Math.max(1, lag); k++) end = fly.call(m, nb, m.targetsFor(c, m.tick - lag + k));
      return zone(end);
    };
    m.fireBullets = function (c, def, gp, eye, aim, spread, viewTick) {
      if (c.slot !== shooter) return fireB.apply(this, arguments);
      // (The last whole tick's places: within a tick the match moves one player before the other.)
      const at = [];
      for (const e of m.history) { const p = e?.at?.get(target); if (p && e.tick < m.tick) at.push([e.tick, p.x, p.y, p.z]); }
      at.sort((a, b) => b[0] - a[0]);
      const e0 = m.eyeOf(c), last = at[0];
      let gone = 0;
      if (last && !seen(e0, { x: last[1], y: last[2], z: last[3] })) for (gone = 1; gone < at.length; gone++) { const p = at[gone]; if (seen(e0, { x: p[1], y: p[2], z: p[3] })) break; }
      shot = { tick: m.tick, seq: cur?.seq ?? null, sent: viewTick, gone, struck: '-', by: null };
      shots.push(shot);
      try { return fireB.apply(this, arguments); } finally { shot = null; }
    };
    m.bulletSegment = function (b, a, c) {
      if (shot && !judging && !shot.by) {
        // One letter for each tick back, 0 to 18 (the match's own limit). The judging leaves the match as it was.
        judging = true;
        const note = m.noteTargetHit, body = m.damageMountBody;
        m.noteTargetHit = () => {};
        m.damageMountBody = () => true;
        try { shot.by = ''; for (let lag = 0; lag <= 18; lag++) shot.by += judge(b.by, b, a, c, lag); } finally { m.noteTargetHit = note; m.damageMountBody = body; judging = false; }
      }
      const r = seg.apply(this, arguments);
      if (shot && !judging && r && shot.struck === '-') shot.struck = zone(r);
      return r;
    };
    m.advanceReload = function (c) {
      if (c.slot === shooter || c.slot === target) c.health = c.maxHealth;
      if (c.slot === shooter) {
        if (!c.queue.drilled) { const line = c.queue; line.drilled = true; line.shift = function () { const i = Array.prototype.shift.call(this); if (i) cur = i; return i; }; }
        for (const w of c.weapons.values()) if (w?.def?.reserveMax) w.reserve = w.def.reserveMax;
      }
      return reload.apply(this, arguments);
    };
    return m.tick;
  };

  const frames = new Map(); // by number: the stamp today's build puts on its inputs, and what it drew
  const madeIn = new Map(); // an input's number → the frame that made it
  let n = 0, cs = null, seats = null, slots = null, started = 0, drew = 0, card = null, busy = false;
  const rounds = api.rounds, waiting = new Map();
  const isB1 = () => build.name === 'b1';
  const sim = (fn, arg) => window.__sim.eval(fn.toString(), arg);
  const seatOf = (i) => (i ? seats[0].seat : { local: cs.local, input: cs.input });
  const key = (i) => (i ? '__autoInput1' : '__autoInput');

  /** The runner: into cover, a wait there, out again to a new turning point, now and then a short stop. */
  const run = { to: HIDDEN, until: 0, yaw: Math.PI / 2 };
  const drive = (now) => {
    const { local, input } = seatOf(RUNNER);
    const p = local?.state?.pos;
    if (!p) return;
    const dx = run.to - p.x;
    let forward = 1;
    if (Math.abs(dx) < 0.35) {
      if (!run.until) run.until = now + (run.to === HIDDEN ? 500 + 1900 * random() : 600 * random());
      forward = 0;
      if (now >= run.until) {
        run.until = 0;
        if (run.to === HIDDEN) run.to = OPEN[0] + (OPEN[1] - OPEN[0]) * random();
        else { run.to = HIDDEN; void sim(() => globalThis.__drillPlace()); }
      }
    }
    run.yaw = Math.atan2(run.to - p.x, LANE - p.z);
    input.yaw = run.yaw;
    input.pitch = 0;
    window[key(RUNNER)] = { forward, buttons: 0 };
  };

  // The mouse for the second seat: pressed until an input has taken it, so a quick click is never lost.
  const mouse = { fire: false, aim: false, taken: true };
  const mouseShoots = SHOOTER === 1 && !HAND;
  if (mouseShoots) {
    // (Kept from the first seat, who only runs: it would fire and aim as well. The click that captures the mouse is the game's.)
    addEventListener('mousedown', (e) => { if (!document.pointerLockElement) return; e.stopImmediatePropagation(); if (e.button === 0) { mouse.fire = true; mouse.taken = false; } if (e.button === 2) mouse.aim = true; hand(); }, true);
    addEventListener('mouseup', (e) => { if (mouse.used && document.pointerLockElement) e.stopImmediatePropagation(); if (e.button === 0) mouse.fire = false; if (e.button === 2) mouse.aim = false; if (mouse.used) hand(); }, true);
  }
  const hand = () => { mouse.used = true; window[key(1)] = { forward: 0, buttons: (mouse.fire || !mouse.taken ? 2 : 0) | (mouse.aim ? 8 : 0), zoom: mouse.aim }; };

  /** Notes which frame made each of the shooter's inputs. */
  const watch = (local) => {
    if (!local || local.drilled) return;
    local.drilled = true;
    const tick = local.tick;
    local.tick = function () {
      const r = tick.apply(this, arguments);
      if (r?.input) madeIn.set(r.input.seq, n);
      if (mouseShoots && mouse.used && !mouse.taken) { mouse.taken = true; hand(); }
      return r;
    };
  };

  /** A round's two stamps, once the frame after it is known (a B1 build sends today's stamp a frame later). */
  const settle = async () => {
    if (busy) return;
    busy = true;
    try {
      for (const r of await sim(() => globalThis.__drillShots.splice(0))) waiting.set(r.tick, r);
      const ready = [];
      for (const [k, r] of waiting) {
        const f = madeIn.get(r.seq), was = frames.get(f - 1), before = frames.get(f - 2), is = frames.get(f), next = frames.get(f + 1);
        if (f !== undefined && !next && n - f < 3) continue;
        waiting.delete(k);
        const today = isB1() ? next?.stamp : is?.stamp, b1 = isB1() ? is?.stamp : was?.stamp;
        if (today === undefined || b1 === undefined || !r.by || !was?.at) { api.lost = (api.lost ?? 0) + 1; continue; }
        // The crosshair against the body in the frame drawn before: where it crosses the upright plane through them.
        const [cx, cy, cz] = was.cam, [ux, uy, uz] = was.dir, [bx, by, bz] = was.at;
        const h = Math.hypot(bx - cx, bz - cz), nx = (bx - cx) / h, nz = (bz - cz) / h, along = ux * nx + uz * nz, t = h / along;
        const side = (cx + ux * t - bx) * nz - (cz + uz * t - bz) * nx, up = cy + uy * t - by;
        const on = along > 0 && Math.abs(side) <= 0.4 && up >= 0.45 && up <= 1.7;
        ready.push({ r, today, b1, stamp: is?.stamp, side, up, on, x: bx, step: before?.at ? bx - before.at[0] : 0, moving: was.moving, line: [was.cam, [cx + ux * t, cy + uy * t, cz + uz * t]] });
      }
      if (!ready.length) return;
      const clear = await sim((m, me, pairs) => globalThis.__drillClear(pairs), ready.map((x) => x.line));
      ready.forEach((x, i) => {
        const at = (stamp) => x.r.by[Math.max(0, Math.min(18, x.r.tick - stamp))];
        rounds.push({ tick: x.r.tick, sent: x.r.sent, today: x.today, b1: x.b1, hitToday: at(x.today), hitB1: at(x.b1), struck: x.r.struck, asSent: at(x.r.sent), onBody: x.on && clear[i], side: +x.side.toFixed(3), up: +x.up.toFixed(3), gone: x.r.gone, moving: x.moving, stamp: x.stamp, x: +x.x.toFixed(2), step: +x.step.toFixed(3) });
      });
      if (rounds.length >= ROUNDS) finish();
    } finally {
      busy = false;
      show();
    }
  };

  const tally = () => {
    const c = (f) => rounds.filter(f).length;
    return {
      build: build.name, sha: build.sha, shooter: SHOOTER + 1, runner: HAND ? 'hand' : 'self', fps: FPS,
      fpsMeasured: started && drew ? +((drew * 1000) / (performance.now() - started)).toFixed(1) : 0,
      fired: rounds.length,
      hit: c((r) => r.struck !== '-'),
      onBody: c((r) => r.onBody),
      onBodyHit: c((r) => r.onBody && r.struck !== '-'),
      afterCover: c((r) => r.gone > 0 && r.struck !== '-'),
      pairedToday: c((r) => r.onBody && r.hitToday !== '-'),
      pairedB1: c((r) => r.onBody && r.hitB1 !== '-'),
      pairedAfterCoverToday: c((r) => r.gone > 0 && r.hitToday !== '-'),
      pairedAfterCoverB1: c((r) => r.gone > 0 && r.hitB1 !== '-'),
      firedAfterCover: c((r) => r.gone > 0),
      // (Rounds whose judgement at the stamp sent is not what the match did, and rounds that couldn't be paired: 0.)
      unlike: c((r) => r.asSent !== r.struck),
      stampOff: c((r) => r.sent !== r.stamp),
      lost: api.lost ?? 0,
    };
  };

  const finish = async () => {
    if (api.done || !rounds.length) return;
    api.done = true;
    if (!HAND) window[key(RUNNER)] = { forward: 0, buttons: 0 };
    api.result = { ...tally(), rounds };
    document.exitPointerLock?.();
    show();
    try {
      const res = await fetch(`${build.home}/result`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(api.result) });
      api.sent = res.ok;
      if (!res.ok) api.why = (await res.text()).slice(0, 200);
    } catch {
      api.sent = false;
    }
    show();
  };

  function show() {
    if (!card) {
      card = document.createElement('div');
      card.id = 'drill-card';
      card.style.cssText = 'position:fixed;right:12px;top:50%;transform:translateY(-50%);z-index:9999;min-width:190px;padding:10px 12px;background:rgba(12,18,28,.88);color:#e8eef6;font:13px/1.5 system-ui,sans-serif;border-radius:6px;pointer-events:none';
      const text = document.createElement('div');
      text.style.whiteSpace = 'pre-line';
      const back = document.createElement('a');
      back.href = `${build.home}/`;
      back.textContent = 'Back to the start page';
      back.style.cssText = 'color:#9fc8ff;pointer-events:auto';
      back.addEventListener('click', () => { leaving = true; });
      card.append(text, back);
      document.body.append(card);
    }
    const t = api.result ?? tally();
    const slow = t.fpsMeasured && t.fpsMeasured < FPS * 0.93 ? ' (below the cap)' : '';
    const head = `${build.name === 'b1' ? 'B1' : build.name === 'today' ? 'Today' : build.name} · seat ${t.shooter} shoots\n${t.fpsMeasured || '–'} of ${FPS} frames a second${slow}\n`;
    card.firstChild.textContent = api.done
      ? `${head}Done: ${t.fired} rounds, ${t.hit} hit\nOn the body: ${t.onBody}, counted ${t.onBodyHit}\nHits after cover: ${t.afterCover}\n${api.sent === undefined ? 'Saving…' : api.sent ? 'Saved.' : `Not saved: ${api.why ?? 'is the start program still running?'} Press Backspace to try again.`}`
      : !started ? `${head}Getting ready…`
      : `${head}Click, then shoot at the runner:\nat the body, not ahead of it.\n${t.fired} of ${ROUNDS} rounds\nBackspace: end here`;
  }

  addEventListener('keydown', (e) => {
    if (e.code !== 'Backspace' || !started) return;
    if (api.done && api.sent === false) { api.done = false; api.sent = undefined; }
    void finish();
  }, true);

  // Seat 2's controller, for a second person: a browser hides one until a button is pressed on the page, and the game
  // hands controllers out once, as the match comes up. One seen later is handed over here, as the game itself does it.
  const pad = () => {
    const input = window.__couch?.seats?.[0]?.seat?.input;
    if (!input || input.padChoice !== 'none') return;
    const g = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard');
    if (g) { input.padChoice = g.index; input.rebasePad(); }
  };
  if (HAND || q.get('pad') === '1') setInterval(pad, 250);

  const ready = () => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat?.local?.alive && window.__sim;
  const plainAim = () => {
    for (const i of [0, 1]) {
      const { input } = seatOf(i);
      if (input.mouse.aimAssist !== 'off') input.mouse = { ...input.mouse, aimAssist: 'off' };
    }
  };
  const wait = setInterval(async () => {
    if (!document.body) return;
    // (An unnamed build would give wrong pairs: say so instead.)
    if (build.name !== 'today' && build.name !== 'b1') { clearInterval(wait); show(); card.firstChild.textContent = 'This build has no name (window.__trialBuild): nothing is counted.'; return; }
    show();
    if (!ready()) return;
    clearInterval(wait);
    cs = window.__cs;
    seats = window.__couch.seats;
    slots = [cs.slot, seats[0].slot];
    await sim(install, [slots[SHOOTER], slots[RUNNER], EYE, LANE]);
    const view = cs.view, seat = seats[0].seat;
    Object.assign(seatOf(SHOOTER).input, { yaw: Math.atan2(62 - EYE[0], LANE - EYE[1]), pitch: 0 });
    let now = performance.now(), wasAt = null;
    plainAim();
    // The second seat's part of every frame: it is handed the frame's own stamp, the one both seats' inputs carry.
    const player = seats[0], frame = player.frame;
    player.frame = function (dt, at, stamp) {
      now = at;
      const f = frames.get(n) ?? {};
      frames.set(n, Object.assign(f, { stamp }));
      watch(seatOf(SHOOTER).local);
      if (mouseShoots) {
        // What the mouse turned the first seat (the runner, steered each frame) this frame turns the shooter instead.
        seat.input.yaw += cs.input.yaw - run.yaw;
        seat.input.pitch = Math.max(-1.5, Math.min(1.5, seat.input.pitch + cs.input.pitch));
        cs.input.yaw = run.yaw;
        cs.input.pitch = 0;
      }
      return frame.call(this, dt, at, stamp);
    };
    watch(seatOf(SHOOTER).local);
    view.scene.onBeforeCameraRenderObservable.add((cam) => {
      if (cam !== view.seats[SHOOTER].camera) return;
      const a = view.avatars.get(slots[RUNNER]);
      if (!a) return;
      const at = a.root.getAbsolutePosition(), w = cam.getWorldMatrix().m, c = cam.globalPosition;
      const f = frames.get(n) ?? {};
      frames.set(n, Object.assign(f, { at: [at.x, at.y, at.z], cam: [c.x, c.y, c.z], dir: [w[8], w[9], w[10]], moving: wasAt !== null && Math.abs(at.x - wasAt) > 0.01 }));
      wasAt = at.x;
    });
    view.scene.onAfterRenderObservable.add(() => {
      frames.delete(n - 600);
      n++;
      drew++;
      if (n % 600 === 0) for (const [k, f] of madeIn) if (f < n - 600) madeIn.delete(k);
      if (api.done) return;
      plainAim();
      if (!HAND) drive(now);
      if (n % Math.round(FPS / 3) === 0) void settle();
    });
    api.frame = () => ({ n, ...(frames.get(n - 1) ?? {}) });
    api.finish = finish;
    started = performance.now();
    drew = 0;
    show();
  }, 250);
})();
