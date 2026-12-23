// The five characters earned in Zombies, looked at in the real page.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
export const OUT = process.env.OUT ?? join(tmpdir(), 'zombies-rewards'); mkdirSync(OUT, { recursive: true });
export const BASE = process.env.BASE ?? 'http://127.0.0.1:9190';
export const FIVE = [
  { name: 'Chilly Flakes', id: 'core.snowman', what: 'kills', goal: 250, say: 'Down 250 in Zombies', old: ['core.zombies', 5, 5] },
  { name: 'Inspector Bigotes', id: 'core.inspector', what: 'kills', goal: 1000, say: 'Down 1,000 in Zombies', old: ['core.zombies', 25, 25] },
  { name: 'Cpl. Tinwhistle', id: 'core.toysoldier', what: 'matches', goal: 3, say: 'Finish 3 Zombies matches', old: ['core.horde', 3, 0] },
  { name: 'Blix Orrin', id: 'core.crewalien', what: 'matches', goal: 10, say: 'Finish 10 Zombies matches', old: ['core.horde', 5, 5] },
  { name: 'Dog Tag Doyle', id: 'core.undeadsoldier', what: 'matches', goal: 25, say: 'Finish 25 Zombies matches', old: ['core.horde', 25, 25] },
];
/** A career of Zombies matches alone, as the game keeps it (every one lost: nobody wins them). `mode`, `wins`: an old career's. */
export const career = (matches, kills, mode = 'core.zombies', wins = 0) => { const line = { matches, wins, kills, deaths: matches, shots: kills * 4, hits: kills * 2, seconds: matches * 600 };
  return { matches, wins, kills, deaths: matches, shots: line.shots, hits: line.hits, headshots: 0, bestStreak: Math.min(kills, 4), seconds: line.seconds, weaponKills: {}, points: kills * 10, modes: { [mode]: line }, weaponRounds: {}, history: [] }; };
export async function browser() { return chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); }
/** A device: its own storage. `size`, `query`; the career is put in before the first page only. */
export async function device(b, { size = { width: 1280, height: 720 }, store = {}, session = {}, scale = 1 } = {}) {
  const ctx = await b.newContext({ viewport: size, deviceScaleFactor: scale }); const errors = [];
  await ctx.addInitScript(({ store, session }) => { if (location.origin === 'null') return;
    if (!localStorage.getItem('rw.once')) { localStorage.setItem('rw.once', '1'); for (const [k, v] of Object.entries(store)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }
    if (!sessionStorage.getItem('rw.once')) { sessionStorage.setItem('rw.once', '1'); for (const [k, v] of Object.entries(session)) sessionStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } }, { store, session });
  const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  return { ctx, page, errors };
}
export async function menu(page, query = 'unlocks=1') { await page.goto(`${BASE}/?${query}`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => { const m = document.getElementById('menu'); return m && !m.hidden && document.querySelector('#nav-characters')?.offsetParent; }, null, { timeout: 90000, polling: 200 }); }
export async function characters(page) { await page.click('#nav-characters'); await page.waitForSelector('.char-tile[data-look="core.snowman"]', { timeout: 60000 }); await page.waitForFunction(() => !document.querySelector('.char-grid.loading'), null, { timeout: 60000, polling: 200 }).catch(() => {}); }
/** One character's tile and what the side panel says, after a real click on it. */
export async function look(page, id) {
  await page.evaluate((id) => document.querySelector(`.char-tile[data-look="${id}"]`).scrollIntoView({ block: 'center' }), id); await page.click(`.char-tile[data-look="${id}"]`);
  await page.waitForFunction((id) => document.querySelector(`.char-tile[data-look="${id}"]`)?.classList.contains('previewing') && document.getElementById('char-choose'), id, { timeout: 30000, polling: 100 }).catch(() => {}); await page.waitForTimeout(250);
  return page.evaluate((id) => { const t = document.querySelector(`.char-tile[data-look="${id}"]`), b = document.getElementById('char-choose'), img = t.querySelector('img');
    return { locked: t.classList.contains('locked'), says: t.querySelector('.lock-hint')?.textContent ?? '', title: t.title, chosen: !!t.querySelector('.chosen-badge'), button: b?.textContent ?? '', off: !!b?.disabled, tip: b?.title ?? '', picture: img.complete && img.naturalWidth > 0, dark: getComputedStyle(img).filter }; }, id);
}
export const say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
/** Aim at the nearest zombie in sight and fire, real shots through the page's own input (reload when empty, the knife up close), until `n` are down, you are, or the match is over. */
export async function shootUntil(page, n, secs = 120) { let seen = ''; for (const s = Date.now(); Date.now() - s < secs * 1000; ) { const k = await page.evaluate(async (n) => { const cs = window.__cs; if (!cs?.career?.() || cs.phase() !== 'playing' || !cs.local?.alive || cs.career().kills >= n) { window.__autoInput = { buttons: 0 }; return { over: true, kills: cs?.career?.()?.kills }; }
    const z = await window.__sim.eval(`(m, me) => { const p = me.move.pos, eye = { x: p.x, y: p.y + 1.6, z: p.z }; const all = m.actors().filter((a) => a.npc?.role === 'zombie' && a.alive).map((a) => { const q = a.move.pos, c = { x: q.x, y: q.y + 1.2, z: q.z }; return { x: c.x - eye.x, y: c.y - eye.y, z: c.z - eye.z, d: Math.hypot(c.x - eye.x, c.z - eye.z), sees: m.physics.lineOfSight(eye, c) }; }).sort((a, b) => a.d - b.d); return { z: all.find((a) => a.sees) ?? null, near: all[0]?.d, hp: me.health, w: me.current, mag: me.weapons.get(me.current)?.mag }; }`).catch((e) => ({ bad: String(e) }));
    const i = window.__cs.input; let buttons = 0; if (z.z) { i.yaw = Math.atan2(z.z.x, z.z.z); i.pitch = Math.atan2(z.z.y, z.z.d); if (z.mag > 0) buttons = z.z.d < 22 ? 2 : 0; else buttons = z.z.d < 2.2 ? 2048 : 4; } else if (z.mag < 15) buttons = 4; window.__autoInput = { buttons }; return { kills: cs.career().kills, d: z.z ? Math.round(z.z.d) : null, near: Math.round(z.near ?? -1), hp: Math.round(z.hp), mag: z.mag, bad: z.bad }; }, n).catch(() => ({ over: true }));
  const line = JSON.stringify([k.kills, Math.round((k.d ?? 99) / 5), k.hp]); if (line !== seen) { seen = line; if (process.env.TALK) say('     ', JSON.stringify(k)); } if (k.over) return k.kills; await page.waitForTimeout(60); } }
