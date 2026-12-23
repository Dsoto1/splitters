// The screen after a match, looked at in the real page: what stands on the screen after a match, where, and what a click really finds.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const OUT = process.env.OUT ?? join(tmpdir(), 'after-a-match'); mkdirSync(OUT, { recursive: true });
export const BASE = process.env.BASE ?? 'http://127.0.0.1:9191';
export const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
export async function browser() { return chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); }
/** A device with its own storage. phone: a phone on its side, with touch. */
export async function device(b, { w = 1280, h = 720, phone = false, store = {}, session = {}, scale = 1 } = {}) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, screen: { width: w, height: h }, deviceScaleFactor: scale, ...(phone ? { hasTouch: true, isMobile: true } : {}) }); const errors = [];
  await ctx.addInitScript(({ store, session }) => { if (location.origin === 'null') return;
    if (!localStorage.getItem('after.once')) { localStorage.setItem('after.once', '1'); for (const [k, v] of Object.entries(store)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }
    if (!sessionStorage.getItem('after.once')) { sessionStorage.setItem('after.once', '1'); for (const [k, v] of Object.entries(session)) sessionStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } }, { store, session });
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message.slice(0, 200))); page.on('console', (m) => { if (m.type() === 'error' && !/ERR_|404|Failed to load/.test(m.text())) errors.push(`console: ${m.text().slice(0, 160)}`); });
  // Every request to this game's own server that fails or is refused (pages being left cancel theirs: those aren't).
  const failed = []; page.on('requestfailed', (r) => { if (!/ERR_ABORTED/.test(r.failure()?.errorText ?? '')) failed.push(`${r.failure()?.errorText} ${r.url().slice(0, 140)}`); }); page.on('response', (r) => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url().slice(0, 140)}`); });
  return { ctx, page, errors, failed };
}
export async function menu(page, query = '') { await page.goto(`${BASE}/?unlocks=1${query}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => { const m = document.getElementById('menu'); return m && !m.hidden && document.querySelector('#nav-play')?.offsetParent; }, null, { timeout: 90000, polling: 200 }); }
/** Match setup's Start, the one that shows here (a small screen has its own along the foot). */
export async function go(page) { const b = page.locator('#arcade-start:visible, #setup-peek-start:visible').first(); await b.waitFor({ timeout: 60000 }); await page.waitForTimeout(600); await b.click(); await inPlay(page); }
export async function start(page) { await page.click('#nav-play'); await go(page); }
export async function inPlay(page) { await page.waitForFunction(() => window.__cs?.local?.alive && window.__cs.phase() === 'playing', null, { timeout: 150000, polling: 200 }); await page.evaluate(() => { if (document.pointerLockElement) document.exitPointerLock(); window.__cs.input.setTouchEngaged(true); }); }
/** All that stands on the screen now, and for each button of the card and of the vote what the mouse finds at five points of it. */
export const layout = (page) => page.evaluate(() => {
  const box = (e) => { if (!e || e.hidden) return null; const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05 || r.width < 1 || r.height < 1) return null; return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const one = (id) => document.getElementById(id), up = {}; for (const id of ['scoreboard', 'match-awards', 'map-vote', 'match-progress', 'death-recap', 'banner', 'countdown', 'countdown-info', 'pause', 'loading-screen']) { const r = box(one(id)); if (r) up[id] = r; }
  const finds = (b) => { const r = b.getBoundingClientRect(); return [[0.5, 0.5], [0.08, 0.2], [0.92, 0.2], [0.08, 0.8], [0.92, 0.8]].map(([x, y]) => { const px = r.left + r.width * x, py = r.top + r.height * y; if (px < 0 || py < 0 || px >= innerWidth || py >= innerHeight) return 'off the screen'; const at = document.elementFromPoint(px, py); return at && (at === b || b.contains(at)) ? '' : at ? (at.closest('#map-vote,#match-progress,#scoreboard,#death-recap,#match-awards,#pause')?.id ?? (at.id || String(at.className) || at.tagName)) : 'nothing'; }).filter(Boolean); };
  const card = one('match-progress'), vote = one('map-vote'), c = up['match-progress'], v = up['map-vote'], out = { size: [innerWidth, innerHeight], phase: window.__cs?.phase?.() ?? 'none', left: Math.round((window.__cs?.timeLeft?.() ?? -1) * 10) / 10, up };
  if (c) { out.done = card.dataset.done === '1'; out.buttons = [...card.querySelectorAll('.mp-actions button')].map((b) => [b.textContent, box(b), finds(b)]); out.scrolls = [card.scrollHeight, card.clientHeight]; out.unlocked = [...card.querySelectorAll('.mp-unlock')].map((x) => x.innerText.replace(/\s+/g, ' '));
    // What else stands in the card's place (the card lets the mouse through, so by the boxes): what is drawn there is for the eye.
    const hit = (r) => r && r[0] < c[2] - 1 && r[2] > c[0] + 1 && r[1] < c[3] - 1 && r[3] > c[1] + 1; out.over = Object.entries(up).filter(([k, r]) => k !== 'match-progress' && hit(r)).map(([k]) => k);
    out.with = [...document.querySelectorAll('#hud > *')].filter((e) => e !== card && !up[e.id] && hit(box(e)) && (e.textContent.trim() || e.tagName === 'CANVAS')).map((e) => e.id || String(e.className)).slice(0, 8);
    out.wide = [...card.querySelectorAll('h3,h4,b,span,small,button')].filter((e) => e.children.length === 0 && e.textContent.trim() && box(e)).filter((e) => { const r = e.getBoundingClientRect(), p = e.parentElement.getBoundingClientRect(); return r.right > p.right + 1 || r.left < p.left - 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline'; }).map((e) => e.textContent.trim().slice(0, 40)); }
  if (v) { out.voteSays = [vote.querySelector('h3')?.textContent, vote.querySelector('.mv-left')?.textContent, vote.querySelector('.mv-hint')?.textContent]; out.maps = [...vote.querySelectorAll('.mv-card')].map((b) => [b.dataset.map, b.classList.contains('mine') ? 'mine' : '', b.querySelector('.mv-votes')?.innerText.trim(), box(b), finds(b)]); }
  if (c && v) out.apart = v[1] - c[3];
  if (up.scoreboard && v) out.boardApart = v[1] - up.scoreboard[3];
  return out; });
/** A short word for a layout. */
export const word = (l) => JSON.stringify([l.phase, l.left, Object.entries(l.up).map(([k, r]) => `${k} ${r.join(',')}`), l.buttons ? l.buttons.map(([t, , f]) => `${t}${f.length ? ` COVERED ${f.join('/')}` : ''}`) : '', l.maps ? l.maps.map(([m, mine, n, , f]) => `${m}${mine ? '*' : ''} ${n ?? ''}${f.length ? ` COVERED ${f.join('/')}` : ''}`) : '', l.apart ?? '']);
/** A second player's controller, as the browser would report it (window.__pad presses it). */
export const PAD = () => { const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) }; window.__pad = pad; navigator.getGamepads = () => [pad, null, null, null]; };
export const padPress = (page, i, frames = 2) => page.evaluate(([i, n]) => new Promise((r) => { const b = window.__pad.buttons[i]; b.pressed = true; b.value = 1; const f = () => (--n > 0 ? requestAnimationFrame(f) : ((b.pressed = false), (b.value = 0), requestAnimationFrame(() => requestAnimationFrame(r)))); requestAnimationFrame(f); }), [i, frames]);
/** Two players from the menu: Split screen, Player 2 joins with A and holds A to be ready, Continue, then the same setup as alone. */
export async function startTwo(page) {
  await page.click('#nav-split'); await page.waitForSelector('#couch-card-4,#couch-card-2', { timeout: 20000 }); await page.waitForTimeout(600); await padPress(page, 0, 1); await page.waitForSelector('#couch-card-2.seated', { timeout: 8000 });
  await page.waitForTimeout(400); await page.evaluate(() => { window.__pad.buttons[0].pressed = true; window.__pad.buttons[0].value = 1; }); await page.waitForSelector('#couch-card-2.ready-on', { timeout: 8000 }); await page.evaluate(() => { window.__pad.buttons[0].pressed = false; window.__pad.buttons[0].value = 0; }); await page.waitForTimeout(300); await page.screenshot({ path: `${OUT}/couch.png` });
  await page.click('#couch-go'); await page.waitForSelector('#qp-pick', { timeout: 15000 }); await page.click('#qp-pick'); await go(page); await page.waitForFunction(() => window.__couch?.seats?.length && window.__couch.seats[0].seat?.local?.alive, null, { timeout: 60000, polling: 200 }).catch(() => {});
}
/** The match's last five seconds held for the look (as the flow does it), and let go. */
export const hold = (page) => page.evaluate(() => window.__sim.eval('(m) => { clearInterval(globalThis.__hold); globalThis.__hold = setInterval(() => (m.phaseEndTick = m.tick + 290), 100); return 1; }'));
export const release = (page) => page.evaluate(() => window.__sim.eval('(m) => { clearInterval(globalThis.__hold); return 1; }')).catch(() => {});
/** How much of each thing on the card stands in its visible part (above the row of buttons), in percent. */
export const seen = (page) => page.evaluate(() => { const c = document.getElementById('match-progress'); if (!c || c.hidden) return null; const r = c.getBoundingClientRect(), a = c.querySelector('.mp-actions')?.getBoundingClientRect(), foot = Math.min(r.bottom, a ? a.top : r.bottom), of = (e) => { const q = e.getBoundingClientRect(); return q.height ? Math.round((100 * Math.max(0, Math.min(q.bottom, foot) - Math.max(q.top, r.top))) / q.height) : 0; }; return Object.fromEntries([['unlocked', '.mp-unlock'], ['next', '.mp-next'], ['numbers', '.mp-stats > div']].map(([k, s]) => [k, [...c.querySelectorAll(s)].map(of)])); });
