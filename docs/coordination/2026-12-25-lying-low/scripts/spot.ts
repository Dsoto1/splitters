// spot.ts <checkout> <map> <size> x,z …: what is over and round a place on the lowest floor; both rules' answers; how far a body crawls from there, by which way.
import { readFileSync } from 'node:fs';
const root = process.argv[2]; const id = process.argv[3]; const K = Number(process.argv[4]);
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics(); await M.initNavigation();
const { map } = s.loadMap(JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8')));
const m = new M.Match(map, { ...s.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 7);
void m.nav; const f = m.catchFloorNow(); const top = f.world.top; const ph = m.physics;
const ask = (p, gap) => { let r = m.standsInPlay(p, gap), n = 0; while (r === null && n++ < 9000) { f.step(); m.navNow?.stepHops?.(); r = m.standsInPlay(p, gap); } return r; };
for (const a of process.argv.slice(5)) {
  const [x, z] = a.split(',').map(Number); const p = { x, y: top + 0.07, z };
  const up = ph.moveRay({ ...p, y: p.y + 0.1 }, { x: 0, y: 1, z: 0 }, 30);
  const over = m.geometry.filter((b) => { const bb = s.boxBounds ? s.boxBounds(b) : b; return bb.min[0] < x + 0.3 && bb.max[0] > x - 0.3 && bb.min[2] < z + 0.3 && bb.max[2] > z - 0.3 && bb.min[1] > p.y && bb.min[1] < p.y + 4; }).sort((u, v) => u.min[1] - v.min[1]).slice(0, 3).map((b) => `${b.sourceId}/${b.kind} y ${b.min[1].toFixed(2)}..${b.max[1].toFixed(2)}`);
  console.log(`${id} ${a}: floor ${top.toFixed(2)}, ceiling ${up === null ? 'none' : (up + 0.17).toFixed(2)} m over it (${over.join('; ')}); one rule for all: ${ask(p, 0.95)}, own gap: ${ask(p, 0.8 * K + 0.06)}`);
  const ways = [];
  for (let k = 0; k < 16; k++) { const body = ph.createPlayerCollider(); let st = { pos: { ...p }, velY: 0, grounded: true, stance: 2 }; const yaw = (k / 16) * Math.PI * 2; let hit = null;
    for (let t = 0; t < 60 * 25 && hit === null; t++) { st = mv.stepMovement(ph, body, st, { ...s.emptyInput(t), forward: 1, yaw, buttons: s.BUTTON_PRONE }, 1, undefined, 1, { scale: K }); if (t % 10 === 0 && m.onNavmesh(st.pos) && !m.nav.stranded(st.pos)) hit = t / 60; }
    ph.world.removeCollider(body, false); ways.push(`${(k * 22.5).toFixed(0)}°:${Math.hypot(st.pos.x - x, st.pos.z - z).toFixed(1)}m${st.pos.y > p.y + 0.3 || st.pos.y < p.y - 0.3 ? `(y ${st.pos.y.toFixed(1)})` : ''}${hit !== null ? `=in after ${hit.toFixed(1)}s` : ''}`); }
  console.log('   crawling 25 s:', ways.join(' '));
}
