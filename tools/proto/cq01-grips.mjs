// CQ01 study (proto/cq01-balam only; never merges): Balam's spear grip on the grip page (`?mode=grips`, the game's own
// animator and renderer), shipped against the prototype toggles `window.__cq01 = { meleeNoPistolShift, meleeCup }`
// (characterAnimator.ts on this branch: the two-handed melee hold's support point without the pistol's tuned
// offset; `meleeCup`: its support hand held as a long gun's, cupped and turned under the shaft). Each switch alone and
// both together. Third person: the spear framed as the grip sheet frames it, close-ups of the left hand from below, the
// support side and the front, at rest and through a strike (`melee`) and its recovery; the drawn left hand's place on
// the shaft (handProbe: atL, its centre in the spear's axes from the support point, model m). First person: the spear
// in Arms only and Full body at rest and through its swing (fpSwing). Controls: the pistol, the rifle and the riot
// shield in third person, with and without the toggle (they should be the same pixels).
//
//   pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4871 --strictPort --host 127.0.0.1
//   node tools/proto/cq01-grips.mjs http://127.0.0.1:4871 <out dir>
//   CHROMIUM=<browser>  CQ_LOOK=core.aztecjaguar
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://127.0.0.1:4871';
const out = process.argv[3] ?? 'cq01-grips';
const LOOK = process.env.CQ_LOOK ?? 'core.aztecjaguar';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`${base}/?mode=grips&test=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__grips, null, { timeout: 180_000 });

const report = { look: LOOK, configs: {} };
const shot = async (name) => {
  const png = await page.screenshot({ type: 'png' });
  await sharp(png).jpeg({ quality: 88 }).toFile(join(out, `${name}.jpg`));
  return png;
};
const setToggle = (t) => page.evaluate((v) => (window.__cq01 = v), t);
/** Frames of the page's own loop (30 a second of animation each). */
const frames = (n) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const drawn = () => page.evaluate(() => window.__grips.drawn());
/** The left hand's drawn centre's distance from the shaft's line (the spear's z axis through its support point), cm. */
const gapOf = (d) => (d?.atL ? +(Math.hypot(d.atL[0], d.atL[1]) * 100).toFixed(1) : null);

const pixelDiff = async (a, b) => {
  const [x, y] = await Promise.all([a, b].map((p) => sharp(p).raw().toBuffer({ resolveWithObject: true })));
  let changed = 0;
  for (let i = 0; i < x.data.length; i += x.info.channels) {
    if (Math.abs(x.data[i] - y.data[i]) + Math.abs(x.data[i + 1] - y.data[i + 1]) + Math.abs(x.data[i + 2] - y.data[i + 2]) > 24) changed++;
  }
  return +((changed / (x.info.width * x.info.height)) * 100).toFixed(3);
};

/** Which colour and normal map the posed body holds (the grip page has no match, so no in-match 1024 cap). */
const mapHeld = () =>
  page.evaluate(() => {
    const maps = {};
    for (const m of window.__grips.anim()?.ch?.meshes ?? [])
      for (const sm of m.material?.subMaterials ?? [m.material])
        for (const slot of ['albedoTexture', 'bumpTexture']) {
          const t = sm?.[slot];
          if (t) maps[slot] = `${t.getSize().width}x${t.getSize().height}`;
        }
    return { maps, charTextures: window.__charTextures?.() ?? null };
  });

/** Each arm's extension: the elbow's angle (180 = straight) and shoulder-to-wrist against the arm's length (m). */
const armOf = () =>
  page.evaluate(() => {
    const j = window.__grips.joints();
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const out = {};
    for (const side of ['l', 'r']) {
      const S = j[`upperarm_${side}`], E = j[`lowerarm_${side}`], W = j[`hand_${side}`];
      if (!S || !E || !W) continue;
      const a = [S[0] - E[0], S[1] - E[1], S[2] - E[2]], b = [W[0] - E[0], W[1] - E[1], W[2] - E[2]];
      const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
      out[side] = { elbowDeg: +((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI).toFixed(1), shoulderToWrist: +d(S, W).toFixed(3), armLength: +(d(S, E) + d(E, W)).toFixed(3) };
    }
    return out;
  });

const controls = {};
// Each switch alone and both together.
const CONFIGS = [
  ['shipped', {}],
  ['noshift', { meleeNoPistolShift: true }],
  ['cuponly', { meleeCup: true }],
  ['both', { meleeNoPistolShift: true, meleeCup: true }],
];
for (const [cfg, on] of CONFIGS) {
  await setToggle(on);
  const r = (report.configs[cfg] = { spear3p: {}, strike: [], fp: {} });
  await page.setViewportSize({ width: 1080, height: 1080 });
  await page.evaluate(([l]) => window.__grips.pose(l, 'core.spear', 'third'), [LOOK]);
  r.spear3p.rest = await drawn();
  r.spear3p.restGapCm = gapOf(r.spear3p.rest);
  r.spear3p.arm = await armOf();
  r.hold = await page.evaluate(() => window.__grips.hold());
  r.mapHeld = await mapHeld();
  await shot(`spear3p-${cfg}-frame`);
  // Close-ups on the left hand: from below the shaft, from the support side (the character's left), from the front.
  for (const [view, alpha, beta] of [['below', Math.PI / 2, 2.35], ['side', Math.PI, Math.PI / 2], ['front', Math.PI / 2, Math.PI / 2 - 0.15]]) {
    await page.evaluate(([a, b]) => window.__grips.closeUp('hand_l', a, b, 0.32), [alpha, beta]);
    await shot(`spear3p-${cfg}-lhand-${view}`);
  }
  await page.evaluate(() => window.__grips.upper('support'));
  await shot(`spear3p-${cfg}-upper-support`);
  // A strike and its recovery: the left hand's place every few frames.
  await page.evaluate(() => window.__grips.anim().trigger('melee'));
  for (let f = 0; f <= 36; f += 3) {
    const d = await drawn();
    r.strike.push({ frame: f, gapCm: gapOf(d), atL: d?.atL ?? null, palmL: d?.palmL ?? null });
    if (f === 6 || f === 15 || f === 30) await shot(`spear3p-${cfg}-strike-f${f}`);
    await frames(3);
  }
  // Controls: other holds the same with and without the toggle.
  for (const w of ['core.pistol', 'core.rifle', 'core.riot_shield']) {
    await page.evaluate(([l, ww]) => window.__grips.pose(l, ww, 'third'), [LOOK, w]);
    controls[`${w}-${cfg}`] = { png: await shot(`control-${w.replace('core.', '')}-${cfg}`), drawn: await drawn() };
  }
  // First person, the spear: Arms only (the universal arms) and Full body, at rest and through its swing (shipped and
  // both switches: first person holds the spear as a long gun, which the switches don't touch).
  if (cfg !== 'shipped' && cfg !== 'both') continue;
  await page.setViewportSize({ width: 1920, height: 1080 });
  for (const view of ['first', 'body']) {
    await page.evaluate(([l, v]) => window.__grips.pose(l, 'core.spear', v), [LOOK, view]);
    r.fp[view] = { rest: await page.evaluate(() => ({ miss: window.__grips.miss(), drawn: window.__grips.drawn() })) };
    await shot(`spearfp-${view}-${cfg}-rest`);
    for (const u of [0.25, 0.5, 0.8]) {
      await page.evaluate((x) => window.__grips.fpSwing(x), u);
      r.fp[view][`swing${u}`] = await page.evaluate(() => ({ miss: window.__grips.miss(), drawn: window.__grips.drawn() }));
      await shot(`spearfp-${view}-${cfg}-swing${u}`);
    }
    await page.evaluate(() => window.__grips.fpSwing(null));
  }
}
// Reach probe (shipped code, no switch): the spear's support point moved back along the shaft toward the right hand
// through the look's own tune (its `supportPistol`, which the shipped code adds to the spear's support point), to see
// whether the left hand stops short of a point its arm can't reach.
await setToggle({});
await page.setViewportSize({ width: 1080, height: 1080 });
await page.evaluate(([l]) => window.__grips.pose(l, 'core.spear', 'third'), [LOOK]);
const tune0 = await page.evaluate(() => JSON.parse(JSON.stringify(window.__grips.anim()?.ch?.grip ?? null)));
report.reach = { tune: tune0, rows: [] };
for (const back of [0, 0.05, 0.1, 0.15, 0.2, 0.3]) {
  const sp = tune0?.supportPistol ?? [0, 0, 0];
  await page.evaluate((t) => window.__grips.retune(t), { ...(tune0 ?? {}), supportPistol: [sp[0], sp[1], sp[2] - back] });
  const d = await drawn();
  report.reach.rows.push({ backM: back, gapCm: gapOf(d), atL: d?.atL ?? null, palmL: d?.palmL ?? null, arm: await armOf() });
  if (back === 0.1 || back === 0.2) {
    await page.evaluate(() => window.__grips.closeUp('hand_l', Math.PI / 2, 2.35, 0.32));
    await shot(`spear3p-reach-back${back}-lhand-below`);
    await page.evaluate(() => window.__grips.upper('support'));
    await shot(`spear3p-reach-back${back}-upper-support`);
  }
}
await page.evaluate((t) => window.__grips.retune(t), tune0);
report.controls = {};
for (const w of ['core.pistol', 'core.rifle', 'core.riot_shield']) {
  const a = controls[`${w}-shipped`];
  for (const k of ['noshift', 'cuponly', 'both']) {
    const b = controls[`${w}-${k}`];
    // (Pixels move with the idle's phase and the framing on the right hand; the drawn hands' places are the check.)
    // The largest change in the drawn hands (m): each hand's miss and its centre in the weapon's axes.
    const num = (x) => (Array.isArray(x) ? x : [x]).map((v) => v ?? 0);
    const moved = Math.max(0, ...['r', 'l', 'atR', 'atL'].flatMap((key) => num(a.drawn?.[key]).map((v, i) => Math.abs(v - num(b.drawn?.[key])[i]))));
    report.controls[`${w} ${k}`] = { changedPixelsPct: await pixelDiff(a.png, b.png), handsMovedMm: +(moved * 1000).toFixed(2), sameHands: moved < 0.001, shipped: a.drawn, other: b.drawn };
  }
}
report.errors = errors;
writeFileSync(join(out, 'grips.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ reach: report.reach.rows.map((x) => [x.backM, x.gapCm, x.arm?.l?.elbowDeg, x.arm?.l?.shoulderToWrist, x.arm?.l?.armLength]), arms: Object.fromEntries(Object.entries(report.configs).map(([k, v]) => [k, v.spear3p.arm])), gaps: Object.fromEntries(Object.entries(report.configs).map(([k, v]) => [k, { rest: v.spear3p.restGapCm, atL: v.spear3p.rest?.atL, strike: v.strike.map((s) => s.gapCm) }])), controls: Object.fromEntries(Object.entries(report.controls).map(([k, v]) => [k, { px: v.changedPixelsPct, movedMm: v.handsMovedMm, sameHands: v.sameHands }])), maps: report.configs.shipped?.mapHeld, errors }, null, 1));
await browser.close();
