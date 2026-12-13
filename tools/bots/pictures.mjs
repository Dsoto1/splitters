// Bot review pictures (docs/bots/2026-12-11-review.md), drawn from tools/bots/trace.ts's output as SVG and rendered
// by a browser at deviceScaleFactor 2 to JPEGs:
//   bot-review-floors-<map>.jpg   reachable walkable ground by floor band (green reached, red not) with where bots
//                                 stood over the match (dots);
//   bot-review-snipers-<map>.jpg  the map's sniper spots by height, the ones bots held, and how long;
//   bot-review-sync-<map>.jpg     a timeline of every bot's re-routes and re-decisions over 30 s, the director's
//                                 once-a-second ticks marked, and bot CPU a tick below.
//   <prefix>-jobs-<map>.jpg       (ONLY=jobs) bots' positions coloured by the job their weapon gives, before and after.
//                                 (PREFIX=<name> instead of bot-review, e.g. bot-fixes-1: a picture after a change)
//
//   node tools/bots/pictures.mjs <dir> <map> <run file stem, e.g. st_johns-tdm-32> [out dir=docs/pictures]
// CHROMIUM=<path> picks the browser binary (default: Playwright's own, else /usr/bin/google-chrome).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [dir = 'bot-review-out', mapId = 'st_johns', stem = 'st_johns-tdm-32', outDir = 'docs/pictures'] = process.argv.slice(2);
const nav = JSON.parse(readFileSync(`${dir}/${mapId}-nav.json`, 'utf8'));
const run = JSON.parse(readFileSync(`${dir}/${stem}.json`, 'utf8'));
// PREFIX=<name> names the pictures <name>-floors-<map>.jpg and so on (default bot-review); BEFORE=<trace json> adds an
// earlier run's share of bot time to each floor panel, for a before and after.
const PREFIX = process.env.PREFIX ?? 'bot-review';
const before = process.env.BEFORE ? JSON.parse(readFileSync(process.env.BEFORE, 'utf8')) : null;

const C = { bg: '#ffffff', ink: '#191919', ink2: '#666666', grid: '#e6e6e6', ground: '#d9d9d9', reached: '#008a17', unreached: '#ec4647', s1: '#257de0', s2: '#f47230', s3: '#00b894', s4: '#f2a600', s5: '#6a4ce2' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

function bandOf(p) {
  const h = p.h ?? p.y;
  if (h < 2) return p.sky ? 'ground' : 'ground (indoors)';
  if (p.sky) return 'roof / open high';
  if (h < 6.5) return 'floor 2';
  if (h < 10.5) return 'floor 3';
  return 'floor 4+';
}

// Map extent from the walkable ground.
let minX = Infinity;
let maxX = -Infinity;
let minZ = Infinity;
let maxZ = -Infinity;
for (const p of nav.polys) {
  for (let i = 0; i < p.pts.length; i += 2) {
    minX = Math.min(minX, p.pts[i]);
    maxX = Math.max(maxX, p.pts[i]);
    minZ = Math.min(minZ, p.pts[i + 1]);
    maxZ = Math.max(maxZ, p.pts[i + 1]);
  }
}

// (The vantage spots too, some at the map's edge, and a margin.)
for (const sp of run.spots) {
  minX = Math.min(minX, sp.x);
  maxX = Math.max(maxX, sp.x);
  minZ = Math.min(minZ, sp.z);
  maxZ = Math.max(maxZ, sp.z);
}
minX -= 8;
maxX += 8;
minZ -= 8;
maxZ += 8;

function panel(w, title, body, sub = '') {
  const s = w / (maxX - minX);
  const h = (maxZ - minZ) * s;
  const X = (x) => ((x - minX) * s).toFixed(1);
  const Z = (z) => ((z - minZ) * s).toFixed(1);
  const poly = (p, fill, op = 1) => `<polygon points="${Array.from({ length: p.pts.length / 2 }, (_, i) => `${X(p.pts[i * 2])},${Z(p.pts[i * 2 + 1])}`).join(' ')}" fill="${fill}" fill-opacity="${op}"/>`;
  return { w, h, X, Z, poly, s, head: `<text x="0" y="-26" font-size="15" font-weight="600" fill="${C.ink}">${esc(title)}</text><text x="0" y="-8" font-size="12" fill="${C.ink2}">${esc(sub)}</text>`, body };
}

async function render(name, svg, width, height) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:${C.bg};font-family:Helvetica,Arial,sans-serif}</style></head><body>${svg}</body></html>`;
  const tmp = `${dir}/${name}.html`;
  writeFileSync(tmp, html);
  const exe = process.env.CHROMIUM || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
  const browser = await chromium.launch(exe ? { executablePath: exe } : {});
  const page = await browser.newPage({ viewport: { width: Math.ceil(width), height: Math.ceil(height) }, deviceScaleFactor: 2 });
  await page.goto(`file://${tmp}`);
  await page.screenshot({ path: `${outDir}/${name}.jpg`, type: 'jpeg', quality: 86, fullPage: true });
  await browser.close();
  console.log(`${outDir}/${name}.jpg`);
}

// 1. Floors: one panel per band above ground, reached and not; bot positions as dots.
async function floors() {
  const bands = ['floor 2', 'floor 3', 'floor 4+', 'roof / open high'];
  const pw = 520;
  const cols = 2;
  const pts = [];
  for (const [, rows] of run.samples) for (const r of rows) if (r[1] && !r[11]) pts.push({ x: r[2], z: r[4], b: bandOf({ h: r[5] ?? r[3], y: r[3], sky: r[6] }) });
  const total = pts.length;
  const was = [];
  if (before) for (const [, rows] of before.samples) for (const r of rows) if (r[1] && !r[11]) was.push(bandOf({ h: r[5] ?? r[3], y: r[3], sky: r[6] }));
  const area = (b, reached) => nav.polys.filter((p) => bandOf(p) === b && (reached === undefined || !!p.reached === reached)).reduce((a, p) => a + p.area, 0);
  let svg = '';
  let ph = 0;
  bands.forEach((b, i) => {
    const P = panel(pw, b, '');
    ph = P.h;
    const ox = 20 + (i % cols) * (pw + 30);
    const oy = 140 + Math.floor(i / cols) * (P.h + 70);
    let g = '';
    for (const p of nav.polys) if (bandOf(p).startsWith('ground')) g += P.poly(p, C.ground, 0.55);
    for (const p of nav.polys) if (bandOf(p) === b) g += P.poly(p, p.reached ? C.reached : C.unreached, 0.85);
    const here = pts.filter((p) => p.b === b);
    for (const p of here) g += `<circle cx="${P.X(p.x)}" cy="${P.Z(p.z)}" r="2.2" fill="${C.s1}" fill-opacity="0.55"/>`;
    const sub = `walkable ${area(b).toFixed(0)} m², not reached from a spawn ${area(b, false).toFixed(0)} m² · bots here ${((100 * here.length) / total).toFixed(1)}% of the time${before ? ` (before ${((100 * was.filter((x) => x === b).length) / Math.max(1, was.length)).toFixed(1)}%)` : ''}`;
    svg += `<g transform="translate(${ox},${oy})"><text x="0" y="-26" font-size="15" font-weight="600" fill="${C.ink}">${esc(b === 'roof / open high' ? 'Roofs and open ground 2 m+ up' : b === 'floor 2' ? 'Floor 2 (2-6.5 m up, under a roof)' : b === 'floor 3' ? 'Floor 3 (6.5-10.5 m up, under a roof)' : 'Floor 4 and up (10.5 m+, under a roof)')}</text><text x="0" y="-8" font-size="12" fill="${C.ink2}">${esc(sub)}</text><rect x="-1" y="-1" width="${pw + 2}" height="${P.h + 2}" fill="none" stroke="${C.grid}"/>${g}</g>`;
  });
  const W = 20 + cols * (pw + 30);
  const H = 140 + 2 * (ph + 70);
  const ground = pts.filter((p) => p.b.startsWith('ground')).length;
  const head = `<text x="20" y="30" font-size="20" font-weight="700" fill="${C.ink}">${esc(`${run.meta.map}: where bots can walk above the ground, and where they stood`)}</text>
<text x="20" y="52" font-size="13" fill="${C.ink2}">${esc(`Navmesh polygons by height over the terrain (grey: ground level). Green: a route reaches it from a spawn; red: no route. Blue dots: bots, every 0.5 s, ${run.meta.bots} bots ${run.meta.mode} ${run.meta.seconds} s.`)}</text>
<text x="20" y="70" font-size="13" fill="${C.ink2}">${esc(`Bots at ground level ${((100 * ground) / total).toFixed(1)}% of their time. North (-z) up.`)}</text>
<g transform="translate(${W - 330},20)"><rect width="12" height="12" fill="${C.reached}"/><text x="18" y="11" font-size="12" fill="${C.ink}">reached</text><rect x="90" width="12" height="12" fill="${C.unreached}"/><text x="108" y="11" font-size="12" fill="${C.ink}">no route</text><circle cx="196" cy="6" r="4" fill="${C.s1}"/><text x="206" y="11" font-size="12" fill="${C.ink}">a bot (0.5 s)</text></g>`;
  await render(`${PREFIX}-floors-${mapId}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif">${head}${svg}</svg>`, W, H);
}

// 2. Snipers: every sniper spot (by height), the held ones sized by seconds held; posts over time.
async function snipers() {
  const pw = 900;
  const P = panel(pw, '', '');
  let g = '';
  for (const p of nav.polys) g += P.poly(p, C.ground, bandOf(p).startsWith('ground') ? 0.5 : 0.9);
  const held = new Map();
  for (const p of run.posts.filter((x) => x.kind === 'sniper')) {
    const h = held.get(p.spot) ?? { s: 0, n: 0, shots: 0, x: p.x, z: p.z };
    h.s += (p.to - p.from) / run.meta.tickRate;
    h.n++;
    h.shots += p.shots ?? 0;
    held.set(p.spot, h);
  }
  const hcol = (h) => (h < 2 ? C.s4 : h < 6 ? C.s2 : C.s5);
  for (const s of run.spots.filter((x) => x.kind === 'sniper')) {
    g += `<circle cx="${P.X(s.x)}" cy="${P.Z(s.z)}" r="5" fill="none" stroke="${hcol(s.height)}" stroke-width="2"/>`;
    const yaw = Math.atan2(0, 1);
    void yaw;
  }
  const placed = [];
  for (const [i, h] of held) {
    const s = run.spots.find((x) => x.i === i);
    const r = 4 + Math.sqrt(h.s) * 1.6;
    g += `<circle cx="${P.X(s.x)}" cy="${P.Z(s.z)}" r="${r.toFixed(1)}" fill="${hcol(s.height)}" fill-opacity="0.75" stroke="#fff" stroke-width="2"/>`;
    // Labels right of the spot (left of it near the right edge), moved down past one already there.
    const leftSide = +P.X(s.x) > pw * 0.8;
    const lx = leftSide ? +P.X(s.x) - r - 3 : +P.X(s.x) + r + 3;
    let ly = +P.Z(s.z) + 4;
    while (placed.some(([x, y]) => Math.abs(x - lx) < 110 && Math.abs(y - ly) < 14)) ly += 14;
    placed.push([lx, ly]);
    g += `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" font-size="11" fill="${C.ink}" text-anchor="${leftSide ? 'end' : 'start'}" paint-order="stroke" stroke="#fff" stroke-width="3">${h.s.toFixed(0)} s, ${h.shots} shot${h.shots === 1 ? '' : 's'}</text>`;
  }
  const sn = run.posts.filter((x) => x.kind === 'sniper');
  const W = pw + 40;
  const H = P.h + 150;
  const head = `<text x="20" y="30" font-size="20" font-weight="700" fill="${C.ink}">${esc(`${run.meta.map}: sniper spots and the ones bots held (${run.meta.bots} bots, ${run.meta.mode}, ${run.meta.seconds} s)`)}</text>
<text x="20" y="52" font-size="13" fill="${C.ink2}">${esc(`Rings: the map's ${run.spots.filter((x) => x.kind === 'sniper').length} sniper spots (vantage.ts), coloured by height over the ground round them.`)}</text><text x="20" y="70" font-size="13" fill="${C.ink2}">${esc(`Filled: spots a sniper held, sized by seconds held in all; label: seconds held, shots fired from it.`)}</text>
<text x="20" y="88" font-size="13" fill="${C.ink2}">${esc(`${run.bots.filter((b) => b.role === 'sniper').length} sniper-role bots; ${sn.length} holds on ${held.size} spots.`)}</text>
<g transform="translate(20,98)"><circle cx="6" cy="6" r="5" fill="${C.s4}"/><text x="16" y="10" font-size="12" fill="${C.ink}">under 2 m up</text><circle cx="116" cy="6" r="5" fill="${C.s2}"/><text x="126" y="10" font-size="12" fill="${C.ink}">2-6 m</text><circle cx="186" cy="6" r="5" fill="${C.s5}"/><text x="196" y="10" font-size="12" fill="${C.ink}">6 m and up</text></g>`;
  await render(`${PREFIX}-snipers-${mapId}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif">${head}<g transform="translate(20,130)">${g}</g></svg>`, W, H);
}

// 3. Timeline: 30 s of every bot's re-routes and re-decisions, coloured by what it was doing; director ticks marked.
async function timeline() {
  const T0 = Number(process.env.FROM ?? 120) * run.meta.tickRate;
  const span = 30 * run.meta.tickRate;
  const W = 1100;
  const left = 150;
  const pw = W - left - 30;
  const bots = run.bots.slice().sort((a, b) => (a.side < b.side ? -1 : a.side > b.side ? 1 : a.slot - b.slot));
  const row = Math.max(7, Math.min(14, 420 / bots.length));
  const top = 115;
  const ph = row * bots.length;
  const X = (t) => left + ((t - T0) / span) * pw;
  const FIGHT = new Set(['fight', 'closeIn', 'chase', 'ambush', 'flank', 'investigate', 'cover', 'retreat', 'throw', 'engage']);
  const kindCol = (e) => (e[4] === 'regroup' ? C.s1 : e[4] === 'squad' || e[4] === 'squadWait' ? C.s5 : e[4] === 'pickup' ? C.s4 : FIGHT.has(e[4]) ? C.s2 : '#9c9c9c');
  let g = '';
  // Director ticks, per side.
  const sides = [...new Set(bots.map((b) => b.side))];
  for (const [t, side] of run.dirTicks) {
    if (t < T0 || t > T0 + span) continue;
    const ys = bots.map((b, i) => (b.side === side ? i : -1)).filter((i) => i >= 0);
    g += `<rect x="${X(t) - 0.5}" y="${top + ys[0] * row}" width="1.2" height="${ys.length * row}" fill="${C.ink2}" fill-opacity="0.45"/>`;
  }
  bots.forEach((b, i) => {
    if (i % 2 === 0) g += `<rect x="${left}" y="${top + i * row}" width="${pw}" height="${row}" fill="#f6f6f6"/>`;
    g += `<text x="${left - 6}" y="${top + i * row + row * 0.75}" font-size="${Math.min(11, row - 1)}" text-anchor="end" fill="${C.ink2}">${esc(`${b.side} ${b.slot} ${b.role ?? ''}`)}</text>`;
  });
  const ix = new Map(bots.map((b, i) => [b.slot, i]));
  for (const e of run.events) {
    if (e[0] < T0 || e[0] > T0 + span || e[2] === 'turn') continue;
    const col = kindCol(e);
    const y = top + ix.get(e[1]) * row + row / 2;
    g += `<circle cx="${X(e[0]).toFixed(1)}" cy="${y.toFixed(1)}" r="${Math.min(4, row / 2 - 0.5)}" fill="${col}" stroke="#fff" stroke-width="0.8"/>`;
  }
  // Re-routes per 100 ms below.
  const by = new Map();
  for (const e of run.events) if (e[0] >= T0 && e[0] < T0 + span && e[2] !== 'turn') by.set(Math.floor(e[0] / 6), (by.get(Math.floor(e[0] / 6)) ?? 0) + 1);
  const top2 = top + ph + 40;
  const h2 = 90;
  const most = Math.max(5, ...by.values());
  for (const [k, v] of by) g += `<rect x="${X(k * 6).toFixed(1)}" y="${(top2 + h2 - (v / most) * h2).toFixed(1)}" width="${Math.max(1.5, (6 / span) * pw - 0.6).toFixed(1)}" height="${((v / most) * h2).toFixed(1)}" fill="${v >= 5 ? C.unreached : C.ink2}" rx="1"/>`;
  g += `<line x1="${left}" x2="${left + pw}" y1="${top2 + h2 - (5 / most) * h2}" y2="${top2 + h2 - (5 / most) * h2}" stroke="${C.unreached}" stroke-dasharray="3 3"/><text x="${left - 6}" y="${top2 + h2 - (5 / most) * h2 + 4}" font-size="11" text-anchor="start" fill="${C.unreached}" dx="${pw + 8 - left + left}">5</text>`;
  g += `<text x="${left - 6}" y="${top2 + 12}" font-size="11" text-anchor="end" fill="${C.ink2}">bots re-routing</text><text x="${left - 6}" y="${top2 + 26}" font-size="11" text-anchor="end" fill="${C.ink2}">per 100 ms</text>`;
  // CPU a tick below.
  const top3 = top2 + h2 + 40;
  const h3 = 90;
  const ai = run.ticks.ai.slice(T0, T0 + span);
  const mostMs = Math.max(1, ...ai);
  let d = '';
  ai.forEach((v, i) => (d += `${i ? 'L' : 'M'}${X(T0 + i).toFixed(1)},${(top3 + h3 - (v / mostMs) * h3).toFixed(1)}`));
  g += `<path d="${d}" fill="none" stroke="${C.s1}" stroke-width="1.2"/><text x="${left - 6}" y="${top3 + 12}" font-size="11" text-anchor="end" fill="${C.ink2}">bot CPU a tick</text><text x="${left - 6}" y="${top3 + 26}" font-size="11" text-anchor="end" fill="${C.ink2}">(max ${mostMs.toFixed(1)} ms)</text><line x1="${left}" x2="${left + pw}" y1="${top3 + h3}" y2="${top3 + h3}" stroke="${C.grid}"/>`;
  for (let s = 0; s <= 30; s += 5) g += `<text x="${X(T0 + s * run.meta.tickRate)}" y="${top3 + h3 + 16}" font-size="11" text-anchor="middle" fill="${C.ink2}">${T0 / run.meta.tickRate + s} s</text>`;
  const H = top3 + h3 + 40;
  const head = `<text x="20" y="30" font-size="20" font-weight="700" fill="${C.ink}">${esc(`${run.meta.map}: every bot's new routes and decisions over 30 s (${run.meta.bots} bots, ${run.meta.mode})`)}</text>
<text x="20" y="52" font-size="13" fill="${C.ink2}">${esc(`A row per bot (side, slot, role). A dot: a new route or a change of state. Grey lines: that side's director/team-brain update (once a second).`)}</text><text x="20" y="68" font-size="13" fill="${C.ink2}">${esc(`Below: bots re-routing per 100 ms (red: 5 or more), and the bots' CPU a tick (Match.lastAiMs).`)}</text>
<g transform="translate(20,80)">${[['regrouping on its squad leader', C.s1], ['squad goal', C.s5], ['going for a pickup', C.s4], ['in or after a fight', C.s2], ['anything else', '#9c9c9c']].map(([t, c], i) => `<circle cx="${6 + i * 205}" cy="6" r="5" fill="${c}"/><text x="${16 + i * 205}" y="10" font-size="12" fill="${C.ink}">${esc(t)}</text>`).join('')}</g>`;
  await render(`${PREFIX}-sync-${mapId}-${run.meta.bots}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif">${head}${g}</svg>`, W, H);
  void sides;
}

// 4. Jobs (ONLY=jobs; docs/bots/2026-12-11-roles.md): where bots stood, a dot every 0.5 s coloured by the job their
// weapons give (trace column 12), off the ground drawn bigger; recon's held sniper spots ringed. With BEFORE, the earlier
// run beside it.
async function jobs() {
  const COL = { recon: C.s5, support: C.s2, assault: C.s1, close: C.s3 };
  const pw = 560;
  const one = (r, title) => {
    const P = panel(pw, '', '');
    let g = '';
    for (const p of nav.polys) g += P.poly(p, C.ground, bandOf(p).startsWith('ground') ? 0.45 : 0.9);
    const n = { recon: 0, support: 0, assault: 0, close: 0 };
    const hi = { recon: 0, support: 0, assault: 0, close: 0 };
    for (const [, rows] of r.samples)
      for (const x of rows) {
        if (!x[1] || x[11]) continue;
        const j = x[13] ?? x[12] ?? 'assault';
        if (!(j in n)) continue;
        n[j]++;
        const high = x[5] !== null && x[5] >= 2;
        if (high) hi[j]++;
        g += `<circle cx="${P.X(x[2])}" cy="${P.Z(x[4])}" r="${high ? 2.6 : 1.4}" fill="${COL[j]}" fill-opacity="${high ? 0.75 : 0.28}"/>`;
      }
    for (const p of r.posts.filter((q) => q.kind === 'sniper')) g += `<circle cx="${P.X(p.x)}" cy="${P.Z(p.z)}" r="${(4 + Math.sqrt((p.to - p.from) / r.meta.tickRate)).toFixed(1)}" fill="none" stroke="${C.ink}" stroke-width="1.6"/>`;
    const tot = Object.values(n).reduce((a, b) => a + b, 0);
    const sub = Object.keys(n).map((j) => `${j} ${((100 * n[j]) / Math.max(1, tot)).toFixed(0)}% (${((100 * hi[j]) / Math.max(1, n[j])).toFixed(0)}% up)`).join(' · ');
    return { P, svg: `<text x="0" y="-26" font-size="15" font-weight="600" fill="${C.ink}">${esc(title)}</text><text x="0" y="-8" font-size="12" fill="${C.ink2}">${esc(sub)}</text><rect x="-1" y="-1" width="${pw + 2}" height="${P.h + 2}" fill="none" stroke="${C.grid}"/>${g}` };
  };
  const panels = before ? [one(before, 'Before: jobs by weapon not played'), one(run, 'After: bots play the job their weapon gives')] : [one(run, 'Bots by the job their weapon gives')];
  const ph = panels[0].P.h;
  const W = 20 + panels.length * (pw + 30);
  const H = 150 + ph + 30;
  let svg = '';
  panels.forEach((q, i) => (svg += `<g transform="translate(${20 + i * (pw + 30)},140)">${q.svg}</g>`));
  const head = `<text x="20" y="30" font-size="20" font-weight="700" fill="${C.ink}">${esc(`${run.meta.map}: where bots stood by the job their weapon gives (${run.meta.bots} bots, ${run.meta.mode}, ${run.meta.seconds} s)`)}</text>
<text x="20" y="52" font-size="13" fill="${C.ink2}">${esc('A dot every 0.5 s per bot; big dots 2 m or more above the ground (upper floors, roofs). Black rings: sniper spots recon held, sized by time held. North (-z) up.')}</text>
<g transform="translate(20,70)">${Object.entries(COL).map(([t, c], i) => `<circle cx="${6 + i * 230}" cy="6" r="5" fill="${c}"/><text x="${16 + i * 230}" y="10" font-size="12" fill="${C.ink}">${esc({ recon: 'recon (sniper, marksman)', support: 'support (machine gun, launcher)', assault: 'assault (rifle)', close: 'close quarters (SMG, shotgun)' }[t])}</text>`).join('')}</g>`;
  await render(`${PREFIX}-jobs-${mapId}`, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Helvetica,Arial,sans-serif">${head}${svg}</svg>`, W, H);
}

const which = (process.env.ONLY ?? 'floors,snipers,timeline').split(',');
if (which.includes('jobs')) await jobs();
if (which.includes('floors')) await floors();
if (which.includes('snipers')) await snipers();
if (which.includes('timeline')) await timeline();
