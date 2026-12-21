// AS-B1 portals: what is at the exit (Ancient Suns, lane B). Headless sim, a unit fixture; run by hand.
import { beforeAll, it } from 'vitest';
import { appendFileSync } from 'node:fs';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { block, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = process.env.ASB1_OUT ?? '/tmp/asb1-portals.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
const portal = (id: string, position: [number, number, number], yaw: number): MapEntity => ({ id, kind: 'portal', position, yaw, size: [2.4, 3.2], pair: 'p1', startEnabled: true }) as Any;
function start(more: MapEntity[], two = false) {
  const r = loadMap(twoRooms([portal('portal_a', [-2, 0, -3.5], 0), portal('portal_b', [8, 0, 3.5], Math.PI), ...more], {}, [-2, 0, 2]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 600));
  const rules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false } as MatchRules;
  const match = new Match(r.map, rules, 3);
  const me = match.addHuman('me')!;
  const other = two ? match.addHuman('other')! : null;
  match.step();
  return { match, me, other };
}
let seq = 0;
const place = (c: Combatant, p: Vec3, yaw = 0) => { c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true }; c.yaw = yaw; };
const f = (n: number) => n.toFixed(2);
const P = (p: Vec3) => `(${f(p.x)}, ${f(p.y)}, ${f(p.z)})`;
type S = ReturnType<typeof start>;
function go(s: S, c: Combatant, yaw: number, ticks: number, forward = 1) {
  for (let t = 0; t < ticks; t++) {
    s.match.queueInputs(c.slot, [{ seq: ++seq, forward, right: 0, yaw, pitch: 0, buttons: 0 }]);
    if (s.other && c !== s.other) s.match.queueInputs(s.other.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
    s.match.step();
  }
}
function walkIn(s: S): { through: boolean; at: Vec3 } {
  place(s.me, { x: -2, y: 0, z: -1 }, Math.PI);
  for (let t = 0; t < TICK_RATE; t++) {
    go(s, s.me, Math.PI, 1);
    if (s.me.move.pos.x > 4) return { through: true, at: { ...s.me.move.pos } };
  }
  return { through: false, at: { ...s.me.move.pos } };
}

it('portal exits', () => {
  {
    const s = start([]);
    const r = walkIn(s);
    go(s, s.me, 0, TICK_RATE / 2, 0);
    log(`| clear exit | through ${r.through} at ${P(r.at)} | half a second later ${P(s.me.move.pos)} |`);
  }
  {
    const s = start([], true);
    place(s.other!, { x: 8, y: 0, z: 2.8 }, Math.PI);
    const r = walkIn(s);
    const gap0 = Math.hypot(s.me.move.pos.x - s.other!.move.pos.x, s.me.move.pos.z - s.other!.move.pos.z);
    go(s, s.me, 0, TICK_RATE / 2, 0);
    const gap1 = Math.hypot(s.me.move.pos.x - s.other!.move.pos.x, s.me.move.pos.z - s.other!.move.pos.z);
    go(s, s.me, 0, TICK_RATE, 1);
    log(`| another player standing on the exit spot | through ${r.through} at ${P(r.at)} | gap between the two bodies ${f(gap0)} m on arrival, ${f(gap1)} m half a second later (two radii: 0.80) | the other at ${P(s.other!.move.pos)} | walking on 1 s: ${P(s.me.move.pos)} |`);
  }
  for (const [name, b] of [
    ['a crate (1 m) on the exit spot', block('crate_1', [8, 0, 2.8], { size: [1, 1, 1] })],
    ['a wall (3 m tall, 3 m wide, 0.5 thick) on the exit spot', block('wall_1', [8, 0, 2.8], { size: [3, 3, 0.5] })],
  ] as const) {
    const s = start([b]);
    const r = walkIn(s);
    const arrive = { ...s.me.move.pos };
    go(s, s.me, 0, TICK_RATE / 2, 0);
    const rest = { ...s.me.move.pos };
    go(s, s.me, Math.PI, TICK_RATE, 1);
    const fwd = { ...s.me.move.pos };
    place(s.me, rest);
    go(s, s.me, 0, TICK_RATE, 1);
    log(`| ${name} | through ${r.through} at ${P(arrive)} | standing half a second ${P(rest)} | walking on 1 s ${P(fwd)} | walking back 1 s ${P(s.me.move.pos)} |`);
  }
});

it('do two players block each other at all', () => {
  const s = start([], true);
  place(s.other!, { x: 0, y: 0, z: 0 });
  place(s.me, { x: -2, y: 0, z: 0 }, Math.PI / 2);
  let minGap = 99;
  for (let t = 0; t < TICK_RATE; t++) { go(s, s.me, Math.PI / 2, 1); minGap = Math.min(minGap, Math.hypot(s.me.move.pos.x - s.other!.move.pos.x, s.me.move.pos.z - s.other!.move.pos.z)); }
  log(`| walking 1 s straight at another standing player | closest ${f(minGap)} m | ends ${P(s.me.move.pos)}, the other ${P(s.other!.move.pos)} |`);
});
