// compare.mts <repository> <out.json> [one id]: the props of the two libraries that our own pieces already take the place of (KIT_ALIASES), old
// against new, by the game's own rules (docs/coordination/2026-12-23-replaced-pieces.md). Reads only.
//   <repository>/packages/server/node_modules/.bin/tsx compare.mts <repository> all.json        the comparison (about 2 minutes on one core)
//   CONTROL=1 … compare.mts <repository> /dev/null                                             the control: these rays against PhysicsWorld's own
// Bodies: where a standing player can't be (radius 0.4 m, 1.8 m tall, steps up to 0.3 m) and how high one can stand, on a 5 cm grid. Bots' sight:
// rays against the boxes (bars and mesh let it through). Shots: a ray strikes a box, then the drawn triangles inside it (PhysicsWorld.shotCast), and
// goes through as a round does (Match.exitPoint, gunplay's penetrate) with the strength of a submachine gun, a rifle and a precision rifle. Rays come
// from 16 sides, level and 12 degrees down, 4 cm apart. Bots' ground: the navmesh of a 16 m floor with the piece in the middle, on a 20 cm grid.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const [wt, out, only] = process.argv.slice(2);
const sh = await import(`${wt}/packages/shared/src/index.ts`);
const { getProp } = await import(`${wt}/packages/shared/src/content/props.ts`);
const { kitModelFile, getKitFamily } = await import(`${wt}/packages/shared/src/content/kitProps.ts`);
const { KIT_ALIASES } = await import(`${wt}/packages/shared/src/content/kitProps.generated.ts`);
const gp = await import(`${wt}/packages/shared/src/sim/gunplay.ts`);
const { NavWorld } = await import(`${wt}/packages/shared/src/nav/index.ts`);
const RAPIER = (await import(createRequire(`${wt}/packages/shared/package.json`).resolve('@dimforge/rapier3d-compat'))).default;
await RAPIER.init(); await sh.initPhysics(); await (await import(`${wt}/packages/shared/src/nav/index.ts`)).initNavigation();
const pack = new Map<string, string>();
for (const f of readdirSync(`${wt}/content/props`)) if (/^(kenney|quaternius)-/.test(f)) for (const p of JSON.parse(readFileSync(`${wt}/content/props/${f}`, 'utf8')).props) pack.set(`prop.${p.id}`, f.replace('.json', ''));
/** Bars and mesh: bots see through them (map/geometry.ts LATTICE_KIT_KINDS). */
const LATTICE = new Set(['railing', 'chainlink', 'volleynet']);
type Box = number[];
interface Shape { id: string; boxes: Box[]; tri: any; size: readonly number[]; mat: string; tris: number; lattice: boolean }
const world = new RAPIER.World({ x: 0, y: 0, z: 0 });
const shapeOf = (id: string, variant?: number): Shape => {
  const d = getProp(id); const c = d.collision;
  const boxes: Box[] = d.boxes ? d.boxes.map((b: number[]) => [...b]) : c ? [[-c[0] / 2, 0, -c[2] / 2, c[0] / 2, c[1], c[2] / 2]] : [];
  const file = variant === undefined ? d.file : (kitModelFile(id, variant) ?? d.file);
  const mesh = sh.glbShotMesh(readFileSync(`${wt}/packages/client/public/${file}`));
  return { id, boxes, tri: mesh ? world.createCollider(RAPIER.ColliderDesc.trimesh(mesh.positions, mesh.indices)) : null, size: d.size, mat: gp.propMaterial(id), tris: mesh ? mesh.indices.length / 3 : 0, lattice: LATTICE.has(getKitFamily(id)?.kind ?? '') };
};
const PAD = 1e-3;
const V = (x: number, y: number, z: number) => ({ x, y, z });
/** Where a ray is inside a box [t0, t1], or null. */
const span = (b: Box, o: any, d: any) => { const yaw = b[6] ?? 0; const [cx, cy, cz] = [(b[0]! + b[3]!) / 2, (b[1]! + b[4]!) / 2, (b[2]! + b[5]!) / 2]; return sh.boxSpan(o.x - cx, o.y - cy, o.z - cz, d, Math.cos(yaw), Math.sin(yaw), (b[3]! - b[0]!) / 2, (b[4]! - b[1]!) / 2, (b[5]! - b[2]!) / 2); };
const sight = (s: Shape, o: any, d: any, max: number) => !s.lattice && s.boxes.some((b) => { const t = span(b, o, d); return !!t && t[1] >= 0 && t[0] <= max; });
/** The shot rule: the nearest triangle inside a struck box. `inside`: a ray that starts in a box counts as struck at 0. */
const shot = (s: Shape, o: any, d: any, max: number, inside = false): number | null => {
  let best: number | null = null;
  for (const b of s.boxes) {
    const t = span(b, o, d); if (!t) continue;
    const t0 = Math.max(0, t[0] - PAD), t1 = Math.min(best ?? max, t[1] + PAD); if (t1 < t0) continue;
    if (inside && t[0] <= 0) return 0;
    if (!s.tri) { if (best === null || Math.max(0, t[0]) < best) best = Math.max(0, t[0]); continue; }
    const hit = s.tri.castRay(new RAPIER.Ray(V(o.x + d.x * t0, o.y + d.y * t0, o.z + d.z * t0), d), t1 - t0, false);
    if (hit >= 0 && Number.isFinite(hit) && (best === null || t0 + hit < best)) best = t0 + hit;
  }
  return best;
};
const ROUNDS = [400, 1200, 3000]; // a submachine gun, a rifle, a precision rifle (content/weaponFamilies.generated.ts)
/** What stops of each round, along a ray: walks on through what it passes, as a bullet does (at most 3 surfaces). */
const stopped = (s: Shape, o: any, d: any, max: number): boolean[] => ROUNDS.map((e0) => {
  let at = o, left = max, e = e0;
  for (let k = 0; k <= gp.MAX_PENETRATIONS; k++) {
    const h = shot(s, at, d, left); if (h === null) return false;
    if (k === gp.MAX_PENETRATIONS) return true;
    const p = V(at.x + d.x * h, at.y + d.y * h, at.z + d.z * h), start = V(p.x + d.x * 1.2, p.y + d.y * 1.2, p.z + d.z * 1.2);
    const back = shot(s, start, V(-d.x, -d.y, -d.z), 1.195, true); if (back === null || back <= 0.001) return true;
    const next = gp.penetrate(e, s.mat, 1.2 - back); if (next === null) return true;
    e = next; const go = 1.2 - back + 0.01; at = V(p.x + d.x * go, p.y + d.y * go, p.z + d.z * go); left -= h + go; if (left <= 0) return false;
  }
  return true;
});
if (process.env.CONTROL) {
  const { makeMap } = await import(`${wt}/packages/shared/test/helpers.ts`);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  let bad = 0, rays = 0, hits = 0, exits = 0, badExit = 0;
  for (const a of KIT_ALIASES) {
    if (!pack.has(a.from)) continue;
    for (const [id, variant] of [[a.from, undefined], [a.model, a.variant]] as [string, number | undefined][]) {
      const s = shapeOf(id, variant); if (!s.boxes.length) continue;
      const map = makeMap([], [[0, 0, 60]]);
      map.entities.push({ id: 'prop_one', kind: 'prop', model: id, position: [0, 0, 0], yaw: 0, scale: 1, solid: true, tint: null, unbreakable: true, ...(variant === undefined ? {} : { variant }) });
      map.entities.push({ id: 'floor_low', kind: 'block', position: [0, -2, 40], size: [2, 0.4, 2], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120, glowLight: false });
      const physics = new sh.PhysicsWorld(sh.buildMapGeometry(map));
      physics.usePropShots(sh.PropShotShapes.build(map, (f: string) => { try { return new Uint8Array(readFileSync(`${wt}/packages/client/public/${f}`)); } catch { return null; } }), map);
      const [w, h, d] = s.size as number[]; const R = Math.hypot(w!, d!) / 2 + 2; let here = 0;
      for (let i = 0; i < 60; i++) {
        const yaw = rnd() * Math.PI * 2, pitch = -0.4 + rnd() * 0.6, u = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
        const to = V((rnd() - 0.5) * w!, 0.02 + rnd() * (h! - 0.04), (rnd() - 0.5) * d!); const o = V(to.x - u.x * R, to.y - u.y * R, to.z - u.z * R);
        const mine = shot(s, o, u, 2 * R); let game = physics.raycastHit(o, u, 2 * R); rays++; if (game && o.y + u.y * game.dist < -0.5) game = null;
        if ((mine === null) !== (game === null) || (mine !== null && game && Math.abs(mine - game.dist) > 0.003)) { bad++; here++; if (here <= 2) console.log('  differs', id, mine, game?.dist, 'ray', JSON.stringify([o, u])); continue; }
        if (mine === null) continue; hits++;
        const p = V(o.x + u.x * mine, o.y + u.y * mine, o.z + u.z * mine), start = V(p.x + u.x * 1.2, p.y + u.y * 1.2, p.z + u.z * 1.2), back = V(-u.x, -u.y, -u.z);
        if (start.y < -1) continue; const m2 = shot(s, start, back, 1.195, true), g2 = physics.raycastHitFromInside(start, back, 1.195); exits++;
        if ((m2 === null) !== (g2 === null) || (m2 !== null && g2 && Math.abs(m2 - g2.dist) > 0.003)) { badExit++; if (badExit <= 6) console.log('  exit differs', id, m2, g2?.dist); }
      }
    }
  }
  console.log(`control: ${rays} rays, ${hits} hits, ${bad} differ from the game's own cast; ${exits} ways out, ${badExit} differ`);
  process.exit(0);
}
const STEP = 0.04;
const rows: any[] = [];
const floor: Box = [-8, -0.5, -8, 8, 0, 8];
const wbox = (b: Box, kind: string, i: number) => ({ min: [b[0], b[1], b[2]], max: [b[3], b[4], b[5]], kind, sourceId: `b${i}`, ...(b[6] ? { yaw: b[6] } : {}) });
for (const a of KIT_ALIASES) {
  if (!pack.has(a.from) || (only && a.from !== only)) continue;
  const was = shapeOf(a.from), now = shapeOf(a.model, a.variant);
  if (a.scale !== 1) { console.log('scale', a.from, a.scale); }
  const [w, h, d] = was.size as number[]; const R = Math.hypot(w!, d!) / 2 + 0.3;
  const row: any = { from: a.from, to: a.model, variant: a.variant, pack: pack.get(a.from), size: was.size, boxes: [was.boxes.length, now.boxes.length], tris: [was.tris, now.tris], mat: [was.mat, now.mat], breakable: !!getProp(a.from).breakable, lattice: [was.lattice, now.lattice] };
  if (!was.boxes.length && !now.boxes.length) { row.none = true; rows.push(row); continue; }
  // Bodies: a 5 cm grid of feet positions (a capsule taken as an upright cylinder from the step height up), and the height one stands at.
  let blockedW = 0, blockedN = 0, lostB = 0, gainB = 0, topDiff = 0, topMax = 0;
  const near = (bs: Box[], x: number, z: number) => bs.some((b) => { if (b[4]! <= 0.3 || b[1]! >= 1.8) return false; let dx = x - (b[0]! + b[3]!) / 2, dz = z - (b[2]! + b[5]!) / 2; const y = b[6] ?? 0; if (y) { const c = Math.cos(y), s = Math.sin(y); [dx, dz] = [dx * c - dz * s, dx * s + dz * c]; } const ex = Math.max(0, Math.abs(dx) - (b[3]! - b[0]!) / 2), ez = Math.max(0, Math.abs(dz) - (b[5]! - b[2]!) / 2); return ex * ex + ez * ez < 0.4 * 0.4 - 1e-6; });
  const top = (bs: Box[], x: number, z: number) => Math.max(0, ...bs.filter((b) => !b[6] && x >= b[0]! && x <= b[3]! && z >= b[2]! && z <= b[5]!).map((b) => b[4]!));
  for (let x = -w! / 2 - 0.45; x <= w! / 2 + 0.45; x += 0.05) for (let z = -d! / 2 - 0.45; z <= d! / 2 + 0.45; z += 0.05) {
    const [p, q] = [near(was.boxes, x, z), near(now.boxes, x, z)]; if (p) blockedW++; if (q) blockedN++; if (p && !q) lostB++; if (q && !p) gainB++;
    const [t0, t1] = [top(was.boxes, x, z), top(now.boxes, x, z)]; if (Math.abs(t0 - t1) > 0.05) { topDiff++; topMax = Math.max(topMax, Math.abs(t0 - t1)); }
  }
  row.body = { was: r(blockedW * 0.0025), now: r(blockedN * 0.0025), freed: r(lostB * 0.0025), taken: r(gainB * 0.0025), topCells: r(topDiff * 0.0025), topMax: r(topMax) };
  // Rays: 16 directions round it, level and 12 degrees down, a 4 cm grid across what it covers.
  const cnt = { cells: 0, sightW: 0, sightN: 0, sightLost: 0, sightGain: 0, hitW: 0, hitN: 0, hitLost: 0, hitGain: 0, stop: ROUNDS.map(() => ({ was: 0, now: 0, lost: 0, gain: 0 })) };
  let worst = { lost: 0, dir: 0, holes: 0 }; const band = [0, 0, 0];
  for (let k = 0; k < 16; k++) for (const pitch of [0, -0.21]) {
    const yaw = (k * Math.PI) / 8, u = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let lostHere = 0, wasHere = 0; const lostCells = new Set<string>();
    for (let i = 0, s = -R; s <= R; s += STEP, i++) for (let j = 0, y = 0.02; y <= h! + 0.02; y += STEP, j++) {
      const o = V(rx * s - u.x * (R + 1), y - u.y * (R + 1), rz * s - u.z * (R + 1)), max = 2 * (R + 1);
      cnt.cells++;
      const [a0, a1] = [sight(was, o, u, max), sight(now, o, u, max)]; if (a0) cnt.sightW++; if (a1) cnt.sightN++; if (a0 && !a1) cnt.sightLost++; if (a1 && !a0) cnt.sightGain++;
      const [h0, h1] = [shot(was, o, u, max) !== null, shot(now, o, u, max) !== null]; if (h0) cnt.hitW++; if (h1) cnt.hitN++; if (h0 && !h1) cnt.hitLost++; if (h1 && !h0) cnt.hitGain++;
      const s0 = h0 ? stopped(was, o, u, max) : [false, false, false], s1 = h1 ? stopped(now, o, u, max) : [false, false, false];
      ROUNDS.forEach((_, q) => { const c = cnt.stop[q]!; if (s0[q]) c.was++; if (s1[q]) c.now++; if (s0[q] && !s1[q]) c.lost++; if (s1[q] && !s0[q]) c.gain++; });
      if (h0) wasHere++; if (h0 && !h1) { lostHere++; lostCells.add(`${i},${j}`); band[Math.min(2, Math.floor((o.y + u.y * shot(was, o, u, max)!) / (h! / 3)))]!++; }
    }
    // A gap a head or a hand's breadth wide: cells all of whose eight neighbours are lost too (at least 12 cm across).
    let holes = 0; for (const c of lostCells) { const [i, j] = c.split(',').map(Number) as [number, number]; let all = true; for (let p = -1; p <= 1 && all; p++) for (let q = -1; q <= 1; q++) if (!lostCells.has(`${i + p},${j + q}`)) { all = false; break; } if (all) holes++; }
    const share = wasHere ? lostHere / wasHere : 0; if (share > worst.lost) worst = { lost: share, dir: k * 22.5, holes: holes * STEP * STEP }; else if (holes * STEP * STEP > worst.holes) worst.holes = holes * STEP * STEP;
  }
  const pc = (n: number, of: number) => (of ? Math.round((n / of) * 1000) / 10 : 0);
  row.sight = { lost: pc(cnt.sightLost, cnt.sightW), gain: pc(cnt.sightGain, cnt.sightW), areaWas: r((cnt.sightW * STEP * STEP) / 32) };
  row.shot = { lost: pc(cnt.hitLost, cnt.hitW), gain: pc(cnt.hitGain, cnt.hitW), areaWas: r((cnt.hitW * STEP * STEP) / 32), areaNow: r((cnt.hitN * STEP * STEP) / 32), worst: Math.round(worst.lost * 1000) / 10, worstDir: worst.dir, holes: r(worst.holes), lostAt: band.map((v) => pc(v, cnt.hitLost)) };
  row.stop = cnt.stop.map((c, q) => ({ round: ROUNDS[q], was: r((c.was * STEP * STEP) / 32), now: r((c.now * STEP * STEP) / 32), lost: r((c.lost * STEP * STEP) / 32), gain: r((c.gain * STEP * STEP) / 32) }));
  // Bots' ground on a 16 m floor with the prop in the middle: points of a 20 cm grid that lie on the mesh.
  try {
    const on = (s: Shape) => { const nav = NavWorld.build([wbox(floor, 'floor', 0), ...s.boxes.map((b, i) => wbox(b, 'prop', i + 1))]); const got = new Set<string>(); for (let x = -3.9 - w! / 2; x <= 3.9 + w! / 2; x += 0.2) for (let z = -3.9 - d! / 2; z <= 3.9 + d! / 2; z += 0.2) { const c = nav.closestPoint(V(x, 0, z), V(0.03, 0.25, 0.03)); if (c && Math.hypot(c.x - x, c.z - z) < 0.04) got.add(`${x.toFixed(1)},${z.toFixed(1)}`); } nav.destroy(); return got; };
    const [n0, n1] = [on(was), on(now)]; row.nav = { was: n0.size, now: n1.size, lost: [...n0].filter((x) => !n1.has(x)).length, gain: [...n1].filter((x) => !n0.has(x)).length };
  } catch (e) { row.nav = { error: String((e as Error).message).slice(0, 120) }; }
  rows.push(row); console.log(`${a.from} → ${a.model}${a.variant ? '#' + a.variant : ''} · boxes ${row.boxes.join('→')} · body freed ${row.body.freed} taken ${row.body.taken} m² · shots lost ${row.shot.lost} % gained ${row.shot.gain} % (worst side ${row.shot.worst} %, holes ${row.shot.holes} m²) · ${row.mat.join('→')} · rifle stops ${row.stop[1].was}→${row.stop[1].now} m²`);
}
function r(v: number) { return Math.round(v * 1000) / 1000; }
writeFileSync(out!, JSON.stringify(rows, null, 1));
console.log(rows.length, 'pieces');
