// CQ01 study (proto/cq01-balam only; never merges): where the two-handed spear's guard must hold the shaft for the
// left hand to reach it in third person. The grip page (`?mode=grips`), Balam with `core.spear`. No source change and
// no rebuild: the built `shieldArm3p` chunk is served with its spear guard (SPEAR_GUARD_3P: ahead, down, out, tip,
// inward) made a page global (`window.__cq01SpearGuard`, a Playwright route rewriting that one object literal), and
// each variant sets its numbers there. Each variant with the support-hand switches off and with both on
// (`window.__cq01 = { meleeNoPistolShift, meleeCup }`, this branch's characterAnimator.ts). Per variant: the drawn left
// hand's distance from the shaft's line (handProbe's `atL` across the shaft; a hand closed on a handguard sits about
// 3 cm off it), both elbows, the right hand's miss, where the spear's point aims, and pictures of the left hand and
// the whole guard.
//
//   pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4871 --strictPort --host 127.0.0.1
//   node tools/proto/cq01-spear-guard.mjs http://127.0.0.1:4871 <out dir>
//   CHROMIUM=<browser>  CQ_LOOK=core.aztecjaguar
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const base = process.argv[2] ?? 'http://127.0.0.1:4871';
const out = process.argv[3] ?? 'cq01-spear-guard';
const LOOK = process.env.CQ_LOOK ?? 'core.aztecjaguar';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1080, height: 1080 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
// The shipped guard's object literal in the built chunk (minified: `<name>={ahead:.3,down:.72,out:.05,tip:.2,inward:.32}`).
let routed = 0;
await page.route('**/assets/shieldArm3p-*.js', async (route) => {
  const resp = await route.fetch();
  const body = await resp.text();
  const re = /([A-Za-z_$][\w$]*)=\{ahead:\.3,down:\.72,out:\.05,tip:\.2,inward:\.32\}/;
  if (!re.test(body)) {
    errors.push('spear guard literal not found in the shieldArm3p chunk');
    return route.fulfill({ response: resp, body });
  }
  routed++;
  return route.fulfill({ response: resp, body: body.replace(re, '$1=(globalThis.__cq01SpearGuard={ahead:.3,down:.72,out:.05,tip:.2,inward:.32})') });
});
await page.goto(`${base}/?mode=grips&test=1`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.__grips, null, { timeout: 180_000 });

const shot = async (name) => {
  const png = await page.screenshot({ type: 'png' });
  await sharp(png).jpeg({ quality: 88 }).toFile(join(out, `${name}.jpg`));
};
const drawn = () => page.evaluate(() => window.__grips.drawn());
const gapOf = (d) => (d?.atL ? +(Math.hypot(d.atL[0], d.atL[1]) * 100).toFixed(1) : null);
/** Elbow angles (180 = straight), shoulder-to-wrist against the arm's length, and where the spear's point aims. */
const measure = () =>
  page.evaluate(() => {
    const j = window.__grips.joints();
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const arm = {};
    for (const side of ['l', 'r']) {
      const S = j[`upperarm_${side}`], E = j[`lowerarm_${side}`], W = j[`hand_${side}`];
      if (!S || !E || !W) continue;
      const a = [S[0] - E[0], S[1] - E[1], S[2] - E[2]], b = [W[0] - E[0], W[1] - E[1], W[2] - E[2]];
      const cos = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b));
      arm[side] = { elbowDeg: +((Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI).toFixed(1), reachUsed: +(d(S, W) / (d(S, E) + d(E, W))).toFixed(3) };
    }
    // The spear's length (its model z) in the body's frame: the shoulders' line gives right, world up, ahead their cross.
    const w = window.__grips.anim()?.weapon;
    let aim = null;
    if (w && j.upperarm_l && j.upperarm_r) {
      const m = w.computeWorldMatrix(true).m;
      const z = [m[8], m[9], m[10]];
      const zl = Math.hypot(...z);
      const right = [j.upperarm_r[0] - j.upperarm_l[0], 0, j.upperarm_r[2] - j.upperarm_l[2]];
      const rl = Math.hypot(...right);
      const r = right.map((v) => v / rl);
      const ahead = [-r[2], 0, r[0]];
      const zn = z.map((v) => v / zl);
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      // Babylon is left-handed: with y up, ahead = right × up turned; check the sign against the hand's place below.
      aim = { acrossDeg: +((Math.atan2(-dot(zn, r), Math.abs(dot(zn, ahead))) * 180) / Math.PI).toFixed(1), upDeg: +((Math.asin(zn[1]) * 180) / Math.PI).toFixed(1), aheadSign: Math.sign(dot(zn, ahead)) };
    }
    return { arm, aim };
  });

// The guard's numbers: shipped first, then one change at a time, then combinations.
const SHIPPED = { ahead: 0.3, down: 0.72, out: 0.05, tip: 0.2, inward: 0.32 };
const VARIANTS = [
  ['shipped', {}],
  ['inward0.5', { inward: 0.5 }],
  ['inward0.7', { inward: 0.7 }],
  ['tip0.4', { tip: 0.4 }],
  ['down0.6', { down: 0.6 }],
  ['out-0.1', { out: -0.1 }],
  ['ahead0.15', { ahead: 0.15 }],
  ['inward0.5-tip0.3', { inward: 0.5, tip: 0.3 }],
  ['inward0.5-out-0.05-tip0.3', { inward: 0.5, out: -0.05, tip: 0.3 }],
  ['down0.6-inward0.45-tip0.3', { down: 0.6, inward: 0.45, tip: 0.3 }],
];
const SWITCHES = [
  ['off', {}],
  ['both', { meleeNoPistolShift: true, meleeCup: true }],
];
const report = { look: LOOK, shipped: SHIPPED, rows: [] };
for (const [name, g] of VARIANTS) {
  for (const [sw, on] of SWITCHES) {
    await page.evaluate((v) => (window.__cq01 = v), on);
    // (The guard is read every frame; the chunk loads with the holds, so the global exists once a melee hold has posed.)
    await page.evaluate(([l]) => window.__grips.pose(l, 'core.spear', 'third'), [LOOK]);
    const set = await page.evaluate((v) => (window.__cq01SpearGuard ? (Object.assign(window.__cq01SpearGuard, v), true) : false), { ...SHIPPED, ...g });
    if (!set) errors.push(`${name}: the guard global is missing`);
    await page.evaluate(([l]) => window.__grips.pose(l, 'core.spear', 'third'), [LOOK]);
    const d = await drawn();
    const m = await measure();
    const row = { guard: { ...SHIPPED, ...g }, name, switches: sw, gapCm: gapOf(d), atL: d?.atL ?? null, palmL: d?.palmL ?? null, rightMissCm: d?.r != null ? +(d.r * 100).toFixed(2) : null, ...m };
    report.rows.push(row);
    console.log(name, sw, 'gap', row.gapCm, 'elbows', m.arm?.l?.elbowDeg, m.arm?.r?.elbowDeg, 'reach used', m.arm?.l?.reachUsed, 'aim', JSON.stringify(m.aim));
    if (sw === 'both' || name === 'shipped') {
      await page.evaluate(() => window.__grips.closeUp('hand_l', Math.PI, Math.PI / 2, 0.32));
      await shot(`guard-${name}-${sw}-lhand-side`);
      await page.evaluate(() => window.__grips.closeUp('hand_l', Math.PI / 2, Math.PI / 2 - 0.15, 0.32));
      await shot(`guard-${name}-${sw}-lhand-front`);
      await page.evaluate(() => window.__grips.upper('front'));
      await shot(`guard-${name}-${sw}-front`);
      await page.evaluate(() => window.__grips.upper('support'));
      await shot(`guard-${name}-${sw}-support`);
    }
  }
}
await page.evaluate((v) => (window.__cq01 = {}, window.__cq01SpearGuard && Object.assign(window.__cq01SpearGuard, v)), SHIPPED);
report.routed = routed;
report.errors = errors;
writeFileSync(join(out, 'spear-guard.json'), JSON.stringify(report, null, 1));
await browser.close();
