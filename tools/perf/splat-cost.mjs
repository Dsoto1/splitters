// What a splat costs to land, on any map (docs/perf/2026-12-07-big-battles.md, next step 1): an offline match with no
// bots, then splats laid on the drawn world round the player at fixed places (the ground under a grid of points and
// the walls beside them, found by the physics), each landed whole (`Splats.land`, not optional, its wall drip
// included), Math.random seeded so two builds place and shape the same splats. Prints the per-splat times
// (gathering the triangles, the decal, the material, the whole land) and a fingerprint of what was built (triangles
// gathered, decal vertices and their sum), which must match between a build and the one it is compared with.
//
//   node tools/perf/splat-cost.mjs            (after `pnpm build`; serves the build on SPLAT_PORT, default 4895)
//   SPLAT_MAPS=st_johns,pantry_raid,frost_basin   SPLAT_ROUNDS=3 (the same splats laid again, the median kept)
//   SPLAT_GRID=10 (points a side, 3 m apart)   SPLAT_DIST=dist (the build: two builds compare)   CHROMIUM=<path>
//   SPLAT_PROFILE=1  a CPU profile of the later rounds (self time by function; an unminified build names them)
//   SPLAT_JSON=<file>  the results;  SPLAT_VERBOSE=1  every round's numbers
//   The first round also builds grids the idle pass hadn't reached; the times are the later rounds' median.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";

const PORT = process.env.SPLAT_PORT ?? "4895";
const CLIENT = `http://127.0.0.1:${PORT}`;
const MAPS = (
  process.env.SPLAT_MAPS ?? "st_johns,pantry_raid,frost_basin"
).split(",");
const ROUNDS = Number(process.env.SPLAT_ROUNDS ?? 3);
const GRID = Number(process.env.SPLAT_GRID ?? 10);
const DIST = process.env.SPLAT_DIST ?? "dist";

const server = spawn(
  "pnpm",
  [
    "--filter",
    "@tiletrigger/client",
    "exec",
    "vite",
    "preview",
    "--outDir",
    DIST,
    "--port",
    PORT,
    "--strictPort",
    "--host",
    "127.0.0.1",
  ],
  { stdio: "ignore", detached: true },
);
const stop = () => {
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {}
};
process.on("exit", stop);
for (let i = 0; i < 150; i++) {
  try {
    if ((await fetch(CLIENT)).ok) break;
  } catch {}
  await sleep(200);
}

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
});
const results = [];
const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const map of MAPS) {
  const page = await browser.newPage({
    viewport: { width: 640, height: 360 },
    deviceScaleFactor: 1,
  });
  if (process.env.SPLAT_DEBUG)
    await page.addInitScript(() => {
      window.__splatDbg = true;
    });
  await page.goto(`${CLIENT}/?offline=${map}&gamemode=core.tdm&bots=0`);
  await page.waitForFunction(
    () =>
      window.__cs?.local?.inventory?.size > 0 &&
      window.__cs.phase() === "playing",
    null,
    { timeout: 900000, polling: 1000 },
  );
  // The idle grids (Splats.prepare, from 4 s after loading) and the world's late pieces settle first.
  await sleep(15000);
  // One origin for every round (the camera bobs and turns between them).
  const origin = await page.evaluate(() => {
    const e = window.__cs.view.camera.position;
    return { x: Math.round(e.x), y: e.y, z: Math.round(e.z) };
  });
  const rounds = [];
  const profiles = [];
  const cdp = process.env.SPLAT_PROFILE
    ? await page.context().newCDPSession(page)
    : null;
  if (cdp) {
    await cdp.send("Profiler.enable");
    await cdp.send("Profiler.setSamplingInterval", { interval: 100 });
  }
  for (let r = 0; r < ROUNDS; r++) {
    // The profile: the landing of every round but the first (it builds grids), self time by function.
    if (cdp && r >= 1) await cdp.send("Profiler.start");
    rounds.push(
      await page.evaluate(
        ({ grid, eye }) => {
          const v = window.__cs.view;
          const P = v.physics;
          const s = v.splats;
          // A seeded Math.random (mulberry32) while the splats are laid: the same variants, turns and sizes each build.
          const random = Math.random;
          let seed = 12345;
          Math.random = () => {
            seed = (seed + 0x6d2b79f5) | 0;
            let t = seed;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
          };
          const places = [];
          const half = ((grid - 1) * 3) / 2;
          for (let i = 0; i < grid; i++) {
            for (let j = 0; j < grid; j++) {
              const x = eye.x - half + i * 3;
              const z = eye.z - half + j * 3;
              const h = P.raycast(
                { x, y: eye.y + 1, z },
                { x: 0, y: -1, z: 0 },
                30,
              );
              if (h)
                places.push({
                  at: { x, y: eye.y + 1 - h.dist, z },
                  n: h.normal,
                });
              // A wall beside the point (one way per point, turning), at chest height.
              const a = ((i * grid + j) % 4) * (Math.PI / 2);
              const d = { x: Math.cos(a), y: 0, z: Math.sin(a) };
              const from = { x, y: eye.y - 0.4, z };
              const w = P.raycast(from, d, 8);
              if (w && Math.abs(w.normal.y) < 0.5)
                places.push({
                  at: {
                    x: from.x + d.x * w.dist,
                    y: from.y,
                    z: from.z + d.z * w.dist,
                  },
                  n: w.normal,
                });
            }
          }
          const walked = {};
          if (window.__splatDbg) {
            const meets = s.meets.bind(s);
            const info = s.info.bind(s);
            s.meets = (m, box) => meets(m, box);
            s.info = (m) => {
              const r = info(m);
              const md = r.metadata;
              const ok =
                r.enabled &&
                r.visible &&
                r.drawn &&
                !r.skinned &&
                !r.outside &&
                r.renderingGroupId === 0 &&
                r.alpha >= 0.99 &&
                !(
                  md &&
                  (md.effect ||
                    md.splat ||
                    md.breakable ||
                    md.propFade ||
                    md.shadowProxy ||
                    md.envShadow)
                ) &&
                !r.name.startsWith("foliage") &&
                !r.name.startsWith("backdrop_");
              if (ok)
                walked[r.name.replace(/[0-9]+/g, "#")] =
                  (walked[r.name.replace(/[0-9]+/g, "#")] ?? 0) + 1;
              return r;
            };
          }
          const before = { ...s.stats };
          let verts = 0;
          let sum = 0;
          const times = [];
          for (const p of places) {
            const t0 = performance.now();
            s.land("blood", p.at, p.n, 1.2);
            times.push(performance.now() - t0);
          }
          Math.random = random;
          for (const m of v.scene.meshes) {
            if (!m.name.startsWith("splat_") || m.isDisposed()) continue;
            const pos = m.getVerticesData("position");
            if (!pos) continue;
            verts += pos.length / 3;
            for (let i = 0; i < pos.length; i++) sum += pos[i];
          }
          const d = (k) => s.stats[k] - before[k];
          const out = {
            places: places.length,
            built: d("built"),
            triangles: d("triangles"),
            meshes: d("meshes"),
            gatherMs: d("gatherMs"),
            decalMs: d("decalMs"),
            materialMs: d("materialMs"),
            ms: d("ms"),
            worst: Math.max(...times),
            verts,
            sum: Math.round(sum * 100) / 100,
          };
          s.clear();
          if (window.__splatDbg) {
            delete s.meets;
            delete s.info;
            out.walked = Object.entries(walked)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 12);
          }
          return out;
        },
        { grid: GRID, eye: origin },
      ),
    );
    if (cdp && r >= 1) profiles.push((await cdp.send("Profiler.stop")).profile);
    await sleep(1500);
  }
  if (cdp) {
    const self = new Map();
    for (const prof of profiles) {
      const byId = new Map(prof.nodes.map((n) => [n.id, n]));
      for (let i = 0; i < prof.samples.length; i++) {
        const n = byId.get(prof.samples[i]);
        if (
          n.callFrame.functionName === "(idle)" ||
          n.callFrame.functionName === "(program)"
        )
          continue;
        const k = `${n.callFrame.functionName || "(anon)"}@${n.callFrame.url.split("/").pop()}:${n.callFrame.lineNumber}`;
        self.set(k, (self.get(k) ?? 0) + (prof.timeDeltas[i] ?? 0) / 1000);
      }
    }
    console.log(
      `  profile (self ms over ${ROUNDS - 1} rounds): ${[...self]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 16)
        .map(([k, v]) => `${k} ${v.toFixed(0)}`)
        .join(" | ")}`,
    );
  }
  // The first round also builds the grids of the big meshes the idle pass hadn't reached: reported on its own.
  const later = rounds.length > 1 ? rounds.slice(1) : rounds;
  const per = (k) => median(later.map((x) => x[k] / Math.max(1, x.places)));
  const row = {
    map,
    places: rounds[0].places,
    built: rounds[0].built,
    triangles: rounds[0].triangles,
    meshesWalked: rounds[0].meshes,
    fingerprint: `${rounds[0].verts}/${rounds[0].sum}`,
    same: rounds.every(
      (x) => x.triangles === rounds[0].triangles && x.verts === rounds[0].verts,
    ),
    gatherMs: per("gatherMs"),
    decalMs: per("decalMs"),
    materialMs: per("materialMs"),
    landMs: per("ms"),
    worstMs: median(later.map((x) => x.worst)),
    firstLandMs: rounds[0].ms / Math.max(1, rounds[0].places),
  };
  results.push(row);
  if (process.env.SPLAT_VERBOSE)
    for (const x of rounds) console.log(`  round: ${JSON.stringify(x)}`);
  console.log(
    `${map}: ${row.places} splats (${row.built} built, ${row.triangles} triangles gathered from ${row.meshesWalked} meshes; fingerprint ${row.fingerprint}${row.same ? "" : ", NOT the same each round"}) | a splat: gather ${row.gatherMs.toFixed(2)} + decal ${row.decalMs.toFixed(2)} + material ${row.materialMs.toFixed(2)} = land ${row.landMs.toFixed(2)} ms, worst ${row.worstMs.toFixed(1)} ms (first round ${row.firstLandMs.toFixed(2)} ms a splat)`,
  );
  await page.close();
}
await browser.close();
if (process.env.SPLAT_JSON)
  writeFileSync(process.env.SPLAT_JSON, JSON.stringify(results, null, 2));
stop();
process.exit(0);
