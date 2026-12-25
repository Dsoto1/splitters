// reach.ts <checkout> <map> <size> <x0,z0,x1,z1,y> [margin]: can a body come from the bots' ground around it into a pocket (its squares' box, its floor)? From every place within the margin
// that is on the bots' ground (and not cut off), on whatever floor, it crawls, walks and jumps in 16 directions, and from wherever it gets to again, until it is in the pocket or nothing new is left.
import { readFileSync } from 'node:fs';
const root = process.argv[2], id = process.argv[3], name = process.argv[4]; const [bx0, bz0, bx1, bz1, by] = process.argv[5].split(',').map(Number); const M_ = Number(process.argv[6] ?? 3);
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics(); await M.initNavigation();
const K = { small: 0.78, standard: 1, large: 1.18 }[name]; const R = cs.PLAYER.radius * K, P = cs.STANCES[2].height * K, C = cs.STANCES[1].height * K, H = cs.PLAYER.height * K;
const { map } = s.loadMap(JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8')));
const m = new M.Match(map, { ...s.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 7); void m.nav; const ph = m.physics;
const key = (p) => `${Math.round(p.x * 4)},${Math.round(p.y * 3)},${Math.round(p.z * 4)}`;
const inside = (p) => p.x > bx0 - 0.02 && p.x < bx1 + 0.02 && p.z > bz0 - 0.02 && p.z < bz1 + 0.02 && Math.abs(p.y - by) < 0.25;
const near = (p) => p.x > bx0 - M_ && p.x < bx1 + M_ && p.z > bz0 - M_ && p.z < bz1 + M_ && p.y > by - 2 && p.y < by + 6;
const open = []; const seen = new Set(); let starts = 0; const floors = {};
for (let x = bx0 - M_; x <= bx1 + M_; x += 0.25) for (let z = bz0 - M_; z <= bz1 + M_; z += 0.25) { let y = by + 5.5;
  for (let n = 0; n < 12 && y > by - 1; n++) { const d = ph.moveRay({ x, y, z }, { x: 0, y: -1, z: 0 }, y - by + 1.5); if (d === null) break; const f = { x, y: y - d + 0.03, z }; y = y - d - 0.3;
    if (!ph.headroom(f, P, R)) continue; if (!m.onNavmesh(f) || m.nav.stranded(f)) continue; const k = key(f); if (seen.has(k)) continue; seen.add(k); starts++; floors[f.y.toFixed(1)] = (floors[f.y.toFixed(1)] ?? 0) + 1;
    open.push({ st: { pos: f, velY: 0, grounded: true, stance: ph.headroom(f, H, R) ? undefined : ph.headroom(f, C, R) ? 1 : 2 }, from: -1, how: 'start' }); } }
const body = ph.createPlayerCollider(); let steps = 0, hit = -1;
for (let i = 0; i < open.length && hit < 0 && steps < 60e6; i++) { const { st } = open[i]; const up = ph.headroom(st.pos, H, R);
  for (const way of up ? ['crawl', 'walk', 'jump'] : ['crawl']) { for (let k = 0; k < 16 && hit < 0; k++) { let q = structuredClone(st); const yaw = (k / 16) * Math.PI * 2; const T = way === 'jump' ? 40 : 24;
    for (let t = 0; t < T; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), forward: 1, yaw, buttons: way === 'crawl' ? s.BUTTON_PRONE : way === 'walk' || t < 4 ? 0 : s.BUTTON_JUMP }, 1, undefined, 1, { scale: K }); if (q.grounded && inside(q.pos)) break; }
    for (let t = 0; t < 60 && !q.grounded; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), buttons: way === 'crawl' ? s.BUTTON_PRONE : 0 }, 1, undefined, 1, { scale: K }); }
    if (!q.grounded) continue; const kk = key(q.pos); if (inside(q.pos)) { open.push({ st: q, from: i, how: `${way} ${k}` }); hit = open.length - 1; break; }
    if (seen.has(kk) || !near(q.pos)) continue; seen.add(kk); open.push({ st: q, from: i, how: `${way} ${k}` }); } if (hit >= 0) break; } }
const path = []; for (let j = hit; j >= 0; j = open[j].from) path.unshift(`${open[j].how}@${open[j].st.pos.x.toFixed(2)},${open[j].st.pos.y.toFixed(2)},${open[j].st.pos.z.toFixed(2)}`);
console.log(`REACH ${id} ${name} ${process.argv[5]}: from ${starts} places on the bots' ground (${JSON.stringify(floors)}), ${open.length} places reached, ${(steps / 1e6).toFixed(1)} M steps${steps >= 60e6 ? ' (STOPPED)' : ''}: ${hit < 0 ? 'nobody gets in' : `A BODY GETS IN: ${path.slice(-6).join(' > ')}`}`);
