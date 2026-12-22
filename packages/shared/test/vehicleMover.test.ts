// PROTOTYPE (VEHICLE-DOOR), GPT's follow-up: what a moving block does to an empty vehicle in its way today. Prints only.
import { appendFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { EAST, block, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function run(model: string, how: 'side' | 'above' | 'along', settle: number, speed: number) {
  (globalThis as Any).__VDOOR = 'none';
  // A 3 m gate leaf that shuts across (or down on, or against the end of) a vehicle standing in the second room.
  const at: [number, number, number] = how === 'side' ? [8, 0, -3.6] : how === 'above' ? [8, 3.2, 0] : [4.6, 0, 0];
  const to: [number, number, number] = how === 'side' ? [0, 0, 3.6] : how === 'above' ? [0, -3.2, 0] : [3.0, 0, 0];
  const size: [number, number, number] = how === 'side' ? [0.3, 3, 3] : [0.3, 3, 3];
  const leaf = block('leaf_1', at, { size });
  const mover = { id: 'mover_1', kind: 'mover', position: at, yaw: 0, blocks: ['leaf_1'], points: [[0, 0, 0], to], mode: 'pingpong', speed, turnSpeed: 45, wait: 4, startActive: true } as Any as MapEntity;
  const car = { id: 'mount_0', kind: 'mount', position: [8.4, 0, 0], model, yaw: EAST, faction: null, respawnSeconds: null } as Any as MapEntity;
  const r = loadMap(twoRooms([leaf, mover, car], {}, [-2, 0, -2]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 300));
  const match = new Match(r.map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false } as MatchRules, 3);
  const me = match.addHuman('me')!;
  match.step();
  const I = match as Any;
  const m = I.mounts[0];
  let seq = 0;
  const tick = (forward = 0) => {
    match.queueInputs(me.slot, [{ seq: ++seq, forward, right: 0, yaw: me.yaw, pitch: 0, buttons: 0 }]);
    match.step();
  };
  me.move = { pos: { x: -2, y: 0, z: -2 }, velY: 0, grounded: true };
  void settle;
  const from = { ...m.pos }, hp = m.health;
  let high = 0, fastest = 0;
  for (let t = 0; t < 8 * TICK_RATE; t++) {
    const p = { ...m.pos };
    tick();
    high = Math.max(high, m.pos.y - from.y);
    fastest = Math.max(fastest, Math.hypot(m.pos.x - p.x, m.pos.z - p.z) * TICK_RATE);
  }
  const mid = { ...m.pos };
  // Someone gets in and drives, for one more back and forth of the leaf.
  me.move = { pos: { ...m.pos }, velY: 0, grounded: true };
  const inn = I.enterMount(me);
  let far = 0;
  for (const f of [1, -1, 1, -1]) {
    const a = { ...m.pos };
    for (let t = 0; t < 2 * TICK_RATE; t++) tick(f);
    far = Math.max(far, Math.hypot(m.pos.x - a.x, m.pos.z - a.z));
  }
  return `moved ${Math.hypot(mid.x - from.x, mid.z - from.z).toFixed(2)} m  up ${high.toFixed(2)}  top ${fastest.toFixed(1)} m/s  hp ${(m.health - hp).toFixed(0)}  got in ${inn}  drives ${far.toFixed(1)} m${far < 1 ? '  STUCK' : ''}`;
}

describe('VEHICLE-DOOR: a moving block and a vehicle', () => {
  it('prints the table', () => {
    const out = process.env.DOOR_OUT ?? '/dev/null';
    writeFileSync(out, '');
    for (const model of ['troop_buggy', 'tank', 'hover_bike'])
      for (const how of ['side', 'above', 'along'] as const)
        for (const speed of [1, 3]) {
          let line: string;
          try {
            line = run(model, how, 0, speed);
          } catch (e) {
            line = String((e as Error).message).slice(0, 240);
          }
          appendFileSync(out, `${model.padEnd(12)} gate from the ${how.padEnd(6)} ${speed} m/s  ${line}\n`);
        }
  }, 200_000);
});
