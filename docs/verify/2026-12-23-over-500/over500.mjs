// A hosted match in which one signed-in friend downs 620 and another 3, the host fires past 50,000 rounds: what each page
// sends the hub at the end and what the hub keeps. Real pages, a real data link, the real hub with a sign-in of its own (key.mjs).
//   SITE=<unpacked client build> REPO=<checkout> SCRIPTS=<docs/verify/2026-12-23-zombies-rewards/scripts> OUT=<dir> node over500.mjs
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
const E = process.env, OUT = E.OUT ?? '.', PORT = Number(E.PORT ?? 9195), BASE = `http://127.0.0.1:${PORT}`;
const { chromium } = createRequire(`${E.REPO}/packages/client/`)('playwright');
const { tokens } = await import(`${E.SCRIPTS}/key.mjs`);
mkdirSync(OUT, { recursive: true });
const PROFILES = mkdtempSync(join(tmpdir(), 'over500-')); // the hub's own record of the three accounts
const t0 = Date.now(), say = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1).padStart(6), ...a);
let bad = 0; const want = (ok, what, x) => { if (!ok) bad++; say(ok ? 'PASS' : 'FAIL', what, x === undefined ? '' : JSON.stringify(x)); };
const kids = []; process.on('exit', () => { for (const k of kids.splice(0)) try { process.kill(-k.pid); } catch { /* gone already */ } });
if (await fetch(BASE).then(() => true, () => false)) throw new Error(`something already serves ${BASE}`);
kids.push(spawn('node', ['--experimental-transform-types', '--no-warnings', '--import', `${E.SCRIPTS}/hub-pre.mjs`, 'src/hub.ts'], { cwd: `${E.REPO}/packages/server`, detached: true, stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...E, PORT: String(PORT), HOST: '127.0.0.1', LAN_DISCOVERY: '0', PROFILES_DIR: PROFILES, SITE_DIR: E.SITE, TURN_SECRET: 'local', TURN_URLS: 'turn:127.0.0.1:3478', COGNITO_USER_POOL_ID: 'us-east-1_LocalTest', COGNITO_APP_CLIENT_ID: 'localtestclient', COGNITO_DOMAIN: 'login.invalid', PUBLIC_ORIGIN: BASE } }));
for (let i = 0; i < 240 && !(await fetch(BASE).then((r) => r.ok, () => false)); i++) await sleep(250);
const b = await chromium.launch({ executablePath: E.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const page = async (name) => {
  const ctx = await b.newContext({ viewport: { width: 480, height: 270 } }), o = { name, sub: `over500-${name.toLowerCase()}`, sent: [], errors: [] }; o.t = tokens(o.sub);
  await ctx.addInitScript(({ name, t }) => { localStorage.setItem('cs.name', name); localStorage.setItem('tiletrigger.hub', location.host); /* (GitHub's site knows its hub, VITE_HUB=self; a local build has none.) */ localStorage.setItem('cs.mapVote', '0'); localStorage.setItem('tiletrigger.graphics', 'low'); sessionStorage.setItem('tiletrigger.auth', JSON.stringify(t)); }, { name, t: o.t });
  o.page = await ctx.newPage(); o.page.on('pageerror', (e) => o.errors.push(e.message.slice(0, 200)));
  o.page.on('response', async (r) => { const u = new URL(r.url()).pathname; if (r.request().method() === 'POST' && /profile\/(match|vouch)$/.test(u)) o.sent.push({ to: u.split('/').at(-1), status: r.status(), body: r.request().postDataJSON(), answer: await r.json().catch(() => null) }); });
  return o;
};
const career = async (o) => (await (await fetch(`${BASE}/api/v1/profile`, { headers: { Authorization: `Bearer ${o.t.accessToken}` } })).json()).career;
const inPlay = () => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown';
const host = await page('Host'), sim = (fn, arg) => host.page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
await host.page.goto(`${BASE}/?offline=arena`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await host.page.waitForFunction(inPlay, null, { timeout: 180000 });
await sim((m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; });
const hasCode = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? '');
for (let i = 0; i < 3; i++) { await host.page.evaluate(() => document.getElementById('host-game').click()); if (await host.page.waitForFunction(hasCode, null, { timeout: 40000 }).then(() => true, () => false)) break; }
const code = await host.page.evaluate(() => document.querySelector('#host-info .host-code b').textContent); say('hosting, code', code);
const many = await page('Many'), few = await page('Few');
for (const f of [many, few]) { await f.page.goto(`${BASE}/?join=${code}`, { waitUntil: 'domcontentloaded', timeout: 120000 }); await f.page.waitForFunction(inPlay, null, { timeout: 180000 }); say(f.name, 'is in'); }
// (An account shows by its username, here none: the slots are told apart by the order they came.)
const who = await sim((m) => m.combatants().filter((c) => c.kind === 'human').map((c) => [c.slot, c.name, c.kills])); say('humans', JSON.stringify(who));
const slotOf = async (f) => f.page.evaluate(() => window.__cs.slot); const M = await slotOf(many), F = await slotOf(few), H = await slotOf(host); want(new Set([M, F, H]).size === 3, 'three people, three places', [H, M, F]);
await sleep(35000); // (a match counts from half a minute on)
const add = (slot, n) => sim((m, _me, [slot, n]) => { const c = m.combatants().find((x) => x.slot === slot), v = m.combatants().find((x) => x.kind === 'bot'); if (!c || !v) return 'no one'; let left = n; const t = setInterval(() => { for (let i = 0; i < 20 && left > 0; i++, left--) { c.kills++; m.pendingEvents.push({ e: 'kill', killer: c.slot, victim: v.slot, weapon: 'core.rifle' }); } if (left <= 0) clearInterval(t); }, 60); return c.kills; }, [slot, n]);
say('many', await add(M, 620)); say('few', await add(F, 3));
await many.page.waitForFunction(() => window.__cs.career().kills >= 500, null, { timeout: 120000, polling: 200 }); await sleep(4000);
want((await many.page.evaluate(() => window.__cs.career().kills)) === 500, 'the friend\'s own page stops at 500 of 620'); 
// The host's rounds: 20 short of the limit, then 50 real ones by the match's own event.
await host.page.evaluate(() => { const c = window.__cs.career(); c.shots = 49_980; }); await sim((m, _me, slot) => { const p = m.combatants().find((x) => x.slot === slot).move.pos, from = [p.x, p.y + 1.5, p.z]; for (let k = 0; k < 5; k++) m.pendingEvents.push({ e: 'shot', s: slot, w: 'core.rifle', from, to: Array.from({ length: 10 }, (_, i) => [p.x + i, p.y + 30, p.z]), hit: Array(10).fill(null) }); return 1; }, H);
await host.page.waitForFunction(() => window.__cs.career().shots >= 50_000, null, { timeout: 30000, polling: 200 }).catch(() => {}); await sleep(1500); const shots = await host.page.evaluate(() => window.__cs.career().shots); want(shots === 50_000, 'the host\'s rounds stop at 50,000 of 50,030', shots);
const board = await sim((m) => m.combatants().filter((c) => c.kind === 'human').map((c) => [c.slot, c.kills, c.deaths])); say('board at the end', JSON.stringify(board));
await sim((m) => m.endMatch());
for (let i = 0; i < 120 && !(host.sent.length >= 2 && many.sent.length && few.sent.length); i++) await sleep(500);
await sleep(1500);
for (const o of [host, many, few]) for (const s of o.sent) say(o.name, s.to, s.status, JSON.stringify(s.to === 'vouch' ? s.body.lines.map((l) => ({ ...l, sub: l.sub.replace('over500-', '') })) : { kills: s.body.kills, deaths: s.body.deaths, shots: s.body.shots, seconds: s.body.seconds, result: s.body.result }), s.to === 'vouch' ? JSON.stringify(s.answer) : s.answer?.error ?? 'taken');
const v = host.sent.find((s) => s.to === 'vouch'); // (The page doesn't read the hub's answer to its report, so it can't be read here either: the hub's own record says what counted.)
const counted = () => { try { const j = JSON.parse(readFileSync(`${PROFILES}/profiles.json`, 'utf8')); return [many, few].map((o) => j[o.sub]?.vouched?.kills ?? null); } catch { return [null, null]; } };
for (let i = 0; i < 40 && counted().includes(null); i++) await sleep(250);
want(v?.status === 200 && counted()[0] === 500 && counted()[1] >= 3, 'the host\'s report counts for both friends (the hub\'s record)', counted());
want(v?.body.lines.some((l) => l.kills === 500) && v.body.lines.every((l) => l.kills <= 500 && l.deaths <= 500), 'its lines keep to the limit');
for (const o of [host, many, few]) { const m = o.sent.filter((s) => s.to === 'match'); want(m.length === 1 && m[0].status === 200 && !m[0].answer?.error, `${o.name}: one match sent, and taken`); }
const [h, m, f] = [await career(host), await career(many), await career(few)];
want(m.matches === 1 && m.kills === 500, 'the hub has the big match, 500 downed', [m.matches, m.kills, m.bestStreak]); want(f.matches === 1 && f.kills >= 3 && f.kills < 60, 'and the other friend\'s, as it was', [f.matches, f.kills]); want(h.matches === 1 && h.shots === 50_000, 'and the host\'s, 50,000 rounds', [h.matches, h.shots]);
want([host, many, few].every((o) => !o.errors.length), 'no page error', [host, many, few].flatMap((o) => o.errors));
writeFileSync(`${OUT}/over500.json`, JSON.stringify([host, many, few].map((o) => ({ name: o.name, sent: o.sent.map((s) => ({ to: s.to, status: s.status, body: s.body })) })), null, 1));
say(bad ? `${bad} FAILED` : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
