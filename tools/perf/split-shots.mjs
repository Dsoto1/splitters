// Split-screen pictures and counts for a view change (docs/perf/2026-12-13-split-baseline.md, quick win 3): a two-player
// match with nobody else in it (its one bot taken out), both players held at fixed places, each set of places drawn once with
// SHOTS_QUERY_A (default `perfoff=splitreach`: split reach off) and with SHOTS_QUERY_B (default nothing: on), the pictures saved side by side and each camera's draws, active meshes and
// triangles counted on the same frames. The places come from the map file alone: the spawn nearest the middle, the
// farthest one and the one between them, each looking at the middle (a long sightline) and back toward its own side.
//
//   pnpm build && node tools/perf/split-shots.mjs st_johns norman_shores
//   SHOTS_DIR=<folder> (default ./split-shots)  SHOTS_GRAPHICS=medium  SHOTS_SIZE=960x540  SHOTS_DIST=<build folder>
//   SHOTS_QUERY_A=perfoff=splitreach (URL parameters for the "before")  SHOTS_QUERY_B= (the "after")  SHOTS_ONLY=3  CHROMIUM=<browser binary>
//   SHOTS_SEATS=1: one player (the first of each pair of places), for a one-view change (Low's reach: `?lowreach=1`)
//   SHOTS_TOP=<m>: a fourth place, the first player held that high over the spawns' middle looking down (top-down)
//
// Software rendering here: the pictures and the counts are what to compare, not the time.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';

const maps = process.argv.slice(2).length ? process.argv.slice(2) : ['st_johns'];
const PORT = process.env.SHOTS_PORT ?? '4331';
const CLIENT = `http://127.0.0.1:${PORT}`;
const DIR = process.env.SHOTS_DIR ?? 'split-shots';
const GRAPHICS = process.env.SHOTS_GRAPHICS ?? 'medium';
const [VW, VH] = (process.env.SHOTS_SIZE ?? '960x540').split('x').map(Number);
const QA = process.env.SHOTS_QUERY_A ?? 'perfoff=splitreach';
const QB = process.env.SHOTS_QUERY_B ?? '';
/** SHOTS_ONLY=3 (or 1,3): only those of the three sets of places. */
/** SHOTS_TEST=0: without `?test=1` (a big map with two views hung there on this machine). */
const TEST = process.env.SHOTS_TEST !== '0';
const SEATS = Number(process.env.SHOTS_SEATS ?? 2);
const TOP = Number(process.env.SHOTS_TOP ?? 0);
const ONLY = process.env.SHOTS_ONLY ? process.env.SHOTS_ONLY.split(',').map(Number) : null;
mkdirSync(DIR, { recursive: true });

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', ...(process.env.SHOTS_DIST ? ['--outDir', process.env.SHOTS_DIST] : [])], { stdio: 'ignore', detached: true });
const stop = () => {
  try {
    process.kill(-server.pid);
  } catch {}
};
process.on('exit', stop);
for (let i = 0; i < 120; i++) {
  if (await fetch(CLIENT).then((r) => r.ok, () => false)) break;
  await sleep(250);
}

/** Three pairs of places (seat 1, seat 2) from the map's spawns: [x, y, z, yaw]. */
function places(map) {
  const spawns = map.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
  const cx = spawns.reduce((a, p) => a + p[0], 0) / spawns.length;
  const cz = spawns.reduce((a, p) => a + p[2], 0) / spawns.length;
  const d = (p) => Math.hypot(p[0] - cx, p[2] - cz);
  const sorted = [...spawns].sort((a, b) => d(a) - d(b));
  const pick = [sorted[0], sorted[Math.floor(sorted.length / 2)], sorted[sorted.length - 1]];
  // Yaw toward the middle (the game's yaw: 0 looks along +z, turning toward +x).
  const toMid = (p) => Math.atan2(cx - p[0], cz - p[2]);
  return [
    { name: 'middle and far spawns, both toward the middle', one: [...pick[0], toMid(pick[0])], two: [...pick[2], toMid(pick[2])] },
    { name: 'between spawn toward the middle, middle spawn away', one: [...pick[1], toMid(pick[1])], two: [...pick[0], toMid(pick[0]) + Math.PI] },
    // The longest sightline: the two spawns farthest apart, each looking at the other (where far props and plants sit at
    // the edge of the shortened reach, so what the change takes away shows here if anywhere).
    (() => {
      let a = spawns[0];
      let b = spawns[0];
      for (const p of spawns) for (const q of spawns) if (Math.hypot(p[0] - q[0], p[2] - q[2]) > Math.hypot(a[0] - b[0], a[2] - b[2])) [a, b] = [p, q];
      const look = (p, q) => Math.atan2(q[0] - p[0], q[2] - p[2]);
      return { name: `longest sightline, ${Math.round(Math.hypot(a[0] - b[0], a[2] - b[2]))} m between the two spawns farthest apart, each looking at the other`, one: [...a, look(a, b)], two: [...b, look(b, a)] };
    })(),
    ...(TOP > 0
      ? [(() => {
          const ys = spawns.map((p) => p[1]).sort((a, b) => a - b);
          const y = ys[Math.floor(ys.length / 2)] + TOP;
          return { name: `top-down, ${TOP} m over the spawns' middle`, one: [cx, y, cz, 0, -1.35], two: [...pick[0], toMid(pick[0])], hold: true };
        })()]
      : []),
  ]
    .map((v, i) => ({ ...v, n: i + 1 }))
    .filter((v) => !ONLY || ONLY.includes(v.n));
}

async function shoot(browser, id, query, set) {
  const ctx = await browser.newContext({ viewport: { width: VW, height: VH } });
  await ctx.addInitScript((g) => {
    try {
      localStorage.setItem('tiletrigger.graphics', g);
      localStorage.setItem('cs.mapVote', '0');
      localStorage.setItem('tiletrigger.frameCap', '0');
      localStorage.setItem('tiletrigger.renderScale', 'sharp');
    } catch {}
  }, GRAPHICS);
  const page = await ctx.newPage();
  await page.goto(`${CLIENT}/?${TEST ? 'test=1&god=1&' : ''}offline=${id}&gamemode=core.tdm&bots=1&seats=${SEATS}${query ? `&${query}` : ''}`);
  let ok = false;
  for (let i = 0; i < 300 && !ok; i++) {
    ok = await page.evaluate((two) => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && (!two || window.__couch?.seats?.[0]?.slot >= 0), SEATS > 1).catch(() => false);
    if (!ok) await sleep(2000);
  }
  if (!ok) throw new Error(`${id}: the match did not start`);
  console.log(`${id}${query ? ` (${query})` : ''}: playing`);
  // Settled: right after a big map starts, the page's thread is busy for minutes (streaming, catching up with the match)
  // and every call waits behind it. Go on once a call comes back within 5 s twice running (at most 20 minutes).
  for (let calm = 0, t0 = Date.now(); calm < 2 && Date.now() - t0 < 20 * 60 * 1000; ) {
    const t = Date.now();
    await page.evaluate(() => 1);
    calm = Date.now() - t < 5000 ? calm + 1 : 0;
    if (calm < 2) await sleep(5000);
  }
  console.log(`${id}: settled`);
  await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf { display: none !important; }' });
  const out = [];
  for (const p of places(JSON.parse(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8')))) {
    const k = p.n - 1;
    const res = await page.evaluate(
      async ([one, two, hold]) => {
        const slots = window.__couch?.seats?.length ? [window.__cs.slot, window.__couch.seats[0].slot] : [window.__cs.slot];
        // Nobody else in the match (as client-perf's still mode): the one bot and anyone else out for good.
        await window.__sim.eval(
          ((m, _me, keep) => {
            for (const c of m.slots) if (c && !keep.includes(c.slot) && c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
            for (const s of keep) if (m.slots[s]) m.slots[s].invulnerable = true;
            return 1;
          }).toString(),
          slots,
        );
        const place = () =>
          window.__sim.eval(
          ((m, _me, a) => {
            for (const [s, q] of a) {
              const c = m.slots[s];
              if (!c) continue;
              const at = m.nav?.closestPoint?.({ x: q[0], y: q[1], z: q[2] }, { x: 4, y: 10, z: 4 }) ?? { x: q[0], y: q[1], z: q[2] };
              // (Held in the air for a top-down picture: put back where asked, not on the ground.)
              c.move = { ...c.move, pos: q[5] ? { x: q[0], y: q[1], z: q[2] } : { x: at.x, y: at.y + 0.05, z: at.z }, velY: 0, grounded: !q[5] };
              c.health = 100;
            }
            return 1;
          }).toString(),
          [
            [slots[0], [...one.slice(0, 4), 0, hold ? 1 : 0]],
            ...(slots[1] !== undefined ? [[slots[1], two]] : []),
          ],
        );
        const i2 = window.__couch?.seats?.[0]?.seat.input;
        const pose = async () => {
          await place();
          window.__cs.input.yaw = one[3];
          window.__cs.input.pitch = one[4] ?? -0.03;
          if (i2) {
            i2.yaw = two[3];
            i2.pitch = -0.03;
          }
        };
        await pose();
        // Held up there: put back several times a second for as long as this place is measured and drawn.
        const holding = hold ? setInterval(() => void place(), 120) : null;
        // Settle: models and textures of the new place streamed in, levels chosen; then put back exactly (a push,
        // a slope) and a moment for the views to follow.
        await new Promise((r) => setTimeout(r, 12000));
        await pose();
        await new Promise((r) => setTimeout(r, 3000));
        const scene = window.__cs.view.scene;
        const engine = scene.getEngine();
        const per = new Map();
        let draws = 0;
        const counter = engine._drawCalls;
        const add = counter.addCount.bind(counter);
        counter.addCount = (n, f) => ((draws += n), add(n, f));
        const before = scene.onBeforeCameraRenderObservable.add((c) => per.set(c, { ...(per.get(c) ?? { draws: 0, active: 0, tris: 0, n: 0 }), d0: draws }));
        const after = scene.onAfterCameraRenderObservable.add((c) => {
          const r = per.get(c);
          r.draws += draws - r.d0;
          r.active += scene.getActiveMeshes().length;
          r.tris += scene.getActiveIndices() / 3;
          r.n++;
        });
        await new Promise((r) => setTimeout(r, 6000));
        scene.onBeforeCameraRenderObservable.remove(before);
        scene.onAfterCameraRenderObservable.remove(after);
        counter.addCount = add;
        // Posed again for the picture, and where each camera stands checked against where it was put (a respawn or a
        // round's restart moves them: such a pair is not a fair before and after).
        await pose();
        await new Promise((r) => setTimeout(r, 2500));
        const cams = window.__cs.view.seats.map((x) => x.camera.globalPosition);
        const off = [one, two].slice(0, cams.length).map((q, i) => Math.round(Math.hypot(cams[i].x - q[0], cams[i].z - q[2])));
        if (holding) clearInterval(holding);
        return { off, cams: [...per.values()].map((r) => ({ draws: Math.round(r.draws / r.n), active: Math.round(r.active / r.n), tris: Math.round(r.tris / r.n) })) };
      },
      [p.one, p.two, !!p.hold],
    );
    const counts = res.cams;
    // (More than 4 m from its place on the ground: the player was moved; the pair is marked.)
    if (res.off.some((d) => d > 4)) console.log(`  MOVED: a camera is ${res.off.join(' / ')} m from its place`);
    console.log(`  ${p.name}: ${JSON.stringify(counts)}`);
    const file = `${DIR}/${id}-${k + 1}-${query ? 'b' : 'a'}.png`;
    await page.screenshot({ path: file });
    out.push({ place: p.name, file, counts });
  }
  await ctx.close();
  return out;
}

const args = process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {};
const browser = await chromium.launch({ ...args, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
for (const id of maps) {
  const a = await shoot(browser, id, QA, 'a');
  const b = await shoot(browser, id, QB, 'b');
  for (let i = 0; i < a.length; i++) {
    const sum = (x) => x.counts.reduce((s, c) => s + c.draws, 0);
    const row = { map: id, place: a[i].place, before: a[i].counts, after: b[i]?.counts, drawsBefore: sum(a[i]), drawsAfter: b[i] ? sum(b[i]) : null, files: [a[i].file, b[i]?.file] };
    rows.push(row);
    console.log(`${id} | ${row.place} | draws ${row.drawsBefore} -> ${row.drawsAfter} | per camera ${a[i].counts.map((c) => `${c.draws}/${c.active}/${(c.tris / 1e6).toFixed(2)}M`).join(' + ')} -> ${b[i]?.counts.map((c) => `${c.draws}/${c.active}/${(c.tris / 1e6).toFixed(2)}M`).join(' + ')}`);
  }
}
writeFileSync(`${DIR}/counts.json`, JSON.stringify(rows, null, 2));
await browser.close();
stop();
process.exit(0);
