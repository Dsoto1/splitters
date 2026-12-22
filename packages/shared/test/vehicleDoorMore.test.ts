// PROTOTYPE (VEHICLE-DOOR), GPT's follow-up of 22 December: tanks and the other ground vehicles, a nose just in the
// doorway, and people standing where the vehicle would be set out. Prints a table (DOOR_OUT=<file>); asserts nothing.
import { appendFileSync, writeFileSync } from 'node:fs';
import { beforeAll, describe, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { EAST, act, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Case {
  name: string;
  model: string;
  off?: number;
  /** Someone stands this far past the doorway's middle, along +x, `side` metres off the vehicle's line. */
  person?: { at: number; side?: number };
  gotOut?: number;
}

function run(mode: string, c: Case) {
  (globalThis as Any).__VDOOR = mode;
  const door = { id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, style: 'portcullis', startOpen: true, locked: false, auto: false } as Any as MapEntity;
  const car = { id: 'mount_0', kind: 'mount', position: [4 + (c.off ?? 0), 0, 0], model: c.model, yaw: EAST, faction: null, respawnSeconds: null } as Any as MapEntity;
  const r = loadMap(twoRooms([door, car], {}, [-2, 0, -2]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const match = new Match(r.map, { ...DEFAULT_RULES['core.tdm'], teamSizes: [1, 1], scoreLimit: 0, timeLimitSeconds: 0, fillBots: false } as MatchRules, 3);
  const me = match.addHuman('me')!;
  const other = c.person ? match.addHuman('other')! : null;
  match.step();
  const I = match as Any;
  const m = I.mounts[0];
  const stand = (x: any, X: number, Z: number) => (x.move = { pos: { x: X, y: 0, z: Z }, velY: 0, grounded: true });
  let seq = 0;
  const tick = (forward = 0) => {
    ++seq;
    match.queueInputs(me.slot, [{ seq, forward, right: 0, yaw: me.yaw, pitch: 0, buttons: 0 }]);
    if (other) match.queueInputs(other.slot, [{ seq, forward: 0, right: 0, yaw: other.yaw, pitch: 0, buttons: 0 }]);
    match.step();
  };
  stand(me, -2, -2);
  if (other) stand(other, 11, 2.5); // out of the way until the door is told to close
  if (c.gotOut !== undefined) {
    stand(me, m.pos.x, m.pos.z);
    I.enterMount(me);
    for (let t = 0; t < TICK_RATE; t++) tick();
    I.leaveMount(me);
    stand(me, -2, -2);
    for (let t = 0; t < c.gotOut; t++) tick();
  } else for (let t = 0; t < TICK_RATE; t++) tick();
  if (other && c.person) stand(other, 4 + c.person.at, c.person.side ?? 0);
  const from = { ...m.pos };
  const p0 = other ? { ...other.move.pos, hp: other.health } : null;
  (match.scenario as Any).execute(act('door_close', { target: 'door_1' }), null);
  let shut: number | null = null;
  let high = m.pos.y;
  let fastest = 0;
  for (let t = 0; t < 8 * TICK_RATE; t++) {
    const p = { ...m.pos };
    tick();
    high = Math.max(high, m.pos.y);
    fastest = Math.max(fastest, Math.hypot(m.pos.x - p.x, m.pos.z - p.z) * TICK_RATE);
    if (shut === null && [...(match.scenario as Any).doors.values()][0].open === 0) shut = (t + 1) / TICK_RATE;
  }
  const mid = { ...m.pos };
  const p1 = other ? { ...other.move.pos, hp: other.health, alive: other.alive } : null;
  let walks = '';
  if (other) {
    const inside = Math.abs(other.move.pos.x - m.pos.x) < m.def.half[2] && Math.abs(other.move.pos.z - m.pos.z) < m.def.half[0];
    const a = { ...other.move.pos };
    const got: string[] = [];
    for (const yaw of [0, EAST, Math.PI, -EAST]) {
      stand(other, a.x, a.z);
      other.move.pos.y = a.y;
      for (let t = 0; t < TICK_RATE; t++) {
        ++seq;
        match.queueInputs(me.slot, [{ seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: 0 }]);
        match.queueInputs(other.slot, [{ seq, forward: 1, right: 0, yaw, pitch: 0, buttons: 0 }]);
        match.step();
      }
      got.push(`${Math.hypot(other.move.pos.x - a.x, other.move.pos.z - a.z).toFixed(1)}${other.move.pos.y > a.y + 0.3 ? `^${(other.move.pos.y - a.y).toFixed(1)}` : ''}`);
    }
    walks = `${inside ? '  INSIDE its hull' : ''}  walks out (4 ways, 1 s): ${got.join(' ')} m`;
  }
  // Its hull and the person's: do they overlap (squeezed) at the end?
  (match.scenario as Any).execute(act('door_open', { target: 'door_1' }), null);
  if (other) stand(other, 11, 2.5);
  for (let t = 0; t < TICK_RATE; t++) tick();
  stand(me, m.pos.x, m.pos.z);
  I.enterMount(me);
  const far = (f: number) => {
    const a = { ...m.pos };
    for (let t = 0; t < 3 * TICK_RATE; t++) tick(f);
    return Math.hypot(m.pos.x - a.x, m.pos.z - a.z);
  };
  const drive = Math.max(far(-1), far(1));
  const person = p0 && p1 ? `  person moved ${Math.hypot(p1.x - p0.x, p1.z - p0.z).toFixed(2)} m, up ${(p1.y - p0.y).toFixed(2)}, hp ${(p1.hp - p0.hp).toFixed(0)}${p1.alive ? '' : ' DEAD'}` : '';
  return `shut ${(shut === null ? 'waits' : `${shut.toFixed(2)} s`).padEnd(7)} along ${(mid.x - from.x).toFixed(2).padStart(6)}  side ${Math.abs(mid.z - from.z).toFixed(2)}  up ${(high - from.y).toFixed(2)}  top ${fastest.toFixed(1).padStart(4)} m/s  drives ${drive.toFixed(1).padStart(5)} m${drive < 1 ? '  STUCK' : ''}${person}${walks}`;
}

const L: Record<string, number> = { tank: 3.06, troop_truck: 2.8, armored_rover: 2.65, gun_jeep: 2.2, supply_buggy: 2.2, speeder: 2.1, snow_sled: 1.5, hauler: 3.4, troop_buggy: 2.28 };
const CASES: Case[] = [
  ...(process.env.DOOR_PEOPLE ? [] : ['tank', 'troop_truck', 'supply_buggy', 'speeder', 'snow_sled', 'hauler']).flatMap((model) => [
    { name: `${model}, asleep, middle`, model },
    { name: `${model}, driver out 0.2 s ago`, model, gotOut: 12 },
    { name: `${model}, nose just in`, model, off: -(L[model]! - 0.3) },
  ]),
  // The troop buggy 0.3 m past the middle leaves on the far side (+x); its front is then 2.58 m past the doorway.
  { name: 'buggy; someone 1 m before its nose', model: 'troop_buggy', off: 0.3, person: { at: 3.9 } },
  { name: 'buggy; someone 1 m off, half a body aside', model: 'troop_buggy', off: 0.3, person: { at: 3.9, side: 0.9 } },
  { name: 'buggy; someone against the end wall', model: 'troop_buggy', off: 0.3, person: { at: 7.3 } },
  { name: 'tank; someone 1 m before its nose', model: 'tank', off: 0.3, person: { at: 4.7 } },
  { name: 'tank; someone against the end wall', model: 'tank', off: 0.3, person: { at: 7.3 } },
];

describe('VEHICLE-DOOR, more vehicles and people in the way', () => {
  it('prints the table', () => {
    const out = process.env.DOOR_OUT ?? '/dev/null';
    writeFileSync(out, '');
    for (const c of CASES)
      for (const mode of ['none', 'hold', 'exit']) {
        let line: string;
        try {
          line = run(mode, c);
        } catch (e) {
          line = String((e as Error).message).slice(0, 200);
        }
        appendFileSync(out, `${c.name.padEnd(42)} ${mode.padEnd(5)} ${line}\n`);
      }
  }, 240_000);
});
