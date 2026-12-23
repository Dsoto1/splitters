// A real Zombies match played through the page's own input until WAVES waves have ended by themselves: every zombie from
// where it rises to where it falls (did it rise upstairs, did it get out of there, how many were lost and brought back),
// and which of the fallen players came back at the next wave. The setup as it comes, but for the map and the bots.
// BASE: a served client build; MAP, BOTS, WAVES, MAX (seconds); OUT: a folder for the pictures; CHROMIUM: a browser binary.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const E = process.env;
const { BASE = 'http://127.0.0.1:4173', MAP = 'sandgate', OUT = join(tmpdir(), 'zombies-waves'), CHROMIUM } = E;
const [WAVES, BOTS, MAX] = [Number(E.WAVES ?? 2), Number(E.BOTS ?? 3), Number(E.MAX ?? 600)];
mkdirSync(OUT, { recursive: true });
let bad = 0;
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const want = (ok, what, x) => {
  if (!ok) bad++;
  say(ok ? 'right' : 'WRONG', what, x === undefined ? '' : JSON.stringify(x));
};
const browser = await chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await page.addInitScript((set) => {
  if (location.origin === 'null' || localStorage.getItem('looks.once')) return;
  localStorage.setItem('looks.once', '1');
  for (const [k, v] of Object.entries(set)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
}, { 'cs.look': 'core.tactical', 'tiletrigger.graphics': 'low', 'cs.arcade': { map: MAP, mode: 'core.zombies', bots: BOTS } });

/** In the page, once a picture: look at the nearest zombie in sight, pull against the gun's recoil, fire in short bursts; walk away from close ones to where there is room; reload when it is quiet. All of it through the page's own input. */
const AIM = () => { const A = (window.__aim = { on: true, last: null }); const FN = `(m, me) => { const p = me.move.pos, eye = { x: p.x, y: p.y + 1.6, z: p.z }; const all = m.actors().filter((a) => a.npc?.role === 'zombie' && a.alive).map((a) => { const q = a.move.pos, c = { x: q.x, y: q.y + 1.42, z: q.z }; return { x: c.x - eye.x, y: c.y - eye.y, z: c.z - eye.z, d: Math.hypot(c.x - eye.x, c.z - eye.z), dy: Math.abs(q.y - p.y), sees: m.physics.lineOfSight(eye, c) }; }).sort((a, b) => a.d - b.d); const w = me.weapons.get(me.current), near = all.filter((a) => a.d < 16 && a.dy < 3); let go = null; if (near.length && near[0].d < 9) { let best = -1e9; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, dx = Math.sin(a), dz = Math.cos(a), open = Math.min(9, m.physics.raycastWorld({ x: p.x, y: p.y + 0.6, z: p.z }, { x: dx, y: 0, z: dz }, 9) ?? 9); let s = Math.min(open, 9) * 0.5 - (open < 1.2 ? 20 : 0); for (const r of [1.5, 3, 5]) { const k = Math.min(r, open); for (const z of near) { const d = Math.hypot(z.x - dx * k, z.z - dz * k); s -= 14 / (0.4 + d * d); } } if (s > best) { best = s; go = a; } } } return { z: all.find((a) => a.sees) ?? null, near: all[0]?.d ?? 99, go, hp: me.health, w: me.current, mag: w?.mag ?? 0, res: w?.reserve ?? 0, rp: me.gun?.rp ?? 0, ry: me.gun?.ry ?? 0 }; }`;
  const go = async () => { let burst = 0; for (;;) { await new Promise((r) => requestAnimationFrame(r)); const cs = window.__cs; if (!A.on || !cs || cs.phase() !== 'playing' || !cs.local?.alive || !window.__sim) { if (window.__autoInput) window.__autoInput = { buttons: 0 }; if (A.end) return; await new Promise((r) => setTimeout(r, 60)); continue; }
    const z = await window.__sim.eval(FN).catch(() => null); if (!z || !A.on) continue; A.last = { hp: Math.round(z.hp), near: Math.round(z.near * 10) / 10, mag: z.mag, res: z.res, w: z.w }; let buttons = 0, forward = 0, right = 0;
    if (z.z) { cs.input.yaw = Math.atan2(z.z.x, z.z.z) - z.ry; cs.input.pitch = Math.atan2(z.z.y, z.z.d) - z.rp; if (z.mag > 0) { burst = Math.hypot(z.rp, z.ry) > 0.05 ? 0 : 1; buttons = z.z.d < 26 && burst ? 2 : 0; } else buttons = z.z.d < 2 ? 2048 : 4; } else if (z.mag < 20 && z.near > 8) buttons = 4;
    if (z.go !== null) { const y = cs.input.yaw; forward = Math.cos(z.go - y); right = Math.sin(z.go - y); } window.__autoInput = { forward, right, buttons, zoom: !!z.z && z.near > 11 }; } }; void go(); };
/** In the match: every zombie's own page of notes, from its place of rising on. */
const WATCH = `(m) => { const h = m.zombies.host, L = (globalThis.__z = { rose: [], lost: 0, back: [], cleared: [] }), by = new Map(), at = (p) => [p.x, p.y, p.z].map((v) => Math.round(v * 10) / 10);
  const people = () => m.actors().filter((a) => !a.npc && a.alive).map((a) => a.move.pos), near = (p) => Math.min(...people().map((q) => Math.hypot(q.x - p.x, q.z - p.z) + 2 * Math.abs(q.y - p.y)));
  const open = (p) => { let n = 0; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, d = { x: Math.sin(a), y: 0, z: Math.cos(a) }; if ((m.physics.moveRay({ x: p.x, y: p.y + 0.5, z: p.z }, d, 6) ?? 6) >= 6) n++; } return n; };
  const spawn = h.spawnZombie, away = h.takeAway, revive = h.revive, clear = h.cleared;
  h.spawnZombie = (p, hp, sp, w) => { const id = spawn.call(h, p, hp, sp, w); if (id !== null) { const z = { wave: w, at: at(p), tick: m.tick, from: Math.round(near(p)), alone: m.nav.stranded(p, true), open: open(p), moved: 0, nearest: 999, floors: [p.y, p.y], end: 'up' }; L.rose.push(z); by.set(id, z); } return id; };
  h.takeAway = (id) => { const z = by.get(id); if (z) { z.end = 'lost'; z.secs = Math.round((m.tick - z.tick) / 60); z.last = at(h.zombieAt(id) ?? { x: 0, y: 0, z: 0 }); by.delete(id); } L.lost++; return away.call(h, id); };
  h.revive = (slot) => { L.back.push([m.zombies.wave, slot]); return revive.call(h, slot); }; if (clear) h.cleared = (w) => { L.cleared.push([w, m.tick]); return clear.call(h, w); };
  const step = m.zombies.step; m.zombies.step = function (...a) { const r = step.apply(this, a); if (m.tick % 30 === 0) for (const [id, z] of by) { const p = h.zombieAt(id); if (!p) { z.end = 'down'; z.secs = Math.round((m.tick - z.tick) / 60); by.delete(id); continue; } z.moved = Math.max(z.moved, Math.round(Math.hypot(p.x - z.at[0], p.z - z.at[2]) * 10) / 10); z.nearest = Math.min(z.nearest, Math.round(near(p) * 10) / 10); z.floors = [Math.min(z.floors[0], p.y), Math.max(z.floors[1], p.y)].map((v) => Math.round(v * 10) / 10); } return r; };
  return { skill: m.rules?.botSkill ?? m.botSkill ?? null, bots: m.actors().filter((a) => !a.npc && a.slot !== undefined).length, spots: h.spawnSpots().length, upstairs: h.spawnSpots().filter((p) => p.y > 1.5).length, open: h.spawnSpots().filter((p) => h.inPlay(p)).length, openUp: h.spawnSpots().filter((p) => p.y > 1.5 && h.inPlay(p)).length }; }`;
const state = () =>
  page
    .evaluate(() =>
      window.__sim
        .eval('(m) => ({ wave: m.zombies.wave, left: m.zombies.left, rest: m.zombies.breakSeconds, people: m.actors().filter((a) => !a.npc).map((a) => (a.alive ? 1 : 0)).join("") })')
        .then((s) => ({ ...s, phase: window.__cs.phase(), downed: window.__cs.career()?.kills })),
    )
    .catch(() => null);

await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => !document.getElementById('menu')?.hidden && document.querySelector('#nav-play')?.offsetParent, null, { timeout: 90000, polling: 200 });
await page.click('#nav-play');
const go = page.locator('#arcade-start:visible, #setup-peek-start:visible').first();
await go.waitFor({ timeout: 60000 });
await page.waitForTimeout(600);
await go.click();
await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 150000, polling: 200 });
await page.evaluate(() => {
  if (document.pointerLockElement) document.exitPointerLock();
  window.__cs.input.setTouchEngaged(true);
});
await page.evaluate(AIM);
say('in play', JSON.stringify(await page.evaluate((w) => window.__sim.eval(w), WATCH)));

const waves = [];
const T0 = Date.now();
let ended = 0;
let stopped = null;
for (let resting = true, wave = 0; Date.now() - T0 < MAX * 1000 && ended < WAVES; await page.waitForTimeout(400)) {
  const s = await state();
  if (!s || s.phase !== 'playing') {
    // Over before the waves asked for: a match everyone has fallen in, or a page that no longer answers?
    stopped = await page
      .evaluate(() =>
        window.__sim
          .eval('(m) => ({ phase: m.phase, wave: m.zombies?.wave, left: m.zombies?.left, standing: m.actors().filter((a) => !a.npc).map((a) => (a.alive ? 1 : 0)).join("") })')
          .then((x) => ({ ...x, page: window.__cs.phase(), banner: document.getElementById('banner')?.innerText?.replace(/\s+/g, ' ').slice(0, 80), board: document.querySelector('.sb-result')?.textContent })),
      )
      .catch((e) => ({ error: String(e?.message ?? e).split('\n')[0].slice(0, 200) }));
    await page.screenshot({ path: join(OUT, 'stopped.png') }).catch(() => {});
    say('stopped after', Math.round((Date.now() - T0) / 1000), 's:', JSON.stringify(stopped));
    break;
  }
  const at = Math.round((Date.now() - T0) / 1000);
  if (s.wave !== wave) {
    wave = s.wave;
    resting = false;
    waves.push({ wave, begins: at, toBeat: s.left, standing: s.people });
    say(`wave ${wave} begins, ${s.left} to beat, standing ${s.people}`);
    await page.screenshot({ path: join(OUT, `wave${wave}.png`) });
  } else if (!resting && s.rest > 0) {
    resting = true;
    ended++;
    Object.assign(waves.at(-1), { ends: at, standingThen: s.people });
    say(`wave ${wave} has ended by itself after ${at - waves.at(-1).begins} s, standing ${s.people}, ${s.downed} downed by me`);
    await page.screenshot({ path: join(OUT, `wave${wave}-over.png`) });
  }
}
const seen = await page.evaluate(() => window.__sim.eval('() => JSON.parse(JSON.stringify(globalThis.__z))'));
const up = seen.rose.filter((z) => z.at[1] > 1.5);
say(`${seen.rose.length} rose, ${up.length} of them upstairs; ${seen.lost} lost and brought back; players brought back [wave, who]: ${JSON.stringify(seen.back)}`);
want(ended >= WAVES || (stopped?.phase === 'intermission' && !/1/.test(stopped.standing ?? '1')), `${WAVES} waves ended by themselves, or the match did, everyone down`, waves);
want(up.every((z) => z.end === 'down' || z.floors[0] < z.at[1] - 1.5 || z.moved > 6), 'whoever rose upstairs came down, or was downed', up);
want(!seen.rose.some((z) => z.moved < 3 && z.secs > 20 && z.end !== 'down'), 'nobody stays where they rose');
want(!errors.length, 'no page error', errors);
writeFileSync(join(OUT, 'zombies-waves.json'), JSON.stringify({ waves, stopped, ...seen }, null, 1));
await browser.close();
process.exit(bad ? 1 : 0);
