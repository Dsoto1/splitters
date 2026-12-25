// floors.ts <checkout> [floors]: sprints, runs and crawls over plain floors of any size, anywhere on a map, places rounded after every step as the game does: who stands still on open, flat floor
const root = process.argv[2]!; const N = Number(process.argv[3] ?? 60);
const s = await import(`${root}/packages/shared/src/index.ts`); const { PhysicsWorld } = await import(`${root}/packages/shared/src/sim/physics.ts`); const { PLAYER, quantize } = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics();
let seed = Number(process.argv[4] ?? 7); const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
const q = (v: any) => ({ x: quantize(v.x), y: quantize(v.y), z: quantize(v.z) });
const speeds: [string, number, number][] = [['crawl', 0.35, 0.8], ['crouch', 0.5, 1.2], ['run', 1, 1.8], ['sprint', 1.5, 1.8]]; const sizes = [0.78, 1, 1.18];
const out: Record<string, { runs: number; stops: number; longest: number; ticks: number; high: number; low: number; hops: number }> = {};
for (let n = 0; n < N; n++) {
  const w = [2, 4, 8, 16, 32][Math.floor(rnd() * 5)]!, d = rnd() < 0.6 ? w : [2, 4, 8, 16, 32][Math.floor(rnd() * 5)]!; const cx = Math.round((rnd() - 0.5) * 80) * 4, cz = Math.round((rnd() - 0.5) * 80) * 4, top = Math.round((rnd() - 0.3) * 8) * 1.5;
  // the floor with its eight neighbours of the same size, so that a run goes on over the joints
  const boxes: any[] = []; for (const i of [-1, 0, 1]) for (const k of [-1, 0, 1]) boxes.push({ min: [cx + (i - 0.5) * w, top - 0.5, cz + (k - 0.5) * d], max: [cx + (i + 0.5) * w, top, cz + (k + 0.5) * d], kind: 'floor' });
  const ph = new PhysicsWorld(boxes); const body = ph.createPlayerCollider();
  for (const [name, f, h] of speeds) for (const K of sizes) for (let j = 0; j < 12; j++) {
    const diag = j < 8; const a = diag ? Math.atan2([1, 1, -1, -1][j % 4]! * w, [1, -1, 1, -1][j % 4]! * d) : rnd() * Math.PI * 2; const v = (PLAYER.runSpeed * f) / 60;
    // on the very line from corner to corner, or beside it
    const back = Math.min(w, d) * (0.3 + rnd()), o = j < 4 ? 0 : (rnd() - 0.5) * 0.02;
    let feet = q({ x: cx - Math.sin(a) * back + o, y: top + 0.02, z: cz - Math.cos(a) * back }); let st = 0, long = 0; const r0 = (out[`${name} ${diag ? 'corner to corner' : 'any way'}`] ??= { runs: 0, stops: 0, longest: 0, ticks: 0, high: 0, low: 0, hops: 0 }); r0.runs++;
    const T = Math.min(60, Math.floor((Math.min(w, d) * 0.9) / v)); if (T < 4) continue;
    for (let t = 0; t < T; t++) {
      const r = ph.moveCharacter(body, feet, { x: Math.sin(a) * v, y: -PLAYER.gravity / 3600, z: Math.cos(a) * v }, h * K, PLAYER.radius * K); const e = q(r.feet); r0.ticks++;
      st = Math.hypot(e.x - feet.x, e.z - feet.z) < 1e-4 ? st + 1 : 0; long = Math.max(long, st); r0.high = Math.max(r0.high, e.y - top); r0.low = Math.min(r0.low, e.y - top); if (e.y - top > 0.05) r0.hops++; feet = e;
    }
    if (long > 2) r0.stops++; r0.longest = Math.max(r0.longest, long);
  }
  ph.free?.();
}
for (const [k, v] of Object.entries(out)) console.log(`${k.padEnd(24)} ${v.stops} of ${v.runs} runs stand still for more than 2 ticks, longest ${v.longest} | feet ${v.low.toFixed(3)} to ${v.high.toFixed(3)}, over 5 cm ${v.hops} of ${v.ticks} ticks`);
