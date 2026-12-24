// The core fight on a finished build (lane B core feel, evidence only): what everybody sees and hears of one player's
// swing, punch, kick, throw, shield plant, shots and a swap right after a shot.
//   CHROMIUM=... node fight.mjs split|online <client url> <out.json> [hub port]     (CALM=0: Reduce flashing off)
// split: two players on one screen, each acting in turn. online: a hosted match and a friend who joined by its code over
// a local hub, each acting in turn. Real time, real clicks of the page's own input; nothing is posed.
// Every row: `said` the match's own events for it, then per page `clips` (motions started on the actor's body), `flash`
// (muzzle flashes drawn, by whose gun), `sound` (gun and swing sounds asked of the mixer).
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [mode, CLIENT, OUT, HUB] = process.argv.slice(2);
const calm = process.env.CALM ?? '1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--mute-audio'], ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}) });
const errors = [];
const mk = async (name) => {
  const p = await (await browser.newContext({ viewport: { width: 480, height: 270 }, serviceWorkers: 'block' })).newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${String(e.message).slice(0, 200)}`));
  await p.addInitScript(([n, c]) => { localStorage.setItem('cs.name', n); localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.graphics', 'medium'); localStorage.setItem('tiletrigger.sim', 'main'); localStorage.setItem('tiletrigger.reduceFlashing', c); }, [name, calm]);
  return p;
};
const playing = (p) => p.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 300000, polling: 500 });
const pages = [];
const host = await mk('Host');
let friend = null, slots;
if (mode === 'split') {
  await host.goto(`${CLIENT}/?test=1&god=1&name=Host&offline=arena&gamemode=core.tdm&seats=2&bots=0`);
  await playing(host);
  await host.waitForFunction(() => window.__couch?.seats?.[0]?.seat?.local?.alive, null, { timeout: 60000 });
  slots = await host.evaluate(() => [window.__cs.slot, window.__couch.seats[0].seat.slot]);
  pages.push(['the shared screen', host]);
} else {
  await host.goto(`${CLIENT}/?offline=arena&bots=0&hub=127.0.0.1:${HUB}`, { waitUntil: 'domcontentloaded' });
  await playing(host);
  const has = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '');
  for (let i = 0; i < 3; i++) { await host.evaluate(() => document.getElementById('host-game').click()); if (await host.waitForFunction(has, null, { timeout: 30000 }).then(() => true, () => false)) break; }
  const code = await host.evaluate(() => document.querySelector('#host-info .host-code b').textContent);
  friend = await mk('Friend');
  await friend.goto(`${CLIENT}/?join=${code}&hub=127.0.0.1:${HUB}`, { waitUntil: 'domcontentloaded' });
  await playing(friend);
  slots = [await host.evaluate(() => window.__cs.slot), await friend.evaluate(() => window.__cs.slot)];
  pages.push(["the host's page", host], ["the friend's page", friend]);
}
const sim = (fn, arg) => host.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
await sim((m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; });
// Every weapon used, from the match's own deals, kept by its number.
const IDS = ['core.rifle', 'core.pistol', 'core.knife', 'core.riot_shield', 'core.rockets', 'core.launcher', 'core.crossbow'];
const codes = {};
for (const id of IDS) {
  await host.evaluate((i) => window.__give(i), id);
  for (let i = 0; i < 40 && !codes[id]; i++) { await sleep(150); codes[id] = await sim((m, me, i) => { const e = [...me.weapons].find(([, w]) => w.def.id === i); if (!e) return null; (globalThis.__defs ??= {})[e[0]] = e[1].def; return e[0]; }, id); }
}
console.log('slots', slots, 'codes', JSON.stringify(codes));
// The match's events as they are said, and both players held in their places, healthy, everybody else far off.
// SWAPPLACE=1: the two change places (what fails in one place only is the place, not the player).
await sim((m, me, [slots, turned]) => {
  globalThis.__said = [];
  const st = m.step.bind(m);
  globalThis.__queue = 0;
  // (Inputs past the match's queue of 32 are dropped: on a page this slow some rounds the player saw leave never reach it.)
  m.step = (...a) => { for (const s of slots) globalThis.__queue = Math.max(globalThis.__queue, m.slots[s]?.queue?.length ?? 0); const ev = st(...a); for (const e of ev ?? []) if (slots.includes(e.s) && ['shot', 'melee', 'throw', 'plant'].includes(e.e)) globalThis.__said.push({ e: e.e, s: e.s, ...(e.w !== undefined ? { w: e.w } : {}) }); return ev; };
  const base = { ...me.move.pos };
  globalThis.__hold = () => { for (const [n, s] of slots.entries()) { const i = turned ? 1 - n : n, c = m.slots[s]; if (!c?.move) continue; c.health = c.maxHealth; c.spawnShield = 0; const p = { x: base.x + i * 2.6, y: c.move.pos.y, z: base.z + i * 1.8 }; if (Math.hypot(c.move.pos.x - p.x, c.move.pos.z - p.z) > 0.6) c.move = { ...c.move, pos: { ...p, y: base.y }, velY: 0, grounded: false }; }
    for (const b of m.combatants()) if (!slots.includes(b.slot)) { b.move = { ...b.move, pos: { x: -200, y: 50, z: -200 } }; for (const w of b.weapons?.values() ?? []) w.mag = w.reserve = 0; } };
  setInterval(globalThis.__hold, 100);
}, [slots, !!process.env.SWAPPLACE]);
for (const [, p] of pages) {
  await p.waitForFunction((s) => s.every((x) => window.__cs.view.avatars.get(x)?.anim?.trigger), slots, { timeout: 120000 });
  await p.evaluate((slots) => {
    const v = window.__cs.view, L = (window.__log = []);
    const proto = Object.getPrototypeOf([...v.avatars.values()].find((a) => a.anim?.trigger).anim), t = proto.trigger;
    proto.trigger = function (act) { for (const [s, a] of v.avatars) if (a.anim === this) L.push({ k: 'clip', s, act, w: a.weaponSlot, t: Math.round(performance.now()) }); return t.call(this, act); };
    const h = v.holds.bind(v);
    v.holds = (s, def) => { const r = h(s, def); L.push({ k: 'word', s, gun: def.id, inHand: v.avatars.get(s)?.weaponSlot, shown: r }); return r; };
    // (A flash's light is lit for every flash drawn, whichever picture it has: view.remoteFlash, view.kick.)
    const fl = v.flashLights, mz = fl.muzzle.bind(fl);
    fl.muzzle = (key, ...a) => { L.push({ k: 'flash', key }); return mz(key, ...a); };
    const rig = Object.getPrototypeOf(v.flashRig), fire = rig.fire;
    rig.fire = function (...a) { const r = fire.apply(this, a); L.push({ k: 'rig', of: this.root?.name, drawn: r }); return r; };
    const au = window.__audio, play = au.play.bind(au);
    au.play = (id, o, ...r) => { if (/^fire\./.test(id) && o?.caption !== 'fire.cycle') L.push({ k: 'sound', id, by: o?.by ?? null, at: !!o?.at }); return play(id, o, ...r); };
    const kick = v.kick.bind(v);
    v.kick = (...a) => { const r = kick(...a); L.push({ k: 'fired', gun: a[0].id }); window.__fired = (window.__fired ?? 0) + 1; window.__onFired?.(a[0].id); return r; };
  }, slots);
}
const rows = [];
const actorPage = (i) => (mode === 'split' ? host : [host, friend][i]);
const inKey = (i) => (mode === 'split' && i === 1 ? '__autoInput1' : '__autoInput');
const seatOf = (i) => (mode === 'split' && i === 1 ? 1 : 0);
const FIRE = 2, RELOAD = 4, THROW = 64, MELEE = 2048;
const settle = async (p) => { let n = -1; for (let i = 0; i < 12; i++) { const k = await p.evaluate(() => window.__log.length); if (k === n && i > 2) return; n = k; await sleep(300); } };
const arm = async (i, ids) => {
  await sim((m, me, a) => {
    const c = m.slots[a.s]; m.projectiles.length = 0;
    for (const cv of [...m.covers]) if (cv.kind > 0) m.removeCover(cv);
    c.weapons.clear();
    for (const k of a.codes) { const d = globalThis.__defs[k]; c.weapons.set(k, { def: d, mag: d.magazine, reserve: d.reserveMax, alt: 0, heat: 0 }); }
    c.current = a.codes[0]; c.raiseTicks = 0; c.throwable = { kind: 'smoke', count: 1 };
  }, { s: slots[i], codes: ids.map((x) => codes[x]) });
  const p = actorPage(i);
  await p.waitForFunction(([seat, code]) => { const l = seat ? window.__couch.seats[0].seat.local : window.__cs.local; return l.held === code && l.raiseTicks === 0 && l.fireCooldown === 0; }, [seatOf(i), codes[ids[0]]], { timeout: 20000 }).catch(() => console.log('  not ready:', ids[0], slots[i]));
  for (const [, q] of pages) await q.waitForFunction(([s, c]) => window.__cs.view.avatars.get(s)?.weaponSlot === c, [slots[i], codes[ids[0]]], { timeout: mode === 'online' && q === actorPage(i) ? 2500 : 20000 }).catch(() => q !== actorPage(i) && console.log('  not in hand on a page:', ids[0]));
  await sleep(1200);
};
const face = async (i, pitch, away = !!process.env.AWAY) => {
  for (const [j, yaw, pt] of [[i, 0.2 + (away ? 0 : i * Math.PI), pitch], [1 - i, i === 0 ? Math.atan2(-2.6, -1.8) : Math.atan2(2.6, 1.8), -0.1]]) await actorPage(j).evaluate(([seat, y, q]) => Object.assign(seat ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: y, pitch: q }), [seatOf(j), yaw, pt]);
};
const press = (i, input, ms) => actorPage(i).evaluate(([k, a, ms]) => new Promise((r) => { window[k] = { forward: 0, right: 0, ...a }; setTimeout(() => { window[k] = { forward: 0, right: 0, buttons: 0 }; r(); }, ms); }), [inKey(i), input, ms]);
const take = async (name, i, who) => {
  for (const [, p] of pages) await settle(p);
  const said = await sim((m, me, s) => globalThis.__said.splice(0).filter((e) => e.s === s), slots[i]);
  const row = { mode, calm: calm === '1', who, act: name, said: said.map((e) => e.e), queue: await sim(() => globalThis.__queue) };
  const s = slots[i];
  for (const [label, p] of pages) {
    const log = await p.evaluate(() => window.__log.splice(0));
    row[label] = {
      body: await p.evaluate((s) => { const v = window.__cs.view, a = v.avatars.get(s), e = v.scene.activeCamera.globalPosition; return { third: window.__cs.thirdPerson(), hidden: !!a?.hiddenSelf, there: !!a?.anim, metres: a ? +Math.hypot(a.root.position.x - e.x, a.root.position.z - e.z).toFixed(1) : null }; }, s),
      clips: log.filter((e) => e.k === 'clip' && e.s === s).map((e) => e.act),
      others: log.filter((e) => e.k === 'clip' && e.s !== s).map((e) => e.act),
      flash: log.filter((e) => e.k === 'flash' && (/^me/.test(e.key) || e.key === `p${s}`)).map((e) => e.key),
      picture: log.filter((e) => e.k === 'rig' && e.drawn).map((e) => e.of),
      sound: log.filter((e) => e.k === 'sound' && (e.by === null || slots.includes(e.by))).map((e) => `${e.id}${e.at ? ' from the shooter' : ' own'}`),
      apart: log.filter((e) => e.k === 'clip' && e.s === s).map((e, n, all) => e.t - all[0].t),
      word: log.filter((e) => e.k === 'word').map((e) => ({ gun: e.gun, inHand: Object.keys(codes).find((c) => codes[c] === e.inHand) ?? e.inHand, shown: e.shown })),
      kicks: log.filter((e) => e.k === 'clip' && e.s === s && e.act === 'shoot').map((e) => Object.keys(codes).find((c) => codes[c] === e.w) ?? e.w),
    };
  }
  rows.push(row);
  console.log(JSON.stringify(row));
  writeFileSync(OUT, JSON.stringify({ rows, errors }, null, 1));
};
const clear = async () => { for (const [, p] of pages) { await settle(p); await p.evaluate(() => void (window.__log.length = 0)); } await sim(() => { globalThis.__said.length = 0; globalThis.__queue = 0; }); };
const third = async (i, on) => {
  if (seatOf(i)) return void (await host.evaluate((o) => { window.__couch.seats[0].thirdPerson = o; }, on));
  const p = actorPage(i);
  if ((await p.evaluate(() => window.__cs.thirdPerson())) !== on) await p.keyboard.press('KeyH');
};
const who = (i) => (mode === 'split' ? `player ${i + 1}` : i === 0 ? 'the host' : 'the friend');
const guns = (process.env.ONLY ?? 'acts,guns,swap').split(',');
// WHO=1: the friend (player 2) alone. AWAY=1: that one turned about (a wall at the back pulls the third-person camera into the body and hides it).
for (const i of [0, 1].filter((i) => !process.env.WHO || process.env.WHO === String(i))) {
  for (const tp of guns.includes('acts') || guns.includes('guns') ? [false, true] : []) {
    await third(i, tp);
    const label = `${who(i)}, ${tp ? 'third' : 'first'} person`;
    if (guns.includes('acts')) for (const [act, id, input] of [['swing', 'core.knife', { buttons: FIRE }], ['punch', 'core.rifle', { buttons: MELEE }], ['kick', 'core.rifle', { buttons: MELEE, forward: 1 }], ['throw', 'core.rifle', { buttons: THROW }], ['plant', 'core.riot_shield', { buttons: RELOAD }]].filter(([a]) => !process.env.ACTS || process.env.ACTS.split(',').includes(a))) {
      await arm(i, act === 'plant' ? [id, 'core.rifle'] : [id]); await face(i, 0, act === 'plant' || !!process.env.AWAY); await sleep(300); await clear();
      await press(i, input, 150); await sleep(1500); await take(act, i, label);
    }
    if (guns.includes('guns')) for (const id of ['core.rifle', 'core.rockets', 'core.launcher', 'core.crossbow']) {
      await arm(i, [id]); await face(i, 0.8); await sleep(300); await clear();
      await press(i, { buttons: FIRE }, 60); await sleep(1500); await take(id, i, label);
    }
  }
  if (guns.includes('swap')) {
    await third(i, false);
    // The key that brings the rifle back, by trying.
    await arm(i, ['core.pistol', 'core.rifle']);
    let key = 0;
    const holds = (id) => actorPage(i).evaluate(([seat, c]) => (seat ? window.__couch.seats[0].seat.local : window.__cs.local).held === c, [seatOf(i), codes[id]]);
    for (let k = 1; k <= 8 && !key; k++) {
      await actorPage(i).evaluate(([seat, k]) => { (seat ? window.__couch.seats[0].seat.input : window.__cs.input).slotRequest = k; }, [seatOf(i), k]);
      await sleep(700);
      if (await actorPage(i).evaluate(([seat, c]) => (seat ? window.__couch.seats[0].seat.local : window.__cs.local).held === c, [seatOf(i), codes['core.rifle']])) key = k;
    }
    console.log('the rifle is key', key);
    for (let n = 0; n < Number(process.env.SWAPS ?? 10); n++) {
      for (let k = 0; k < 4; k++) { await arm(i, ['core.pistol', 'core.rifle']); if (await holds('core.pistol')) break; }
      await face(i, 0.8); await clear();
      // The rifle asked for in the very frame the pistol fires: the next input carries it.
      await actorPage(i).evaluate(([seat, k]) => { window.__onFired = (id) => { if (id !== 'core.pistol') return; window.__onFired = null; (seat ? window.__couch.seats[0].seat.input : window.__cs.input).slotRequest = k; }; }, [seatOf(i), key]);
      await press(i, { buttons: FIRE }, 60); await sleep(1200); await take(`swap ${n + 1}`, i, `${who(i)}, first person`);
    }
  }
}
writeFileSync(OUT, JSON.stringify({ rows, errors }, null, 1));
console.log('errors', JSON.stringify(errors));
await browser.close();
console.log('FIGHT DONE');
