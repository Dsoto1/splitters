// PROTOTYPE (VEHICLE-DOOR, lane A's review of the door guard): today's door, a door that waits, and a door that sets the
// vehicle out on its nearer side, over the same cases. Prints a table; asserts nothing.
import { beforeAll, describe, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { EAST, act, block, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Case {
  name: string;
  model: string;
  /** Metres past the doorway's middle, along +x. */
  off?: number;
  yaw?: number;
  walls?: ('near' | 'far')[];
  crew?: boolean;
  /** Ticks it has stood there before the door is told to close (default a second: settled and asleep). */
  wait?: number;
  /** A driver was in it and got out this many ticks before. */
  gotOut?: number;
  /** Someone gets in while the door is shut, before it opens again. */
  enterShut?: boolean;
}

function run(mode: string, c: Case) {
  (globalThis as Any).__VDOOR = mode;
  const door = { id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, style: 'portcullis', startOpen: true, locked: false, auto: false } as Any as MapEntity;
  const car = { id: 'mount_0', kind: 'mount', position: [4 + (c.off ?? 0), 0, 0], model: c.model, yaw: c.yaw ?? EAST, faction: null, respawnSeconds: null } as Any as MapEntity;
  // A solid block right against the doorway's far or near side (the vehicle can't get out there).
  const walls = (c.walls ?? []).map((w, i) => block(`wall_${i}`, [w === 'far' ? 4 + 3.4 : 4 - 3.4, 0, 0], { size: [0.6, 3, 3] }));
  const r = loadMap(twoRooms([door, car, ...(walls as Any)], {}, [-2, 0, -2]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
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
  if (c.gotOut !== undefined) {
    // Driven in and left: in the seat for a second, rolling a little, then out beside it and away from the doorway.
    me.move = { pos: { ...m.pos }, velY: 0, grounded: true };
    I.enterMount(me);
    for (let t = 0; t < TICK_RATE; t++) tick();
    I.leaveMount(me);
    me.move = { pos: { x: -2, y: 0, z: -2 }, velY: 0, grounded: true };
    for (let t = 0; t < c.gotOut; t++) tick();
  } else for (let t = 0; t < (c.wait ?? TICK_RATE); t++) tick();
  if (c.crew) {
    me.move = { pos: { ...m.pos }, velY: 0, grounded: true };
    I.enterMount(me);
    tick();
  }
  const from = { ...m.pos };
  const hp = m.health;
  (match.scenario as Any).execute(act('door_close', { target: 'door_1' }), null);
  let shut: number | null = null;
  let high = m.pos.y;
  let fastest = 0;
  for (let t = 0; t < 6 * TICK_RATE; t++) {
    const p = { ...m.pos };
    tick();
    high = Math.max(high, m.pos.y);
    fastest = Math.max(fastest, Math.hypot(m.pos.x - p.x, m.pos.z - p.z) * TICK_RATE);
    if (shut === null && [...(match.scenario as Any).doors.values()][0].open === 0) shut = (t + 1) / TICK_RATE;
  }
  const at = { ...m.pos };
  if (c.enterShut) {
    me.move = { pos: { ...m.pos }, velY: 0, grounded: true };
    I.enterMount(me);
    for (let t = 0; t < TICK_RATE; t++) {
      tick();
      high = Math.max(high, m.pos.y);
    }
  }
  const mid = { ...m.pos };
  // Opened again; someone drives it 3 s back, then 3 s forward: how far it gets.
  (match.scenario as Any).execute(act('door_open', { target: 'door_1' }), null);
  for (let t = 0; t < TICK_RATE; t++) tick();
  if (!c.crew && !c.enterShut) {
    me.move = { pos: { ...m.pos }, velY: 0, grounded: true };
    I.enterMount(me);
  }
  const far = (f: number) => {
    const a = { ...m.pos };
    for (let t = 0; t < 3 * TICK_RATE; t++) tick(f);
    return Math.hypot(m.pos.x - a.x, m.pos.z - a.z);
  };
  const drive = Math.max(far(-1), far(1));
  void at;
  const moved = { along: mid.x - from.x, side: Math.abs(mid.z - from.z), up: high - from.y };
  return { shut: shut === null ? 'waits' : `${shut.toFixed(2)} s`, along: moved.along.toFixed(2), side: moved.side.toFixed(2), up: moved.up.toFixed(2), top: fastest.toFixed(1), drive: drive.toFixed(1), hp: (m.health - hp).toFixed(0), stuck: drive < 1 };
}

const CASES: Case[] = [
  { name: 'buggy, asleep', model: 'troop_buggy' },
  { name: 'buggy, just stopped', model: 'troop_buggy', wait: 0 },
  { name: 'buggy, driver out 0.2 s ago', model: 'troop_buggy', gotOut: 12 },
  { name: 'buggy, asleep, entered while shut', model: 'troop_buggy', enterShut: true },
  { name: 'buggy, just stopped, 1.2 m past', model: 'troop_buggy', off: 1.2, wait: 0 },
  { name: 'buggy, just stopped, 1.2 m short', model: 'troop_buggy', off: -1.2, wait: 0 },
  { name: 'buggy, just stopped, turned 25 deg', model: 'troop_buggy', yaw: EAST + 0.44, wait: 0 },
  { name: 'buggy, just stopped, far blocked', model: 'troop_buggy', off: 0.3, walls: ['far'], wait: 0 },
  { name: 'buggy, just stopped, both blocked', model: 'troop_buggy', walls: ['far', 'near'], wait: 0 },
  { name: 'buggy, driver aboard, middle', model: 'troop_buggy', crew: true },
  { name: 'buggy, driver aboard, 1.6 m past', model: 'troop_buggy', off: 1.6, crew: true },
  { name: 'gun jeep, just stopped', model: 'gun_jeep', wait: 0 },
  { name: 'gun jeep, driver out 0.2 s ago', model: 'gun_jeep', gotOut: 12 },
  { name: 'armored rover, driver out 0.2 s ago', model: 'armored_rover', gotOut: 12 },
  { name: 'hover bike, driver out 0.2 s ago', model: 'hover_bike', gotOut: 12 },
];

describe('a door closing on a vehicle: three guards', () => {
  it('prints the table', () => {
    const rows: string[] = [];
    for (const c of CASES)
      for (const mode of ['none', 'hold', 'exit']) {
        try {
          const r = run(mode, c);
          rows.push(`${c.name.padEnd(36)} ${mode.padEnd(5)} shut ${String(r.shut).padEnd(7)} along ${r.along.padStart(6)}  side ${r.side}  up ${r.up}  top ${r.top.padStart(4)} m/s  drives ${r.drive.padStart(5)} m  hp ${r.hp}${r.stuck ? '  STUCK' : ''}`);
        } catch (e) {
          rows.push(`${c.name.padEnd(36)} ${mode.padEnd(5)} ${String((e as Error).message).slice(0, 160)}`);
        }
      }
    console.log('\n' + rows.join('\n'));
  }, 240_000);
});
