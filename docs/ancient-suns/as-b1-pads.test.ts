// AS-B1 pads, ziplines and ladders against solids (Ancient Suns, lane B). Headless sim; run by hand.
import { beforeAll, it } from 'vitest';
import { appendFileSync } from 'node:fs';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { block, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const OUT = process.env.ASB1_OUT ?? '/tmp/asb1-pads.log';
const log = (...a: unknown[]) => appendFileSync(OUT, a.map(String).join(' ') + '\n');
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
function start(more: MapEntity[]) {
  const r = loadMap(twoRooms(more, {}, [-2, 0, 2]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 600));
  const rules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false } as MatchRules;
  const match = new Match(r.map, rules, 3);
  const me = match.addHuman('me')!;
  match.step();
  return { match, me };
}
let seq = 0;
const place = (c: Combatant, p: Vec3, yaw = 0) => { c.move = { ...c.move, pos: { ...p }, velY: 0, grounded: true }; c.yaw = yaw; };
const f = (n: number) => n.toFixed(2);
const P = (p: Vec3) => `(${f(p.x)}, ${f(p.y)}, ${f(p.z)})`;

it('pads', () => {
  const rows: [string, MapEntity[], Vec3][] = [
    ['pad straight up (power 14) under a 0.3 m slab at 3 m', [{ id: 'pad_1', kind: 'pad', position: [0, 0, 0], yaw: 0, power: 14, push: 0 } as Any, block('slab', [0, 3, 0], { size: [4, 0.3, 4] })], { x: 0, y: 0, z: 0 }],
    ['pad (power 14, push 11) aimed at the room wall 3 m away (+z)', [{ id: 'pad_1', kind: 'pad', position: [0, 0, 1], yaw: 0, power: 8, push: 11 } as Any], { x: 0, y: 0, z: 1 }],
    ['pad (power 14, push 11) aimed at a 0.25 m block wall 2 m away', [{ id: 'pad_1', kind: 'pad', position: [0, 0, -2], yaw: 0, power: 8, push: 11 } as Any, block('wall_1', [0, 0, 0], { size: [4, 3.5, 0.25] })], { x: 0, y: 0, z: -2 }],
  ];
  for (const [name, ents, at] of rows) {
    const s = start(ents);
    place(s.me, at);
    let maxY = -99, maxZ = -99;
    for (let t = 0; t < 3 * TICK_RATE; t++) {
      s.match.queueInputs(s.me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
      s.match.step();
      maxY = Math.max(maxY, s.me.move.pos.y); maxZ = Math.max(maxZ, s.me.move.pos.z);
    }
    log(`| ${name} | highest feet y ${f(maxY)} | furthest z ${f(maxZ)} | ends ${P(s.me.move.pos)} | health ${s.me.health} |`);
  }
});
