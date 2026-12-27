// hear.mjs.mjs <out dir>: BASE=<url>. One map of each loud background as a page plays it: six steps on concrete 6 m off, six at 10 m, six at 14 m, recorded behind the mixer.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2]; mkdirSync(out, { recursive: true });
const t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(0), 's', ...a);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('tiletrigger.graphics', 'low'); localStorage.setItem('cs.mapVote', '0'); } catch { /* */ } });
  for (const map of (process.env.MAPS ?? 'cedar_lane,ironworks,market_town,saltmarsh_harbor').split(',')) {
  const page = await ctx.newPage(); page.on('pageerror', (x) => say('pageerror', x.message));
  await page.goto(`${process.env.BASE}/?test=1&seed=1&god=1&offline=${map}&gamemode=core.tdm&bots=1&seats=1`, { timeout: 600000 });
  await page.waitForFunction(() => window.__cs?.view && window.__cs.local && window.__sim, null, { timeout: 900000 });
  await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 240000 }).catch(() => say('not prewarmed'));
  await page.mouse.click(200, 100);
  await page.evaluate(async () => { const a = window.__audio; a.unlock(); const t = Date.now(); while ((!a.ctx || a.ctx.state !== 'running' || a.stats.loaded < 100) && Date.now() - t < 60000) await new Promise((r) => setTimeout(r, 200)); });
  say('playing', await page.evaluate(() => ({ state: window.__audio.ctx.state, stats: window.__audio.stats, counts: window.__cs.mapSounds?.().counts, ids: window.__cs.mapSounds?.().ids })));
  await page.evaluate(() => {
    const a = window.__audio, dest = a.ctx.createMediaStreamDestination(); a.master.connect(dest);
    window.__rec = () => { const chunks = [], r = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 160000 }); r.ondataavailable = (e) => chunks.push(e.data); r.start(500); const began = a.ctx.currentTime;
      return { began, stop: () => new Promise((ok) => { r.onstop = async () => { const b = new Uint8Array(await new Blob(chunks).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); ok(btoa(s)); }; r.stop(); }) }; };
    // The player stands where the scene is; everybody else far off.
    window.__stand = (p) => { clearInterval(window.__hold); const put = () => window.__sim.eval(((m, _me, [me, e]) => { for (const c of m.slots) { if (!c) continue; const mine = c.slot === me; if (!mine) { c.move = { ...c.move, pos: { x: 190, y: 3, z: -190 }, velY: 0 }; continue; } const g = m.physics.raycastWorld({ x: e[0], y: e[1] + 1, z: e[2] }, { x: 0, y: -1, z: 0 }, 30); c.move = { ...c.move, pos: { x: e[0], y: e[1] + 1 - (g ?? 1) + 0.02, z: e[2] }, velY: 0 }; } }).toString(), [window.__cs.slot, p]); void put(); window.__hold = setInterval(() => void put(), 100); };
    window.__state = () => ({ tick: window.__cs.mapSounds().counts, echo: { ...window.__audio.echoStats }, played: window.__audio.stats.played, y: window.__cs.view.camera.position.asArray().map((v) => +v.toFixed(1)) });
  });

  const at = await page.evaluate(() => { const c = window.__cs.view.camera.position; return [c.x, c.y - 1.6, c.z]; });
  await page.evaluate((p) => window.__stand(p), at); await page.waitForTimeout(5000);
  await page.evaluate(() => { window.__r = window.__rec(); });
  const beds = await page.evaluate(() => { const a = window.__audio, c = window.__cs.view.camera.position; let t = 2; for (const d of [6, 10, 14]) { for (let i = 0; i < 6; i++) a.play('footstep', { at: { x: c.x + d, y: c.y - 1.5, z: c.z }, delay: t + i * 0.44 }); t += 5; } return { bed: a.stats.loops ?? null, played: a.stats.played, failed: a.stats.failed }; });
  await page.waitForTimeout(18000);
  writeFileSync(`${out}/${map}.webm`, Buffer.from(await page.evaluate(() => window.__r.stop()), 'base64')); say(map, JSON.stringify(at), JSON.stringify(beds));
  await page.close(); }
} catch (e) { say('failed:', e.message.slice(0, 500)); process.exitCode = 1; } finally { await browser.close(); }
