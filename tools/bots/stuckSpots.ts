/**
 * Where bots get stuck (measuring only): a bot TDM, and for every stuck event (brain.ts checkStuck: pushing for a window
 * and moving under 0.6 m) where it was, what it was doing, where it was trying to go, and the floors that give way near
 * it (gone or not). Events are grouped by 4 m cell; `--cell=x,z` dumps that cell's events one JSON line each.
 *
 *   packages/server/node_modules/.bin/tsx tools/bots/stuckSpots.ts [map id, default sky_islands] [--seeds=1,2,3,4] [--cap=minutes] [--cell=x,z]
 */
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';

await Promise.all([initPhysics(), initNavigation()]);
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const opt = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const seeds = opt('seeds', '1,2,3,4').split(',').map(Number);
const capMin = Number(opt('cap', '8'));
const cellArg = opt('cell', '');
const mapId = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'sky_islands';
const map = (loadMap(readFileSync(new URL(`../../maps/${mapId}.json`, import.meta.url), 'utf8')) as Any).map;
const r1 = (n: number) => Math.round(n * 10) / 10;
const CELL = 4;
const cellOf = (x: number, z: number) => `${Math.floor(x / CELL) * CELL},${Math.floor(z / CELL) * CELL}`;
const events: Any[] = [];
const waitRuns: { seed: number; slot: number; ticks: number; x: number; z: number }[] = [];
for (const seed of seeds) {
  const setup = normalizeSetup({ map: mapId, mode: 'core.tdm', bots: 7, scoreAuto: true, timeAuto: true }, playableModes(map))!;
  const { rules, fill } = rulesFromSetup(setup, map);
  const match = new Match(map, rules, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer();
  for (let i = 0; i < fill; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const m = match as Any;
  const sc = m.scenario as Any;
  const floors = [...sc.destructibles.values()].filter((d: Any) => d.block && (d.block.e.behaviour === 'crumble' || d.block.e.behaviour === 'trapdoor'));
  for (const c of m.combatants()) {
    if (!c.bot) continue;
    const b = c.bot as Any;
    const cs = b.checkStuck.bind(b);
    const lastIn: Any = {};
    const th = b.think.bind(b);
    const hist: Any[] = [];
    let run = 0;
    b.think = (v: Any) => { const w0 = b.crowdWaits; const i = th(v); if (b.crowdWaits > w0) { run++; } else if (run) { waitRuns.push({ seed, slot: c.slot, ticks: run, x: r1(v.self.pos.x), z: r1(v.self.pos.z) }); run = 0; } if (i) { lastIn.doing = i.doing ?? b.lastDoing; } lastIn.view = v; hist.push({ hf: b.hullFreeUntil - v.tick, hp: b.hullPass ? [r1(b.hullPass.pos.x), r1(b.hullPass.pos.z)] : null, pi: b.pathIndex, pl: b.path.length, p: [r1(v.self.pos.x), r1(v.self.pos.z)], yaw: r1(b.yaw), hs: b.holeStops, doing: i?.doing, f: i?.forward ?? 0, r: i?.right ?? 0, crouch: !!i?.crouch, unwedge: !!b.unwedge }); if (hist.length > 90) hist.shift(); return i; };
    b.checkStuck = (view: Any, moving: boolean) => {
      const before = b.stuckCount, loopsBefore = b.stuckLoops;
      const pre = { path: (b.path as Any[]).slice(b.pathIndex, b.pathIndex + 3).map((q: Any) => [r1(q.x), r1(q.y), r1(q.z)]), goal: b.goal, cover: b.cover, hullPass: b.hullPass ? [r1(b.hullPass.pos.x), r1(b.hullPass.pos.z)] : null, move: [r1(b.moveX), r1(b.moveZ)] };
      const r = cs(view, moving);
      if (b.stuckCount > before) {
        const p = view.self.pos;
        const near = floors.map((d: Any) => ({ id: d.block.e.id ?? d.id, beh: d.block.e.behaviour, alive: d.alive, dist: Math.hypot(p.x - d.b.box.center.x, p.z - d.b.box.center.z) })).filter((f: Any) => f.dist < 4).sort((a: Any, b2: Any) => a.dist - b2.dist);
        events.push({ seed, tick: m.tick, slot: c.slot, x: r1(p.x), y: r1(p.y), z: r1(p.z), grounded: view.self.grounded, state: b.state, doing: lastIn.doing, loop: b.stuckLoops > loopsBefore,
          goal: b.goal ? { x: r1(b.goal.x), y: r1(b.goal.y), z: r1(b.goal.z) } : null, roam: b.roamGoal ? { x: r1(b.roamGoal.x), z: r1(b.roamGoal.z) } : null,
          post: b.post ? { x: r1(b.post.spot.x), z: r1(b.post.spot.z) } : null, holeStops: b.holeStops, trail: hist.filter((_: Any, k: number) => k % 15 === 0).map((h: Any) => [...h.p, r1(h.f), r1(h.r), h.hf, h.hp, h.pi, h.pl]), win: (() => { const o: Record<string, number> = {}; for (const h of hist) { const k = `${h.doing}${h.f || h.r ? '' : ':still'}${h.crouch ? ':crouch' : ''}`; o[k] = (o[k] ?? 0) + 1; } return { holeStops: hist.length ? b.holeStops - hist[0].hs : 0, ...o }; })(), near: near.slice(0, 3), path: pre.path, hullPass: pre.hullPass, move: pre.move,
          cover: pre.cover ? JSON.stringify(pre.cover).slice(0, 160) : null, goalPre: pre.goal ? [r1(pre.goal.x), r1(pre.goal.y), r1(pre.goal.z)] : null,
          mounts: (view.hulls ?? []).map((h: Any) => ({ pos: [r1(h.pos.x), r1(h.pos.y), r1(h.pos.z)], half: h.half, yaw: r1(h.yaw), still: h.speed ?? null, d: r1(Math.hypot(h.pos.x - p.x, h.pos.z - p.z)) })).filter((h: Any) => h.d < 8) });
      }
      return r;
    };
  }
  for (let t = 0; t < capMin * 60 * TICK_RATE; t++) { match.step(); if (m.ended ?? m.over) break; }
  const mine = events.filter((e) => e.seed === seed);
  // (Waits behind its own side: ticks a bot held still with its teammates' push against its way; BotBrain.crowdWaits.)
  const waits = m.combatants().reduce((n: number, c: Any) => n + (c.bot?.crowdWaits ?? 0), 0);
  const runs = waitRuns.filter((w) => w.seed === seed).map((w) => w.ticks / TICK_RATE).sort((a, b) => b - a);
  console.error(`seed ${seed}: stuck ${mine.length}, loops ${mine.filter((e) => e.loop).length}, crowd waits ${(waits / TICK_RATE).toFixed(1)} s (${runs.length} waits, longest ${runs.slice(0, 3).map((t) => t.toFixed(1)).join(', ')} s; over 5 s: ${runs.filter((t) => t > 5).length})`);
}
if (cellArg) {
  for (const e of events) if (cellOf(e.x, e.z) === cellArg) console.log(JSON.stringify(e));
} else {
  const by = new Map<string, Any[]>();
  for (const e of events) { const k = cellOf(e.x, e.z); if (!by.has(k)) by.set(k, []); by.get(k)!.push(e); }
  const rows = [...by.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 15);
  console.log(`stuck ${events.length}, loops ${events.filter((e) => e.loop).length}; top cells (${CELL} m):`);
  for (const [k, es] of rows) {
    const count = (f: (e: Any) => string) => { const o: Record<string, number> = {}; for (const e of es) o[f(e)] = (o[f(e)] ?? 0) + 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([a, n]) => `${a} ${n}`).join(', '); };
    console.log(`${k.padEnd(10)} ${String(es.length).padStart(4)}  loops ${es.filter((e) => e.loop).length}  y ${count((e) => String(Math.round(e.y)))}  state ${count((e) => e.state)}  near ${count((e) => e.near.length ? `${e.near[0].beh}${e.near[0].alive ? '' : '(gone)'}` : 'none')}`);
  }
}
