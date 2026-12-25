// steep.ts <checkout>: pushed slowly and fast against steep ramps, low steps and walls for four seconds: how high the feet get
const root = process.argv[2]!; const s = await import(`${root}/packages/shared/src/index.ts`); const { PhysicsWorld } = await import(`${root}/packages/shared/src/sim/physics.ts`); const { PLAYER, quantize } = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics(); const q = (v: any) => ({ x: quantize(v.x), y: quantize(v.y), z: quantize(v.z) }); const rad = Math.PI / 180;
const floor = { min: [-40, -0.5, -40], max: [40, 0, 40], kind: 'floor' }; let worst: string[] = []; let n = 0, climbed = 0;
for (const deg of [46, 50, 52, 55, 60, 70, 80, 90]) for (const yaw of [0, 0.3, Math.PI / 4, 1.1]) {
  // a block leaning back by `deg`: its face starts at the floor in front of the body
  const L = 6, a = deg * rad; const c = { x: Math.sin(yaw) * (2 + Math.cos(a) * L / 2 + 0.25 * Math.sin(a)), z: Math.cos(yaw) * (2 + Math.cos(a) * L / 2 + 0.25 * Math.sin(a)) };
  const box: any = deg === 90 ? { min: [Math.sin(yaw) * 2.5 - 3, 0, Math.cos(yaw) * 2.5 - 0.25], max: [Math.sin(yaw) * 2.5 + 3, 6, Math.cos(yaw) * 2.5 + 0.25], kind: 'solid', yaw } : { min: [c.x - 3, Math.sin(a) * L / 2 - 0.25 * Math.cos(a) - 0.25, c.z - L / 2], max: [c.x + 3, Math.sin(a) * L / 2 - 0.25 * Math.cos(a) + 0.25, c.z + L / 2], kind: 'solid', pitch: a, yaw };
  const ph = new PhysicsWorld([floor, box]); const body = ph.createPlayerCollider();
  for (const K of [0.78, 1, 1.18]) for (const h of [0.8, 1.2, 1.8]) for (const f of [0.03, 0.08, 0.15, 0.35, 0.7, 1, 1.5]) for (const off of [0, 0.4]) {
    let feet = q({ x: Math.cos(yaw) * off, y: 0.02, z: -Math.sin(yaw) * off }); let high = 0; const v = (PLAYER.runSpeed * f) / 60; const dir = yaw + off; const from = f < 0.3 ? 1 : 0; feet = q({ x: feet.x + Math.sin(yaw) * from, y: 0.02, z: feet.z + Math.cos(yaw) * from });
    for (let t = 0; t < 240; t++) { const r = ph.moveCharacter(body, feet, { x: Math.sin(dir) * v, y: -PLAYER.gravity / 3600, z: Math.cos(dir) * v }, h * K, PLAYER.radius * K); feet = q(r.feet); high = Math.max(high, feet.y); }
    n++; if (high > 0.3) { climbed++; worst.push(`${deg}° yaw ${yaw.toFixed(2)} size ${K} tall ${h} speed ${f} off ${off}: ${high.toFixed(2)} m`); }
  }
  ph.free?.();
}
console.log(`${climbed} of ${n} pushes got higher than 0.3 m`); console.log(worst.slice(0, 12).join('\n'));
