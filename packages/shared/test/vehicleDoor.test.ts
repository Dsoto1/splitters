// VEHICLE-DOOR (AS-B1 part 3, 2026-12-21; GPT review entry, not fixed): a door closes on an empty vehicle (its guard
// counts living actors only) and can strand it. Proto branch only: this test fails on main until a remedy is chosen.
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { EAST, act, twoRooms } from './kit20.ts';
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe('a door closing on an empty vehicle', () => {
  it('an empty troop buggy parked across a doorway is not stranded by the door closing', () => {
    const door = { id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, style: 'portcullis', startOpen: true, locked: false, auto: false } as Any as MapEntity;
    const car = { id: 'mount_0', kind: 'mount', position: [4, 0, 0], model: 'troop_buggy', yaw: EAST, faction: null, respawnSeconds: null } as Any as MapEntity;
    const r = loadMap(twoRooms([door, car], {}, [-2, 0, -2]));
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
    (match.scenario as Any).execute(act('door_close', { target: 'door_1' }), null);
    for (let t = 0; t < 4 * TICK_RATE; t++) tick();
    // Not lifted into the wall.
    expect(m.pos.y).toBeLessThan(0.3);
    // Opened again, someone gets in and drives it back out: it moves.
    (match.scenario as Any).execute(act('door_open', { target: 'door_1' }), null);
    for (let t = 0; t < TICK_RATE; t++) tick();
    me.move = { pos: { ...m.pos }, velY: 0, grounded: true };
    expect(I.enterMount(me)).toBe(true);
    const at = { ...m.pos };
    for (let t = 0; t < 3 * TICK_RATE; t++) tick(-1);
    expect(Math.hypot(m.pos.x - at.x, m.pos.z - at.z)).toBeGreaterThan(2);
    expect(m.pos.y).toBeLessThan(0.3);
  });
});
