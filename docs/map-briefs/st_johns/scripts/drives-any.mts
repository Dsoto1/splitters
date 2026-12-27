// drives-any.mts <map> <vehicle> <drives.json>: a bot at the wheel between any places: does it arrive within `seconds` (30), how far, how close does it come to a point of interest?
// drives.json: { "places": { "name": [x, z], … }, "drives": [["a", "b"], …], "near": [x, z]?, "seconds": 30? }. Every drive starts with the vehicle set down at the first place, facing the second. (Arrived: within 13 m, where a bot stops for a goal of this kind.)
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const S: any = await import('../../../../packages/shared/src/index.ts'); const M: any = await import('../../../../packages/shared/src/match.ts'); await S.initPhysics(); await M.initNavigation();
const [file, kind, list] = process.argv.slice(2) as string[]; const map = S.loadMap(readFileSync(file!, 'utf8')).map; const J = JSON.parse(readFileSync(list!, 'utf8')); const n1 = (v: number) => Math.round(v * 10) / 10;
let ok = 0; const out: string[] = [];
for (const [a, b] of J.drives as [string, string][]) {
  const match = new M.Match(map, { ...S.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0, respawnDelayTicks: 100000 }, 1);
  const bot = match.addBot('bot', { ...S.CORE_BOT_PROFILES[3], exploration: 0, itemGreed: 0, tags: [] }, S.BOT_DIFFICULTIES.normal); match.step();
  const m = match.mounts.find((x: any) => x.def.id === kind); if (!m) { console.log(`no ${kind} on this map`); process.exit(1); }
  const ground = (x: number, z: number) => 20 - (match.physics.raycastWorld({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 40) ?? 20);
  const [ax, az] = J.places[a], [bx, bz] = J.places[b]; const yaw = Math.atan2(bx - ax, bz - az), y = ground(ax, az) + 0.05;
  m.pos = { x: ax, y, z: az }; m.yaw = yaw; match.physics.setBoxPose(m.body, { x: ax, y: y + m.def.half[1], z: az }, yaw);
  bot.move = { pos: { x: ax + Math.cos(yaw) * (m.def.half[0] + 0.7), y, z: az - Math.sin(yaw) * (m.def.half[0] + 0.7) }, velY: 0, grounded: true }; bot.bot?.onSpawn(0);
  if (!match.enterMount(bot)) { out.push(`  ${a} -> ${b}: did not get in`); continue; }
  const goal = { x: bx, y: ground(bx, bz), z: bz }; let done = -1, way = 0, near = Infinity, was = { ...m.pos };
  for (let k = 0; k < (J.seconds ?? 30) * S.TICK_RATE; k++) { bot.bot.roamGoal = goal; match.step(); way += Math.hypot(m.pos.x - was.x, m.pos.z - was.z); was = { ...m.pos }; if (J.near) near = Math.min(near, Math.hypot(m.pos.x - J.near[0], m.pos.z - J.near[1])); if (Math.hypot(m.pos.x - bx, m.pos.z - bz) < 13) { done = k / S.TICK_RATE; break; } }
  if (done >= 0) ok++; out.push(`  ${a} -> ${b}: ${done >= 0 ? `arrives after ${n1(done)} s` : `no, stands at (${n1(m.pos.x)}, ${n1(m.pos.z)}), ${Math.round(Math.hypot(m.pos.x - bx, m.pos.z - bz))} m short`}, ${Math.round(way)} m driven${J.near ? `, nearest to (${J.near.join(', ')}) ${n1(near)} m` : ''}`); match.dispose?.();
}
console.log(`${basename(file!)}, ${kind}: ${ok} of ${J.drives.length} arrive`); console.log(out.join('\n')); process.exit(0);
