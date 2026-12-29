// RUNWAY-COPY, "Recover and reuse": Runway Nine's gate 9 lockout built by hand in MapMaker on a blank map: a room, a door in
// its wall, a button beside it and the rule's nine actions, all by the cards and lists a map maker has; a wall's finish changed,
// undone and redone; saved, exported, opened from the file on another computer (a second, empty browser profile), tested there
// and played in Custom match. The rule is compared with the one in maps/runway_nine.json; both waits are timed by the match's ticks.
// node gate9.mjs <base url> <out dir> <tree with maps/runway_nine.json>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { chromium } from '/home/user/wt-check/node_modules/playwright/index.mjs';
const [BASE, OUT, TREE] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const T0 = Date.now();
let good = 0, bad = 0;
const log = (...a) => console.log(String(Math.round((Date.now() - T0) / 1000)).padStart(4), 's', ...a);
const check = (ok, what) => { ok ? good++ : bad++; log(ok ? 'ok  ' : 'FAIL', what); return !!ok; };
const errors = [];
const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const open = async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => void d.accept());
  return { context, page };
};
const settle = (page, n = 4) => page.evaluate((n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f(); }), n);
const shot = (page, name) => page.screenshot({ path: `${OUT}/${name}.png`, timeout: 90000 }).catch((e) => log('no picture', name, e.message.split('\n')[0]));
const doc = (page) => page.evaluate(() => structuredClone(window.__editor.doc));
const fileItem = async (page, id) => { if ((await page.getAttribute('#ed-file-btn', 'aria-expanded')) !== 'true') await page.click('#ed-file-btn'); await page.click(`#${id}`); };
const look = async (page, from, to) => {
  await page.evaluate(([f, t]) => {
    const v = window.__editor.view;
    v.camera.position.set(f[0], f[1], f[2]);
    v.yaw = Math.atan2(t[0] - f[0], t[2] - f[2]);
    v.pitch = Math.atan2(t[1] - f[1], Math.hypot(t[0] - f[0], t[2] - f[2]));
    v.applyCamera();
  }, [from, to]);
  await settle(page);
};
const at = (page, p) => page.evaluate((q) => window.__editor.view.projectInView({ x: q[0], y: q[1], z: q[2] }), p);
/** A click of the real pointer on a point of the world. */
const clickAt = async (page, p) => { const s = await at(page, p); await page.mouse.move(s.x - 3, s.y); await settle(page, 2); await page.mouse.move(s.x, s.y); await settle(page, 2); await page.mouse.click(s.x, s.y); await settle(page); };
const drag = async (page, a, b) => {
  const [p, q] = [await at(page, a), await at(page, b)];
  await page.mouse.move(p.x, p.y); await settle(page, 2); await page.mouse.down();
  for (let i = 1; i <= 6; i++) { await page.mouse.move(p.x + ((q.x - p.x) * i) / 6, p.y + ((q.y - p.y) * i) / 6); await settle(page, 1); }
  await page.mouse.up(); await settle(page);
};
/** A card of the asset browser, its workspace and tab first. */
const card = async (page, tool) => {
  await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    const pane = el?.closest('.ed-pane')?.dataset.pane;
    const tab = document.querySelector(`#ed-pal-tabs [data-pane="${pane}"]`);
    if (tab) { document.querySelector(`#ed-modes [data-ws="${tab.dataset.ws}"]`)?.click(); tab.click(); }
    const group = el?.closest('.ed-group');
    if (group && !group.classList.contains('open')) group.querySelector('.ed-group-head')?.click();
  }, `[data-tool="${tool}"]`);
  await settle(page);
  await page.click(`[data-tool="${tool}"]`);
};
const inspector = (page, label) => page.locator('#ed-inspector .row').filter({ hasText: label }).locator('input').first();

/** The original's rule, its two targets by what they are. */
const original = JSON.parse(readFileSync(`${TREE}/maps/runway_nine.json`, 'utf8'));
const theirs = original.logic.rules.find((r) => r.id === 'rule_gate');
const button0 = original.entities.find((e) => e.id === 'btn_gate');
const says = (rule, button, door) => ({
  name: rule.name, enabled: rule.enabled, once: rule.once, when: rule.when.event, by: rule.when.target === button ? 'the button' : rule.when.target, if: rule.if.length,
  // (What an action doesn't use isn't said: the rules panel leaves words and numbers of a changed line behind.)
  do: rule.do.map((a) => [a.type, a.target === button ? 'the button' : a.target === door ? 'the door' : a.target, ['wait', 'message'].includes(a.type) ? a.value : null, a.type === 'message' ? a.text : null, a.state || null].filter((x) => x !== null).join(' · ')),
});

// ---------------------------------------------------------------- built by hand on a blank map
let { context, page } = await open();
await page.goto(`${BASE}/?mode=editor&test=1`, { timeout: 120000 });
await page.waitForFunction(() => window.__editor, null, { timeout: 240000 });
log('MapMaker is open');
await fileItem(page, 'ed-new');
await page.click('#ed-new-sizes [data-size="96"]');
await page.selectOption('#ed-new-start', 'empty');
await page.click('#ed-new-create');
await page.waitForFunction(() => window.__editor.doc.terrain?.cols > 1);
let d = await doc(page);
check(!d.classicStructure.tiles.length && !(d.setPieces ?? []).length && !d.logic.rules.length, `a blank map: ${d.classicStructure.tiles.length} tiles, ${(d.setPieces ?? []).length} structures, ${d.logic.rules.length} rules, ${d.entities.length} things (${d.entities.map((e) => e.kind).join(' ')})`);
await look(page, [14, 9, -15], [14, 1, 2]);
await card(page, 'build:room');
await drag(page, [10, 0, 2], [18, 0, 6]);
await page.keyboard.press('Escape');
await page.click('#ed-tb-select');
await settle(page);
d = await doc(page);
check((d.setPieces ?? []).length === 1, `a room drawn over the ground (${(d.setPieces ?? []).length} building)`);
await look(page, [14, 4, -11], [14, 1.6, 0]);
await clickAt(page, [14, 2.6, 0]);
await page.waitForSelector('#ed-wall-card');
log('the wall picked:', (await page.textContent('#ed-wall-where')) ?? '');
await page.click('#ed-wall-quick [data-opening="door"]');
await settle(page);
await clickAt(page, [14, 1.4, 0]);
await page.waitForSelector('#ed-wall-door-kind');
await page.selectOption('#ed-wall-door-kind', 'sliding');
await settle(page);
const named = await page.evaluate(() => ({ id: document.getElementById('ed-wall-door-id')?.title ?? null, says: document.getElementById('ed-wall-door-id')?.textContent ?? null, opens: document.getElementById('ed-wall-door-opens')?.value ?? null }));
const DOOR = named.id;
check(!!DOOR && named.opens === 'near', `a door put into the wall from the wall's card, opened by walking up, with a name for rules (${JSON.stringify(named)})`);
await page.keyboard.press('Escape');
// Someone has to start somewhere: a spawn in front of the door.
await card(page, 'spawn');
await clickAt(page, [14, 0, -6]);
await page.keyboard.press('Escape');
// The button beside the door, its words and its pause.
await card(page, 'scenario:button');
await clickAt(page, [16.5, 0, -1]);
await page.keyboard.press('Escape');
await page.click('#ed-tb-select');
await settle(page);
d = await doc(page);
const placed = d.entities.find((e) => e.kind === 'button');
const spawn = d.entities.filter((e) => e.kind === 'spawn').pop();
check(!!placed && !!spawn, `a button and a start placed (${JSON.stringify(placed?.position)}, ${JSON.stringify(spawn?.position)})`);
const BUTTON = placed.id;
await clickAt(page, [placed.position[0], placed.position[1] + 0.9, placed.position[2]]);
if (!(await page.evaluate((id) => window.__editor.selection.entities.includes(id), BUTTON))) { log('(the click missed the button: picked by its foot)'); await clickAt(page, [placed.position[0], placed.position[1] + 0.3, placed.position[2]]); }
check(await page.evaluate((id) => window.__editor.selection.entities.join() === id, BUTTON), 'a click picks the button');
await inspector(page, 'Prompt').fill(button0.label);
await inspector(page, 'Prompt').press('Tab');
await settle(page);
await inspector(page, 'Cooldown').fill(String(button0.cooldownSeconds));
await inspector(page, 'Cooldown').press('Tab');
await settle(page);
d = await doc(page);
{ const b = d.entities.find((e) => e.id === BUTTON); check(b.label === button0.label && b.cooldownSeconds === button0.cooldownSeconds && b.once === button0.once && b.startEnabled === button0.startEnabled, `its card: "${b.label}", ${b.cooldownSeconds} s, single use ${b.once}, on from the start ${b.startEnabled}`); }
await shot(page, '1-built');

// The rule: "+ Add rule for this", then nine actions, each from the lists.
await page.locator('#ed-inspector button', { hasText: '+ Add rule for this' }).click();
await page.waitForSelector('#ed-logic:not([hidden]) .lg-rule');
{ const name = page.locator('#ed-logic .lg-rule-head input[placeholder="Rule name"]'); await name.fill(theirs.name); await name.press('Enter'); await settle(page); }
for (const [k, a] of theirs.do.entries()) {
  await page.locator('#ed-logic .lg-rule button', { hasText: '+ DO' }).click();
  await settle(page, 2);
  const line = () => page.locator('#ed-logic .lg-rule .lg-line:has(b.lg-do), #ed-logic .lg-rule .lg-line:has(b.lg-then)').nth(k);
  if (a.type !== 'message') { await line().locator('select').first().selectOption(a.type); await settle(page, 2); }
  if (a.target) { await line().locator('.lg-target select').selectOption(a.target === 'btn_gate' ? BUTTON : DOOR); await settle(page, 2); }
  if (a.state) { await line().locator('select').nth(1).selectOption(a.state); await settle(page, 2); }
  if (a.type === 'message') { const t = line().locator('input:not(.num)'); await t.fill(a.text); await t.press('Enter'); await settle(page, 2); }
  if (['wait', 'message'].includes(a.type)) { const n = line().locator('input.num'); await n.fill(String(a.value)); await n.press('Tab'); await settle(page, 2); }
}
d = await doc(page);
const mine = d.logic.rules[0];
{
  const [a, b] = [says(theirs, 'btn_gate', 'door_gate'), says(mine, BUTTON, DOOR)];
  check(d.logic.rules.length === 1 && isDeepStrictEqual(a, b), `the rule reads as the original's, ${b.do.length} actions${isDeepStrictEqual(a, b) ? '' : `: ${JSON.stringify(a)} against ${JSON.stringify(b)}`}`);
  for (const x of b.do) log('      ', x);
}
await page.evaluate(() => document.querySelector('#ed-logic .lg-rule')?.scrollIntoView({ block: 'start' }));
await shot(page, '2-rule');
await page.locator('#ed-logic .lg-head button').last().click();
await settle(page);
const problems = async () => ((await page.textContent('#ed-issues').catch(() => '')) ?? '').replace(/\s+/g, ' ').trim().slice(0, 400);
log('problems list:', await problems());

// A finish changed: the wall beside the door, painted; undone and redone.
await page.click('#ed-modes [data-ws="props"]');
await page.click('#ed-tb-paint');
await page.click('#ed-mat-view [data-mv="all"]');
const paper = (x) => JSON.stringify([x.setPieceDefs, x.setPieces, x.entities, x.logic]);
const plain = paper(await doc(page));
await page.click('[data-material="core.red_brick"]');
await look(page, [10.2, 2.6, -8], [10.2, 1.6, 0]);
await shot(page, '3-finish-before');
await clickAt(page, [10, 2, 0]);
const painted = paper(await doc(page));
check(painted !== plain, 'the wall takes a brick finish with one click of the Paint tool');
await shot(page, '4-finish-after');
await page.keyboard.press('Control+KeyZ'); await settle(page);
check(paper(await doc(page)) === plain, 'undo takes it back to the letter');
await page.keyboard.press('Control+KeyY'); await settle(page);
check(paper(await doc(page)) === painted, 'redo puts it on again to the letter');
await page.keyboard.press('Escape');

// Saved under a name of its own, then its file.
await fileItem(page, 'ed-save');
await page.waitForSelector('#ed-save-name', { state: 'visible' });
await page.fill('#ed-save-name', 'Gate lockout');
await page.click('#ed-save-ok');
await page.waitForFunction(() => !document.getElementById('ed-dirty').classList.contains('on'));
const saved = await doc(page);
check(saved.metadata.name === 'Gate lockout', `saved as "${saved.metadata.name}"`);
const [download] = await Promise.all([page.waitForEvent('download'), fileItem(page, 'ed-export')]);
const FILE = `${OUT}/gate-lockout.json`;
await download.saveAs(FILE);
const file = JSON.parse(readFileSync(FILE, 'utf8'));
check(file.logic.rules.length === 1 && file.metadata.name === 'Gate lockout', `exported: ${download.suggestedFilename()}, ${readFileSync(FILE).length} bytes, map format ${file.formatVersion}`);
await context.close();

// ---------------------------------------------------------------- opened from the file, on a computer that never saw it
({ context, page } = await open());
await page.goto(`${BASE}/?mode=editor&test=1`, { timeout: 120000 });
await page.waitForFunction(() => window.__editor, null, { timeout: 240000 });
await page.setInputFiles('#ed-import-file', FILE);
await page.waitForFunction(() => window.__editor.doc.metadata.name.startsWith('Gate lockout'));
const again = await doc(page);
{
  const differ = Object.keys({ ...saved, ...again }).filter((k) => !isDeepStrictEqual(saved[k], again[k]));
  const meta = Object.keys({ ...saved.metadata, ...again.metadata }).filter((k) => !isDeepStrictEqual(saved.metadata[k], again.metadata[k]));
  check(differ.every((k) => k === 'metadata') && meta.every((k) => ['id', 'updatedAt', 'createdAt', 'parentId', 'release'].includes(k)), `opened from the file it is the same map (differs only in: ${meta.join(', ') || 'nothing'}${differ.filter((k) => k !== 'metadata').join(', ')})`);
  const r = again.logic.rules[0];
  check(isDeepStrictEqual(says(theirs, 'btn_gate', 'door_gate'), says(r, BUTTON, DOOR)), 'its rule still aims at the button and the door in the wall');
}

// ---------------------------------------------------------------- played
const sim = (fn, arg) => page.evaluate(([src, a]) => window.__sim.eval(src, a), [fn.toString(), arg]);
const until = async (fn, arg, ms, what) => { for (const by = Date.now() + ms; Date.now() < by; await page.waitForTimeout(100)) { const v = await sim(fn, arg).catch(() => null); if (v) return v; } log('      waited in vain for', what); return null; };
const playing = async () => {
  for (const by = Date.now() + 240000; Date.now() < by; await page.waitForTimeout(300)) {
    const on = await page.evaluate(async () => window.__cs !== window.__was && window.__cs?.phase?.() === 'playing' && (await window.__sim.eval('(m) => m.phase')) === 'playing').catch(() => false);
    if (on === true) return;
  }
  throw new Error('no match within 240 s');
};
const hud = () => page.evaluate(() => { const t = (id) => { const e = document.getElementById(id); return e && e.checkVisibility() ? [...e.childNodes].filter((n) => n.nodeType === 3 || n.tagName !== 'KBD').map((n) => n.textContent).join('').trim() : ''; }; return { prompt: t('prompt'), message: t('message') }; });
/** The lockout in a running match: walk up, press, both waits by the match's own ticks. `tag`: the pictures' names. */
const lockout = async (tag) => {
  const RATE = 60;
  // What the match's own script does to the door and the button, with the tick it did it on.
  const ids = await sim((m, me, [button, door]) => {
    const i = (id) => m.map.entities.findIndex((e) => e.id === id);
    const [b, dr] = [m.scenario.buttons.get(i(button)), m.scenario.doors.get(i(door))];
    if (!b || !dr) return null;
    self.__seen = [];
    const watch = (o, key, name) => { let v = o[key]; Object.defineProperty(o, key, { configurable: true, get: () => v, set: (x) => { if (x !== v) self.__seen.push([m.tick, name, x]); v = x; } }); };
    watch(dr, 'locked', 'door locked'); watch(dr, 'target', 'door open'); watch(b, 'enabled', 'button on');
    return { button: i(button), door: i(door), at: { button: b.e.position, door: dr.e.position }, auto: dr.e.auto, locked: dr.locked, bots: m.combatants().filter((c) => c.bot).length };
  }, [BUTTON, DOOR]);
  if (!check(!!ids && ids.auto && !ids.locked, `${tag}: the match has the button and the door in the wall, which opens by itself (${JSON.stringify(ids)})`)) return;
  const seen = () => sim(() => self.__seen);
  const put = async (x, z, yaw, pitch = 0) => { await sim((m, me, p) => { me.move = { ...me.move, pos: { x: p[0], y: 0.05, z: p[1] }, velY: 0, grounded: true }; }, [x, z]); await page.evaluate(([y, p]) => void Object.assign(window.__cs.input, { yaw: y, pitch: p }), [yaw, pitch]); await page.waitForTimeout(700); };
  const [bx, , bz] = ids.at.button;
  // Walked up to by its own legs: the door opens; away again: it shuts.
  await put(14, -6, 0);
  await page.keyboard.down('KeyW');
  const opened = await until(() => self.__seen.some(([, n, v]) => n === 'door open' && v === 1), null, 20000, 'the door to open');
  await page.keyboard.up('KeyW');
  check(opened, `${tag}: walking up to the door opens it`);
  await put(14, -9, 0);
  check(await until((m, me, i) => m.scenario.doors.get(i).open === 0, ids.door, 30000, 'the door to shut'), `${tag}: it shuts again once nobody is near`);
  // At the button: its words, then F.
  await put(bx, bz - 1.3, 0, -0.25);
  const before = await hud();
  await shot(page, `${tag}-a-at-the-button`);
  check(before.prompt.includes(button0.label), `${tag}: at the button the screen offers "${before.prompt}"`);
  const press = async () => { await page.keyboard.down('KeyF'); await page.waitForTimeout(180); await page.keyboard.up('KeyF'); };
  await press();
  const locked = await until(() => self.__seen.some(([, n, v]) => n === 'door locked' && v === true), null, 15000, 'the lock');
  let message = '';
  for (let i = 0; i < 20 && !message; i++) { message = (await hud()).message; if (!message) await page.waitForTimeout(80); }
  await shot(page, `${tag}-b-pressed`);
  check(locked && message.includes(theirs.do.find((a) => a.type === 'message').text), `${tag}: F locks the door, and the screen says "${message}"`);
  const off = await hud();
  check(/Not working/.test(off.prompt), `${tag}: the button is off meanwhile ("${off.prompt}")`);
  await press();
  // At the door: it stays shut in front of whoever stands there.
  await put(14, -1.4, 0);
  await page.waitForTimeout(2500);
  const shut = await sim((m, me, i) => ({ open: m.scenario.doors.get(i).open, locked: m.scenario.doors.get(i).locked, near: Math.hypot(me.move.pos.x - 14, me.move.pos.z) }), ids.door);
  await shot(page, `${tag}-c-locked-door`);
  check(shut.locked && shut.open === 0 && shut.near < 3, `${tag}: standing ${shut.near.toFixed(1)} m from it, the locked door stays shut (${(await hud()).prompt || 'no prompt'})`);
  await until(() => self.__seen.some(([, n, v]) => n === 'door locked' && v === false), null, 90000, 'the unlocking');
  const wide = await until((m, me, i) => m.scenario.doors.get(i).open === 1, ids.door, 15000, 'the door to open again');
  await shot(page, `${tag}-d-open-again`);
  check(wide, `${tag}: unlocked, it opens by itself for whoever still stands there`);
  await until(() => self.__seen.some(([, n, v]) => n === 'button on' && v === true), null, 90000, 'the button to come back');
  const all = await seen();
  const tick = (n, v) => all.find(([, a, b]) => a === n && b === v)?.[0];
  const [t0, t1, t2] = [tick('button on', false), tick('door locked', false), tick('button on', true)];
  check(t1 - t0 === 15 * RATE, `${tag}: the door is unlocked ${((t1 - t0) / RATE).toFixed(2)} s after the press`);
  check(t2 - t0 === 30 * RATE, `${tag}: the button works again ${((t2 - t0) / RATE).toFixed(2)} s after the press`);
  check(all.filter(([, n, v]) => n === 'button on' && v === false).length === 1, `${tag}: pressing it while it was off did nothing`);
  // And once more round.
  await put(bx, bz - 1.3, 0, -0.25);
  check((await hud()).prompt.includes(button0.label), `${tag}: it offers itself again ("${(await hud()).prompt}")`);
  await press();
  check(await until(() => self.__seen.filter(([, n, v]) => n === 'door locked' && v === true).length === 2, null, 15000, 'the second lock'), `${tag}: a second press locks the door again`);
  log('      ', JSON.stringify(await seen()));
};
await page.evaluate(() => { document.getElementById('ed-bots').value = '0'; document.getElementById('ed-bots').dispatchEvent(new Event('change', { bubbles: true })); });
await settle(page);
log('Test:', await page.evaluate(() => `${document.getElementById('ed-bots').value} bots`), '· problems:', await problems());
await page.click('#ed-test');
await playing();
await lockout('test');
await page.evaluate(() => { window.__was = window.__cs; document.getElementById('exitmatch').click(); });
await page.waitForTimeout(500);
await page.evaluate(() => document.getElementById('leave-yes')?.click());
await page.waitForFunction(() => window.__editor?.doc?.metadata?.name?.startsWith('Gate lockout') && !document.getElementById('ed-topbar, #editor')?.hidden, null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(1500);
{ const after = await doc(page); const differ = Object.keys({ ...again, ...after }).filter((k) => !isDeepStrictEqual(again[k], after[k])); check(!differ.length, `back in MapMaker the map is as it was (${differ.join() || 'the same'})`); }

// Kept there too, and played from the menu as any map of one's own.
await fileItem(page, 'ed-save');
await page.waitForTimeout(800);
if (await page.isVisible('#ed-save-ok')) await page.click('#ed-save-ok');
await page.waitForFunction(() => !document.getElementById('ed-dirty').classList.contains('on'));
await page.goto(`${BASE}/?test=1&name=Guest&vote=1`, { timeout: 120000 });
await page.waitForFunction(() => window.__front && !document.getElementById('menu').hidden, null, { timeout: 240000 });
await page.click('#nav-play');
await page.waitForSelector('#map-find');
if (!(await page.isVisible('#map-search'))) await page.click('#map-find');
await page.fill('#map-search', 'Gate lockout');
await page.waitForTimeout(1500);
await page.locator('#map-cards .map-card').first().click();
await page.waitForFunction(() => document.getElementById('setup-map-name')?.textContent?.includes('Gate lockout'));
await page.waitForTimeout(1000);
await shot(page, '5-match-setup');
log('Match Setup:', await page.evaluate(() => `${document.getElementById('setup-map-name').textContent} · ${document.getElementById('setup-facts').textContent} · by "${document.getElementById('setup-map-by')?.textContent ?? ''}"`));
await page.click('#arcade-start');
await playing();
// (The bots stand still far off: they would open the door and press the button themselves.)
await sim((m) => { for (const c of m.combatants()) if (c.bot) { const think = c.bot.think.bind(c.bot); c.bot.think = (v) => ({ ...think(v), forward: 0, right: 0, buttons: 0 }); c.move = { ...c.move, pos: { x: -30, y: 0.05, z: -30 } }; } });
await lockout('match');
check(!errors.length, `no page error (${errors.slice(0, 3).join(' | ')})`);
await browser.close();
writeFileSync(`${OUT}/result.txt`, `${good} right, ${bad} wrong\n`);
log(`${good} right, ${bad} wrong`);
