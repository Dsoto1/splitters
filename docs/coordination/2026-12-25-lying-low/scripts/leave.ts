// leave.ts <checkout> <map> <size> <x,z;x,z;…> [most]: from a lying place on the lowest floor: does a body get back to the bots' ground? It crawls, gets up as it goes (standing wherever it can),
// crouches, and jumps where it stands, in 16 directions; a place counts anew when the body stands, crouches or lies there. Prints the way out, or how much it saw.
import { readFileSync } from 'node:fs';
const root = process.argv[2], id = process.argv[3], name = process.argv[4]; const places = process.argv[5].split(';').map((p) => p.split(',').map(Number)); const MOST = Number(process.argv[6] ?? 9000);
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics(); await M.initNavigation();
const K = { small: 0.78, standard: 1, large: 1.18 }[name]; const R = cs.PLAYER.radius * K;
const { map } = s.loadMap(JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8')));
const m = new M.Match(map, { ...s.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 7); void m.nav; const f = m.catchFloorNow(); const ph = m.physics; const y = f.world.top + 0.07;
const body = ph.createPlayerCollider(); const st3 = (q) => (q.stance === 2 ? 'l' : q.stance === 1 ? 'c' : 'S');
const key = (q) => `${Math.round(q.pos.x * 6)},${Math.round(q.pos.y * 4)},${Math.round(q.pos.z * 6)},${st3(q)}`;
const WAYS = { crawl: [s.BUTTON_PRONE, 20], crouch: [s.BUTTON_CROUCH, 20], rise: [0, 20], jump: [s.BUTTON_JUMP, 40] };
for (const [x, z] of places) {
  const p = { x, y, z }; if (!ph.headroom(p, cs.STANCES[2].height * K, R)) { console.log(`LEAVE ${id} ${name} ${x},${z}: no room there`); continue; }
  const first = { pos: p, velY: 0, grounded: true, stance: 2 }; const open = [{ st: first, from: -1, how: 'start' }]; const seen = new Set([key(first)]); let end = -1, steps = 0;
  for (let i = 0; i < open.length && open.length < MOST; i++) { const { st } = open[i];
    if (m.onNavmesh(st.pos) && !m.nav.stranded(st.pos)) { end = i; break; }
    const stood = ph.headroom(st.pos, cs.PLAYER.height * K, R);
    for (const [way, [button, T]] of Object.entries(WAYS)) { if (way === 'jump' && !stood) continue; for (let k = 0; k < 16; k++) {
      let q = structuredClone(st); const yaw = (k / 16) * Math.PI * 2;
      for (let t = 0; t < T; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), forward: 1, yaw, buttons: way === 'jump' && t < 6 ? 0 : button }, 1, undefined, 1, { scale: K }); }
      for (let t = 0; t < 60 && !q.grounded; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), buttons: way === 'jump' ? 0 : button }, 1, undefined, 1, { scale: K }); }
      if (!q.grounded) continue; const kk = key(q); if (seen.has(kk)) continue; seen.add(kk); open.push({ st: q, from: i, how: way }); } } }
  const path = []; for (let j = end; j >= 0; j = open[j].from) path.unshift(`${open[j].how}${st3(open[j].st)}@${open[j].st.pos.x.toFixed(2)},${open[j].st.pos.y.toFixed(2)},${open[j].st.pos.z.toFixed(2)}`);
  const xs = open.map((o) => o.st.pos.x), zs = open.map((o) => o.st.pos.z), ys = open.map((o) => o.st.pos.y); const r = (a) => `${Math.min(...a).toFixed(2)}..${Math.max(...a).toFixed(2)}`;
  console.log(`LEAVE ${id} ${name} ${x},${z}: ${end >= 0 ? `GETS OUT (${path.length - 1} moves: ${path.slice(-5).join(' > ')})` : `${open.length >= MOST ? 'NOT TO ITS END' : "CAN'T LEAVE"}: ${open.length} states x ${r(xs)} z ${r(zs)} y ${r(ys)}, standing ${open.filter((o) => st3(o.st) === 'S').length}`} ${(steps / 1e6).toFixed(1)} M steps`);
}
