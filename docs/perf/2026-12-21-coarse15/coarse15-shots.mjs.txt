// COARSE15 (proto/r03-anim, measurement only): what the coarse arm and gun detail from 15 m (now from 25 m) changes on
// screen. One seat on Maple Court's open lawn, two bots side by side at a run of distances, side on, holding a pistol, a
// rifle and the anti-materiel in turn, standing, running (back and forth on a circle round the seat, so the distance
// holds) and firing. Bot A is animated as on main (cached detail at 15-25 m: the grip fitted on every evaluation); bot B
// gets the prototype's coarse detail (window.__protoCoarse, __protoCoarseSlots; view.ts). Crops round each bot's hands,
// side by side. Two different bodies, so the pictures compare looks, not pixels; the same-instant numbers come from
// bot A: on each of its evaluations the prototype also works out where coarse would have put the gun and the support
// hand (characterAnimator.ts protoCoarseEmulate, window.__protoCoarseTruth) and this script takes the difference.
//
//   node tools/perf/coarse15-shots.mjs   (after a build of proto/r03-anim)
//   C15_DIST=<build folder> (default dist)  C15_DIR=<folder> (default ./coarse15-shots)  C15_SIZE=1920x1080
//   C15_D=15,18,22  C15_GUNS=core.duty_pistol,core.battle_rifle,core.anti_materiel  C15_MODES=stand,run,fire
//   C15_PARTS=stills,cross,scope  C15_SHARE=0.076 (B coarse below this share)  C15_VIDEO=1 (record the crossing)
//   CHROMIUM=<browser binary>
import { spawn } from 'node:child_process';
import { mkdirSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import sharp from 'sharp';
import { installFrameClock } from '../../e2e/frameClock.mjs';

const PORT = process.env.C15_PORT ?? '4336';
const CLIENT = `http://127.0.0.1:${PORT}`;
const DIR = process.env.C15_DIR ?? 'coarse15-shots';
const [VW, VH] = (process.env.C15_SIZE ?? '1920x1080').split('x').map(Number);
const DS = (process.env.C15_D ?? '15,18,22').split(',').map(Number);
const GUNS = (process.env.C15_GUNS ?? 'core.duty_pistol,core.battle_rifle,core.anti_materiel').split(',');
const MODES = (process.env.C15_MODES ?? 'stand,run,fire').split(',');
const PARTS = new Set((process.env.C15_PARTS ?? 'stills,cross,scope').split(','));
const SHARE = Number(process.env.C15_SHARE ?? 0.076);
// The page's own clock, stepped 1/60 s a frame once the bots are set (e2e/frameClock.mjs, the match on the page
// thread): what is recorded is what a player at 60 fps sees, however slowly this machine draws (C15_CLOCK=0: the wall
// clock).
const CLOCK = process.env.C15_CLOCK !== '0';
mkdirSync(DIR, { recursive: true });

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', '--outDir', process.env.C15_DIST ?? 'dist'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 120; i++) {
  if (await fetch(CLIENT).then((r) => r.ok, () => false)) break;
  await sleep(250);
}

const ROW = { one: [56, 0, 48], yaw: Math.PI / 2 };
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, ...(process.env.C15_VIDEO ? { recordVideo: { dir: `${DIR}/video`, size: { width: 960, height: 540 } } } : {}) });
if (CLOCK) await ctx.addInitScript(installFrameClock);
await ctx.addInitScript(([g, clock]) => {
  try {
    if (clock) localStorage.setItem('tiletrigger.sim', 'main');
    localStorage.setItem('tiletrigger.graphics', g);
    localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0');
    localStorage.setItem('tiletrigger.renderScale', 'sharp');
  } catch {}
}, [process.env.C15_GRAPHICS ?? 'medium', CLOCK]);
const page = await ctx.newPage();
let frozen = false;
/** `ms` of the game's time: stepped frames once the clock is frozen, else the wall clock. */
const wait = async (ms) => {
  if (!frozen) return sleep(ms);
  for (let left = Math.round(ms / (1000 / 60)); left > 0; left -= 20) await page.evaluate((n) => { for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 60); }, Math.min(20, left));
};
/** A page call that needs the game to run to finish (the sim's eval): frames stepped until it does. */
const settle = async (p) => {
  if (!frozen) return p;
  let done = false;
  p.then(() => (done = true), () => (done = true));
  for (let i = 0; i < 600 && !done; i++) await page.evaluate(() => window.__frameClock.step(1000 / 60));
  return p;
};
page.on('pageerror', (e) => console.log(`page error: ${e.message}`));
await page.goto(`${CLIENT}/?test=1&god=1&offline=maple_court&gamemode=core.tdm&bots=4`);
let ok = false;
for (let i = 0; i < 300 && !ok; i++) {
  ok = await page.evaluate(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing').catch(() => false);
  if (!ok) await sleep(2000);
}
if (!ok) throw new Error('the match did not start');
for (let calm = 0, t0 = Date.now(); calm < 2 && Date.now() - t0 < 10 * 60 * 1000; ) {
  const t = Date.now();
  await page.evaluate(() => 1);
  calm = Date.now() - t < 3000 ? calm + 1 : 0;
  if (calm < 2) await sleep(3000);
}
// No time or score limit (a TDM ends after 10 minutes; this takes longer): as sustain.mjs.
console.log(
  'rules',
  JSON.stringify(
    await page.evaluate(() =>
      window.__sim.eval(`(m) => { const r = m.rules; const before = { time: r.timeLimitSeconds, score: r.scoreLimit, endTick: m.phaseEndTick, tick: m.tick };
      try { r.scoreLimit = 0; } catch (e) {} m.phaseEndTick = Infinity; try { r.timeLimitSeconds = 0; } catch (e) {}
      return { before, after: { time: r.timeLimitSeconds, score: r.scoreLimit, endTick: m.phaseEndTick } }; }`),
    ),
  ),
);
// The clips step 1/60 s a frame whatever the frame rate (C15_CONST=0: as the wall clock). Headless software rendering
// makes 1-3 frames a second, so on the wall clock a grip 3 evaluations old would be a second of animation old; at 60 fps
// on a real machine it is 33-100 ms. The bodies still move across the ground on the wall clock.
if (process.env.C15_CONST !== '0') await page.evaluate(() => (window.__cs.view.scene.useConstantAnimationDeltaTime = true));
await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf { display: none !important; }' });

// Two bots kept (A and B), every other combatant out of the way.
const slots = await page.evaluate(async () => {
  const me = window.__cs.slot;
  const two = await window.__sim.eval(
    ((m, _me, keep) => {
      const pick = [];
      for (const c of m.combatants()) {
        if (!c || c.slot === keep) continue;
        if (pick.length < 2 && c.kind === 'bot') {
          pick.push(c.slot);
          continue;
        }
        if (c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
      }
      if (m.slots[keep]) m.slots[keep].invulnerable = true;
      m.__c15 = {};
      return pick;
    }).toString(),
    me,
  );
  return { me, a: two[0], b: two[1] };
});
console.log(`me ${slots.me}; A (as main) ${slots.a}; B (coarse) ${slots.b}`);
const LOOK = process.env.C15_LOOK ?? 'core.dale';
for (const s of [slots.a, slots.b]) await page.evaluate(([s, l]) => window.__sim.eval(((m, _me, [s, l]) => (m.swapLook(m.slots[s], l), m.slots[s].look)).toString(), [s, l]), [s, LOOK]);
await sleep(4000);

/** Bot `slot` driven by m.__c15[slot]: { mode: stand | fire | run | line, me, pos, yaw, d, half }. */
const drive = (slot, cfg, weapon = null) =>
  settle(page.evaluate(
    ([slot, cfg, weapon]) =>
      window.__sim.eval(
        ((m, _me, [slot, cfg, weapon]) => {
          const c = m.slots[slot];
          if (!c) return 0;
          m.__c15[slot] = cfg;
          if (!c.alive) Object.assign(c, { alive: true });
          c.health = 100;
          c.invulnerable = true;
          if (weapon) m.give(c, weapon);
          if (cfg.pos) {
            c.move.pos = { x: cfg.pos[0], y: cfg.pos[1] + 0.02, z: cfg.pos[2] };
            c.move.velY = 0;
            c.move.vx = 0;
            c.move.vz = 0;
          }
          let seq = 2e6;
          let t = 0;
          c.bot.think = () => {
            const k = m.__c15[slot];
            t++;
            for (const w of c.weapons.values()) w.mag = w.def.magazine;
            const me = m.slots[k.me].move.pos;
            if (k.mode === 'run' || k.mode === 'line') {
              const p = c.move.pos;
              const rx = p.x - me.x;
              const rz = p.z - me.z;
              const r = Math.hypot(rx, rz) || 1;
              const toCam = Math.atan2(-rx, -rz);
              if (k.mode === 'run') {
                // On the circle of radius d round the seat, back and forth (`half` ticks a leg, the first one half).
                p.x = me.x + (rx / r) * k.d;
                p.z = me.z + (rz / r) * k.d;
                const dir = Math.floor((t + k.half / 2) / k.half) % 2 ? 1 : -1;
                return { seq: ++seq, forward: 1, right: 0, yaw: toCam + (dir * Math.PI) / 2, pitch: 0, buttons: 0, weapon: 0 };
              }
              // Along a ray from the seat (angle k.ang), out from `near` to `far` and back (the 15 m line crossed),
              // strafing side on (its gun across the view); which way `right` takes it is found as it goes.
              const out = r < k.near ? 1 : r > k.far ? -1 : (k.dir ?? 1);
              k.dir = out;
              k.sgn ??= 1;
              if (k.prevR !== undefined) k.wrong = (r - k.prevR) * out < 0 ? (k.wrong ?? 0) + 1 : 0;
              if (k.wrong > 15) (k.sgn = -k.sgn), (k.wrong = 0);
              k.prevR = r;
              p.x = me.x + Math.sin(k.ang) * r;
              p.z = me.z + Math.cos(k.ang) * r;
              return { seq: ++seq, forward: 0, right: out * k.sgn, yaw: toCam - Math.PI / 2, pitch: 0, buttons: 0, weapon: 0 };
            }
            c.move.pos = { x: k.pos[0], y: c.move.pos.y, z: k.pos[2] };
            c.move.vx = 0;
            c.move.vz = 0;
            return { seq: ++seq, forward: 0, right: 0, yaw: k.yaw, pitch: 0, buttons: k.mode === 'fire' && t % 10 < 5 ? 2 : 0, weapon: 0 };
          };
          return 1;
        }).toString(),
        [slot, cfg, weapon],
      ),
    [slot, cfg, weapon],
  ));
const pinMe = () =>
  page.evaluate(
    ([slot, pos]) =>
      window.__sim.eval(
        ((m, _me, [slot, pos]) => {
          const c = m.slots[slot];
          c.move.pos = { x: pos[0], y: pos[1] + 0.02, z: pos[2] };
          const at = m.nav?.closestPoint?.(c.move.pos, { x: 4, y: 10, z: 4 });
          if (at) c.move.pos = { x: at.x, y: at.y + 0.02, z: at.z };
          return [c.move.pos.x, c.move.pos.y, c.move.pos.z];
        }).toString(),
        [slot, pos],
      ),
    [slots.me, ROW.one],
  );
const look = (yaw, pitch) =>
  page.evaluate(
    ([yaw, pitch]) => {
      window.__cs.input.yaw = yaw;
      window.__cs.input.pitch = pitch;
    },
    [yaw, pitch],
  );
const mePos = await pinMe();
await look(ROW.yaw, 0);
await sleep(2500);
// Face the longest clear line of sight from the seat (rays at knee and chest height, every 10 degrees; nothing drawn
// in the way to 30 m), so the bots stand on open ground in front of whatever is behind them.
const clear = await page.evaluate(() => {
  const v = window.__cs.view;
  const cam = v.scene.activeCamera;
  const V = cam.position.constructor;
  const Ray = cam.getForwardRay().constructor;
  const o = cam.globalPosition;
  const rows = [];
  for (let deg = 0; deg < 360; deg += 10) {
    const yaw = (deg * Math.PI) / 180;
    const dir = new V(Math.sin(yaw), 0, Math.cos(yaw));
    let reach = 60;
    for (const h of [-1.2, -0.4]) {
      const hit = v.scene.pickWithRay(new Ray(new V(o.x, o.y + h, o.z), dir, 60), (m) => m.isEnabled() && m.isVisible && !m.skeleton && m.getTotalVertices() > 0);
      if (hit?.hit) reach = Math.min(reach, hit.distance);
    }
    rows.push({ yaw, reach });
  }
  // The middle of the widest run of clear directions.
  const ok = rows.map((r) => r.reach >= 30);
  let best = null;
  for (let i = 0; i < rows.length; i++) {
    if (!ok[i]) continue;
    let n = 0;
    while (n < rows.length && ok[(i + n) % rows.length]) n++;
    if (!best || n > best.n) best = { i, n };
  }
  return { rows, pick: best ? rows[(best.i + Math.floor(best.n / 2)) % rows.length].yaw : null };
});
console.log(`clear directions: ${clear.rows.filter((r) => r.reach >= 30).length} of 36; facing ${clear.pick}`);
if (clear.pick !== null) {
  ROW.yaw = clear.pick;
  await look(ROW.yaw, 0);
  await sleep(2500);
}
if (CLOCK) {
  await page.evaluate(() => window.__frameClock.freeze());
  frozen = true;
}

/** Spots `d` metres out along the view, `lat` metres to its side, on the ground (a ray down onto what's drawn). */
const spot = (d, lat) =>
  page.evaluate(
    ([d, lat]) => {
      const v = window.__cs.view;
      const cam = v.scene.activeCamera;
      const V = cam.position.constructor;
      const f = cam.getDirection(V.Forward());
      const flat = new V(f.x, 0, f.z).normalize();
      const side = new V(flat.z, 0, -flat.x);
      const o = cam.globalPosition;
      const p = o.add(flat.scale(d)).add(side.scale(lat));
      const Ray = cam.getForwardRay().constructor;
      const hit = v.scene.pickWithRay(new Ray(new V(p.x, o.y + 6, p.z), new V(0, -1, 0), 20), (m) => m.isEnabled() && m.isVisible && !m.skeleton && m.getTotalVertices() > 0);
      const ground = hit?.hit ? hit.pickedPoint.y : o.y - 1.6;
      return { pos: [p.x, ground, p.z], toCam: Math.atan2(o.x - p.x, o.z - p.z), ang: Math.atan2(p.x - o.x, p.z - o.z) };
    },
    [d, lat],
  );

// The same-instant numbers, collected in the page on every evaluation of every body with an emulation.
await page.evaluate(([a]) => {
  const v = window.__cs.view;
  const st = (window.__c15 = { rows: [], on: false });
  v.scene.onAfterRenderObservable.add(() => {
    if (!st.on) return;
    const av = v.avatars.get(a);
    const an = av?.anim;
    const e = an?.protoEmu;
    const t = an?.protoTruth;
    if (!e || !t || t.frame !== e.frame || st.last === e.frame) return;
    st.last = e.frame;
    const w = an.weapon;
    const S = w.absoluteScaling;
    const V = e.gunPos.constructor;
    // The muzzle in the gun's own space (its node may be a child of the gun).
    const loc = av.muzzle ? V.TransformCoordinates(V.TransformCoordinates(av.muzzle.local, av.muzzle.node.getWorldMatrix()), w.getWorldMatrix().clone().invert()) : null;
    const muzzle = (pos, rot) => (loc ? pos.add(new V(loc.x * S.x, loc.y * S.y, loc.z * S.z).applyRotationQuaternion(rot)) : pos);
    const dot = Math.min(1, Math.abs(e.gunRot.x * t.gunRot.x + e.gunRot.y * t.gunRot.y + e.gunRot.z * t.gunRot.z + e.gunRot.w * t.gunRot.w));
    const cam = v.scene.activeCamera;
    const dist = V.Distance(av.root.getAbsolutePosition(), cam.globalPosition);
    const fw = av.root.forward;
    const yaw = Math.atan2(fw.x, fw.z);
    st.rows.push({ run: e.run, frame: e.frame, t: performance.now(), yaw, aimYaw: an.aimYaw ?? 0, dist, gun: V.Distance(e.gunPos, t.gunPos) * 100, deg: (2 * Math.acos(dot) * 180) / Math.PI, muzzle: V.Distance(muzzle(e.gunPos, e.gunRot), muzzle(t.gunPos, t.gunRot)) * 100, lHand: V.Distance(e.lHand, t.lHand) * 100, hasMuzzle: !!loc });
  });
}, [slots.a]);

/** Each bot's hands on screen, its detail now, and the height of one metre at its distance (px). */
const onScreen = (slot) =>
  page.evaluate(
    ([slot, VW, VH]) => {
      const v = window.__cs.view;
      const a = v.avatars.get(slot);
      const anim = a?.anim;
      const cam = v.scene.activeCamera;
      const V = cam.position.constructor;
      const m = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
      const px = (p) => {
        const q = V.TransformCoordinates(p, m);
        return [((q.x + 1) / 2) * VW, ((1 - q.y) / 2) * VH];
      };
      const w = anim?.weapon;
      let mid = null;
      if (w) {
        const { min, max } = w.getHierarchyBoundingVectors(true);
        mid = px(min.add(max).scale(0.5));
      }
      const root = a?.root?.getAbsolutePosition();
      const d = root ? V.Distance(root, cam.globalPosition) : 0;
      const up = root ? px(root.add(new V(0, 1, 0))) : null;
      const base = root ? px(root) : null;
      const dbg = { enabled: a?.root?.isEnabled(), culled: a?.culled, awaiting: a?.awaitingPose, alive: a?.alive, visible: (a?.root?.getChildMeshes(false) ?? []).filter((x) => x.isVisible && x.isEnabled()).length };
      return { mid, d, detail: anim?.detail, fov: cam.fov, metre: up && base ? Math.abs(base[1] - up[1]) : 0, base, dbg };
    },
    [slot, VW, VH],
  );

const shoot = async () => PNG.sync.read(await page.screenshot({ timeout: 120000 }));
/** The canvas and both bots' places on it from one rendered frame (read in its after-render, before it is shown). */
const grab = async (a, b) => {
  const r = await page.evaluate(
    ([a, b]) =>
      new Promise((done) => {
        const v = window.__cs.view;
        const scene = v.scene;
        const o = scene.onAfterRenderObservable.add(() => {
          scene.onAfterRenderObservable.remove(o);
          const canvas = scene.getEngine().getRenderingCanvas();
          const W = canvas.width;
          const H = canvas.height;
          const cam = scene.activeCamera;
          const V = cam.position.constructor;
          const m = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
          const px = (p) => {
            const q = V.TransformCoordinates(p, m);
            return [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H];
          };
          const at = (slot) => {
            const av = v.avatars.get(slot);
            const anim = av?.anim;
            const w = anim?.weapon;
            let mid = null;
            if (w) {
              const { min, max } = w.getHierarchyBoundingVectors(true);
              mid = px(min.add(max).scale(0.5));
            }
            const root = av?.root?.getAbsolutePosition();
            const up = root ? px(root.add(new V(0, 1, 0))) : null;
            const base = root ? px(root) : null;
            return { mid, base, d: root ? V.Distance(root, cam.globalPosition) : 0, detail: anim?.detail, metre: up && base ? Math.abs(base[1] - up[1]) : 0 };
          };
          done({ url: canvas.toDataURL('image/png'), W, H, a: at(a), b: at(b) });
        });
        if (window.__frameClock?.frozen) window.__frameClock.step(1000 / 60);
      }),
    [a, b],
  );
  const png = PNG.sync.read(Buffer.from(r.url.split(',')[1], 'base64'));
  return { png, wa: r.a, wb: r.b, W: r.W, H: r.H };
};
const cropOf = (png, where, half) => {
  const c = where.mid ?? where.base;
  const box = { x: Math.max(0, Math.round(c[0] - half)), y: Math.max(0, Math.round(c[1] - half)), w: 2 * half, h: 2 * half };
  box.w = Math.min(box.w, png.width - box.x);
  box.h = Math.min(box.h, png.height - box.y);
  return box;
};
const label = (text, w) => Buffer.from(`<svg width="${w}" height="28"><rect width="100%" height="100%" fill="#111"/><text x="8" y="20" font-family="sans-serif" font-size="16" fill="#eee">${text}</text></svg>`);
/** A and B side by side (each crop scaled up), labelled. */
const pair = async (png, wa, wb, file, titleA, titleB, fixedHalf = 0, fixedScale = 0) => {
  const half = fixedHalf || Math.max(28, Math.round((wa.metre || 40) * 0.6));
  const scale = fixedScale || Math.max(1, Math.min(6, Math.round(300 / (2 * half))));
  const tiles = [];
  for (const [w, t] of [
    [wa, titleA],
    [wb, titleB],
  ]) {
    const box = cropOf(png, w, half);
    const img = await sharp(PNG.sync.write(png)).extract({ left: box.x, top: box.y, width: box.w, height: box.h }).resize(box.w * scale, box.h * scale, { kernel: 'nearest' }).png().toBuffer();
    tiles.push({ img, w: box.w * scale, h: box.h * scale, t });
  }
  const W = tiles[0].w + tiles[1].w + 8;
  const H = Math.max(tiles[0].h, tiles[1].h) + 28;
  await sharp({ create: { width: W, height: H, channels: 3, background: '#111' } })
    .composite([
      { input: label(tiles[0].t, tiles[0].w), left: 0, top: 0 },
      { input: tiles[0].img, left: 0, top: 28 },
      { input: label(tiles[1].t, tiles[1].w), left: tiles[0].w + 8, top: 0 },
      { input: tiles[1].img, left: tiles[0].w + 8, top: 28 },
    ])
    .png()
    .toFile(file);
};
const pct = (xs, p) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2);
};
const summary = (rows) => {
  const f = (k) => rows.map((r) => r[k]);
  return { n: rows.length, gunCm: [pct(f('gun'), 0.5), pct(f('gun'), 0.95), pct(f('gun'), 1)], deg: [pct(f('deg'), 0.5), pct(f('deg'), 0.95), pct(f('deg'), 1)], muzzleCm: [pct(f('muzzle'), 0.5), pct(f('muzzle'), 0.95), pct(f('muzzle'), 1)], lHandCm: [pct(f('lHand'), 0.5), pct(f('lHand'), 0.95), pct(f('lHand'), 1)], muzzleKnown: rows.some((r) => r.hasMuzzle) };
};

const out = { slots, share: SHARE, stills: [], cross: null, scope: null };
const save = () => writeFileSync(`${DIR}/rows.json`, JSON.stringify(out, null, 1));
await page.evaluate(([b, share]) => {
  globalThis.__protoCoarse = share;
  globalThis.__protoCoarseSlots = new Set([b]);
  globalThis.__protoCoarseTruth = true;
}, [slots.b, SHARE]);

if (PARTS.has('stills'))
  for (const gun of GUNS)
    for (const d of DS)
      for (const mode of MODES) {
        // Side by side, 1.6 m each side of the line of sight (2.6 m for the long guns: their barrels across the view).
        // (Running: both on the open left of this view, 5 m apart, A outside: they swing 5 m either way.)
        const lat = gun.includes('pistol') ? 1.6 : 2.6;
        const [sa, sb] = mode === 'run' ? [await spot(d, -8), await spot(d, -3)] : [await spot(d, -lat), await spot(d, lat)];
        const half = 122;
        for (const [slot, s] of [
          [slots.a, sa],
          [slots.b, sb],
        ])
          await drive(slot, { mode, me: slots.me, pos: s.pos, yaw: s.toCam - Math.PI / 2, d, half }, gun);
        await wait(Number(process.env.C15_SETTLE_MS ?? 2000));
        for (let i = 0; i < 12; i++) {
          const [wa, wb] = [await onScreen(slots.a), await onScreen(slots.b)];
          if (wa.mid && wb.mid) break;
          await wait(1000);
        }
        await page.evaluate(() => ((window.__c15.rows = []), (window.__c15.on = true)));
        const name = `${gun.replace('core.', '')}-${d}m-${mode}`;
        const shots = process.env.C15_NOPICS ? 0 : mode === 'run' ? 3 : 2;
        const seen = [];
        for (let i = 0; i < shots; i++) {
          const { png, wa, wb } = await grab(slots.a, slots.b);
          if (process.env.C15_DEBUG) console.log(JSON.stringify({ wa, wb }));
          seen.push({ a: { d: +wa.d.toFixed(1), detail: wa.detail, metre: +wa.metre.toFixed(1) }, b: { d: +wb.d.toFixed(1), detail: wb.detail } });
          if (wa.mid && wb.mid) await pair(png, wa, wb, `${DIR}/${name}-${i + 1}.png`, `now (${wa.detail}, ${wa.d.toFixed(1)} m)`, `coarse from 15 m (${wb.detail}, ${wb.d.toFixed(1)} m)`);
          else console.log(`${name}: a hand not found (A ${!!wa.mid}, B ${!!wb.mid})`);
          if (process.env.C15_FULL && i === 0) await sharp(PNG.sync.write(png)).resize(Math.round(png.width / 2)).toFile(`${DIR}/${name}-full.png`);
          await wait(Number(process.env.C15_SHOT_GAP_MS ?? (mode === 'run' ? 700 : 500)));
        }
        // The numbers: a window of their own (game time; on the frozen clock, frames at 60 fps).
        if (frozen) await wait(1000 * Number(process.env[`C15_STAT_${mode.toUpperCase()}`] ?? { stand: 1, fire: 3, run: 5 }[mode] ?? 3));
        else {
          // (On the wall clock: a small size for faster frames; the bands go by the field of view, not the pixels.)
          await page.setViewportSize({ width: 640, height: 360 });
          await sleep(Number(process.env.C15_STAT_S ?? 20) * 1000);
          await page.setViewportSize({ width: VW, height: VH });
          await sleep(1500);
        }
        const rows = await page.evaluate(() => ((window.__c15.on = false), window.__c15.rows));
        // Steady: rows whose body turned under 3 degrees since the row before (the run's reversals turn on the wall clock).
        const steady = rows.filter((r, i) => i > 0 && Math.abs(Math.atan2(Math.sin(r.yaw - rows[i - 1].yaw), Math.cos(r.yaw - rows[i - 1].yaw))) < (3 * Math.PI) / 180);
        if (!seen.length) {
          const wa = await onScreen(slots.a);
          seen.push({ a: { d: +wa.d.toFixed(1), detail: wa.detail, metre: +((wa.metre * 1080) / VH).toFixed(1) }, b: { d: 0, detail: (await onScreen(slots.b)).detail } });
        }
        const row = { gun, d, mode, seen, emulated: summary(rows), steady: rows[0]?.yaw !== undefined ? summary(steady) : null, pxPerCm: +(seen[0].a.metre / 100).toFixed(3), raw: rows };
        out.stills.push(row);
        save();
        console.log(`${name}: A ${seen[0].a.detail} B ${seen[0].b.detail}; coarse vs fitted on A's ${rows.length} evaluations: gun ${row.emulated.gunCm} cm, ${row.emulated.deg} deg, muzzle ${row.emulated.muzzleCm} cm, support hand ${row.emulated.lHandCm} cm (p50/p95/max); 1 cm = ${row.pxPerCm} px`);
      }

if (PARTS.has('cross')) {
  // The 15 m line in motion: both bots strafe out along the line of sight from 11 to 20 m and back, side by side, side
  // on; A on main's rules, B with the prototype's. Every frame recorded (the body's distance, detail and the gun's place
  // in the body), every C15_CROSS_EVERY-th frame drawn side by side; on the frozen clock these are consecutive frames
  // at 60 fps, joined into an animated GIF.
  const gun = process.env.C15_CROSS_GUN ?? 'core.battle_rifle';
  await page.evaluate(([b, share]) => ((globalThis.__protoCoarse = share), (globalThis.__protoCoarseSlots = new Set([b]))), [slots.b, SHARE]);
  const [sa, sb] = [await spot(14, -2.2), await spot(14, 2.2)];
  for (const [slot, s] of [
    [slots.a, sa],
    [slots.b, sb],
  ])
    await drive(slot, { mode: 'line', me: slots.me, pos: s.pos, near: 11, far: 20, ang: s.ang }, gun);
  await wait(2000);
  await page.evaluate(([a, b]) => {
    const v = window.__cs.view;
    const st = (window.__c15x = { frames: [], on: true, slots: { a, b } });
    v.scene.onAfterRenderObservable.add(() => {
      if (!st.on) return;
      for (const [k, slot] of Object.entries(st.slots)) {
        const av = v.avatars.get(slot);
        const an = av?.anim;
        if (!an?.weapon) continue;
        const cam = v.scene.activeCamera;
        const root = av.root.getAbsolutePosition();
        const g = an.weapon.getAbsolutePosition().subtract(root);
        const m = an.weapon.absoluteRotationQuaternion;
        st.frames.push({ k, f: v.scene.getEngine().frameId, d: +root.subtract(cam.globalPosition).length().toFixed(2), detail: an.detail, g: [g.x, g.y, g.z], q: [m.x, m.y, m.z, m.w] });
      }
    });
  }, [slots.a, slots.b]);
  const N = Number(process.env.C15_CROSS_FRAMES ?? (frozen ? 420 : 40));
  const EVERY = Number(process.env.C15_CROSS_EVERY ?? 2);
  const tiles = [];
  let i = 0;
  for (let f = 0; f < N; f++) {
    if (f % EVERY) {
      await wait(1000 / 60);
      continue;
    }
    const { png, wa, wb } = await grab(slots.a, slots.b);
    if (!wa.mid || !wb.mid) continue;
    const file = `${DIR}/cross-${String(++i).padStart(3, '0')}.png`;
    await pair(png, wa, wb, file, `now ${wa.d.toFixed(1)} m ${wa.detail}`, `from 15 m ${wb.d.toFixed(1)} m ${wb.detail}`, 40, 4);
    tiles.push(file);
  }
  const frames = await page.evaluate(() => ((window.__c15x.on = false), window.__c15x.frames));
  if (tiles.length > 1) {
    const size = await sharp(tiles[0]).metadata();
    const same = await Promise.all(tiles.map((t) => sharp(t).resize(size.width, size.height, { fit: 'contain', background: '#111' }).png().toBuffer()));
    await sharp(same, { join: { animated: true } })
      .gif({ delay: Math.round((1000 / 60) * EVERY * Number(process.env.C15_GIF_SLOW ?? 2)), loop: 0 })
      .toFile(`${DIR}/cross.gif`);
  }
  out.cross = { gun, shots: i, frames: frames.length, every: EVERY, clock: frozen ? '60 fps frame clock' : 'wall clock' };
  writeFileSync(`${DIR}/cross-frames.json`, JSON.stringify(frames));
  save();
  console.log(`cross: ${i} side-by-side frames (every ${EVERY}), ${frames.length} body-frames recorded`);
}

if (PARTS.has('scope')) {
  // Through a 4x scope (the sniper's first step: 0.4 rad against the hip's 1.35, 3.95x) on a body 20 m off: the band it
  // is animated in, by size on screen, with the prototype on for every body.
  await page.evaluate(() => ((globalThis.__protoCoarseSlots = undefined), (globalThis.__protoCoarse = 0.075)));
  const s = await spot(20, 0);
  await drive(slots.a, { mode: 'stand', me: slots.me, pos: s.pos, yaw: s.toCam - Math.PI / 2 }, 'core.battle_rifle');
  await drive(slots.b, { mode: 'stand', me: slots.me, pos: (await spot(20, 40)).pos, yaw: 0 }, 'core.battle_rifle');
  await settle(page.evaluate(([me]) => window.__sim.eval(((m, _me, me) => (m.give(m.slots[me], 'core.sniper'), 1)).toString(), me), [slots.me]));
  await wait(3000);
  const hip = await onScreen(slots.a);
  const hipPng = (await grab(slots.a, slots.b)).png;
  await page.evaluate(() => (window.__autoInput = { ...(window.__autoInput ?? {}), zoom: true }));
  await wait(2500);
  const scoped = await onScreen(slots.a);
  const scopePng = (await grab(slots.a, slots.b)).png;
  const sc = await page.evaluate(() => window.__cs.scope());
  await sharp(PNG.sync.write(hipPng)).resize(Math.round(hipPng.width / 2)).toFile(`${DIR}/scope-hip-20m.png`);
  await sharp(PNG.sync.write(scopePng)).resize(Math.round(scopePng.width / 2)).toFile(`${DIR}/scope-4x-20m.png`);
  out.scope = { hip: { d: hip.d, fov: hip.fov, detail: hip.detail, metre: hip.metre }, scoped: { d: scoped.d, fov: scoped.fov, detail: scoped.detail, metre: scoped.metre }, scope: { scoped: sc.scoped, zoom: sc.zoom, fov: sc.fov } };
  save();
  console.log(`scope: hip ${hip.detail} (fov ${hip.fov.toFixed(3)}, 1 m ${hip.metre.toFixed(0)} px); 4x ${scoped.detail} (fov ${scoped.fov.toFixed(3)}, 1 m ${scoped.metre.toFixed(0)} px), body at ${scoped.d.toFixed(1)} m`);
}

await ctx.close();
if (process.env.C15_VIDEO) for (const f of readdirSync(`${DIR}/video`)) renameSync(`${DIR}/video/${f}`, `${DIR}/video/coarse15-run.webm`);
await browser.close();
stop();
process.exit(0);
