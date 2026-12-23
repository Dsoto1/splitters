// ALIAS-ON-JOIN in real pages (evidence; software drawing): a friend's page joins a host's match, one of the two pages newer than the other.
// The newer page's scripts are changed on their way in: two pieces more in its table of replacements, and (RULE=1) another ground rule.
//   from a checkout (its node_modules and its local hub), with the two client builds served (vite preview):
//   HOST_URL=http://127.0.0.1:5206 FRIEND_URL=http://127.0.0.1:5209 NEWER=friend RULE=1 LABEL=repair OUT=<folder> node <this file>
//   NEWER = friend | host | none; HUB_PORT (5290); MAP = the test map's file (join-map.json beside this one, made in MapMaker's page). About two minutes a case.
import { spawn } from 'node:child_process'; import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { setTimeout as sleep } from 'node:timers/promises';
import { createRequire } from 'node:module'; const { chromium } = createRequire(`${process.cwd()}/packages/client/`)('playwright');
const E = process.env, HOST = E.HOST_URL, FRIEND = E.FRIEND_URL, HUB = Number(E.HUB_PORT ?? 5290), NEWER = E.NEWER ?? 'friend', RULE = E.RULE === '1', LABEL = E.LABEL, OUT = E.OUT; mkdirSync(OUT, { recursive: true });
const T0 = Date.now(), say = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(0).padStart(4) + 's', ...a);
const PAIRS = [{ id: 'join_chair', old: 'prop.hm_armchair', now: 'kit.sofa.armchair' }, { id: 'join_cupboard', old: 'prop.hh_cupboard_drawers', now: 'kit.cabinet.sink_mirror' }];
const MARK = '{from:"prop.town_fence"', MORE = PAIRS.map((p) => `{from:"${p.old}",model:"${p.now}",variant:0,scale:1},`).join('');
const GROUND = /(<\.06\?[\w$]+:)\.05(;if\([\w$]+<=[\w$]+-[\w$]+\+1e-6)/g; // the ground under a floor's rim: 5 cm under its top, in the newer page 35 cm
const kids = []; process.on('exit', () => { for (const k of kids) try { process.kill(-k.pid); } catch { /* gone */ } }); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
if (!(await fetch(`http://127.0.0.1:${HUB}/`).then(() => true, () => false))) kids.push(spawn('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { env: { ...process.env, PORT: String(HUB), HOST: '127.0.0.1' }, stdio: 'ignore', detached: true }));
for (let i = 0; i < 240 && !(await fetch(`http://127.0.0.1:${HUB}/`).then(() => true, () => false)); i++) await sleep(250);
const browser = await chromium.launch({ executablePath: E.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--autoplay-policy=no-user-gesture-required'] });
const mapText = readFileSync(E.MAP ?? new URL('./join-map.json', import.meta.url), 'utf8');
async function open(name, newer) {
  const ctx = await browser.newContext({ viewport: { width: 320, height: 180 } }); const o = { name, newer, changed: new Set(), errors: [] };
  await ctx.route(/\.js(\?|$)/, async (r) => {
    const u = r.request().url(); if (/phase0_arena-[^/]*\.js/.test(u)) return r.fulfill({ status: 200, contentType: 'text/javascript', body: `const m=JSON.parse(${JSON.stringify(mapText)});export{m as default}` });
    if (!newer) return r.continue(); const res = await r.fetch(); let b = await res.text(); const file = new URL(u).pathname.split('/').at(-1);
    if (b.includes(MARK)) { b = b.replaceAll(MARK, MORE + MARK); o.changed.add(`${file}: table`); } if (RULE && GROUND.test(b)) { GROUND.lastIndex = 0; b = b.replace(GROUND, '$1.35$2'); o.changed.add(`${file}: ground`); }
    return r.fulfill({ response: res, body: b });
  });
  await ctx.addInitScript((n) => { localStorage.setItem('cs.name', n); localStorage.setItem('tiletrigger.graphics', 'low'); localStorage.setItem('tiletrigger.renderScale', 'performance'); }, name); o.page = await ctx.newPage(); o.page.on('pageerror', (e) => o.errors.push(e.message.slice(0, 200))); return o;
}
const inPlay = () => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() !== 'waiting' && window.__cs.phase() !== 'countdown';
const host = await open('Host', NEWER === 'host'), friend = await open('Friend', NEWER === 'friend'); const hub = `&hub=127.0.0.1:${HUB}`;
const sim = (fn, arg) => host.page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
await host.page.goto(`${HOST}/?offline=arena${hub}`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await host.page.waitForFunction(inPlay, null, { timeout: 90000 });
// No end, the bots stood in a far corner without a will of their own, nobody dies.
await sim((m) => { m.rules.scoreLimit = 0; m.phaseEndTick = Infinity; const calm = () => { let i = 0; for (const c of m.combatants()) { if (c.kind === 'bot') { c.bot = undefined; if (!c.keep) c.move = { ...c.move, pos: { x: 60 + 2 * i++, y: c.move.pos.y, z: 60 } }; } else c.health = c.maxHealth; } }; calm(); self.__calm = setInterval(calm, 200); });
const hasCode = () => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? ''); for (let i = 0; i < 3; i++) { await host.page.evaluate(() => document.getElementById('host-game').click()); if (await host.page.waitForFunction(hasCode, null, { timeout: 25000 }).then(() => true, () => false)) break; }
const code = await host.page.evaluate(() => document.querySelector('#host-info .host-code b').textContent);
await friend.page.goto(`${FRIEND}/?join=${code}${hub}`, { waitUntil: 'domcontentloaded', timeout: 60000 }); await friend.page.waitForFunction(inPlay, null, { timeout: 90000 }); const slot = await friend.page.evaluate(() => window.__cs.slot);
say(`${LABEL}: both in play; the newer page: ${NEWER}${RULE && NEWER !== 'none' ? ', its ground rule too' : ''}; scripts changed: ${[...host.changed, ...friend.changed].join(', ') || 'none'}`);
const parts = async () => [await sim((m) => m.physics.propParts?.size ?? 0), await friend.page.evaluate(() => window.__cs.local.physics.propParts?.size ?? 0)]; let last = await parts(); for (let i = 0; i < 12; i++) { await sleep(700); const p = await parts(); if (i > 2 && p.join() === last.join()) break; last = p; } say('  pieces with a shot shape of their own, host and friend:', last.join(' and '));
// While measuring neither page draws its scene (software drawing manages a few pictures a second): each runs its loop, prediction and link at full rate, as on a real machine.
const rest = (o, on) => o.page.evaluate((on) => { const s = window.__cs.view.scene; if (on) s.render = () => {}; else delete s.render; }, on); await rest(host, true); await rest(friend, true);
const R = { label: LABEL, newer: NEWER, rule: RULE, changed: [...host.changed, ...friend.changed], pairs: {} };

// 1. The pieces by name, and their boxes as each side's own physics feels them (rays against the boxes alone, from four sides and from above).
const feel = `(ph, at) => { const hit = (o, d) => { const h = ph.raycastBoxes(o, d, 3); return h ? h.dist : null; }; const y = at.y, out = {}; const face = (dx, dz) => { let best = null; for (const h of [0.12, 0.3, 0.5, 0.7, 0.85]) for (const s of [-0.3, -0.15, 0, 0.15, 0.3]) { const o = { x: at.x + dx * 2.5 + (dz ? s : 0), y: y + h, z: at.z + dz * 2.5 + (dx ? s : 0) }; const d = hit(o, { x: -dx, y: 0, z: -dz }); if (d !== null) best = Math.max(best ?? -9, 2.5 - d); } return best; }; out.east = face(1, 0); out.west = face(-1, 0); out.north = face(0, 1); out.south = face(0, -1); let top = 0; for (let x = -0.9; x <= 0.9; x += 0.1) for (let z = -0.9; z <= 0.9; z += 0.1) { const h = ph.raycastBoxes({ x: at.x + x, y: y + 2.5, z: at.z + z }, { x: 0, y: -1, z: 0 }, 2.45); if (h) top = Math.max(top, 2.5 - h.dist); } out.top = top; for (const k in out) out[k] = out[k] === null ? null : +(out[k] * 100).toFixed(1); return out; }`;
// 2. Rounds along its edges: rays of the game's own shot test (the drawn shape stops them), from the front and the side, every 2 cm across and up; how far each gets.
const shots = `(ph, at) => { const rows = []; for (const [dx, dz] of [[0, 1], [1, 0]]) for (let h = 0.06; h < 1.2; h += 0.04) for (let s = -0.95; s <= 0.951; s += 0.02) { const o = { x: at.x + dx * 3 + (dz ? s : 0), y: at.y + h, z: at.z + dz * 3 + (dx ? s : 0) }; const r = ph.raycastHit(o, { x: -dx, y: 0, z: -dz }, 6); rows.push(r && r.dist < 5.9 ? +(r.dist * 100).toFixed(1) : null); } return rows; }`;
for (const p of PAIRS) {
  const onHost = await sim(`(m, me, [id, feel, shots]) => { const e = m.map.entities.find((x) => x.id === id); const at = { x: e.position[0], y: e.position[1], z: e.position[2] }; return { model: e.model, at, boxes: m.geometry.filter((b) => b.sourceId === id).map((b) => [b.min, b.max].map((v) => v.map((n) => +n.toFixed(3)))), feel: eval(feel)(m.physics, at), shots: eval(shots)(m.physics, at) }; }`, [p.id, feel, shots]);
  const onFriend = await friend.page.evaluate(([id, feel, shots]) => { const e = window.__cs.local.physics.propMap.entities.find((x) => x.id === id); const at = { x: e.position[0], y: e.position[1], z: e.position[2] }, ph = window.__cs.local.physics; return { model: e.model, at, feel: eval(feel)(ph, at), shots: eval(shots)(ph, at) }; }, [p.id, feel, shots]);
  const n = onHost.shots.length; let only = { host: 0, friend: 0, apart: 0 }, both = 0; const free = []; onHost.shots.forEach((d, i) => { const f = onFriend.shots[i]; if (d !== null && f !== null) { both++; if (Math.abs(d - f) > 1) only.apart++; } else if (d !== null) { only.host++; free.push(i); } else if (f !== null) only.friend++; });
  R.pairs[p.id] = { host: { model: onHost.model, boxes: onHost.boxes, feel: onHost.feel }, friend: { model: onFriend.model, feel: onFriend.feel }, at: onHost.at, rays: n, stoppedOnlyOnHost: only.host, stoppedOnlyOnFriend: only.friend, bothButOver1cmApart: only.apart, stoppedOnBoth: both };
  say(`  ${p.id}: host plays ${onHost.model}, friend ${onFriend.model}`); say(`     felt from its middle in cm, host ${JSON.stringify(onHost.feel)} · friend ${JSON.stringify(onFriend.feel)}`); say(`     ${n} rounds along it: stopped only on the host ${only.host}, only on the friend's page ${only.friend}, on both ${both}, of these more than 1 cm apart ${only.apart}`);
  p.at = onHost.at; p.free = free;
}
// 3. The ground: every height of the two maps, one against the other.
const hg = await sim((m) => ({ h: m.map.terrain?.heights ?? null, o: m.map.terrain?.origin, s: m.map.terrain?.spacing, c: m.map.terrain?.cols })), fg = await friend.page.evaluate(() => ({ h: window.__cs.local.physics.propMap.terrain?.heights ?? null })); let off = 0, most = 0; const where = []; hg.h?.forEach((v, i) => { const d = fg.h[i] - v; if (d) { off++; most = Math.max(most, Math.abs(d)); if (where.length < 6) where.push([hg.o[0] + (i % hg.c) * hg.s, hg.o[1] + Math.floor(i / hg.c) * hg.s, d]); } }); R.ground = { points: hg.h?.length, off, mostCm: most, where }; say(`  the ground: ${off} of ${hg.h?.length} points differ, by up to ${most} cm ${JSON.stringify(where)}`);

// 4. Walking. The friend is put somewhere by the host, faces the piece and holds forward. `own`: the host's answers held back, so the page shows where its own prediction alone comes to rest.
const put = async (x, y, z) => { await sim((m, me, [slot, p]) => { const c = m.combatants().find((q) => q.slot === slot); c.move = { ...c.move, pos: { x: p[0], y: p[1], z: p[2] }, velY: 0, vx: 0, vz: 0 }; }, [slot, [x, y, z]]); await friend.page.waitForFunction(([x, z]) => { const p = window.__cs.local.state.pos; return Math.hypot(p.x - x, p.z - z) < 0.05; }, [x, z], { timeout: 15000 }); await sleep(250); };
const hostPos = () => sim((m, me, slot) => { const p = m.combatants().find((q) => q.slot === slot).move.pos; return [p.x, p.y, p.z]; }, slot);
const walk = (yaw, ms, own) => friend.page.evaluate(async ([yaw, ms, own]) => {
  const L = window.__cs.local, real = Object.getPrototypeOf(L).reconcile, now = () => { const p = L.state.pos, d = L.renderPos(1); return [p.x, p.y, p.z, d.x, d.y, d.z]; }; window.__cs.input.yaw = yaw; window.__cs.input.pitch = 0;
  const track = [], words = [], t0 = performance.now(); let on = true;
  // Each word of the host's: where the page had the player before it, where the host has them, and where they stand after it (the inputs still on their way played again).
  L.reconcile = own ? () => {} : function (...a) { const b = { ...this.state.pos }; real.apply(this, a); const p = this.state.pos, w = a[0].p; words.push([Math.round(performance.now() - t0), b.x, b.z, w[0], w[2], p.x, p.z]); };
  const tick = () => { track.push([Math.round(performance.now() - t0), ...now()]); if (on) requestAnimationFrame(tick); }; window.__autoInput = { forward: 1 }; requestAnimationFrame(tick);
  await new Promise((r) => setTimeout(r, ms)); const held = now(); window.__autoInput = { forward: 0 }; await new Promise((r) => setTimeout(r, 350)); on = false; const rest = now(); return { held, rest, track, words };
}, [yaw, ms, own]);
const release = () => friend.page.evaluate(() => { delete window.__cs.local.reconcile; }); const SIDES = { south: [0, -1], north: [0, 1], west: [-1, 0], east: [1, 0] }; const cm = (v) => +(v * 100).toFixed(1);
for (const p of PAIRS) {
  const r = (R.pairs[p.id].walk = {}); for (const [side, [dx, dz]] of Object.entries(SIDES)) {
    const at = [p.at.x + dx * 2.4, p.at.y + 0.02, p.at.z + dz * 2.4], yaw = Math.atan2(-dx, -dz); const along = (q) => (dx ? (q[0] - p.at.x) * dx : (q[2] - p.at.z) * dz);
    await put(...at); const own = await walk(yaw, 1100, true); const hostOwn = await hostPos(); await release();
    await put(...at); const live = await walk(yaw, 1800, false); await sleep(200); const hostLive = await hostPos(); const during = (l) => l.filter((t) => t[0] > 900 && t[0] < 1800), span = (l) => (l.length ? [cm(Math.min(...l)), cm(Math.max(...l))] : [null, null]);
    const seen = during(live.track).map((t) => along([t[4], 0, t[6]])), words = during(live.words), push = words.map((w) => Math.hypot(w[1] - w[5], w[2] - w[6])), word = words.map((w) => along([w[3], 0, w[4]]));
    r[side] = { host: cm(along(hostOwn)), friendOwn: cm(along(own.rest)), live: { hostSays: span(word), drawn: span(seen), pictures: seen.length, words: words.length, moved: words.length ? cm(Math.max(...push)) : null, restHost: cm(along(hostLive)), restFriend: cm(along(live.rest)) } }; const v = r[side].live;
    say(`  ${p.id} from the ${side}: rests ${r[side].host} cm from its middle on the host, ${r[side].friendOwn} in the friend's own prediction (${(r[side].friendOwn - r[side].host).toFixed(1)}); played on against it for 0.9 s: the host says ${v.hostSays.join(' to ')}, the friend's view stands ${v.drawn.join(' to ')} (${v.pictures} pictures, ${v.words} words, moved by up to ${v.moved} cm); let go: ${v.restHost} and ${v.restFriend}`);
  }
}
// 5. Over the floor's rim: from outside (west) to its middle, and standing at the rim.
{
  const y = await sim((m) => m.map.entities.find((e) => e.id === 'join_floor').position[1] + 0.2); const g = (x, z) => sim((m, me, [x, z]) => { const h = m.physics.raycastWorld({ x, y: 6, z }, { x: 0, y: -1, z: 0 }, 20); return h === null ? null : 6 - (h.dist ?? h); }, [x, z]);
  const a = await g(13.5, 0); await put(13.5, a + 0.03, 0); const own = await walk(Math.PI / 2, 1500, true); const h1 = await hostPos(); await release();
  const lowest = Math.min(...own.track.map((t) => t[2])); await put(15.7, (await g(15.7, 0)) + 0.03, 0); await friend.page.evaluate(() => { window.__cs.local.reconcile = () => {}; }); await sleep(900); const standF = await friend.page.evaluate(() => { const p = window.__cs.local.state.pos; return [p.x, p.y, p.z]; }), standH = await hostPos(); await release();
  R.rim = { floorTop: cm(y), host: h1.map(cm), friendOwn: own.rest.slice(0, 3).map(cm), lowestOnTheWayFriend: cm(lowest), standing: { host: cm(standH[1]), friendOwn: cm(standF[1]) } }; say(`  onto the floor (top ${cm(y)} cm): after the same steps the host has the friend at ${JSON.stringify(h1.map(cm))}, its own prediction at ${JSON.stringify(R.rim.friendOwn)}, lowest on the way ${cm(lowest)}; standing at the rim ${cm(standH[1])} and ${cm(standF[1])}`);
}
// 6. Real rounds: the friend fires a pistol from 3 m at points along the pieces' edges. Where its own page draws each round ending, and the surfaces the match says it went through and stopped at (game/ownRounds.ts: holes kept, slid, dropped, drawn).
{
  await sim((m, me, slot) => { const c = m.combatants().find((q) => q.slot === slot); const [code, w] = [...me.weapons].find(([, w]) => w.def.id === 'core.pistol') ?? [...me.weapons][0]; c.weapons.set(code, { ...w, mag: 200, reserve: 200 }); c.current = code; c.raiseTicks = 0; return w.def.id; }, slot).then((id) => say('  the friend holds', id));
  await friend.page.evaluate(() => { const own = window.__cs.ownRounds; window.__r = []; const fired = own.fired.bind(own), shot = own.shot.bind(own); own.fired = (seq, trig, ends, now) => { window.__r.push({ seq, ends: ends.map((e) => [e.x, e.y, e.z]) }); return fired(seq, trig, ends, now); }; own.shot = (q, trig, stops, marks, now) => { const r = window.__r.find((x) => x.seq === q) ?? window.__r.filter((x) => !x.stops && x.seq <= q).pop(); if (r) { r.marks = marks.map((m) => [m.x, m.y, m.z]); r.stops = stops.map((s) => [s.kind, s.at ? [s.at.x, s.at.y, s.at.z] : null]); } return shot(q, trig, stops, marks, now); }; });
  await sleep(1200); R.rounds = {};
  for (const p of PAIRS) {
    await put(p.at.x, p.at.y + 0.02, p.at.z + 3); const t0 = await friend.page.evaluate(() => ({ ...window.__cs.ownRounds.tally })), n0 = await friend.page.evaluate(() => window.__r.length);
    const aims = p.id === 'join_chair' ? [[0, 1.12], [0, 1.0], [0.35, 0.95], [-0.35, 0.95], [0.6, 0.55], [-0.6, 0.55], [0.7, 0.3], [-0.7, 0.3], [0, 0.6], [0.2, 0.3]] : [[0, 0.86], [0.3, 0.86], [-0.3, 0.86], [0.44, 0.6], [-0.44, 0.6], [0.44, 0.3], [-0.44, 0.3], [0, 0.5], [0.2, 0.7], [0, 0.94]];
    for (const [sx, h] of aims) {
      await friend.page.evaluate(([x, y, z]) => { const cs = window.__cs, e = cs.local.eye, d = { x: x - e.x, y: y - e.y, z: z - e.z }; cs.input.yaw = Math.atan2(d.x, d.z); cs.input.pitch = Math.atan2(d.y, Math.hypot(d.x, d.z)); }, [p.at.x + sx, p.at.y + h, p.at.z]);
      await friend.page.waitForFunction(() => { const l = window.__cs.local; return l.fireCooldown === 0 && !l.semiLatch; }, null, { timeout: 8000 }).catch(() => {}); await sleep(450); const had = await friend.page.evaluate(() => ((window.__autoInput = { forward: 0, buttons: 2 }), window.__r.length));
      await friend.page.waitForFunction((n) => window.__r.length > n, had, { timeout: 5000 }).catch(() => {}); await friend.page.evaluate(() => (window.__autoInput = { forward: 0, buttons: 0 })); await friend.page.waitForFunction(() => window.__r.at(-1)?.stops, null, { timeout: 4000 }).catch(() => {});
    }
    await sleep(400); const got = await friend.page.evaluate((n) => window.__r.slice(n), n0), t1 = await friend.page.evaluate(() => ({ ...window.__cs.ownRounds.tally })); const rows = got.map((r) => { const e = r.ends[0], s = r.stops?.[0]; const all = [...(r.marks ?? []), ...(s?.[1] ? [s[1]] : [])], far = (q) => Math.hypot(e[0] - q[0], e[1] - q[1], e[2] - q[2]) * 100; return { drawn: e && e.map((v) => +v.toFixed(3)), match: all.map((q) => q.map((v) => +v.toFixed(3))), kind: s?.[0], apart: all.length ? +Math.min(...all.map(far)).toFixed(1) : null }; });
    const tally = Object.fromEntries(Object.keys(t1).map((k) => [k, t1[k] - t0[k]])); R.rounds[p.id] = { rows, tally }; const known = rows.filter((r) => r.apart !== null); say(`  ${p.id}: ${rows.length} real rounds; from the page's hole to the nearest surface the match names more than 5 cm: ${known.filter((r) => r.apart > 5).length} of ${known.length}; cm: ${known.map((r) => r.apart).join(' ')}; holes ${JSON.stringify(tally)}`);
  }
}
// 7. What each one sees: the host's player and the friend's at the same place, in turn.
for (const p of PAIRS) {
  const at = [p.at.x + 1.5, p.at.y + 0.02, p.at.z + 2.3], yaw = Math.atan2(-1.5, -2.3); const see = async (o, who) => { await rest(o, false); await o.page.setViewportSize({ width: 960, height: 540 }); await o.page.evaluate((y) => { window.__cs.input.yaw = y; window.__cs.input.pitch = -0.42; }, yaw); await sleep(1500); await o.page.evaluate((y) => { window.__cs.input.yaw = y; window.__cs.input.pitch = -0.42; }, yaw); await sleep(300); await o.page.screenshot({ path: `${OUT}/${LABEL}-${p.id}-${who}.png` }); await o.page.setViewportSize({ width: 320, height: 180 }); await rest(o, true); };
  await put(...at); await see(friend, 'friend'); await put(at[0] + 30, at[1], at[2] + 30); await sim((m, me, q) => { me.move = { ...me.move, pos: { x: q[0], y: q[1], z: q[2] }, velY: 0 }; }, at); await sleep(400); await see(host, 'host'); await sim((m, me) => { me.move = { ...me.move, pos: { x: 40, y: me.move.pos.y + 0.05, z: 40 }, velY: 0 }; });
}
R.errors = [...host.errors, ...friend.errors]; writeFileSync(`${OUT}/${LABEL}.json`, JSON.stringify(R, null, 1)); say('page errors:', R.errors.length ? JSON.stringify(R.errors.slice(0, 4)) : 'none'); say('done'); await browser.close(); process.exit(0);
