/**
 * How far a side spreads round its flag carrier with the escort plan (ctfParts.ts) and without: ways to count it, by seed.
 *   cd packages/server && npx tsx ../../docs/bots/2026-12-29-escort-measure/crowds.mts <seed,seed> [set]
 * AT=flag: the attackers put at the enemy flag at the start; road: wherever they are after 40 s of play, as the test had it.
 * ALONE=1: only the runs without the other side.
 * A line a seed, an arm (parts on or off) and `alone` (the other side taken out of the match as the flag is taken).
 */
import { readFileSync } from 'node:fs';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, CORE_BOT_PROFILES, FLAG_CARRIED, TICK_RATE, initPhysics, loadMap, rulesForMode }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { ctfBotGoal }: any = await import(`${root}packages/shared/src/sim/modes/ctfBots.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const dist = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
const crowd = (ps: any[], r = 10) => (ps.length ? Math.max(...ps.map((p) => ps.filter((q) => dist(p, q) < r).length)) : 0);
const near = (ps: any[], r = 10) => (ps.length ? ps.reduce((s, p) => s + ps.filter((q) => q !== p && dist(p, q) < r).length, 0) / ps.length : 0);
const [seeds, set] = process.argv.slice(2);
for (const seed of seeds!.split(',').map(Number)) for (const at of (process.env.AT ?? 'flag,road').split(',')) for (const alone of process.env.ALONE ? [true] : [false, true]) for (const parts of [false, true]) {
  const r = loadMap(readFileSync(`${root}maps/st_johns.json`, 'utf8'));
  const m: any = new Match(r.map, { ...rulesForMode(r.map, 'core.ctf'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [32, 32], ...(set ? { weaponSet: set } : {}) }, seed);
  for (let i = 0; i < 64; i++) m.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length], BOT_DIFFICULTIES.normal, true);
  const mode = m.mode;
  if (!parts) mode.botPlan.parts = null;
  const enemy = mode.flags[1], own = mode.flags[0];
  const t0 = performance.now();
  for (let i = 0; i < TICK_RATE * (at === 'flag' ? 2 : 40); i++) m.step();
  const side = () => m.combatants().filter((c: any) => c.alive && c.faction !== enemy.team);
  const att = () => side().filter((c: any) => mode.botPlan.roles.get(c.slot) === 'attack' && c.slot !== enemy.carrier);
  if (at === 'flag') {
    // The attackers in a block at the flag they came for, on the side of their own base.
    const d = dist(own.base, enemy.base), ux = (own.base.x - enemy.base.x) / d, uz = (own.base.z - enemy.base.z) / d;
    side().filter((c: any) => mode.botPlan.roles.get(c.slot) === 'attack').forEach((c: any, i: number) => {
      const along = 3 + (i % 6) * 2.5, across = (Math.floor(i / 6) - 2) * 2.5;
      const p = m.nav.closestPoint({ x: enemy.base.x + ux * along - uz * across, y: enemy.base.y, z: enemy.base.z + uz * along + ux * across }, { x: 6, y: 4, z: 6 });
      if (p) c.move = { ...c.move, pos: { x: p.x, y: p.y + 0.05, z: p.z }, velY: 0, grounded: true };
    });
  }
  const who = side().filter((c: any) => mode.botPlan.roles.get(c.slot) === 'attack').sort((a: any, b: any) => dist(a.move.pos, enemy.base) - dist(b.move.pos, enemy.base))[4];
  const state = m.combatants().reduce((s: number, c: any) => (s * 31 + Math.round(c.move.pos.x * 1000) + Math.round(c.move.pos.z * 1000) * 7) % 1e9, 0);
  const taken = [enemy.state, own.state];
  mode.take(enemy, who);
  if (alone) for (const c of m.combatants()) if (c.faction === enemy.team) m.remove(c.slot);
  const o: any = { all: 0, att: 0, attNear: 0, goal: 0, goalNear: 0, round: 0, walk: 0 };
  let n = 0;
  const by: number[] = [];
  for (let i = 0; i < TICK_RATE * 20 && enemy.state === FLAG_CARRIED; i++) {
    who.health = 100;
    m.step();
    if (i < TICK_RATE * 6 || i % 30) continue;
    const a = att(), ap = a.map((c: any) => c.move.pos);
    const g = a.map((c: any) => ctfBotGoal(c, mode.flags, mode.botPlan)?.pos).filter(Boolean);
    o.all += crowd(side().map((c: any) => c.move.pos));
    o.att += crowd(ap);
    o.attNear += near(ap);
    o.goal += crowd(g);
    o.goalNear += near(g);
    o.round += ap.filter((p: any) => dist(p, who.move.pos) < 10).length;
    o.walk += dist(who.move.pos, enemy.base);
    by.push(crowd(ap));
    n++;
  }
  for (const k in o) o[k] = +(o[k] / n).toFixed(2);
  console.log(JSON.stringify({ seed, at, alone, parts, state, taken, n, ...o, alive: att().length, ownState: own.state, s: +((performance.now() - t0) / 1000).toFixed(1) }));
  m.destroy();
}
process.exit(0);
