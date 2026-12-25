// PROTOTYPE, by hand (proto/inverter-cues): what the Gravity Inverter's own pieces add to a frame, one to six at once, in one and four views.
// The page's clock stands still at one moment (e2e/frameClock.mjs). Draws and triangles: that whole frame with the pieces shown and hidden. Time: the pieces
// are drawn over their floor alone, shown and hidden by turns (the rest of the scene is most of a frame and all of its noise), and set against the whole frame's time.
// Between the moments the page draws at a tenth of its size, so that the machine gets on. The pieces are the ring, the stones, the light and a lift's column.
// IC_TRIMS="skip,cut,low,foot,held": besides, the light trimmed (see __trim), each photographed and timed the same way on the same frame.
// IC_LEVELS="1,1.5,2": pictures only, no timing: that one standing moment without the pieces, with the light as it is, and with the leaner one (skip) drawn that many times as strong.
// IC_DIST IC_OUT IC_JOBS="quality:seats[:floor],…" [IC_TURNS=40] [IC_BUDGET=16 (seconds a moment, at least 6 turns)] [IC_CASES="look,trigger:phase-count+phase-count …"] [IC_DIAG=1: the raw times]
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { installFrameClock } from '../../e2e/frameClock.mjs';
const E = process.env, PORT = E.IC_PORT ?? '4896', C = `http://127.0.0.1:${PORT}`, FLOORS = { dark: [6, -80, 'runway_nine'], sand: [-18, -27, 'pharaohs_reach'], snow: [-80, -112, 'glacier_line'] }, TURNS = +(E.IC_TURNS ?? 40), BUDGET = +(E.IC_BUDGET ?? 16);
if (await fetch(C).then(() => true, () => false)) { console.error('port taken'); process.exit(2); }
const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--outDir', E.IC_DIST, '--port', PORT, '--strictPort', '--host', '127.0.0.1'], { stdio: 'ignore', detached: true });
process.on('exit', () => { try { process.kill(-server.pid); } catch {} });
for (let i = 0; i < 240 && !(await fetch(C).then((r) => r.ok, () => false)); i++) await sleep(250);
const q = (l, p) => { const x = [...l].sort((a, b) => a - b); return x[Math.floor((x.length - 1) * p)]; };
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'], executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const spec = JSON.parse(readFileSync(new URL('../../content/throwables.json', import.meta.url), 'utf8')).throwables.find((t) => t.kind === 'inverter').projectile;
for (const job of E.IC_JOBS.split(',')) {
  const [quality, seats, floor = 'dark'] = job.split(':'), [fx, fz, MAP] = FLOORS[floor], n = +seats, t0 = Date.now();
  const ctx = await browser.newContext({ viewport: n === 1 ? { width: 960, height: 540 } : { width: 1280, height: 720 } });
  try {
    await ctx.addInitScript(() => { window.__realNow = performance.now.bind(performance); });
    await ctx.addInitScript(installFrameClock);
    await ctx.addInitScript((g) => { localStorage.setItem('tiletrigger.graphics', g); localStorage.setItem('cs.mapVote', '0'); }, quality);
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(`  page error: ${e.message.slice(0, 200)}`));
    await page.goto(`${C}/?offline=${MAP}&gamemode=core.tdm&bots=${6 + n}&test=1&sim=main&god=1${n > 1 ? `&seats=${n}` : ''}`);
    await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 900000, polling: 1000 }); await sleep(8000);
    await page.evaluate(([spec, X, Z]) => {
      const v = window.__cs.view, m = window.__match, sc = v.scene, V = sc.activeCamera.position.constructor; m.phaseEndTick = Infinity; window.__spec = spec;
      v.setViewmodel?.(undefined); v.setViewmodel = () => {};
      const h = v.raycastLevel({ x: X, y: 20, z: Z }, { x: 0, y: -1, z: 0 }, 40), y = h ? 20 - h.dist : 0;
      // Six bots in two rows, each on their own mark; the eyes 6.5 m off, all on the group.
      const at = [0, 1, 2, 3, 4, 5].map((i) => [X + ((i % 3) - 1) * 3.4, Z + (i < 3 ? 0 : 3.4)]), eyes = [[0, -6.5], [6.5, -1], [-6.5, -1], [0.5, 9.5]].map(([a, b]) => ({ x: X + a, y: y + 1.65, z: Z + 1.7 + b }));
      const look = { x: X, y: y + 1.4, z: Z + 1.7 }, aim = (s) => { const d = { x: look.x - s.x, y: look.y - s.y, z: look.z - s.z }; return [Math.atan2(d.x, d.z), Math.asin(d.y / Math.hypot(d.x, d.y, d.z))]; };
      const o = v.setCamera.bind(v); if (!sc.activeCameras?.length) v.setCamera = () => o(eyes[0], ...aim(eyes[0]), 0.95, 0);
      else sc.onBeforeRenderObservable.add(() => sc.activeCameras.forEach((c, i) => { const s = eyes[i % 4]; c.position.copyFromFloats(s.x, s.y, s.z); c.setTarget(new V(look.x, look.y, look.z)); }));
      const bots = m.combatants().filter((c) => c.kind === 'bot').slice(0, 6), step = m.step.bind(m); window.__bots = bots.length;
      m.step = (...x) => { bots.forEach((c, i) => { if (!c.alive) m.spawn(c); c.invulnerable = true; if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }); const p = c.move.pos; if (window.__stand) { c.move = { pos: { x: at[i][0], y, z: at[i][1] }, velY: 0, grounded: true }; } else { p.x = at[i][0]; p.z = at[i][1]; } }); return step(...x); };
      window.__plant = (k, inMs) => { const me = m.combatants().find((c) => c.kind === 'human'); for (let i = 0; i < k; i++) m.projectiles.push({ id: m.nextProjectileId++, owner: me.slot, by: me, side: me.faction, spec: window.__spec, weapon: 'core.inverter', pos: { x: at[i][0], y: y + 0.06, z: at[i][1] }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 5400, age: 0, stuck: true, armAt: m.tick + Math.round((inMs / 1000) * 60) }); };
      window.__clear = () => { m.projectiles.length = 0; };
      const shown = () => sc.meshes.filter((x) => x.isEnabled() && x.visibility > 0.001 && (x.getTotalVertices() > 0 || x.sourceMesh));
      window.__mark = () => { window.__was = new Set(shown()); };
      // What is drawn now and wasn't at the mark, near the group: the device's own model is left out (every look has it), and so are the fighters.
      window.__pieces = () => { const skip = (x) => { for (let p = x; p; p = p.parent) if (/^(thrown_|avatar|corpse|bot|player|gun|weapon)/i.test(p.name)) return true; return false; };
        // (An effect's meshes keep their bounds at the origin: doNotSyncBoundingInfo. New since the mark is enough for them.)
        window.__list = shown().filter((x) => !window.__was.has(x) && !skip(x) && (x.doNotSyncBoundingInfo || V.Distance(x.getBoundingInfo().boundingSphere.centerWorld, new V(X, y, Z + 1.7)) < 14)); return window.__list.map((x) => (x.doNotSyncBoundingInfo ? 'light ' : '') + x.name.replace(/\d+/g, '#')); };
      // Everything else taken out of the picture but the floor under the group, and put back.
      window.__strip = (on) => { if (on) { const floor = sc.pickWithRay(new (sc.createPickingRay(0, 0, null, sc.activeCamera ?? sc.activeCameras[0]).constructor)(new V(X, y + 3, Z + 1.7), new V(0, -1, 0), 10), (m) => m.isEnabled() && m.isVisible && !/^(thrown_|avatar)/.test(m.name))?.pickedMesh; window.__out = shown().filter((x) => x !== floor && !window.__list.includes(x) && !window.__list.some((l) => l.isDescendantOf?.(x)) && !/^sky/.test(x.name)); for (const x of window.__out) x.isVisible = false; return [floor?.name ?? null, window.__out.length]; } for (const x of window.__out) x.isVisible = true; return null; };
      window.__time = (k, on, part) => { const list = part ? window.__list.filter((x) => new RegExp(part).test(x.name)) : window.__list; if (part) for (const x of window.__list) x.setEnabled(false); for (const x of list) x.setEnabled(on); const gl = sc.getEngine()._gl, px = new Uint8Array(4), t = []; for (let i = 0; i < k; i++) { const s = window.__realNow(); sc.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); t.push(window.__realNow() - s); } for (const x of window.__list) x.setEnabled(true); return t; };
      // The same frame's draws and triangles, all views together.
      window.__count = (on, list = window.__list) => { for (const x of list) x.setEnabled(on); const c = sc.getEngine()._drawCalls; for (let f = 0; f < 2; f++) { c?.fetchNewFrame(); sc.render(); } c?.addCount(0, true); for (const x of list) x.setEnabled(true); return { draws: c?.current ?? 0, tris: Math.round(sc.getActiveIndices() / 3) }; };
      // The light trimmed. Its three shells (Lift_01, Lift_02, Upward) are 2.9, 3.9 and 2.9 m high and fade out upwards. `skip` leaves out the inner two, as an entry of
      // content/vfx.json can (`skip`); `foot` all three; `cut` each one's top quarter; `low` makes them 60 % as high besides; `held` keeps today's height on the 4 m circle.
      const TRIMS = { skip: [1, 'Lift_02|Upward', false], foot: [1, 'Lift_|Upward', false], cut: [1, '', true], low: [0.6, '', true], held: [0.7, 'Lift_02|Upward', false] };
      window.__trim = (kind) => { const [k, out, cut] = TRIMS[kind] ?? [1, '', false], shells = /^gv_(Lift_|Upward)/, all = (window.__all ??= window.__list); window.__list = all;
        for (const x of all) { if (!/^gv_/.test(x.name)) continue; const s = x._thinInstanceDataStorage.matrixData, sm = x.subMeshes[0]; x.__was ??= [Float32Array.from(s), sm.indexStart, sm.indexCount]; s.set(x.__was[0]); [sm.indexStart, sm.indexCount] = [x.__was[1], x.__was[2]]; x.setEnabled(true);
          if (kind && shells.test(x.name)) { const foot = y + 0.04; s[5] *= k; s[13] = foot + (s[13] - foot) * k; if (cut) { sm.indexStart = x.__was[1] + x.__was[2] / 4; sm.indexCount = (x.__was[2] * 3) / 4; } } x.thinInstanceBufferUpdated('matrix'); }
        if (kind && out) { const gone = new RegExp(`^gv_(${out})`); for (const x of all) if (gone.test(x.name)) x.setEnabled(false); window.__list = all.filter((x) => !gone.test(x.name)); } if (!kind) window.__all = undefined; return window.__list.length; };
      const eng = sc.getEngine(), level = eng.getHardwareScalingLevel(); window.__small = (on) => eng.setHardwareScalingLevel(on ? level * 10 : level);
      window.__shot = () => { sc.render(); return sc.getEngine().getRenderingCanvas().toDataURL('image/png'); };
      window.__stand = true;
      // The light's pieces this many times as strong (a piece's strength is its pextra.w), at most whole.
      window.__level = (k) => { for (const x of window.__all ?? window.__list) { if (!/^gv_/.test(x.name)) continue; const d = x._userThinInstanceBuffersStorage.data.pextra; x.__l ??= d[3]; d[3] = Math.min(1, x.__l * k); x.thinInstanceBufferUpdated('pextra'); } };
    }, [spec, fx, fz]);
    const small = (on) => page.evaluate((on) => window.__small(on), on);
    const step = (ms, f = 1000 / 30) => page.evaluate(([ms, f]) => { const bad = []; for (let t = 0; t < ms; t += f) bad.push(...window.__frameClock.step(f)); return bad; }, [ms, f]).then((b) => b.length && console.log('  step error', b[0]));
    await sleep(1500); await page.evaluate(() => window.__frameClock.freeze());
    // (A lift is the same picture in every look, so it is timed once; the cue's ring is today's ring.)
    const CASES = E.IC_CASES ?? 'today,today:armed-1+armed-6+cue-6+lift-1+lift-3+lift-6 cueglow,today:armed-1+armed-6+cue-6 cue,today:armed-6 cueglow,circle:armed-6 cueglow,square:armed-6';
    console.log(`${job}: ${await page.evaluate(() => window.__bots)} fighters on the marks`);
    for (const line of CASES.split(' ')) for (const pk of line.split(':')[1].split('+')) {
      const look = line.split(':')[0], phase = pk.split('-')[0], k = +pk.split('-')[1];
      // Lying armed for good, 0.3 s into the cue, or 0.35 s into the lift (ring and columns both drawn).
      await page.evaluate((s) => { window.__clear(); window.__inv.set(s); window.__inv.trial.still = null; window.__stand = true; }, look); await small(true); await step(2600, 50); await page.evaluate(() => window.__mark());
      const none = await page.evaluate(() => window.__count(true, []));
      if (phase === 'lift') { await page.evaluate((k) => { window.__lifts = window.__cs.view.floatLifts; window.__plant(k, 200); }, k); let i = 0; while (i++ < 60 && !(await page.evaluate(() => window.__cs.view.floatLifts - window.__lifts))) await step(33); await page.evaluate(() => (window.__stand = false)); await step(350); }
      else { await page.evaluate(([k, ms]) => { window.__inv.trial.still = ms; window.__plant(k, 60000); }, [k, phase === 'cue' ? 300 : 4000]); await step(phase === 'cue' ? 600 : 2500, 50); }
      await small(false); await step(34);
      const names = await page.evaluate(() => window.__pieces()), lifted = await page.evaluate(() => window.__match.combatants().filter((c) => c.kind === 'bot' && c.move.pos.y > window.__match.combatants().find((h) => h.kind === 'human').move.pos.y + 0.3).length);
      if (E.IC_LEVELS) {
        const shot = async (tag) => writeFileSync(`${E.IC_OUT}/level-${quality}-${n}-${floor}-${tag}.png`, Buffer.from((await page.evaluate(() => window.__shot())).split(',')[1], 'base64'));
        if (look.startsWith('today')) { await shot('today'); continue; }
        await page.evaluate(() => window.__count(false)); await shot('none'); await page.evaluate(() => window.__count(true)); await shot('full');
        const m = await page.evaluate(() => window.__trim('skip')); for (const s of E.IC_LEVELS.split(',')) { await page.evaluate((s) => window.__level(+s), s); await shot(`lean-${s}`); }
        console.log('LEVELS', job, `${names.length} pieces, ${m} without the inner curtains; strength ${await page.evaluate(() => [...new Set(window.__list.filter((x) => /^gv_/.test(x.name)).map((x) => x.__l))].join(' '))}`);
        await page.evaluate(() => { window.__level(1); window.__trim(null); window.__time(1, true); }); continue;
      }
      const [shown, hidden, whole] = await page.evaluate(() => { window.__time(2, true); window.__time(2, false); return [window.__count(true), window.__count(false), window.__time(6, true).slice(1)]; });
      if (E.IC_OUT && (k === 6 || E.IC_TRIMS)) writeFileSync(`${E.IC_OUT}/cost-${quality}-${n}-${look.replace(',', '-')}-${phase}${k === 6 ? '' : `-${k}`}.png`, Buffer.from((await page.evaluate(() => window.__shot())).split(',')[1], 'base64'));
      const stripped = await page.evaluate(() => { const r = window.__strip(true); window.__time(3, true); window.__time(3, false); return r; });
      // A turn: four frames of each kind, the first of them dropped, the kinds' order turned about; its figure the difference of the two middles.
      const turns = async (part, budget) => { const on = [], off = [], d = [], began = Date.now(); for (let r = 0; r < TURNS && (r < 6 || Date.now() - began < budget * 1000); r++) { const got = {}; for (const w of r % 2 ? [true, false] : [false, true]) got[w] = (await page.evaluate(([w, part]) => window.__time(4, w, part), [w, part])).slice(1); on.push(...got.true); off.push(...got.false); d.push(q(got.true, 0.5) - q(got.false, 0.5)); } return { on, off, d }; };
      const { on, off, d } = await turns(undefined, BUDGET);
      // What each part of today's look costs by itself (six armed): the ring, the clods, and the light's own three.
      if (look === 'today,today' && phase === 'armed' && k === 6) for (const [part, name] of [['_ring(Shade)?$', 'ring'], ['_chunks$', 'clods'], ['gv_Lift', "the light's curtain"], ['gv_Upward', "the light's rising streaks"], ['gv_Ground', "the light's floor"]]) {
        const p = await turns(part, BUDGET / 3); console.log('PART', job, name, `middle ${q(p.d, 0.5).toFixed(1)} ms (middle half ${q(p.d, 0.25).toFixed(1)} to ${q(p.d, 0.75).toFixed(1)}), ${p.d.length} turns; ${names.filter((x) => new RegExp(part.replace('$', '')).test(x)).length} meshes`);
      }
      const alone = await page.evaluate(() => { const a = window.__count(true).draws, b = window.__count(false).draws; window.__strip(false); window.__time(1, true); return [b, a]; });
      const count = {}; for (const x of names) count[x] = (count[x] ?? 0) + 1;
      console.log('COST', job, look, phase, k, `whole frame ${q(whole, 0.5).toFixed(1)} ms; alone hidden ${q(off, 0.5).toFixed(1)} ms, shown ${q(on, 0.5).toFixed(1)} ms, ${d.length} turns: middle ${q(d, 0.5).toFixed(1)} ms (middle half ${q(d, 0.25).toFixed(1)} to ${q(d, 0.75).toFixed(1)}) = ${((100 * q(d, 0.5)) / q(whole, 0.5)).toFixed(1)} % of the frame; draws ${hidden.draws} -> ${shown.draws} (none lying: ${none.draws}; alone ${alone[0]} -> ${alone[1]}), triangles ${hidden.tris} -> ${shown.tris}; lifted ${lifted}; ${names.length} pieces`, JSON.stringify(count), JSON.stringify(stripped));
      for (const kind of phase === 'armed' && look.startsWith('cueglow') ? (E.IC_TRIMS ?? '').split(',').filter((x) => x && (x === 'skip' || (x === 'held') === look.endsWith('circle'))) : []) {
        const m = await page.evaluate((kind) => window.__trim(kind), kind), draws = await page.evaluate(() => [window.__count(false).draws, window.__count(true).draws]);
        if (E.IC_OUT) writeFileSync(`${E.IC_OUT}/trim-${quality}-${n}-${look.replace(',', '-')}-${k}-${kind}.png`, Buffer.from((await page.evaluate(() => window.__shot())).split(',')[1], 'base64'));
        await page.evaluate(() => { window.__strip(true); window.__time(3, true); window.__time(3, false); }); const p = await turns(undefined, BUDGET); await page.evaluate(() => { window.__strip(false); window.__trim(null); window.__time(1, true); });
        console.log('TRIM', job, look, k, kind, `middle ${q(p.d, 0.5).toFixed(1)} ms (middle half ${q(p.d, 0.25).toFixed(1)} to ${q(p.d, 0.75).toFixed(1)}), ${p.d.length} turns; draws ${draws[0]} -> ${draws[1]}; ${m} meshes`);
      }
      if (E.IC_DIAG) console.log('  RAW on', on.map((x) => x.toFixed(0)).join(' '), '\n  RAW off', off.map((x) => x.toFixed(0)).join(' '), '\n  RAW whole', whole.map((x) => x.toFixed(0)).join(' '));
    }
  } catch (e) { console.log(`  FAILED ${job}: ${e.message.slice(0, 500)}`); }
  await ctx.close(); console.log(`${job} ${Math.round((Date.now() - t0) / 1000)} s`);
}
await browser.close(); console.log('INVERTER COST DONE'); process.exit(0);
