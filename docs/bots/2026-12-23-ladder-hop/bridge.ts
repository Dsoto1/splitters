import { readFileSync } from 'node:fs';
import { DEFAULT_RULES, initPhysics, loadMap } from '../shared/src/index.ts';
import { Match, initNavigation } from '../shared/src/match.ts';
import { readPropMesh } from './src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const root = process.argv[2]!; const l = loadMap(readFileSync(`${root}/maps/express_lobby.json`, 'utf8')); if (!l.ok) throw 0;
const f = (n: number) => +n.toFixed(2); const r = (v: any) => [v.x, v.y, v.z].map(f).join(',');
const m = new Match(l.map, { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0, timeLimitSeconds: 0 }, 1, { propMeshes: readPropMesh }) as any; const h = m.addHuman('a')!; for (let i = 0; i < 120; i++) m.step();
const evs: any[] = []; const push = m.pendingEvents.push.bind(m.pendingEvents); const orig = m.pendingEvents;
const step = (input?: any) => { h.health = 100; if (input) { h.inputs ??= []; } m.step(); };
console.log('inputs api:', Object.keys(h).filter((k) => /input|queue/i.test(k)).join(' '));
for (const [y, x] of [[8, 9.6], [16, -9.6], [24, 9.6], [32, -9.6], [40, 9.6]] as const) for (const z of [-5, -3, 0, 3, 5]) {
  h.move = { pos: { x, y: y + 0.05, z }, velY: 0, grounded: true }; h.outsideTicks = 0; h.alive = true; let warn = 0, back = 0; const at0 = { ...h.move.pos }; const said: string[] = [];
  for (let t = 0; t < 600 && !back; t++) { const n = m.pendingEvents; step(); if (!warn && (h.outsideTicks ?? 0) >= 60) warn = t; if (Math.hypot(h.move.pos.x - at0.x, h.move.pos.z - at0.z) > 0.5) back = t; }
  console.log(`bridge ${y} m, z ${z}: inPlay ${m.inPlay({ x, y, z })}`, warn ? `told after ${f(warn / 60)} s` : 'not told', back ? `moved after ${f(back / 60)} s to ${r(h.move.pos)}` : `stays (${r(h.move.pos)})`); }

for (const [y, x] of [[8, 9.6], [16, -9.6], [24, 9.6], [32, -9.6], [40, 9.6]] as const) { const z = [-5, -3, -1, 1, 3, 5]; const n = z.map(() => 0); let k = 0; h.move = { pos: { x: -33, y: 0.1, z: -22 }, velY: 0, grounded: true }; for (let t = 0; t < 3600; t++) { m.step(); if (t % 30 === 0) { k++; z.forEach((v, i) => { if (!m.inPlay({ x, y, z: v })) n[i]!++; }); } } console.log("SHARE out over 60 s,", y, "m, z -5 to 5:", n.map((v) => Math.round((100 * v) / k) + "%").join(" ")); }
let seq = 1000; const walk = (yaw: number, ticks: number, jump: (t: number) => boolean, stop: () => boolean) => { for (let t = 0; t < ticks && !stop(); t++) { h.health = 100; m.queueInputs(h.slot, [{ seq: ++seq, forward: 1, right: 0, yaw, pitch: 0, buttons: jump(t) ? 1 : 0, weapon: h.held ?? 0 }]); const n = m.pendingEvents.length; m.step(); } };
for (const [y, x] of [[8, 9.6], [16, -9.6], [24, 9.6], [32, -9.6], [40, 9.6]] as const) { const out: string[] = []; for (const side of [1, -1]) for (const j of [false, true]) {
  h.move = { pos: { x, y: y + 0.05, z: side * 8.6 }, velY: 0, grounded: true }; h.outsideTicks = 0; let t0 = 0; walk(side > 0 ? Math.PI : 0, 180, (t) => j && t > 6 && t % 40 < 3, () => { t0++; return Math.abs(h.move.pos.z) < 5 && h.move.grounded; });
  const on = Math.abs(h.move.pos.z) < 5 && Math.abs(h.move.pos.y - y) < 0.3; let told = 0, crossed = false; if (on) for (let t = 0; t < 240 && !crossed; t++) { walk(side > 0 ? Math.PI : 0, 1, () => false, () => false); told = Math.max(told, h.outsideTicks ?? 0); crossed = side * h.move.pos.z < -5; }
  out.push(`${side > 0 ? 'from +z' : 'from -z'} ${j ? 'jumping' : 'walking'}: ${on ? `on it after ${f(t0 / 60)} s, then outside count up to ${told} ticks` : `stopped at z ${f(h.move.pos.z)}`}`); } console.log(y, 'm |', out.join(' | ')); }
process.exit(0);
