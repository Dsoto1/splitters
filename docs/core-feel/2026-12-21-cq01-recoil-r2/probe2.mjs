// CQ01-RECOIL R2 probe (lane A; from lane B's probe.mjs on proto/cq01-recoil 74d66017b, phase B only by default):
// split screen (?seats=2), the match on the page's thread, the page's clock frozen and stepped one 60 fps frame at a
// time. Seat 2 shoots in third person, seat 1 watches in first person from 3.4 m right, 2 m ahead. 5 single shots, then
// a burst. KICKOFF=1: the R2 kick switched off on the page (the animator's shotKicked made a no-op: main's animation).
//   CHROMIUM=... LOOK=core.aztecjaguar WEAPON=core.rifle KICKOFF= node probe2.mjs <url> <frameClock.mjs> <outdir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
const [base, clockPath, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const WEAPON = process.env.WEAPON || 'core.rifle';
const SPACING = Number(process.env.SPACING || 34);
// The shooter's spot on the arena's open floor (lane B's: 0,0), the camera clear of walls.
const AT = (process.env.AT || '0,0').split(',').map(Number);
const { installFrameClock } = await import(pathToFileURL(clockPath).href);
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
await ctx.addInitScript(() => { window.__realNow = performance.now.bind(performance); });
await ctx.addInitScript(() => {
  try { localStorage.setItem('tiletrigger.graphics', 'medium'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('cs.mapVote', '0'); } catch {}
});
await ctx.addInitScript(installFrameClock);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e.message).slice(0, 200)));
const sim = (fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
// CLEAN=1 (lane B's, probe.mjs on proto/cq01-recoil-combined): the other fighters disarmed and held in the far corner,
// so no hit reaction mixes with the kick.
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
await page.evaluate((w) => window.__give(w), WEAPON);
await page.waitForTimeout(500);
const placed = await sim((m, me, a) => {
  const w = [...me.weapons.values()].find((x) => x.def.id === a.weapon);
  const c = m.slots[a.second];
  c.weapons.set(me.current, { def: w.def, mag: w.def.magazine, reserve: w.def.reserveMax, alt: 0 });
  c.current = me.current;
  c.raiseTicks = 0;
  const p = { x: a.at[0], y: me.move.pos.y, z: a.at[1] };
  me.move = { ...me.move, pos: { ...p }, velY: 0, grounded: false };
  c.move = { ...c.move, pos: { x: p.x + 3.4, y: p.y, z: p.z + 2 }, velY: 0, grounded: true };
  return { p, q: c.move.pos, id: w.def.id, auto: w.def.auto, interval: w.def.fireIntervalTicks };
}, { second: slots[1], weapon: WEAPON, at: AT });
console.log('placed', JSON.stringify(placed));
if (process.env.LOOK) {
  await sim((m, me, a) => { for (const s of a.slots) { const c = m.slots[s]; m.swapLook(c, a.look); } return a.slots.map((s) => m.slots[s].look); }, { slots, look: process.env.LOOK }).then((l) => console.log('looks', l));
  await page.waitForFunction(([slots, look]) => slots.every((s) => { const a = window.__cs.view.avatars.get(s); return a?.anim?.trigger && String(a.specKey).includes(look) && a.root.getChildMeshes(false).some((m) => m.isEnabled() && m.getTotalVertices() > 0); }), [slots, process.env.LOOK], { timeout: 180000, polling: 500 }).catch(() => console.log('look wait timed out'));
  console.log('specKeys', JSON.stringify(await page.evaluate((slots) => slots.map((s) => window.__cs.view.avatars.get(s)?.specKey), slots)));
  await page.waitForTimeout(6000);
}
await page.waitForTimeout(1500);

await page.evaluate(([slots, kickOff]) => {
  const v = window.__cs.view;
  window.__log = [];
  const L = (o) => window.__log.push({ f: window.__frame ?? -1, ...o });
  const any = [...v.avatars.values()].find((a) => a.anim?.trigger);
  const proto = Object.getPrototypeOf(any.anim);
  const t = proto.trigger;
  proto.trigger = function (act) {
    let s = null;
    for (const [k, a] of v.avatars) if (a.anim === this) s = k;
    L({ k: 'trigger', s, act });
    return t.call(this, act);
  };
  // KICKOFF: the R2 kick never starts (main's animation); the shot clip and everything else as shipped.
  if (kickOff) proto.shotKicked = function () {};
  // The after-clip work's real time per body per frame (the frame clock freezes performance.now).
  const pose = proto.pose;
  proto.pose = function () {
    const t0 = window.__realNow();
    pose.call(this);
    this.__poseMs = (this.__poseMs ?? 0) + (window.__realNow() - t0);
    this.__poses = (this.__poses ?? 0) + 1;
  };
  const rf = v.remoteFlash.bind(v);
  v.remoteFlash = (slot, def, alt, off, gated, together) => { L({ k: 'flash', s: slot, gated }); return rf(slot, def, alt, off, gated, together); };
  const kk = v.kick.bind(v);
  v.kick = (def, alt, slot, gun) => { L({ k: 'kick', s: slot ?? null, seat: v.seat?.index ?? null }); return kk(def, alt, slot, gun); };
  const aa = v.avatarAction.bind(v);
  v.avatarAction = (slot, act) => { L({ k: 'avatarAction', s: slot, act }); return aa(slot, act); };
}, [slots, !!process.env.KICKOFF]);

const settle = (n) => page.evaluate((n) => {
  if (!window.__frameClock.frozen) return new Promise((r) => setTimeout(r, (n * 1000) / 60));
  for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 60);
}, n);
async function setup(shooter) {
  const watcher = 1 - shooter;
  const tp = await page.evaluate(() => [window.__cs.thirdPerson(), window.__couch.seats[0].viewState().thirdPerson]);
  if (tp[0] !== (shooter === 0)) await page.keyboard.press('KeyH');
  await page.evaluate((on) => { window.__couch.seats[0].thirdPerson = on; }, shooter === 1);
  await sim((m, me, a) => {
    const S = m.slots[a.s], W = m.slots[a.w];
    const p = { x: a.at[0], y: S.move.pos.y, z: a.at[1] };
    S.move = { ...S.move, pos: { ...p }, velY: 0, grounded: false };
    W.move = { ...W.move, pos: { x: p.x + 3.4, y: p.y, z: p.z + 2 }, velY: 0, grounded: false };
  }, { s: slots[shooter], w: slots[watcher], at: AT });
  console.log('disarmed', await disarm(slots));
  await settle(30);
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

async function phase(name, shooter) {
  const tp = await setup(shooter);
  console.log(name, 'thirdPerson [seat1, seat2]', tp);
  const key = shooter === 0 ? '__autoInput' : '__autoInput1';
  const plan = [];
  for (let i = 0; i < 5; i++) plan.push([20 + i * SPACING, 2]);
  const burstAt = 20 + 5 * SPACING + 10;
  plan.push([burstAt, 36]);
  const total = burstAt + 36 + 60;
  const keep = new Set();
  for (let f = 20; f < 32; f++) keep.add(f);
  for (let f = 20 + SPACING; f < 32 + SPACING; f++) keep.add(f);
  for (let f = burstAt; f < burstAt + 18; f++) keep.add(f);
  for (let f = burstAt + 30; f < burstAt + 66; f += 2) keep.add(f);
  if (process.env.ALLPICS) for (let f = 0; f < total; f++) keep.add(f);
  await page.evaluate(() => { if (!window.__frameClock.frozen) window.__frameClock.freeze(); });
  const rows = [];
  for (let f = 0; f < total; f++) {
    if (f % 5 === 0) await disarm(slots);
    const held = plan.some(([at, n]) => f >= at && f < at + n);
    const r = await page.evaluate(([f, key, held, slots, shooter, want]) => {
      window.__frame = f;
      window.__gripOn = true;
      window[key] = held ? { buttons: 2 } : { buttons: 0 };
      for (const s of slots) { const a = window.__cs.view.avatars.get(s); if (a?.anim) { a.anim.__poseMs = 0; a.anim.__poses = 0; } }
      const thrown = window.__frameClock.step(1000 / 60);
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
        if (joints) for (const n of ['spine_03', 'spine_02', 'clavicle_r', 'upperarm_r', 'hand_r', 'hand_l', 'neck_01']) { const j = joints.get(n); if (j) { j.computeWorldMatrix?.(true); J[n] = loc(j.getAbsolutePosition()); } }
        const g = (window.__gripOn ? v.gripReport().remote.find((x) => x.slot === s) : null) ?? null;
        const d = (p, q) => (p && q ? +(100 * Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toFixed(2) : null);
        // The flash's distance from the muzzle as drawn, only while it is on (a finished rig's root stays where it was).
        const rigOn = !!a.flashRig && a.flashRig.firedAt >= 0 && a.flashRig.pieces.some((p) => p.mesh.isEnabled());
        const flash = { rig: rigOn ? d(a.flashRig.root.position, mz) : null, star: a.flash?.isEnabled() ? d(a.flash.position, mz) : null };
        return { grip: g && { r: g.r === null ? null : +(g.r * 100).toFixed(1), l: g.l === null ? null : +(g.l * 100).toFixed(1), aheadR: g.aheadR === null ? null : +g.aheadR.toFixed(2) }, look: a.specKey, muzzle: loc(mz), J, clip: ov ? ov.clip.name : null, w: ov ? +ov.clip.weight.toFixed(2) : 0, kick: +(a.anim?.kickNow ?? 0).toFixed(3), poseMs: +(a.anim?.__poseMs ?? 0).toFixed(4), poses: a.anim?.__poses ?? 0, flash };
      });
      const cams = (v.seats ?? []).map((sv) => { const m = sv.camera.getWorldMatrix().m; return +Math.asin(Math.max(-1, Math.min(1, m[9]))).toFixed(4); });
      const rp = locals.map((l) => (l.gun ? [+l.gun.rp.toFixed(4), +l.gun.ry.toFixed(4)] : null));
      const o = { f, held, mag: locals.map(mag), pitch: inputs.map((i) => +i.pitch.toFixed(4)), rp, cams, av, thrown: thrown.length };
      if (want) {
        const canvas = v.scene.getEngine().getRenderingCanvas();
        const c = (window.__grab ??= Object.assign(document.createElement('canvas'), { width: 1280, height: 720 }));
        c.getContext('2d').drawImage(canvas, 0, 0, 1280, 720);
        o.png = c.toDataURL('image/png');
      }
      return o;
    }, [f, key, held, slots, shooter, keep.has(f)]);
    if (r.png) {
      writeFileSync(`${out}/${name}-f${String(f).padStart(3, '0')}.png`, Buffer.from(r.png.split(',')[1], 'base64'));
      delete r.png;
    }
    rows.push(r);
  }
  await page.evaluate((key) => { window[key] = { buttons: 0 }; }, key);
  const log = await page.evaluate(() => window.__log.splice(0));
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ shooter, slots, tp, plan, rows, log, weapon: WEAPON, kickOff: !!process.env.KICKOFF }, null, 0));
  console.log(name, 'frames', rows.length, 'log', log.length);
}
if (process.env.PHASE_A) { await phase('A-seat1-shoots', 0); await settle(60); }
await phase('B-seat2-shoots', 1);
writeFileSync(`${out}/errors.json`, JSON.stringify(errors));
console.log('errors', errors.length);
await browser.close();
