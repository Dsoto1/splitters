/**
 * Whether the water's mirror keeps up with the eye (measuring only; packages/client/src/game/waterSight.ts, docs/LOOK.md,
 * "Behind walls"). People sprint, run and crouch along the bots' ways round a map's mirrored water, looking about, at 60
 * frames a second. In every frame WaterSight's answer is held against the truth, 600 rays spread over the view: "late" is a
 * frame with water in plain view whose mirror is still off, and how much of the picture that water filled. After a
 * change to waterSight.ts run it again on the same waters: the walks are the same for the same seed.
 *
 *   packages/server/node_modules/.bin/tsx tools/perf/waterWalks.ts <map id> [--water=0] [--walks=40] [--round=45] [--seed=11]
 *   packages/server/node_modules/.bin/tsx tools/perf/waterWalks.ts <map id> --list      a map's mirrored waters
 *
 * --water: which of them, in the file's order; --round: how far round its middle they walk (m: 45 for a pool, 60 for a
 * lake, 120 to 180 for a sea). A pool takes under a minute, a sea some minutes. What it said when the rule was built:
 * docs/coordination/2026-12-25-mirror-unseen/README.md.
 */
import { readFileSync } from 'node:fs';
import { initPhysics, loadMap, rulesForMode, terrainHeightAt, type Vec3 } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { WaterSight, drawnWorld, viewSpan, type WaterSheet } from '../../packages/client/src/game/waterSight.ts';

const opt = (k: string, d: number) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d);
const id = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!id) throw new Error('usage: tsx tools/perf/waterWalks.ts <map id> [--water=0] [--walks=40] [--round=45] [--seed=11] [--list]');
const WALKS = opt('walks', 40);
const ROUND = opt('round', 45);
/** The picture the shares are of: 1920 x 1080, 55 degrees high. */
const TALL = Math.tan(0.48);
const WIDE = (TALL * 16) / 9;
const PIXELS_PER_SR = (1080 / 0.96) ** 2;
/** The truth's rays: so many bearings by so many distances. */
const BEARINGS = 40;
const DISTANCES = 15;
const TURN = Math.PI * 2;
/** How fast a head turns at most (radians a frame), and how long after a walk's start counting begins (frames). */
const TURN_MOST = ((1400 / 180) * Math.PI) / 60;
const WARM = 45;

await Promise.all([initPhysics(), initNavigation()]);
const loaded = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8'));
if (!loaded.ok) throw new Error(`${id} doesn't load: ${loaded.issues.map((i) => i.message).join('; ')}`);
const map = loaded.map;
const waters = map.entities.filter((e) => e.kind === 'water' && ['water', 'swamp'].includes(e.liquid) && e.size[0] * e.size[2] >= 64) as unknown as { position: number[]; size: number[] }[];
const sheetOf = ({ position: [px, py, pz], size: [sx, sy, sz] }: { position: number[]; size: number[] }): WaterSheet => {
  const top = py! + sy!;
  const land = map.terrain && ((x: number, z: number) => (terrainHeightAt(map.terrain!, x, z) ?? -Infinity) > top);
  return { x0: px! - sx! / 2, x1: px! + sx! / 2, z0: pz! - sz! / 2, z1: pz! + sz! / 2, y: top - 0.03, ...(land && { land }) };
};
if (process.argv.includes('--list')) {
  waters.forEach((w, i) => console.log(`--water=${i}: ${w.size[0]!.toFixed(0)} x ${w.size[2]!.toFixed(0)} m round (${w.position[0]!.toFixed(0)}, ${w.position[2]!.toFixed(0)}), its surface at ${sheetOf(w).y.toFixed(2)} m`));
  process.exit(0);
}
const water = waters[opt('water', 0)];
if (!water) throw new Error(`${id} has ${waters.length} waters large enough for a mirror (--list)`);
const sheet = sheetOf(water);
const match = new Match(map, { ...rulesForMode(map, map.metadata.supportedModes[0] as Parameters<typeof rulesForMode>[1]), scoreLimit: 0, timeLimitSeconds: 0 }, 1);
const drawn = drawnWorld(match.physics);

let seed = opt('seed', 11);
/** The walks' own random numbers (mulberry32). */
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let shaken = 1;
/** The truth's rays lie elsewhere in their cells every time (numbers of their own: the walks stay the same without them). */
const jitter = () => (shaken = (shaken * 48271) % 2147483647) / 2147483647;
const nearest = (a: number) => a - Math.round(a / TURN) * TURN;

/** Pixels of the water in plain view of `eye` (none from below its level). */
function inView(eye: Vec3, yaw: number, pitch: number): number {
  const h = eye.y - sheet.y;
  if (h <= 0.04) return 0;
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  // The bearings the water lies between, then those of them the view takes in.
  const mid = Math.atan2((sheet.z0 + sheet.z1) / 2 - eye.z, (sheet.x0 + sheet.x1) / 2 - eye.x);
  const inside = eye.x > sheet.x0 && eye.x < sheet.x1 && eye.z > sheet.z0 && eye.z < sheet.z1;
  let lo = inside ? -Math.PI : 0;
  let hi = inside ? Math.PI : 0;
  if (!inside)
    for (const x of [sheet.x0, sheet.x1])
      for (const z of [sheet.z0, sheet.z1]) {
        const a = nearest(Math.atan2(z - eye.z, x - eye.x) - mid);
        lo = Math.min(lo, a);
        hi = Math.max(hi, a);
      }
  const span = viewSpan(cy * cp, sp, sy * cp, WIDE, TALL);
  let from = mid + lo;
  let to = mid + hi;
  const c = (from + to) / 2 + nearest(span.mid - (from + to) / 2);
  const [a1, b1] = [Math.max(from, c - span.half), Math.min(to, c + span.half)];
  if (inside && span.half < Math.PI) [from, to] = [span.mid - span.half, span.mid + span.half];
  else if (b1 <= a1) return 0;
  else [from, to] = [a1, b1];
  let sr = 0;
  for (let i = 0; i < BEARINGS; i++) {
    const a = from + ((to - from) * (i + jitter())) / BEARINGS;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const tx = [(sheet.x0 - eye.x) / dx, (sheet.x1 - eye.x) / dx];
    const tz = [(sheet.z0 - eye.z) / dz, (sheet.z1 - eye.z) / dz];
    const near = Math.max(0, Math.min(...tx), Math.min(...tz));
    const far = Math.min(Math.max(...tx), Math.max(...tz));
    if (far <= near) continue;
    // (Even in one over the distance: even over the picture.)
    const rn = 1 / Math.hypot(near, h);
    const rf = 1 / Math.hypot(far, h);
    const each = (h * ((to - from) / BEARINGS) * (rn - rf)) / DISTANCES;
    for (let j = 0; j < DISTANCES; j++) {
      const r = rf + ((rn - rf) * (j + jitter())) / DISTANCES;
      const t = Math.sqrt(1 / (r * r) - h * h);
      const [x, z] = [dx * t, dz * t];
      const ahead = (x * cy + z * sy) * cp - h * sp;
      const up = -(x * cy + z * sy) * sp - h * cp;
      const side = z * cy - x * sy;
      if (ahead <= 0 || Math.abs(side) > ahead * WIDE || Math.abs(up) > ahead * TALL) continue;
      if (drawn.lineOfSight(eye, { x: eye.x + x, y: sheet.y + 0.04, z: eye.z + z })) sr += each;
    }
  }
  return sr * PIXELS_PER_SR;
}

/** Somewhere on the bots' ways round the water. */
function place(): Vec3 {
  for (let tries = 0; tries < 4000; tries++) {
    const a = random() * TURN;
    const r = Math.sqrt(random()) * ROUND;
    const at = { x: (sheet.x0 + sheet.x1) / 2 + Math.cos(a) * r, y: sheet.y - 1 + random() * 8, z: (sheet.z0 + sheet.z1) / 2 + Math.sin(a) * r };
    const p = match.nav.closestPoint(at, { x: 1.5, y: 3, z: 1.5 });
    if (p) return p;
  }
  throw new Error('nobody can walk there: a larger --round?');
}

let rays = 0;
let ms = 0;
const asked = {
  lineOfSight: (a: Vec3, b: Vec3) => (rays++, drawn.lineOfSight(a, b)),
  raycastWorld: (o: Vec3, d: Vec3, far: number) => (rays++, drawn.raycastWorld(o, d, far)),
};
const n = { frames: 0, seen: 0, on: 0, late: 0, waste: 0, ahead: 0, slit: 0 };
const stretches: { frames: number; px: number; at: string }[] = [];
for (let walk = 0; walk < WALKS; ) {
  const path = match.nav.findPath(place(), place());
  if (!path || path.length < 2) continue;
  const [speed, tall] = ([[7.5, 1.62], [5, 1.62], [2.4, 1]] as const)[walk++ % 3]!;
  const sight = new WaterSight();
  let pos: Vec3 = { ...path[0]! };
  let next = 1;
  let [yaw, pitch, turn, nod, until] = [0, -0.05, 0, -0.05, 0];
  let was = true;
  let late: (typeof stretches)[number] | null = null;
  let gap = 0;
  const close = (frames: number) => {
    if (late) stretches.push({ ...late, px: late.px / frames });
    late = null;
    gap = 0;
  };
  for (let f = 0; f < 60 * 40 && next < path.length; f++) {
    let go = speed / 60;
    while (go > 0 && next < path.length) {
      const q = path[next]!;
      const d = Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z);
      if (d <= go) {
        pos = { ...q };
        go -= d;
        next++;
      } else {
        pos = { x: pos.x + ((q.x - pos.x) / d) * go, y: pos.y + ((q.y - pos.y) / d) * go, z: pos.z + ((q.z - pos.z) / d) * go };
        go = 0;
      }
    }
    // They look along their way, or to a side, or down, a second or two at a time.
    const q = path[Math.min(next, path.length - 1)]!;
    const face = Math.hypot(q.x - pos.x, q.z - pos.z) > 0.01 ? Math.atan2(q.z - pos.z, q.x - pos.x) : yaw;
    if (f >= until) {
      until = f + 60 + Math.floor(random() * 90);
      turn = random() < 0.5 ? 0 : (random() * 2 - 1) * 2.6;
      nod = random() < 0.3 ? -0.5 : -0.05;
    }
    yaw += Math.max(-TURN_MOST, Math.min(TURN_MOST, nearest(face + turn - yaw)));
    pitch += Math.max(-0.15, Math.min(0.15, nod - pitch));
    const eye = { x: pos.x, y: pos.y + tall, z: pos.z };
    const t0 = performance.now();
    const on = sight.look(asked, eye, sheet, viewSpan(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch), WIDE, TALL));
    ms += performance.now() - t0;
    const px = inView(eye, yaw, pitch);
    if (f < WARM) {
      was = on;
      continue;
    }
    n.frames++;
    if (px > 0) n.seen++;
    if (on) n.on++;
    if (on && !px) n.waste++;
    // A late stretch goes on over up to ten frames in which none of the truth's rays met the water.
    if (px > 0 && !on) {
      n.late++;
      late ??= { frames: 0, px: 0, at: [eye.x, eye.y, eye.z].map((k) => k.toFixed(1)).join(', ') };
      late.frames++;
      late.px += px;
      gap = 0;
    } else if (late && (on || ++gap > 10)) close(late.frames + gap);
    else if (late) n.late++;
    if (on && !was) sight.sudden ? n.slit++ : n.ahead++;
    was = on;
  }
  if (late) close((late as (typeof stretches)[number]).frames);
}
const of = (a: number) => `${((100 * a) / Math.max(1, n.frames)).toFixed(1)} %`;
const share = (px: number) => `${((100 * px) / (1920 * 1080)).toFixed(2)} %`;
stretches.sort((a, b) => b.px - a.px);
console.log(`${id}, water ${opt('water', 0)} (${water.size[0]!.toFixed(0)} x ${water.size[2]!.toFixed(0)} m), ${WALKS} walks: ${n.frames} frames`);
console.log(`  water in plain view in ${of(n.seen)} of them, its mirror drawn in ${of(n.on)}, for nothing in ${of(n.waste)}; it came on ahead of the water ${n.ahead} times, at a slit no ray had found ${n.slit} times`);
console.log(`  LATE (water in plain view, its mirror off): ${n.late} frames in ${stretches.length} stretches${stretches.length ? '; the largest, by how much of the picture the water filled:' : ''}`);
for (const s of stretches.slice(0, 6)) console.log(`    ${share(s.px)} (${Math.round(s.px)} px) over ${s.frames} frames, from (${s.at})`);
console.log(`  ${(rays / n.frames).toFixed(1)} rays and ${((ms / n.frames) * 1000).toFixed(0)} µs a frame`);
process.exit(0);
