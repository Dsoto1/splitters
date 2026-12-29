// low.ts <checkout> <maps with commas> [small]: places on a map's lowest floor where only somebody lying or crouched fits, every half metre: does the out-of-play watch
// (sim/catchFloor.ts) call them outside, though that body gets out to the bots' ground by itself within 6 s in one of 16 directions?
// Run: node --experimental-transform-types --no-warnings low.ts /path/to/checkout iron_compound,qasr_medina small
import { readFileSync } from 'node:fs';
const root = process.argv[2]; const ids = process.argv[3].split(',');
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics(); await M.initNavigation();
const SMALL = cs.BODY_SIZES.small.scale; const K = process.argv[4] === 'small' ? SMALL : 1;
const [stand, crouch, prone] = cs.STANCES.map((x) => x.height * K); const R = cs.PLAYER.radius * K;
for (const id of ids) {
  const { map } = s.loadMap(JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8')));
  const m = new M.Match(map, { ...s.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 7);
  void m.nav; const f = m.catchFloorNow(); if (!f) { console.log(id, 'no unseen floor'); continue; }
  const top = f.world.top; const ph = m.physics; const y = top + 0.07; const b = map.bounds;
  const g = m.geometry.filter((x) => x.kind !== 'barrier'); const x0 = b ? b.min[0] : Math.min(...g.map((q) => q.min[0])), x1 = b ? b.max[0] : Math.max(...g.map((q) => q.max[0])), z0 = b ? b.min[1] : Math.min(...g.map((q) => q.min[2])), z1 = b ? b.max[1] : Math.max(...g.map((q) => q.max[2]));
  const ask = (p) => { let r = m.standsInPlay(p), n = 0; while (r === null && n++ < 4000) { f.step(); m.nav.stepHops?.(); r = m.standsInPlay(p); } return r; };
  let low = 0, crouched = 0, out = 0, outC = 0; const bad = []; const badC = [];
  for (let x = Math.ceil(x0 * 2) / 2; x <= x1; x += 0.5) for (let z = Math.ceil(z0 * 2) / 2; z <= z1; z += 0.5) {
    const p = { x: x + 0.03, y, z: z + 0.04 };
    if (!ph.headroom(p, prone, R)) continue;
    const down = ph.moveRay({ ...p, y: y + 0.2 }, { x: 0, y: -1, z: 0 }, 0.4); if (down === null) continue;
    if (ph.headroom(p, stand, R)) continue;
    const c = ph.headroom(p, crouch, R); if (c) crouched++; else low++;
    if (ask(p) !== false) continue;
    // Can somebody lying (or crouched) there get out to the bots' ground, and so in?
    let free = false;
    for (let k = 0; k < 16 && !free; k++) {
      const body = ph.createPlayerCollider(K); let st = { pos: { ...p }, velY: 0, grounded: true, stance: c ? 1 : 2 };
      const yaw = (k / 16) * Math.PI * 2;
      for (let t = 0; t < 60 * 6 && !free; t++) { st = mv.stepMovement(ph, body, st, { ...s.emptyInput(t), forward: 1, yaw, buttons: c ? s.BUTTON_CROUCH ?? 256 : s.BUTTON_PRONE ?? 512 }, 1, undefined, 1, { scale: K }); if (t % 15 === 14 && m.onNavmesh(st.pos) && !m.nav.stranded(st.pos)) free = true; }
      ph.world.removeCollider(body, false);
    }
    if (free) { if (c) { outC++; badC.push(p); } else { out++; bad.push(p); } }
  }
  const show = (l) => l.slice(0, 4).map((p) => `${p.x.toFixed(1)},${p.z.toFixed(1)}`).join(' ');
  console.log(K === 1 ? 'usual' : 'small', id, `floor ${top.toFixed(2)}; lying only: ${low} places, called outside though one crawls out: ${out} ${show(bad)}; crouched only: ${crouched}, called outside though one gets out: ${outC} ${show(badC)}`);
}
