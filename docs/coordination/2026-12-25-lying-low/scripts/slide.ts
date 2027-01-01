// slide.ts <checkout>: bodies pressed into the wedge under a sloped block, then moving along it at an angle: how far do they get along the wedge in three seconds,
// against the same way in the open? And: after pressing straight in, does a pure sideways move, and the way back out, still work?
const root = process.argv[2];
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
const { makeMap } = await import(`${root}/packages/shared/test/helpers.ts`);
await s.initPhysics(); await M.initNavigation();
const LEN = 4, Z = 12; const rows = [];
for (const deg of [25, 35, 45]) {
  const a = (deg * Math.PI) / 180, midY = -0.24 + Math.sin(a) * LEN / 2, thick = 0.4;
  const doc = makeMap([{ id: 'yard', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': 'open' } }], [[0, 0, 0]]);
  doc.bounds = { min: [-20, -20], max: [60, 30], style: 'invisible', height: 12 };
  doc.entities.push({ id: 'ramp', kind: 'block', position: [30, midY - thick / 2, Z], size: [40, thick, LEN], yaw: 0, pitch: a, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
  const m = new M.Match(doc, s.DEFAULT_RULES['core.deathmatch']); m.step(); const ph = m.physics; const body = ph.createPlayerCollider();
  const under = (p) => (p.y - midY) * Math.cos(a) - (p.z - Z) * Math.sin(a) < 0;
  for (const [name, K] of [['small', 0.78], ['standard', 1], ['large', 1.18]]) for (const [st, button, h] of [[2, s.BUTTON_PRONE, 0.8], [1, s.BUTTON_CROUCH, 1.2], [0, 0, 1.8]]) {
    const go = (q, n, yaw) => { for (let t = 0; t < n; t++) q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), forward: 1, yaw, buttons: button }, 1, undefined, 1, { scale: K }); return q; };
    const start = (x) => { let p = null; for (let z = Z + 3; z > Z - 2; z -= 0.05) { const q = { x, y: -0.21, z }; if (under({ ...q, y: q.y + 0.1 }) && ph.headroom(q, h * K, cs.PLAYER.radius * K)) p = q; } return p && { pos: { ...p, z: p.z + 0.3 }, velY: 0, grounded: true, stance: st }; };
    const open = go({ pos: { x: 14, y: -0.21, z: 20 }, velY: 0, grounded: true, stance: st }, 180, Math.PI / 2).pos.x - 14;
    const q0 = start(14); if (!q0) continue;
    const along = [30, 60, 80].map((d) => { const q = go(q0, 180, Math.PI - (d * Math.PI) / 180); return { d, part: (q.pos.x - 14) / (open * Math.sin((d * Math.PI) / 180)), below: under(q.pos), q }; });
    const pressed = go(q0, 90, Math.PI); const side = go(pressed, 60, Math.PI / 2); const back = go(pressed, 60, 0);
    rows.push([`${deg}° ${name} ${['standing', 'crouched', 'lying'][st]}`, ...along.map((r) => `${r.d}°: ${(100 * r.part).toFixed(0)} %${r.below ? '' : ' THROUGH'}`), `sideways ${(100 * (side.pos.x - pressed.pos.x) / (open / 3)).toFixed(0)} %`, `back out ${(back.pos.z - pressed.pos.z).toFixed(2)} m`, under(pressed.pos) ? '' : 'PRESSED THROUGH'].join(' | '));
  }
}
console.log(rows.join('\n'));
