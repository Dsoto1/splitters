// What missing.mjs leaves open (PIECE-REFUSED, GUN-REFUSED): leaving a match while lost models are still asked for, and the next
// match; changing guns while one's file is refused; a city's fronts.
//   BASE  a served build     OUT  where pictures and result.json go     CASE  swap | leave | city     LEVEL  graphics (low)
//   (city) MAP  its map     FRONTS  the fronts' file     AT  a JSON list of that map's front pieces (buildFacades: at, yaw)
// No report is ever sent: the hub named in the address isn't there.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const E = process.env;
const { BASE, OUT = '.', LEVEL = 'low', CASE = 'swap' } = E;
const RIFLE = ['guns/ak47_modular.glb', 'weapons/rifle.glb'];
const THINGS =
  CASE === 'city'
    ? { fronts: E.FRONTS ? [E.FRONTS] : [] }
    : CASE === 'swap'
      ? { rifle: RIFLE }
      : {
          container: ['kit/container.shipping.red.glb'],
          jeep: ['vehicles/recon_jeep.glb', 'vehicles/gun_jeep.glb'],
          tires: ['vehicles/offroad_tire.glb'],
          turret: ['guns/tripod_mg.glb', 'turrets/mg.glb'],
          rifle: RIFLE,
          rockets: ['guns/heavy_rocket_launcher.glb', 'weapons/rockets.glb'],
        };
const MAP = CASE === 'city' ? (E.MAP ?? 'halcyon_station') : 'iron_compound';
mkdirSync(OUT, { recursive: true });
const T0 = Date.now(), sec = (t = Date.now()) => +((t - T0) / 1000).toFixed(1);
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), String(sec()).padStart(6) + 's', ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { case: CASE, level: LEVEL, asked: [], errors: [], checks: [] };
const check = (ok, what) => { out.checks.push([Boolean(ok), what]); say(ok ? 'right ' : 'WRONG ', what); };

const browser = await chromium.launch({
  executablePath: E.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--disable-component-update', '--disable-background-networking'],
});
const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } });
await ctx.addInitScript((level) => {
  if (location.origin === 'null') return;
  for (const [k, v] of [['tiletrigger.graphics', level], ['tiletrigger.sim', 'main'], ['cs.mapVote', '0']]) localStorage.setItem(k, v);
}, LEVEL);
const page = await ctx.newPage();
page.on('pageerror', (e) => { out.errors.push([sec(), String(e).slice(0, 200)]); say('PAGE ERROR', String(e).slice(0, 200)); });
let serve = false;
const files = new Set();
await page.route(/\.glb(\?|$)/, async (route) => {
  const path = new URL(route.request().url()).pathname;
  files.add(path);
  const thing = Object.keys(THINGS).find((k) => THINGS[k].some((f) => path.endsWith(`/${f}`)));
  if (!thing) return route.continue().catch(() => {});
  out.asked.push([sec(), thing, serve ? 'served' : 'refused', path.split('/').slice(-2).join('/')]);
  await (serve ? route.continue() : route.abort('connectionreset')).catch(() => {});
});
const asked = (from = 0) => out.asked.slice(from).reduce((o, [, thing, how]) => ((o[`${thing} ${how}`] = (o[`${thing} ${how}`] ?? 0) + 1), o), {});
const playing = async () => {
  await page.waitForFunction(() => window.__match && window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 300000, polling: 300 });
  await page.waitForFunction(() => window.__match.slots.some((c) => c && c.slot !== window.__cs.slot), null, { timeout: 60000, polling: 300 });
};
/** Everybody stands still, the other one 2.2 m in front of you, half a metre to the right. */
const hold = () =>
  page.evaluate(() => {
    const m = window.__match, me = m.slots[window.__cs.slot], fig = m.slots.find((c) => c && c.slot !== me.slot);
    for (const c of m.slots) if (c?.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: Math.PI, pitch: 0, buttons: 0 });
    m.phaseEndTick = Infinity;
    const at = { ...me.move.pos }, yaw = me.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
    const there = { x: at.x + s * 2.2 + c * 0.5, y: at.y, z: at.z + c * 2.2 - s * 0.5 };
    const step = m.step.bind(m);
    const put = () => { me.move.pos = { ...at }; me.move.velY = 0; fig.move.pos = { ...there }; fig.move.velY = 0; fig.health = 100; fig.alive = true; fig.yaw = yaw + Math.PI + 0.7; };
    m.step = (...a) => { put(); const r = step(...a); put(); return r; };
    window.__fig = fig.slot;
    window.__cs.input.yaw = yaw;
    window.__cs.input.pitch = 0;
  });
const give = (id) =>
  page.evaluate((id) => {
    const m = window.__match;
    window.__give(id);
    m.give(m.slots[window.__fig], id);
  }, id);
/** What you and the other one hold, as drawn: the weapon and how many meshes with vertices its model has. (3: the rifle's code, 4: the shotgun's.) */
const hands = () =>
  page.evaluate(() => {
    const v = window.__cs.view, a = v.avatars.get(window.__fig);
    const count = (n) => (n && !n.isDisposed?.() ? [n, ...n.getChildMeshes(false)].filter((x) => x.getTotalVertices?.() > 0).length : 0);
    return { own: v.viewWeapon ?? null, ownDrawn: count(v.viewmodel), other: a?.weaponSlot ?? null, otherDrawn: count(a?.muzzle?.node), otherNode: a?.muzzle?.node?.name ?? null, failed: v.models.loadStats.failed.length, recovered: v.models.loadStats.recovered.length };
  });
const holds = (h, id, code) => h.own === id && h.ownDrawn > 0 && h.other === code && h.otherDrawn > 0;
const things = () =>
  page.evaluate(() => {
    const v = window.__cs.view;
    const under = (n) => (n && !n.isDisposed?.() ? n.getChildMeshes(false).filter((m) => m.getTotalVertices() > 0 && m.isEnabled()).length : -1);
    const box = window.__match.map.entities.flatMap((e, i) => (e.kind === 'prop' && e.model === 'kit.container.shipping' ? [v.props.get(i)] : [])).map((n) => (v.propBatches?.byRoot.has(n) ? 1 : under(n)));
    return { containers: box, mounts: [...v.mountNodes.values()].map(under), launcher: under(v.pickups.get('pickup_221')?.root), own: Boolean(v.viewmodel), other: Boolean(v.avatars.get(window.__fig ?? -1)?.muzzle), fronts: v.city?.meshes?.length ?? 0, frontsError: v.city?.error ? String(v.city.error).slice(0, 80) : null };
  });
const until = async (fn, ms) => { const t = Date.now(); for (;;) { const v = await fn(); if (v || Date.now() - t > ms) return v; await sleep(400); } };
const shot = (name) => page.screenshot({ path: join(OUT, `${name}.png`) });
const done = async () => {
  check(!out.errors.length, `no page error (${out.errors.length})`);
  const wrong = out.checks.filter(([ok]) => !ok).length;
  say(`${out.checks.length} checks, ${wrong} WRONG`);
  out.files = [...files].filter((f) => /facade|front/.test(f));
  writeFileSync(join(OUT, 'result.json'), JSON.stringify(out, null, 1));
  await browser.close();
  process.exit(wrong ? 1 : 0);
};

await page.goto(`${BASE}/?offline=${MAP}&test=1&crashpanel=1&hub=127.0.0.1:9&god=1&bots=3&gamemode=core.tdm`, { timeout: 60000 });

if (CASE === 'swap') {
  await playing();
  await hold();
  await give('core.rifle');
  await sleep(4000);
  const lost = await hands();
  await shot('1-rifle-refused');
  say('rifle, refused', JSON.stringify(lost));
  check(lost.own === 'core.rifle' && !lost.ownDrawn && lost.other === 3 && !lost.otherDrawn, `the rifle's file is refused: nothing in either hand (${JSON.stringify(lost)})`);
  await give('core.shotgun');
  const shotgun = await until(async () => { const h = await hands(); return holds(h, 'core.shotgun', 4) ? h : null; }, 20000);
  check(shotgun, `with the rifle's file refused the shotgun comes into both hands (${JSON.stringify(shotgun ?? (await hands()))})`);
  await shot('2-shotgun');
  // To and fro while the rifle is still being asked for, and ending on the shotgun.
  for (const id of ['core.rifle', 'core.shotgun', 'core.rifle', 'core.shotgun']) { await give(id); await sleep(1500); }
  const n = out.asked.length;
  serve = true;
  say('the line is back');
  // (A lost file is asked for again after 10, 30 and 60 s.)
  let strange = null;
  const t = Date.now();
  while (Date.now() - t < 75000) { const h = await hands(); if (!holds(h, 'core.shotgun', 4)) strange ??= [sec(), h]; await sleep(700); }
  check(!strange, `a rifle that comes late doesn't take the shotgun's place, 75 s long (${JSON.stringify(strange)})`);
  await shot('3-shotgun-later');
  say('asked since', JSON.stringify(asked(n)));
  await give('core.rifle');
  const rifle = await until(async () => { const h = await hands(); return holds(h, 'core.rifle', 3) ? h : null; }, 20000);
  check(rifle, `then the rifle is there when it is asked for (${JSON.stringify(rifle ?? (await hands()))})`);
  await sleep(1500);
  await shot('4-rifle');
  check(!(await page.evaluate(() => { const p = document.getElementById('crash-panel'); return p && !p.hidden; })), 'no crash report is offered');
  await done();
}

if (CASE === 'leave') {
  await playing();
  await hold();
  await sleep(2500);
  say('before leaving', JSON.stringify(await things()), JSON.stringify(asked()));
  await page.evaluate(() => { window.__left = window.__cs.view.scene; document.exitPointerLock?.(); document.activeElement?.blur(); });
  for (let i = 0; i < 8 && (await page.evaluate(() => document.getElementById('pause').hidden)); i++) { await page.keyboard.press('Escape'); await sleep(400); }
  await page.evaluate(() => document.getElementById('exitmatch').click());
  await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 60000 });
  const n = out.asked.length, tLeft = sec();
  say('left');
  check(await until(() => page.evaluate(() => window.__left.isDisposed), 10000), 'the scene is gone');
  // (The lost files' next turns would be 10, 30 and 60 s after they were lost.)
  await sleep(70000);
  // (The rifle apart: the menu's own character holds it, menuScene.ts.)
  const late = out.asked.slice(n);
  say('asked for after leaving', JSON.stringify(late));
  check(late.every(([, thing]) => thing === 'rifle'), `nothing of the map is asked for any more in the 70 s after leaving (${JSON.stringify(asked(n))})`);
  const atLast = Math.max(0, ...late.map(([t]) => t)) - tLeft;
  check(late.length === 0 || atLast < 25, `the menu's own rifle is asked for at first only (last ${atLast.toFixed(1)} s after leaving)`);
  check(!(await page.evaluate(() => { const p = document.getElementById('crash-panel'); return p && !p.hidden; })), 'no crash report is offered on the menu');
  await shot('1-menu');
  serve = true;
  // A listed map with the same pieces in the same page, by the menu's own Custom Match (iron_compound is retired).
  const NEXT = E.NEXT ?? 'iron_maw';
  await page.evaluate(() => document.getElementById('nav-play').click());
  await page.waitForSelector(`#map-cards .map-card[data-map="${NEXT}"]`, { state: 'attached', timeout: 60000 });
  await page.evaluate((m) => document.querySelector(`#map-cards .map-card[data-map="${m}"]`).click(), NEXT);
  await page.waitForFunction((m) => document.getElementById('arcade-map')?.value === m, NEXT, { timeout: 30000 });
  await page.locator('#arcade-start:visible, #setup-peek-start:visible').first().click({ timeout: 60000 });
  say('the next match, by the menu:', NEXT);
  await page.waitForFunction(() => window.__match && window.__cs?.view && !window.__cs.view.scene.isDisposed && window.__cs.view.scene !== window.__left, null, { timeout: 400000 }).catch(() => {});
  await playing();
  await hold();
  await give('core.rifle');
  const back = await until(async () => { const x = await things(); return x.containers.every((k) => k > 0) && x.mounts.every((k) => k > 0) && x.own && x.other ? x : null; }, 60000);
  check(back, `the next match has all of them (${JSON.stringify(back ?? (await things()))}; ${await page.evaluate(() => window.__match.map.metadata.id)})`);
  await shot('2-next-match');
  await done();
}

if (CASE === 'city') {
  await playing();
  await hold();
  await sleep(1500);
  const none = await things();
  check(none.fronts === 0 && none.frontsError, `the fronts' file is refused: no front stands (${JSON.stringify([none.fronts, none.frontsError])}; ${JSON.stringify(asked())})`);
  // Before a run of fronts, a few metres off, where one can stand and nothing is between.
  const fronts = JSON.parse(readFileSync(E.AT, 'utf8'));
  const seen = await page.evaluate((fronts) => {
    const m = window.__match, me = m.slots[window.__cs.slot], v = window.__cs.view, ray = (o, t, max) => v.raycastLevel(o, t, max)?.dist ?? Infinity;
    const near = (p) => fronts.filter((q) => Math.hypot(q.at[0] - p.at[0], q.at[2] - p.at[2]) < 6 && Math.abs(q.at[1] - p.at[1]) < 4).length;
    for (const p of [...fronts].sort((a, b) => near(b) - near(a))) for (const far of [6, 4.5, 8]) for (const side of [1, -1]) {
      const out = { x: Math.sin(p.yaw) * side, z: Math.cos(p.yaw) * side }, x = p.at[0] + out.x * far, z = p.at[2] + out.z * far;
      const down = ray({ x, y: p.at[1] + 2.2, z }, { x: 0, y: -1, z: 0 }, 6), y = p.at[1] + 2.2 - down;
      if (!(Math.abs(y - p.at[1]) < 1)) continue;
      const free = ray({ x, y: y + 1.6, z }, { x: -out.x, y: 0, z: -out.z }, far + 1);
      if (Math.abs(free - far) > 0.6) continue;
      if ([0, 1, 2, 3, 4, 5, 6, 7].some((q) => ray({ x, y: y + 0.9, z }, { x: Math.sin((q * Math.PI) / 4), y: 0, z: Math.cos((q * Math.PI) / 4) }, 1) < 0.7)) continue;
      const step = m.step;
      m.step = (...a) => { me.move.pos = { x, y, z }; me.move.velY = 0; const r = step(...a); me.move.pos = { x, y, z }; me.move.velY = 0; return r; };
      window.__cs.input.yaw = Math.atan2(-out.x, -out.z);
      window.__cs.input.pitch = 0.12;
      return { piece: p.piece, at: p.at, far, side, near: near(p) };
    }
    return null;
  }, fronts);
  say('looking at', JSON.stringify(seen));
  await sleep(2500);
  await shot('1-without');
  serve = true;
  say('the line is back');
  const there = await until(async () => { const x = await things(); return x.fronts > 0 && !x.frontsError ? x : null; }, 80000);
  check(there, `they come by themselves (${JSON.stringify([there?.fronts, there?.frontsError])}, ${sec()} s; ${JSON.stringify(asked())})`);
  await sleep(1500);
  await shot('2-later');
  check(!(await page.evaluate(() => { const p = document.getElementById('crash-panel'); return p && !p.hidden; })), 'no crash report is offered');
  await done();
}
