#!/usr/bin/env node
// ART-B readability harness (lane B, throwaway on proto/art-b-readability; PLAN.md "MapMaker art direction",
// "Review the pair"): the same stops on a map drawn at desktop size, phone size (844×390), two-view split screen and on
// Low, each also in greyscale, under the fixed light automated runs keep (the default day cycle pinned, ?test=1), so a
// batch of new surfaces is compared picture for picture with the "before" set. Out: the pictures, a contact sheet per map
// and a checklist readout (readout.json + readout.md): for each picture its greyscale contrast and edge density, and for
// each team marking (CTF flags) and breakable prop in front of the camera whether it is in view, unblocked, its size on
// screen and its greyscale contrast against what's round it. Step edges and openings are judged by eye on the sheets.
//
//   pnpm build
//   node tools/perf/readability-shots.mjs step_temple sunken_kingdom [--out <folder>] [--only desktop,phone,split,low]
//   node tools/perf/readability-shots.mjs art01_study@docs/design/art/art01a-paths/path-art01_study-jt.json …
//   options: --seed 1  --settle 8 (s at a stop)  --port 4339  --dist <build folder>  --label before
//   CHROMIUM=<browser binary>
//
// Stops: the ART baseline's saved path (docs/perf/2026-12-18-art-baseline/path-<map>.json: approach, covered = inside,
// overhead, near, far) plus two made here from the map file: "flag" (10 m from the embers flag, toward the spawns'
// middle, looking at it) and, where the map has breakable props, "breakable" (9 m from their nearest cluster).
// Software rendering here: the pictures and counts compare, the time doesn't. One browser run at a time.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const argv = process.argv.slice(2);
const opt = (k, d) => {
  const i = argv.indexOf(`--${k}`);
  return i >= 0 ? argv[i + 1] : d;
};
const maps = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
const OUT = opt('out', 'readability-shots');
const SEED = opt('seed', '1');
const SETTLE = Number(opt('settle', '8'));
const PORT = opt('port', '4339');
const LABEL = opt('label', 'before');
const MARKS = argv.includes('--marks');
const CLIENT = `http://127.0.0.1:${PORT}`;
const ALL_CONFIGS = [
  { id: 'desktop', w: 1280, h: 720, quality: 'medium', seats: 1, note: 'desktop 1280×720, Medium' },
  { id: 'phone', w: 844, h: 390, quality: 'medium', seats: 1, note: 'phone 844×390, Medium' },
  { id: 'split', w: 1280, h: 720, quality: 'medium', seats: 2, note: 'two-view split 1280×720 (each view half), Medium' },
  { id: 'low', w: 1280, h: 720, quality: 'low', seats: 1, note: 'desktop 1280×720, Low' },
  { id: 'high', w: 1280, h: 720, quality: 'high', seats: 1, note: 'desktop 1280×720, High' },
];
// --split-size 960x540: the split config smaller (a big map's two views can hang a 1280×720 screenshot in software rendering).
if (opt('split-size')) {
  const [w, h] = opt('split-size').split('x').map(Number);
  Object.assign(ALL_CONFIGS.find((c) => c.id === 'split'), { w, h, note: `two-view split ${w}×${h} (each view half), Medium` });
}
const CONFIGS = ALL_CONFIGS.filter((c) => !opt('only') || opt('only').split(',').includes(c.id));
/** --sheet: only redraw the sheets and the readout from readout.json (no browser runs). */
const SHEET_ONLY = argv.includes('--sheet');
mkdirSync(OUT, { recursive: true });

// ---------- the stops ----------

const r2 = (v) => Math.round(v * 100) / 100;
const look = (p, q) => Math.atan2(q[0] - p[0], q[2] - p[2]);

function stopsFor(id, pathFile = `${ROOT}docs/perf/2026-12-18-art-baseline/path-${id}.json`) {
  const map = JSON.parse(readFileSync(`${ROOT}maps/${id}.json`, 'utf8'));
  const stops = JSON.parse(readFileSync(pathFile, 'utf8')).map((s) => ({ ...s, name: s.name === 'covered' ? 'inside' : s.name }));
  const spawns = map.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
  const c = [spawns.reduce((a, p) => a + p[0], 0) / spawns.length, 0, spawns.reduce((a, p) => a + p[2], 0) / spawns.length];
  const away = (t, dist) => {
    const d = Math.hypot(c[0] - t[0], c[2] - t[2]) || 1;
    const p = [t[0] + ((c[0] - t[0]) / d) * dist, t[1], t[2] + ((c[2] - t[2]) / d) * dist];
    return { pos: p.map(r2), yaw: r2(look(p, t)) };
  };
  const flag = map.entities.find((e) => e.kind === 'flag' && e.team === 'embers') ?? map.entities.find((e) => e.kind === 'flag');
  // These two find their spot in the page: the first place 6–12 m from the target, on the nav mesh, with a clear line of
  // sight from eye height (tried toward the spawns' middle first, then round), looking at it.
  if (flag) stops.push({ name: 'flag', ...away(flag.position, 10), pitch: -0.08, aim: [flag.position[0], flag.position[1] + 1.2, flag.position[2]], note: `6–12 m from the ${flag.team} flag with a clear view of it` });
  const brk = BREAKABLE[id];
  if (brk) stops.push({ name: 'breakable', ...away(brk, 9), pitch: -0.12, aim: [brk[0], brk[1] + 0.5, brk[2]], note: '6–12 m from the nearest cluster of breakable props with a clear view of it' });
  return { stops, targets: targetsFor(map, id) };
}

/**
 * Breakable props by shared isBreakableProp (worked out once with the shared code: step_temple has none; sunken_kingdom
 * has six, five of them in one north-west cluster). Kept as data here so this throwaway runs with plain node.
 */
const BREAKABLE_PROPS = {
  step_temple: [],
  sunken_kingdom: [
    ['prop.im_amphorae', [-72, 3.9, 55]],
    ['prop.im_amphorae', [-54, 4, 61]],
    ['kit.crate.wood_long', [-38, 3.9, 54]],
    ['kit.drum.steel', [-70, 4, 61]],
    ['kit.drum.steel', [-48, 3.9, 54]],
    ['prop.rn_urn', [9, -4, -51]],
  ],
};
const BREAKABLE = { sunken_kingdom: [-56, 4, 57] };

/** What the readout looks for: team markings (the CTF flags, a point 1.4 m up the pole) and breakable props (0.5 m up). */
function targetsFor(map, id) {
  const t = [];
  for (const e of map.entities) if (e.kind === 'flag') t.push({ kind: 'team', name: `${e.team} flag`, at: [e.position[0], e.position[1] + 1.4, e.position[2]], up: 1.2 });
  for (const [model, p] of BREAKABLE_PROPS[id] ?? []) t.push({ kind: 'breakable', name: model, at: [p[0], p[1] + 0.5, p[2]], up: 0.8 });
  return t;
}

// ---------- the page side ----------

/** In the page: seat(s) at a stop (a second seat at the same place, same way), then which targets each view shows. */
async function pageStop([stop, settleS, targets]) {
  const slots = window.__couch?.seats?.length ? [window.__cs.slot, window.__couch.seats[0].slot] : [window.__cs.slot];
  if (stop.aim) {
    const scene0 = window.__cs.view.scene;
    const cam0 = scene0.activeCamera ?? window.__cs.view.seats[0].camera;
    const V0 = cam0.position.constructor;
    const R0 = cam0.getForwardRay(1).constructor;
    const t = stop.aim;
    const toMid = Math.atan2(stop.pos[0] - t[0], stop.pos[2] - t[2]);
    const cands = [];
    for (const rad of [10, 8, 12, 6]) for (let k = 0; k < 24; k++) { const a = toMid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 12); cands.push([t[0] + Math.sin(a) * rad, t[1], t[2] + Math.cos(a) * rad]); }
    const pts = await window.__sim.eval(((m, _me, cs) => cs.map((q) => m.nav?.closestPoint?.({ x: q[0], y: q[1], z: q[2] }, { x: 1.5, y: 4, z: 1.5 }) ?? null)).toString(), cands);
    for (let i = 0; i < cands.length; i++) {
      const p = pts?.[i];
      if (!p || Math.hypot(p.x - cands[i][0], p.z - cands[i][2]) > 1.5) continue;
      const eye = new V0(p.x, p.y + 1.6, p.z);
      const d = new V0(t[0], t[1], t[2]).subtract(eye);
      const len = d.length();
      const hit = scene0.pickWithRay(new R0(eye, d.normalizeToNew(), len), (m) => m.isEnabled() && m.isVisible && m.getTotalVertices() > 0 && !/avatar|char_|sky|backdrop|ground_?fog|cloud|weapon|vm_|flag/i.test(m.name));
      if (hit?.hit && hit.distance < len - 1.2) continue;
      stop = { ...stop, pos: [p.x, p.y, p.z], yaw: Math.atan2(t[0] - p.x, t[2] - p.z), pitch: -Math.atan2(eye.y - t[1], Math.hypot(d.x, d.z)), found: Math.round(Math.hypot(d.x, d.z)) };
      break;
    }
  }
  const place = () =>
    window.__sim.eval(
      ((m, _me, a) => {
        for (const [s, q, hold, k] of a) {
          const c = m.slots[s];
          if (!c) continue;
          const at = hold ? null : m.nav?.closestPoint?.({ x: q[0], y: q[1], z: q[2] }, { x: 4, y: 10, z: 4 });
          // (Two seats on one spot would push each other off: the second half a metre to the side.)
          const dx = k ? 0.5 : 0;
          c.move = { ...c.move, pos: at ? { x: at.x + dx, y: at.y + 0.05, z: at.z } : { x: q[0] + dx, y: q[1], z: q[2] }, velY: 0, grounded: !hold };
          c.health = 100;
        }
        return 1;
      }).toString(),
      slots.map((s, k) => [s, stop.pos, !!stop.hold, k]),
    );
  const i2 = window.__couch?.seats?.[0]?.seat.input;
  const pose = async () => {
    await place();
    window.__cs.input.yaw = stop.yaw;
    window.__cs.input.pitch = stop.pitch;
    if (i2) {
      i2.yaw = stop.yaw;
      i2.pitch = stop.pitch;
    }
  };
  await pose();
  // Held up there until the picture is taken (released by the caller after the screenshot: released here, the player
  // falls while a slow screenshot is drawn).
  if (window.__rbHold) clearInterval(window.__rbHold);
  window.__rbHold = stop.hold ? setInterval(() => void place(), 120) : null;
  await new Promise((r) => setTimeout(r, settleS * 1000));
  await pose();
  await new Promise((r) => setTimeout(r, 2000));
  // The flags where they stand now (a flag sits where the match put it, not always at its map position's height).
  const live = await window.__sim.eval((m => (m.mode?.flags ?? []).map((f) => ({ team: f.team, pos: f.pos }))).toString()).catch(() => []);
  for (const f of live ?? []) {
    const t = targets.find((x) => x.name === `${f.team} flag`);
    if (t && f.pos) t.at = [f.pos.x ?? f.pos[0], (f.pos.y ?? f.pos[1]) + 1.4, f.pos.z ?? f.pos[2]];
  }
  const scene = window.__cs.view.scene;
  const engine = scene.getEngine();
  const canvas = engine.getRenderingCanvas();
  const k = canvas.clientWidth / engine.getRenderWidth();
  const views = window.__cs.view.seats.map((seat) => {
    const cam = seat.camera;
    const V = cam.position.constructor;
    const R = cam.getForwardRay(1).constructor;
    const vp = cam.viewport.toGlobal(engine.getRenderWidth(), engine.getRenderHeight());
    const M = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
    const I = cam.getViewMatrix().constructor.Identity();
    // Babylon's Project gives y from the top of the viewport it's handed, while a camera's viewport is placed from the
    // bottom left: project into one at the top, then move it down to where the view sits (the top view of a split).
    const vpTop = engine.getRenderHeight() - vp.y - vp.height;
    const vp0 = vp.constructor ? new vp.constructor(vp.x, 0, vp.width, vp.height) : { ...vp, y: 0 };
    const proj = (p) => {
      const s = V.Project(new V(p[0], p[1], p[2]), I, M, vp0);
      return { x: s.x * k, y: (s.y + vpTop) * k, z: s.z };
    };
    const camPos = cam.globalPosition;
    const fwd = cam.getForwardRay(1).direction;
    const seen = targets.map((t) => {
      const p = new V(...t.at);
      const d = p.subtract(camPos);
      const dist = d.length();
      const ahead = d.normalizeToNew().dot(fwd) > 0;
      const s = proj(t.at);
      const top = proj([t.at[0], t.at[1] + t.up, t.at[2]]);
      const vpCss = { x: vp.x * k, y: (engine.getRenderHeight() - vp.y - vp.height) * k, w: vp.width * k, h: vp.height * k };
      const onScreen = ahead && s.z > 0 && s.z < 1 && s.x >= vpCss.x && s.x < vpCss.x + vpCss.w && s.y >= vpCss.y && s.y < vpCss.y + vpCss.h;
      let clear = false;
      if (onScreen) {
        const hit = scene.pickWithRay(new R(camPos, d.normalizeToNew(), dist + 1), (m) => m.isEnabled() && m.isVisible && m.getTotalVertices() > 0 && !/avatar|char_|sky|backdrop|ground_?fog|cloud|weapon|vm_/i.test(m.name));
        clear = !hit?.hit || hit.distance >= dist - 1.2;
      }
      return { kind: t.kind, name: t.name, dist: Math.round(dist * 10) / 10, onScreen, clear, x: Math.round(s.x), y: Math.round(s.y), px: Math.round(Math.abs(top.y - s.y)) };
    });
    // A patch of ground given by its corners on the map (stop.patch): where it lies in this view.
    const patch = stop.patch?.map((q) => proj(q)).map((q) => [Math.round(q.x), Math.round(q.y)]) ?? null;
    return { patch, viewport: { x: Math.round(vp.x * k), y: Math.round((engine.getRenderHeight() - vp.y - vp.height) * k), w: Math.round(vp.width * k), h: Math.round(vp.height * k) }, seen: seen.filter((s) => s.onScreen || s.dist < 40) };
  });
  const pos = window.__cs.view.seats.map((x) => x.camera.globalPosition);
  return { views, camY: Math.round(pos[0].y * 10) / 10, found: stop.found ?? null, off: Math.round(Math.hypot(pos[0].x - stop.pos[0], pos[0].z - stop.pos[2]) * 10) / 10 };
}

// ---------- one map at one config ----------

async function run(browser, id, cfg, plan, mapId = id) {
  const ctx = await browser.newContext({ viewport: { width: cfg.w, height: cfg.h } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
      localStorage.setItem('tiletrigger.renderScale', 'sharp');
      // Arms only: the overhead view looks straight down, where the full body would fill the middle of the picture.
      localStorage.setItem('tiletrigger.firstPerson', 'arms');
    } catch {}
  }, cfg.quality);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(`  page error: ${e.message}`));
  const t0 = Date.now();
  const log = (m) => console.log(`  [${id} ${cfg.id} ${Math.round((Date.now() - t0) / 1000)} s] ${m}`);
  await page.goto(`${CLIENT}/?test=1&seed=${SEED}&god=1&offline=${mapId}&gamemode=core.ctf&bots=1&seats=${cfg.seats}`);
  await page.waitForFunction((two) => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && (!two || window.__couch?.seats?.[0]?.slot >= 0), cfg.seats > 1, { timeout: 1500000, polling: 1000 });
  log('in play');
  await page.evaluate(async () => {
    const slots = window.__couch?.seats?.length ? [window.__cs.slot, window.__couch.seats[0].slot] : [window.__cs.slot];
    await window.__sim.eval(
      ((m, _me, keep) => {
        for (const c of m.slots) if (c && !keep.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
        for (const s of keep) if (m.slots[s]) m.slots[s].invulnerable = true;
        return 1;
      }).toString(),
      slots,
    );
  });
  await page.waitForFunction(() => !!window.__cs.view.prewarmed, null, { timeout: 300000, polling: 1000 }).catch(() => log('warm-up not done in 5 min: going on'));
  // Settled once a call comes back quickly twice running (two views on software rendering never get quick: at most 4 min).
  for (let calm = 0, t1 = Date.now(); calm < 2 && Date.now() - t1 < 4 * 60 * 1000; ) {
    const t = Date.now();
    await page.evaluate(() => 1);
    calm = Date.now() - t < (cfg.seats > 1 ? 6000 : 3000) ? calm + 1 : 0;
    if (calm < 2) await sleep(3000);
  }
  log('settled');
  // Other players' bodies hidden (split screen's two seats stand side by side and would fill each other's view).
  await page.evaluate(() => {
    const v = window.__cs.view;
    v.scene.onBeforeRenderObservable.add(() => {
      for (const a of v.avatars?.values?.() ?? []) if (a.root?.isEnabled()) a.root.setEnabled(false);
    });
  });
  await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf, .touch-controls, #touch { display: none !important; }' });
  const shots = [];
  for (const stop of plan.stops.filter((x) => !opt('stops') || opt('stops').split(',').includes(x.name))) {
    const r = await page.evaluate(pageStop, [stop, SETTLE, plan.targets]);
    if (r.off > 4) log(`MOVED: ${stop.name}: the first camera is ${r.off} m from its stop`);
    const file = `${id}-${cfg.id}-${stop.name}.png`;
    await page.screenshot({ path: `${OUT}/${file}`, timeout: 300000 });
    if (MARKS) {
      await page.evaluate((views) => {
        for (const v of views)
          for (const t of v.seen.filter((x) => x.onScreen)) {
            const d = document.createElement('div');
            const r = Math.max(4, t.px / 2);
            d.className = 'rb-mark';
            d.style.cssText = `position:fixed;z-index:99999;pointer-events:none;left:${t.x - r}px;top:${t.y - r}px;width:${2 * r}px;height:${2 * r}px;border:2px solid ${t.clear ? '#0f0' : '#f0f'};border-radius:50%`;
            document.body.appendChild(d);
          }
      }, r.views);
      await page.screenshot({ path: `${OUT}/${file.replace('.png', '-marks.png')}`, timeout: 300000 });
      await page.evaluate(() => document.querySelectorAll('.rb-mark').forEach((d) => d.remove()));
    }
    const camY = await page.evaluate(() => {
      const y = window.__cs.view.seats[0].camera.globalPosition.y;
      if (window.__rbHold) clearInterval(window.__rbHold);
      window.__rbHold = null;
      return Math.round(y * 10) / 10;
    });
    if (stop.hold && Math.abs(camY - r.camY) > 1) log(`MOVED: ${stop.name}: the camera went from ${r.camY} to ${camY} m while the picture was taken`);
    log(`${stop.name}${r.views.some((v) => v.seen.some((s) => s.onScreen)) ? `: ${r.views[0].seen.filter((s) => s.onScreen).map((s) => `${s.name} ${s.clear ? 'clear' : 'blocked'} ${s.px}px`).join(', ')}` : ''}`);
    if (stop.aim) log(`${stop.name}: ${r.found ? `a clear view from ${r.found} m` : 'no clear view 6–12 m round it: the fixed spot'}`);
    shots.push({ stop: stop.name, file, off: r.off, camY, found: r.found, views: r.views });
  }
  await ctx.close();
  return shots;
}

// ---------- the sheet and the readout (in a page: the pictures' greyscale numbers, then the sheet drawn and saved) ----------

/** In the page: luminance stats of a picture (whole and per region), Rec. 709 on sRGB values. */
async function pageStats([src, boxes, regions]) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const { data, width: W, height: H } = g.getImageData(0, 0, img.width, img.height);
  const L = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) L[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
  const region = (x0, y0, w, h) => {
    let n = 0;
    let s = 0;
    let s2 = 0;
    let edges = 0;
    for (let y = Math.max(1, y0); y < Math.min(H - 1, y0 + h); y++)
      for (let x = Math.max(1, x0); x < Math.min(W - 1, x0 + w); x++) {
        const v = L[y * W + x];
        n++;
        s += v;
        s2 += v * v;
        const gx = L[y * W + x + 1] - L[y * W + x - 1];
        const gy = L[(y + 1) * W + x] - L[(y - 1) * W + x];
        if (Math.hypot(gx, gy) > 0.12) edges++;
      }
    const mean = s / Math.max(1, n);
    return { mean: Math.round(mean * 1000) / 1000, rms: Math.round(Math.sqrt(Math.max(0, s2 / Math.max(1, n) - mean * mean)) * 1000) / 1000, edges: Math.round((edges / Math.max(1, n)) * 1000) / 1000 };
  };
  // A target's patch (a box its size on screen) against the ring round it (twice the size): Weber contrast.
  const patch = (b) => {
    const r = Math.max(3, Math.round(b.px / 2));
    const inner = region(b.x - r, b.y - 2 * r, 2 * r, 2 * r);
    const outer = region(b.x - 2 * r, b.y - 3 * r, 4 * r, 4 * r);
    const ringMean = (outer.mean * 16 - inner.mean * 4) / 12;
    return { mean: inner.mean, ring: Math.round(ringMean * 1000) / 1000, contrast: Math.round(((inner.mean - ringMean) / Math.max(0.05, ringMean)) * 100) / 100 };
  };
  // The ground patch: the lower left of each view (5–40 % across, 62–90 % down), clear of the gun: how dark and how flat
  // the ground reads there (sd: its pattern; under about 0.02 it reads as one flat tone).
  const ground = regions.map((r) => {
    const g = region(Math.round(r.x + r.w * 0.05), Math.round(r.y + r.h * 0.62), Math.round(r.w * 0.35), Math.round(r.h * 0.28));
    return { mean: g.mean, sd: g.rms };
  });
  return { regions: regions.map((r) => region(r.x, r.y, r.w, r.h)), ground, targets: boxes.map(patch) };
}

/** In the page: the contact sheet (rows: stops; columns: each config in colour and in greyscale). */
function sheetHtml(id, plan, results, configs) {
  const cell = (f, grey) => `<td><img src="${f}" style="width:300px;display:block;${grey ? 'filter:grayscale(1)' : ''}"></td>`;
  const head = configs.map((c) => `<th>${c.id}</th><th>${c.id} grey</th>`).join('');
  const rows = plan.stops
    .map((s) => `<tr><th class="side">${s.name}</th>${configs.map((c) => { const sh = results[c.id]?.find((x) => x.stop === s.name); return sh ? cell(sh.file, false) + cell(sh.file, true) : '<td></td><td></td>'; }).join('')}</tr>`)
    .join('');
  return `<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#111;color:#ddd;font:14px system-ui}table{border-collapse:collapse}td,th{padding:3px;vertical-align:middle}th{font-weight:600}.side{writing-mode:vertical-rl;transform:rotate(180deg)}h1{font-size:18px;margin:8px}</style><h1>${id}: readability, ${LABEL} (${opt("build", "main")}, fixed light, seed ${SEED}). Columns: ${configs.map((c) => c.note).join(' · ')}; each beside its greyscale.</h1><table><tr><th></th>${head}</tr>${rows}</table>`;
}

// ---------- main ----------

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', ...(opt('dist') ? ['--outDir', opt('dist')] : [])], { cwd: ROOT, stdio: 'ignore', detached: true });
const stopServer = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stopServer);
for (let i = 0; i < 120; i++) {
  if (await fetch(CLIENT).then((r) => r.ok, () => false)) break;
  await sleep(250);
}
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--allow-file-access-from-files'] });
const readout = existsSync(`${OUT}/readout.json`) ? JSON.parse(readFileSync(`${OUT}/readout.json`, 'utf8')) : {};
// A map may name its own stops: `<map>@<path file>` (several parts of one map, e.g. the ART01-a study's courtyards,
// each its own path in lane B's `--path` format); its pictures and readout go by the path file's name.
for (const spec of maps) {
  const [mapId, pathArg] = spec.split('@');
  const id = pathArg ? pathArg.replace(/^.*\//, '').replace(/^path-|\.json$/g, '') : mapId;
  const plan = pathArg ? stopsFor(mapId, `${ROOT}${pathArg}`) : stopsFor(mapId);
  writeFileSync(`${OUT}/stops-${id}.json`, JSON.stringify(plan, null, 1));
  const results = readout[id]?.results ?? {};
  for (const cfg of SHEET_ONLY ? [] : CONFIGS) {
    try {
      const got = await run(browser, id, cfg, plan, mapId);
      // --stops: only those stops redone, the rest kept, in the path's order.
      const keep = (results[cfg.id] ?? []).filter((x) => !got.some((g) => g.stop === x.stop));
      results[cfg.id] = plan.stops.map((st) => got.find((g) => g.stop === st.name) ?? keep.find((k) => k.stop === st.name)).filter(Boolean);
    } catch (e) {
      console.log(`  ${id} ${cfg.id} FAILED: ${e.message}`);
    }
    readout[id] = { results };
    writeFileSync(`${OUT}/readout.json`, JSON.stringify(readout, null, 1));
  }
  // Numbers from the pictures (greyscale luminance): the whole of each view, and each target in view and unblocked.
  const ctx = await browser.newContext({ viewport: { width: 400, height: 300 } });
  const page = await ctx.newPage();
  for (const cfg of SHEET_ONLY ? ALL_CONFIGS : CONFIGS)
    for (const sh of results[cfg.id] ?? []) {
      const boxes = sh.views.flatMap((v) => v.seen.filter((s) => s.onScreen && s.clear));
      const src = `data:image/png;base64,${readFileSync(`${OUT}/${sh.file}`).toString('base64')}`;
      const st = await page.evaluate(pageStats, [src, boxes, sh.views.map((v) => v.viewport)]);
      sh.grey = st.regions;
      sh.ground = st.ground;
      let k = 0;
      for (const v of sh.views) for (const s of v.seen) if (s.onScreen && s.clear) s.grey = st.targets[k++];
    }
  await ctx.close();
  readout[id] = { results };
  writeFileSync(`${OUT}/readout.json`, JSON.stringify(readout, null, 1));
  const sheet = sheetHtml(id, plan, results, ALL_CONFIGS.filter((c) => results[c.id]?.length));
  writeFileSync(`${OUT}/sheet-${id}.html`, sheet);
  const sp = await browser.newPage({ viewport: { width: 2600, height: 800 } });
  await sp.goto(pathToFileURL(`${ROOT}${OUT}/sheet-${id}.html`).href);
  await sp.waitForFunction(() => [...document.images].every((i) => i.complete));
  await sp.screenshot({ path: `${OUT}/sheet-${id}.jpg`, fullPage: true, type: 'jpeg', quality: 82 });
  await sp.close();
  console.log(`${id}: sheet written`);
}
writeFileSync(`${OUT}/readout.md`, readoutMd(readout));
await browser.close();
stopServer();
process.exit(0);

function readoutMd(ro) {
  const lines = [`# Readability readout, ${LABEL}`, '', 'Ground: a patch in the lower left of each view (5–40 % across, 62–90 % down, clear of the gun); its greyscale mean and spread (sd under about 0.02 reads as one flat tone, its pattern gone).', '', 'Per picture: greyscale mean luminance, RMS contrast and edge density (share of pixels with a luminance step over 0.12) per view; per team marking or breakable within 40 m: in view, unblocked, its height on screen and its greyscale Weber contrast against the ring round it.', ''];
  for (const [id, { results }] of Object.entries(ro)) {
    lines.push(`## ${id}`, '', '| stop | config | view | mean | RMS | edges | ground mean / sd | targets |', '|---|---|---|---|---|---|---|---|');
    for (const [cfg, shots] of Object.entries(results))
      for (const sh of shots)
        sh.views.forEach((v, i) => {
          const g = sh.grey?.[i] ?? {};
          const t = v.seen
            .filter((s) => s.onScreen)
            .map((s) => `${s.name} ${s.dist} m: ${s.clear ? `${s.px} px, contrast ${s.grey?.contrast ?? '?'}` : 'blocked'}`)
            .join('; ');
          const gr = sh.ground?.[i];
          lines.push(`| ${sh.stop} | ${cfg} | ${i + 1} | ${g.mean ?? ''} | ${g.rms ?? ''} | ${g.edges ?? ''} | ${gr ? `${gr.mean} / ${gr.sd}` : ''} | ${t || '–'} |`);
        });
    lines.push('');
  }
  return lines.join('\n');
}
