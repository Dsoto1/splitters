// One match played with plain pictures (jpg, webp, png) that fail to load, from the loading screen to the menu, and MapMaker in and out after it: what is
// asked for, what is drawn with, pictures from fixed places and through the player's own eyes, and what is left behind. The README beside this folder says what came out.
//   BASE   a served build. MAP, GRAPHICS (medium), W, H, OUT, CHROMIUM
//   CASE   none    nothing refused
//          once    every picture's first request refused, by <img> and by fetch (the level's merging) each, and every character's model's
//          never   the pictures NEVER (a pattern of their addresses) are never served, those of LATE from 8 s after their first request on;
//                  after the first pictures the line goes and comes back, everything served, and the pictures are taken again
//          leave   as never, but left by Escape and Leave match LEAVE ms after the first refusal, the loading screen still up; then the same match again, everything served
//          merge   the requests by fetch for the pictures NEVER are never served: the level's merging gives up; looked at once more 30 s later
//          maker   MapMaker first, NEVER never served until its six tries are over; then everything served, MapMaker left, and the match started from the menu
//   SWAP   a file served in place of the page's own of the same name: a change of one built file tried without a build
//   PLACES a file: { "me": [x, y, z], "look": [x, y, z], "figure": [x, y, z], "views": [{ "name", "eye": [x, y, z], "at": [x, y, z] }] }
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { chromium } from 'playwright';
import { installFrameClock } from '../../../../e2e/frameClock.mjs';

const E = process.env;
const { BASE, MAP = 'st_johns', CASE = 'none', GRAPHICS = 'medium', OUT = join(tmpdir(), 'joined'), PLACES } = E;
const [W, H, LEAVE] = [Number(E.W ?? 960), Number(E.H ?? 540), Number(E.LEAVE ?? 2300)];
const [NEVER, LATE] = [E.NEVER, E.LATE].map((p) => (p ? new RegExp(p) : null));
const places = PLACES ? JSON.parse(readFileSync(PLACES, 'utf8')) : null;
mkdirSync(OUT, { recursive: true });
const T0 = Date.now();
const say = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1).padStart(6) + 's', CASE, ...a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ executablePath: E.CHROMIUM ?? '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--mute-audio', '--disable-component-update', '--disable-background-networking'] });
const ctx = await browser.newContext({ viewport: { width: 480, height: 270 } });
if (E.SWAP) await ctx.route((u) => basename(u.pathname) === basename(E.SWAP), (r) => r.fulfill({ path: E.SWAP, contentType: 'text/javascript' }));
await ctx.addInitScript((g) => {
  if (location.origin === 'null') return;
  for (const [k, v] of [['tiletrigger.graphics', g], ['tiletrigger.sim', 'main'], ['tiletrigger.firstPerson', 'arms'], ['cs.look', 'core.afropi'], ['cs.mapVote', '0']]) localStorage.setItem(k, v);
  // The timers set while a picture's failure is handled: which of them still wait.
  const waits = (window.__pictureTimers = new Map()), set = window.setTimeout, clear = window.clearTimeout;
  let inside = 0;
  window.setTimeout = (fn, ms, ...a) => { const mine = inside > 0; const id = set((...b) => { waits.delete(id); return fn(...b); }, ms, ...a); if (mine) waits.set(id, ms); return id; };
  window.clearTimeout = (id) => { waits.delete(id); clear(id); };
  const P = HTMLImageElement.prototype, add = P.addEventListener, off = P.removeEventListener, wrapped = new WeakMap();
  P.addEventListener = function (t, fn, ...r) { if (t !== 'error') return add.call(this, t, fn, ...r); const w = (e) => { inside++; try { return fn.call(this, e); } finally { inside--; } }; wrapped.set(fn, w); return add.call(this, t, w, ...r); };
  P.removeEventListener = function (t, fn, ...r) { return off.call(this, t, wrapped.get(fn) ?? fn, ...r); };
}, GRAPHICS);
await ctx.addInitScript(installFrameClock);
const page = await ctx.newPage();
const [errors, said] = [[], []];
page.on('pageerror', (e) => { errors.push(String(e).slice(0, 200)); say('PAGE ERROR', String(e).slice(0, 200)); });
page.on('console', (m) => { if (/picture failed|merge skipped|load failed|failed to load, a stand-in/.test(m.text())) said.push(m.text().slice(0, 160)); else if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) { errors.push(`console: ${m.text().slice(0, 200)}`); say('CONSOLE ERROR', m.text().slice(0, 200)); } });

// Every plain picture the game draws with, and the characters' models, whose pictures lie inside them (the menu's cards and portraits aren't meant here).
const drawn = (u) => (/\.(jpg|jpeg|png|webp)$/.test(u.pathname) && /^\/(textures|env|surfaces|skies|kit|characters|creatures|vfx|city)\//.test(u.pathname)) || /^\/characters\/[^/]+\.glb$/.test(u.pathname);
const asked = [];
let serve = CASE === 'none';
await page.route(drawn, async (route) => {
  const r = route.request(), how = r.resourceType() === 'image' ? 'img' : 'fetch', name = new URL(r.url()).pathname.slice(1), t = Date.now();
  const before = asked.filter((a) => a.name === name && a.how === how);
  const late = LATE?.test(name);
  const no = serve ? false : CASE === 'once' ? before.length === 0 : CASE === 'merge' ? how === 'fetch' && NEVER.test(name) : late ? t - (before[0]?.t ?? t) < 8000 : NEVER.test(name);
  asked.push({ t, how, name, no });
  await (no ? route.abort('connectionreset') : route.continue()).catch(() => {});
});
/** How often each picture was asked for: `name how requests(refused)`, only those with a refusal, and all of them in numbers. */
const counts = (from = 0) => {
  const by = new Map();
  for (const a of asked.slice(from)) { const k = `${a.name} ${a.how}`; const n = by.get(k) ?? [0, 0]; n[0]++; if (a.no) n[1]++; by.set(k, n); }
  const l = [...by];
  return { pictures: l.length, requests: asked.length - from, refused: Object.fromEntries(l.filter(([, n]) => n[1]).map(([k, n]) => [k, n])) };
};

const playing = () => page.waitForFunction(() => window.__match && window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 400000, polling: 500 });
/** What the level is drawn with: its merging, the walks' materials with their depth settings, and every material a stand-in is on. */
const state = () => page.evaluate(() => {
  const v = window.__cs.view, s = v.scene;
  // (A stand-in is a single point in a plain picture's place; a model's own pictures carry addresses like `data:<file>`.)
  const of = (t) => { const i = t?.getInternalTexture?.(); if (!i) return null; const u = i.url ?? '', plain = /\.(jpg|jpeg|png|webp)(\?|$)/.test(u), point = i.width === 1 && i.height === 1; const name = plain ? u.replace(/^.*\//, '').replace(/\?.*/, '') : u.startsWith('data:image') ? 'made here' : u.startsWith('data:') ? 'in its model' : 'no file'; return `${point && (plain || u.startsWith('data:image')) ? 'STAND-IN ' : ''}${name} ${i.width}x${i.height}${i.isReady ? '' : ' NOT READY'}`; };
  const maps = (m) => [m.diffuseTexture ?? m.albedoTexture, m.bumpTexture].map(of);
  const walks = Object.fromEntries(s.materials.filter((m) => /^(path|road)_|_curb_|_chq_/.test(m.name) && m.getBindedMeshes().length).map((m) => [m.name, [m.zOffset, m.zOffsetUnits, ...maps(m)]]));
  const standIns = s.materials.filter((m) => maps(m).some((t) => /STAND-IN|NOT READY/.test(t ?? ''))).map((m) => `${m.name}: ${maps(m).join(', ')} on ${m.getBindedMeshes().length}`);
  const merged = s.meshes.filter((m) => m.metadata?.levelMerged).length, arrays = s.textures.filter((t) => /^level(Colors|Normals)_/.test(t.name)).map((t) => t.name);
  // What a count of pieces doesn't say: are they drawn? A mesh whose material waits for something is left out of the picture without a word.
  const seen = s.getActiveMeshes(), shown = seen.data.slice(0, seen.length).filter((m) => m.material && m.subMeshes?.length), waiting = shown.filter((m) => !m.isReady(true)).length;
  const clouds = s.materials.map((m) => m.pluginManager?.getPlugin('CloudShadow')?.state()?.shade).find(Boolean);
  return { inView: shown.length, waiting, cloudShade: clouds ? (clouds.isReady() ? 'there' : 'GONE') : 'none', draws: v.levelDraws && [v.levelDraws.before, v.levelDraws.after], merged, arrays, walks, standIns, materials: s.materials.length, textures: s.textures.length, onCard: s.getEngine().getLoadedTexturesCache().length, timers: [...window.__pictureTimers.values()] };
});

/** The player held at one place, one other player in front, everybody else far over the map; and the camera wherever `__hold.eye` says. */
const hold = () => page.evaluate((p) => {
  const m = window.__match, v = window.__cs.view, me = m.slots[window.__cs.slot], others = m.slots.filter((c) => c && c.slot !== me.slot), fig = others.find((c) => c.faction !== me.faction) ?? others[0];
  const at = ([x, y, z]) => ({ x, y, z }), yaw = Math.atan2(p.look[0] - p.me[0], p.look[2] - p.me[2]);
  m.chooseLook(fig, 'core.paladin'); m.swapLook?.(fig, fig.look);
  window.__hold = { eye: null, look: yaw, pitch: Math.atan2(p.look[1] - p.me[1] - 1.62, Math.hypot(p.look[0] - p.me[0], p.look[2] - p.me[2])), fig: fig.slot };
  for (const c of others) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: yaw + Math.PI, pitch: 0, buttons: 0 });
  const put = (c, where) => { c.move.pos = at(where); c.move.velY = 0; c.health = 100; };
  const all = () => { put(me, p.me); me.alive = true; for (const c of others) { put(c, c === fig ? p.figure : [p.me[0], p.me[1] + 90, p.me[2]]); if (c === fig) c.alive = true; } if (fig.bot) fig.bot.yaw = yaw + Math.PI; };
  const step = m.step.bind(m); m.step = (...a) => { all(); const r = step(...a); all(); return r; };
  // The time of day stands at the map's own start, so that every run is lit alike.
  const d = v.dayCycle; if (d) { const update = d.update.bind(d); d.snapNext = true; d.update = (_, now) => update(0, now); }
  const set = v.setCamera; v.setCamera = (e, y, q, fov) => { const h = window.__hold; return set.call(v, h.eye ?? e, h.look, h.pitch, h.eye ? 0.95 : fov); };
}, places);
/** Until the one in front stands there as itself and not as the plain shape it has while its model is on the way. */
const dressed = () => page.waitForFunction(() => { const a = window.__cs.view.avatars.get(window.__hold.fig); return a?.specKey.includes('paladin') && a.anim && !a.placeholder.isEnabled(); }, null, { timeout: 90000, polling: 300 }).then(() => true, () => false);
const scale = (k) => page.evaluate((k) => { const e = window.__cs.view.scene.getEngine(); e.setHardwareScalingLevel(k); e.resize(true); }, k);
/** Frames on the page's own stopped clock; `own`: the player's arms and gun are drawn. */
const frames = (n, own) => page.evaluate(([n, own]) => { const mine = (window.__mineHidden ??= new Set()), meshes = window.__cs.view.scene.meshes; if (own) { for (const q of mine) q.isVisible = true; mine.clear(); } for (let i = 0; i < n; i++) { window.__frameClock.step(33); if (!own) for (const q of meshes) if (q.renderingGroupId === 1 && q.isVisible) { q.isVisible = false; mine.add(q); } } }, [n, own]);
const shoot = async (when) => {
  await page.setViewportSize({ width: W, height: H });
  await page.addStyleTag({ content: '#hud, #pause, #crosshair, #toast, .toast { visibility: hidden !important; }' });
  await page.evaluate(() => window.__frameClock.freeze());
  for (const v of [{ name: 'own' }, ...places.views]) {
    const own = !v.eye;
    await page.evaluate((v) => { const h = window.__hold; h.own ??= [h.look, h.pitch]; if (!v.eye) return Object.assign(h, { eye: null, look: h.own[0], pitch: h.own[1] }); const [dx, dy, dz] = v.at.map((q, i) => q - v.eye[i]); Object.assign(h, { eye: { x: v.eye[0], y: v.eye[1], z: v.eye[2] }, look: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }); }, v);
    await scale(4); await frames(own ? 45 : 12, own); await sleep(300); await scale(1); await frames(2, own);
    const png = await page.evaluate(() => { const v = window.__cs.view, e = v.scene.getEngine(), cv = e.getRenderingCanvas(), c = document.createElement('canvas'); v.eye?.settle(v.scene.activeCamera); e.beginFrame(); v.render(); e.endFrame(); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c.toDataURL('image/png').split(',')[1]; });
    writeFileSync(join(OUT, `${CASE}-${v.name}-${when}.png`), Buffer.from(png, 'base64'));
  }
  await scale(4);
  await page.evaluate(() => window.__frameClock.resume());
};

/** The way out a player has: Escape, then Leave match. `scene` stays in the page's hands to be asked what became of it. */
const leave = async () => {
  const before = await page.evaluate(() => { const s = window.__cs.view.scene; window.__left = s; window.__engine = s.getEngine(); return { textures: s.textures.length, onCard: window.__engine.getLoadedTexturesCache().length, timers: [...window.__pictureTimers.values()] }; });
  const n = asked.length;
  await page.evaluate(() => { document.exitPointerLock?.(); document.activeElement?.blur(); });
  for (let i = 0; i < 8 && (await page.evaluate(() => document.getElementById('pause').hidden)); i++) { await page.keyboard.press('Escape'); await sleep(400); }
  await page.evaluate(() => document.getElementById('exitmatch').click());
  await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 60000 });
  await sleep(500);
  const now = () => page.evaluate(() => ({ sceneGone: window.__left.isDisposed, scenes: window.__engine.isDisposed ? 'engine gone' : window.__engine.scenes.length, onCard: window.__engine.isDisposed ? 0 : window.__engine.getLoadedTexturesCache().length, timers: [...window.__pictureTimers.values()] }));
  const out = { before, after: await now(), left: asked.length - n };
  await sleep(33000); // (The latest of a picture's waits is 30 s.)
  return Object.assign(out, { later: await now(), askedAfter: asked.length - n - out.left });
};
/** MapMaker opened from the menu, its blank map drawn, and left again without saving; `meanwhile` runs while it is open. */
const mapMaker = async (meanwhile = async () => {}) => {
  const n = asked.length;
  await page.evaluate(() => document.getElementById('nav-mapmaker').click());
  await page.waitForFunction(() => window.__editor && document.getElementById('menu').hidden && window.__editor.renderedRevision === window.__editor.history.revision, null, { timeout: 120000 });
  await sleep(6000);
  const open = await page.evaluate(() => { const s = window.__editor.view.scene; return { meshes: s.meshes.length, textures: s.textures.length, notReady: s.textures.filter((t) => !t.isReady()).length }; });
  await meanwhile();
  await page.evaluate(() => window.__editor.saving.quit());
  await sleep(300);
  if (await page.evaluate(() => document.getElementById('ed-quit-dialog')?.open)) await page.click('#ed-quit-discard');
  await page.waitForFunction(() => !document.getElementById('menu').hidden, null, { timeout: 30000 });
  return { ...open, asked: asked.length - n };
};

/** The match on MAP started by the menu's own Play. */
const playFromMenu = async () => {
  await page.evaluate(() => document.getElementById('nav-play').click());
  await page.waitForSelector(`#map-cards .map-card[data-map="${MAP}"]`, { state: 'attached', timeout: 60000 });
  await page.evaluate((m) => document.querySelector(`#map-cards .map-card[data-map="${m}"]`).click(), MAP);
  await page.waitForFunction((m) => document.getElementById('arcade-map')?.value === m, MAP, { timeout: 30000 });
  await page.locator('#arcade-start:visible, #setup-peek-start:visible').first().click({ timeout: 60000 });
  await playing();
};

const out = {};
const report = (k, v) => { out[k] = v; say(k, JSON.stringify(v)); };
const query = `offline=${MAP}&test=1&bots=3&gamemode=core.tdm`;
await page.goto(`${BASE}/?${CASE === 'maker' ? 'test=1' : query}`, { timeout: 60000 });
if (CASE === 'maker') {
  await page.waitForFunction(() => document.getElementById('nav-mapmaker') && !document.getElementById('menu').hidden, null, { timeout: 120000 });
  const missing = () => page.evaluate(() => window.__editor.view.scene.textures.filter((t) => t.getInternalTexture()?.width === 1 && /\.(jpg|webp|png)/.test(t.name)).map((t) => t.name.replace(/^.*\//, '').replace(/\?.*/, '')));
  report('MapMaker first', await mapMaker(async () => { await sleep(60000); report('missing in MapMaker after its tries', { pictures: await missing(), asked: counts() }); serve = true; }));
  const n = asked.length;
  await playFromMenu();
  await sleep(4000);
  report('the match after it', { ...(await state()), asked: counts(n), again: asked.slice(n).filter((a) => NEVER.test(a.name)).map((a) => `${a.how} ${a.name}`) });
  if (places) { await hold(); report('the one in front has its model', await dressed()); await shoot('start'); }
  await sleep(35000);
  report('35 s later', { standIns: (await state()).standIns, asked: counts(n) });
} else if (CASE === 'leave') {
  while (!asked.some((a) => a.no)) await sleep(10);
  await sleep(LEAVE);
  report('left while the loading screen is up', { screen: await page.evaluate(() => !document.getElementById('loading-screen').hidden), ...(await leave()), asked: counts() });
  serve = true;
  const n = asked.length;
  report('MapMaker', await mapMaker());
  // The same map again in the same page, by the menu's own Play: what failed before has to come now.
  await playFromMenu();
  report('the next match', { map: await page.evaluate(() => window.__cs.map?.id ?? window.__match.map.metadata.id), ...(await state()), asked: counts(n) });
} else {
  await playing();
  await sleep(4000);
  report('playing', { after: Math.round((Date.now() - T0) / 1000), asked: counts(), said: [...said] });
  report('start', await state());
  if (places) { await hold(); report('the one in front has its model', await dressed()); await page.screenshot({ path: join(OUT, `${CASE}-live.png`) }); await shoot('start'); }
  if (CASE === 'never') {
    const n = asked.length;
    serve = true;
    await ctx.setOffline(true); await sleep(400); await ctx.setOffline(false);
    // (In play a late picture waits for a frame's turn to go to the card, game/lateUploads.ts: seconds on a slow page.)
    const t = Date.now(); do await sleep(1000); while (Date.now() - t < 30000 && (Date.now() - t < 3000 || (await state()).standIns.length));
    report('back online', { waited: Math.round((Date.now() - t) / 1000), asked: counts(n), names: asked.slice(n).map((a) => `${a.how} ${a.name}`), ...(await state()) });
    if (places) await shoot('online');
  }
  if (CASE === 'merge') {
    await sleep(30000);
    const { inView, waiting, cloudShade } = await state();
    report('30 s later', { inView, waiting, cloudShade });
    await page.screenshot({ path: join(OUT, `${CASE}-live-later.png`) });
  }
  report('left', await leave());
  report('MapMaker', await mapMaker());
}
report('page errors', errors);
writeFileSync(join(OUT, `${CASE}.json`), JSON.stringify({ ...out, all: asked.map(({ t, ...a }) => ({ t: t - T0, ...a })) }, null, 1));
await browser.close();
process.exit(0);
