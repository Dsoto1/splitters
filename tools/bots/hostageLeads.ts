/**
 * Hostage Rescue leads (mode fix 5, 2026-12-13): plays headless bot matches as tools/bots/modes.ts sets them up and,
 * for every hostage a rescuer starts leading, how the lead ends: rescued, its leader down (killed), or left more than
 * 25 m behind (the leader alive: what it was doing then, by bot state), with how far it got toward the rescue zone.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/hostageLeads.ts <map id…> [--seeds=1,2] [--minutes=6]
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup, type Vec3 } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const flags = process.argv.slice(2).filter((a) => a.startsWith('--'));
const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const opt = (k: string, d: string) => flags.find((f) => f.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const seeds = opt('seeds', '1,2').split(',').map(Number);
const minutes = Number(opt('minutes', '6'));
const root = fileURLToPath(new URL('../../', import.meta.url));
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
await Promise.all([initPhysics(), initNavigation()]);

for (const id of ids) {
  const out = { leads: 0, rescued: 0, killed: 0, left: 0, leftStates: {} as Record<string, number>, progress: [] as number[], leadSecs: [] as number[] };
  for (const seed of seeds) {
    const map = (loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8')) as Any).map;
    const setup = normalizeSetup({ map: id, mode: 'core.hostage', bots: 11, scoreAuto: true, timeAuto: true }, playableModes(map))!;
    const { rules, fill } = rulesFromSetup(setup, map);
    const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
    const dealer = new ProfileDealer(seed);
    for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    const mode = (match as Any).mode;
    const zones: Vec3[] = map.entities.filter((e: Any) => e.kind === 'rescue').map((e: Any) => ({ x: e.position[0], y: e.position[1], z: e.position[2] }));
    const toZone = (p: Vec3) => Math.min(...zones.map((z) => flat(z, p)));
    const leads = new Map<number, { leader: number; start: number; from: number }>();
    for (let t = 0; t < minutes * 60 * TICK_RATE && match.phase !== 'intermission'; t++) {
      const before = (mode.hostages as Any[]).map((h) => ({ leader: h.leader as number | null, pos: { ...h.pos } }));
      const evs = match.step();
      for (const e of evs as Any[]) {
        if (e.e !== 'hostage') continue;
        const h = mode.hostages[e.i];
        if (e.a === 'follow') {
          out.leads++;
          leads.set(e.i, { leader: e.s, start: match.tick, from: toZone(h.pos) });
          continue;
        }
        const l = leads.get(e.i);
        leads.delete(e.i);
        if (!l) continue;
        out.leadSecs.push((match.tick - l.start) / TICK_RATE);
        out.progress.push(l.from > 0 ? 1 - toZone(before[e.i]!.pos) / l.from : 1);
        if (e.a === 'rescue') out.rescued++;
        else {
          const c = match.combatants().find((x) => x.slot === l.leader);
          if (!c?.alive) out.killed++;
          else {
            out.left++;
            const st = (c.bot as Any)?.state ?? 'human';
            out.leftStates[st] = (out.leftStates[st] ?? 0) + 1;
          }
        }
      }
      // A new round puts the hostages home: leads still open end there.
      if (evs.some((e: Any) => e.e === 'elim' && e.a === 'start')) leads.clear();
    }
  }
  const med = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
  console.log(`${id}: leads ${out.leads}, rescued ${out.rescued}, leader killed ${out.killed}, left behind (leader alive) ${out.left} ${JSON.stringify(out.leftStates)}; lead median ${med(out.leadSecs).toFixed(0)} s, way to the zone covered (median) ${(100 * med(out.progress)).toFixed(0)} %`);
}
