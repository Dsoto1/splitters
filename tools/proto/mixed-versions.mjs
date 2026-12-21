// Mixed versions (MV-B, lane B, 2026-12-21; measurement only, never merges): two builds side by side against one hub.
// node tools/proto/mixed-versions.mjs <old root> <new root> [scenario,...]
// Each root is a built checkout (packages/client/dist). The hub (and the dedicated servers) run from each root.
// Scenarios: refuse:<map>:<mode> (new host, old guest), join:<map>:<mode> (old host, new guest),
// handoff:<map>:<mode> (old host, a new and an old guest; the host leaves), ded-new (old client, new server),
// ded-old (new client, old server). Prints one JSON line per scenario, prefixed "MV ".
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [OLD, NEW, list] = process.argv.slice(2);
const ROOT = { old: OLD, new: NEW };
const WEB = { old: 4311, new: 4312 };
const HUB = 9311;
const SRV = { new: 7811, old: 7812 };
const CHROME = process.env.CHROMIUM;
const procs = [];
const start = (cwd, args, env = {}) => {
  const p = spawn('pnpm', args, { cwd, env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
  const out = [];
  p.stdout.on('data', (d) => out.push(String(d)));
  p.stderr.on('data', (d) => out.push(String(d)));
  procs.push(p);
  p.out = out;
  return p;
};
const stopAll = () => {
  for (const p of procs) {
    try {
      process.kill(-p.pid, 'SIGTERM');
    } catch {}
  }
};
process.on('exit', stopAll);
process.on('SIGINT', () => process.exit(1));

const browsers = [];
const open = async (name, url, logs) => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(CHROME ? { executablePath: CHROME } : {}) });
  browsers.push(b);
  const p = await (await b.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  const t0 = Date.now();
  const add = (s) => logs.push(`${((Date.now() - t0) / 1000).toFixed(1)} ${name} ${s.slice(0, 300)}`);
  p.on('pageerror', (e) => add(`PAGEERROR ${e.message}`));
  p.on('console', (m) => (m.type() === 'warning' || m.type() === 'error') && !/GL Driver|Failed to load resource/.test(m.text()) && add(`${m.type()}: ${m.text()}`));
  p.on('worker', (w) => w.on('console', (m) => (m.type() === 'warning' || m.type() === 'error') && add(`worker ${m.type()}: ${m.text()}`)));
  await p.addInitScript((n) => localStorage.setItem('cs.name', n), name);
  await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  return p;
};
const closeAll = async () => {
  for (const b of browsers.splice(0)) await b.close().catch(() => {});
};
const playing = () => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown';
const sim = (page, fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const hub = `&hub=127.0.0.1:${HUB}`;

/** Host a match from `build`'s page; its join code. */
async function hostOn(build, name, map, mode, logs, keepClock = false) {
  const host = await open(name, `http://127.0.0.1:${WEB[build]}/?offline=${map}${mode ? `&gamemode=${mode}` : ''}${hub}`, logs);
  await host.waitForFunction(playing, null, { timeout: 150000 });
  await sim(host, (m, me, keep) => {
    m.rules.scoreLimit = 0;
    if (!keep) m.phaseEndTick = Infinity;
  }, keepClock).catch((e) => logs.push(`sim: ${e.message}`));
  const hasCode = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '');
  for (let i = 0; i < 3; i++) {
    await host.evaluate(() => document.getElementById('host-game').click());
    if (await host.waitForFunction(hasCode, null, { timeout: 30000 }).then(() => true, () => false)) break;
  }
  const code = await host.evaluate(() => document.querySelector('#host-info .host-code b')?.textContent ?? '');
  const fmt = await sim(host, (m) => m.map?.formatVersion ?? m.doc?.formatVersion ?? null).catch(() => null);
  return { host, code, fmt };
}

/** Watch a joining page for `ms`: in play, or what the screen says, every half second (changes only). */
async function watchJoin(page, ms) {
  const seen = [];
  const t0 = Date.now();
  let inAt = null;
  while (Date.now() - t0 < ms) {
    const s = await page
      .evaluate(() => ({
        play: window.__cs?.local?.inventory?.size > 0 && window.__cs.phase?.() !== 'waiting' && window.__cs.phase?.() !== 'countdown',
        status: document.getElementById('menu-status')?.textContent?.trim() || '',
        banner: (document.getElementById('reconnect') && !document.getElementById('reconnect').hidden ? document.getElementById('reconnect').textContent.trim() : '') || '',
        msg: document.getElementById('message')?.textContent?.trim() || '',
        menu: !!document.getElementById('menu') && getComputedStyle(document.getElementById('menu')).display !== 'none',
      }))
      .catch((e) => ({ err: String(e.message).slice(0, 80) }));
    const line = JSON.stringify(s);
    if (seen.at(-1)?.s !== line) seen.push({ t: +((Date.now() - t0) / 1000).toFixed(1), s: line });
    if (s.play && inAt === null) inAt = (Date.now() - t0) / 1000;
    if (s.play && Date.now() - t0 > 5000 && inAt !== null) break;
    await sleep(500);
  }
  return { inAt, seen: seen.map((x) => `${x.t}s ${x.s}`) };
}

/** A joined guest plays a little: moves, the host sees it, the mode reads the same on both, bytes in. */
async function play(host, guest, guestName) {
  const r = {};
  r.moved = await guest.evaluate(async () => {
    let best = 0;
    for (let turn = 0; turn < 4 && best <= 1; turn++) {
      if (turn) window.__cs.input.yaw += Math.PI / 2;
      const y0 = { ...window.__cs.local.state.pos };
      window.__autoInput = { forward: 1 };
      await new Promise((r) => setTimeout(r, 1500));
      window.__autoInput = { forward: 0 };
      const y1 = window.__cs.local.state.pos;
      best = Math.max(best, Math.hypot(y1.x - y0.x, y1.z - y0.z));
    }
    return +best.toFixed(1);
  });
  r.onHost = await sim(host, (m, me, n) => m.combatants().some((c) => c.kind === 'human' && c.name === n), guestName).catch((e) => `sim: ${e.message}`);
  const b0 = await guest.evaluate(() => window.__cs.transport.bytesIn ?? null);
  await sleep(10000);
  const b1 = await guest.evaluate(() => window.__cs.transport.bytesIn ?? null);
  r.kbps = b0 === null || b1 === null ? null : +((b1 - b0) / 10 / 1024).toFixed(1);
  const hud = () => ({ label: document.getElementById('mode-label')?.textContent ?? null, status: (document.getElementById('mode-status')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140), score: (document.getElementById('scorebar')?.textContent ?? document.getElementById('score')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140), flags: window.__cs?.mode?.flagCount ?? null });
  r.hostHud = await host.evaluate(hud);
  r.guestHud = await guest.evaluate(hud);
  r.hostTeams = await sim(host, (m) => (m.teams ? [...m.teamScores()].map(([t, n]) => `${t}:${n}`).join(' ') : null)).catch(() => null);
  return r;
}

async function refuse(map, mode) {
  const logs = [];
  const { host, code, fmt } = await hostOn('new', 'NewHost', map, mode, logs);
  const guest = await open('OldGuest', `http://127.0.0.1:${WEB.old}/?join=${code}${hub}`, logs);
  const w = await watchJoin(guest, 60000);
  const humans = await sim(host, (m) => m.combatants().filter((c) => c.kind === 'human').map((c) => c.name)).catch((e) => e.message);
  return { scenario: `refuse ${map} ${mode}`, code, hostFormat: fmt, ...w, hostHumans: humans, logs: logs.slice(-25) };
}

async function join(map, mode) {
  const logs = [];
  const { host, code, fmt } = await hostOn('old', 'OldHost', map, mode, logs);
  const guest = await open('NewGuest', `http://127.0.0.1:${WEB.new}/?join=${code}${hub}`, logs);
  const w = await watchJoin(guest, 120000);
  const p = w.inAt !== null ? await play(host, guest, 'NewGuest').catch((e) => ({ err: e.message })) : null;
  return { scenario: `join ${map} ${mode}`, code, hostFormat: fmt, inAt: w.inAt, seen: w.seen.slice(-6), play: p, logs: logs.filter((l) => /PAGEERROR|error/i.test(l)).slice(-25) };
}

async function handoff(map, mode, b = { host: 'old', nu: 'new', ol: 'old' }, keepClock = false) {
  const logs = [];
  const { host, code, fmt } = await hostOn(b.host, 'OldHost', map, mode, logs, keepClock);
  const nu = await open('Nu', `http://127.0.0.1:${WEB[b.nu]}/?join=${code}${hub}`, logs);
  const ol = await open('Ol', `http://127.0.0.1:${WEB[b.ol]}/?join=${code}${hub}`, logs);
  const [wn, wo] = await Promise.all([watchJoin(nu, 150000), watchJoin(ol, 150000)]);
  const out = { scenario: `handoff ${map} ${mode} host ${b.host} Nu ${b.nu} Ol ${b.ol}${keepClock ? ' clock kept' : ''}`, code, hostFormat: fmt, nuIn: wn.inAt, olIn: wo.inAt };
  if (wn.inAt === null || wo.inAt === null) return { ...out, nuSeen: wn.seen.slice(-4), olSeen: wo.seen.slice(-4), logs: logs.slice(-30) };
  for (const p of [nu, ol]) await p.evaluate(() => setInterval(() => window.__cs?.input && (window.__cs.input.yaw += (window.__lookAbout = -(window.__lookAbout ?? -0.1))), 3000));
  const known = (p) => p.evaluate(() => {
    const h = window.__cs?.transport?.handoff;
    return { standby: h?.standby?.code ?? null, next: h?.successor?.code ?? null, cp: !!h?.checkpoint };
  }).catch(() => null);
  let heir = null;
  const t0 = Date.now();
  while (Date.now() - t0 < 180000 && !heir) {
    const [a, b] = [await known(nu), await known(ol)];
    if (a?.standby && a.cp && b?.next === a.standby) heir = 'Nu';
    else if (b?.standby && b.cp && a?.next === b.standby) heir = 'Ol';
    else await sleep(1000);
  }
  out.named = heir;
  out.namedAfter = +((Date.now() - t0) / 1000).toFixed(0);
  out.knownBefore = { Nu: await known(nu), Ol: await known(ol) };
  await sim(host, (m) => {
    for (const c of m.combatants()) if (c.kind === 'human' && c.name !== 'OldHost') c.kills = c.name === 'Nu' ? 7 : 6;
  }).catch(() => {});
  await sleep(6000);
  out.hostBtBefore = await host.evaluate(() => (document.getElementById('mode-status')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140)).catch(() => null);
  out.hostClockBefore = await sim(host, (m) => (typeof m.timeLeftSeconds === 'function' ? m.timeLeftSeconds() : null)).catch(() => null);
  await host.evaluate(() => document.getElementById('exitmatch').click());
  await host.evaluate(() => document.getElementById('leave-yes')?.click());
  const hosting = (p) => p.evaluate(() => window.__cs?.transport?.label === 'local' && !!window.__cs.local && /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '')).catch(() => false);
  const t1 = Date.now();
  let took = null;
  while (Date.now() - t1 < 90000 && !took) {
    if (await hosting(nu)) took = 'Nu';
    else if (await hosting(ol)) took = 'Ol';
    else await sleep(1000);
  }
  out.took = took;
  out.tookAfter = +((Date.now() - t1) / 1000).toFixed(0);
  if (took) {
    const heirPage = took === 'Nu' ? nu : ol;
    const other = took === 'Nu' ? ol : nu;
    out.heirFormat = await sim(heirPage, (m) => m.map?.formatVersion ?? null).catch((e) => e.message);
    const w = await watchJoin(other, 100000);
    out.otherSeen = w.seen.slice(-8);
    out.otherIn = w.inAt;
    out.heirHas = await sim(heirPage, (m) => m.combatants().filter((c) => c.kind === 'human').map((c) => `${c.name}:${c.kills}${c.away ? ':away' : ''}`)).catch((e) => e.message);
    out.heirMode = await heirPage.evaluate(() => document.getElementById('mode-label')?.textContent ?? null);
    out.heirBt = await heirPage.evaluate(() => (document.getElementById('mode-status')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140)).catch(() => null);
    out.otherBt = await other.evaluate(() => (document.getElementById('mode-status')?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 140)).catch(() => null);
    out.heirClock = await sim(heirPage, (m) => ({ tick: m.tick, phase: m.phase, end: m.phaseEndTick, secs: typeof m.timeLeftSeconds === 'function' ? m.timeLeftSeconds() : null, ot: m.mode?.inOvertime?.() ?? null, left: typeof m.timeLeft === 'function' ? m.timeLeft() : null })).catch((e) => e.message);
    out.msgs = [];
    for (let i = 0; i < 10; i++) { const t = await other.evaluate(() => document.getElementById('message')?.textContent?.trim() ?? '').catch(() => ''); if (t && out.msgs.at(-1) !== t) out.msgs.push(t); await sleep(1000); }
  } else {
    out.nuNow = (await watchJoin(nu, 3000)).seen;
    out.olNow = (await watchJoin(ol, 3000)).seen;
  }
  out.logs = logs.filter((l) => /PAGEERROR|handoff|checkpoint|successor|refus|reject|format/i.test(l)).slice(-30);
  return out;
}

async function dedicated(serverBuild, clientBuild) {
  const logs = [];
  const port = SRV[serverBuild];
  const srv = start(ROOT[serverBuild], ['--filter', '@tiletrigger/server', 'start'], { PORT: String(port), HOST: '127.0.0.1', BOT_FILL: '2', MAP_VOTE: '0', AFK_SECONDS: '0', QUIET_STATS: '1' });
  await sleep(8000);
  const g = await open('Ded', `http://127.0.0.1:${WEB[clientBuild]}/?autojoin&name=Ded&server=ws://127.0.0.1:${port}`, logs);
  const w = await watchJoin(g, 90000);
  const r = { scenario: `dedicated server ${serverBuild}, client ${clientBuild}`, ...w, server: srv.out.join('').split('\n').filter((l) => /refus|reject|join|format|hello/i.test(l)).slice(-10), logs: logs.slice(-15) };
  try {
    process.kill(-srv.pid, 'SIGTERM');
  } catch {}
  return r;
}

const web = (b) => start(ROOT[b], ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(WEB[b]), '--strictPort']);
web('old');
web('new');
start(NEW, ['--filter', '@tiletrigger/server', 'hub'], { PORT: String(HUB), HOST: '127.0.0.1', LAN_DISCOVERY: '0' });
await sleep(8000);
for (const sc of (list ?? 'refuse:phase0_arena:').split(',')) {
  const [kind, map, mode] = sc.split(':');
  const began = Date.now();
  let r;
  try {
    if (kind === 'refuse') r = await refuse(map, mode || undefined);
    else if (kind === 'join') r = await join(map, mode || undefined);
    else if (kind === 'handoff') r = await handoff(map, mode || undefined);
    else if (kind === 'handoffK') r = await handoff(map, mode || undefined, undefined, true);
    else if (kind === 'handoffNN') r = await handoff(map, mode || undefined, { host: 'new', nu: 'new', ol: 'new' });
    else if (kind === 'handoffNNK') r = await handoff(map, mode || undefined, { host: 'new', nu: 'new', ol: 'new' }, true);
    else if (kind === 'handoffOO') r = await handoff(map, mode || undefined, { host: 'old', nu: 'old', ol: 'old' });
    else if (kind === 'handoffOldHeirK') r = await handoff(map, mode || undefined, { host: 'old', nu: 'old', ol: 'new' }, true);
    else if (kind === 'ded-nn') r = await dedicated('new', 'new');
    else if (kind === 'ded-new') r = await dedicated('new', 'old');
    else if (kind === 'ded-old') r = await dedicated('old', 'new');
  } catch (e) {
    r = { scenario: sc, error: String(e.stack ?? e).slice(0, 600) };
  }
  r.seconds = Math.round((Date.now() - began) / 1000);
  console.log(`MV ${JSON.stringify(r)}`);
  await closeAll();
}
stopAll();
process.exit(0);
