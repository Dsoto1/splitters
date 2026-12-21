// RECUR-TEAMS-a study (2026-12-21; prototype, never lands): pictures of Match setup's team cards after Random teams,
// at 6 and 8 teams, with the owner's 20 and with options A (+Grove), B (+Coral) and C (+Nova), in each Colour vision
// setting; and one swatch sheet of the 20 + the candidates under each view.
// Needs a client built with tools/proto/team-colours-pictures.patch applied (the candidates come in by localStorage
// 'proto.teamCandidates'; the setting by 'tiletrigger.colourVision', as Options saves it). Random teams runs in the
// real page with Math.random seeded (mulberry32, seed 1), so a picture can be taken again.
// Each picture: the screen as captured, then the same pixels through the setting's simulation (colourSim.ts:
// Red-green safe → deuteranopia and protanopia, Tritanopia → tritanopia; the game itself never filters the screen:
// the copies show what a player with that colour vision sees).
// Run (one browser machine-wide): pnpm build; [CHROMIUM=<path>] node tools/proto/teamColourPictures.mjs [outDir]
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { seenDelta, simulateHex } from '../../packages/client/src/game/colourSim.ts';
import { TEAM_EMBLEM_ART, teamEmblemBody } from '../../packages/client/src/game/teamEmblems.ts';

const OUT = process.argv[2] ?? 'docs/design/team-colours/2026-12-21';
const PORT = Number(process.env.PROTO_PORT ?? 4391);
const CLIENT = `http://127.0.0.1:${PORT}`;
mkdirSync(OUT, { recursive: true });

const OPTIONS = ['current', 'A', 'B', 'C'];
const VISIONS = { default: [], redgreen: ['deutan', 'protan'], tritan: ['tritan'] };
const TWENTY = [['Tide', 'TID', '#00b7ff'], ['Ember', 'EMB', '#ff5a36'], ['Havoc', 'HVK', '#a800ff'], ['Frost', 'FRO', '#7fd6ff'], ['Onyx', 'ONX', '#8a8a8a'], ['Viper', 'VIP', '#7cff56'], ['Rift', 'RFT', '#c084ff'], ['Apex', 'APX', '#ffd166'], ['Echo', 'ECO', '#00e5ff'], ['Volt', 'VLT', '#ffe600'], ['Vortex', 'VTX', '#ff4d9e'], ['Phantom', 'PHT', '#b3b3ff'], ['Flint', 'FLN', '#d97945'], ['Talon', 'TLN', '#e53935'], ['Surge', 'SRG', '#00ffd1'], ['Wraith', 'WRH', '#ffffff'], ['Cinder', 'CND', '#ff8c42'], ['Stratus', 'STR', '#4da3ff'], ['Reign', 'RGN', '#d4af37'], ['Rook', 'ROK', '#5e7fff']];
const CANDIDATES = [['Grove', 'GRV', '#00a569'], ['Coral', 'CRL', '#ffa5b4'], ['Nova', 'NVA', '#d200a5']];

// colourSim.ts's simulate() for the page, types stripped.
const simSource = stripTypeScriptTypes(readFileSync(new URL('../../packages/client/src/game/colourSim.ts', import.meta.url), 'utf8')).replace(/^export /gm, '');

const preview = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-preview.pid, 'SIGTERM'); } catch {} };
process.on('exit', stop);
for (let k = 0; k < 60; k++) { try { if ((await fetch(CLIENT)).ok) break; } catch {} await sleep(500); }

const CHROMIUM = process.env.CHROMIUM || '';
const browser = await chromium.launch({ ...(CHROMIUM ? { executablePath: CHROMIUM } : { channel: 'chromium' }), args: ['--use-gl=angle', '--use-angle=swiftshader'] });
const shots = [];
try {
  // A page that turns a PNG into its simulated copies, side by side with labels.
  const lab = await (await browser.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  await lab.setContent('<body style="margin:0;background:#05070b"></body>');
  await lab.addScriptTag({ content: simSource });
  const compose = (png, views, title) =>
    lab.evaluate(async ({ png, views, title }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const [w, h] = [img.width, img.height];
      const head = 30;
      const cv = document.createElement('canvas');
      cv.width = w * (1 + views.length) + 12 * views.length;
      cv.height = h + head;
      const g = cv.getContext('2d');
      g.fillStyle = '#05070b';
      g.fillRect(0, 0, cv.width, cv.height);
      const names = { deutan: 'simulated: deuteranopia', protan: 'simulated: protanopia', tritan: 'simulated: tritanopia' };
      ['as the screen shows it', ...views.map((v) => names[v])].forEach((label, k) => {
        const x = k * (w + 12);
        g.drawImage(img, x, head);
        g.fillStyle = '#c9d3e6';
        g.font = '15px system-ui, sans-serif';
        g.fillText(k ? label : `${title} · ${label}`, x + 6, 20);
        if (!k) return;
        const d = g.getImageData(x, head, w, h);
        const cache = new Map();
        for (let i = 0; i < d.data.length; i += 4) {
          const key = (d.data[i] << 16) | (d.data[i + 1] << 8) | d.data[i + 2];
          let s = cache.get(key);
          if (!s) cache.set(key, (s = simulate([d.data[i], d.data[i + 1], d.data[i + 2]], views[k - 1]).map((v) => Math.round(v))));
          d.data[i] = s[0]; d.data[i + 1] = s[1]; d.data[i + 2] = s[2];
        }
        g.putImageData(d, x, head);
      });
      return cv.toDataURL('image/png').split(',')[1];
    }, { png, views, title });

  for (const [k, option] of OPTIONS.entries())
    for (const [vision, views] of Object.entries(VISIONS))
      for (const n of [6, 8]) {
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
        const page = await ctx.newPage();
        await page.addInitScript(({ n, k, vision }) => {
          localStorage.setItem('cs.arcade', JSON.stringify({ map: 'sandgate', mode: 'core.tdm', bots: 2, skill: 'easy', scoreLimit: 40, minutes: 10, teams: Array(n).fill(2) }));
          localStorage.setItem('proto.teamCandidates', String(k));
          localStorage.setItem('tiletrigger.colourVision', vision);
          let seed = 1;
          Math.random = () => {
            seed = (seed + 0x6d2b79f5) | 0;
            let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
        }, { n, k, vision });
        await page.goto(`${CLIENT}/?test=1`);
        await page.waitForFunction(() => window.__front, null, { timeout: 60000 });
        await page.evaluate(() => document.getElementById('nav-play').click());
        await page.waitForSelector('#arcade-team-cards', { state: 'attached', timeout: 30000 });
        await page.evaluate(() => document.getElementById('setup-tab-match').click());
        await page.waitForFunction((n) => document.querySelectorAll('#arcade-team-cards .team-card').length === n, n, { timeout: 10000 });
        await page.click('#arcade-team-random-all');
        await page.waitForFunction((n) => document.querySelectorAll('#arcade-team-cards .team-emb').length === n, n, { timeout: 10000 });
        await page.evaluate(() => document.getElementById('arcade-team-cards')?.scrollIntoView({ block: 'center' }));
        await sleep(300);
        const info = await page.evaluate(() => ({
          teams: [...document.querySelectorAll('#arcade-team-cards .team-card')].map((c) => `${c.querySelector('.team-name')?.value} ${c.style.getPropertyValue('--team')}`),
          clash: document.getElementById('arcade-team-clash')?.textContent?.trim() ?? '',
        }));
        // The cards and the warning line under them.
        const box = await page.evaluate(() => {
          const a = document.getElementById('arcade-team-cards').getBoundingClientRect();
          const w = document.getElementById('arcade-team-clash')?.getBoundingClientRect();
          const bottom = Math.max(a.bottom, w && w.height ? w.bottom : 0);
          return { x: Math.max(0, a.left - 8), y: Math.max(0, a.top - 8), width: a.width + 16, height: bottom - a.top + 16 };
        });
        const png = (await page.screenshot({ clip: box })).toString('base64');
        const title = `${option === 'current' ? 'current 20' : `option ${option} (${20 + k})`} · ${vision} · ${n} teams`;
        const out = await compose(png, views, title);
        const file = `${OUT}/setup-${option}-${vision}-${n}.png`;
        writeFileSync(file, Buffer.from(out, 'base64'));
        shots.push({ file, ...info });
        console.log(file, info.teams.join(', '), info.clash ? `WARNING: ${info.clash}` : 'no warning');
        await ctx.close();
      }

  // The swatch sheet: the 20 and the candidates, each view a row: plate, emblem, name, tag, hex; the candidates marked.
  const all = [...TWENTY, ...CANDIDATES];
  const rows = [[null, 'normal vision'], ['deutan', 'deuteranopia'], ['protan', 'protanopia'], ['tritan', 'tritanopia']];
  const nearest = (hex, view) => Math.min(...TWENTY.filter((t) => t[2] !== hex).map((t) => seenDelta(hex, t[2], view)));
  const cell = (t, view, k) => {
    const c = view ? simulateHex(t[2], view) : t[2];
    const cand = k >= 20;
    const id = t[0].toLowerCase();
    const emb = TEAM_EMBLEM_ART[id] ? `<svg viewBox="0 0 100 100" width="34" height="34">${teamEmblemBody(id, c)}</svg>` : '';
    return `<div class="sw${cand ? ' cand' : ''}"><div class="chip" style="background:${c}"></div><div class="plate" style="box-shadow:inset 0 0 0 2px ${c}">${emb}</div><b style="color:${c}">${t[0]}</b><span>${t[1]} ${t[2]}</span>${cand ? `<i>nearest of the 20: ΔE ${nearest(t[2], view).toFixed(1)}</i>` : ''}</div>`;
  };
  const html = `<style>body{margin:0;background:#0b0f17;color:#c9d3e6;font:13px system-ui,sans-serif;padding:14px}h2{font-size:15px;margin:10px 0 6px}.row{display:flex;gap:6px;flex-wrap:nowrap}.sw{width:74px;background:#121827;border:1px solid #232c40;border-radius:3px;padding:5px;display:flex;flex-direction:column;align-items:center;gap:3px}.sw.cand{border:2px dashed #e8eef9}.chip{width:62px;height:22px;border-radius:2px}.plate{width:40px;height:40px;border-radius:50%;background:#0d1119;display:grid;place-items:center}span{font-size:10px;color:#8d98ad}i{font-size:9px;color:#e8eef9;text-align:center}</style>
<h1 style="font-size:17px;margin:0">The owner's 20 team colours + candidates Grove, Coral, Nova (dashed) · RECUR-TEAMS-a study, 2026-12-21 · candidate emblems are placeholders (the plain team symbols' hexagon, cross, down triangle)</h1>
${rows.map(([v, label]) => `<h2>${label}${v ? ' (simulated, colourSim.ts)' : ''}</h2><div class="row">${all.map((t, k) => cell(t, v, k)).join('')}</div>`).join('')}`;
  const sheet = await (await browser.newContext({ viewport: { width: 1900, height: 900 }, deviceScaleFactor: 1 })).newPage();
  await sheet.setContent(html);
  await sheet.screenshot({ path: `${OUT}/swatches-20-plus-candidates.png`, fullPage: true });
  console.log(`${OUT}/swatches-20-plus-candidates.png`);
  writeFileSync(`${OUT}/shots.json`, JSON.stringify(shots, null, 1) + '\n');
} finally {
  await browser.close();
  stop();
}
