// E3: each mount with a launcher, and the four guns without a flash, fired by player 1; both views of one screen at the shot.
import { createRequire } from 'node:module'; const require = createRequire('/home/user/wt-cq01r1/'); const { chromium } = require('playwright');
import { writeFileSync } from 'node:fs';
const [CLIENT, OUT] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const page = await (await browser.newContext({ viewport: { width: 800, height: 450 }, serviceWorkers: 'block' })).newPage();
page.on('pageerror', (e) => console.log('ERR', e.message));
await page.goto(`${CLIENT}/?offline=test_coverage&test=1&god=1`);
await page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing', null, { timeout: 400000 });
const sim = (fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const aim = (f, t) => { const [x, y, z] = t.map((v, i) => v - f[i]); const e = 1.62; return { yaw: Math.atan2(x, z), pitch: Math.atan2(y - e, Math.hypot(x, z)) }; };
console.log('playing', Date.now() % 1e7);
await sim((m) => { m.phaseEndTick = Infinity; m.rules.scoreLimit = 0; for (const c of m.combatants()) if (c?.bot) { const t = c.bot.think.bind(c.bot); c.bot.nextMountTick = 1e15; c.bot.think = (v) => ({ ...t(v), buttons: 0, forward: 0, right: 0 }); } });

// The rider and gunman: a bot whose inputs we write. `who` = its slot.
const who = await sim((m) => { const b = m.slots.find((c) => c?.bot); b.queue.push = (...a) => Array.prototype.push.apply(b.queue, a.map((i) => ({ ...i, forward: 0, right: 0, buttons: b.queue.fire ?? 0, yaw: b.queue.yaw ?? 0, pitch: 0.05, ...(globalThis.__w ? { weapon: globalThis.__w } : {}) })));
  setInterval(() => { for (const x of m.mounts) if (x.alive && x.def.health) x.health = x.def.health; b.health = b.maxHealth; b.spawnShield = 0; if (globalThis.__w) { b.current = globalThis.__w; b.raiseTicks = 0; } if (globalThis.__at) { const a = globalThis.__at; const me = m.slots.find((c) => c && !c.bot); if (!me.mount) me.move = { pos: { ...a.me }, velY: 0, grounded: true }; if (!b.mount && a.bot) b.move = { pos: { ...a.bot }, velY: 0, grounded: true }; } }, 16);
  for (const c of m.slots) if (c?.bot && c !== b) c.move = { pos: { x: 120, y: 1, z: 40 + c.slot * 2 }, velY: 0, grounded: false };
  return b.slot; });
await page.evaluate((who) => {
  const v = window.__cs.view; window.__log = []; window.__pics = []; let grab = 0;
  const holds = v.holds.bind(v); v.holds = (s, d) => { const r = holds(s, d); if (window.__arm && s === who) { window.__log.push(['holds', d.id, r]); grab = 3; } return r; };
  const rf = v.remoteFlash.bind(v); v.remoteFlash = (s, d, ...a) => { if (window.__arm && s === who) window.__log.push(['flash', d?.id]); return rf(s, d, ...a); };
  const aa = v.avatarAction.bind(v); v.avatarAction = (s, ...a) => { if (window.__arm && s === who) window.__log.push(['clip', a[0]]); return aa(s, ...a); };
  const k = v.kick.bind(v); v.kick = (...a) => { if (window.__arm) { window.__log.push(['kick', a[0].id]); grab = Math.max(grab, 2); } return k(...a); };
  v.scene.getEngine().onEndFrameObservable.add(() => { if (window.__arm && grab > 0 && window.__pics.length < 3) { grab--; window.__pics.push(v.scene.getEngine().getRenderingCanvas().toDataURL('image/png')); } });
}, who);
async function shoot(name, mine, yaw) {
  await page.evaluate((mine) => { window.__log = []; window.__pics = []; window.__arm = true; if (mine) window.__autoInput = { forward: 0, right: 0, buttons: 2 }; }, mine);
  if (!mine) await sim((m, me, who) => void (m.slots[who].queue.fire = 2), who);
  await page.waitForFunction((k) => window.__log.some((l) => l[0] === k), mine ? 'kick' : 'holds', { timeout: 40000 }).catch(() => null);
  if (!mine) console.log(name, JSON.stringify(await sim((m, me, who) => { const b = m.slots[who]; const w = b.weapons.get(b.current); return { alive: b.alive, cur: w?.def.id, mag: w?.mag, res: w?.reserve, raise: b.raiseTicks, cd: b.fireCooldown, rel: b.reloadTicks, q: b.queue.length, fire: b.queue.fire, mount: b.mount, pos: b.move.pos }; }, who)));
  await page.waitForFunction(() => window.__pics.length >= 2, null, { timeout: 20000 }).catch(() => {});
  await sim((m, me, who) => void (m.slots[who].queue.fire = 0), who);
  const r = await page.evaluate(() => { window.__autoInput = { forward: 0, right: 0, buttons: 0 }; window.__arm = false; return { log: window.__log, pics: window.__pics }; });
  r.pics.forEach((p, i) => writeFileSync(`${OUT}/${name}-${i}.png`, Buffer.from(p.split(',')[1], 'base64')));
  console.log(name, r.pics.length, JSON.stringify(r.log.slice(0, 6)));
}
const face = (l) => page.evaluate((l) => Object.assign(window.__cs.input, l), l);
const only = process.argv[4]?.split(',');
for (const [id, seat] of [['tank', 1], ['hauler', 1], ['turret_rocket', 0], ['speeder', 0], ['skyfighter', 0], ['gunship', 0]]) {
  if (only && !only.includes(id)) continue;
  for (const mine of process.argv[5] === 'seat' ? [true] : [false, true]) {
    const at = await sim((m, me, [id, seat, who, mine]) => {
      const bot = m.slots[who]; for (const c of [me, bot]) if (c.mount) m.leaveMount(c, false);
      const b = m.mounts.find((x) => x.def.id === id && x.alive); if (!b) return null;
      const c = mine ? me : bot; b.seats.fill(null); b.seats[seat] = c.slot; c.mount = { index: m.mounts.indexOf(b), seat }; c.move = m.seatMove(b, seat); c.fireCooldown = 0;
      m.pendingEvents.push({ e: 'mount', s: c.slot, m: b.index, seat }); bot.queue.yaw = b.yaw;
      const r = b.def.half[2] + 3.5, a = b.yaw + 1.1, x = b.pos.x + Math.sin(a) * r, z = b.pos.z + Math.cos(a) * r;
      const p = { x, y: Math.max(0, b.pos.y), z }; globalThis.__at = mine ? null : { me: p }; if (mine) bot.move = { pos: { x: 90, y: 1, z: 60 }, velY: 0, grounded: false };
      return { pos: [b.pos.x, b.pos.y + b.def.half[1] * 1.5, b.pos.z], yaw: b.yaw, me: [p.x, p.y, p.z] };
    }, [id, seat, who, mine]);
    if (!at) { console.log(id, 'none'); break; }
    await face(mine ? { yaw: at.yaw, pitch: 0.05 } : aim(at.me, at.pos));
    await page.waitForTimeout(5000);
    await shoot(`${id}-${mine ? 'seat' : 'outside'}`, mine);
  }
}
for (const w of ['core.crossbow', 'core.harpoon_bolter', 'core.heart_taser', 'core.scorpio_carbine', 'core.rockets', 'core.nailgun']) {
  if (only && !only.includes(w)) continue;
  await page.evaluate((w) => window.__give(w), w);
  await page.waitForFunction((w) => window.__cs.view.viewWeapon === w && !!window.__cs.view.viewmodel, w, { timeout: 30000 }).catch(() => console.log('no model', w));
  await sim((m, me, [who, w]) => { for (const c of [me, m.slots[who]]) if (c.mount) m.leaveMount(c, false); const b = m.slots[who]; const [code, g] = [...me.weapons.entries()].find(([, x]) => x.def.id === w);
    b.weapons.set(code, { def: g.def, mag: Math.max(1, g.def.magazine), reserve: 9, alt: 0, heat: 0 }); globalThis.__w = code; b.current = code; b.raiseTicks = 0; b.fireCooldown = 0; b.queue.yaw = 0.9;
    globalThis.__at = { me: { x: 60, y: 0, z: -14 }, bot: { x: 60.4, y: 0, z: -11.4 } }; }, [who, w]);
  await face(aim([60, 0, -14], [60.4, 1.25, -11.4]));
  await page.waitForTimeout(5000);
  await shoot(`${w}-other`, false); await shoot(`${w}-own`, true);
}
await browser.close();
