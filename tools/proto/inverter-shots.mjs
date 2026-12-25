// PROTOTYPE, by hand (proto/inverter-cues): the Gravity Inverter's looks and triggers, on dark and pale floors.
// IV_DIST IV_OUT IV_JOBS="quality:seats:calm(1|0):what[:floor+floor],…" what: looks | triggers | wide | lifts | light (cue + light alone)
// IV_STRONG=1.5,2: the light drawn that many times as strong (view.ts INVERTER_LIFT_LEVEL is 0.4), each strength photographed in turn.
// IV_SKIP="Lift_02|Upward" IV_TAG=-lean: those shells of the light left out (as an entry's `skip` in content/vfx.json does), the pictures named so.
// IV_QUERY=&perfoff=clouds: the same light in every picture (on Medium and High a cloud's shade passes over the floor).
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
const E = process.env, PORT = E.IV_PORT ?? '4892', C = `http://127.0.0.1:${PORT}`, OUT = E.IV_OUT;
if (await fetch(C).then(() => true, () => false)) { console.error('port taken'); process.exit(2); }
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', E.IV_DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(C).then((r) => r.ok, () => false)); i++) await sleep(250);
// Flat open places: Runway Nine at dusk (asphalt, brown earth under a green lamp, grass), sand by day, snow. A job's floors are one map's.
const FLOORS = { dark: [6, -80], brown: [36, -28], grass: [-96, 40], sand: [-18, -27, 'pharaohs_reach'], snow: [-80, -112, 'glacier_line'] };
const frames = (page, n) => page.evaluate((n) => new Promise((res) => { const sc = window.__cs.view.scene; let k = 0; const o = sc.onAfterRenderObservable.add(() => { if (++k >= n) { sc.onAfterRenderObservable.remove(o); res(); } }); }), n);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'], executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const STRONG = (E.IV_STRONG ?? '1').split(',').map(Number);
for (const job of E.IV_JOBS.split(',')) {
  const [quality, seats, calm, what, only] = job.split(':'), floors = (all) => (only ? only.split('+') : all), [fx, fz, MAP = 'runway_nine'] = FLOORS[floors(['dark'])[0]], t0 = Date.now(), n = +seats;
  const ctx = await browser.newContext({ viewport: { width: 960, height: n === 1 ? 540 : 1080 } });
  try {
    await ctx.addInitScript(([g, c]) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.reduceFlashing', c); }, [quality, calm]);
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
    await page.goto(`${C}/?offline=${MAP}&gamemode=core.tdm&bots=6&test=1&sim=main&god=1${n > 1 ? `&seats=${n}` : ''}${E.IV_QUERY ?? ''}`);
    await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 }); await sleep(8000);
    await page.addStyleTag({ content: '#hud, .hud, #crosshair, #viewmodel, .noticed-cue, [class*="hud"] { visibility: hidden !important; }' });
    console.log('  calm', await page.evaluate(() => localStorage.getItem('tiletrigger.reduceFlashing')));
    await page.evaluate((park) => { const v = window.__cs.view, m = window.__match, sc = v.scene, V = sc.activeCamera.position.constructor; m.phaseEndTick = Infinity; window.__eyes = null; v.setViewmodel?.(undefined); v.setViewmodel = () => {};
      const o = v.setCamera.bind(v), aim = (s) => { const d = { x: s.tx - s.x, y: s.ty - s.y, z: s.tz - s.z }; return [Math.atan2(d.x, d.z), Math.asin(d.y / Math.hypot(d.x, d.y, d.z))]; };
      if (!sc.activeCameras?.length) v.setCamera = (...a) => { const s = window.__eyes?.[0]; return s ? o({ x: s.x, y: s.y, z: s.z }, ...aim(s), 0.95, 0) : o(...a); };
      else sc.onBeforeRenderObservable.add(() => { if (window.__eyes) sc.activeCameras.forEach((c, i) => { const s = window.__eyes[i % window.__eyes.length]; c.position.copyFromFloats(s.x, s.y, s.z); c.setTarget(new V(s.tx, s.ty, s.tz)); }); }, -1, true);
      const bots = m.combatants().filter((c) => c.kind === 'bot'), step = m.step.bind(m); window.__bots = bots; window.__hold = new Map();
      m.step = (...x) => { for (const c of bots) { if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: window.__hold.get(c.slot)?.yaw ?? 0, pitch: 0 }); const p = window.__hold.get(c.slot); if (c.alive && p && !c.float) c.move = { ...c.move, pos: { x: p.x, y: p.y, z: p.z }, velY: 0, grounded: true }; else if (c.alive && !p) c.move = { ...c.move, pos: { x: park[0], y: 0.05, z: park[1] }, velY: 0, grounded: true }; } return step(...x); };
      window.__floor = (x, z) => { const h = v.raycastLevel({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 40); return h ? 20 - h.dist : 0; };
      // Every planted one gone, then one at (x, z), its picture made anew in the look and trigger set.
      window.__plant = (list, spec) => { const me = m.combatants().find((c) => c.kind === 'human'); window.__inv.set(spec); m.projectiles.length = 0; for (const [x, z] of list) m.projectiles.push({ id: m.nextProjectileId++, owner: me.slot, by: me, side: me.faction, spec: { ...window.__spec, mine: { ...window.__spec.mine, triggerRadius: window.__inv.trial.trigger === 'today' ? 1.4 : 2, ...(window.__inv.trial.trigger === 'square' ? { corner: 0.6 } : {}) } }, weapon: 'core.inverter', pos: { x, y: window.__floor(x, z) + 0.06, z }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 540000, age: 0, stuck: true, armAt: 1e12 }); }; }, MAP === 'runway_nine' ? [0, 90] : [fx, fz - 90]);
    await page.evaluate(() => { const l = window.__cs.view.lasting, want = l.want.bind(l); window.__strong = 1; l.want = (id, key, at, place) => want(id, key, at, key === 'mine.inverter' && place ? { ...place, level: Math.min(1, (place.level ?? 1) * window.__strong) } : place); });
    if (E.IV_SKIP) await page.evaluate((out) => { const sc = window.__cs.view.scene, gone = new RegExp(`^gv_(${out})_`); sc.onBeforeRenderObservable.add(() => { for (const x of sc.meshes) if (gone.test(x.name)) x.isVisible = false; }); }, E.IV_SKIP);
    await page.evaluate((spec) => { window.__spec = spec; }, JSON.parse(readFileSync(new URL('../../content/throwables.json', import.meta.url), 'utf8')).throwables.find((t) => t.kind === 'inverter').projectile);
    const LOOKS = what === 'light' ? ['cueglow,today'] : what === 'looks' ? ['today,today', 'cueglow,today', 'cue,today'] : what === 'wide' ? ['today,today', 'cueglow,today', 'cueglow,circle', 'cueglow,square', 'cue,today', 'cue,circle', 'cue,square'] : ['cue,today', 'cue,circle', 'cue,square', 'today,today', 'today,circle', 'today,square'];
    const shot = async (name) => { await frames(page, 3); await sleep(700); await frames(page, 2); await page.screenshot({ path: `${OUT}/${quality}-${n}-${calm}-${name}${E.IV_TAG ?? ''}.png`, timeout: 300000 }); };
    // lifts: three enemies in the air at once, each on an Inverter of its own (its middle, its edge), the match held still 0.35 s and 1.2 s into it.
    for (const spec of what === 'lifts' ? ['today,today', 'cue,today', 'cue,circle', 'cue,square'] : []) for (const floor of floors(['dark', 'brown'])) {
      const [x, z] = FLOORS[floor], tag = `${floor}-${spec.replace(',', '-')}-lifts`;
      await page.evaluate(([x, z, spec]) => { const m = window.__match, me = m.combatants().find((c) => c.kind === 'human'), at = [[x, z], [x - 4.6, z + 2.2], [x + 4.6, z + 3]];
        if (!window.__halt) { const go = m.step.bind(m); window.__halt = { at: Infinity }; m.step = (...a) => (m.tick >= window.__halt.at ? [] : go(...a)); }
        window.__halt.at = Infinity; window.__hold.clear(); window.__plant(at, spec); window.__inv.trial.still = null; window.__at = { x, y: window.__floor(x, z), z };
        const foes = window.__bots.filter((c) => c.alive && c.faction !== me.faction).slice(0, 3); for (const c of foes) c.float = undefined; window.__foes = foes;
        foes.forEach((c, i) => { const [px, pz] = at[i], off = i * 0.55; window.__hold.set(c.slot, { x: px + off, y: window.__floor(px, pz) + 0.02, z: pz, yaw: Math.PI }); }); }, [x, z, spec]);
      await sleep(1500);
      await page.evaluate(() => { const m = window.__match; for (const p of m.projectiles) if (p.spec.float) p.armAt = m.tick; });
      const up = await page.waitForFunction(() => window.__foes.length && window.__foes.every((c) => c.float), null, { timeout: 60000, polling: 20 }).then(() => true, () => false);
      for (const [k, seconds] of [['early', 0.35], ['high', 1.2]]) {
        await page.evaluate((s) => { const m = window.__match, f = window.__foes.filter((c) => c.float).map((c) => c.float.t); window.__halt.at = m.tick + Math.max(0, Math.round(s * 60) - Math.max(0, ...f)); }, seconds);
        await page.waitForFunction(() => window.__match.tick >= window.__halt.at, null, { timeout: 60000, polling: 20 }).catch(() => {});
        await page.evaluate(([x, z, n]) => { const y = window.__at.y, e = (a, b, up = 1.65) => ({ x: x + a, z: z + b, y: y + up, tx: x, tz: z + 1.5, ty: y + 1.6 }); window.__eyes = n === 1 ? [e(0.6, -10)] : [e(0.6, -10), e(2, -16), e(-8, 1), e(7.3, 9.6)]; }, [x, z, n]);
        await shot(`${tag}-${k}`);
        console.log(`  LIFT ${tag} ${k} all up ${up} ${JSON.stringify(await page.evaluate(() => window.__foes.map((c) => ({ t: c.float?.t ?? null, up: +(c.move.pos.y - window.__at.y).toFixed(2) }))))}`);
      }
    }
    if (what === 'lifts') { await ctx.close(); console.log(`${job} ${Math.round((Date.now() - t0) / 1000)} s`); continue; }
    for (const floor of floors(n === 1 ? ['dark', 'brown', 'grass'] : ['dark', 'brown'])) for (const spec of LOOKS) {
      const [x, z] = FLOORS[floor];
      await page.evaluate(([x, z, spec]) => { const y = window.__floor(x, z); window.__plant([[x, z]], spec); window.__inv.trial.still = 4000; window.__hold.clear(); const b = window.__bots[0], r = window.__inv.trial.trigger === 'today' ? 1.4 : 2; window.__hold.set(b.slot, { x: x + r + 0.45, y: y + 0.02, z: z + 0.5, yaw: -Math.PI / 2 }); window.__at = { x, y, z }; }, [x, z, spec]);
      const views = { near: [0.6, -5], far: [2, -12] }, eye = ([a, b]) => ({ x: x + a, z: z + b, tx: x, tz: z });
      const put = (list) => page.evaluate((list) => { const y = window.__at.y; window.__eyes = list.map((e) => ({ ...e, y: y + (e.up ?? 1.65), ty: y + 0.25 })); }, list);
      const tag = `${floor}-${spec.replace(',', '-')}`; await sleep(1200);
      if (n === 1) {
        for (const by of STRONG) { await page.evaluate((by) => (window.__strong = by), by); const s = by === 1 ? '' : `-x${by}`;
          for (const [k, at] of Object.entries(views)) { await put([eye(at)]); await shot(`${tag}-${k}${s}`); }
          await put([{ x: x + 0.01, z: z - 0.4, tx: x, tz: z, up: 7 }]); await shot(`${tag}-top${s}`); }
        if (what === 'looks') { for (const ms of [140, 420, 900]) { await page.evaluate((ms) => (window.__inv.trial.still = ms), ms); await put([eye(views.near)]); await shot(`${tag}-cue${ms}`); } } }
      else { await put([eye(views.near), eye(views.far), eye([-5, 1]), eye([7.3, 6.6])]); for (const by of STRONG) { await page.evaluate((by) => (window.__strong = by), by); await shot(`${tag}${by === 1 ? '' : `-x${by}`}`); } }
    }
  } catch (e) { console.log(`  FAILED ${job}: ${e.message.slice(0, 500)}`); }
  await ctx.close(); console.log(`${job} ${Math.round((Date.now() - t0) / 1000)} s`);
}
await browser.close(); console.log('INVERTER SHOTS DONE'); process.exit(0);
