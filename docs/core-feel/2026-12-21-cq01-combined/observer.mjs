// R1: a hosted match, a second client over the network. Each side counts the 'shoot' clips its own page plays on each
// player's character; the host then the friend fires a pistol (what a normal match deals) in third person.
//   CHROMIUM=... node r1-observer.mjs <client url> <hub port>
import { chromium } from 'playwright';
const [CLIENT, PORT] = process.argv.slice(2);
const peer = `&hub=127.0.0.1:${PORT}`;
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const mk = async (name) => { const p = await (await browser.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: 'block' })).newPage(); p.on('pageerror', (e) => console.log(name, 'error', e.message)); await p.addInitScript((n) => { localStorage.setItem('cs.name', n); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.graphics', 'low'); }, name); return p; };
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const host = await mk('Host');
await host.goto(`${CLIENT}/?offline=arena${peer}`, { waitUntil: 'domcontentloaded' });
await host.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 200000 });
await sim(host, (m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; });
const hasCode = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '');
for (let i = 0; i < 3; i++) { await host.evaluate(() => document.getElementById('host-game').click()); if (await host.waitForFunction(hasCode, null, { timeout: 30000 }).then(() => true, () => false)) break; }
const code = await host.evaluate(() => document.querySelector('#host-info .host-code b').textContent);
const friend = await mk('Friend');
await friend.goto(`${CLIENT}/?join=${code}${peer}`, { waitUntil: 'domcontentloaded' });
await friend.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 200000 });
const slots = { Host: await host.evaluate(() => window.__cs.slot), Friend: await friend.evaluate(() => window.__cs.slot) };
console.log('code ok, slots', JSON.stringify(slots));
await sim(host, (m, me, s) => {
  for (const [i, slot] of [s.Host, s.Friend].entries()) {
    const c = m.slots[slot]; const def = [...me.weapons.values()].map((w) => w.def).find((d) => d.id === 'core.rifle') ?? null;
    c.move = { ...c.move, pos: { x: i * 3.4, y: me.move.pos.y, z: i * 2 }, velY: 0, grounded: false };
    c.spawnShield = 0; setInterval(() => { c.health = c.maxHealth; c.move = { ...c.move, pos: { x: i * 3.4, y: c.move.pos.y, z: 16 + i * 2 } }; }, 50);
    globalThis.__def = def ?? globalThis.__def;
  }
}, slots);
console.log('host carries', await sim(host, (m, me) => [...me.weapons.values()].map((w) => w.def.id)));
console.log('in hand', await sim(host, (m, me, s) => [s.Host, s.Friend].map((x) => m.slots[x].weapons.get(m.slots[x].current)?.def.id), slots));
for (const p of [host, friend]) {
  await p.waitForFunction((s) => Object.values(s).every((x) => window.__cs.view.avatars.get(x)?.anim?.trigger), slots, { timeout: 120000 });
  if (!(await p.evaluate(() => window.__cs.thirdPerson()))) await p.keyboard.press('KeyH');
  await p.evaluate(() => {
    const v = window.__cs.view; window.__clips = []; window.__kicks = 0;
    const proto = Object.getPrototypeOf([...v.avatars.values()].find((a) => a.anim?.trigger).anim); const t = proto.trigger;
    proto.trigger = function (act) { for (const [k, a] of v.avatars) if (a.anim === this && act === 'shoot') window.__clips.push(k); return t.call(this, act); };
    const k = v.kick.bind(v); v.kick = (...a) => { window.__kicks++; { const b = v.avatars.get(a[2]), e = v.scene.activeCamera.globalPosition; (window.__st ??= []).push([!!b, !!b?.hiddenSelf, !!b?.anim?.trigger, b ? +Math.hypot(b.root.position.x - e.x, b.root.position.z - e.z).toFixed(2) : null, b ? [+b.root.position.x.toFixed(1), +b.root.position.z.toFixed(1)] : null, b?.anim?.constructor?.name]); } return k(...a); };
  });
}
await new Promise((r) => setTimeout(r, 4000));
await sim(host, (m) => { globalThis.__shots = []; const st = m.step.bind(m); m.step = (...a) => { const ev = st(...a); for (const e of ev) if (e.e === 'shot') globalThis.__shots.push(e.s); return ev; }; });
const read = async () => ({ match: await sim(host, () => globalThis.__shots.splice(0)), host: await host.evaluate(() => ({ clips: window.__clips.splice(0), kicks: [window.__kicks, (window.__kicks = 0)][0], tp: window.__cs.thirdPerson() })), friend: await friend.evaluate(() => ({ clips: window.__clips.splice(0), kicks: [window.__kicks, (window.__kicks = 0)][0], tp: window.__cs.thirdPerson() })) });
const n = (a, s) => a.filter((x) => x === s).length;
for (const [name, page, at] of [['Host', host], ['Friend', friend]]) {
  await page.evaluate(() => { window.__cs.input.yaw = 0; window.__cs.input.pitch = -0.05; });
  await new Promise((r) => setTimeout(r, 2500));
  if (at) { await sim(host, (m, me, a) => { me.move = { ...me.move, pos: { x: a[0], y: me.move.pos.y, z: a[1] }, velY: 0, grounded: false }; }, at); await page.evaluate(() => { window.__cs.input.yaw = 0; window.__cs.input.pitch = -0.05; }); await new Promise((r) => setTimeout(r, 2500)); }
  await read();
  // Fired until 11 rounds have gone (held, let go on the 11th by its own count of kicks).
  await page.evaluate(() => new Promise((done) => { window.__kicks = 0; let n = 0; const end = performance.now() + 60000; const i = setInterval(() => { if (window.__kicks >= 11 || performance.now() > end) { window.__autoInput = { buttons: 0 }; clearInterval(i); done(); } else window.__autoInput = { buttons: n++ % 2 ? 0 : 2 }; }, 250); }));
  await new Promise((r) => setTimeout(r, 4000));
  const r = await read(); const s = slots[name];
  console.log('own body at each shot [there, hidden, animated, m from camera, at, rig]', JSON.stringify(await page.evaluate(() => [...new Set((window.__st ?? []).splice(0).map((x) => JSON.stringify(x)))])));
  console.log(JSON.stringify({ shooter: name, matchShots: n(r.match, s), ownKicks: r[name.toLowerCase()].kicks, hostClips: n(r.host.clips, s), friendClips: n(r.friend.clips, s), otherClips: r.host.clips.length + r.friend.clips.length - n(r.host.clips, s) - n(r.friend.clips, s), tp: [r.host.tp, r.friend.tp] }));
}
await browser.close();
