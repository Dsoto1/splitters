// drives-out.mts <map> <places.json>: a bot takes a vehicle from where it stands and drives it to each place in turn: does it arrive within 60 s, and how much of the way did it stand still?
// places.json: { "vehicle id" or "vehicle id@x,z" (the one nearest there): { "name": [x, z], … }, … }. (Arrived: within 13 m, where a bot stops for a goal of this kind.)
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const S: any = await import('../../../../packages/shared/src/index.ts'); const M: any = await import('../../../../packages/shared/src/match.ts'); await S.initPhysics(); await M.initNavigation();
const [file, pf] = process.argv.slice(2) as string[]; const map = S.loadMap(readFileSync(file!, 'utf8')).map; const P = JSON.parse(readFileSync(pf!, 'utf8'));
let ok = 0, n = 0; const out: string[] = [];
for (const [key, goals] of Object.entries<any>(P)) for (const [name, [bx, bz]] of Object.entries<any>(goals)) {
  const match = new M.Match(map, { ...S.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0, respawnDelayTicks: 100000 }, 1);
  const bot = match.addBot('bot', { ...S.CORE_BOT_PROFILES[3], exploration: 0, itemGreed: 0, tags: [] }, S.BOT_DIFFICULTIES.normal); for (let k = 0; k < 40; k++) match.step();
  const [kind, spot] = key.split('@'); const [sx, sz] = (spot ?? '0,0').split(',').map(Number) as [number, number]; const m = match.mounts.filter((x: any) => x.def.id === kind).sort((a: any, b: any) => Math.hypot(a.pos.x - sx, a.pos.z - sz) - Math.hypot(b.pos.x - sx, b.pos.z - sz))[0]; if (!m) { out.push(`  no ${kind} on this map`); continue; }
  const ground = (x: number, z: number) => 20 - (match.physics.raycastWorld({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 40) ?? 20);
  bot.move = { pos: { x: m.pos.x + Math.cos(m.yaw) * (m.def.half[0] + 0.7), y: ground(m.pos.x + Math.cos(m.yaw) * (m.def.half[0] + 0.7), m.pos.z) + 0.05, z: m.pos.z - Math.sin(m.yaw) * (m.def.half[0] + 0.7) }, velY: 0, grounded: true }; bot.bot?.onSpawn(0);
  n++; if (!match.enterMount(bot)) { out.push(`  ${kind} -> ${name}: did not get in`); continue; }
  const from = [m.pos.x, m.pos.z]; const goal = { x: bx, y: ground(bx, bz), z: bz }; let at = -1, near = Infinity, still = 0, last = [m.pos.x, m.pos.z];
  for (let k = 0; k < 60 * S.TICK_RATE; k++) { bot.bot.roamGoal = goal; match.step(); if (Math.hypot(m.pos.x - last[0]!, m.pos.z - last[1]!) < 0.005) still++; last = [m.pos.x, m.pos.z]; const d = Math.hypot(m.pos.x - bx, m.pos.z - bz); near = Math.min(near, d); if (d < 13) { at = k / S.TICK_RATE; break; } }
  if (at >= 0) ok++; out.push(`  ${kind} (${from.map((v) => v!.toFixed(0)).join(',')}) -> ${name}: ${at >= 0 ? at.toFixed(1) + ' s' : `no, stands at ${m.pos.x.toFixed(0)},${m.pos.z.toFixed(0)}, ${near.toFixed(0)} m short at best`}, stood still ${(still / S.TICK_RATE).toFixed(1)} s`); match.dispose?.(); }
console.log(`${basename(file!)}: ${ok} of ${n} arrive`); console.log(out.join('\n')); process.exit(0);
