// stick3.ts <checkout> <deg> <K> <stance> <angle> <ticks>: as slide.ts: from 0.3 m out, pressing at an angle; what the mover answers and what comes of it
const root = process.argv[2]; const [deg, K, st, ang, ticks] = process.argv.slice(3).map(Number);
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
const { makeMap } = await import(`${root}/packages/shared/test/helpers.ts`);
await s.initPhysics(); await M.initNavigation();
const LEN = 4, Z = 12, a = (deg * Math.PI) / 180, midY = -0.24 + Math.sin(a) * LEN / 2, thick = 0.4;
const doc = makeMap([{ id: 'yard', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': 'open' } }], [[0, 0, 0]]);
doc.bounds = { min: [-20, -20], max: [60, 30], style: 'invisible', height: 12 };
doc.entities.push({ id: 'ramp', kind: 'block', position: [30, midY - thick / 2, Z], size: [40, thick, LEN], yaw: 0, pitch: a, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
const m = new M.Match(doc, s.DEFAULT_RULES['core.deathmatch']); m.step(); const ph = m.physics; const body = ph.createPlayerCollider();
const h = [1.8, 1.2, 0.8][st], R = cs.PLAYER.radius * K, button = [0, s.BUTTON_CROUCH, s.BUTTON_PRONE][st];
const under = (p) => (p.y - midY) * Math.cos(a) - (p.z - Z) * Math.sin(a) < 0;
let p = null; for (let z = Z + 3; z > Z - 2; z -= 0.05) { const q = { x: 14, y: -0.21, z }; if (under({ ...q, y: q.y + 0.1 }) && ph.headroom(q, h * K, R)) p = q; }
let q = { pos: { ...p, z: p.z + 0.3 }, velY: 0, grounded: true, stance: st };
const C = ph.controller; const orig = ph.moveCharacterNow.bind(ph); let t = 0;
ph.moveCharacterNow = (c, feet, delta, hh, rr, g) => { const r = orig(c, feet, delta, hh, rr, g); const mvd = C.computedMovement(); const ns = new Set(); for (let i = 0; i < C.numComputedCollisions(); i++) { const k = C.computedCollision(i); ns.add(`(${k.normal1.x.toFixed(2)},${k.normal1.y.toFixed(2)},${k.normal1.z.toFixed(2)})`); }
  const raw = { x: feet.x + mvd.x, y: feet.y + 0.01 + mvd.y, z: feet.z + mvd.z };
  if (t >= ticks - 14) console.log(`${t} from ${feet.x.toFixed(3)},${feet.y.toFixed(3)},${feet.z.toFixed(3)} asked ${delta.x.toFixed(4)},${delta.y.toFixed(4)},${delta.z.toFixed(4)} mover ${mvd.x.toFixed(5)},${(mvd.y + 0.01).toFixed(5)},${mvd.z.toFixed(5)} fits ${ph.headroom(raw, hh, rr)} (from ${ph.headroom(feet, hh, rr)}) -> ${r.feet.x.toFixed(3)},${r.feet.y.toFixed(3)},${r.feet.z.toFixed(3)} | ${[...ns].join(' ')}`); return r; };
for (; t < ticks; t++) q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), forward: 1, yaw: Math.PI - ang * Math.PI / 180, buttons: button }, 1, undefined, 1, { scale: K });
