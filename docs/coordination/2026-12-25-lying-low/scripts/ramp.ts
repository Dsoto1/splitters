// ramp.ts <checkout>: one sloped block on a level yard, its low end in the floor. Bodies crawl, crouch and walk into the wedge under it.
// Does any come out on top, through the block?
const root = process.argv[2];
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
const { makeMap } = await import(`${root}/packages/shared/test/helpers.ts`);
await s.initPhysics(); await M.initNavigation();
const LEN = 4; const Z = 12;
// The block's middle so that the middle of its low end lies on the floor (y -0.05).
const yard = (deg, thick) => {
  const a = (deg * Math.PI) / 180;
  const doc = makeMap([{ id: 'yard', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': 'open' } }], [[0, 0, 0]]);
  doc.bounds = { min: [-20, -20], max: [30, 30], style: 'invisible', height: 12 };
  const midY = -0.05 + Math.sin(a) * LEN / 2;
  doc.entities.push({ id: 'ramp', kind: 'block', position: [12, midY - thick / 2, Z], size: [6, thick, LEN], yaw: 0, pitch: a, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
  return { m: new M.Match(doc, s.DEFAULT_RULES['core.deathmatch']), a, midY };
};
let made = 0;
for (const thick of [0.2, 0.4]) for (const deg of [20, 25, 30, 35, 40, 45]) {
  const { m, a, midY } = yard(deg, thick); m.step(); const ph = m.physics; const body = ph.createPlayerCollider(); const line = [];
  // How far above the block's top face a point lies (+ is above).
  const above = (p) => { const dy = p.y - midY, dz = p.z - Z; return dy * Math.cos(a) - dz * Math.sin(a) - thick / 2; };
  for (const [name, K] of [['tiny', 0.507], ['small', 0.78], ['standard', 1], ['large', 1.18]]) for (const [st, button, h] of [['lying', s.BUTTON_PRONE, 0.8], ['crouched', s.BUTTON_CROUCH, 1.2], ['standing', 0, 1.8]]) {
    let through = 0, tried = 0, first = '';
    for (const x0 of [11, 12, 13.3]) for (let k = -3; k <= 3; k++) {
      // Start under the high side, where the body fits.
      let p = null; for (let z = Z + LEN / 2 * Math.cos(a) + 0.8; z > Z - 1.8; z -= 0.1) { const q = { x: x0, y: -0.04, z }; if (ph.headroom(q, h * K, cs.PLAYER.radius * K) && above({ ...q, y: q.y + 0.1 }) < 0) { p = q; } }
      if (!p) continue; p.z += 0.4; if (!ph.headroom(p, h * K, cs.PLAYER.radius * K)) continue;
      tried++; let q = { pos: p, velY: 0, grounded: true, stance: button === s.BUTTON_PRONE ? 2 : button ? 1 : 0 }; const yaw = Math.PI + (k * Math.PI) / 9;
      for (let t = 0; t < 240; t++) { q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), forward: 1, yaw, buttons: button }, 1, undefined, 1, { scale: K }); if (Math.abs(q.pos.x - 12) > 2.9) break;
        if (above(q.pos) > -0.02 && Math.abs(q.pos.z - Z) < LEN / 2) { through++; first ||= `${name} ${st} k ${k} at ${(t / 60).toFixed(1)} s, z ${q.pos.z.toFixed(2)}, y ${q.pos.y.toFixed(2)}`; break; } }
    }
    if (tried && through) line.push(`${name} ${st} ${through}/${tried}`); made += tried;
    if (first && process.argv[3]) line.push(`(${first})`);
  }
  console.log(`${deg}°, ${thick} m thick: through the block: ${line.join(', ') || 'nobody'}`);
}
console.log(made, 'tries');
