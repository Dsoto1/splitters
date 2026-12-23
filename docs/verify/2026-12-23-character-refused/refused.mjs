// A character whose model file is refused for a while, in a real match (CHARACTER-REFUSED): what stands there, whether a crash report is offered, and
// whether the body comes once the line is back.
//   BASE  a served build     OUT  where pictures and result.json go     GONE  how long the line is away, ms (15000)     WAIT  how long to look after it, ms (60000)
//   WHO   other   one other player gets a look nobody has loaded yet, its file refused for GONE
//         own     the file of your own look's body is refused from the start of the page until GONE after play began
//         arms    the same for the file of your own arms in first person (the Paladin wears the shared sleeves, ranger_arms_m)
// No report is ever sent: the hub named in the address isn't there, it is only what makes the page offer one.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';

const E = process.env;
const { BASE, OUT = '.', WHO = 'other', MAP = 'phase0_arena' } = E;
const [GONE, WAIT] = [Number(E.GONE ?? 15000), Number(E.WAIT ?? 60000)];
const FILE = WHO === 'arms' ? 'ranger_arms_m.glb' : 'meshy_paladin.glb', LOOK = 'core.paladin';
const OWN = WHO !== 'other';
mkdirSync(OUT, { recursive: true });
const T0 = Date.now(), sec = (t = Date.now()) => +((t - T0) / 1000).toFixed(1);
const say = (...a) => console.log(String(sec()).padStart(6) + 's', WHO, ...a);

const browser = await chromium.launch({
  executablePath: E.CHROMIUM ?? '/opt/pw-browsers/chromium',
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio'],
});
const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } });
await ctx.addInitScript((own) => {
  for (const [k, v] of [['tiletrigger.graphics', 'low'], ['tiletrigger.sim', 'main'], ['tiletrigger.firstPerson', 'arms'], ['cs.mapVote', '0'], ...(own ? [['cs.look', own]] : [])]) localStorage.setItem(k, v);
}, OWN ? LOOK : '');
const page = await ctx.newPage();
const out = { who: WHO, asked: [], errors: [], panel: null };
page.on('pageerror', (e) => { out.errors.push([sec(), String(e).slice(0, 160)]); say('PAGE ERROR', String(e).slice(0, 160)); });
let back = Infinity, first = 0;
await page.route(`**/${FILE}*`, async (route) => {
  const t = Date.now();
  if (!first) { first = t; if (WHO === 'other') back = t + GONE; }
  const no = t < back;
  out.asked.push([sec(t), no ? 'refused' : 'served']);
  say('asked for the model:', no ? 'refused' : 'served');
  await (no ? route.abort('connectionreset') : route.continue()).catch(() => {});
});
await page.goto(`${BASE}/?offline=${MAP}&test=1&crashpanel=1&hub=127.0.0.1:9&god=1&bots=3&gamemode=core.tdm`, { timeout: 60000 });
await page.waitForFunction(() => window.__match && window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 240000, polling: 300 });
await page.waitForFunction(() => window.__match.slots.some((c) => c && c.slot !== window.__cs.slot), null, { timeout: 60000, polling: 300 });
say('playing');
if (OWN) back = Date.now() + GONE;

// One other player in front, standing still, nobody shooting.
await page.evaluate(([other, look]) => {
  const m = window.__match, me = m.slots[window.__cs.slot], fig = m.slots.find((c) => c && c.slot !== me.slot);
  for (const c of m.slots) if (c?.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
  const at = { ...me.move.pos }, step = m.step.bind(m);
  const put = () => { me.move.pos = { ...at }; me.move.velY = 0; fig.move.pos = { x: at.x, y: at.y, z: at.z + 3 }; fig.move.velY = 0; fig.health = 100; fig.alive = true; };
  m.step = (...a) => { put(); const r = step(...a); put(); return r; };
  window.__cs.input.yaw = 0;
  window.__fig = fig.slot;
  if (other) { m.chooseLook(fig, look); m.swapLook?.(fig, fig.look); }
}, [WHO === 'other', LOOK]);

/** What stands in front, what is in your own hands, and the crash panel. */
const see = () =>
  page.evaluate(() => {
    const v = window.__cs.view, a = v.avatars.get(window.__fig), panel = document.getElementById('crash-panel');
    const arms = v.fpArms;
    return { look: a?.specKey, body: Boolean(a?.anim), capsule: Boolean(a?.placeholder.isEnabled()), arms: arms ? `${arms.look}${arms.anim ? '' : ' (not there)'}` : 'none', fullBody: v.fpBody ? `${v.fpBody.a?.specKey ?? '?'}` : null, panel: panel ? panel.querySelector('h4').textContent : null };
  });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const log = (out.seen = []);
let last = null, shot = 0;
const until = async (ms, done) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const s = await see();
    if (!same(s, last)) { log.push([sec(), s]); say(JSON.stringify(s)); last = s; await page.waitForTimeout(700); await page.screenshot({ path: join(OUT, `${WHO}-${++shot}.png`) }); }
    if (done?.(s)) return true;
    await page.waitForTimeout(400);
  }
  return false;
};
while (!first && Date.now() - T0 < 300000) await page.waitForTimeout(200);
await until(Math.max(0, back - Date.now()));
out.lineBack = sec(back);
say('the line is back');
out.came = await until(WAIT, (s) => (WHO === 'arms' ? s.arms === LOOK : WHO === 'own' ? out.asked.some(([, how]) => how === 'served') : s.body && !s.capsule && s.look?.includes('paladin')));
out.cameAt = out.came ? sec() : null;
await page.waitForTimeout(1500);
await page.screenshot({ path: join(OUT, `${WHO}-end.png`) });
out.end = await see();
say(out.came ? `there ${(sec() - out.lineBack).toFixed(0)} s after the line` : `still not there ${WAIT / 1000} s after the line`, JSON.stringify(out.end));
writeFileSync(join(OUT, `${WHO}.json`), JSON.stringify(out, null, 1));
await browser.close();
process.exit(0);
