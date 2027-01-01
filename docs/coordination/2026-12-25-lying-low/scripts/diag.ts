// diag.ts <checkout> <round 0|1> [places]: runs along a floor tile's corner-to-corner line; how high the feet get, how often they stand still
const root = process.argv[2]!; const round = process.argv[3] === '1'; const N = Number(process.argv[4] ?? 200);
const s = await import(`${root}/packages/shared/src/index.ts`); const { PhysicsWorld } = await import(`${root}/packages/shared/src/sim/physics.ts`); const { PLAYER, quantize } = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics();
const floor = { min: [12, -0.5, -28], max: [20, 0, -20], kind: 'floor' };
const q = (v: any) => (round ? { x: quantize(v.x), y: quantize(v.y), z: quantize(v.z) } : v);
const cases: any[] = [['running', PLAYER.runSpeed, 1.8, false], ['running back', PLAYER.runSpeed, 1.8, true], ['sprinting', PLAYER.runSpeed * 1.5, 1.8, false], ['sprinting back', PLAYER.runSpeed * 1.5, 1.8, true], ['crouched', PLAYER.runSpeed * 0.5, 1.2, false], ['coarse', PLAYER.runSpeed, 1.8, false, () => -5]];
for (const [name, speed, height, back, ground] of cases) {
  const ph = new PhysicsWorld([floor]); const body = ph.createPlayerCollider(); const step = ((back ? -1 : 1) * speed * Math.SQRT1_2) / 60;
  let high = -9, low = 9, over = 0, over3 = 0, air = 0, still = 0, longest = 0, ticks = 0; let where = '';
  for (let i = 0; i < N; i++) {
    const o = (back ? 3 : -3) * (1 - i / N); let feet = q({ x: 16 + o, y: 0.02, z: -24 + o }); let st = 0;
    for (let t = 0; t < 40; t++) {
      const r = ph.moveCharacter(body, feet, { x: step, y: -PLAYER.gravity / 3600, z: step }, height, PLAYER.radius, ground); const f = q(r.feet); ticks++;
      if (f.y > high) { high = f.y; where = `place ${i} tick ${t}`; }
      if (f.y > 0.05) over++; if (f.y > 0.03) over3++; low = Math.min(low, f.y); if (!r.grounded) air++;
      if (Math.hypot(f.x - feet.x, f.z - feet.z) < 1e-4) { still++; st++; longest = Math.max(longest, st); } else st = 0;
      feet = f;
    }
  }
  console.log(`${name.padEnd(15)} high ${high.toFixed(4)} (${where}) low ${low.toFixed(4)} | over 5 cm ${over}, over 3 cm ${over3} of ${ticks} | no headway ${still}, longest ${longest} | air ${air}`); ph.free?.();
}
