// CQ01 study (proto/cq01-balam only; never merges): matched frames of Balam Nightclaw in a match, on the settings
// agreed with lane B (HANDOFF "CQ01 shared baseline"): 1920×1080, deviceScaleFactor 1, `?test=1`, Graphics High,
// render scale 1 (Standard), the default field of view, Reduce flashing on (its default), training_range at the
// spawn's light and facing, Balam (`look=core.aztecjaguar`). The page's clock is frozen and stepped
// (e2e/frameClock.mjs), so each frame is the same moment on every run.
//
//   pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4871 --strictPort --host 127.0.0.1
//   CQ_SET=fp CQ_FP=body node tools/proto/cq01-match.mjs http://127.0.0.1:4871 <out dir>
//
// CQ_SET=fp (first person: CQ_FP=body | arms | shield (Full body with the riot shield worn: the fallback arms);
// the rifle idle, aiming, firing, reloading, swapped to the pistol and back, a quick melee; then the spear idle and
// striking), CQ_SET=tp (third person, the shoulder view: the rifle's single shots and a burst, frame by frame,
// with the rounds fired counted; the spear idle, walking, striking and recovering), CQ_TOGGLE=1 sets
// `window.__cq01 = { meleeNoPistolShift: true, meleeCup: true }` (the spear support prototypes). CQ_RIFLE (default core.rifle).
// CQ_GLB=<file> serves that file as Balam's body (a rebake; Playwright route), CQ_NAME names it in the pictures;
// CQ_ONLY=<regex> takes only the pictures whose state matches (the steps between are the same).
// Each frame: <out>/<set>-<mode>-<state>.jpg (960×540) and <…>-hands.jpg (the 1:1 crop where the hands are), and in the
// report which colour and normal map the body holds then (`mapHeld`: the materials' maps as bound, and
// `window.__charTextures()`: in a match another player's map is capped to 1024 and a swap is refused while the body is
// drawn within 6.5 m, content/characterTextures.ts).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';
import { installFrameClock } from '../../e2e/frameClock.mjs';

const base = process.argv[2] ?? 'http://127.0.0.1:4871';
const out = process.argv[3] ?? 'cq01-match';
const SET = process.env.CQ_SET ?? 'fp';
const FP = process.env.CQ_FP ?? 'body';
const RIFLE = process.env.CQ_RIFLE ?? 'core.rifle';
const TOGGLE = process.env.CQ_TOGGLE === '1';
const GLB = process.env.CQ_GLB ?? null;
const ONLY = process.env.CQ_ONLY ? new RegExp(process.env.CQ_ONLY) : null;
const tag = `${SET}-${SET === 'fp' ? FP : 'tp'}${TOGGLE ? '-proto' : ''}${process.env.CQ_NAME ? `-${process.env.CQ_NAME}` : ''}`;
mkdirSync(out, { recursive: true });

const FIRE = 2, RELOAD = 4, MELEE = 2048;
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
// (Small until the match plays: on a software renderer the countdown's ticks wait on 1080p High frames.)
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 }, deviceScaleFactor: 1 });
await ctx.addInitScript(installFrameClock);
if (GLB) {
  const body = readFileSync(GLB);
  await ctx.route('**/characters/meshy_aztecjaguar.glb*', (route) => route.fulfill({ status: 200, contentType: 'model/gltf-binary', body }));
}
await ctx.addInitScript(([fp, toggle]) => {
  try {
    localStorage.setItem('tiletrigger.graphics', 'high');
    localStorage.setItem('tiletrigger.renderScale', 'sharp');
    localStorage.setItem('tiletrigger.frameCap', '0');
    localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.firstPerson', fp === 'arms' ? 'arms' : 'body');
  } catch {}
  if (toggle) window.__cq01 = { meleeNoPistolShift: true, meleeCup: true };
}, [FP, TOGGLE]);
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}/?offline=training_range&test=1&god=1&bots=1&sim=main&look=core.aztecjaguar`);
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing' && window.__match && window.__give, null, { timeout: 300_000 });
// The bot out of the way for good (only Balam in the pictures).
await page.evaluate(() => {
  for (const c of window.__match.combatants()) if (c && c.slot !== window.__cs.slot && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
});
await page.evaluate(() => {
  if (document.pointerLockElement) document.exitPointerLock();
  window.__cs.input.setTouchEngaged(true);
  window.__cs.input.pitch = 0;
});
await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf, #hitmarker, .hint-bar, #fight-hint { display: none !important; }' });
let frozen = false;
const give = async (w) => {
  await page.evaluate((id) => window.__give(id), w);
  // (Once the clock is frozen the page's own polling stands still: step it until the weapon is in hand.)
  if (frozen) {
    for (let i = 0; i < 200 && !(await page.evaluate((id) => window.__cs.local.weapon?.id === id, w)); i++) await page.evaluate(() => window.__frameClock.step(1000 / 60));
  } else await page.waitForFunction((id) => window.__cs.local.weapon?.id === id, w, { timeout: 60_000 });
};
const input = (o) => page.evaluate((v) => (window.__autoInput = v), o);
await give('core.pistol');
await give(RIFLE);
// Models load on the real clock first.
for (let i = 0; i < 40; i++) await page.waitForTimeout(250);
await page.evaluate(() => window.__frameClock.freeze());
frozen = true;
const step = (ms) => page.evaluate((m) => { const n = Math.round(m / (1000 / 60)); for (let i = 0; i < n; i++) window.__frameClock.step(1000 / 60); }, ms);
/** Steps until `fn()` (page) is true or `ms` pass. */
const stepUntil = async (src, ms) => {
  for (let t = 0; t < ms; t += 50) {
    if (await page.evaluate(src)) return true;
    await step(50);
  }
  return false;
};
const report = { tag, rifle: RIFLE, glb: GLB, frames: [], errors };
const state = () =>
  page.evaluate(() => {
    const cs = window.__cs;
    const v = cs.view;
    // Which maps your own body holds now (the first-person forearms are cut from it and share its material).
    const maps = {};
    for (const m of v.avatars?.get(cs.slot)?.anim?.ch?.meshes ?? [])
      for (const sm of m.material?.subMaterials ?? [m.material])
        for (const slot of ['albedoTexture', 'bumpTexture']) {
          const t = sm?.[slot];
          if (t) maps[slot] = `${t.getSize().width}x${t.getSize().height}`;
        }
    return { weapon: cs.local.weapon?.id, mag: cs.local.weapon?.mag ?? cs.local.mag ?? null, third: cs.thirdPerson(), body: v.hasFirstPersonBody?.(), arms: v.hasFirstPersonArms?.(), mapHeld: { maps, charTextures: window.__charTextures?.() ?? null } };
  });
const HANDS = { left: 640, top: 400, width: 1280, height: 680 };
const snap = async (name) => {
  if (ONLY && !ONLY.test(name)) return;
  // Drawn at full size for the picture only (a software renderer steps 1080p High frames slowly): the frame at this
  // moment, the page's time not moved (a step of 0 ms draws once).
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => {
    window.__cs.view.scene?.getEngine().resize();
    window.__frameClock.step(0);
  });
  const png = await page.screenshot({ type: 'png' });
  await page.setViewportSize({ width: 480, height: 270 });
  await page.evaluate(() => window.__cs.view.scene?.getEngine().resize());
  await sharp(png).resize(960, 540).jpeg({ quality: 84 }).toFile(join(out, `${tag}-${name}.jpg`));
  if (SET === 'fp') await sharp(png).extract(HANDS).jpeg({ quality: 86 }).toFile(join(out, `${tag}-${name}-hands.jpg`));
  else await sharp(png).extract({ left: 560, top: 140, width: 1000, height: 800 }).jpeg({ quality: 86 }).toFile(join(out, `${tag}-${name}-hands.jpg`));
  report.frames.push({ name, ...(await state()) });
};

if (SET === 'fp') {
  if (FP === 'shield') {
    // The fallback: the riot shield in hand keeps the arms (view.ts), then the pistol back and the rifle.
    await give('core.riot_shield');
    await step(1500);
    await snap('shield-idle');
    await give(RIFLE);
    await step(1500);
  }
  await step(1500);
  await snap('rifle-idle');
  await input({ buttons: 0, zoom: true });
  await step(700);
  await snap('rifle-ads');
  await input({ buttons: FIRE, zoom: true });
  await step(34);
  await snap('rifle-ads-fire-f2');
  await step(66);
  await snap('rifle-ads-fire-f6');
  await input({ buttons: 0 });
  await step(800);
  await input({ buttons: FIRE });
  await step(34);
  await snap('rifle-hip-fire-f2');
  await step(150);
  await snap('rifle-hip-fire-f11');
  await input({ buttons: 0 });
  await step(800);
  await input({ buttons: 0, once: RELOAD });
  for (const [ms, n] of [[300, 'reload-0.3s'], [500, 'reload-0.8s'], [600, 'reload-1.4s']]) {
    await step(ms);
    await snap(`rifle-${n}`);
  }
  await step(2500);
  await give('core.pistol');
  await step(84);
  await snap('swap-pistol-f5');
  await step(300);
  await snap('swap-pistol-0.4s');
  await step(800);
  await snap('pistol-idle');
  await give(RIFLE);
  await step(150);
  await snap('swap-rifle-0.15s');
  await step(1000);
  await input({ buttons: 0, once: MELEE });
  await step(100);
  await snap('rifle-melee-0.1s');
  await step(150);
  await snap('rifle-melee-0.25s');
  await step(1500);
  await give('core.spear');
  await step(1500);
  await snap('spear-idle');
  await input({ buttons: FIRE });
  await step(50);
  await input({ buttons: 0 });
  for (const [ms, n] of [[100, 'strike-0.15s'], [150, 'strike-0.3s'], [250, 'strike-0.55s']]) {
    await step(ms);
    await snap(`spear-${n}`);
  }
} else {
  await page.keyboard.press('KeyH');
  await stepUntil(() => window.__cs.thirdPerson() && !!window.__cs.view.muzzleOf(window.__cs.slot), 10_000);
  await step(1500);
  await snap('rifle-idle');
  // Single shots: one tap, then frame by frame.
  const mag0 = (await state()).mag;
  await input({ buttons: 0, once: FIRE });
  for (const f of [1, 2, 3, 5, 8, 12, 20, 40]) {
    await step(1000 / 60);
    if ([1, 2, 3, 5, 8, 12, 20, 40].includes(f)) await snap(`rifle-single-f${f}`);
  }
  await step(800);
  const mag1 = (await state()).mag;
  // A burst: the trigger held 0.5 s, a frame every 50 ms, then the recovery.
  await input({ buttons: FIRE });
  for (let t = 50; t <= 500; t += 50) {
    await step(50);
    if (t % 100 === 0) await snap(`rifle-burst-${t}ms`);
  }
  await input({ buttons: 0 });
  for (const t of [100, 300, 800]) {
    await step(t === 100 ? 100 : t === 300 ? 200 : 500);
    await snap(`rifle-burst-after-${t}ms`);
  }
  const mag2 = (await state()).mag;
  report.rounds = { single: mag0 !== null && mag1 !== null ? mag0 - mag1 : null, burst: mag1 !== null && mag2 !== null ? mag1 - mag2 : null, mag: [mag0, mag1, mag2] };
  await give('core.spear');
  await step(1500);
  await snap('spear-idle');
  await input({ forward: 1, buttons: 0 });
  await step(600);
  await snap('spear-walk-0.6s');
  await step(400);
  await snap('spear-walk-1.0s');
  await input({ forward: 0, buttons: 0 });
  await step(1200);
  await input({ buttons: FIRE });
  await step(50);
  await input({ buttons: 0 });
  for (const [ms, n] of [[100, 'strike-0.15s'], [150, 'strike-0.3s'], [250, 'strike-0.55s'], [500, 'strike-1.05s']]) {
    await step(ms);
    await snap(`spear-${n}`);
  }
}
writeFileSync(join(out, `${tag}.json`), JSON.stringify(report, null, 1));
console.log(`${tag}: ${report.frames.length} frames${report.rounds ? `, rounds ${JSON.stringify(report.rounds)}` : ''}${errors.length ? `, page errors: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
