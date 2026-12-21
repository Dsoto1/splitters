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
await ctx.addInitScript((g) => {
  try {
    localStorage.setItem('tiletrigger.graphics', g);
    localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0');
    localStorage.setItem('tiletrigger.renderScale', 'sharp');
  } catch {}
}, process.env.FT_GRAPHICS ?? 'high');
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
// A look with bare hands (FT_LOOK; the default's gloves are dark), as Roulette's swap makes it.
const LOOK = process.env.FT_LOOK ?? 'core.dale';
if (LOOK !== 'keep') {
  await page.evaluate(([s, l]) => window.__sim.eval(((m, _me, [s, l]) => (m.swapLook(m.slots[s], l), m.slots[s].look)).toString(), [s, l]), [slots.subject, LOOK]);
  await sleep(4000);
}

const pin = (slot, pos, yaw, weapon = null, exact = false) =>
  page.evaluate(
    ([slot, pos, yaw, weapon, exact]) =>
      window.__sim.eval(
        ((m, _me, [slot, pos, yaw, weapon, exact]) => {
          const c = m.slots[slot];
          if (!c) return 0;
          const at = (!exact && m.nav?.closestPoint?.({ x: pos[0], y: pos[1], z: pos[2] }, { x: 4, y: 10, z: 4 })) || { x: pos[0], y: pos[1], z: pos[2] };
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
        [slot, pos, yaw, weapon, exact],
      ),
    [slot, pos, yaw, weapon, exact],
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
      // The hands: the gun's middle stands for them (it sits between the two hands).
      const w = anim?.weapon ?? a?.weaponNode;
      let hands = null;
      if (w) {
        const { min, max } = w.getHierarchyBoundingVectors(true);
        const mid = min.add(max).scale(0.5);
        const r = anim?.arms ? px(anim.arms.r.hand.getAbsolutePosition()) : px(mid);
        hands = [px(mid), r];
      }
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
  return PNG.sync.read(await page.screenshot({ timeout: 120000 }));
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
    const spot = await page.evaluate(([d, me]) => {
      const v = window.__cs.view;
      const cam = v.scene.activeCamera;
      const V = cam.position.constructor;
      const f = cam.getDirection(V.Forward());
      const flat = new V(f.x, 0, f.z).normalize();
      const o = cam.globalPosition;
      const feet = v.avatars.get(me)?.root.position.y ?? o.y - 1.6;
      const p = o.add(flat.scale(d));
      // The ground there (the lawn is not flat): a ray straight down onto what's drawn, the bodies left out.
      const Ray = cam.getForwardRay().constructor;
      const hit = v.scene.pickWithRay(new Ray(new V(p.x, o.y + 6, p.z), new V(0, -1, 0), 20), (m) => m.isEnabled() && m.isVisible && !m.skeleton && m.getTotalVertices() > 0);
      const ground = hit?.hit ? hit.pickedPoint.y : feet;
      return { pos: [p.x, ground, p.z], toCam: Math.atan2(o.x - p.x, o.z - p.z), ground, feet };
    }, [d, slots.me]);
    // Side on: turned a quarter from facing the camera, its gun across the view.
    await pin(slots.subject, spot.pos, spot.toCam - Math.PI / 2, gun, true);
    await page.evaluate(() => (globalThis.__protoFingerTier = undefined));
    await sleep(2500);
    let where = await handsOnScreen();
    for (let i = 0; i < 8 && !where.hands; i++) {
      await sleep(1500);
      where = await handsOnScreen();
    }
    if (process.env.FT_DEBUG)
      console.log(
        JSON.stringify(
          await page.evaluate(
            async ([subject, me, spot]) => {
              const v = window.__cs.view;
              const r = (p) => (p ? [p.x, p.y, p.z].map((x) => +x.toFixed(2)) : null);
              const sim = await window.__sim.eval(((m, _me, s) => m.slots[s]?.move.pos).toString(), subject);
              const av = v.avatars.get(subject);
              const ms = av?.root.getChildMeshes(false) ?? [];
              const act = v.scene.getActiveMeshes();
              const active = new Set(act.data.slice(0, act.length));
              const vis = { enabled: av?.root.isEnabled(), meshes: ms.length, visible: ms.filter((m) => m.isVisible && m.isEnabled()).length, active: ms.filter((m) => active.has(m)).length, culled: av?.culled, dead: av?.anim?.dead, alive: av?.alive, keys: Object.keys(av ?? {}).slice(0, 30) };
              return { vis, spot, sim, avatar: r(v.avatars.get(subject)?.root.position), me: r(v.avatars.get(me)?.root.position), cam: r(v.scene.activeCamera.globalPosition), keys: [...v.avatars.keys()] };
            },
            [slots.subject, slots.me, spot],
          ),
        ),
      );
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
    // Held: every clip kept at its time (speed 0: still evaluated each frame, so the joints start from the clip's
    // pose every frame and the fit is done again on it), then the three shots.
    await page.evaluate(() => {
      const scene = window.__cs.view.scene;
      window.__ftKept = [...scene.animationGroups.map((g) => [g, g.speedRatio]), ...scene._activeAnimatables.map((x) => [x, x.speedRatio])];
      for (const [x] of window.__ftKept) x.speedRatio = 0;
    });
    const a = await shot();
    await page.evaluate(() => (globalThis.__protoFingerTier = 0.01));
    const b = await shot();
    await page.evaluate(() => (globalThis.__protoFingerTier = undefined));
    const c = await shot();
    await page.evaluate(() => {
      for (const [x, r] of window.__ftKept) x.speedRatio = r;
    });
    const scale = Math.max(1, Math.min(8, Math.round(240 / box.w)));
    const name = `${gun.replace('core.', '')}-${d}m`;
    if (process.env.FT_FULL) for (const [k, png] of Object.entries({ a, b, c })) await sharp(PNG.sync.write(png)).resize(Math.round(VW / 2)).toFile(`${DIR}/${name}-full-${k}.png`);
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
