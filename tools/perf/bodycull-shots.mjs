import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { setTimeout as sleep } from 'node:timers/promises';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';
import sharp from 'sharp';

// Per-camera body culling's edge pictures (docs/perf/2026-12-13-split-baseline.md, "Per-camera body culling"): a
// two-seat match on Maple Court, one bot held still in a pose (standing, crouched, prone, sliding, on a ladder, holding a
// sniper) at a spot worked out from seat 1's camera (half off each edge of its view, far off at range, just outside it),
// and each spot shot twice on the same held frame: with the culling, then with every body placed in every view as before
// (the page's BodyCull emptied). The pictures should match (only what moves between the two shots differs), and the
// bot's box should read in view for every spot but the one outside.
//
//   pnpm build && node tools/perf/bodycull-shots.mjs
//   BCS_DIR=<folder> (default ./bodycull-shots)  BCS_DIST=<build folder>  BCS_SIZE=960x540  BCS_ONLY=1,3  CHROMIUM=<browser binary>
//
const PORT = process.env.BCS_PORT ?? '4333';
const CLIENT = `http://127.0.0.1:${PORT}`;
const DIR = process.env.BCS_DIR ?? 'bodycull-shots';
const [VW, VH] = (process.env.BCS_SIZE ?? '960x540').split('x').map(Number);
const ONLY = process.env.BCS_ONLY ? process.env.BCS_ONLY.split(',').map(Number) : null;
mkdirSync(DIR, { recursive: true });

const server = spawn('pnpm', ['--filter', '@tiletrigger/client', 'exec', 'vite', 'preview', '--port', PORT, '--strictPort', '--host', '127.0.0.1', ...(process.env.BCS_DIST ? ['--outDir', process.env.BCS_DIST] : [])], { stdio: 'ignore', detached: true });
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

// Seat 1 stands at a spawn on the open lawn (56, 48) looking east (BCS_EXPLORE picked it); seat 2 behind it, looking away.
const map = JSON.parse(readFileSync(new URL('../../maps/maple_court.json', import.meta.url), 'utf8'));
const ladder = map.entities.find((e) => e.kind === 'ladder');
const ROW = { one: [56, 0, 48], yaw: Math.PI / 2 + Number(process.env.BCS_TURN ?? 0), two: [50, 0, 48] };
/**
 * nx, ny: where the bot's chest goes on seat 1's view (-1..1, the edges at ±1); d: its distance along the ground (else
 * where the ray meets chest height); pitch: seat 1 looking down (−) or up (+); face: 'cam' (toward seat 1) or 'across'
 * (side on, its gun across the view); shift: metres moved along the view's right (outside it); mode: its pose.
 */
const CASES = [
  { name: 'half off the left edge, standing, 6 m', nx: -1, ny: 0, d: 6, mode: 'stand', face: 'cam' },
  { name: 'half off the right edge, crouched, 6 m', nx: 1, ny: 0, d: 6, mode: 'crouch', face: 'cam' },
  { name: 'half off the top edge (looking down), standing', nx: 0, ny: 1, pitch: -1, mode: 'stand', face: 'cam' },
  { name: 'half off the bottom edge (looking up), standing', nx: 0, ny: -1, pitch: 1, mode: 'stand', face: 'cam' },
  { name: 'a sniper at range, 60 m, side on', nx: 0.25, ny: 0, d: 60, mode: 'stand', face: 'across', weapon: 'core.sniper' },
  { name: 'a sniper just off the left edge, 8 m, its gun pointing into the view', nx: -1.12, ny: 0, d: 8, mode: 'stand', face: 'across', weapon: 'core.sniper' },
  { name: 'prone across the right edge, 5 m, head toward the middle', nx: 1, ny: 0, d: 5, mode: 'prone', face: 'across' },
  { name: 'sliding across the left edge, 5 m', nx: -1, ny: 0, d: 5, mode: 'slide', face: 'across' },
  { name: 'on a ladder at the right edge of the view', ladder: true, mode: 'ladder' },
  { name: 'well outside the left edge (4 m past it), 6 m: left out', nx: -1, ny: 0, d: 6, shift: -4, mode: 'stand', face: 'cam', out: true },
]
  .map((c, i) => ({ ...c, n: i + 1 }))
  .filter((c) => !ONLY || ONLY.includes(c.n));

const browser = await chromium.launch({ ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: VW, height: VH } });
await ctx.addInitScript(() => {
  try {
    localStorage.setItem('tiletrigger.graphics', 'medium');
    localStorage.setItem('cs.mapVote', '0');
    localStorage.setItem('tiletrigger.frameCap', '0');
    localStorage.setItem('tiletrigger.renderScale', 'sharp');
  } catch {}
});
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log(`page error: ${e.message}`));
await page.goto(`${CLIENT}/?test=1&god=1&offline=maple_court&gamemode=core.tdm&bots=4&seats=2`);
let ok = false;
for (let i = 0; i < 300 && !ok; i++) {
  ok = await page.evaluate(() => window.__cs?.local?.inventory?.size > 0 && window.__cs.phase() === 'playing' && window.__couch?.seats?.[0]?.slot >= 0).catch(() => false);
  if (!ok) await sleep(2000);
}
if (!ok) throw new Error('the match did not start');
for (let calm = 0, t0 = Date.now(); calm < 2 && Date.now() - t0 < 10 * 60 * 1000; ) {
  const t = Date.now();
  await page.evaluate(() => 1);
  calm = Date.now() - t < 3000 ? calm + 1 : 0;
  if (calm < 2) await sleep(3000);
}
await page.addStyleTag({ content: '#hud, .hud-seat, .hud-split, #pause, #crosshair, #countdown, #loading-screen, #toast, .toast, #perf { display: none !important; }' });
const hasCull = await page.evaluate(() => !!window.__cs.view.bodyCull);
console.log(`playing; body culling ${hasCull ? 'on' : 'OFF (perfoff?)'}`);

// The seats, and one bot kept as the subject (the rest out for good).
const slots = await page.evaluate(async () => {
  const seats = [window.__cs.slot, window.__couch.seats[0].slot];
  const subject = await window.__sim.eval(
    ((m, _me, keep) => {
      let pick = -1;
      for (const c of m.combatants()) {
        if (!c || keep.includes(c.slot)) continue;
        if (pick < 0 && c.kind === 'bot') {
          pick = c.slot;
          continue;
        }
        if (c.alive) Object.assign(c, { alive: false, respawnTick: 1e12 });
      }
      for (const s of keep) if (m.slots[s]) m.slots[s].invulnerable = true;
      return pick;
    }).toString(),
    seats,
  );
  return { seats, subject };
});
console.log(`seats ${slots.seats.join(', ')}; subject bot ${slots.subject}`);

/** Puts a player (seat or bot) at a spot, held there each tick, in a pose. */
const pin = (slot, pos, yaw, mode = 'stand', weapon = null) =>
  page.evaluate(
    ([slot, pos, yaw, mode, weapon]) =>
      window.__sim.eval(
        ((m, _me, [slot, pos, yaw, mode, weapon]) => {
          const c = m.slots[slot];
          if (!c) return 0;
          const at = mode === 'ladder' ? { x: pos[0], y: pos[1], z: pos[2] } : (m.nav?.closestPoint?.({ x: pos[0], y: pos[1], z: pos[2] }, { x: 4, y: 10, z: 4 }) ?? { x: pos[0], y: pos[1], z: pos[2] });
          if (!c.alive) Object.assign(c, { alive: true });
          c.health = 100;
          c.invulnerable = true;
          if (weapon) m.give(c, weapon);
          const hold = () => {
            c.move.pos = { x: at.x, y: at.y + (mode === 'ladder' ? 0 : 0.02), z: at.z };
            c.move.velY = 0;
            c.move.vx = 0;
            c.move.vz = 0;
            c.move.grounded = mode !== 'ladder';
            if (mode === 'crouch' || mode === 'slide') c.move.stance = 1;
            else if (mode === 'prone') c.move.stance = 2;
            else delete c.move.stance;
            if (mode === 'slide') c.move.slide = 4;
            else delete c.move.slide;
            if (mode === 'ladder') c.move.climb = true;
          };
          hold();
          if (c.bot) {
            let seq = 1e6;
            c.bot.think = () => {
              hold();
              return { seq: ++seq, forward: mode === 'ladder' ? 1 : 0, right: 0, yaw, pitch: 0, buttons: mode === 'crouch' ? 256 : mode === 'prone' ? 512 : 0, weapon: 0 };
            };
          }
          return 1;
        }).toString(),
        [slot, pos, yaw, mode, weapon],
      ),
    [slot, pos, yaw, mode, weapon],
  );
const look = (seat, yaw, pitch) =>
  page.evaluate(
    ([seat, yaw, pitch]) => {
      const input = seat === 0 ? window.__cs.input : window.__couch.seats[0].seat.input;
      input.yaw = yaw;
      input.pitch = pitch;
    },
    [seat, yaw, pitch],
  );

// Which way is up for the seats' pitch (the camera's forward y with pitch +0.3).
await pin(slots.seats[0], ROW.one, ROW.yaw);
await pin(slots.seats[1], ROW.two, ROW.yaw + Math.PI);
await look(0, ROW.yaw, 0.3);
await look(1, ROW.yaw + Math.PI, 0);
await sleep(2500);
const upSign = await page.evaluate(() => {
  const cam = window.__cs.view.seats[0].camera;
  return Math.sign(cam.getDirection(cam.position.constructor.Forward()).y) || 1;
});

// BCS_EXPLORE=1: seat 1's view from each spawn at eight headings (to pick an open spot), then stop.
if (process.env.BCS_EXPLORE) {
  const spawns = map.entities.filter((e) => e.kind === 'spawn').map((e) => e.position);
  const pick = process.env.BCS_EXPLORE.split(",").map(Number);
  for (const [i, sp] of spawns.entries()) {
    if (!pick.includes(i)) continue;
    for (let h = 0; h < 8; h++) {
      await pin(slots.seats[0], sp, (h * Math.PI) / 4);
      await look(0, (h * Math.PI) / 4, 0);
      await sleep(1800);
      await page.screenshot({ path: `${DIR}/explore-${i}-${h}.png`, clip: { x: 0, y: 0, width: VW, height: VH / 2 } });
    }
    console.log(`explored spawn ${i} at ${sp.join(', ')}`);
  }
  await browser.close();
  stop();
  process.exit(0);
}
const rows = [];
for (const c of CASES) {
  let yaw = ROW.yaw;
  let pitch = 0;
  let seatAt = ROW.one;
  if (c.ladder) {
    // Seat 1 seven metres in front of the ladder, turned so the ladder sits at the right edge of its view.
    const a = ladder.yaw ?? 0;
    seatAt = [ladder.position[0] + Math.sin(a) * 7, 0, ladder.position[2] + Math.cos(a) * 7];
    yaw = Math.atan2(ladder.position[0] - seatAt[0], ladder.position[2] - seatAt[2]);
  }
  if (c.pitch) pitch = c.pitch * upSign;
  await pin(slots.seats[0], seatAt, yaw);
  // (Pitch: past half the view's height, so the edge looks 0.15 rad below (or above) level.)
  const half = await page.evaluate(() => window.__cs.view.seats[0].camera.fov / 2);
  if (c.pitch) pitch = upSign * c.pitch * (half + 0.15) * (c.pitch < 0 ? 1 : 0.6);
  await look(0, yaw, pitch);
  await sleep(2500);
  // Ladder: turn so its foot projects at x ≈ 0.92 on seat 1's view.
  if (c.ladder) {
    const ndcX = () =>
      page.evaluate(([x, y, z]) => {
        const cam = window.__cs.view.seats[0].camera;
        const V = cam.position.constructor;
        const m = cam.getViewMatrix().multiply(cam.getProjectionMatrix());
        return V.TransformCoordinates(new V(x, y, z), m).x;
      }, [ladder.position[0], 1.5, ladder.position[2]]);
    // Turned by 85 % of the view's half width each way; kept the way that puts the ladder at the right edge.
    const hHalf = Math.atan(Math.tan(half) * (VW / (VH / 2)));
    const yaw0 = yaw;
    let best = { yaw, err: Infinity };
    for (const sgn of [1, -1]) {
      yaw = yaw0 + sgn * hHalf * 0.85;
      await look(0, yaw, pitch);
      await sleep(1500);
      const x = await ndcX();
      if (Math.abs(x - 0.9) < best.err) best = { yaw, err: Math.abs(x - 0.9) };
    }
    yaw = best.yaw;
    await look(0, yaw, pitch);
    await sleep(1500);
  }
  // Where the bot goes: on the ray through (nx, ny) of seat 1's view.
  const spot = c.ladder
    ? { pos: [ladder.position[0] - Math.sin(ladder.yaw ?? 0) * 0.35, 1.9, ladder.position[2] - Math.cos(ladder.yaw ?? 0) * 0.35], face: (ladder.yaw ?? 0) + Math.PI }
    : await page.evaluate(
        ([nx, ny, d, chest, shift, face]) => {
          const cam = window.__cs.view.seats[0].camera;
          const V = cam.position.constructor;
          const inv = cam.getViewMatrix().multiply(cam.getProjectionMatrix()).clone().invert();
          const a = V.TransformCoordinates(new V(nx, ny, 0.2), inv);
          const b = V.TransformCoordinates(new V(nx, ny, 0.6), inv);
          const dir = b.subtract(a).normalize();
          // (Which way the unprojected points run depends on the depth range: the ray goes the way the camera looks.)
          const fwd = cam.getDirection(V.Forward());
          if (dir.x * fwd.x + dir.y * fwd.y + dir.z * fwd.z < 0) dir.scaleInPlace(-1);
          const o = cam.globalPosition;
          const feet = window.__cs.view.avatars.get(window.__cs.slot)?.root.position.y ?? o.y - 1.6;
          const flat = Math.hypot(dir.x, dir.z);
          const t = d ? d / flat : (feet + chest - o.y) / dir.y;
          const p = o.add(dir.scale(t));
          const right = new V(dir.z, 0, -dir.x).normalize();
          p.addInPlace(right.scale(shift ?? 0));
          const toCam = Math.atan2(o.x - p.x, o.z - p.z);
          return { pos: [p.x, feet, p.z], face: face === 'cam' ? toCam : toCam + (nx <= 0 ? -Math.PI / 2 : Math.PI / 2), t };
        },
        [c.nx, c.ny, c.d ?? 0, c.mode === 'crouch' ? 0.7 : c.mode === 'prone' ? 0.3 : 1.1, c.shift ?? 0, c.face],
      );
  await pin(slots.subject, spot.pos, spot.face, c.mode, c.weapon ?? null);
  await sleep(3500);
  // Held: animations paused, then the bot's box read for each camera, the picture with culling, and without.
  const shot = async (cull) => {
    const flags = await page.evaluate(async ([subject, cull]) => {
      const view = window.__cs.view;
      const bc = view.bodyCull;
      if (bc) {
        if (cull) delete bc.place;
        else bc.place = () => {};
      }
      const scene = view.scene;
      const root = view.avatars.get(subject)?.root;
      const seen = new Map();
      const o = scene.onAfterActiveMeshesEvaluationObservable.add(() => {
        const name = scene.activeCamera?.name ?? '?';
        const out = bc && root ? (bc.bodies.get(root)?.out ?? null) : null;
        const drawn = root ? root.getChildMeshes(false).filter((m) => m.skeleton && scene.getActiveMeshes().data.slice(0, scene.getActiveMeshes().length).includes(m)).length : 0;
        seen.set(name, { out, drawn, left: bc?.left ?? 0 });
      });
      await new Promise((r) => setTimeout(r, 600));
      scene.onAfterActiveMeshesEvaluationObservable.remove(o);
      return Object.fromEntries(seen);
    }, [slots.subject, cull]);
    const buf = await page.screenshot();
    return { flags, buf };
  };
  // Where the body stands, and where its chest falls on seat 1's view (x, y in -1..1).
  const at = await page.evaluate((subject) => {
    const view = window.__cs.view;
    const root = view.avatars.get(subject)?.root;
    const cam = view.seats[0].camera;
    if (!root) return null;
    const V = cam.position.constructor;
    const p = root.position;
    const q = V.TransformCoordinates(new V(p.x, p.y + 1, p.z), cam.getViewMatrix().multiply(cam.getProjectionMatrix()));
    const r = (v) => Math.round(v * 100) / 100;
    return { body: [r(p.x), r(p.y), r(p.z)], cam: [r(cam.globalPosition.x), r(cam.globalPosition.y), r(cam.globalPosition.z)], ndc: [r(q.x), r(q.y)] };
  }, slots.subject);
  console.log(`  ${c.n}: asked ${spot.pos.map((v) => Math.round(v * 100) / 100).join(', ')}; ${JSON.stringify(at)}`);
  await page.evaluate(() => (window.__cs.view.scene.animationsEnabled = false));
  await sleep(400);
  const on = await shot(true);
  const off = await shot(false);
  await page.evaluate(() => {
    window.__cs.view.scene.animationsEnabled = true;
    if (window.__cs.view.bodyCull) delete window.__cs.view.bodyCull.place;
  });
  // The pictures compared: pixels that differ by more than 24 of 255 (seat 1's half and the whole).
  const A = PNG.sync.read(on.buf);
  const B = PNG.sync.read(off.buf);
  const diff = new PNG({ width: A.width, height: A.height });
  let changed = 0;
  let changedLeft = 0;
  for (let i = 0; i < A.data.length; i += 4) {
    const dd = Math.max(Math.abs(A.data[i] - B.data[i]), Math.abs(A.data[i + 1] - B.data[i + 1]), Math.abs(A.data[i + 2] - B.data[i + 2]));
    const hit = dd > 24;
    if (hit) {
      changed++;
      if ((i / 4) % A.width < A.width / 2) changedLeft++;
    }
    diff.data[i] = hit ? 255 : A.data[i] * 0.25;
    diff.data[i + 1] = hit ? 0 : A.data[i + 1] * 0.25;
    diff.data[i + 2] = hit ? 0 : A.data[i + 2] * 0.25;
    diff.data[i + 3] = 255;
  }
  const base = `${DIR}/bodycull-${c.n}`;
  writeFileSync(`${base}-on.png`, on.buf);
  writeFileSync(`${base}-off.png`, off.buf);
  const W = Math.round(A.width / 2);
  const H = Math.round(A.height / 2);
  const tiles = await Promise.all([on.buf, off.buf, PNG.sync.write(diff)].map((b) => sharp(b).resize(W, H).toBuffer()));
  await sharp({ create: { width: W * 3 + 8, height: H, channels: 3, background: '#000' } })
    .composite(tiles.map((input, i) => ({ input, left: i * (W + 4), top: 0 })))
    .jpeg({ quality: 82 })
    .toFile(`${base}.jpg`);
  // Close up: seat 1's view round the body (its chest's place on the view), both shots side by side, three times the size and brighter.
  if (at?.ndc) {
    const cw = 200;
    const ch = 150;
    const px = Math.round(((at.ndc[0] + 1) / 2) * A.width);
    const py = Math.round(((1 - at.ndc[1]) / 2) * (A.height / 2));
    const left = Math.max(0, Math.min(A.width - cw, px - cw / 2));
    const top = Math.max(0, Math.min(A.height / 2 - ch, py - ch / 2));
    const zoom = (b) => sharp(b).extract({ left, top, width: cw, height: ch }).resize(cw * 3, ch * 3, { kernel: 'nearest' }).modulate({ brightness: 1.8 }).toBuffer();
    const [za, zb] = await Promise.all([zoom(on.buf), zoom(off.buf)]);
    await sharp({ create: { width: cw * 6 + 8, height: ch * 3, channels: 3, background: '#fff' } })
      .composite([{ input: za, left: 0, top: 0 }, { input: zb, left: cw * 3 + 8, top: 0 }])
      .jpeg({ quality: 85 })
      .toFile(`${base}-close.jpg`);
  }
  const pct = (n) => ((100 * n) / (A.width * A.height)).toFixed(2);
  const row = { n: c.n, name: c.name, expectOut: !!c.out, on: on.flags, off: off.flags, changed: pct(changed), changedSeat1Side: pct(changedLeft), file: `${base}.jpg` };
  rows.push(row);
  console.log(`${c.n}. ${c.name}: with culling ${JSON.stringify(on.flags)}; without ${JSON.stringify(off.flags)}; pixels changed ${row.changed} % (${row.changedSeat1Side} % on the left half)`);
}
writeFileSync(`${DIR}/bodycull-shots.json`, JSON.stringify(rows, null, 2));
await browser.close();
stop();
process.exit(0);
