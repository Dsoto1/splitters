// What a change of host keeps in the modes, seen in real pages: a host, friends and bots, every page in a browser of
// its own, over a hub of this run's own (the README beside this folder says how to run it and what it found).
//
//   node handoff-modes.mjs <host's page> <friends' page> <out folder> [case,case…]
//
// Two addresses, so one of the two can be another build (today's main). Cases: zombies, breakthrough, life, koth, bomb,
// forts; a case's part alone by its name after a dot (zombies.break, life.elim). CHROMIUM names the browser, SLOW
// stretches every wait (2: twice as long).
//
// The state is set through the host's own simulation (window.__sim), then its successor must hold a record that says so
// before the host leaves (Leave match). The next host's simulation is watched from its first ticks (record), so a life
// given back or a line said twice for a moment shows too.
import { spawn } from 'node:child_process';
import { mkdirSync, statSync } from 'node:fs';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { chromium } from 'playwright';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const T = (ms) => ms * Number(process.env.SLOW || 1);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const began = Date.now();
const clock = () => `${((Date.now() - began) / 1000).toFixed(0).padStart(4)} s`;

// ------------------------------------------------------------------------- in the match (sent there as text)

/** A place's own name (a bot keeps the place of somebody who isn't back yet). */
function nameOf(c) {
  return c.away?.name ?? c.name;
}
function who(m, name) {
  return m.combatants().find((c) => nameOf(c) === name);
}
function names(list) {
  return list.map(nameOf).sort();
}
function fall(m, c) {
  if (c?.alive) m.kill(c, null, 'core.knife');
}
/** Everybody in the match: "name kills deaths", people and bots. */
function everybody(m) {
  return m.combatants().map((c) => `${nameOf(c)} ${c.kills} ${c.deaths}`).sort();
}
/** Bots stand still and hold their fire, and nobody is hurt: who falls is up to this script. */
function still(m) {
  for (const c of m.combatants()) {
    c.invulnerable = true;
    if (!c.bot || c.queue.still) continue;
    const q = c.queue;
    q.push = (...i) => Array.prototype.push.apply(q, i.map((x) => ({ ...x, forward: 0, right: 0, buttons: 0 })));
    q.still = true;
  }
}
const LIB = [nameOf, who, names, fall, everybody, still].map(String).join('\n');

/**
 * From here on, every tick of the match: `look(m)` is written down when it changes, what the match says is kept, and
 * `keep(m, r)` runs before the tick (`r.do`: what the script asks of it). `clock(m)`: the mode's seconds left, now.
 */
function record(m, me, { lib, look, keep, clock }) {
  const make = (src) => new Function(`${lib}; return (${src})`)();
  const [see, each] = [make(look), make(keep)];
  const r = (m.__rec = { from: m.tick, at: Date.now(), clock: clock ? make(clock)(m) : null, all: make('everybody')(m), log: [], said: [], do: {} });
  let last = '';
  const note = () => {
    const now = see(m);
    const text = JSON.stringify(now);
    if (text !== last) r.log.push([m.tick, now]);
    last = text;
  };
  note();
  each(m, r);
  const step = m.step;
  m.step = function (...x) {
    each(m, r);
    const said = step.apply(this, x);
    for (const e of said) if (['msg', 'elim', 'bomb', 'hill', 'bt', 'forts', 'sides', 'round_start', 'round_end'].includes(e.e)) r.said.push([m.tick, e]);
    note();
    return said;
  };
}

// ------------------------------------------------------------------------- the pages

/** Run `fn(match, me, arg)` in the match this page hosts. */
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [`(m, me, a) => { ${LIB}; return (${fn})(m, me, a); }`, arg]);
/** What `record` is told of a mode; and its start in the match a page hosts. */
const told = (game) => ({ lib: LIB, look: String(game.look), keep: String(game.keep), clock: game.clock ? String(game.clock) : '' });
const watching = (page, game) => sim(page, record, told(game));
/** What `record` has written so far, and the tick now. */
const recorded = (page) => sim(page, (m) => ({ tick: m.tick, ...m.__rec }));
/** Ask `keep` for something. */
const ask = (page, what) => sim(page, (m, me, a) => void Object.assign(m.__rec.do, a), what);

async function until(pred, ms, every = 100) {
  const end = Date.now() + T(ms);
  for (;;) {
    const got = await pred().catch(() => null);
    if (got) return got;
    if (Date.now() > end) return null;
    await sleep(every);
  }
}
const simUntil = (page, fn, arg, ms) => until(() => sim(page, fn, arg), ms);

const freePort = () =>
  new Promise((done, fail) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => done(port));
    });
    s.on('error', fail);
  });

/** The revision a page was built from: its first script names it on every file it asks for. */
async function revision(page) {
  const html = await (await fetch(page)).text();
  for (const [, file] of html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)) {
    const js = await (await fetch(new URL(file, page))).text();
    for (const [, name, rev] of js.matchAll(/([\w$]+)="([0-9a-f]{7,12})"/g)) if (js.includes(`v=\${${name}}`)) return rev;
  }
  return 'unknown';
}

let HOST = '';
let FRIEND = '';
let OUT = '';
let HUB = '';
const results = [];
const show = (x) => (typeof x === 'string' ? x : JSON.stringify(x)) ?? String(x);

/** One check: `got` is `want` (a function: says yes to it, `as` its words). */
function check(t, what, got, want, as) {
  const ok = typeof want === 'function' ? !!want(got) : isDeepStrictEqual(got, want);
  results.push(ok);
  const short = (text) => (ok && text.length > 300 ? `${text.slice(0, 300)}… (${text.length} characters)` : text);
  console.log(`${ok ? 'right' : 'WRONG'}  ${t.name} | ${what} | is ${short(show(got))} | should be ${short(as ?? show(want))}`);
  if (!ok) t.wrong = true;
  return ok;
}
const note = (t, text) => console.log(`${clock()}  ${t.name}: ${text}`);

/** Somebody at a browser of their own (their profile, so their key, lasts as long as it does). */
async function seat(t, name, base) {
  const browser = await chromium.launch({
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: 'chromium' }),
  });
  t.browsers.push(browser);
  const context = await browser.newContext({ viewport: { width: 640, height: 360 } });
  await context.addInitScript((n) => {
    try {
      if (!localStorage.getItem('tiletrigger.graphics')) localStorage.setItem('tiletrigger.graphics', 'low');
      localStorage.setItem('cs.name', n);
    } catch {
      // No storage (about:blank).
    }
  }, name);
  return { t, name, base, context, page: null };
}

/** Open an address at a seat, in a new tab. */
async function open(s, url) {
  const { t, name } = s;
  const page = (s.page = await s.context.newPage());
  const line = (text) => t.lines.push(`${clock()} ${name} ${text.slice(0, 260)}`);
  page.on('pageerror', (e) => t.errors.push(`${name}: ${e.message}`));
  page.on('console', (m) => ['warning', 'error'].includes(m.type()) && line(`${m.type()}: ${m.text()}${/Failed to load/.test(m.text()) ? ` ${m.location().url}` : ''}`));
  page.on('worker', (w) => w.on('console', (m) => ['warning', 'error'].includes(m.type()) && line(`match ${m.type()}: ${m.text()}`)));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: T(90_000) });
}

/** Look about now and then, as players do: idle for 90 s they are away, and nobody away takes a match over. */
const lookAbout = (page) =>
  page.evaluate(() => {
    window.__here = true;
    setInterval(() => window.__cs?.input && (window.__cs.input.yaw += (window.__turn = -(window.__turn ?? -0.1))), 3000);
  });

/** Host `game` at a seat and go online; the friends' address. */
async function hosting(s, game) {
  await open(s, `${s.base}/?offline=${game.map}&gamemode=${game.mode}&bots=${game.bots}&hub=${HUB}`);
  await s.page.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && !['waiting', 'countdown'].includes(window.__cs.phase()), null, { timeout: T(240_000) });
  await lookAbout(s.page);
  for (let i = 0; i < 3 && !(await codeOf(s.page)); i++) {
    await s.page.evaluate(() => document.getElementById('host-game').click());
    await until(() => codeOf(s.page), 30_000);
  }
  if (!(await codeOf(s.page))) throw new Error(`${s.name} got no join code`);
  note(s.t, `${s.name} hosts, code ${await codeOf(s.page)}`);
}
const codeOf = (page) => page.evaluate(() => /[A-Z0-9]{6}/.exec(document.querySelector('#host-info .host-code b')?.textContent ?? '')?.[0] ?? '').catch(() => '');
/** The invite link of the match a page hosts, at a friend's own address of the game. */
async function invite(page, base) {
  const link = new URL(await page.evaluate(() => document.querySelector('#host-info input').value));
  link.searchParams.set('hub', HUB);
  return `${base}/${link.search}`;
}

/** Until a friend's page is in the match behind `code` (in play or waiting for the next round) and drawn; throws when it was turned away. */
async function inMatch(s, code) {
  const got = await until(
    () =>
      s.page.evaluate((c) => {
        const status = document.getElementById('menu-status')?.textContent ?? '';
        if (/^(Disconnected:|Couldn't rejoin)/.test(status)) return `turned away: ${status}`;
        const cs = window.__cs;
        return cs?.local && cs.transport?.label === `code ${c}` && !['waiting', 'countdown'].includes(cs.phase()) && document.getElementById('loading-screen')?.hidden !== false && 'in';
      }, code),
    240_000,
  );
  if (got !== 'in') throw new Error(`${s.name} isn't in the match: ${got ?? (await words(s.page).then(show, () => 'no answer'))}`);
}
/** The same for a page just opened: from then on it looks about. */
async function arrived(s, code) {
  await inMatch(s, code);
  await lookAbout(s.page);
}
async function joins(s, link) {
  await open(s, link);
  await arrived(s, new URL(link).searchParams.get('join'));
  note(s.t, `${s.name} is in the match`);
}

/** What stands on a page's screen. */
const words = (page) =>
  page.evaluate(() => {
    const text = (id) => document.getElementById(id)?.textContent?.trim() ?? '';
    const shown = (id) => {
      const el = document.getElementById(id);
      return !!el && !el.hidden;
    };
    return { banner: text('banner'), mode: text('mode-label'), status: [...document.querySelectorAll('#mode-status .ms')].map((e) => e.textContent.trim()).join(' | '), message: text('message'), score: ['sb-left', 'sb-right'].map((id) => document.querySelector(`#${id} b`)?.textContent ?? ''), forts: document.querySelector('.fp-phase')?.textContent.trim() ?? '', hostLeft: shown('host-left') ? text('hl-title') : '' };
  });
/** Until what a page's screen says satisfies `ok`; what it says then, or at the end of the wait. */
async function says(s, ok, ms = 30_000) {
  await until(async () => ok(await words(s.page)), ms);
  return words(s.page);
}

async function picture(s, name) {
  const file = join(OUT, `${s.t.name}-${name}.png`);
  await s.page.screenshot({ path: file, timeout: T(180_000) }).then(
    () => note(s.t, `picture ${file}`),
    (e) => note(s.t, `no picture ${file}: ${e.message.split('\n')[0]}`),
  );
}

// ------------------------------------------------------------------------- the change of host

/** Whether the match a page hosts knows what this work put into the record (Match.leaver came with it). */
const knows = (page) => sim(page, (m) => typeof m.leaver === 'function');
/** The record `s` would take over with (null: not the successor, or none yet). */
const recordOf = (s) => s.page.evaluate(() => (window.__cs?.transport?.handoff?.standby ? (window.__cs.transport.handoff.checkpoint?.cp ?? null) : null)).catch(() => null);

/**
 * The host leaves by the menu and `heir`, whose record satisfies `says`, takes over: watched from the first ticks
 * (record). Returns the record it had; the mode's clock: what the old host `had`, what the next started with (`left`),
 * and the seconds that `passed` between the two; and `kept`: both pages know what the record holds (one that doesn't,
 * an older build: the mode starts as it did before, and the match goes on); `next`: the next host's does.
 */
async function changeOfHost(t, host, heir, game, says) {
  const cp = await until(async () => {
    const got = await recordOf(heir);
    return got && says(got) ? got : null;
  }, 180_000);
  if (!cp) throw new Error(`${heir.name} never had the record this case is about: ${show(await recordOf(heir)).slice(0, 1500)}`);
  note(t, `${heir.name} has the record; ${host.name} leaves`);
  const known = await knows(host.page);
  const watched = heir.page.evaluate(
    async ([src, arg]) => {
      const wait = () => new Promise((r) => setTimeout(r, 10));
      while (!window.__sim) await wait();
      for (;;) {
        try {
          return await window.__sim.eval(src, arg);
        } catch (e) {
          if (!/not started/.test(e.message)) throw e;
          await wait();
        }
      }
    },
    [`(m, me, a) => (${record})(m, me, a)`, told(game)],
  );
  watched.catch(() => {});
  const had = game.clock ? await sim(host.page, game.clock) : null;
  const hadAt = Date.now();
  const last = await recordOf(heir);
  await host.page.evaluate(() => document.getElementById('exitmatch').click());
  await host.page.evaluate(() => document.getElementById('leave-yes')?.click());
  const leftAt = Date.now();
  const late = new Promise((r) => setTimeout(r, T(90_000)).unref());
  if (!(await Promise.race([watched.then(() => true), late]))) throw new Error(`${heir.name} hosts nothing 90 s after ${host.name} left: ${show(await words(heir.page).catch(String))}`);
  const { from, at, clock: left, all } = await recorded(heir.page);
  note(t, `${heir.name}'s match runs ${((at - leftAt) / 1000).toFixed(1)} s after ${host.name} left (watched from tick ${from})`);
  sameEverybody(t, last ?? cp, all);
  const up = await until(
    () => heir.page.evaluate((id) => window.__cs?.transport?.label === 'local' && window.__cs.map === id && !!window.__cs.local && document.getElementById('loading-screen')?.hidden !== false, game.id).then(async (ok) => ok && codeOf(heir.page)),
    180_000,
  );
  if (!up) throw new Error(`${heir.name}'s page never came up as the host's: ${show(await words(heir.page).catch(String))}`);
  note(t, `${heir.name} hosts, code ${up}`);
  await host.context.browser().close();
  const next = await knows(heir.page);
  const kept = known && next;
  if (!kept) note(t, `the ${known ? "next host's" : "old host's"} build doesn't know the record's new fields: as before, and the match goes on`);
  return { cp: last ?? cp, kept, next, had, left, passed: (at - hadAt) / 1000 };
}
/** Whoever the record `cp` holds is in the next host's match, people and bots, with their kills and deaths, and nobody else (`all`: everybody in its first tick). */
function sameEverybody(t, cp, all) {
  const held = cp.players.map((p) => `${p.name} ${p.k} ${p.d}`).sort();
  const [gone, new_] = [held.filter((x) => !all.includes(x)), all.filter((x) => !held.includes(x))];
  check(t, `the ${held.length} of the record (name, kills, deaths) are the next host's: missing, and not in the record`, [gone, new_], [[], []]);
}
/** The mode's clock with the next host: no more than the old host had, and no less than that less the time gone by (a match still loading doesn't count it). */
function goesOn(t, what, { had, left, passed }) {
  const least = Math.max(0, Math.floor(had - passed) - 3);
  check(t, `${what}: ${had} s with the old host ${passed.toFixed(0)} s before, with the next`, left, (s) => s <= had && s >= least, `${least} to ${had}`);
}

/** After a change of host: the page went on by itself, with nothing wrong on it. */
async function sound(t, s) {
  const w = await words(s.page);
  check(t, `${s.name}'s page went on without a reload, and nothing says "The host left" any more`, [await s.page.evaluate(() => window.__here === true), w.hostLeft], [true, '']);
}

// ------------------------------------------------------------------------- Zombies

const ZOMBIES = {
  map: 'arena',
  id: 'phase0_arena',
  mode: 'core.zombies',
  bots: 4,
  look: (m) => {
    const z = m.zombies;
    const all = m.combatants();
    return { wave: z.wave, left: z.left, break: z.phase === 'break', up: names(all.filter((c) => c.alive)), down: names(all.filter((c) => !c.alive)), over: z.over };
  },
  clock: (m) => m.zombies.breakSeconds,
  /** `hold`: no more rise once so many are up; `beat`: this wave's fall as they rise. */
  keep: (m, r) => {
    still(m);
    const z = m.zombies;
    if (r.rose === undefined && z.alive.size) r.rose = m.tick;
    if (r.do.beat === z.wave && z.phase === 'wave') {
      z.nextSpawn = Math.min(z.nextSpawn, m.tick);
      for (const c of m.actors()) if (c.npc && c.alive) m.kill(c, null, 'core.knife');
    } else if (z.phase === 'wave' && z.alive.size >= (r.do.hold ?? 1)) z.nextSpawn = Infinity;
  },
};
/** Wave `wave` in play with `left` left; nobody down. */
const waveOf = (m, me, { wave, left }) => {
  const z = m.zombies;
  for (const c of m.actors()) if (c.npc) m.removeNpc(c.slot);
  z.alive.clear();
  Object.assign(z, { wave, best: wave, phase: 'wave', toSpawn: left, nextSpawn: m.tick });
};
/** `name` has three kills and falls, and before them a bot of their side (one that is down already, if there is one); the bot's name. */
const twoFall = (m, me, name) => {
  const c = who(m, name);
  const bot = m.combatants().filter((x) => x.kind === 'bot' && x.faction === c.faction).sort((a, b) => a.alive - b.alive)[0];
  c.kills = 3;
  fall(m, bot);
  fall(m, c);
  return nameOf(bot);
};
/** The lines about waves the match said. */
const waveLines = (r) => r.said.filter(([, e]) => e.e === 'msg' && /^(Wave|Overrun)/.test(e.text)).map(([, e]) => e.text);
const scoreOf = (m, me, name) => {
  const c = who(m, name);
  return c ? { person: c.kind === 'human' && !c.away, up: c.alive, kills: c.kills, deaths: c.deaths } : null;
};

/** A host and a friend in `game`; the host's match watched. */
async function pair(t, game) {
  const [host, ann] = [await seat(t, 'Hosty', HOST), await seat(t, 'Ann', FRIEND)];
  await hosting(host, game);
  await watching(host.page, game);
  await joins(ann, await invite(host.page, ann.base));
  return { host, ann };
}

/** An older build on one side: the waves start anew, and the match goes on. */
async function wavesAnew(t, ann) {
  await simUntil(ann.page, (m) => m.zombies.wave === 1, null, 60_000);
  await sleep(1000);
  const r = await recorded(ann.page);
  check(t, 'as before: the first break, then wave 1 with everybody up', [r.log[0][1].wave, r.log[0][1].break, r.log.at(-1)[1].wave, r.log.at(-1)[1].down], [0, true, 1, []]);
  check(t, "Ann's score", await sim(ann.page, scoreOf, 'Ann'), { person: true, up: true, kills: 3, deaths: 1 });
  check(t, "Ann's screen", (await says(ann, (w) => /wave 1/.test(w.mode))).mode, (text) => /^Zombies · wave 1 · \d+ left/.test(text), 'Zombies · wave 1 · … left');
  await sound(t, ann);
  await picture(ann, 'the-waves-anew');
}

/** Wave 3 with 6 left, Ann and a bot down: the host leaves in it. */
async function zombiesWave(t) {
  const { host, ann } = await pair(t, ZOMBIES);
  await ask(host.page, { hold: 2 });
  await sim(host.page, waveOf, { wave: 3, left: 6 });
  await simUntil(host.page, (m) => m.zombies.alive.size === 2, null, 20_000);
  const bot = await sim(host.page, twoFall, 'Ann');
  const { cp, kept } = await changeOfHost(t, host, ann, ZOMBIES, (cp) => cp.players.filter((p) => !p.alive).length === 2 && (!cp.zo || cp.zo[0] === 3));
  if (!kept) return wavesAnew(t, ann);
  check(t, 'the record: [wave, best, left, seconds of the break]', cp.zo, [3, 3, 6, 0]);
  const before = { wave: 3, left: 6, break: false, up: ['Hosty'], down: ['Ann', bot].sort(), over: false };
  const other = (await sim(ann.page, (m) => m.combatants().map(nameOf))).filter((n) => !['Hosty', 'Ann', bot].includes(n));
  before.up = ['Hosty', ...other].sort();
  await simUntil(ann.page, (m) => m.tick >= 12 * 60, null, 60_000);
  let r = await recorded(ann.page);
  check(t, `the next host's first tick (${r.from})`, r.log[0][1], before);
  check(t, `nothing of it changes in its first ${(r.tick / 60).toFixed(0)} s: nobody gets up, none of the wave is lost`, r.log.slice(1), []);
  check(t, 'the wave goes on: the first of those left rises, after so many seconds', r.rose / 60, (s) => s > 4.5 && s < 7, 'about 5');
  const w = await says(ann, (w) => w.banner !== '' && /left/.test(w.mode));
  check(t, "Ann's screen, down in the wave", [w.banner, w.mode], ['Down: back at the next wave', 'Zombies · wave 3 · 6 left']);
  await picture(ann, 'the-next-host-in-the-wave');
  await sound(t, ann);
  await ask(ann.page, { beat: 3 });
  await simUntil(ann.page, (m) => m.zombies.wave === 4, null, 90_000);
  await sleep(1000);
  r = await recorded(ann.page);
  check(t, 'the wave is beaten: what the match says from the takeover on', waveLines(r), ['Wave 3 cleared', 'Wave 4']);
  const [at4, was3] = [r.log.find(([, x]) => x.wave === 4)[1], r.log.filter(([, x]) => x.wave === 3).map(([, x]) => x.down)];
  check(t, 'nobody down got up before wave 4', was3.filter((d) => JSON.stringify(d) !== JSON.stringify(before.down)), []);
  check(t, 'and wave 4 brings everybody back', at4.down, []);
  check(t, "Ann's score", await sim(ann.page, scoreOf, 'Ann'), { person: true, up: true, kills: 3, deaths: 1 });
  await says(ann, (w) => w.banner === '');
  await picture(ann, 'the-next-wave');
}

/** The host leaves in the break after wave 3, Ann and a bot still down. */
async function zombiesBreak(t) {
  const { host, ann } = await pair(t, ZOMBIES);
  await ask(host.page, { hold: 2 });
  await sim(host.page, waveOf, { wave: 3, left: 2 });
  const bot = await sim(host.page, twoFall, 'Ann');
  await ask(host.page, { beat: 3 });
  await simUntil(host.page, (m) => m.zombies.phase === 'break', null, 30_000);
  // (The break takes 12 s: longer here, so the change of host falls in it however slow the pages are.)
  await sim(host.page, (m) => void (m.zombies.breakUntil = m.tick + 90 * 60));
  check(t, 'the last the old host said', waveLines(await recorded(host.page)).at(-1), 'Wave 3 cleared');
  const change = await changeOfHost(t, host, ann, ZOMBIES, (cp) => cp.players.filter((p) => !p.alive).length === 2 && (!cp.zo || cp.zo[3] > 12));
  if (!change.kept) return wavesAnew(t, ann);
  check(t, 'the record: [wave, best, left, seconds of the break]', change.cp.zo, (z) => z?.[0] === 3 && z[2] === 0 && z[3] > 0, '[3, 3, 0, its seconds]');
  let r = await recorded(ann.page);
  check(t, `the next host's first tick (${r.from})`, [r.log[0][1].wave, r.log[0][1].break, r.log[0][1].down], [3, true, ['Ann', bot].sort()]);
  goesOn(t, 'the break goes on', change);
  const w = await says(ann, (w) => w.banner !== '' && /wave 4 in/.test(w.mode));
  check(t, "Ann's screen, down in the break", [w.banner, w.mode.replace(/\d+s$/, '…s')], ['Down: back at the next wave', 'Zombies · wave 4 in …s']);
  await picture(ann, 'the-next-host-in-the-break');
  await sound(t, ann);
  await simUntil(ann.page, (m) => m.zombies.wave === 4, null, 120_000);
  await sleep(1000);
  r = await recorded(ann.page);
  check(t, 'what the match says from the takeover on (not "Wave 3 cleared" again)', waveLines(r), ['Wave 4']);
  check(t, 'nobody down got up before wave 4', r.log.filter(([, x]) => x.wave === 3).map(([, x]) => x.down).filter((d) => d.length !== 2), []);
  check(t, 'and wave 4 brings everybody back', r.log.find(([, x]) => x.wave === 4)[1].down, []);
  check(t, "Ann's score", await sim(ann.page, scoreOf, 'Ann'), { person: true, up: true, kills: 3, deaths: 1 });
}

// ------------------------------------------------------------------------- Breakthrough

const BREAKTHROUGH = {
  map: 'test_breakthrough',
  id: 'test_breakthrough',
  mode: 'core.breakthrough',
  bots: 8,
  look: (m) => {
    const b = m.mode;
    const ours = m.combatants().filter((c) => c.faction === b.attackers);
    return { round: b.round, sector: b.active, pool: b.pool, out: (b.fallen ?? []).map((s) => nameOf(m.slots[s])), up: names(ours.filter((c) => c.alive)), playing: b.outcome === 0 && b.restartAt === null };
  },
  clock: (m) => m.mode.timeLeft,
  keep: (m) => still(m),
};
/** Every objective of the sector in play is taken: it falls on the next tick. */
const takeSector = (m) => {
  const b = m.mode;
  for (const o of b.objectives) if (o.sector === b.active) Object.assign(o, { state: 3, progress: 1, action: null });
};
/** The pool spent, a bot of the attack and `name` (with three kills) fall, `first` first; a good three minutes on the clock. The bot's name. */
const fallOnEmpty = (m, me, { name, first }) => {
  const b = m.mode;
  const c = who(m, name);
  const bot = m.combatants().find((x) => x.kind === 'bot' && x.alive && x.faction === b.attackers);
  c.kills = 3;
  b.pool = 0;
  b.clockEnd = m.tick + 200 * 60;
  for (const x of first === name ? [c, bot] : [bot, c]) fall(m, x);
  return nameOf(bot);
};

async function breakthrough(t) {
  const { host, ann } = await pair(t, BREAKTHROUGH);
  check(t, 'the host and Ann attack', await sim(host.page, (m, me) => [me.faction, who(m, 'Ann').faction].map((f) => f === m.mode.attackers)), [true, true]);
  await sim(host.page, takeSector);
  await simUntil(host.page, (m) => m.mode.active === 1, null, 10_000);
  const bot = await sim(host.page, fallOnEmpty, { name: 'Ann' });
  const change = await changeOfHost(t, host, ann, BREAKTHROUGH, (cp) => cp.bt?.s === 1 && cp.bt.p === 0 && cp.players.filter((p) => !p.alive).length === 2);
  if (!change.kept) {
    // (An older build knows the round, the sector and the pool, not who is out: they come back, as before.)
    await simUntil(ann.page, (m) => m.tick >= 12 * 60, null, 60_000);
    const now = (await recorded(ann.page)).log.at(-1)[1];
    check(t, 'as before: the same round, sector and pool, and those who were out are back', { ...now, up: now.up.length }, { round: 1, sector: 1, pool: 0, out: [], up: 4, playing: true });
    goesOn(t, 'the clock goes on', change);
    await sound(t, ann);
    return picture(ann, 'the-next-host-as-before');
  }
  check(t, 'the record: who is out, the first to fall first', (change.cp.bt.fp ?? []).map((i) => change.cp.players[i].name), [bot, 'Ann']);
  await simUntil(ann.page, (m) => m.tick >= 12 * 60, null, 60_000);
  let r = await recorded(ann.page);
  const first = r.log[0][1];
  check(t, `the next host's first tick (${r.from})`, { ...first, up: first.up.length }, { round: 1, sector: 1, pool: 0, out: [bot, 'Ann'], up: 2, playing: true });
  check(t, `nothing of it changes in its first ${(r.tick / 60).toFixed(0)} s (a respawn takes ${await sim(ann.page, (m) => m.rules.respawnDelayTicks / 60)} s)`, r.log.slice(1), []);
  goesOn(t, 'the clock goes on', change);
  const w = await says(ann, (w) => w.banner !== '' && /Reinforcements/.test(w.status));
  check(t, "Ann's screen, out", [w.banner, /The guns/.test(w.status), /Reinforcements 0/.test(w.status)], ['Out of reinforcements', true, true]);
  await picture(ann, 'the-next-host-two-out');
  await sound(t, ann);
  const gain = await sim(ann.page, (m) => Math.ceil(m.mode.perAttacker / 2) * m.mode.attackerCount());
  await sim(ann.page, takeSector);
  await simUntil(ann.page, (m) => m.mode.active === 2 && who(m, 'Ann').alive, null, 30_000);
  await sleep(6000);
  r = await recorded(ann.page);
  const now = r.log.at(-1)[1];
  check(t, `the sector falls (${gain} reinforcements): both come back, one reinforcement each`, { ...now, up: now.up.length }, { round: 1, sector: 2, pool: gain - 2, out: [], up: 4, playing: true });
  check(t, "Ann's score", await sim(ann.page, scoreOf, 'Ann'), { person: true, up: true, kills: 3, deaths: 1 });
  const w2 = await says(ann, (w) => w.banner === '' && /The fort/.test(w.status));
  check(t, "Ann's screen, back", [w2.banner, /The fort/.test(w2.status), new RegExp(`Reinforcements ${gain - 2}\\b`).test(w2.status)], ['', true, true]);
  await picture(ann, 'the-next-sector');
}

// ------------------------------------------------------------------------- nobody gets a life by coming back

const ELIM = {
  map: 'arena',
  id: 'phase0_arena',
  mode: 'core.elim',
  bots: 6,
  look: (m) => {
    const e = m.mode;
    const all = m.combatants();
    return { round: e.round, break: e.restartAt !== null, up: names(all.filter((c) => c.alive)), down: names(all.filter((c) => !c.alive)), won: [...e.teamScores().values()] };
  },
  /** The round's clock stands; `beat`: this round's enemies of `side` fall. */
  keep: (m, r) => {
    still(m);
    const e = m.mode;
    if (e.restartAt !== null) return;
    e.roundStart = m.tick;
    if (r.do.beat === e.round) for (const c of m.combatants()) if (c.faction !== r.do.side) fall(m, c);
  },
};

const isIn = (m, me, name) => !!who(m, name) && who(m, name).kind === 'human' && !who(m, name).away;
const press = (s) => s.page.evaluate(() => document.getElementById('pause-spectate').click());
/** Spectate: out of the match, a bot in the place. */
async function watches(s, host) {
  await press(s);
  const ok = (await until(() => s.page.evaluate(() => window.__cs.spec().spectator), 30_000)) && (await until(async () => !(await sim(host.page, isIn, s.name)), 30_000));
  if (!ok) throw new Error(`${s.name} pressed Spectate and still plays`);
}
/** Join game. */
async function joinsAgain(s, host) {
  await press(s);
  const ok = (await until(() => s.page.evaluate(() => !window.__cs.spec().spectator), 30_000)) && (await simUntil(host.page, isIn, s.name, 30_000));
  if (!ok) throw new Error(`${s.name} pressed Join game and isn't in`);
}
/** The page reloaded: back by the code in its address, in the same browser. */
async function reloads(s, host) {
  const code = new URL(s.page.url()).searchParams.get('join') ?? (await s.page.evaluate(() => window.__cs.transport.label.slice(5)));
  await s.page.reload({ waitUntil: 'domcontentloaded', timeout: T(90_000) });
  await arrived(s, code);
  if (!(await simUntil(host.page, isIn, s.name, 60_000))) throw new Error(`${s.name} reloaded and isn't back in`);
}
const tickOf = (s) => sim(s.page, (m) => m.tick);

/** As many stand as at tick `since`: nobody has a life more or less for what happened since. */
function asMany(t, r, since, how) {
  const before = r.log.filter(([tick]) => tick <= since).at(-1)[1].up;
  const now = r.log.at(-1)[1].up;
  check(t, `${how}: as many stand as before (${before.join(', ')}; now ${now.join(', ')})`, now.length, before.length);
}
/** `s` still waits, `how` having happened since tick `since`: never up, the score they had, and the words on their screen (one of `banner`). */
async function waits(t, host, s, how, since, score, ...banner) {
  await sleep(6000);
  const r = await recorded(host.page);
  asMany(t, r, since, how);
  const up = r.log.filter(([tick, x]) => tick > since && x.up.includes(s.name)).map(([tick]) => tick);
  check(t, `${how}: ${s.name} never stood in the ${((r.tick - since) / 60).toFixed(0)} s since`, up, []);
  check(t, `${how}: ${s.name}'s place and score`, await sim(host.page, scoreOf, s.name), { ...score, up: false });
  check(t, `${how}: ${s.name}'s screen`, (await says(s, (w) => banner.includes(w.banner))).banner, (b) => banner.includes(b), banner.map((b) => `"${b}"`).join(' or '));
}
/** Standing, with a bot of the side down (if it has one): Spectate, then Join game. */
async function standingAgain(t, host, ann) {
  const bot = await sim(host.page, (m) => {
    const b = m.combatants().find((c) => c.kind === 'bot' && c.faction === who(m, 'Ann').faction);
    fall(m, b);
    return b ? nameOf(b) : null;
  });
  await sleep(300);
  const since = await tickOf(host);
  await watches(ann, host);
  await joinsAgain(ann, host);
  await sleep(6000);
  asMany(t, await recorded(host.page), since, `Ann standing, ${bot ?? 'nobody'} down: Spectate, then Join game`);
}
/** The three ways out and back in while down: Spectate and Join game, a reload, a reload while watching. */
async function comingBack(t, host, ann, score, banner, after = async () => {}) {
  const line = [banner].flat();
  await sleep(300);
  let since = await tickOf(host);
  await watches(ann, host);
  await joinsAgain(ann, host);
  await waits(t, host, ann, 'Spectate, then Join game', since, score, ...line);
  await after('Spectate, then Join game');
  await picture(ann, 'joined-again');
  since = await tickOf(host);
  await reloads(ann, host);
  await waits(t, host, ann, 'the page reloaded while down', since, score, ...line);
  await after('the page reloaded while down');
  since = await tickOf(host);
  await watches(ann, host);
  await reloads(ann, host);
  await waits(t, host, ann, 'the page reloaded while watching', since, score, ...line);
  await after('the page reloaded while watching');
}
/** Bo, who was never in this match, joins now. */
async function newcomer(t, host, name = 'Bo') {
  const s = await seat(t, name, FRIEND);
  await joins(s, await invite(host.page, s.base));
  if (!(await simUntil(host.page, isIn, name, 30_000))) throw new Error(`${name} joined and isn't in`);
  await sleep(1500);
  return s;
}

async function lifeZombies(t) {
  const { host, ann } = await pair(t, ZOMBIES);
  await ask(host.page, { hold: 2 });
  await sim(host.page, waveOf, { wave: 3, left: 6 });
  await sim(host.page, twoFall, 'Ann');
  const score = { person: true, up: false, kills: 3, deaths: 1 };
  await comingBack(t, host, ann, score, 'Down: back at the next wave');
  const bo = await newcomer(t, host);
  const down = (await recorded(host.page)).log.filter(([, x]) => x.down.includes('Bo')).length;
  check(t, 'somebody new joins in the wave: plays at once', [await sim(host.page, scoreOf, 'Bo'), down], [{ person: true, up: true, kills: 0, deaths: 0 }, 0]);
  check(t, "Bo's screen", (await says(bo, (w) => w.banner === '')).banner, '');
  await picture(bo, 'somebody-new-plays');
  await ask(host.page, { beat: 3 });
  await simUntil(host.page, (m) => m.zombies.wave === 4, null, 90_000);
  await sleep(1000);
  check(t, 'wave 4 brings Ann back, with their score', await sim(host.page, scoreOf, 'Ann'), { ...score, up: true });
  check(t, "Ann's screen, back", (await says(ann, (w) => w.banner === '')).banner, '');
  await standingAgain(t, host, ann);
}

async function lifeElim(t) {
  const { host, ann } = await pair(t, ELIM);
  await sim(host.page, twoFall, 'Ann');
  const score = { person: true, up: false, kills: 3, deaths: 1 };
  // (Joined again they have had no body yet, so their page takes them for somebody who came in during the round: true either way.)
  await comingBack(t, host, ann, score, ['Out until the next round', 'You join at the next round']);
  const since = await tickOf(host);
  const bo = await newcomer(t, host);
  await waits(t, host, bo, 'somebody new joins where a bot is out', since, { person: true, up: false, kills: 0, deaths: 0 }, 'You join at the next round');
  await picture(bo, 'somebody-new-waits');
  await ask(host.page, { beat: 1, side: await sim(host.page, (m, me) => me.faction) });
  await simUntil(host.page, (m) => m.mode.round === 2, null, 60_000);
  await sleep(1000);
  const r = await recorded(host.page);
  check(t, 'the next round: everybody is back', r.log.find(([, x]) => x.round === 2)[1].down, []);
  check(t, 'Ann, with their score, and Bo', [await sim(host.page, scoreOf, 'Ann'), await sim(host.page, scoreOf, 'Bo')], [{ ...score, up: true }, { person: true, up: true, kills: 0, deaths: 0 }]);
  check(t, "Bo's screen, in play", (await says(bo, (w) => w.banner === '')).banner, '');
  await standingAgain(t, host, ann);
}

async function lifeBreakthrough(t) {
  const { host, ann } = await pair(t, BREAKTHROUGH);
  const poolIs = () => sim(host.page, (m) => m.mode.pool);
  // While there are reinforcements: joining again is a death's worth, one paid for already is theirs.
  await sim(host.page, (m) => {
    m.mode.pool = 10;
    m.mode.clockEnd = m.tick + 3600 * 60;
    who(m, 'Ann').kills = 3;
  });
  await watches(ann, host);
  const at = await tickOf(host);
  await joinsAgain(ann, host);
  await simUntil(host.page, (m) => who(m, 'Ann').alive, null, 30_000);
  const r = await recorded(host.page);
  const wait = (r.log.find(([tick, x]) => tick > at && x.up.includes('Ann'))[0] - at) / 60;
  check(t, 'Spectate, then Join game, standing, a pool of 10: one reinforcement', await poolIs(), 9);
  check(t, 'and back after the respawn delay (4 s), in seconds', wait, (s) => s >= 4 && s < 10, '4 or a little more');
  // (A minute's respawn, so it still runs while the pages do their part.)
  const delay = await sim(host.page, (m) => {
    const was = m.rules.respawnDelayTicks;
    m.rules.respawnDelayTicks = 60 * 60;
    fall(m, who(m, 'Ann'));
    return was;
  });
  await sleep(500);
  check(t, 'Ann falls: the pool pays', await poolIs(), 8);
  await watches(ann, host);
  await sleep(500);
  check(t, 'Spectate: a bot comes for the place at once, on the respawn already paid for', await sim(host.page, (m) => [m.mode.pool, m.combatants().filter((c) => c.faction === m.mode.attackers && c.alive).length]), [8, 4]);
  await joinsAgain(ann, host);
  await sleep(500);
  check(t, 'so Join game costs one, and Ann waits', [await poolIs(), await sim(host.page, scoreOf, 'Ann')], [7, { person: true, up: false, kills: 3, deaths: 1 }]);
  await sim(host.page, (m, me, was) => {
    m.rules.respawnDelayTicks = was;
    for (const c of m.combatants()) if (!c.alive && c.respawnTick < Infinity) c.respawnTick = m.tick;
  }, delay);
  await simUntil(host.page, (m) => who(m, 'Ann').alive, null, 30_000);
  // On an empty pool: Ann first, then a bot; coming back is behind the bot.
  const bot = await sim(host.page, fallOnEmpty, { name: 'Ann', first: 'Ann' });
  await sim(host.page, (m) => void (m.mode.clockEnd = m.tick + 3600 * 60));
  const out = () => sim(host.page, (m) => m.mode.fallen.map((s) => nameOf(m.slots[s])));
  check(t, 'on the empty pool, the first to fall first', await out(), ['Ann', bot]);
  const score = await sim(host.page, scoreOf, 'Ann');
  // (Ann's page can't know whether this wait is paid: since BT-WAIT-LINE it says so, before that it said the pool was out.)
  await comingBack(t, host, ann, score, ['Waiting to come back', 'Out of reinforcements'], async (how) => {
    // (The bot that fell after Ann, or the one that came for the place: one of the two made room.)
    const now = await out();
    check(t, `${how}: Ann is out behind the other one, and the pool pays nothing (out: ${now.join(', ')})`, [now.length, now.at(-1), await poolIs()], [2, 'Ann', 0]);
  });
  const bo = await newcomer(t, host);
  const [is, order] = [await sim(host.page, scoreOf, 'Bo'), await out()];
  check(t, `somebody new joins the attack: plays (a standing bot made room), or is out behind the last (out: ${order.join(', ')})`, is, (x) => x.person && x.kills === 0 && (x.up ? !order.includes('Bo') : order.at(-1) === 'Bo'), 'one of the two');
  check(t, "Bo's screen", (await says(bo, (w) => (w.banner === '') === is.up)).banner, is.up ? '' : 'Out of reinforcements');
  await picture(bo, 'somebody-new');
  const [gain, n] = [await sim(host.page, (m) => Math.ceil(m.mode.perAttacker / 2) * m.mode.attackerCount()), order.length];
  await sim(host.page, takeSector);
  await simUntil(host.page, (m) => m.mode.active === 1 && who(m, 'Ann').alive, null, 30_000);
  check(t, `the sector falls (${gain} reinforcements): the ${n} who were out are back, one each`, [await poolIs(), await out()], [gain - n, []]);
  check(t, "Ann's score", await sim(host.page, scoreOf, 'Ann'), { ...score, up: true });
  await sim(host.page, (m) => void (m.mode.pool = 0));
  await standingAgain(t, host, ann);
}

/** The wave in play is beaten and the next one has begun: everybody is back in it. */
async function nextWave(t, host, ...friends) {
  await ask(host.page, { beat: 3 });
  await simUntil(host.page, (m) => m.zombies.wave === 4, null, 90_000);
  await sleep(1000);
  check(t, 'wave 4: who is still down', (await recorded(host.page)).log.find(([, x]) => x.wave === 4)[1].down, []);
  for (const [s, score] of friends) {
    check(t, `wave 4: ${s.name}'s place and score`, await sim(host.page, scoreOf, s.name), { ...score, up: true });
    check(t, `wave 4: ${s.name}'s screen`, (await says(s, (w) => w.banner === '')).banner, '');
  }
}

/** Ann stands, one of the two bots is down: Spectate, then Join game, three times. Then Ann watches, every bot falls, the one in Ann's place too, and Ann joins again. */
async function lifeStanding(t) {
  const { host, ann } = await pair(t, ZOMBIES);
  await ask(host.page, { hold: 2 });
  await sim(host.page, waveOf, { wave: 3, left: 6 });
  const bot = await sim(host.page, (m) => {
    who(m, 'Ann').kills = 3;
    const b = m.combatants().find((c) => c.kind === 'bot');
    fall(m, b);
    return nameOf(b);
  });
  const score = { person: true, up: true, kills: 3, deaths: 0 };
  await sleep(300);
  let since = await tickOf(host);
  for (const time of ['once', 'twice', 'three times']) {
    await watches(ann, host);
    await joinsAgain(ann, host);
    await sleep(3000);
    asMany(t, await recorded(host.page), since, `Ann standing, ${bot} down: Spectate, then Join game, ${time}`);
    check(t, `Ann's place and score, ${time}`, await sim(host.page, scoreOf, 'Ann'), score);
  }
  const { log } = await recorded(host.page);
  check(t, 'the most who stood at any moment of it', Math.max(...log.filter(([tick]) => tick > since).map(([, x]) => x.up.length)), 3);
  check(t, "Ann's screen, in play", (await says(ann, (w) => w.banner === '')).banner, '');
  await picture(ann, 'three-times-again');
  await watches(ann, host);
  const up = await sim(host.page, (m) => {
    for (const c of m.combatants()) if (c.kind === 'bot') fall(m, c);
    return names(m.combatants().filter((c) => c.alive));
  });
  check(t, 'Ann watches and every bot falls: who stands', up, ['Hosty']);
  await sleep(300);
  since = await tickOf(host);
  await joinsAgain(ann, host);
  await waits(t, host, ann, "left standing, the bot in Ann's place has fallen: Join game", since, { ...score, up: false }, 'Down: back at the next wave');
  await picture(ann, 'the-life-is-lost');
  await nextWave(t, host, [ann, score]);
}

/** Ann falls, watches and closes the page; the host leaves and Bo takes over; Ann comes back by Bo's code. */
async function lifeHandover(t) {
  const { host, ann } = await pair(t, ZOMBIES);
  const bo = await newcomer(t, host);
  await ask(host.page, { hold: 2 });
  await sim(host.page, waveOf, { wave: 3, left: 6 });
  await sim(host.page, twoFall, 'Ann');
  const score = { person: true, up: false, kills: 3, deaths: 1 };
  check(t, 'Ann has fallen', await sim(host.page, scoreOf, 'Ann'), score);
  await watches(ann, host);
  await ann.page.close();
  note(t, 'Ann watched and closed the page');
  await changeOfHost(t, host, bo, ZOMBIES, (cp) => (!cp.zo || cp.zo[0] === 3) && !cp.players.some((p) => p.name === 'Ann') && (!cp.zo || (cp.lf ?? []).some((l) => l.k === 3 && l.d === 1)));
  check(t, "Bo's match goes on: the wave, as many left", await sim(bo.page, (m) => [m.zombies.wave, m.zombies.left]), [3, 6]);
  await sound(t, bo);
  const since = await tickOf(bo);
  await joins(ann, await invite(bo.page, ann.base));
  if (!(await simUntil(bo.page, isIn, 'Ann', 30_000))) throw new Error("Ann came back and isn't in");
  await waits(t, bo, ann, "back by the new host's code", since, score, 'Down: back at the next wave');
  await picture(ann, 'back-with-the-next-host');
  await ask(bo.page, { beat: 3 });
  await simUntil(bo.page, (m) => m.zombies.wave === 4, null, 90_000);
  await sleep(1000);
  check(t, 'wave 4 brings Ann back, with their score', await sim(bo.page, scoreOf, 'Ann'), { ...score, up: true });
  check(t, "Ann's screen, back", (await says(ann, (w) => w.banner === '')).banner, '');
}

/**
 * Ann, then Cleo leave the wave standing, with no score, and close the page; a bot has each one's place. One bot stands
 * and one is down as the host leaves and Bo takes over: whoever is back first has the place of the one that stands, the
 * other waits for the next wave.
 */
async function lifeLeft(t) {
  const { host, ann } = await pair(t, ZOMBIES);
  await ask(host.page, { hold: 2 });
  await sim(host.page, waveOf, { wave: 3, left: 6 });
  const cleo = await seat(t, 'Cleo', FRIEND);
  for (const s of [ann, cleo]) {
    if (s === cleo) await joins(cleo, await invite(host.page, cleo.base));
    if (!(await simUntil(host.page, isIn, s.name, 30_000))) throw new Error(`${s.name} isn't in`);
    await sleep(1000);
    await watches(s, host);
    await s.page.close();
    note(t, `${s.name} watched, standing, and closed the page`);
  }
  const bo = await newcomer(t, host);
  const [stands, ...down] = await sim(host.page, (m) => {
    const bots = m.combatants().filter((c) => c.kind === 'bot');
    for (const c of bots.slice(1)) fall(m, c);
    return bots.map(nameOf);
  });
  const { cp } = await changeOfHost(t, host, bo, ZOMBIES, (cp) => cp.zo?.[0] === 3 && cp.players.filter((p) => !p.alive).length === 1);
  check(t, 'the record names the two who left standing, with no score and no wait', (cp.lf ?? []).map(({ key, team, ...had }) => had), [{}, {}]);
  const first = (await recorded(bo.page)).log[0][1];
  check(t, "the next host's first tick: who stands, who is down", [first.up, first.down], [['Bo', 'Hosty', stands].sort(), down]);
  const score = { person: true, up: true, kills: 0, deaths: 0 };
  let since = await tickOf(bo);
  await joins(ann, await invite(bo.page, ann.base));
  if (!(await simUntil(bo.page, isIn, 'Ann', 30_000))) throw new Error("Ann came back and isn't in");
  await sleep(3000);
  asMany(t, await recorded(bo.page), since, `Ann back by the new host's code, ${stands} standing`);
  check(t, 'Ann has the place of the one that stood', [await sim(bo.page, scoreOf, 'Ann'), await sim(bo.page, scoreOf, stands)], [score, null]);
  check(t, "Ann's screen, in play", (await says(ann, (w) => w.banner === '')).banner, '');
  await picture(ann, 'back-in-the-place-that-stands');
  since = await tickOf(bo);
  await joins(cleo, await invite(bo.page, cleo.base));
  if (!(await simUntil(bo.page, isIn, 'Cleo', 30_000))) throw new Error("Cleo came back and isn't in");
  await waits(t, bo, cleo, "back by the new host's code, no bot standing", since, { ...score, up: false }, 'Down: back at the next wave');
  await picture(cleo, 'back-with-nobody-to-make-room');
  await nextWave(t, bo, [ann, score], [cleo, score]);
}

/** The friend who is down isn't the one who takes over: their page follows the next host by itself. */
async function lifeFollow(t) {
  const { host, ann } = await pair(t, ZOMBIES);
  const bo = await newcomer(t, host);
  const heir = await until(async () => ((await recordOf(ann)) ? ann : (await recordOf(bo)) ? bo : null), 120_000);
  if (!heir) throw new Error('nobody was named to take over');
  const other = heir === ann ? bo : ann;
  await ask(host.page, { hold: 2 });
  await sim(host.page, waveOf, { wave: 3, left: 6 });
  await sim(host.page, twoFall, other.name);
  const score = { person: true, up: false, kills: 3, deaths: 1 };
  const change = await changeOfHost(t, host, heir, ZOMBIES, (cp) => (!cp.zo || cp.zo[0] === 3) && cp.players.filter((p) => !p.alive).length === 2);
  await inMatch(other, await codeOf(heir.page));
  note(t, `${other.name} followed ${heir.name}`);
  await sound(t, other);
  if (!change.kept) return;
  await waits(t, heir, other, 'followed by itself', (await recorded(heir.page)).from, score, 'Down: back at the next wave');
  await picture(other, 'followed-the-next-host');
  await ask(heir.page, { beat: 3 });
  await simUntil(heir.page, (m) => m.zombies.wave === 4, null, 90_000);
  await sleep(1000);
  check(t, `wave 4 brings ${other.name} back, with their score`, await sim(heir.page, scoreOf, other.name), { ...score, up: true });
  check(t, `${other.name}'s screen, back`, (await says(other, (w) => w.banner === '')).banner, '');
}

// ------------------------------------------------------------------------- Breakthrough without bots: nobody left on the attack

const EMPTY = {
  ...BREAKTHROUGH,
  // (One player or bot in all is the fewest an address can ask for, 0 is the map's own number: three people, no bots.
  // It asks for sides of 1 and 0 with it: sides of two here, so that friends find room on both; of three with a fourth.)
  bots: 1,
  keep: (m, r) => {
    still(m);
    m.rules.teamSizes = m.combatants().length > 3 ? [3, 3] : [2, 2];
    // (The tick the attack was lost, by the match itself.)
    const b = m.mode;
    if (r.lost === undefined && (b.outcome !== 0 || b.restartAt !== null || m.phase !== 'playing')) r.lost = m.tick;
  },
};
const SIDES = (m) => {
  const on = (side) => names(m.combatants().filter((c) => c.faction === side));
  return { round: m.mode.round, attack: on(m.mode.attackers), defence: on(m.mode.defenders), pool: m.mode.pool };
};

/**
 * No bots: Ann alone attacks, Hosty and Bo defend (and Cleo: `four`). One reinforcement is left; Ann falls and it pays,
 * with a respawn of 20 s, so what follows falls into it. (One round, as the mode is played: the attack lost is the match's
 * end.)
 */
async function loneAttack(t, four = false) {
  const { host, ann } = await pair(t, EMPTY);
  const bo = await newcomer(t, host);
  const cleo = four ? await newcomer(t, host, 'Cleo') : null;
  await sim(host.page, (m) => {
    const b = m.mode;
    // (Wherever joining put them. Straight onto the side: a switch as players ask for it is called off when it would leave
    // one against three without a bot to even it out.)
    for (const [name, side] of [['Hosty', b.defenders], ['Ann', b.attackers], ['Bo', b.defenders], ['Cleo', b.defenders]]) {
      const c = who(m, name);
      if (!c || c.faction === side) continue;
      m.joinTeam(c, side);
      m.spawn(c);
    }
  });
  // (Both sides have somebody now: the warm-up is over.)
  if (!(await simUntil(host.page, (m) => m.mode.begun && m.mode.manned(m.mode.attackers) && m.mode.manned(m.mode.defenders), null, 20_000))) throw new Error('the round never began');
  const was = await sim(host.page, (m) => {
    const b = m.mode;
    b.pool = 1;
    b.clockEnd = m.tick + 900 * 60;
    who(m, 'Ann').kills = 3;
    const delay = m.rules.respawnDelayTicks;
    m.rules.respawnDelayTicks = 20 * 60;
    delete m.__rec.lost;
    return delay;
  });
  check(t, 'Ann alone attacks, one reinforcement left', await sim(host.page, SIDES), { round: 1, attack: ['Ann'], defence: ['Bo', ...(four ? ['Cleo'] : []), 'Hosty'], pool: 1 });
  await sim(host.page, (m) => fall(m, who(m, 'Ann')));
  await until(async () => (await sim(host.page, (m) => m.mode.pool)) === 0, 5000);
  check(t, 'Ann falls: the last reinforcement pays for the way back', await sim(host.page, (m) => [m.mode.pool, who(m, 'Ann').respawnTick < Infinity, m.mode.outcome]), [0, true, 0]);
  await sim(host.page, (m, me, ticks) => void (m.rules.respawnDelayTicks = ticks), was);
  return { host, ann, bo, cleo };
}
/** Seconds since the host noticed that Ann's link is gone: as somebody who watched (`due`), or whose place is held. */
const goneFor = (m) => {
  const left = [...m.leavers.values()].find((s) => s.due);
  const held = who(m, 'Ann')?.away;
  return left ? (m.tick - left.gone) / 60 : held ? (m.tick - held.since) / 60 : null;
};
/** Ann's page is closed; `seconds` after the host noticed, the host leaves and Bo takes over. What is left of Ann's minute then. */
async function leavesAfter(t, { host, ann, bo }, seconds, says) {
  await ann.page.close();
  if ((await simUntil(host.page, goneFor, null, 90_000)) === null) throw new Error("the host never noticed that Ann's link is gone");
  note(t, 'Ann has closed the page, and the host knows');
  await simUntil(host.page, (m, me, [src, s]) => new Function('m', 'who', `return (${src})(m)`)(m, who) >= s, [String(goneFor), seconds], (seconds + 60) * 1000);
  const change = await changeOfHost(t, host, bo, EMPTY, (cp) => cp.bt?.p === 0 && says(cp));
  return change;
}
const paidAnn = (cp) => (cp.lf ?? []).find((l) => l.due);

/** Ann watches (the respawn stays paid for) and closes the page; nobody comes back: the ten seconds follow the minute that began with the old host. */
async function emptyWatched(t) {
  const all = await loneAttack(t);
  await watches(all.ann, all.host);
  check(t, 'Ann watches: nobody on the attack, the round goes on', await sim(all.host.page, SIDES), { round: 1, attack: [], defence: ['Bo', 'Hosty'], pool: 0 });
  const { cp, passed } = await leavesAfter(t, all, 28, (cp) => paidAnn(cp)?.g >= 26);
  const { bo } = all;
  check(t, "the record: Ann's way back is paid for, and how long they have been gone", paidAnn(cp), (l) => l?.k === 3 && l.d === 1 && l.g >= 26 && l.g < 45, 'k 3, d 1, g from 26');
  const r0 = await recorded(bo.page);
  check(t, `the next host's first tick (${r0.from})`, r0.log[0][1], { round: 1, sector: 0, pool: 0, out: [], up: [], playing: true });
  const r = await until(async () => {
    const x = await recorded(bo.page);
    return x.lost !== undefined && x;
  }, 150_000);
  if (!r) throw new Error('150 s after the change the attack is not lost');
  const after = (r.lost - r.from) / 60;
  // (The record is a little older than the change: its own age counts too.)
  const [least, most] = [70 - cp.lf.find((l) => l.due).g - Math.ceil(passed) - 6, 70 - cp.lf.find((l) => l.due).g + 1];
  check(t, `the attack is lost so many seconds after the change (Ann gone for ${paidAnn(cp).g} s in the record, ${passed.toFixed(1)} s between the hosts): 60 since they left, then ten`, after, (s) => s >= least && s <= most, `${least} to ${most}`);
  check(t, 'nobody stood on the attack, and nothing was paid again', r.log.filter(([, x]) => x.up.length || x.pool !== 0), []);
  await sleep(1500);
  await picture(bo, 'the-attack-is-lost');
}

/** The same, and Ann comes back to the next host in time: the way back paid for, once; standing then, Spectate and Join game end it. */
async function emptyBack(t) {
  const all = await loneAttack(t);
  await watches(all.ann, all.host);
  const { cp } = await leavesAfter(t, all, 4, (cp) => !!paidAnn(cp));
  const { ann, bo } = all;
  check(t, "the record: Ann's way back is paid for", paidAnn(cp), (l) => l?.k === 3 && l.d === 1, 'k 3, d 1');
  await joins(ann, await invite(bo.page, ann.base));
  if (!(await simUntil(bo.page, isIn, 'Ann', 30_000))) throw new Error("Ann came back and isn't in");
  await simUntil(bo.page, (m) => who(m, 'Ann')?.alive, null, 60_000);
  let r = await recorded(bo.page);
  check(t, 'Ann is back and stands, nothing paid again, their score', [await sim(bo.page, scoreOf, 'Ann'), r.log.at(-1)[1].pool, Math.min(...r.log.map(([, x]) => x.pool))], [{ person: true, up: true, kills: 3, deaths: 1 }, 0, 0]);
  check(t, 'the round goes on', [r.lost ?? null, r.log.at(-1)[1].playing], [null, true]);
  check(t, "Ann's screen, back", (await says(ann, (w) => w.banner === '')).banner, '');
  await picture(ann, 'back-with-the-next-host');
  await sleep(12_000);
  r = await recorded(bo.page);
  check(t, 'and still 12 s later: the ten seconds are off', r.lost ?? null, null);
  // Standing, on the empty pool: whoever gives up the place has no other life.
  const since = await tickOf(bo);
  await press(ann);
  await until(() => ann.page.evaluate(() => window.__cs.spec().spectator), 30_000);
  await press(ann);
  r = await until(async () => {
    const x = await recorded(bo.page);
    return x.lost !== undefined && x;
  }, 40_000);
  check(t, 'Spectate, then Join game, standing on an empty pool: the attack is lost, so many seconds later', r ? (r.lost - since) / 60 : null, (s) => s !== null && s < 14, 'under 14');
  check(t, 'and Ann never stood again', (r ?? (await recorded(bo.page))).log.filter(([tick, x]) => tick > since + 60 && x.up.length), (l) => l.length === 0, '[]');
}

/** Whether the match a page hosts says in the record how long a place is still kept (and so reads it there, too). */
const tellsHold = (page) => sim(page, (m) => /\bhold:/.test(String(m.checkpointPlayers)));

/**
 * Ann's link breaks while they wait for the way back (no Spectate): the place is held for sixty seconds in all, whoever
 * hosts; then the ten seconds. (With an older build on either side the next host doesn't know: two minutes from the change.)
 */
async function emptyHeld(t) {
  const all = await loneAttack(t);
  const said = await tellsHold(all.host.page);
  const { cp, passed } = await leavesAfter(t, all, 28, (cp) => cp.players.some((p) => p.name === 'Ann' && (p.hold === undefined || p.hold <= 34)));
  const { bo } = all;
  const both = said && (await tellsHold(bo.page));
  if (!both) note(t, `the ${said ? "next host's" : "old host's"} build doesn't know how long a place is still kept: two minutes from the change, as before`);
  const { k, d, hold } = cp.players.find((p) => p.name === 'Ann');
  if (both) check(t, 'the record: Ann has a place in it, and how long it is still kept', { k, d, hold }, (p) => p.k === 3 && p.d === 1 && p.hold > 10 && p.hold <= 34, 'k 3, d 1, hold up to 34');
  else check(t, 'the record: Ann has a place in it, and nothing says how long it is still kept', { k, d, hold: hold ?? null }, { k: 3, d: 1, hold: null });
  const r0 = await recorded(bo.page);
  check(t, `the next host's first tick (${r0.from}): Ann's place is there, nothing paid again`, [r0.log[0][1].pool, r0.log[0][1].playing, await sim(bo.page, SIDES)], [0, true, { round: 1, attack: ['Ann'], defence: ['Bo', 'Hosty'], pool: 0 }]);
  const r = await until(async () => {
    const x = await recorded(bo.page);
    return x.lost !== undefined && x;
  }, 200_000);
  if (!r) throw new Error('200 s after the change the attack is not lost');
  // (The record is a little older than the change: its own age counts too.)
  const [least, most] = both ? [10 + hold - Math.ceil(passed) - 6, 10 + hold + 1] : [129, 132];
  const kept = both ? `${hold} s of Ann's sixty left in the record, ${passed.toFixed(1)} s between the hosts` : 'two minutes for every place in the record';
  check(t, `the attack is lost so many seconds after the change (${kept}): those, then ten`, (r.lost - r.from) / 60, (s) => s >= least && s <= most, `${least} to ${most}`);
  check(t, 'the pool stayed at 0', r.log.filter(([, x]) => x.pool !== 0), []);
}

/**
 * Two changes of host while Ann is gone: Cleo defends too; the next host leaves as soon as whoever is left of the two has
 * a record of their match, and they take over. Ann's place is kept sixty seconds in all from the moment the first host
 * knew that the link was gone (with older builds: two minutes from the change they are in).
 */
async function twoChanges(t) {
  const { host, ann, bo, cleo } = await loneAttack(t, true);
  await ann.page.close();
  if ((await simUntil(host.page, goneFor, null, 90_000)) === null) throw new Error("the host never noticed that Ann's link is gone");
  const gone = Date.now();
  note(t, 'Ann has closed the page, and the host knows');
  const annIn = (cp) => cp.players.find((p) => p.name === 'Ann');
  const next = await until(async () => ((await recordOf(bo)) ? bo : (await recordOf(cleo)) ? cleo : null), 60_000);
  if (!next) throw new Error('nobody was named to take over');
  const last = next === bo ? cleo : bo;
  const tells = [await tellsHold(host.page)];
  const one = await changeOfHost(t, host, next, EMPTY, (cp) => cp.bt?.p === 0 && (tells[0] ? annIn(cp)?.hold > 0 : !!annIn(cp)));
  tells.push(await tellsHold(next.page));
  await inMatch(last, await codeOf(next.page));
  note(t, `${last.name} followed ${next.name}`);
  // (A held place keeps its body, with a bot in it, until it is given up: Ann had respawned, on the way back paid for.)
  const kept1 = (r) => [...new Set(r.log.map(([, x]) => `${x.up.join()} ${x.pool}`))];
  check(t, `with ${next.name}: Ann's place is kept, a bot in it, nothing paid again`, kept1(await recorded(next.page)), ['Ann 0']);
  const two = await changeOfHost(t, next, last, EMPTY, (cp) => cp.bt?.p === 0 && (tells[1] ? annIn(cp)?.hold > 0 : !!annIn(cp)));
  tells.push(await tellsHold(last.page));
  const [first, second] = [one, two].map(({ cp }) => annIn(cp)?.hold ?? null);
  // (What a record says counts when the host who reads it knows it, too.)
  const kept = tells[0] && tells[1] ? first : 120;
  const left = tells[1] && tells[2] ? second : 120;
  note(t, `how long Ann's place is still kept: ${first} s in the first record, ${second} s in the second (${tells.map((x) => (x ? 'knows' : "doesn't know")).join(', ')})`);
  if (tells[1]) check(t, 'the second record: the time went on with the first next host', second, (s) => s < kept && s > 0, `under ${kept}`);
  return { ann, last, gone, left, passed: two.passed, inAll: tells.every(Boolean) };
}

/** Nobody comes back: the attack is lost ten seconds after Ann's place is given up, by the host after the next. */
async function emptyTwice(t) {
  const { last, gone, left, passed, inAll } = await twoChanges(t);
  const r = await until(async () => {
    const x = await recorded(last.page);
    return x.lost !== undefined && x;
  }, 200_000);
  if (!r) throw new Error('200 s after the second change the attack is not lost');
  const all = (Date.now() - gone) / 1000;
  const [least, most] = [10 + left - Math.ceil(passed) - 6, 10 + left + 1];
  check(t, `the attack is lost so many seconds after the second change (${left} s of Ann's place left, ${passed.toFixed(1)} s between the hosts): those, then ten`, (r.lost - r.from) / 60, (s) => s >= least && s <= most, `${least} to ${most}`);
  if (inAll) check(t, "since the first host knew that Ann's link was gone, over both changes, by the clock on the wall", all, (s) => s >= 62 && s <= 82, 'about 70: sixty, then ten');
  // (Kept until it is given up; then nobody attacks, ten seconds long, and the round is lost.)
  const then = r.log.filter(([tick]) => tick < r.lost).map(([tick, x]) => [x.up.join(), x.pool, tick]);
  check(t, `with ${last.name}: Ann's place is kept, then given up, and nothing is paid again`, then.map(([up, pool]) => `${up} ${pool}`), ['Ann 0', ' 0']);
  check(t, 'given up so many seconds before the attack is lost', then.length > 1 ? (r.lost - then.at(-1)[2]) / 60 : null, (s) => s !== null && s >= 9.9 && s < 11.1, '10');
  await sleep(1500);
  await picture(last, 'lost-with-the-host-after-the-next');
}

/** Ann comes back to the host after the next, in time: the way back that was paid for with the first host is theirs, once. */
async function emptyAgain(t) {
  const { ann, last } = await twoChanges(t);
  await joins(ann, await invite(last.page, ann.base));
  if (!(await simUntil(last.page, isIn, 'Ann', 30_000))) throw new Error("Ann came back and isn't in");
  await simUntil(last.page, (m) => who(m, 'Ann')?.alive, null, 60_000);
  let r = await recorded(last.page);
  check(t, 'Ann is back and stands, nothing paid again, their score', [await sim(last.page, scoreOf, 'Ann'), r.log.at(-1)[1].pool, Math.max(...r.log.map(([, x]) => x.pool))], [{ person: true, up: true, kills: 3, deaths: 1 }, 0, 0]);
  check(t, "Ann's screen, back", (await says(ann, (w) => w.banner === '')).banner, '');
  await picture(ann, 'back-with-the-host-after-the-next');
  await sleep(12_000);
  r = await recorded(last.page);
  check(t, 'and still 12 s later: the round goes on', [r.lost ?? null, r.log.at(-1)[1].playing], [null, true]);
  // That way back was the last one: down again, and nothing is left to attack with.
  const since = await sim(last.page, (m) => (fall(m, who(m, 'Ann')), m.tick));
  r = await until(async () => {
    const x = await recorded(last.page);
    return x.lost !== undefined && x;
  }, 40_000);
  check(t, 'Ann falls again: the attack is lost at once (after so many seconds)', r ? (r.lost - since) / 60 : null, (s) => s !== null && s >= 0 && s < 1, 'under 1');
}

// ------------------------------------------------------------------------- King of the Hill, Bomb, Fort Wars

const KOTH = {
  map: 'skyward',
  id: 'skyward',
  mode: 'core.koth',
  bots: 8,
  look: (m) => ({ hill: m.mode.active + 1, score: [...m.mode.teamScores().values()], holder: m.mode.holder }),
  clock: (m) => Math.ceil((m.mode.moveAt - m.tick) / 60),
  keep: (m) => still(m),
};

/** On the second hill with 20 s to go, 31 to 12. */
async function koth(t) {
  const { host, ann } = await pair(t, KOTH);
  // (Back to the spawns first: the bots that ran to the hill before they were held would stand on it.)
  await sim(host.page, (m) => m.combatants().forEach((c) => fall(m, c)));
  await simUntil(host.page, (m) => m.combatants().every((c) => c.alive), null, 30_000);
  await sim(host.page, (m) => {
    [31, 12].forEach((s, i) => m.mode.held.set(m.teams[i].id, s * 60));
    m.mode.active = 1;
    m.mode.moveAt = m.tick + 20 * 60;
  });
  const change = await changeOfHost(t, host, ann, KOTH, (cp) => cp.teams?.map(([, n]) => n).join() === '31,12' && (!cp.kh || (cp.kh[0] === 1 && cp.kh[1] > 8)));
  if (change.kept) check(t, 'the record: [hill, its seconds left, hills]', change.cp.kh, (k) => k?.[0] === 1 && k[1] <= 20 && k[2] === 2, '[1, up to 20, 2]');
  let r = await recorded(ann.page);
  check(t, `the next host's first tick (${r.from})${change.kept ? '' : ', as before: the first hill'}`, r.log[0][1], { hill: change.kept ? 2 : 1, score: [31, 12], holder: null });
  if (change.kept) goesOn(t, 'the hill keeps its time', change);
  else check(t, 'as before: with all its time', change.left, (s) => s >= 59, '60');
  const w = await says(ann, (w) => /moves in/.test(w.status));
  check(t, "Ann's screen", [w.score, w.status.replace(/\d+s/, '…s')], [['31', '12'], '▲Hill: Nobody holding · moves in …s']);
  await picture(ann, 'the-next-host');
  await sound(t, ann);
  const [from, to] = change.kept ? [2, 1] : [1, 2];
  await simUntil(ann.page, (m, me, to) => m.mode.active + 1 === to, to, 90_000);
  r = await recorded(ann.page);
  const moved = r.log.find(([, x]) => x.hill === to);
  check(t, `the hill moves on when its time is up: after so many seconds of ${change.left}`, (moved[0] - r.from) / 60, (s) => Math.abs(s - change.left) <= 1.5, `about ${change.left}`);
  check(t, 'the score all that time, nobody on the hill', r.log.filter(([, x]) => x.hill === from && x.holder === null).every(([, x]) => x.score.join() === '31,12'), true);
}

const BOMB = {
  map: 'obsidian_orb',
  id: 'obsidian_orb',
  mode: 'core.bomb',
  bots: 8,
  look: (m) => {
    const b = m.mode;
    return { round: b.round, won: [...b.teamScores().values()], attack: b.attackIndex + 1, break: b.restartAt !== null, down: names(m.combatants().filter((c) => !c.alive)) };
  },
  /** The round's clock stands; `lose`: [side, round], that side falls in that round. */
  keep: (m, r) => {
    still(m);
    const b = m.mode;
    if (b.restartAt !== null) return;
    b.roundStart = m.tick;
    if (r.do.lose?.[1] === b.round) for (const c of m.combatants()) if (c.faction === m.teams[r.do.lose[0] - 1].id) fall(m, c);
  },
};
/** The rounds won and started, as the match said it (the next host's own first start may fall in the tick before the first one watched). */
const roundLines = (r, first) => {
  const said = r.said.filter(([, e]) => e.e === 'elim').map(([, e]) => `${e.a} ${e.round}`);
  return said[0] === `start ${first}` ? said.slice(1) : said;
};

/** First to 5 (the sides swap after round 4), 2 to 2 in round 5, the first side defending now; `inBreak`: round 5 won by the second side. */
async function bomb(t, inBreak) {
  const { host, ann } = await pair(t, BOMB);
  await sim(host.page, (m) => {
    m.rules.scoreLimit = 5;
    m.mode.wins.set(m.teams[0].id, 2);
    m.mode.round = 3;
  });
  for (const round of [3, 4]) {
    await ask(host.page, { lose: [1, round] });
    if (!(await simUntil(host.page, (m, me, n) => m.mode.round === n && m.mode.restartAt === null, round + 1, 30_000))) throw new Error(`round ${round + 1} never came`);
  }
  check(t, 'the old host: round 5 at 2 to 2, the sides swapped', await sim(host.page, (m) => [m.mode.round, [...m.mode.teamScores().values()], m.mode.attackIndex + 1]), [5, [2, 2], 2]);
  if (inBreak) {
    await ask(host.page, { lose: [1, 5] });
    await simUntil(host.page, (m) => m.mode.restartAt !== null, null, 20_000);
    // (The break takes 4 s: longer here, so the change of host falls in it.)
    await sim(host.page, (m) => void (m.mode.restartAt = m.tick + 120 * 60));
  } else await sim(host.page, twoFall, 'Ann');
  const won = inBreak ? [2, 3] : [2, 2];
  const round = inBreak ? 6 : 5;
  // (Two down in the round, the whole side in the break after it: in the break before this round the score is the same.)
  const change = await changeOfHost(t, host, ann, BOMB, (cp) => cp.teams?.map(([, n]) => n).join() === won.join() && cp.players.filter((p) => !p.alive).length === (inBreak ? 4 : 2));
  await sleep(2000);
  let r = await recorded(ann.page);
  if (inBreak && !change.next) {
    // (An older build doesn't bring back who had fallen before the break: the side that lost the last round to a man loses this one at once.)
    await simUntil(ann.page, (m) => m.mode.round === 7 && m.mode.restartAt === null, null, 30_000);
    r = await recorded(ann.page);
    check(t, 'as before: the round the break led to is lost at once by the side still down, and everybody is in the next one', r.log.at(-1)[1], { round: 7, won: [2, 4], attack: 2, break: false, down: [] });
    await sound(t, ann);
    return picture(ann, 'the-next-host-as-before');
  }
  check(t, `${inBreak ? 'the round the break led to' : 'the round in play'} starts afresh with everybody in it`, r.log.at(-1)[1], { round, won, attack: 2, break: false, down: [] });
  check(t, 'and no round is won, or started again, by the change of host', roundLines(r, round), []);
  const w = await says(ann, (w) => /Round/.test(w.status));
  check(t, "Ann's screen", [w.score, new RegExp(`^Round ${round} · Defend`).test(w.status)], [won.map(String), true]);
  await picture(ann, inBreak ? 'the-next-host-after-the-break' : 'the-next-host-in-the-round');
  await sound(t, ann);
  // The second side falls: the round goes to the first, once, and the next one starts.
  await ask(ann.page, { lose: [2, round] });
  await simUntil(ann.page, (m, me, n) => m.mode.round === n && m.mode.restartAt === null, round + 1, 30_000);
  await sleep(1000);
  r = await recorded(ann.page);
  check(t, `round ${round} is won once, and round ${round + 1} follows`, [roundLines(r, round), r.log.at(-1)[1].won], [[`win ${round}`, `start ${round + 1}`], [won[0] + 1, won[1]]]);
}

const FORTS = {
  map: 'skyward',
  id: 'skyward',
  mode: 'core.forts',
  bots: 8,
  look: (m) => {
    const f = m.mode;
    const pieces = f.pieces.map((p) => [p.kind, p.team, p.base.x, p.base.y, p.base.z, p.rot, Math.round(p.health)].join(' ')).sort();
    return { match: m.phase, phase: f.phase === 1 ? 'fight' : 'build', cycle: f.cycle, overtime: f.ctf.inOvertime(), score: [...f.teamScores().values()], pieces };
  },
  clock: (m) => m.mode.ctf.clock() ?? Math.ceil((m.mode.phaseEnd - m.tick) / 60),
  keep: (m) => still(m),
};
/** Walls round both flags, where the rules let them stand: so many a side, and nothing the bots built or mean to. */
const buildWalls = (m, me, n) => {
  const f = m.mode;
  for (const p of [...f.pieces]) f.removePiece(p);
  for (const plan of f.bots.plans.flat()) plan.state = 'skip';
  return f.bases.map((b, team) => {
    let up = 0;
    for (let r = 4; r <= 12 && up < n; r += 1.5) {
      for (let a = 0; a < 16 && up < n; a++) {
        const [x, z] = [Math.round((b.x + r * Math.cos((a * Math.PI) / 8)) * 2) / 2, Math.round((b.z + r * Math.sin((a * Math.PI) / 8)) * 2) / 2];
        const down = m.physics.raycastHit({ x, y: b.y + 4, z }, { x: 0, y: -1, z: 0 }, 8);
        if (down && typeof f.place(team, up % 2 ? 'sandbags' : 'wall', a % 4, { x, y: Math.round((b.y + 4 - down.dist) * 100) / 100, z }) !== 'string') up++;
      }
    }
    return up;
  });
};

/** The last fight's overtime at 1 to 1, 110 s of it left, forts up on both sides, every third piece damaged (a build older than overtime in Fort Wars hosts: the fight itself). */
async function forts(t) {
  const { host, ann } = await pair(t, FORTS);
  const overtime = await knows(host.page);
  const built = await sim(host.page, buildWalls, 6);
  check(t, 'forts on both sides', built, [6, 6]);
  await sim(host.page, (m) => void (m.mode.phaseEnd = m.tick));
  await simUntil(host.page, (m) => m.mode.phase === 1, null, 20_000);
  await sim(host.page, (m) => {
    const f = m.mode;
    [...f.pieces].forEach((p, i) => i % 3 === 0 && f.hurtPiece(p, Math.round(p.max * 0.4), null));
    for (const t of m.teams) f.ctf.captures.set(t.id, 1);
  });
  if (overtime) {
    await sim(host.page, (m) => {
      const f = m.mode;
      [7, 4].forEach((n, i) => f.ctf.teamKills.set(m.teams[i].id, n));
      f.phaseEnd = m.tick;
    });
    await simUntil(host.page, (m) => m.mode.ctf.inOvertime(), null, 20_000);
    await sim(host.page, (m) => void (m.mode.ctf.overtimeEnd = m.tick + 110 * 60));
  }
  await sleep(200);
  const was = (await recorded(host.page)).log.at(-1)[1];
  check(t, `the old host: ${overtime ? 'overtime' : 'the fight'} at 1 to 1, pieces, of them damaged`, [was.phase, was.overtime, was.score, was.pieces.length, await sim(host.page, (m) => m.mode.pieces.filter((p) => p.health < p.max).length)], ['fight', overtime, [1, 1], 12, 4]);
  const change = await changeOfHost(t, host, ann, FORTS, (cp) => cp.teams?.map(([, n]) => n).join() === '1,1' && (!cp.fw || cp.fw.ot === 1));
  let r = await recorded(ann.page);
  if (!change.kept) {
    check(t, `the next host's first tick (${r.from}), as before: the first build phase, the captures kept`, r.log[0][1], { match: 'playing', phase: 'build', cycle: 1, overtime: false, score: [1, 1], pieces: [] });
    check(t, "Ann's screen", (await says(ann, (w) => w.forts !== '')).forts.replace(/\d:\d\d/, '…'), 'Build phase …');
    await sound(t, ann);
    return picture(ann, 'the-next-host-builds-anew');
  }
  check(t, `the next host's first tick (${r.from}): the fight, its overtime, the score, every piece with its health`, r.log[0][1], was);
  goesOn(t, 'the overtime goes on', change);
  const w = await says(ann, (w) => /Overtime/.test(w.forts));
  check(t, "Ann's screen", [w.score, w.forts.replace(/\d:\d\d/, '…')], [['1', '1'], 'Overtime …']);
  await picture(ann, 'the-next-host-in-overtime');
  await sound(t, ann);
  await sim(ann.page, (m) => void (m.mode.ctf.overtimeEnd = m.tick + 2 * 60));
  await simUntil(ann.page, (m) => m.phase === 'intermission', null, 30_000);
  await sleep(2000);
  r = await recorded(ann.page);
  const ends = r.said.filter(([, e]) => e.e === 'round_end').map(([, e]) => [e.team === null ? null : e.team, e.why ?? null]);
  const first = await sim(ann.page, (m) => m.teams[0].id);
  check(t, 'overtime runs out: the match ends once, on kills (7 to 4)', ends, [[first, 'kills']]);
  check(t, 'what the match said from the takeover on (not "Build phase" or "Overtime!" again)', r.said.filter(([, e]) => e.e === 'msg').map(([, e]) => e.text), (l) => l.length <= 1 && l.every((x) => /^Overtime over/.test(x)), '"Overtime over: …" at most');
  await picture(ann, 'the-end');
}

// ------------------------------------------------------------------------- friends by invite link, no bots (PARTY-ONE-SIDE)

/** Who stands on which side (people only), each side's names in order. */
const PEOPLE = (m) => (m.teams ?? []).map((t) => m.combatants().filter((c) => c.kind === 'human' && c.faction === t.id).map((c) => c.name).sort());
const NOBODY_ELSE = (m) => m.combatants().filter((c) => c.kind !== 'human' && c.kind !== 'npc').length;
/** Two sides whatever their order. */
const twoSides = (a, b) => (x) => [[a, b], [b, a]].some((w) => isDeepStrictEqual(x, w));

async function partyBreakthrough(t) {
  const [host, ann, bo] = [await seat(t, 'Hosty', HOST), await seat(t, 'Ann', FRIEND), await seat(t, 'Bo', FRIEND)];
  await hosting(host, EMPTY);
  await sim(host.page, (m) => void (m.rules.teamSizes = [4, 4]));
  const link = await invite(host.page, ann.base);
  check(t, "the host's invite link carries the party", new URL(link).searchParams.get('party') ?? '', (x) => /^[A-Za-z0-9]{6,12}$/.test(x), 'a tag');
  check(t, 'the host alone: the round waits, no bots', [await sim(host.page, (m) => m.mode.begun), await sim(host.page, NOBODY_ELSE)], [false, 0]);
  await joins(ann, link);
  if (!(await simUntil(host.page, isIn, 'Ann', 30_000))) throw new Error("Ann joined and isn't in");
  check(t, 'the first friend comes against the host', await sim(host.page, PEOPLE), twoSides(['Ann'], ['Hosty']), 'one a side');
  check(t, 'and the round begins', !!(await simUntil(host.page, (m) => m.mode.begun, null, 20_000)), true);
  await picture(ann, 'the-first-friend');
  await joins(bo, link);
  if (!(await simUntil(host.page, isIn, 'Bo', 30_000))) throw new Error("Bo joined and isn't in");
  const three = await sim(host.page, PEOPLE);
  check(t, 'the second friend: two against one', three.map((x) => x.length).sort(), [1, 2]);
  note(t, `sides now ${show(three)}`);
}

async function partyCouch(t) {
  const [host, ann, bo] = [await seat(t, 'Hosty', HOST), await seat(t, 'Ann', FRIEND), await seat(t, 'Bo', FRIEND)];
  await hosting(host, { map: 'phase0_arena', mode: 'core.tdm', bots: '1&seats=2&vote=1' });
  await sim(host.page, (m) => void (m.rules.teamSizes = [3, 3]));
  const names = await sim(host.page, (m) => m.combatants().filter((c) => c.kind === 'human').map((c) => c.name).sort());
  check(t, 'two players at the host\'s screen, no bots', [names.length, await sim(host.page, NOBODY_ELSE)], [2, 0]);
  check(t, 'they stand on one side', await sim(host.page, PEOPLE), twoSides(names, []), 'both on one side');
  const link = await invite(host.page, ann.base);
  for (const s of [ann, bo]) {
    await joins(s, link);
    if (!(await simUntil(host.page, isIn, s.name, 30_000))) throw new Error(`${s.name} joined and isn't in`);
  }
  check(t, 'two friends by the link: two against two, the screen together', await sim(host.page, PEOPLE), twoSides(names, ['Ann', 'Bo']), `${show(names)} against Ann and Bo`);
  await picture(host, 'two-against-two');
  // The match ends, everyone votes for the lightest map, and the match goes there.
  await host.page.evaluate(() => {
    window.__order = [];
    let last = '';
    setInterval(async () => {
      const at = await window.__sim?.eval?.(((m) => `${m.map.metadata.id}: ${(m.teams ?? []).map((x) => m.combatants().filter((c) => c.kind === 'human' && c.faction === x.id).map((c) => c.name).join('+') || '-').join(' v ')}`).toString()).catch(() => null);
      if (at && at !== last) window.__order.push(`${(performance.now() / 1000).toFixed(1)} s ${(last = at)}`);
    }, 50);
  });
  await sim(host.page, (m) => {
    m.endMatch();
    m.holdIntermission(m.tick + 60 * 300);
  });
  const open = () => !!window.__cs?.vote?.()?.open && window.__cs.vote().maps.length >= 2;
  for (const s of [host, ann, bo]) await s.page.waitForFunction(open, null, { timeout: T(60_000) });
  const maps = await host.page.evaluate(() => window.__cs.vote().maps);
  const heavy = (id) => { try { return statSync(join(ROOT, 'maps', `${id}.json`)).size; } catch { return 1e12; } };
  const pick = maps.reduce((best, id, i) => (heavy(id) < heavy(maps[best]) ? i : best), 0);
  for (const s of [host, ann, bo]) await s.page.keyboard.press(`Digit${pick + 1}`);
  await until(() => host.page.evaluate((i) => window.__cs.vote().votes[i] >= 3, pick), 20_000);
  note(t, `they vote for ${maps[pick]} out of ${show(maps)}: ${show(await host.page.evaluate(() => window.__cs.vote().votes))}`);
  await sim(host.page, (m) => void (m.phaseEndTick = m.tick + 60 * 6));
  const there = (id) => (p) => p.waitForFunction((x) => window.__cs?.map === x && window.__cs.local?.inventory?.size > 0 && !['waiting', 'countdown'].includes(window.__cs.phase()), id, { timeout: T(240_000) });
  await Promise.all([host, ann, bo].map((s) => there(maps[pick])(s.page)));
  await simUntil(host.page, (m) => m.combatants().filter((c) => c.kind === 'human').length === 4, null, 60_000);
  await sleep(3000);
  note(t, `who came when: ${show(await host.page.evaluate(() => window.__order))}`);
  check(t, `on ${maps[pick]}: two against two again, the screen together`, await sim(host.page, PEOPLE), twoSides(names, ['Ann', 'Bo']), `${show(names)} against Ann and Bo`);
  await picture(host, 'on-the-next-map');
}

// ------------------------------------------------------------------------- the run

// ------------------------------------------------------------------------- Breakthrough: the join that starts play (WARM-UP-ONE-SHORT)

/**
 * No bots: Hosty alone, on the defence, in the warm-up; Ann joins and so attacks, which starts the round. Its pool must be
 * whole (one short before). Then Ann falls and pays one, and stands again: from then on coming back costs what it should.
 */
async function startOfPlay(t) {
  const host = await seat(t, 'Hosty', HOST);
  const ann = await seat(t, 'Ann', FRIEND);
  await hosting(host, EMPTY);
  await watching(host.page, EMPTY);
  await sim(host.page, (m) => {
    const c = who(m, 'Hosty');
    m.rules.teamSizes = [2, 2];
    if (c.faction !== m.mode.defenders) {
      m.teamMoves.set(c.slot, { to: m.mode.defenders });
      m.spawn(c);
    }
  });
  await sleep(1500);
  const full = await sim(host.page, (m) => m.mode.perAttacker * m.mode.attackerCount());
  const set = await tickOf(host);
  check(t, `alone in the warm-up, on the defence: the pool is whole (${full}), the round hasn't begun`, [await sim(host.page, SIDES), await sim(host.page, (m) => m.mode.begun)], [{ round: 1, attack: [], defence: ['Hosty'], pool: full }, false]);
  const w0 = await words(host.page);
  note(t, `Hosty's screen, alone: ${show([w0.banner, w0.status, w0.mode])}`);
  // (As somebody from the list of games: the invite link's party would seat Ann on Hosty's side, and nobody would attack.)
  const link = new URL(await invite(host.page, ann.base));
  link.searchParams.delete('party');
  await joins(ann, link.href);
  if (!(await simUntil(host.page, isIn, 'Ann', 30_000))) throw new Error("Ann joined and isn't in");
  if (!(await simUntil(host.page, (m) => m.mode.begun, null, 20_000))) throw new Error('the round never began');
  await sleep(6000);
  const sides = await sim(host.page, SIDES);
  check(t, "Ann attacks, the round has begun with the whole pool", sides, { round: 1, attack: ['Ann'], defence: ['Hosty'], pool: full });
  const r = await recorded(host.page);
  check(t, `the pool was never anything but ${full} once the sides were set`, [...new Set(r.log.filter(([tick]) => tick >= set).map(([, x]) => x.pool))].filter((p) => p < full), []);
  check(t, 'Ann stands, first life', await sim(host.page, scoreOf, 'Ann'), { person: true, up: true, kills: 0, deaths: 0 });
  for (const s of [ann, host]) check(t, `${s.name}'s screen: the reinforcements`, (await says(s, (w) => new RegExp(`Reinforcements ${full}\\b`).test(w.status))).status, (x) => new RegExp(`Reinforcements ${full}\\b`).test(x), `Reinforcements ${full}`);
  await picture(ann, 'the-round-begins');
  await sim(host.page, (m) => fall(m, who(m, 'Ann')));
  await simUntil(host.page, (m) => who(m, 'Ann').alive, null, 60_000);
  check(t, 'Ann falls and is back: one reinforcement', await sim(host.page, (m) => m.mode.pool), full - 1);
  await watches(ann, host);
  await joinsAgain(ann, host);
  await simUntil(host.page, (m) => who(m, 'Ann')?.alive, null, 60_000);
  check(t, 'Spectate, then Join game, standing: one more', await sim(host.page, (m) => m.mode.pool), full - 2);
}

// ------------------------------------------------------------------------- the run

/**
 * The last reinforcement pays for Ann's way back; Ann watches for a second and joins again meanwhile (BT-WAIT-LINE), with a
 * respawn of `secs`: charged once, back in time, and the line above never says that they are out for good.
 */
async function paidReturn(t, secs) {
  const { host, ann } = await loneAttack(t);
  if (!(await simUntil(host.page, (m) => who(m, 'Ann').alive, null, 90_000))) throw new Error('Ann never came back from the first fall');
  await sleep(1500);
  await sim(host.page, (m, me, s) => {
    m.mode.pool = 1;
    m.mode.clockEnd = m.tick + 900 * 60;
    m.rules.respawnDelayTicks = s * 60;
  }, secs);
  await ann.page.evaluate(() => {
    window.__lines = [];
    let was = null;
    setInterval(() => {
      const b = document.getElementById('banner');
      const now = JSON.stringify([b && !b.hidden ? b.textContent.trim() : '', window.__cs.spec().spectator, !!window.__cs.local?.alive]);
      if (now !== was) window.__lines.push([Date.now(), ...JSON.parse((was = now))]);
    }, 50);
  });
  await sleep(1000);
  const fell = await tickOf(host);
  await sim(host.page, (m) => fall(m, who(m, 'Ann')));
  check(t, 'Ann falls: the last one pays', await sim(host.page, (m) => m.mode.pool), 0);
  await sleep(1000);
  await watches(ann, host);
  await sleep(1000);
  await joinsAgain(ann, host);
  const joined = await tickOf(host);
  if (secs > 10) await picture(ann, 'waits');
  if (!(await simUntil(host.page, (m) => who(m, 'Ann')?.alive, null, (secs + 60) * 1000))) throw new Error('Ann never came back');
  await sleep(1500);
  const r = await recorded(host.page);
  const up = r.log.find(([tick, x]) => tick > fell + 5 && x.up.includes('Ann'));
  check(t, `Ann stands so many seconds after Join game (a respawn of ${secs} s)`, (up[0] - joined) / 60, (s) => s >= secs - 2 && s <= secs + 1, `about ${secs}`);
  check(t, 'charged once: the pool stayed at 0, and the attack is not lost', [r.log.filter(([tick, x]) => tick > fell + 5 && x.pool !== 0), r.lost ?? null], [[], null]);
  const lines = await ann.page.evaluate(() => window.__lines);
  check(t, "Ann's line: respawning, nothing while they watch, waiting, nothing once they stand", lines.map(([, w]) => w).filter((w, i, a) => w !== a[i - 1]), ['', 'Respawning…', '', 'Waiting to come back', '']);
  note(t, `every change of it: ${JSON.stringify(lines.map(([at, ...x]) => [((at - lines[0][0]) / 1000).toFixed(2), ...x]))}`);
}

const CASES = {
  party: { breakthrough: partyBreakthrough, couch: partyCouch },
  zombies: { wave: zombiesWave, break: zombiesBreak },
  breakthrough: { '': breakthrough },
  life: { zombies: lifeZombies, standing: lifeStanding, elim: lifeElim, breakthrough: lifeBreakthrough, handover: lifeHandover, left: lifeLeft, follow: lifeFollow },
  empty: { watched: emptyWatched, back: emptyBack, held: emptyHeld, twice: emptyTwice, again: emptyAgain },
  start: { '': startOfPlay },
  paid: { 4: (t) => paidReturn(t, 4), 15: (t) => paidReturn(t, 15) },
  koth: { '': koth },
  bomb: { round: (t) => bomb(t, false), break: (t) => bomb(t, true) },
  forts: { '': forts },
};

async function run(name, part, play) {
  const t = { name: part ? `${name}.${part}` : name, browsers: [], errors: [], lines: [], wrong: false };
  note(t, 'starts');
  try {
    await play(t);
  } catch (e) {
    check(t, 'the case ran to its end', e.message.slice(0, 1800), 'yes');
    let i = 0;
    for (const b of t.browsers) for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: join(OUT, `${t.name}-stopped-${++i}.png`), timeout: T(60_000) }).catch(() => {});
  }
  check(t, 'page errors', t.errors, []);
  if (t.wrong) console.log(`  the pages' last warnings:\n    ${t.lines.slice(-30).join('\n    ')}`);
  for (const b of t.browsers) await b.close().catch(() => {});
}

async function main() {
  const [host, friend, out, list] = process.argv.slice(2);
  if (!host || !friend || !out) throw new Error("node handoff-modes.mjs <host's page> <friends' page> <out folder> [case,case…]");
  [HOST, FRIEND, OUT] = [new URL(host).origin, new URL(friend).origin, resolve(out)];
  mkdirSync(OUT, { recursive: true });
  const todo = (list ?? Object.keys(CASES).join(',')).split(',').flatMap((x) => {
    const [name, part] = x.trim().split('.');
    if (!CASES[name] || (part && !CASES[name][part])) throw new Error(`no case ${x}: ${Object.keys(CASES).join(', ')}`);
    return Object.entries(CASES[name]).filter(([p]) => !part || p === part).map(([p, play]) => [name, p, play]);
  });
  console.log(`host's page ${HOST} (${await revision(HOST)}), friends' page ${FRIEND} (${await revision(FRIEND)})`);
  const port = await freePort();
  HUB = `127.0.0.1:${port}`;
  // (A process group of its own, so stopping it stops what it started.)
  const hub = spawn('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { cwd: ROOT, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1' }, stdio: 'ignore', detached: true });
  try {
    if (!(await until(async () => (await fetch(`http://${HUB}/lobby/health`)).ok, 60_000, 300))) throw new Error('the hub never answered');
    for (const [name, part, play] of todo) await run(name, part, play);
  } finally {
    try {
      process.kill(-hub.pid);
    } catch {
      // Gone already.
    }
  }
  const wrong = results.filter((ok) => !ok).length;
  console.log(`${results.length} checks: ${results.length - wrong} right, ${wrong} WRONG (${clock().trim()})`);
  process.exitCode = wrong ? 1 : 0;
}

await main();
