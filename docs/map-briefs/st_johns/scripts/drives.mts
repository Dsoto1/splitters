// drives.mts <map> <vehicle>: a bot at the wheel round the north-west junction, on the north road and the road along the west edge: does it arrive within 45 s?
// Every drive starts with the vehicle set down on the road, facing its way; the bot is given the goal and nothing else to do. (Arrived: within 13 m, where a bot stops for a goal of this kind.)
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const S: any = await import('../../../../packages/shared/src/index.ts'); const M: any = await import('../../../../packages/shared/src/match.ts'); await S.initPhysics(); await M.initNavigation();
const [file, kind] = process.argv.slice(2) as string[]; const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const P: Record<string, [number, number]> = { 'north road, east': [-75, 88.8], 'north road, by the crossing': [-139, 90.8], 'west road, south': [-193.5, 58], 'west road, north': [-195.8, 130] };
const DRIVES: [string, string][] = [['north road, east', 'west road, south'], ['west road, south', 'north road, east'], ['north road, east', 'west road, north'], ['west road, north', 'north road, east'], ['west road, north', 'west road, south'], ['west road, south', 'west road, north'], ['north road, east', 'north road, by the crossing'], ['north road, by the crossing', 'north road, east']];
let ok = 0, n = 0; const out: string[] = [];
for (const [a, b] of DRIVES) { const t: string[] = []; for (const seed of [1]) {
  const match = new M.Match(map, { ...S.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0, respawnDelayTicks: 100000 }, seed);
  const bot = match.addBot('bot', { ...S.CORE_BOT_PROFILES[3], exploration: 0, itemGreed: 0, tags: [] }, S.BOT_DIFFICULTIES.normal); match.step();
  const m = match.mounts.find((x: any) => x.def.id === kind); if (!m) { console.log(`no ${kind} on this map`); process.exit(1); }
  const ground = (x: number, z: number) => 20 - (match.physics.raycastWorld({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 40) ?? 20);
  const [ax, az] = P[a]!, [bx, bz] = P[b]!; const corner = P[a]![0] < -190 === P[b]![0] < -190 ? [bx, bz] : [-193, 92]; const yaw = Math.atan2(corner[0]! - ax, corner[1]! - az); const y = ground(ax, az) + 0.05;
  m.pos = { x: ax, y, z: az }; m.yaw = yaw; match.physics.setBoxPose(m.body, { x: ax, y: y + m.def.half[1], z: az }, yaw);
  bot.move = { pos: { x: ax + Math.cos(yaw) * (m.def.half[0] + 0.7), y, z: az - Math.sin(yaw) * (m.def.half[0] + 0.7) }, velY: 0, grounded: true }; bot.bot?.onSpawn(0);
  if (!match.enterMount(bot)) { t.push('did not get in'); n++; continue; }
  const goal = { x: bx, y: ground(bx, bz), z: bz }; let at = -1, near = Infinity; for (let k = 0; k < 45 * S.TICK_RATE; k++) { bot.bot.roamGoal = goal; match.step(); const d = Math.hypot(m.pos.x - bx, m.pos.z - bz); near = Math.min(near, d); if (d < 13) { at = k / S.TICK_RATE; break; } }
  n++; if (at >= 0) { ok++; t.push(at.toFixed(1) + ' s'); } else t.push(`no, stood at ${m.pos.x.toFixed(0)},${m.pos.z.toFixed(0)}, ${near.toFixed(0)} m short`); match.dispose?.(); }
  out.push(`  ${a} -> ${b}: ${t.join('; ')}`); }
console.log(`${basename(file!)}, ${kind}: ${ok} of ${n} arrive`); console.log(out.join('\n')); process.exit(0);
