#!/usr/bin/env node
/**
 * What a two-seat match on one map asks for: plays both full builds in a real browser at every graphics level and
 * writes down every request, for pack.mjs. Kept outside the kit.
 *
 * Each build at each level on the drill's own page (`--drill drill.js`): the target runs, the shooter fires, the result
 * is sent. And once a level, the builds in turn, everything a person could do besides: every gun, a death, the menus.
 * (`--do` picks: also `solo`, one view over the whole screen, and `bots2`, who is there with bots=2. High takes many
 * minutes a run in software drawing; the guns' sharper copies are packed by rule, so `everything` needs only Low.)
 *
 *   node trace.mjs --today <dist> --b1 <dist> --drill drill.js --map iron_compound --looks core.dale,core.dale --out trace.json
 *   [--gfx low,medium,high] [--builds today,b1] [--weapons core.smg,…] [--at x,y,z --to x,y,z] [--port 5400] [--shots <dir>]
 *   [--candidates core.x,core.y] [--do drill,everything,solo,bots2]
 *
 * `--at` where the shooter stands, `--to` where the target starts its run along +x (the lead's spot on Iron Compound);
 * each seat stands in both. `--candidates`: pictures of these as Player 1 at the spot, in runs that aren't counted.
 *
 * The page is a player's, not a test's (navigator.webdriver false, no ?test=1): tips, the first match's key card and a
 * new player's settings behave as they will on the owner's machine. The kit's own server serves the builds. Requests
 * are taken from Playwright and from the browser's own network log, which has the workers' too.
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = process.env.REPO ?? '/home/user/wt-sceneret';
const { chromium } = createRequire(`${REPO}/package.json`)('playwright');

import { drillUp, mouse, shots } from './hand.mjs';
import { readNetlog, sorted } from './netlog.mjs';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const list = (v) => (v ?? '').split(',').filter(Boolean);
const nums = (v, d) => (v ? v.split(',').map(Number) : d);
const MAP = args.map ?? 'iron_compound';
const LOOKS = list(args.looks ?? 'core.dale,core.dale');
const GFX = list(args.gfx ?? 'low,medium,high');
const ONLY = list(args.builds ?? 'today,b1');
const DO = list(args.do ?? 'drill,everything');
const PORT = Number(args.port ?? 5400);
const OUT = path.resolve(args.out ?? path.join(HERE, `trace-${MAP}.json`));
const REVISIONS = { today: '3dcd041de75873126aa267b4d29577fa6709f719', b1: 'b29237fb81eadd9e32e1bd57ddf7d48e794db78a' };
/** Where the shooter stands and where the target starts its run along +x. */
const AT = nums(args.at, [74, 0, -30]);
const TO = nums(args.to, [61.5, 0, -21]);
const matchAddress = ({ bots = 1, seats = 2, looks = LOOKS, drill = false } = {}) => `offline=${MAP}&gamemode=core.deathmatch${seats > 1 ? `&seats=${seats}` : ''}&bots=${bots}${drill ? '&drill=1' : ''}&look=${looks[0]}${seats > 1 && looks[1] !== 'core.dale' ? `&look2=${looks[1]}` : ''}&music=0&vote=0`;

/** Every weapon a player can hold on this map: the ones they start with, the pickups', and the ones asked for. */
const show = (f) => JSON.parse(execFileSync('git', ['-C', REPO, 'show', `${REVISIONS.today}:${f}`], { maxBuffer: 1 << 28 }));
const items = new Map(show('content/pickups.json').pickups.map((i) => [i.id, i]));
const pickups = show(`maps/${MAP}.json`).entities.filter((e) => e.kind === 'pickup');
const WEAPONS = [...new Set(['core.knife', 'core.pistol', 'core.rifle', ...pickups.map((e) => items.get(e.item)?.effect).filter((f) => f?.kind === 'weapon').map((f) => f.weapon), ...list(args.weapons)])];

// A copy of the kit's server in a folder of its own (its results and missing.log stay there), on the full builds.
fs.mkdirSync(path.join(HERE, 'tmp'), { recursive: true });
const tmp = fs.mkdtempSync(path.join(HERE, 'tmp', 'trace-'));
fs.copyFileSync(path.join(HERE, 'src/start.mjs'), path.join(tmp, 'start.mjs'));
fs.copyFileSync(args.drill ?? path.join(HERE, 'drill.js'), path.join(tmp, 'drill.js'));
fs.writeFileSync(path.join(tmp, 'kit.json'), JSON.stringify({ match: matchAddress({ drill: true }), ...REVISIONS }));
const server = spawn(process.execPath, [path.join(tmp, 'start.mjs'), '--port', String(PORT), '--today', path.resolve(args.today), '--b1', path.resolve(args.b1)], { stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((ok, no) => {
  server.stdout.on('data', (d) => /Ctrl\+C here/.test(String(d)) && ok());
  server.on('exit', (c) => no(new Error(`the server stopped (${c})`)));
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** The first player's gun, as the page's own hook gives it. */
const giveFirst = async (page, id) => {
  await page.evaluate((id) => window.__give(id), id);
  await sleep(300);
};
const playing = (page) => page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); });
const inMatch = (page, fn, arg) => page.evaluate(([s, a]) => window.__sim.eval(s, a), [fn.toString(), arg]);
const drawn = (page, n) => page.evaluate((n) => new Promise((r) => { let i = 0; const f = () => (++i > n ? r() : requestAnimationFrame(f)); f(); }), n);
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(4)} s]`, ...a);
const netlog = path.join(tmp, 'netlog.json');
const launch = (...more) =>
  chromium.launch({
    executablePath: process.env.CHROMIUM ?? '/opt/pw-browsers/chromium',
    // As a player's browser: no "automation" flag, so the game treats the page as a person's.
    ignoreDefaultArgs: ['--enable-automation'],
    args: ['--disable-blink-features=AutomationControlled', '--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', ...more],
  });
let browser = await launch(`--log-net-log=${netlog}`);
const runs = [];
let withTwoBots = null;
const solo = [];
let failed = false;
const save = (more = {}) => fs.writeFileSync(OUT, JSON.stringify({ map: MAP, looks: LOOKS, match: matchAddress({ drill: true }), weapons: WEAPONS, at: AT, to: TO, runs, solo, withTwoBots, ...more }, null, 1));
try {
  if (DO.includes('drill'))
    for (const [i, gfx] of GFX.entries())
      for (const [j, build] of ONLY.entries()) {
        runs.push(await drilled(build, gfx, 1 + ((i + j) % 2)));
        save({ unfinished: true });
      }
  if (DO.includes('everything'))
    for (const [i, gfx] of GFX.entries()) {
      runs.push(await play(ONLY[i % ONLY.length], gfx));
      save({ unfinished: true });
    }
  if (DO.includes('solo')) solo.push(await alone(ONLY.at(-1), GFX.at(-1)));
  save({ unfinished: true });
  // What follows isn't counted: a browser of its own, so the network log above holds only the runs that are.
  await browser.close();
  browser = await launch();
  if (DO.includes('bots2')) withTwoBots = await twoBots(ONLY.at(-1));
  for (const look of list(args.candidates)) await picture(look);
} catch (e) {
  failed = true;
  console.error(e);
} finally {
  await browser.close();
  server.kill('SIGINT');
}
const missing = fs.existsSync(path.join(tmp, 'missing.log')) ? fs.readFileSync(path.join(tmp, 'missing.log'), 'utf8').trim().split('\n') : [];

// The browser's own list of everything it asked for, workers and all.
const net = sorted(readNetlog(netlog), PORT);
save({ missing, netlog: net, ...(failed ? { unfinished: true } : {}) });
fs.rmSync(tmp, { recursive: true, force: true });
log(`${runs.length} runs written to ${OUT}`);
log(`the full builds were missing ${missing.length} files${missing.length ? `: ${missing.join('; ')}` : ''}`);
log(`the browser's network log: today ${net.today.length} addresses, b1 ${net.b1.length}, start page ${net.start.length}, anywhere else ${net.elsewhere.length}${net.elsewhere.length ? `: ${net.elsewhere.join(' ')}` : ''} (and by the browser itself: ${net.browserOwn.join(' ') || 'nothing'})`);
process.exit(failed ? 1 : 0);

async function open(build, gfx, { bots = 1, seats = 2, looks = LOOKS, drill = false, shooter = 1, size = [640, 400] } = {}) {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] } });
  const requests = [];
  const refused = [];
  const said = [];
  context.on('request', (r) => requests.push(r.url()));
  context.on('requestfailed', (r) => refused.push(`${r.url()} ${r.failure()?.errorText}`));
  const page = await context.newPage();
  page.on('pageerror', (e) => said.push(`error: ${e.message}`));
  page.on('console', (m) => (m.type() === 'error' || /Content.Security.Policy|Refused/i.test(m.text())) && said.push(`${m.type()}: ${m.text()}`));
  // Off the drill's page there is a controller too, in case one is plugged in: it brings its own button pictures.
  if (!drill)
    await page.addInitScript(() => {
      const pad = { id: 'Test pad (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
      navigator.getGamepads = () => [pad, null, null, null];
    });
  const at = Date.now();
  await page.goto(`http://127.0.0.1:${PORT + (build === 'today' ? 1 : 2)}/?${matchAddress({ bots, seats, looks, drill })}&shooter=${shooter}&fps=60&gfx=${gfx}`);
  await page.waitForFunction((seats) => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive && (seats < 2 || window.__couch?.seats?.[0]?.seat.local?.alive), seats, { timeout: 400000 });
  const inPlayMs = Date.now() - at;
  const facts = await page.evaluate(() => ({
    driven: navigator.webdriver,
    build: window.__trialBuild,
    frameCap: localStorage.getItem('tiletrigger.frameCap'),
    graphics: localStorage.getItem('tiletrigger.graphics'),
    renderer: window.__cs.renderer,
    map: window.__cs.map,
    players: (window.__cs.roster() ?? []).map((p) => `${p.slot} ${p.name} ${p.look}${p.bot ? ' (bot)' : ''}`),
    controllers: window.__couch?.pads(),
  }));
  log(build, gfx, `seats=${seats} bots=${bots}: in play after ${(inPlayMs / 1000).toFixed(0)} s`, JSON.stringify(facts));
  return { context, page, requests, refused, said, facts, inPlayMs, at };
}

function counted(requests) {
  const counts = {};
  for (const u of requests) counts[u] = (counts[u] ?? 0) + 1;
  return counts;
}

/** The drill's own page, as the kit opens it: the target runs by itself, the shooter fires with the mouse and by script, Backspace ends it and the result is sent. */
async function drilled(build, gfx, shooter) {
  const { context, page, requests, refused, said, facts, inPlayMs, at } = await open(build, gfx, { drill: true, shooter });
  await drillUp(page);
  said.push(`the mouse: ${JSON.stringify(await mouse(page, shooter))}`);
  await shots(page, shooter, 8);
  await page.waitForFunction(() => window.__drill.rounds.length >= 8, null, { timeout: 20000 }).catch(() => said.push('fewer than 8 rounds counted'));
  if (args.shots) await page.screenshot({ path: path.join(args.shots, `drill-${build}-${gfx}-player${shooter}.png`) });
  await page.keyboard.press('Backspace');
  await page.waitForFunction(() => window.__drill.done && window.__drill.sent !== undefined, null, { timeout: 60000 }).catch(() => said.push('the result was not sent'));
  const { rounds, ...sums } = await page.evaluate(() => ({ ...window.__drill.result, sent: window.__drill.sent }));
  if (args.shots) await page.screenshot({ path: path.join(args.shots, `drill-${build}-${gfx}-player${shooter}-end.png`) });
  await sleep(1000);
  await context.close();
  log(build, gfx, `the drill, Player ${shooter} shooting: ${JSON.stringify(sums)}; ${new Set(requests).size} addresses, ${refused.length} not answered; ${((Date.now() - at) / 1000).toFixed(0)} s in all`);
  for (const s of said) log('   ', s.slice(0, 400));
  for (const s of refused) log('    not answered:', s.slice(0, 200));
  return { build, gfx, drill: shooter, inPlayMs, facts, sums, requests: counted(requests), refused, said };
}

/** `bots=2`, as the task first had it: who is in the match and what it asks for that two people alone don't. */
async function twoBots(build) {
  const r = await open(build, 'low', { bots: 2, drill: true });
  await sleep(8000);
  const later = await r.page.evaluate(() => (window.__cs.roster() ?? []).map((p) => `${p.slot} ${p.name} ${p.look}${p.bot ? ' (bot)' : ''}`));
  await r.context.close();
  const alone = new Set(runs.filter((x) => x.build === build && x.gfx === 'low').flatMap((x) => Object.keys(x.requests)).map((u) => new URL(u).pathname));
  const more = [...new Set(r.requests.filter((u) => u.startsWith('http')).map((u) => new URL(u).pathname))].filter((p) => !alone.has(p));
  log(`with bots=2: ${more.length} more files, ${more.filter((p) => p.startsWith('/characters/')).length} of them characters`);
  log(`with bots=2 there are ${JSON.stringify(r.facts.players)}, and 8 s later ${JSON.stringify(later)}`);
  return { build, players: r.facts.players, later, more };
}

/** The same map with one view over the whole screen, in case a drill shows one half alone: a single view may take sharper files. */
async function alone(build, gfx) {
  const r = await open(build, gfx, { seats: 1 });
  const slot = await r.page.evaluate(() => window.__cs.slot);
  await playing(r.page);
  for (const [from, to] of [[AT, TO], [TO, AT]]) {
    await inMatch(r.page, (m, me, [s, p]) => { const c = m.slots[s]; c.health = 100; c.move = { ...c.move, pos: { x: p[0], y: p[1] + 0.1, z: p[2] }, velY: 0, grounded: false }; }, [slot, from]);
    await r.page.evaluate((yaw) => Object.assign(window.__cs.input, { yaw, pitch: 0 }), Math.atan2(to[0] - from[0], to[2] - from[2]));
    await drawn(r.page, 6);
  }
  for (const id of WEAPONS) {
    await giveFirst(r.page, id);
    await drawn(r.page, 3);
    await r.page.evaluate(() => { window.__autoInput = { forward: 0, right: 0, buttons: 8 | 2, zoom: true }; });
    await drawn(r.page, 3);
    await r.page.evaluate(() => { window.__autoInput = { forward: 0, right: 0, buttons: 0 }; });
  }
  await sleep(1500);
  if (args.shots) await r.page.screenshot({ path: path.join(args.shots, `solo-${gfx}.png`) });
  await r.context.close();
  log(build, gfx, `one view alone: ${new Set(r.requests).size} addresses`);
  return { build, gfx, requests: counted(r.requests), said: r.said };
}

/** `look` as Player 1 beside Player 2's character, each where the target runs, as the shooter's half shows them. Not counted. */
async function picture(look) {
  const r = await open(ONLY.at(-1), 'medium', { looks: [look, LOOKS[1]], size: [1280, 720] });
  const { page } = r;
  const [a, b] = await page.evaluate(() => [window.__cs.slot, window.__couch.seats[0].seat.slot]);
  await playing(page);
  const yaw = (f, t) => Math.atan2(t[0] - f[0], t[2] - f[2]);
  for (const [who, shooter] of [[a, b], [b, a]])
    for (const run of [0, 5, 9]) {
      const to = [TO[0] + run, TO[1], TO[2]];
      await inMatch(page, (m, me, list) => { for (const [s, p] of list) { const c = m.slots[s]; c.health = 100; c.move = { ...c.move, pos: { x: p[0], y: p[1] + 0.05, z: p[2] }, velY: 0, grounded: false }; } }, [[who, to], [shooter, AT]]);
      await page.evaluate(([firstShoots, y, side]) => {
        Object.assign(firstShoots ? window.__cs.input : window.__couch.seats[0].seat.input, { yaw: y, pitch: -0.02 });
        Object.assign(firstShoots ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: side, pitch: 0 });
      }, [shooter === a, yaw(AT, to), Math.PI / 2]);
      await drawn(page, 8);
      await page.screenshot({ path: path.join(args.shots, `candidate-${look}-${who === a ? 'player1' : 'player2'}-as-target-${run}m.png`) });
    }
  await r.context.close();
}

/** One match on one build at one graphics level: every weapon fired, a grenade, every pickup, a death and a return each way, the keys, third person, the pause menu, the match's end and the next round. */
async function play(build, gfx) {
  const { context, page, requests, refused, said, facts, inPlayMs, at } = await open(build, gfx);
  const step = async (name, f) => {
    const from = Date.now();
    try {
      await f();
      log(build, gfx, `${name}: ${((Date.now() - from) / 1000).toFixed(0)} s`);
    } catch (e) {
      log(build, gfx, `step "${name}" failed: ${e.message.split('\n')[0]}`);
      said.push(`step ${name} failed: ${e.message.split('\n')[0]}`);
    }
  };
  const sim = (fn, arg) => inMatch(page, fn, arg);
  const frames = (n) => drawn(page, n);
  const [first, second] = await page.evaluate(() => [window.__cs.slot, window.__couch.seats[0].seat.slot]);
  const both = [first, second];
  if (args.shots) await page.screenshot({ path: path.join(args.shots, `${build}-${gfx}-start.png`) });

  // A click, as a player would (sound starts, the key card goes), then in play without holding the mouse.
  const inPlay = () => playing(page);
  await step('a click and a key', async () => {
    await page.mouse.click(320, 100);
    await page.keyboard.press('Enter');
    await frames(3);
    await inPlay();
    await frames(3);
  });
  const put = (slot, pos) => sim((m, me, [slot, p]) => { const c = m.slots[slot]; if (c?.alive) c.move = { ...c.move, pos: { x: p[0], y: p[1], z: p[2] }, velY: 0, grounded: false }; }, [slot, pos]);
  /** Both in place, well, and looking the same way (their rounds pass each other) or at each other. */
  const stand = async (facing = false) => {
    await sim((m, me, slots) => { for (const s of slots) { const c = m.slots[s]; if (c?.alive) c.health = 100; } }, both);
    await put(first, AT);
    await put(second, TO);
    await page.evaluate(([a, b, facing]) => {
      const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
      const side = Math.PI / 2;
      Object.assign(window.__cs.input, { yaw: facing ? yaw : yaw + side, pitch: 0 });
      Object.assign(window.__couch.seats[0].seat.input, { yaw: facing ? yaw + Math.PI : yaw + side, pitch: 0 });
    }, [AT, TO, facing]);
  };
  const alive = async () => {
    const until = Date.now() + 40000;
    while (Date.now() < until && !(await sim((m, me, slots) => slots.every((s) => m.slots[s]?.alive), both))) await frames(1);
  };
  /** The page's own hook gives the first player a weapon; the second gets a copy of it. */
  const hold = async (id) => {
    await page.evaluate((id) => window.__give(id), id);
    return sim((m, me, [a, b]) => {
      const c = m.slots[a];
      const d = m.slots[b];
      d.weapons.set(c.current, { ...c.weapons.get(c.current) });
      d.current = c.current;
      d.raiseTicks = 0;
      return c.weapons.get(c.current).def.id;
    }, both);
  };
  const buttons = (b1, b2 = b1, more = {}) => page.evaluate(([b1, b2, more]) => { window.__autoInput = { forward: 0, right: 0, buttons: b1, ...more }; window.__autoInput1 = { forward: 0, right: 0, buttons: b2, ...more }; }, [b1, b2, more]);
  await step(`${WEAPONS.length} weapons fired by both`, async () => {
    for (const id of WEAPONS) {
      await alive();
      await stand();
      const got = await hold(id);
      if (got !== id) said.push(`asked to hold ${id}, holds ${got}`);
      await frames(4);
      await buttons(2);
      await frames(3);
      // Aimed and fired again, the second trigger, a reload.
      await buttons(8 | 2, 8 | 2, { zoom: true });
      await frames(3);
      await buttons(32);
      await frames(1);
      await buttons(4);
      await frames(2);
      await buttons(0);
    }
  });
  await step('the spot, each way round', async () => {
    for (const [shooter, target, name] of [[first, second, 'player1-shoots'], [second, first, 'player2-shoots']]) {
      await alive();
      await hold('core.pistol');
      await put(shooter, AT);
      const yaw = Math.atan2(TO[0] - AT[0], TO[2] - AT[2]);
      for (let run = 0; run <= 14; run += 2) {
        await sim((m, me, slots) => { for (const s of slots) { const c = m.slots[s]; if (c?.alive) c.health = 100; } }, both);
        await put(target, [TO[0] + run, TO[1], TO[2]]);
        await page.evaluate(([firstShoots, yaw]) => {
          Object.assign(firstShoots ? window.__cs.input : window.__couch.seats[0].seat.input, { yaw, pitch: 0 });
          Object.assign(firstShoots ? window.__couch.seats[0].seat.input : window.__cs.input, { yaw: Math.PI / 2, pitch: 0 });
        }, [shooter === first, Math.atan2(TO[0] + run - AT[0], TO[2] - AT[2])]);
        await buttons(shooter === first ? 2 : 0, shooter === first ? 0 : 2);
        await frames(2);
        await buttons(0);
        await frames(1);
        if (args.shots && run === 4) await page.screenshot({ path: path.join(args.shots, `${build}-${gfx}-${name}.png`) });
      }
    }
  });
  await step('grenades', async () => {
    await alive();
    await stand();
    await buttons(64);
    await frames(2);
    await buttons(0);
    await sleep(4000);
  });
  await step(`${pickups.length} pickups`, async () => {
    for (const e of pickups) {
      await alive();
      await put(first, [e.position[0], e.position[1] + 0.3, e.position[2]]);
      await frames(2);
    }
    // What was picked up last (mines, the airstrike's flare) thrown as well.
    await buttons(64, 0);
    await frames(2);
    await buttons(0);
  });
  await step('the keys', async () => {
    await alive();
    await stand();
    for (const key of ['Digit1', 'Digit2', 'Digit3', 'KeyG', 'KeyF', 'KeyV', 'KeyQ', 'KeyH']) {
      await page.keyboard.press(key);
      await frames(1);
    }
    await page.keyboard.down('Tab');
    await frames(2);
    await page.keyboard.up('Tab');
    await page.keyboard.press('KeyH');
    await frames(1);
  });
  // Dying and coming back, each way, by the other's shots.
  for (const [who, by] of [[second, first], [first, second]])
    await step(`Player ${who === first ? 1 : 2} shot dead and back`, async () => {
      await alive();
      await hold('core.rifle');
      await stand(true);
      await frames(3);
      await stand(true);
      await sim((m, me, s) => { const c = m.slots[s]; c.health = 1; c.armor = 0; }, who);
      await page.evaluate((other) => { window[other ? '__autoInput1' : '__autoInput'] = { forward: 0, right: 0, buttons: 2 }; }, by === second);
      const dead = () => sim((m, me, s) => !m.slots[s].alive, who);
      const until = Date.now() + 25000;
      while (Date.now() < until && !(await dead())) await frames(1);
      const died = await dead();
      await buttons(0);
      if (args.shots && who === second) await page.screenshot({ path: path.join(args.shots, `${build}-${gfx}-death.png`) });
      await alive();
      said.push(`Player ${who === first ? 1 : 2} ${died ? 'died' : 'DID NOT DIE'} and ${(await dead()) ? 'DID NOT COME BACK' : 'came back'}`);
      await frames(3);
    });
  await step('the pause menu', async () => {
    await page.evaluate(() => window.__cs.input.onMenu?.());
    await page.waitForSelector('#pause:not([hidden])', { timeout: 10000 });
    await frames(2);
    if (args.shots) await page.screenshot({ path: path.join(args.shots, `${build}-${gfx}-pause.png`) });
    await page.click('#resume', { timeout: 5000 });
    await inPlay();
  });
  await step('the end and the next round', async () => {
    await sim((m) => m.endMatch());
    await page.waitForFunction(() => window.__cs?.phase?.() === 'intermission', null, { timeout: 60000 });
    await frames(3);
    if (args.shots) await page.screenshot({ path: path.join(args.shots, `${build}-${gfx}-end.png`) });
    await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 200000 });
    said.push(`next round on ${await page.evaluate(() => window.__cs.map)}`);
    await frames(4);
  });
  await sleep(1500);
  const kept = await page.evaluate(async () => ({ localStorage: Object.keys(localStorage).sort(), sessionStorage: Object.keys(sessionStorage).sort(), databases: (await indexedDB.databases?.())?.map((d) => d.name) ?? null, caches: await caches.keys().catch(() => null), workers: (await navigator.serviceWorker?.getRegistrations?.())?.length ?? 0 }));
  await context.close();
  const all = counted(requests);
  log(build, gfx, `${Object.keys(all).length} addresses, ${requests.length} requests, ${refused.length} not answered; ${((Date.now() - at) / 1000).toFixed(0)} s in all`);
  for (const s of said) log('   ', s.slice(0, 400));
  for (const s of refused) log('    not answered:', s.slice(0, 200));
  return { build, gfx, inPlayMs, facts, kept, requests: all, refused, said };
}
