// exact.ts <checkout> <label> <seed> <blocks>: bodies pushed under sloped blocks and low walls of any size, turned any way, anywhere on a map.
// How deep each one gets into the block is worked out exactly here (segment to box, double precision), not asked of the physics engine.
const root = process.argv[2]; const label = process.argv[3]; const seed = Number(process.argv[4] ?? 1); const N = Number(process.argv[5] ?? 300);
const s = await import(`${root}/packages/shared/src/index.ts`); const P = await import(`${root}/packages/shared/src/sim/physics.ts`); const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`); const g = await import(`${root}/packages/shared/src/map/geometry.ts`);
await s.initPhysics();
let r = seed * 7919; const rnd = () => { r = (r * 1103515245 + 12345) % 2147483648; return r / 2147483648; }; const between = (a, b) => a + (b - a) * rnd();
const rotInv = (q, v) => { // v turned by the inverse of q
  const x = -q.x, y = -q.y, z = -q.z, w = q.w; const tx = 2 * (y * v.z - z * v.y), ty = 2 * (z * v.x - x * v.z), tz = 2 * (x * v.y - y * v.x);
  return { x: v.x + w * tx + (y * tz - z * ty), y: v.y + w * ty + (z * tx - x * tz), z: v.z + w * tz + (x * ty - y * tx) };
};
// How deep (m) the body `headroom` asks for lies in the box: its radius less the least way from its middle line to the box; the middle line inside: as deep as it is.
const depth = (b, q, feet, h, R) => {
  const rad = R - 0.03, half = Math.max(0.01, h / 2 - rad), cy = feet.y + h / 2 + 0.03;
  const c = { x: (b.min[0] + b.max[0]) / 2, y: (b.min[1] + b.max[1]) / 2, z: (b.min[2] + b.max[2]) / 2 }, e = { x: (b.max[0] - b.min[0]) / 2, y: (b.max[1] - b.min[1]) / 2, z: (b.max[2] - b.min[2]) / 2 };
  const A = rotInv(q, { x: feet.x - c.x, y: cy - half - c.y, z: feet.z - c.z }), B = rotInv(q, { x: feet.x - c.x, y: cy + half - c.y, z: feet.z - c.z });
  const d = (t) => { const x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, z = A.z + (B.z - A.z) * t; const o = Math.hypot(Math.max(0, Math.abs(x) - e.x), Math.max(0, Math.abs(y) - e.y), Math.max(0, Math.abs(z) - e.z)); return o > 0 ? o : Math.max(Math.abs(x) - e.x, Math.abs(y) - e.y, Math.abs(z) - e.z); };
  let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (d(m1) < d(m2)) hi = m2; else lo = m1; }
  return rad - d((lo + hi) / 2);
};
const bins = [1, 2, 3, 5, 10, 50]; const res = {}; const worst = [];
const note = (kind, dep, what) => { const o = (res[kind] ??= { tries: 0, over: bins.map(() => 0), max: -9, still: 0 }); o.tries++; bins.forEach((b, i) => { if (dep * 1000 > b) o.over[i]++; }); o.max = Math.max(o.max, dep); if (dep > 0.003 && worst.length < 5) worst.push(`${kind} ${what} ${(dep * 1000).toFixed(1)} mm`); };
for (let n = 0; n < N; n++) {
  const wall = n % 3 === 2; const X = between(-200, 200), Z = between(-200, 200), yaw = between(-Math.PI, Math.PI);
  const long = wall ? between(0.3, 3) : between(2, 40), wide = between(2, 40), thick = between(0.15, 1.2), a = wall ? 0 : between(12, 45) * Math.PI / 180;
  const floor = { min: [X - 60, -0.5, Z - 60], max: [X + 60, 0, Z + 60], kind: 'floor' }; const dir = [Math.sin(yaw), Math.cos(yaw)];
  for (let t0 = 0; t0 < 10; t0++) {
    const K = [0.507, 0.78, 1, 1.18][Math.floor(rnd() * 4)], st = Math.floor(rnd() * 3), h = cs.STANCES[st].height * K, R = cs.PLAYER.radius * K, side = between(-0.4, 0.4) * wide;
    // A wall hangs 0 to 25 cm lower than the body needs.
    const y = wall ? h + 0.03 - between(0, 0.25) + 2 : Math.sin(a) * long / 2; const hh = wall ? 2 : thick / 2;
    const b = { min: [X - wide / 2, y - hh, Z - long / 2], max: [X + wide / 2, y + hh, Z + long / 2], ...(a ? { pitch: a } : {}), yaw, kind: 'solid' }; const q = g.boxQuat(yaw, a, 0);
    const ph = new P.PhysicsWorld([floor, b]); const body = ph.createPlayerCollider();
    const at = (d) => ({ x: X + dir[0] * d + dir[1] * side, y: 0.01, z: Z + dir[1] * d - dir[0] * side });
    let d = long + 2; while (d > -long && depth(b, q, at(d), h, R) < -0.002) d -= 0.05; if (d <= -long) { ph.free(); continue; } const from = at(d + 0.3); if (depth(b, q, from, h, R) > 0) { ph.free(); continue; }
    let m = { pos: from, velY: 0, grounded: true, stance: st }; const face = Math.atan2(-dir[0], -dir[1]) + between(-1.4, 1.4); let still = 0, max = -9, first = -1;
    for (let t = 0; t < 180 && still < 3; t++) {
      const p = m.pos; m = mv.stepMovement(ph, body, m, { ...s.emptyInput(t), forward: 1, yaw: face, buttons: [0, s.BUTTON_CROUCH, s.BUTTON_PRONE][st] }, 1, undefined, 1, { scale: K });
      still = m.pos.x === p.x && m.pos.y === p.y && m.pos.z === p.z ? still + 1 : 0;
      const dep = depth(b, q, m.pos, h, R); if (dep > max) max = dep; if (dep > 0.05) break;
    }
    const kind = wall ? 'wall' : 'slope'; note(kind, max, `${(a * 57.3).toFixed(0)}° ${long.toFixed(1)}x${wide.toFixed(0)}x${thick.toFixed(1)} at ${X.toFixed(0)},${Z.toFixed(0)} K ${K} st ${st}`); if (still >= 3) res[kind].still++;
    ph.free();
  }
}
for (const [k, o] of Object.entries(res)) console.log(`${label} ${k}: ${o.tries} tries; deeper than ${bins.map((b, i) => `${b} mm ${o.over[i]}`).join(', ')}; deepest ${(o.max * 1000).toFixed(1)} mm; ${o.still} stood still`);
if (worst.length) console.log('  ', worst.join(' | '));
