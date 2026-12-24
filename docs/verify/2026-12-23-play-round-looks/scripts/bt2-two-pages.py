p='/tmp/claude-0/s/241210449632/scratchpad/wt-next4/e2e/'
s=open(p+'run.mjs').read()
f=r'''
async function bt2Flow(browser) {
  const PEER_PORT = await pickPort('E2E_PEER_PORT', 9077);
  start('pnpm', ['--filter', '@tiletrigger/server', 'hub'], { PORT: String(PEER_PORT), HOST: '127.0.0.1' });
  await sleep(5000);
  const dir = process.env.BT2_DIR;
  const peer = `&hub=127.0.0.1:${PEER_PORT}`;
  const mk = async (name) => { const c = await browser.newContext({ viewport: { width: 640, height: 360 } }); await c.addInitScript((n) => { localStorage.setItem('cs.name', n); localStorage.setItem('tiletrigger.graphics', 'low'); }, name); const p = await c.newPage(); p.on('pageerror', (e) => console.log('ERR', name, e.message)); return p; };
  const host = await mk('Holder');
  await host.goto(`${CLIENT}/?offline=iron_coast&gamemode=core.breakthrough&bots=1&name=Holder${peer}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await host.waitForFunction(() => window.__cs?.local?.inventory?.size > 0 && window.__sim, null, { timeout: 120000 });
  await host.waitForTimeout(8000);
  for (let i = 0; i < 3; i++) { await host.evaluate(() => document.getElementById('host-game').click()); if (await host.waitForFunction(() => /[A-Z0-9]{6}/.test(document.querySelector('#host-info .host-code b')?.textContent ?? ''), null, { timeout: 30000 }).then(() => true, () => false)) break; }
  console.log('STATE', JSON.stringify(await host.evaluate(() => ({ ph: window.__cs.phase(), info: document.getElementById('host-info')?.textContent, btn: document.getElementById('host-game')?.outerHTML }))));
  const code = await host.evaluate(() => document.querySelector('#host-info .host-code b').textContent);
  const join = async (p) => { await p.goto(`${CLIENT}/?join=${code}${peer}&test=1`, { waitUntil: 'domcontentloaded', timeout: 60000 }); console.log('joined', JSON.stringify(await joinOutcome(p, 120000, { host }))); };
  const friend = await mk('Friend');
  await host.evaluate(() => { console.log(window.__cs.transport.host({ c: 'bots', fill: 1 })); });
  await host.waitForTimeout(3000);
  console.log('AFTER BOTS', JSON.stringify(await sim(host, (m) => [m.phase, m.combatants().map((c) => c.name)])));
  await join(friend);
  await host.waitForFunction(() => window.__cs.phase() === 'playing' && window.__sim.eval('(m) => m.phase === "playing" && m.combatants().filter((c) => c.kind === "human").length === 2'), null, { timeout: 120000, polling: 500 });
  await host.waitForTimeout(3000);
  // Frames without the drawing: the pages keep up, their HUDs run on. (Pictures draw.)
  const draw = (p, on) => p.evaluate((on) => { const sc = window.__cs.view.scene; if (on) delete sc.render; else sc.render = () => {}; }, on);
  await draw(host, false); await draw(friend, false);
  await friend.waitForTimeout(3000);
  await sim(host, (m) => {
    m.rules.teamSizes = [3, 3];
    const f = m.combatants().find((c) => c.name === 'Friend'); const h = m.combatants().find((c) => c.name === 'Holder');
    if (f.faction === h.faction) m.joinTeam(f, m.teams.find((t) => t.id !== h.faction).id);
  });
  await friend.waitForTimeout(3000);
  // The friend's side attacks.
  const setup = await sim(host, (m) => {
    const f = m.combatants().find((c) => c.name === 'Friend');
    const h = m.combatants().find((c) => c.name === 'Holder');
    const ai = m.teams.findIndex((t) => t.id === f.faction);
    Object.defineProperty(m.mode, 'attackIndex', { get: () => ai, configurable: true });
    m.mode.startRound();
    m.phaseEndTick = Infinity;
    for (const c of m.combatants()) c.shieldUntil = 0;
    globalThis.__bt = [];
    setInterval(() => { const M = m.mode; const a = m.combatants().find((c) => c.name === 'Friend'); globalThis.__bt.push([Date.now(), M.pool, a ? (a.alive ? 'up' : a.respawnTick === Infinity ? 'waits' : 'due ' + ((a.respawnTick - m.tick) / 60).toFixed(1)) : 'away', M.outcome, +((M.clockEnd - m.tick) / 60).toFixed(1)]); }, 50);
    return { sides: m.combatants().map((c) => [c.name, c.faction]), attackers: m.mode.attackers, delay: m.rules.respawnDelayTicks / 60, pool: m.mode.pool, targets: [...m.teamTargets()] };
  });
  console.log('SETUP', JSON.stringify(setup));
  const watch = (p) => p.evaluate(() => { window.__b2 = []; let was = ''; setInterval(() => { const vis = (e) => e && !e.hidden && getComputedStyle(e).visibility !== 'hidden' ? e.textContent.trim().replace(/\s+/g, ' ') : ''; const cs = window.__cs; const now = JSON.stringify([vis(document.getElementById('banner')), vis(document.getElementById('mode-status')), document.getElementById('timer')?.textContent ?? '', !!cs.local?.alive, !!cs.spec?.()?.spectator]); const key = now.replace(/"\d+:\d+"/, ''); if (key !== was) { was = key; window.__b2.push([Date.now(), ...JSON.parse(now)]); } }, 50); });
  await watch(host); await watch(friend);
  const reset = async (pool) => {
    await sim(host, (m, me, pool) => { m.mode.startRound(); m.mode.pool = pool; for (const c of m.combatants()) { c.shieldUntil = 0; } }, pool);
    await host.waitForFunction(() => window.__sim.eval('(m) => { const c = m.combatants().find((x) => x.name === "Friend"); return m.combatants().length === 2 && !!c && c.alive; }'), null, { timeout: 60000, polling: 200 });
    await sim(host, (m, me, pool) => { m.mode.pool = pool; for (const c of m.combatants()) c.shieldUntil = 0; }, pool);
    await friend.waitForFunction(() => window.__cs.local?.alive, null, { timeout: 60000 }); await friend.waitForTimeout(1500);
  };
  const dump = async (what, from) => {
    const h = (await sim(host, () => globalThis.__bt)).filter((r) => r[0] >= from);
    const out = []; let w = ''; for (const r of h) { const k = JSON.stringify([r[1], r[2].split(' ')[0], r[3]]); if (k !== w) { w = k; out.push([((r[0] - from) / 1000).toFixed(2), ...r.slice(1)]); } }
    console.log(`\n== ${what}\nMATCH ${out.map((r) => JSON.stringify(r)).join(' ')}`);
    for (const [n, p] of [['FRIEND', friend], ['HOST', host]]) { const v = await p.evaluate(() => window.__b2); const last = v.filter((r) => r[0] < from).slice(-1); console.log(`${n} ${[...last, ...v.filter((r) => r[0] >= from)].map((r) => JSON.stringify([((r[0] - from) / 1000).toFixed(2), ...r.slice(1)])).join('\n   ')}`); }
  };
  const kill = () => sim(host, (m) => { const c = m.combatants().find((x) => x.name === 'Friend'); c.shieldUntil = 0; m.kill(c, null, 'core.rifle'); });
  const pics = async (k) => { await draw(friend, true); await draw(host, true); await friend.waitForTimeout(1500); await friend.screenshot({ path: `${dir}/${k}-friend.png` }); await host.screenshot({ path: `${dir}/${k}-host.png` }); await draw(friend, false); await draw(host, false); };
  let t;
  for (const secs of []) {
    await reset(1); await sim(host, (m, me, s) => void (m.rules.respawnDelayTicks = s * 60), secs);
    const t = await host.evaluate(() => Date.now());
    await kill(); await friend.waitForTimeout(300);
    await friend.addInitScript(() => { if (window.__early) return; window.__early = []; let was = ''; setInterval(() => { const b = document.getElementById('banner'), l = document.getElementById('loading-screen'); const now = JSON.stringify([b?.textContent ?? '', !!l && !l.hidden, document.getElementById('mode-status')?.textContent ?? '', !!window.__cs?.local?.alive]); if (now !== was) { was = now; window.__early.push([Date.now(), ...JSON.parse(now)]); } }, 50); });
    await join(friend); await draw(friend, false); await friend.waitForFunction(() => window.__cs.local?.alive, null, { timeout: 60000 }); await friend.waitForTimeout(500);
    const h = (await sim(host, () => globalThis.__bt)).filter((r) => r[0] >= t); let w = ''; const out = []; for (const r of h) { const k = JSON.stringify([r[1], r[2].split(' ')[0]]); if (k !== w) { w = k; out.push([((r[0] - t) / 1000).toFixed(2), ...r.slice(1, 4)]); } }
    console.log(`\n== (b) respawn ${secs} s, 1 left, falls, reload 0.3 s later\nMATCH ${out.map((r) => JSON.stringify(r)).join(' ')}\nFRIEND ${(await friend.evaluate(() => window.__early)).map((r) => JSON.stringify([((r[0] - t) / 1000).toFixed(2), ...r.slice(1)])).join('\n   ')}`);
    await watch(friend);
  }
  await sim(host, (m) => void (m.rules.respawnDelayTicks = 240));
  await host.setViewportSize({ width: 1280, height: 720 });
  // (c) nobody attacks.
  for (const pool of [5]) {
    await reset(pool);
    t = await host.evaluate(() => Date.now());
    await friend.evaluate(() => window.__cs.spectate(true)); await host.waitForTimeout(6000); await pics(`c${pool}`);
    await draw(host, true);
    await host.evaluate(() => { const el = document.getElementById('mode-status'); window.__mock = setInterval(() => { if (!el.textContent.includes('Nobody attacks')) { const d = document.createElement('span'); d.className = 'ms'; d.innerHTML = '<em>Nobody attacks: the clock waits</em>'; el.append(d); } }, 5); });
    await host.waitForTimeout(1500); await host.screenshot({ path: `${dir}/c5-mock.png` }); console.log('STATUS', await host.evaluate(() => document.getElementById('mode-status').innerHTML)); await host.waitForTimeout(7000);
    const clock = (await sim(host, () => globalThis.__bt)).filter((r) => r[0] >= t + 1000).map((r) => r[4]);
    await dump(`(c) the attack left empty, ${pool} left`, t); console.log('CLOCK', clock[0], clock[Math.floor(clock.length / 2)], clock.at(-1));
    if (pool) { await friend.evaluate(() => window.__cs.spectate(false)); await friend.waitForTimeout(6000); await dump('(c) back again', t + 13000); }
    else { await pics('c0-end'); }
  }
}
'''
at=s.index("async function hostgameFlow(browser) {")
s=s[:at]+f.lstrip()+"\n"+s[at:]
s=s.replace("hostgame: hostgameFlow","hostgame: bt2Flow")
open(p+'run-bt2.mjs','w').write(s)
