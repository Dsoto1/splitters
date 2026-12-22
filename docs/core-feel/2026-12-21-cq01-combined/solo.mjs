// CQ01 solo: one player (?seats=1) shooting in third person; same script as probe.mjs's phases. Investigation only.
//   CHROMIUM=... LOOK=core.aztecjaguar node cq01-solo.mjs <url> <frameClock.mjs> <outdir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
const [base, clockPath, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { installFrameClock } = await import(pathToFileURL(clockPath).href);
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, serviceWorkers: 'block' });
await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'medium'); localStorage.setItem('tiletrigger.sim', 'main'); if (location.search.includes('nocalm')) localStorage.setItem('tiletrigger.reduceFlashing', '0'); localStorage.setItem('cs.mapVote', '0'); } catch {} });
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
await page.goto(`${base}/?test=1&god=1&name=Tester&offline=arena&gamemode=core.tdm&bots=0${process.env.LOUD ? '&nocalm=1' : ''}`);
await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 300000, polling: 500 });
await page.waitForTimeout(3000);
const slot = await page.evaluate(() => window.__cs.slot);
await page.evaluate(() => window.__give('core.rifle'));
await page.waitForTimeout(500);
await sim((m, me) => { me.move = { ...me.move, pos: { x: 0, y: me.move.pos.y, z: 0 }, velY: 0, grounded: false }; });
if (process.env.LOOK) {
  await sim((m, me, look) => m.swapLook(me, look), process.env.LOOK);
  await page.waitForFunction(([s, look]) => { const a = window.__cs.view.avatars.get(s); return a?.anim?.trigger && String(a.specKey).includes(look); }, [slot, process.env.LOOK], { timeout: 180000, polling: 500 }).catch(() => console.log('look wait timed out'));
  await page.waitForTimeout(6000);
}
if (!(await page.evaluate(() => window.__cs.thirdPerson()))) await page.keyboard.press('KeyH');
await page.evaluate(() => { window.__cs.input.yaw = 0; window.__cs.input.pitch = -0.05; });
await page.waitForTimeout(2000);
await page.evaluate((slot) => {
  const v = window.__cs.view;
  window.__log = [];
  const L = (o) => window.__log.push({ f: window.__frame ?? -1, ...o });
  const proto = Object.getPrototypeOf(v.avatars.get(slot).anim);
  const t = proto.trigger;
  proto.trigger = function (act) { let s = null; for (const [k, a] of v.avatars) if (a.anim === this) s = k; L({ k: 'trigger', s, act }); return t.call(this, act); };
  const kk = v.kick.bind(v);
  v.kick = (def, alt, s, gun) => { L({ k: 'kick', s: s ?? null }); return kk(def, alt, s, gun); };
  const aa = v.avatarAction.bind(v);
  v.avatarAction = (s, act) => { L({ k: 'avatarAction', s, act }); return aa(s, act); };
}, slot);
const tp = await page.evaluate(() => window.__cs.thirdPerson());
console.log('slot', slot, 'thirdPerson', tp);
const plan = [];
for (let i = 0; i < 5; i++) plan.push([20 + i * 34, 2]);
plan.push([200, 36]);
const keep = new Set([20, 21, 22, 23, 24, 25, 200, 203, 206, 209, 212, 215, 218]);
await page.evaluate(() => { if (!window.__frameClock.frozen) window.__frameClock.freeze(); });
const rows = [];
for (let f = 0; f < 296; f++) {
  if (f % 5 === 0) await disarm([slot]);
  const held = plan.some(([at, n]) => f >= at && f < at + n);
  const r = await page.evaluate(([f, held, slot, want]) => {
    window.__frame = f;
    window.__autoInput = held ? { buttons: 2 } : { buttons: 0 };
    window.__frameClock.step(1000 / 60);
    const v = window.__cs.view, l = window.__cs.local;
    const a = v.avatars.get(slot);
    const wm = a.root.getWorldMatrix().clone().invert().m;
    const loc = (p) => p && [p.x * wm[0] + p.y * wm[4] + p.z * wm[8] + wm[12], p.x * wm[1] + p.y * wm[5] + p.z * wm[9] + wm[13], p.x * wm[2] + p.y * wm[6] + p.z * wm[10] + wm[14]].map((x) => +x.toFixed(4));
    const J = {};
    for (const n of ['spine_03', 'clavicle_r', 'upperarm_r', 'hand_r']) { const j = a.anim?.ch?.joints?.get(n); if (j) { j.computeWorldMatrix?.(true); J[n] = loc(j.getAbsolutePosition()); } }
    const s = slot; const mn = a.muzzle?.node; let gun = null; if (mn) { mn.computeWorldMatrix(true); const q = mn.getWorldMatrix().m, L = Math.hypot(q[8], q[9], q[10]); gun = [q[8] / L, q[9] / L, q[10] / L].map((x) => +x.toFixed(4)); }
        const fr = a.flashRig?.root, wmz = v.muzzleOf(s); const fl = wmz && fr?.isEnabled() && a.flashRig.root.getChildMeshes(false).some((m) => m.isEnabled()) ? +(100 * Math.hypot(fr.getAbsolutePosition().x - wmz.x, fr.getAbsolutePosition().y - wmz.y, fr.getAbsolutePosition().z - wmz.z)).toFixed(2) : null;
    const g = v.gripReport().remote.find((x) => x.slot === s);
    const ov = a.anim?.overlay;
    const cam = v.scene.activeCamera.getWorldMatrix().m;
    const mW = (n) => n.computeWorldMatrix(true).m; let stock = null, fit = null; { const an = a.anim, sh = an?.grip?.shoulder; if (an?.weapon && sh) { const m = mW(an.weapon), p = { x: sh[0] * m[0] + sh[1] * m[4] + sh[2] * m[8] + m[12], y: sh[0] * m[1] + sh[1] * m[5] + sh[2] * m[9] + m[13], z: sh[0] * m[2] + sh[1] * m[6] + sh[2] * m[10] + m[14] }; stock = loc(p); fit = an.stockKept ? [an.stockKept.by.x, an.stockKept.by.y, an.stockKept.by.z].map((x) => +x.toFixed(4)) : null; } }
        const xh = [...document.querySelectorAll('[id="crosshair"], .crosshair')].map((e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return { x: +(r.left + r.width / 2).toFixed(3), y: +(r.top + r.height / 2).toFixed(3), w: +r.width.toFixed(3), h: +r.height.toFixed(3), shown: s.display !== 'none' && s.visibility !== 'hidden' && +s.opacity > 0 && r.width > 0, cls: e.className, st: e.getAttribute('style') }; });
      const camM = [{ camera: v.scene.activeCamera }].map((sv) => [...sv.camera.getWorldMatrix().m].map((x) => +x.toFixed(5)));
      const o = { stock, fit, xh, camM, gun, fl, grip: g && { r: g.r === null ? null : +(g.r * 100).toFixed(1), l: g.l === null ? null : +(g.l * 100).toFixed(1) }, f, held, mag: l.inventory.get(l.held)?.[0] ?? -1, rp: l.gun ? [+l.gun.rp.toFixed(4), +l.gun.ry.toFixed(4)] : null, pitch: +window.__cs.input.pitch.toFixed(4), cam: +Math.asin(Math.max(-1, Math.min(1, cam[9]))).toFixed(4), tpAim: window.__cs.tpAim?.() ?? null, muzzle: loc(v.muzzleOf(slot)), J, clip: ov ? ov.clip.name : null, w: ov ? +ov.clip.weight.toFixed(2) : 0, look: a.specKey };
    if (want) { const c = (window.__grab ??= Object.assign(document.createElement('canvas'), { width: 1280, height: 720 })); c.getContext('2d').drawImage(v.scene.getEngine().getRenderingCanvas(), 0, 0, 1280, 720); o.png = c.toDataURL('image/jpeg', 0.85); }
    return o;
  }, [f, held, slot, keep.has(f)]);
  if (r.png) { writeFileSync(`${out}/solo-f${String(f).padStart(3, '0')}.jpg`, Buffer.from(r.png.split(',')[1], 'base64')); delete r.png; }
  rows.push(r);
}
const log = await page.evaluate(() => window.__log.splice(0));
writeFileSync(`${out}/solo.json`, JSON.stringify({ slot, tp, plan, rows, log }));
writeFileSync(`${out}/errors.json`, JSON.stringify(errors));
console.log('frames', rows.length, 'log', log.length, 'errors', errors.length);
await browser.close();
