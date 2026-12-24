// A gun, a vehicle, a turret, a pickup and a map piece whose files can't be fetched while a match loads (PIECE-REFUSED, GUN-REFUSED):
// what stands there, what you walk into, whether a crash report is offered, and whether they come once the line is back.
//   BASE  a served build     OUT  where pictures and result.json go     GONE  how long the line stays away once play began, ms (12000)
//   WAIT  how long to look after it, ms (75000)     LEVEL  graphics (low)
// Each file is refused together with its backup. No report is ever sent: the hub named in the address isn't there.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const E = process.env;
const { BASE, OUT = '.', LEVEL = 'low' } = E;
const [GONE, WAIT] = [Number(E.GONE ?? 12000), Number(E.WAIT ?? 75000)];
/** What is refused: the thing, its files. */
const THINGS = {
  container: ['kit/container.shipping.red.glb'],
  jeep: ['vehicles/recon_jeep.glb', 'vehicles/gun_jeep.glb'],
  tires: ['vehicles/offroad_tire.glb'],
  turret: ['guns/tripod_mg.glb', 'turrets/mg.glb'],
  rifle: ['guns/ak47_modular.glb', 'weapons/rifle.glb'],
  rockets: ['guns/heavy_rocket_launcher.glb', 'weapons/rockets.glb'],
};
mkdirSync(OUT, { recursive: true });
const T0 = Date.now(), sec = (t = Date.now()) => +((t - T0) / 1000).toFixed(1);
const say = (...a) => console.log(new Date().toISOString().slice(11, 19), String(sec()).padStart(6) + 's', ...a);

const browser = await chromium.launch({
  executablePath: E.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 800, height: 450 } });
await ctx.addInitScript((level) => {
  for (const [k, v] of [['tiletrigger.graphics', level], ['tiletrigger.sim', 'main'], ['cs.mapVote', '0']]) localStorage.setItem(k, v);
}, LEVEL);
const page = await ctx.newPage();
const out = { level: LEVEL, asked: {}, errors: [], seen: [] };
page.on('pageerror', (e) => { out.errors.push([sec(), String(e).slice(0, 200)]); say('PAGE ERROR', String(e).slice(0, 200)); });
let back = Infinity;
await page.route(/\.glb(\?|$)/, async (route) => {
  const path = new URL(route.request().url()).pathname;
  const thing = Object.keys(THINGS).find((k) => THINGS[k].some((f) => path.endsWith(`/${f}`)));
  if (!thing) return route.continue().catch(() => {});
  const no = Date.now() < back;
  (out.asked[thing] ??= []).push([sec(), no ? 'refused' : 'served']);
  await (no ? route.abort('connectionreset') : route.continue()).catch(() => {});
});
await page.goto(`${BASE}/?offline=iron_compound&test=1&crashpanel=1&hub=127.0.0.1:9&god=1&bots=3&gamemode=core.tdm`, { timeout: 60000 });
await page.waitForFunction(() => window.__match && window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 300000, polling: 300 });
await page.waitForFunction(() => window.__match.slots.some((c) => c && c.slot !== window.__cs.slot), null, { timeout: 60000, polling: 300 });
say('playing');
back = Date.now() + GONE;

// Everyone holds the rifle and stands still; you are put where each thing should be seen (`at`: your feet; `look`: the point you look at).
await page.evaluate(() => {
  const m = window.__match, me = m.slots[window.__cs.slot], fig = m.slots.find((c) => c && c.slot !== me.slot);
  for (const c of m.slots) if (c?.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: Math.PI, pitch: 0, buttons: 0 });
  m.phaseEndTick = Infinity;
  const spot = (window.__spot = { me: { ...me.move.pos }, fig: { ...me.move.pos, z: me.move.pos.z + 3 } });
  const step = m.step.bind(m);
  const put = () => { me.move.pos = { ...spot.me }; me.move.velY = 0; fig.move.pos = { ...spot.fig }; fig.move.velY = 0; fig.health = 100; fig.alive = true; };
  m.step = (...a) => { put(); const r = step(...a); put(); return r; };
  window.__fig = fig.slot;
  window.__goLook = (at, look, beside = false) => {
    const dx = look[0] - at[0], dz = look[2] - at[2], d = Math.hypot(dx, dz) || 1, dy = look[1] - (at[1] + 1.6);
    spot.me = { x: at[0], y: at[1], z: at[2] };
    // (beside: the other one 2.2 m in front, half a metre to the right; else far behind you, out of the picture)
    const [f, r] = beside ? [2.2, 0.5] : [-2.5, 0];
    spot.fig = { x: at[0] + (dx / d) * f + (dz / d) * r, y: at[1], z: at[2] + (dz / d) * f - (dx / d) * r };
    fig.yaw = Math.atan2(-dx, -dz) + 0.7;
    window.__cs.input.yaw = Math.atan2(dx, dz);
    window.__cs.input.pitch = Math.atan2(dy, Math.hypot(dx, dz));
  };
  /** Feet from which the thing at `at` is seen from about `far` metres: level ground, nothing between, room to stand. */
  window.__standFor = (at, far, up, own) => {
    const v = window.__cs.view, ray = (o, t, max) => v.raycastLevel(o, t, max)?.dist ?? Infinity;
    for (const k of [1, 0.85, 1.2, 0.7]) for (let a = 0; a < 24; a++) {
      const s = Math.sin((a * Math.PI) / 12), c = Math.cos((a * Math.PI) / 12), d = far * k;
      const x = at[0] + s * d, z = at[2] + c * d, down = ray({ x, y: at[1] + 2.4, z }, { x: 0, y: -1, z: 0 }, 5), y = at[1] + 2.4 - down;
      if (!(Math.abs(y - at[1]) < 0.7)) continue;
      const eye = { x, y: y + 1.6, z }, to = { x: at[0] - x, y: at[1] + up - eye.y, z: at[2] - z }, L = Math.hypot(to.x, to.y, to.z);
      if (ray(eye, { x: to.x / L, y: to.y / L, z: to.z / L }, L) < L - own) continue;
      if ([0, 1, 2, 3, 4, 5, 6, 7].some((q) => ray({ x, y: y + 0.9, z }, { x: Math.sin((q * Math.PI) / 4), y: 0, z: Math.cos((q * Math.PI) / 4) }, 1) < 0.6)) continue;
      return [x, y, z];
    }
    return null;
  };
  m.give(me, 'core.rifle');
  m.give(fig, 'core.rifle');
});
const boxes = await page.evaluate(() => {
  const es = window.__match.map.entities, of = (f) => es.filter(f).map((e) => ({ id: e.id, at: e.position, yaw: e.yaw ?? 0 }));
  return { container: of((e) => e.kind === 'prop' && e.model === 'kit.container.shipping'), jeep: of((e) => e.kind === 'mount' && e.model === 'gun_jeep'), turret: of((e) => e.kind === 'mount' && e.model === 'turret_mg'), rockets: of((e) => e.kind === 'pickup' && e.item === 'core.weapon_rockets') };
});
say('where', JSON.stringify(boxes));

/** What is drawn of each thing: meshes with vertices under its node (or its copies in a batch), and your own and the other's gun. */
const see = () =>
  page.evaluate(() => {
    const v = window.__cs.view;
    const under = (n) => (n && !n.isDisposed?.() ? n.getChildMeshes(false).filter((m) => m.getTotalVertices() > 0 && m.isEnabled()).length : -1);
    const drawn = window.__match.map.entities.flatMap((e, i) => (e.kind === 'prop' && e.model === 'kit.container.shipping' ? [v.props.get(i)] : [])).map((n) => (v.propBatches?.byRoot.has(n) ? 'in a batch' : under(n)));
    const mounts = [...v.mountNodes.values()];
    const a = v.avatars.get(window.__fig);
    const panel = document.getElementById('crash-panel');
    const failed = v.models.loadStats.failed.length;
    return {
      own: Boolean(v.viewmodel), holds: v.viewWeapon ?? null, other: Boolean(a?.muzzle), otherBody: Boolean(a?.anim),
      container: drawn, mounts: mounts.map(under), launcher: under(v.pickups.get('pickup_221')?.root), failed, recovered: v.models.loadStats.recovered.length,
      panel: panel && !panel.hidden ? panel.querySelector('h4')?.textContent ?? 'open' : null,
    };
  });
// [name, where, how far from it, the height looked at, how far its own box reaches towards you]
const VIEWS = [
  ['container', () => boxes.container[0].at, 8, 1.3, 4.2],
  ['jeep', () => boxes.jeep[0].at, 6.5, 0.8, 3],
  ['turret', () => boxes.turret[2].at, 4, 0.9, 1.6],
  ['launcher', () => boxes.rockets[0].at, 2.6, 0.8, 0.8],
];
const pictures = async (tag) => {
  for (const [name, at, far, up, own] of VIEWS) {
    const to = at(), feet = await page.evaluate(([to, far, up, own]) => window.__standFor(to, far, up, own), [to, far, up, own]);
    if (!feet) { say(name, 'NO PLACE to look from'); continue; }
    await page.evaluate(([feet, to, up]) => window.__goLook(feet, [to[0], to[1] + up, to[2]]), [feet, to, up]);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: join(OUT, `${tag}-${name}.png`) });
  }
  // The other one's gun and your own, where the last picture was taken from.
  await page.evaluate(() => { const s = window.__spot, y = window.__cs.input.yaw; window.__goLook([s.me.x, s.me.y, s.me.z], [s.me.x + Math.sin(y) * 5, s.me.y + 1.3, s.me.z + Math.cos(y) * 5], true); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: join(OUT, `${tag}-hands.png`) });
};
let last = '';
const until = async (ms) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const s = await see(), j = JSON.stringify(s);
    if (j !== last) { out.seen.push([sec(), s]); say(j); last = j; }
    await page.waitForTimeout(500);
  }
};
await until(Math.max(0, back - Date.now()));
out.lineBack = sec(back);
say('the line is back');
await pictures('at-back');
await until(WAIT);
// (The crash report's window is put away, so that the places can be seen; `panel` above says it had been offered.)
await page.evaluate(() => [...document.querySelectorAll('#crash-panel button')].find((b) => b.textContent === 'Dismiss')?.click());
await pictures('later');
// Another gun and this one again: the way your own came back before.
await page.evaluate(() => window.__give('core.shotgun'));
await page.waitForTimeout(2500);
await page.evaluate(() => window.__give('core.rifle'));
await until(12000);
out.end = await see();
say('end', JSON.stringify(out.end));
say('asked', JSON.stringify(out.asked));
writeFileSync(join(OUT, 'result.json'), JSON.stringify(out, null, 1));
await browser.close();
process.exit(0);
