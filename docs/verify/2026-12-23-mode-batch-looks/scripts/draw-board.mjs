// The final board after a match nobody won (23 Dec 2026): its top line says "a draw", in every view of the screen; in
// Zombies, where everyone is on one side, it only says that the match is over.
// BASE: a served client build; OUT: a folder for the pictures; CHROMIUM: a browser binary.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { BASE = 'http://127.0.0.1:4173', OUT = join(tmpdir(), 'draw-board'), CHROMIUM } = process.env;
mkdirSync(OUT, { recursive: true });
let bad = 0;
const want = (ok, what, x) => { if (!ok) bad++; console.log(new Date().toISOString().slice(11, 19), ok ? 'right' : 'WRONG', what, x === undefined ? '' : JSON.stringify(x)); };
const CASES = [
  // [name of the picture, address, what the board says]
  ['tdm', 'offline=sandgate&gamemode=core.tdm', 'Match over: a draw'],
  ['tdm-two', 'offline=sandgate&gamemode=core.tdm&seats=2', 'Match over: a draw'],
  ['deathmatch', 'offline=sandgate&gamemode=core.deathmatch', 'Match over: a draw'],
  ['zombies', 'offline=sandgate&gamemode=core.zombies', 'Match over'],
];
const browser = await chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] });
const errors = [];
for (const [name, address, line] of CASES) {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message.slice(0, 200)}`));
  await page.goto(`${BASE}/?test=1&god=1&name=Tester&${address}`, { waitUntil: 'domcontentloaded' });
  const up = await page.waitForFunction(() => window.__cs?.phase?.() === 'playing' && window.__cs.local?.alive, null, { timeout: 150000, polling: 200 }).then(() => true, () => false);
  if (!up) { want(false, `${name}: the match starts`); await page.context().close(); continue; }
  // Nobody has scored yet, or it is made so; then the match ends as when its time is up, and its end is held for the picture.
  const at = await page.evaluate(() => window.__sim.eval(`(m) => { for (const c of m.combatants()) c.kills = 0; m.teamPoints?.clear(); const t = m.teams ? [...m.teamScores().values()] : null; m.endMatch(); m.phaseEndTick = m.tick + 60 * 60; return { teams: t, phase: m.phase }; }`));
  await page.waitForFunction(() => window.__cs.phase() === 'intermission' && document.querySelector('#hud.sb-final .sb-result')?.textContent, null, { timeout: 30000 }).catch(() => {});
  const seen = await page.evaluate(() => {
    const shown = (x) => !!x && getComputedStyle(x).visibility === 'visible' && x.getBoundingClientRect().height > 0;
    return { board: [...document.querySelectorAll('.sb-result')].filter(shown).map((x) => x.textContent), line: [...document.querySelectorAll('#message')].filter(shown).map((x) => x.textContent) };
  });
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  want(seen.board.length > 0 && seen.board.every((t) => t === line), `${name}: the board says "${line}"`, { ...seen, ...at });
  await page.context().close();
}
want(!errors.length, 'no page error', errors);
await browser.close();
process.exit(bad ? 1 : 0);
