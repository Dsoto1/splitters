// Character Select's own hero, measured as limb-audit.mjs measures the grip sheet (lane A, 2026-11-28;
// docs/CHARACTER_LIMBS.md "On Character Select"): the menu scene's animator (`__front.scene.body.anim`), its joints and
// drawn shins and soles, scored by limbs.mjs. A team tool, not a test.
//
//   pnpm build && pnpm --filter @tiletrigger/client exec vite preview --port 4871
//   ONLY=core.elder,core.grandpachains node tools/content/select-limbs.mjs http://localhost:4871 <pictures dir>
//
// W/H/DPR the window, DEVICE a Playwright device ("iPad Pro 11 landscape"), WAIT ms after the pick settles, CLIP the
// body picture's rectangle (CSS px, UI hidden). FIX=0 measures with the limbs fix off: ENTRY the build's entry chunk
// (/assets/index-<hash>.js) and SETTER its minified export of setStandShare (from gripSheet's import of it).
import { chromium, devices } from 'playwright';
import { limbMeasures } from './limbs.mjs';
const base = process.argv[2] ?? 'http://localhost:4860';
const out = process.argv[3];
const looks = (process.env.ONLY ?? 'core.elder').split(',');
const test = process.env.TEST === '1' ? '&test=1' : '';
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(process.env.DEVICE ? { ...devices[process.env.DEVICE] } : { viewport: { width: Number(process.env.W ?? 960), height: Number(process.env.H ?? 540) }, deviceScaleFactor: Number(process.env.DPR ?? 2) });
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.goto(`${base}/?x=1${test}`);
await page.waitForFunction(() => window.__front, null, { timeout: 120000 });
if (process.env.FIX === '0') await page.evaluate(async (u) => (await import(u[0]))[u[1]](0), [process.env.ENTRY, process.env.SETTER ?? 'by']);
await page.evaluate(() => window.__front.go('characters'));
await page.waitForTimeout(1500);
for (const look of looks) {
  await page.evaluate((l) => window.__front.scene.setLook(l), look);
  await page.waitForFunction((l) => { const sc = window.__front.scene; return sc.loading?.doneAt && !sc.fading && sc.body?.look === l; }, look, { timeout: 180000 }).catch((e) => console.error('wait', e.message.split('\n')[0]));
  await page.waitForTimeout(Number(process.env.WAIT ?? 4000));
  const raw = await page.evaluate(() => {
    const a = window.__front.scene.body.anim;
    const joints = {};
    for (const n of ['pelvis','thigh_l','calf_l','foot_l','ball_l','thigh_r','calf_r','foot_r','ball_r','upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r']) {
      const j = a.ch.joints.get(n); if (!j) continue; j.computeWorldMatrix(true); const p = j.getAbsolutePosition(); joints[n] = [p.x, p.y, p.z];
    }
    const skin = {};
    const SK = ['calf_l','calf_r','foot_l','foot_r'];
    const pts = Object.fromEntries(SK.map((b) => [b, []]));
    for (const m of a.ch.meshes) {
      if (/_lod/.test(m.name) || !m.skeleton || !m.isEnabled() || !m.getTotalVertices?.()) continue;
      const idx = m.getVerticesData('matricesIndices'); const wts = m.getVerticesData('matricesWeights'); const pos = m.getPositionData(true, true);
      if (!idx || !wts || !pos) continue;
      const bones = m.skeleton.bones; const W = m.computeWorldMatrix(true).m;
      for (let v = 0; v < pos.length / 3; v++) {
        let best = -1, bw = 0;
        for (let k = 0; k < 4; k++) if (wts[v*4+k] > bw) { bw = wts[v*4+k]; best = idx[v*4+k]; }
        const name = best >= 0 ? bones[best]?.name : undefined;
        if (!name || !pts[name] || bw < 0.6) continue;
        const x = pos[v*3], y = pos[v*3+1], z = pos[v*3+2];
        pts[name].push([x*W[0]+y*W[4]+z*W[8]+W[12], x*W[1]+y*W[5]+z*W[9]+W[13], x*W[2]+y*W[6]+z*W[10]+W[14]]);
      }
    }
    const mean = (vs) => { const s=[0,0,0]; for (const p of vs) { s[0]+=p[0]; s[1]+=p[1]; s[2]+=p[2]; } const n=Math.max(1,vs.length); return [s[0]/n,s[1]/n,s[2]/n]; };
    const sub=(p,q)=>[p[0]-q[0],p[1]-q[1],p[2]-q[2]]; const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2];
    // across: hips' line (the sole's side ends along it, not world x: the hero is turned)
    const ac = sub(joints.thigh_r, joints.thigh_l); ac[1]=0; const al=Math.hypot(...ac); ac[0]/=al; ac[2]/=al;
    for (const b of SK) {
      const vs = pts[b]; if (vs.length < 12) continue;
      const child = { calf_l: 'foot_l', calf_r: 'foot_r', foot_l: 'ball_l', foot_r: 'ball_r' }[b];
      const A = joints[b], B = joints[child]; const ax = sub(B, A); const L = Math.hypot(...ax); ax[0]/=L; ax[1]/=L; ax[2]/=L;
      const sorted = [...vs].sort((p,q)=>dot(sub(p,A),ax)-dot(sub(q,A),ax)); const half = sorted.length>>1;
      const byY = [...vs].sort((p,q)=>p[1]-q[1]); const lowest = byY.slice(0, Math.max(4, Math.round(vs.length/10)));
      const byX = [...lowest].sort((p,q)=>dot(p,ac)-dot(q,ac)); const t = Math.max(1, Math.round(byX.length/4));
      skin[b] = { n: vs.length, upper: mean(sorted.slice(0,half)), lower: mean(sorted.slice(half)), low: mean(lowest), soleLeft: mean(byX.slice(0,t)), soleRight: mean(byX.slice(-t)) };
    }
    return { joints, skin, dbg: { weights: [...a.weights].filter(([, w]) => w > 0.001), detail: a.detail, stand: a.standWeight?.(), standing: !!a.standing, debug: a.debugState?.() } };
  });
  const m = limbMeasures(raw);
  console.log(look, JSON.stringify({ legScore: m.legScore, legs: m.legs, arms: m.arms }), JSON.stringify(raw.dbg));
  if (out) {
    await page.screenshot({ path: `${out}/${look}.png` });
    await page.evaluate(() => { for (const e of document.querySelectorAll('body *')) e.style.visibility = e.tagName === 'CANVAS' ? 'visible' : 'hidden'; });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${out}/${look}_body.png`, clip: JSON.parse(process.env.CLIP ?? '{"x":660,"y":110,"width":260,"height":320}') });
    await page.evaluate(() => { for (const e of document.querySelectorAll('body *')) e.style.visibility = ''; });
  }
}
await browser.close();
