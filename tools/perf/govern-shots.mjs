// The frame governor's pictures (docs/perf/2026-12-07-big-battles.md): what a player sees with nothing cut and with
// every knob at its most, in a big fight.
//
// 1. The same frame twice: an offline bot match paused (the render loop stopped, the clock held), the camera in the
//    crowd, drawn as the governor's level 0 and level 1 choose (from the camera's new place) the characters that cast shadows (game/view.ts
//    updateAvatars: the nearest SHADOW_CHARACTERS in view and none past CROWD_SHADOW_REACH in a crowd; at level 1
//    governedShadowCharacters and governed(CROWD_SHADOW_REACH, 0.4)); the pixels that changed counted, beside two
//    drawings of the same frame with nothing changed (what changes anyway: swaying grass, particles).
//    The other knobs change what starts from then on (effects, splats, a hit's bits, ragdoll tiers) or how often a
//    far character is posed: a still frame can't show them, so
// 2. the same scene played at a held level 0 and a held level 1 (`?govern=`), a picture after the same time.
//
//   node tools/perf/govern-shots.mjs     (after `pnpm build`; serves the build on SHOTS_PORT, default 4897)
//   SHOTS_MAP=st_johns  SHOTS_MODE=core.ctf  SHOTS_BOTS=57  SHOTS_GRAPHICS=high  SHOTS_SIZE=1280x720 (deviceScaleFactor 1)
//   SHOTS_WARM=40 (s)  SHOTS_DIR=<dir> (the pictures)  CHROMIUM=<path>
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const PORT = process.env.SHOTS_PORT ?? '4897';
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAP = process.env.SHOTS_MAP ?? 'st_johns';
const MODE = process.env.SHOTS_MODE ?? 'core.ctf';
const BOTS = Number(process.env.SHOTS_BOTS ?? 57);
const GRAPHICS = process.env.SHOTS_GRAPHICS ?? 'high';
const [VW, VH] = (process.env.SHOTS_SIZE ?? '1280x720').split('x').map(Number);
const WARM = Number(process.env.SHOTS_WARM ?? 40);
const DIR = process.env.SHOTS_DIR ?? 'govern-shots';
mkdirSync(DIR, { recursive: true });

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 240 && !(await fetch(CLIENT).then((r) => r.ok, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });

async function open(level) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
    } catch {}
  }, GRAPHICS);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  await page.goto(`${CLIENT}/?offline=${MAP}&gamemode=${MODE}&bots=${BOTS}&govern=${level}`);
  await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 });
  // Kept alive, the HUD hidden (the pictures are of the world).
  await page.evaluate(() => {
    const me = window.__match?.slots[window.__cs.slot];
    if (me) setInterval(() => (me.health = 100), 50);
  });
  return { ctx, page };
}

/** Pixels that differ by more than a few levels between two PNG screenshots of the canvas. */
async function diff(page, a, b) {
  return page.evaluate(
    async ([a, b]) => {
      const img = async (b64) => {
        const bm = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob());
        const c = new OffscreenCanvas(bm.width, bm.height);
        const g = c.getContext('2d');
        g.drawImage(bm, 0, 0);
        return g.getImageData(0, 0, bm.width, bm.height).data;
      };
      const [x, y] = [await img(a), await img(b)];
      let n = 0;
      for (let i = 0; i < x.length; i += 4) if (Math.abs(x[i] - y[i]) + Math.abs(x[i + 1] - y[i + 1]) + Math.abs(x[i + 2] - y[i + 2]) > 24) n++;
      return n;
    },
    [a.toString('base64'), b.toString('base64')],
  );
}

// 1. The same frame.
{
  const { ctx, page } = await open(0);
  await sleep(WARM * 1000);
  const info = await page.evaluate(() => {
    const v = window.__cs.view;
    const engine = v.scene.getEngine();
    engine.stopRenderLoop();
    const canvas = engine.getRenderingCanvas();
    for (const el of document.body.querySelectorAll('*')) if (el !== canvas && !el.contains(canvas)) el.style.visibility = 'hidden';
    const t = performance.now();
    performance.now = () => t;
    const d0 = Date.now();
    Date.now = () => d0;
    // The camera over the thickest part of the crowd: 14 m back from its middle, 5 m up, looking at it.
    const bodies = [...v.avatars.values()].filter((a) => !a.hiddenSelf && a.anim?.ch && a.wasAlive);
    let best = null;
    for (const a of bodies) {
      const n = bodies.filter((b) => Math.hypot(b.root.position.x - a.root.position.x, b.root.position.z - a.root.position.z) < 20).length;
      if (!best || n > best.n) best = { a, n };
    }
    const cam = v.scene.activeCamera;
    if (best && cam.setTarget) {
      const c = best.a.root.position;
      cam.position.set(c.x - 10, c.y + 5, c.z - 10);
      const t = c.clone();
      t.y += 1;
      cam.setTarget(t);
      cam.computeWorldMatrix(true);
    }
    for (const a of bodies) {
      if (!a.anim.posed) continue;
      a.culled = false;
      a.root.setEnabled(true);
    }
    // The shadow casters as level 0 chose them, kept to put back.
    window.__shadowless0 = new Set(v.atmosphere.shadowless);
    for (let i = 0; i < 3; i++) v.scene.render();
    return { avatars: v.avatars.size, shadowless: v.atmosphere.shadowless.size };
  });
  const draw = async () => {
    await page.evaluate(() => {
      for (let i = 0; i < 2; i++) window.__cs.view.scene.render();
    });
    return page.screenshot({ timeout: 300000 });
  };
  // Each level's choice from where the camera now is (view.ts updateAvatars: the nearest `keep` living characters in
  // view cast, and any within 10 m; in a crowd none past `reach`).
  const choose = (keep, reach) =>
    page.evaluate(
      ([keep, reach]) => {
        const v = window.__cs.view;
        const eye = v.scene.activeCamera.globalPosition;
        const live = [...v.avatars.values()].filter((a) => !a.hiddenSelf && a.root.isEnabled() && a.wasAlive);
        const d2 = (a) => (a.root.position.x - eye.x) ** 2 + (a.root.position.z - eye.z) ** 2;
        const near = live.filter((a) => !a.culled).map(d2).sort((x, y) => x - y);
        const cutAt = near.length > keep ? near[keep - 1] : Infinity;
        let casting = 0;
        for (const a of live) {
          const d = d2(a);
          if (d > reach ** 2 || (d > cutAt && d > 10 ** 2)) v.atmosphere.shadowless.add(a.root);
          else {
            v.atmosphere.shadowless.delete(a.root);
            casting++;
          }
        }
        return casting;
      },
      [keep, reach],
    );
  const cast0 = await choose(12, 30);
  const a = await draw();
  const a2 = await draw();
  const cast1 = await choose(6, 18);
  const cut = { casting0: cast0, added: cast0 - cast1 };
  const b = await draw();
  const { writeFileSync } = await import('node:fs');
  writeFileSync(`${DIR}/frame-level0.png`, a);
  writeFileSync(`${DIR}/frame-level1.png`, b);
  console.log(`same frame: ${info.avatars} characters; ${cut.casting0} casting at level 0, ${cut.added} fewer at level 1`);
  console.log(`  pixels changed: level 0 vs level 1 ${await diff(page, a, b)}; level 0 drawn twice ${await diff(page, a, a2)} (of ${VW * VH})`);
  await ctx.close();
}

// 2. The same scene played at each held level.
for (const level of [0, 1]) {
  const { ctx, page } = await open(level);
  await sleep(WARM * 1000);
  await page.evaluate(() => {
    const canvas = window.__cs.view.scene.getEngine().getRenderingCanvas();
    for (const el of document.body.querySelectorAll('*')) if (el !== canvas && !el.contains(canvas)) el.style.visibility = 'hidden';
  });
  await page.screenshot({ path: `${DIR}/played-level${level}.png`, timeout: 300000 });
  console.log(`played at level ${level}: ${DIR}/played-level${level}.png`);
  await ctx.close();
}
await browser.close();
stop();
process.exit(0);
