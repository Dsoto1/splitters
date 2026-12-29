/**
 * Bots at doors, in matches: a map's free automatic doors set to by hand in memory (HAND=1), left alone (HAND=0), or as
 * the file has them (HAND=file):
 *   cd packages/server && HAND=1 npx tsx ../../docs/bots/2026-12-29-bots-doors/doors.mts <map> <mode> <bots> <seconds> <seed,seed>
 * One line a match: who opened and shut doors, how long bots waited within 2 m of a shut one on their way, stuck
 * recoveries near doors and in all, kills, and the tick's time. `DOORS=n`: only the first n are set. `SHUT=s`: every s
 * seconds all doors by hand are shut, as by a person going round.
 */
import { readFileSync } from 'node:fs';
const [id, mode, bots, secs, seeds] = process.argv.slice(2);
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const hand = process.env.HAND ?? '1';
for (const seed of seeds!.split(',').map(Number)) {
  const map = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')).map;
  const moved = new Set(map.logic.rules.flatMap((r: any) => r.do.map((a: any) => a.target)));
  let set = 0;
  const everywhere = (o: any, f: (d: any) => void): void => { if (o && typeof o === 'object') { if (o.kind === 'door') f(o); for (const v of Object.values(o)) everywhere(v, f); } };
  if (hand !== 'file') everywhere(map, (e) => { if (e.auto && !e.locked && !moved.has(e.id) && set < Number(process.env.DOORS ?? 99)) { if (hand === '1') e.auto = false; set++; } });
  const m: any = new Match(map, { ...rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer();
  for (let i = 0; i < Number(bots); i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const doors = [...m.scenario.doors.values()];
  const shutNow = (d: any) => d.open < 0.9;
  const near = (p: any, d: any, r: number) => Math.hypot(p.x - d.e.position[0], p.z - d.e.position[2]) < r && Math.abs(p.y - d.e.position[1]) < 2.5;
  let ms = 0, opened = 0, shut = 0, kills = 0, waits: number[] = [], stuck = 0, stuckAt = 0;
  const wait = new Map<number, number>(), was = new Map<number, number>(), last = new Map<number, { x: number; z: number }>();
  const again = Number(process.env.SHUT ?? 0) * TICK_RATE;
  const ticks = Number(secs) * TICK_RATE;
  const times: number[] = [];
  for (let t = 0; t < ticks; t++) {
    if (again && t && t % again === 0) for (const d of doors) if (!d.e.auto && !d.locked && !moved.has(d.e.id)) m.scenario.setDoor(d, 0, null);
    const t0 = performance.now();
    const ev = m.step();
    const dt = performance.now() - t0;
    ms += dt;
    times.push(dt);
    for (const e of ev) {
      if (e.e === 'door') e.open ? opened++ : shut++;
      if (e.e === 'kill') kills++;
    }
    for (const c of m.combatants()) {
      const b = c.bot;
      if (!b) continue;
      const n = b.stuckCount ?? 0;
      if (n > (was.get(c.slot) ?? 0)) { stuck++; if (doors.some((d) => near(c.move.pos, d, 3))) stuckAt++; }
      was.set(c.slot, n);
      const l = last.get(c.slot);
      const slow = !!l && Math.hypot(l.x - c.move.pos.x, l.z - c.move.pos.z) < 1 / TICK_RATE;
      last.set(c.slot, { x: c.move.pos.x, z: c.move.pos.z });
      const d = c.alive && slow && b.path?.length ? doors.find((x) => shutNow(x) && near(c.move.pos, x, 2)) : undefined;
      if (d) wait.set(c.slot, (wait.get(c.slot) ?? 0) + 1);
      else if (wait.has(c.slot)) { waits.push(wait.get(c.slot)! / TICK_RATE); wait.delete(c.slot); }
    }
  }
  for (const w of wait.values()) waits.push(w / TICK_RATE);
  waits.sort((a, b) => a - b);
  times.sort((a, b) => a - b);
  console.log(JSON.stringify({ id, mode, hand, seed, doors: doors.length, set, opened, shut, stood: waits.length, over1s: waits.filter((w) => w > 1).length, over3s: waits.filter((w) => w > 3).length, longest: +(waits.at(-1) ?? 0).toFixed(1), stuck, stuckAt, kills, ms: +(ms / ticks).toFixed(3), p99: +times[Math.floor(ticks * 0.99)]!.toFixed(2) }));
}
process.exit(0);
