// stuck.ts <checkout> <map> <size> <x0,z0,x1,z1,y> [margin] [cell]: does crawling (in from every standing place round the box, 16 ways, short and long) end anywhere a body can't move from?
// A place is stuck when 20 ticks of crawling, crouching up or jumping in any of 16 directions take it less than 5 cm.
import { readFileSync } from 'node:fs';
const root = process.argv[2], id = process.argv[3], name = process.argv[4]; const [bx0, bz0, bx1, bz1, by] = process.argv[5].split(',').map(Number); const M_ = Number(process.argv[6] ?? 1); const CELL = Number(process.argv[7] ?? 0.05);
const s = await import(`${root}/packages/shared/src/index.ts`); const M = await import(`${root}/packages/shared/src/match.ts`);
const mv = await import(`${root}/packages/shared/src/sim/movement.ts`); const cs = await import(`${root}/packages/shared/src/sim/constants.ts`);
await s.initPhysics(); await M.initNavigation();
const K = { small: 0.78, standard: 1, large: 1.18 }[name]; const R = cs.PLAYER.radius * K, P = cs.STANCES[2].height * K, H = cs.PLAYER.height * K;
const { map } = s.loadMap(JSON.parse(readFileSync(`${root}/maps/${id}.json`, 'utf8')));
const m = new M.Match(map, { ...s.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 }, 7); const ph = m.physics; const body = ph.createPlayerCollider();
const near = (p) => p.x > bx0 - M_ && p.x < bx1 + M_ && p.z > bz0 - M_ && p.z < bz1 + M_ && Math.abs(p.y - by) < 0.3;
const key = (p) => `${Math.round(p.x / CELL)},${Math.round(p.z / CELL)}`; const open = [], seen = new Set();
for (let x = bx0 - M_; x <= bx1 + M_; x += 0.125) for (let z = bz0 - M_; z <= bz1 + M_; z += 0.125) { const p = { x, y: by + 0.03, z }; if (ph.headroom(p, H, R)) { seen.add(key(p)); open.push({ st: { pos: p, velY: 0, grounded: true, stance: 2 }, from: -1, how: 'start' }); } }
const starts = open.length; let steps = 0; const go = (st, yaw, T, buttons) => { let q = structuredClone(st); for (let t = 0; t < T; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), forward: 1, yaw, buttons }, 1, undefined, 1, { scale: K }); } for (let t = 0; t < 40 && !q.grounded; t++) { steps++; q = mv.stepMovement(ph, body, q, { ...s.emptyInput(t), buttons }, 1, undefined, 1, { scale: K }); } return q; };
const stuck = []; let low = 0;
for (let i = 0; i < open.length && steps < 40e6; i++) { const { st } = open[i]; const lies = !ph.headroom(st.pos, H, R); if (lies) low++; let far = 0;
  for (let k = 0; k < 16; k++) for (const T of [4, 9, 20]) { const q = go(st, (k / 16) * Math.PI * 2, T, s.BUTTON_PRONE); far = Math.max(far, Math.hypot(q.pos.x - st.pos.x, q.pos.z - st.pos.z)); if (!near(q.pos)) continue; const kk = key(q.pos); if (seen.has(kk)) continue; seen.add(kk); open.push({ st: q, from: i, how: `crawl ${k} ${T}` }); }
  if (far < 0.05 && lies) { for (const b of [s.BUTTON_CROUCH, 0, s.BUTTON_JUMP]) for (let k = 0; k < 16; k++) { const q = go(st, (k / 16) * Math.PI * 2, 20, b); far = Math.max(far, Math.hypot(q.pos.x - st.pos.x, q.pos.z - st.pos.z)); } if (far < 0.05) stuck.push(i); } }
const at = (j) => `${open[j].st.pos.x.toFixed(3)},${open[j].st.pos.y.toFixed(3)},${open[j].st.pos.z.toFixed(3)}`; const path = (j) => { const out = []; for (; j >= 0; j = open[j].from) out.unshift(`${open[j].how}@${at(j)}`); return out.slice(-4).join(' > '); };
console.log(`STUCK ${id} ${name} ${process.argv[5]}: ${starts} starts, ${open.length} places (${low} where one only lies), ${(steps / 1e6).toFixed(1)} M steps${steps >= 40e6 ? ' (STOPPED)' : ''}: ${stuck.length} STUCK${stuck.slice(0, 3).map((j) => `\n   ${path(j)}`).join('')}`);
