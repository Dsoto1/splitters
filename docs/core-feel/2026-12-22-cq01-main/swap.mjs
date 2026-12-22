// SWAP probe: probe.mjs with a pistol as well, swapped to and from right beside shots (see `phase`). 
// FIRST: with the clock frozen, step until the seat's input queue is empty before the first shot (CQ01-FIRST-SHOT).
// CQ01 third-person recoil probe (lane B weapons, investigation only; main f96af5d8a, client code = 180c00e284).
// Split screen (?seats=2), the match on the page's thread, the page's clock frozen and stepped one 60 fps frame at a
// time (e2e/frameClock.mjs), so each frame is read off the canvas as drawn. Phase A: seat 1 (the primary slot) shoots
// in third person, seat 2 watches in first person; phase B the other way round. Each phase: 5 single shots, then a
// burst. Per frame: rounds in the magazine, every anim.trigger() on each avatar, the overlay clip playing, the flashes
// drawn on each avatar, the gun's muzzle in its body's frame (the visible kick), the shooter's view pitch.
//   CHROMIUM=... node probe.mjs <url> <frameClock.mjs path> <outdir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
const [base, clockPath, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { installFrameClock } = await import(pathToFileURL(clockPath).href);
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
await ctx.addInitScript(() => {
  try { localStorage.setItem('tiletrigger.graphics', 'medium'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('cs.mapVote', '0'); } catch {}
});
await ctx.addInitScript(installFrameClock);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
const sim = (fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
// CLEAN=1: the other fighters disarmed and held in the far corner, so no hit reaction mixes with the kick.
const disarm = (mine) => process.env.CLEAN && sim((m, me, mine) => {
  let n = 0;
  for (const c of m.slots) { if (!c || mine.includes(c.slot ?? m.slots.indexOf(c))) continue; n++; for (const w of c.weapons?.values() ?? []) { w.mag = 0; w.reserve = 0; } if (c.move) c.move = { ...c.move, pos: { x: 16, y: c.move.pos.y, z: -16 + n * 1.5 } }; }
  return n;
}, mine);
await page.goto(`${base}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm&seats=2&bots=0`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && window.__couch?.seats?.[0]?.seat?.local?.alive, null, { timeout: 300000, polling: 500 });
await page.waitForTimeout(3000);
const slots = await page.evaluate(() => [window.__cs.slot, window.__couch.seats[0].seat.slot]);
console.log('slots', slots);

// Both hold the rifle; stand them 4 m apart on open ground, the shooter facing +z, the watcher looking at the shooter.
await page.evaluate(() => window.__give('core.rifle'));
await page.waitForTimeout(500);
const placed = await sim((m, me, a) => {
  const w = [...me.weapons.values()].find((x) => x.def.id === 'core.rifle');
  const c = m.slots[a.second];
  c.weapons.set(me.current, { def: w.def, mag: w.def.magazine, reserve: w.def.reserveMax, alt: 0 });
  c.current = me.current;
  const ps = [...me.weapons.entries()].find(([k, x]) => k !== me.current && x.def.id === 'core.pistol');
  if (!ps) throw new Error('no pistol: ' + [...me.weapons.values()].map((x) => x.def.id));
  for (const q of [me, c]) q.weapons.set(ps[0], { def: ps[1].def, mag: ps[1].def.magazine, reserve: ps[1].def.reserveMax, alt: 0 });
  c.raiseTicks = 0;
  const p = a.at ? { x: a.at[0], y: me.move.pos.y, z: a.at[1] } : { ...me.move.pos };
  me.move = { ...me.move, pos: { ...p }, velY: 0, grounded: false };
  c.move = { ...c.move, pos: { x: p.x + 3.4, y: p.y, z: p.z + 2 }, velY: 0, grounded: true };
  return { rifle: me.current, pistol: ps[0], p, q: c.move.pos, id: w.def.id, auto: w.def.auto, interval: w.def.fireIntervalTicks };
}, { second: slots[1], at: process.env.AT ? process.env.AT.split(',').map(Number) : null });
console.log('placed', JSON.stringify(placed));
if (process.env.LOOK) {
  await sim((m, me, a) => { for (const s of a.slots) { const c = m.slots[s]; m.swapLook(c, a.look); } return a.slots.map((s) => m.slots[s].look); }, { slots, look: process.env.LOOK }).then((l) => console.log('looks', l));
  // The look's model in for both before the clock is frozen.
  await page.waitForFunction(([slots, look]) => slots.every((s) => { const a = window.__cs.view.avatars.get(s); return a?.anim?.trigger && String(a.specKey).includes(look) && a.root.getChildMeshes(false).some((m) => m.isEnabled() && m.getTotalVertices() > 0); }), [slots, process.env.LOOK], { timeout: 180000, polling: 500 }).catch(() => console.log('look wait timed out'));
  console.log('specKeys', JSON.stringify(await page.evaluate((slots) => slots.map((s) => window.__cs.view.avatars.get(s)?.specKey), slots)));
  await page.waitForTimeout(6000);
}
await page.waitForTimeout(1500);

// Counters on every avatar: anim.trigger calls, the flashes drawn on them; the view's own kick calls.
await page.evaluate(([slots, diag]) => {
  window.__cq01diag = diag;
  const v = window.__cs.view;
  window.__log = [];
  const L = (o) => window.__log.push({ f: window.__frame ?? -1, ...o });
  // On the animator's prototype (an avatar's animator is rebuilt when its look changes): the slot found at call time.
  const any = [...v.avatars.values()].find((a) => a.anim?.trigger);
  const proto = Object.getPrototypeOf(any.anim);
  const t = proto.trigger;
  void 0;
  proto.trigger = function (act) {
    let s = null;
    for (const [k, a] of v.avatars) if (a.anim === this) s = k;
    L({ k: 'trigger', s, act });
    // DIAG=restart: a shot's clip started afresh every time (stopped first), not restartKept.
    if (diag === 'restart' && act === 'shoot') { const g = this.ch?.clips?.get('shoot'); if (g?.isStarted) { g.stop(); L({ k: 'diagStop', s }); } }
    const o = t.call(this, act);
    if (act === 'shoot') L({ k: 'sized', s, gun: this.weapon?.name ?? null, style: this.grip?.style ?? null, size: this.shotKickSize && { ...this.shotKickSize } });
    return o;
  };
  // DIAG=noik: the hands' IK weight held at 0 on every avatar (the arms as the clips have them; the gun still placed).
  if (diag === 'noik') for (const a of v.avatars.values()) if (a.anim) Object.defineProperty(a.anim, 'ik', { get: () => 0, set: () => {}, configurable: true });
  const rf = v.remoteFlash.bind(v);
  v.remoteFlash = (slot, def, alt, off, gated, together) => { L({ k: 'flash', s: slot, gated }); return rf(slot, def, alt, off, gated, together); };
  const kk = v.kick.bind(v);
  v.kick = (def, alt, slot, gun) => { L({ k: 'kick', s: slot ?? null, seat: v.seat?.index ?? null }); return kk(def, alt, slot, gun); };
  const aa = v.avatarAction.bind(v);
  v.avatarAction = (slot, act) => { L({ k: 'avatarAction', s: slot, act }); return aa(slot, act); };
}, [slots, process.env.DIAG || '']);

// Let the game run n frames: stepped once the clock is frozen, else waited for.
const settle = (n) => page.evaluate((n) => {
  if (!window.__frameClock.frozen) return new Promise((r) => setTimeout(r, (n * 1000) / 60));
  for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 60);
}, n);
const seatInput = (i) => (i === 0 ? 'window.__cs.input' : 'window.__couch.seats[0].seat.input');
async function setup(shooter, fp = false) {
  const watcher = 1 - shooter;
  // Third person for the shooter, first person for the watcher.
  // Seat 1's H toggles its third person; seat 2's session field is set directly.
  const tp = await page.evaluate(() => [window.__cs.thirdPerson(), window.__couch.seats[0].viewState().thirdPerson]);
  if (tp[0] !== (shooter === 0 && !fp)) await page.keyboard.press('KeyH');
  await page.evaluate((on) => { window.__couch.seats[0].thirdPerson = on; }, shooter === 1);
  // The shooter on the open spot, the watcher 3.4 m right and 2 m ahead.
  await sim((m, me, a) => {
    const S = m.slots[a.s], W = m.slots[a.w];
    const p = a.at ? { x: a.at[0], y: S.move.pos.y, z: a.at[1] } : { ...S.move.pos };
    S.move = { ...S.move, pos: { ...p }, velY: 0, grounded: false };
    W.move = { ...W.move, pos: { x: p.x + 3.4, y: p.y, z: p.z + 2 }, velY: 0, grounded: false };
  }, { s: slots[shooter], w: slots[watcher], at: process.env.AT ? process.env.AT.split(',').map(Number) : null });
  console.log('disarmed', await disarm(slots));
  await settle(30);
  // Facing: shooter along +z, slightly down; watcher at the shooter.
  const pos = await sim((m, me, a) => [m.slots[a[0]].move.pos, m.slots[a[1]].move.pos], slots);
  const S = pos[shooter], W = pos[watcher];
  const wy = Math.atan2(S.x - W.x, S.z - W.z);
  await page.evaluate(([si, wi, wy]) => {
    const inp = (i) => (i === 0 ? window.__cs.input : window.__couch.seats[0].seat.input);
    inp(si).yaw = 0; inp(si).pitch = -0.05;
    inp(wi).yaw = wy; inp(wi).pitch = -0.08;
  }, [shooter, watcher, wy]);
  await settle(90);
  return await page.evaluate(() => [window.__cs.thirdPerson(), window.__couch.seats[0].viewState().thirdPerson]);
}

async function phase(name, shooter, fp = false) {
  const tp = await setup(shooter, fp);
  if (process.env.QUICK) {
    const png = await page.evaluate(() => { window.__frameClock.frozen || window.__frameClock.freeze(); window.__frameClock.step(1000 / 60); const canvas = window.__cs.view.scene.getEngine().getRenderingCanvas(); const c = Object.assign(document.createElement('canvas'), { width: 960, height: 540 }); c.getContext('2d').drawImage(canvas, 0, 0, 960, 540); return c.toDataURL('image/png'); });
    writeFileSync(`${out}/${name}-quick.png`, Buffer.from(png.split(',')[1], 'base64'));
    console.log(name, 'quick', tp, JSON.stringify(await sim((m, me, a) => [m.slots[a[0]].move.pos, m.slots[a[1]].move.pos], slots)), JSON.stringify(await page.evaluate(() => window.__couch.seats[0].viewState())));
    return;
  }
  console.log(name, 'thirdPerson [seat1, seat2]', tp);
  const key = shooter === 0 ? '__autoInput' : '__autoInput1';
  // Script: a rifle shot, the pistol asked for on the next frame, the trigger tapped until it fires twice; the rifle asked
  // for on the frame after its second round, tapped until it fires twice; at rest, a shot and the swap on one frame, and back.
  const total = 420, keep = new Set(), plan = [];
  if (process.env.NOFREEZE) await page.evaluate(() => { window.__nofreeze = true; });
  else await page.evaluate(() => { if (!window.__frameClock.frozen) window.__frameClock.freeze(); });
  const rows = [];
  let step = 0, since = 0, last = null, tap = 0; const swaps = [];
  for (let f = 0; f < total; f++) {
    if (f % 5 === 0) await disarm(slots);
    const m = rows.at(-1)?.inv[shooter];
    if (m && last && (m.r < last.r || m.p < last.p)) since++;
    if (m) last = m;
    let held = false, want = null; const next = (w) => { want = w; step++; since = 0; swaps.push([f, w === placed.pistol ? 'pistol' : 'rifle']); };
    if (step === 0) { held = f >= 20 && f < 22; if (since >= 1) next(placed.pistol); }
    else if (step === 1) { held = (tap++ & 2) === 0; if (since >= 2) { next(placed.rifle); } }
    else if (step === 2) { held = (tap++ & 2) === 0; if (since >= 2) { held = false; step++; since = f; } }
    else if (step === 3) { if (f - since === 50) { held = true; next(placed.pistol); step = 4; since = 0; } }
    else if (step === 4) { held = (tap++ & 2) === 0 && f > swaps.at(-1)[0] + 4; if (since >= 2) { held = false; step = 5; since = f; } }
    else if (step === 5) { if (f - since === 50) { held = true; next(placed.rifle); step = 6; since = 0; } }
    else if (step === 6) { held = (tap++ & 2) === 0 && f > swaps.at(-1)[0] + 4; if (since >= 2) { held = false; step = 7; } }
    if (want !== null) await page.evaluate(([i, w]) => { (i === 0 ? window.__cs.input : window.__couch.seats[0].seat.input).slotRequest = w; }, [shooter, want === placed.pistol ? 1 : 3]);
    if (process.env.NOFREEZE) await page.evaluate((args) => { window.__frame = args[0]; window[args[1]] = args[2] ? { buttons: 2 } : { buttons: 0 }; return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))); }, [f, key, held]);
    const r = await page.evaluate(([f, key, held, slots, shooter, want, guns]) => {
      window.__frame = f;
      window.__gripOn = true;
      window[key] = held ? { buttons: 2 } : { buttons: 0 };
      const thrown = window.__nofreeze ? [] : window.__frameClock.step(1000 / 60);
      const v = window.__cs.view;
      const mag = (l) => l.inventory.get(l.held)?.[0] ?? -1;
      const locals = [window.__cs.local, window.__couch.seats[0].seat.local];
      const inputs = [window.__cs.input, window.__couch.seats[0].seat.input];
      const av = slots.map((s) => {
        const a = v.avatars.get(s);
        if (!a) return null;
        const mz = v.muzzleOf(s);
        const wm = a.root.getWorldMatrix().clone().invert().m;
        const loc = (p) => p && [p.x * wm[0] + p.y * wm[4] + p.z * wm[8] + wm[12], p.x * wm[1] + p.y * wm[5] + p.z * wm[9] + wm[13], p.x * wm[2] + p.y * wm[6] + p.z * wm[10] + wm[14]].map((x) => +x.toFixed(4));
        const ov = a.anim?.overlay;
        const J = {};
        const joints = a.anim?.ch?.joints;
        if (joints) for (const n of ['spine_03', 'spine_02', 'clavicle_r', 'upperarm_r', 'hand_r', 'head']) { const j = joints.get(n); if (j) { j.computeWorldMatrix?.(true); const p = j.getAbsolutePosition ? j.getAbsolutePosition() : null; J[n] = loc(p); } }
        const g = (window.__gripOn ? v.gripReport().remote.find((x) => x.slot === s) : null) ?? null;
        const mn = a.muzzle?.node; let gun = null; if (mn) { mn.computeWorldMatrix(true); const q = mn.getWorldMatrix().m, L = Math.hypot(q[8], q[9], q[10]); gun = [q[8] / L, q[9] / L, q[10] / L].map((x) => +x.toFixed(4)); }
        const fr = a.flashRig?.root, wmz = v.muzzleOf(s); const fl = wmz && fr?.isEnabled() && a.flashRig.root.getChildMeshes(false).some((m) => m.isEnabled()) ? +(100 * Math.hypot(fr.getAbsolutePosition().x - wmz.x, fr.getAbsolutePosition().y - wmz.y, fr.getAbsolutePosition().z - wmz.z)).toFixed(2) : null;
        const mW = (n) => n.computeWorldMatrix(true).m; let stock = null, fit = null; { const an = a.anim, sh = an?.grip?.shoulder; if (an?.weapon && sh) { const m = mW(an.weapon), p = { x: sh[0] * m[0] + sh[1] * m[4] + sh[2] * m[8] + m[12], y: sh[0] * m[1] + sh[1] * m[5] + sh[2] * m[9] + m[13], z: sh[0] * m[2] + sh[1] * m[6] + sh[2] * m[10] + m[14] }; stock = loc(p); fit = an.stockKept ? [an.stockKept.by.x, an.stockKept.by.y, an.stockKept.by.z].map((x) => +x.toFixed(4)) : null; } }
        return { stock, fit, gun, fl, grip: g && { r: g.r === null ? null : +(g.r * 100).toFixed(1), l: g.l === null ? null : +(g.l * 100).toFixed(1), aheadR: g.aheadR === null ? null : +g.aheadR.toFixed(2) }, look: a.specKey, muzzle: loc(mz), J, clip: ov ? ov.clip.name : null, w: ov ? +ov.clip.weight.toFixed(2) : 0, hidden: !!a.hiddenSelf };
      });
      const xh = [...document.querySelectorAll('[id="crosshair"], .crosshair')].map((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { x: +(r.left + r.width / 2).toFixed(3), y: +(r.top + r.height / 2).toFixed(3), w: +r.width.toFixed(3), h: +r.height.toFixed(3), shown: s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0 && r.width > 0, cls: e.className, st: e.getAttribute('style') }; });
      const camM = (v.seats ?? []).map((sv) => [...sv.camera.getWorldMatrix().m].map((x) => +x.toFixed(5)));
      const cams = (v.seats ?? []).map((sv) => { const m = sv.camera.getWorldMatrix().m; return +Math.asin(Math.max(-1, Math.min(1, m[9]))).toFixed(4); });
      const rp = locals.map((l) => (l.gun ? [+l.gun.rp.toFixed(4), +l.gun.ry.toFixed(4)] : null));
      const inv = locals.map((l) => ({ held: l.held, r: l.inventory.get(guns.rifle)?.[0], p: l.inventory.get(guns.pistol)?.[0] }));
      const out = { inv, gunOn: slots.map((s) => v.avatars.get(s)?.anim?.weapon?.name ?? null), xh, camM, tpAim: window.__cs.tpAim?.() ?? null, f, held, mag: locals.map(mag), pitch: inputs.map((i) => +i.pitch.toFixed(4)), rp, cams, av, thrown: thrown.length };
      if (want) {
        const canvas = v.scene.getEngine().getRenderingCanvas();
        const c = (window.__grab ??= Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }));
        c.getContext('2d').drawImage(canvas, 0, 0, 1280, 720);
        out.png = c.toDataURL('image/png');
      }
      return out;
    }, [f, key, held, slots, shooter, keep.has(f), placed]);
    if (r.png) {
      writeFileSync(`${out}/${name}-f${String(f).padStart(3, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
      delete r.png;
    }
    rows.push(r);
  }
  await page.evaluate((key) => { window[key] = { buttons: 0 }; }, key);
  const log = await page.evaluate(() => window.__log.splice(0));
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ shooter, slots, tp, swaps, placed, rows, log }, null, 0));
  console.log(name, 'frames', rows.length, 'log', log.length);
}
const ph = (process.env.PHASES ?? 'ABC').split('');
if (ph.includes('A')) { await phase('A-seat1-shoots', 0); await settle(60); }
if (ph.includes('B')) { await phase('B-seat2-shoots', 1); await settle(60); }
if (ph.includes('C')) await phase('C-seat1-first', 0, true);
writeFileSync(`${out}/errors.json`, JSON.stringify(errors));
await browser.close();
