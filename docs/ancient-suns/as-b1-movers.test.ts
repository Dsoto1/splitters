// AS-B1 movers closing on a body (Ancient Suns, lane B). Headless sim, a unit fixture; run by hand.
import { beforeAll, it } from 'vitest';
import { appendFileSync } from 'node:fs';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { block, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = process.env.ASB1_OUT ?? '/tmp/asb1-movers.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const mover = (id: string, blocks: string[], points: [number, number, number][], pos: [number, number, number], extra: Partial<Extract<MapEntity, { kind: 'mover' }>> = {}): MapEntity =>
  ({ id, kind: 'mover', position: pos, yaw: 0, blocks, points, mode: 'pingpong', speed: 1, turnSpeed: 45, wait: 2, startActive: true, ...extra }) as Any;
function start(entities: MapEntity[]) {
  const r = loadMap(twoRooms(entities, {}, [-2, 0, -2]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 600));
  const rules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false } as MatchRules;
  const match = new Match(r.map, rules, 3);
  const me = match.addHuman('me')!;
  match.step();
  return { match, me };
}
let seq = 0;
const place = (c: Combatant, p: Vec3) => { c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true }; };
const f = (n: number) => n.toFixed(2);

it('a lift coming down on a body under it', () => {
  for (const speed of [1, 3]) {
    const s = start([block('slab', [0, 2.6, 0], { size: [2.4, 0.3, 2.4] }), mover('mover_1', ['slab'], [[0, 0, 0], [0, -2.6, 0]], [0, 2.6, 0], { speed, wait: 3 })]);
    const at = { x: 0, y: 0, z: 0 };
    place(s.me, at);
    let minY = 99, maxY = -99, inside = 0, maxMove = 0, died = -1;
    for (let t = 0; t < 6 * TICK_RATE; t++) {
      s.match.queueInputs(s.me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
      s.match.step();
      const p = s.me.move.pos;
      const slab = (s.match.scenario as Any).movers?.blocksAt ? null : null;
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      maxMove = Math.max(maxMove, Math.hypot(p.x - at.x, p.z - at.z));
      if (!s.me.alive && died < 0) died = t / TICK_RATE;
      void slab;
      if (p.y < 0.2 && Math.abs(p.x) < 1.6 && Math.abs(p.z) < 1.6) inside++;
    }
    log(`| lift down onto a standing body, speed ${speed} m/s | feet y ${f(minY)}..${f(maxY)} | moved sideways up to ${f(maxMove)} m | ends (${f(s.me.move.pos.x)}, ${f(s.me.move.pos.y)}, ${f(s.me.move.pos.z)}) | health ${s.me.health} | ${died >= 0 ? `died at ${f(died)} s` : 'alive'} |`);
  }
});

it('a slab pushing a body against a wall', () => {
  for (const speed of [1, 3, 5]) {
    const s = start([block('pusher', [-3, 0, 2.5], { size: [0.5, 2.5, 3] }), mover('mover_1', ['pusher'], [[0, 0, 0], [6.4, 0, 0]], [-3, 0, 2.5], { speed, wait: 3 })]);
    const at = { x: 3.5, y: 0, z: 2.5 };
    place(s.me, at);
    let minX = 99, maxX = -99, died = -1, through = false, maxY = -99;
    for (let t = 0; t < 8 * TICK_RATE; t++) {
      s.match.queueInputs(s.me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
      s.match.step();
      const p = s.me.move.pos;
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y);
      if (p.x > 4.2) through = true;
      if (!s.me.alive && died < 0) died = t / TICK_RATE;
    }
    const p = s.me.move.pos;
    log(`| slab ${speed} m/s pushing a body against the wall (the gap closes to 0.35 m) | x ${f(minX)}..${f(maxX)}, feet up to y ${f(maxY)} | through the wall ${through ? 'YES' : 'no'} | ends (${f(p.x)}, ${f(p.y)}, ${f(p.z)}) | health ${s.me.health} | ${died >= 0 ? `died at ${f(died)} s` : 'alive'} |`);
  }
});

it('walking out of a mover block that stopped on the body', () => {
  for (const speed of [1, 3]) {
    const s = start([block('pusher', [-3, 0, 2.5], { size: [0.5, 2.5, 3] }), mover('mover_1', ['pusher'], [[0, 0, 0], [6.4, 0, 0]], [-3, 0, 2.5], { speed, wait: 20 })]);
    place(s.me, { x: 3.5, y: 0, z: 2.5 });
    for (let t = 0; t < 9 * TICK_RATE; t++) { s.match.queueInputs(s.me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]); s.match.step(); }
    const res: string[] = [];
    for (const [name, yaw] of [['west', -Math.PI / 2], ['south', Math.PI]] as const) {
      const from = { ...s.me.move.pos };
      for (let t = 0; t < TICK_RATE; t++) { s.match.queueInputs(s.me.slot, [{ seq: ++seq, forward: 1, right: 0, yaw, pitch: 0, buttons: 0 }]); s.match.step(); }
      res.push(`${name} 1 s: ${f(Math.hypot(s.me.move.pos.x - from.x, s.me.move.pos.z - from.z))} m to (${f(s.me.move.pos.x)}, ${f(s.me.move.pos.z)})`);
      place(s.me, from);
    }
    log(`| pusher ${speed} m/s parked on the body (x 3.15..3.65) | ${res.join('; ')} |`);
  }
});
