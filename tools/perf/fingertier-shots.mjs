// R03-ANIM (proto/r03-anim, measurement only): what a finger distance tier would change on screen. One seat on Maple
// Court's open lawn, one bot held still at a run of distances, side on (its gun across the view), holding a rifle,
// a pistol and a sniper in turn. Each spot is shot three times on the held pose: the fingers fitted (as on main), the
// fingers left as the clip has them (window.__protoFingerTier, characterAnimator.ts protoTier), and fitted again (the
// noise between two shots of the same thing). Crops round the bot's hands, scaled up, and the pixels that differ.
//
//   node tools/perf/fingertier-shots.mjs   (after a build of proto/r03-anim)
//   FT_DIST=<build folder> (default dist)  FT_DIR=<folder> (default ./fingertier-shots)  FT_SIZE=1920x1080
//   FT_D=6,10,15,20,30  FT_GUNS=core.battle_rifle,core.duty_pistol,core.anti_materiel  CHROMIUM=<browser binary>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import sharp from 'sharp';

const PORT = process.env.FT_PORT ?? '4335';
const CLIENT = `http://127.0.0.1:${PORT}`;
const DIR = process.env.FT_DIR ?? 'fingertier-shots';
const [VW, VH] = (process.env.FT_SIZE ?? '1920x1080').split('x').map(Number);
const DS = (process.env.FT_D ?? '6,10,15,20,30').split(',').map(Number);
const GUNS = (process.env.FT_GUNS ?? 'core.battle_rifle,core.duty_pistol,core.anti_materiel').split(',');
mkdirSync(DIR, { recursive: true });

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', '--outDir', process.env.FT_DIST ?? 'dist'], { stdio: 'ignore', detached: true });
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
const ctx = await browser.newContext({ viewport: { width: VW, height: VH } });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('tiletrigger.graphics', 'high');
    localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0');
    localStorage.setItem('tiletrigger.renderScale', 'sharp');
  } catch {}
});
const page = await ctx.newPage();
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
await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf { display: none !important; }' });

const slots = await page.evaluate(async () => {
  const me = window.__cs.slot;
  const subject = await window.__sim.eval(
    ((m, _me, keep) => {
      let pick = -1;
      for (const c of m.combatants()) {
        if (!c || c.slot === keep) continue;
        if (pick < 0 && c.kind === 'bot') {
          pick = c.slot;
          continue;
        }
        if (c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
      }
      if (m.slots[keep]) m.slots[keep].invulnerable = true;
      return pick;
    }).toString(),
    me,
  );
  return { me, subject };
});
console.log(`me ${slots.me}; subject bot ${slots.subject}`);

const pin = (slot, pos, yaw, weapon = null) =>
  page.evaluate(
    ([slot, pos, yaw, weapon]) =>
      window.__sim.eval(
        ((m, _me, [slot, pos, yaw, weapon]) => {
          const c = m.slots[slot];
          if (!c) return 0;
          const at = m.nav?.closestPoint?.({ x: pos[0], y: pos[1], z: pos[2] }, { x: 4, y: 10, z: 4 }) ?? { x: pos[0], y: pos[1], z: pos[2] };
          if (!c.alive) Object.assign(c, { alive: true });
          c.health = 100;
          c.invulnerable = true;
          if (weapon) m.give(c, weapon);
          const hold = () => {
            c.move.pos = { x: at.x, y: at.y + 0.02, z: at.z };
            c.move.velY = 0;
            c.move.vx = 0;
            c.move.vz = 0;
            c.move.grounded = true;
          };
          hold();
          if (c.bot) {
            let seq = 1e6;
            c.bot.think = () => {
              hold();
              return { seq: ++seq, forward: 0, right: 0, yaw, pitch: 0, buttons: 0, weapon: 0 };
            };
          }
          return 1;
        }).toString(),
        [slot, pos, yaw, weapon],
      ),
    [slot, pos, yaw, weapon],
  );
const look = (yaw, pitch) =>
  page.evaluate(
    ([yaw, pitch]) => {
      window.__cs.input.yaw = yaw;
      window.__cs.input.pitch = pitch;
    },
    [yaw, pitch],
  );

await pin(slots.me, ROW.one, ROW.yaw);
await look(ROW.yaw, 0);
await sleep(2500);

/** The bot's two hands on screen (px) and the height of one metre at its distance (px). */
const handsOnScreen = () =>
  page.evaluate(
    ([subject, VW, VH]) => {
      const v = window.__cs.view;
      const a = v.avatars.get(subject);
      const anim = a?.anim;
      const cam = v.scene.activeCamera;
      const V = cam.position.constructor;
      const m = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
      const px = (p) => {
        const q = V.TransformCoordinates(p, m);
        return [((q.x + 1) / 2) * VW, ((1 - q.y) / 2) * VH];
      };
      const hands = anim?.arms ? [anim.arms.r.hand, anim.arms.l.hand].map((h) => px(h.getAbsolutePosition())) : null;
      const root = a?.root?.getAbsolutePosition() ?? anim?.ch.root.getAbsolutePosition();
      const d = root ? V.Distance(root, cam.globalPosition) : 0;
      const up = root ? px(root.add(new V(0, 1, 0))) : null;
      const base = root ? px(root) : null;
      return { hands, d, metre: up && base ? Math.abs(base[1] - up[1]) : 0 };
    },
    [slots.subject, VW, VH],
  );

const shot = async () => {
  await sleep(1200);
  return PNG.sync.read(await page.screenshot());
};
const diff = (a, b, box) => {
  let n = 0;
  let worst = 0;
  for (let y = box.y; y < box.y + box.h; y++)
    for (let x = box.x; x < box.x + box.w; x++) {
      const i = (y * a.width + x) * 4;
      const d = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
      if (d > 8) n++;
      worst = Math.max(worst, d);
    }
  return { n, worst };
};
const crop = async (png, box, scale, file) => {
  const buf = PNG.sync.write(png);
  await sharp(buf).extract({ left: box.x, top: box.y, width: box.w, height: box.h }).resize(box.w * scale, box.h * scale, { kernel: 'nearest' }).toFile(file);
};

const rows = [];
for (const gun of GUNS) {
  for (const d of DS) {
    // The bot d metres ahead along seat 1's view, side on (facing the view's left), its gun across the view.
    const at = [ROW.one[0] + Math.sin(ROW.yaw) * d, 0, ROW.one[2] + Math.cos(ROW.yaw) * d];
    await pin(slots.subject, at, ROW.yaw - Math.PI / 2, gun);
    await page.evaluate(() => (globalThis.__protoFingerTier = undefined));
    await sleep(2500);
    const where = await handsOnScreen();
    if (!where.hands) {
      console.log(`${gun} ${d} m: no hands found`);
      continue;
    }
    const cx = (where.hands[0][0] + where.hands[1][0]) / 2;
    const cy = (where.hands[0][1] + where.hands[1][1]) / 2;
    const half = Math.max(24, Math.round(where.metre * 0.45));
    const box = { x: Math.max(0, Math.round(cx - half)), y: Math.max(0, Math.round(cy - half)), w: 2 * half, h: 2 * half };
    box.w = Math.min(box.w, VW - box.x);
    box.h = Math.min(box.h, VH - box.y);
    const a = await shot();
    await page.evaluate(() => (globalThis.__protoFingerTier = 0.01));
    const b = await shot();
    await page.evaluate(() => (globalThis.__protoFingerTier = undefined));
    const c = await shot();
    const scale = Math.max(1, Math.min(8, Math.round(240 / box.w)));
    const name = `${gun.replace('core.', '')}-${d}m`;
    await crop(a, box, scale, `${DIR}/${name}-a-fitted.png`);
    await crop(b, box, scale, `${DIR}/${name}-b-clip.png`);
    await crop(c, box, scale, `${DIR}/${name}-c-fitted.png`);
    const tier = diff(a, b, box);
    const noise = diff(a, c, box);
    const row = { gun, d: +where.d.toFixed(1), metrePx: +where.metre.toFixed(1), handGapPx: +Math.hypot(where.hands[0][0] - where.hands[1][0], where.hands[0][1] - where.hands[1][1]).toFixed(1), box, scale, tierPx: tier.n, tierWorst: tier.worst, noisePx: noise.n, noiseWorst: noise.worst };
    rows.push(row);
    console.log(`${name}: 1 m = ${row.metrePx} px; fingers off changes ${tier.n} px (worst ${tier.worst}); noise ${noise.n} px (worst ${noise.worst})`);
  }
}
writeFileSync(`${DIR}/rows.json`, JSON.stringify(rows, null, 1));
await browser.close();
stop();
process.exit(0);
