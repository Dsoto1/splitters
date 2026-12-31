// What bots ask of a map's doors each tick, without going through them all.
// A bot asks only for the doors by hand near it (Scenario.handDoors: squares of the map), and gets the same answers as from the whole list.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PLAYER, initPhysics, loadMap, type MapEntity, type Vec3 } from '../src/index.ts';
import { seededRandom } from '../src/map/catalog.ts';
import { HAND_AHEAD } from '../src/bots/brain.ts';
import { HAND_DOOR_NEAR, teamAllows } from '../src/sim/scenario.ts';
import { DOOR, doorway, oboxAabb, orientedAabb } from '../src/sim/scenarioDefs.ts';
import { makeMap } from './helpers.ts';
import { act, bareScenario, rule } from './kit20.ts';

type Any = any;
beforeAll(() => initPhysics());

/** A door's own plane, worked out anew. */
const planeOf = (e: Any) => orientedAabb({ ...doorway(e), half: { ...doorway(e).half, z: DOOR.thickness } });

/** What the bots got before: every shut door by hand `team` may open, by going through them all; then the brain's own "near" (handDoorAhead). */
const near = (list: Any[] | undefined, me: Vec3) => (list ?? []).filter((d) => Math.hypot(d.at.x - me.x, d.at.z - me.z) < HAND_AHEAD + 2 && Math.abs(d.at.y - PLAYER.eyeHeight - me.y) < 2);
const whole = (s: Any, team: string | null) => [...s.byHand].map((i) => s.doors.get(i)).filter((d: Any) => d.target !== 1 && !d.locked && (!d.e.team || d.e.team === team)).map((d: Any) => ({ door: planeOf(d.e), at: { x: d.e.position[0], y: d.e.position[1] + Math.min(PLAYER.eyeHeight, 1.5), z: d.e.position[2] } }));
const told = (list: Any[]) => list.map(({ door, at }) => ({ door, at }));

function compare(s: Any, spots: Vec3[]): number {
  let met = 0;
  for (const pos of spots) for (const team of ['ember', 'tide', null]) {
    const want = near(whole(s, team), pos);
    expect(told(near(s.handDoors(team, pos), pos)), `${team} at ${JSON.stringify(pos)}`).toEqual(want);
    met += want.length;
  }
  return met;
}

describe('the doors by hand near a bot', () => {
  it('are told as far off as it looks for one', () => {
    expect(HAND_DOOR_NEAR).toBeGreaterThanOrEqual(HAND_AHEAD + 2);
  });

  it('are the ones the whole list gives, in the same order: shut, open, locked, a team’s, a rule’s, on every side of a square’s edge', () => {
    const random = seededRandom('hand doors');
    const doors = Array.from({ length: 120 }, (_, i) => ({
      id: `door_${i}`, kind: 'door', position: [Math.round(random() * 160 - 80) / 2, [0, 0, 4, -4][i % 4], Math.round(random() * 160 - 80) / 2], yaw: (i % 5) * 0.7, startOpen: i % 7 === 0, locked: i % 11 === 0, auto: i % 13 === 0, style: 'oak',
      ...(i % 6 === 0 ? { team: i % 12 ? 'ember' : 'tide' } : {}),
    })) as unknown as MapEntity[];
    const ground = makeMap([{ id: 'room_a', tile: 'core.room', x: 20, y: 20, z: 0, rotation: 0 }], [[160, 0, 160]]);
    const s = bareScenario({ ...ground, entities: [...ground.entities, ...doors], logic: { variables: [], timers: [], objectives: [], rules: [rule({ when: { event: 'button_pressed', target: null } as Any, do: [act('door_open', { target: 'door_1' })] })] } } as Any, []).scenario as Any;
    const spots: Vec3[] = Array.from({ length: 1500 }, () => ({ x: random() * 90 - 45, y: [0, 4, -4][Math.floor(random() * 3)]!, z: random() * 90 - 45 }));
    for (const e of [-8, 0, 8]) for (const d of [-1e-9, 0, 1e-9]) for (let z = -40; z <= 40; z += 2) spots.push({ x: e + d, y: 0, z }, { x: z, y: 0, z: e + d });
    expect(compare(s, spots)).toBeGreaterThan(500);
    // Told of a change at once: opened, shut, locked and unlocked in the match.
    for (const d of s.doors.values()) if (d.i % 3 === 0) d.target = 1 - d.target;
    for (const d of s.doors.values()) if (d.i % 5 === 0) d.locked = !d.locked;
    expect(compare(s, spots)).toBeGreaterThan(500);
  });

  it('what stops a side is what it was, and worked out once: doors locked, a side’s and the logic’s, walls and panes, as they break and are unlocked', () => {
    const kinds = [{}, { locked: true }, { team: 'ember' }, { team: 'tide', startOpen: true }, { auto: true }, { auto: true, locked: true }];
    const doors = Array.from({ length: 24 }, (_, i) => ({ id: `door_${i}`, kind: 'door', position: [i * 6, 0, 0], yaw: (i % 4) * 0.4, startOpen: false, locked: false, auto: false, style: 'oak', ...kinds[i % kinds.length] })) as unknown as MapEntity[];
    const walls = ['wall', 'boards', 'glass', 'crate'].map((model, i) => ({ id: `thing_${i}`, kind: 'destructible', model, position: [i * 6, 0, 20], yaw: i * 0.5 })) as unknown as MapEntity[];
    const ground = makeMap([{ id: 'room_a', tile: 'core.room', x: 20, y: 20, z: 0, rotation: 0, edges: { '0,0,0:E': 'window' } }], [[160, 0, 160]] as Any);
    const s = bareScenario({ ...ground, entities: [...ground.entities, ...doors, ...walls], logic: { variables: [], timers: [], objectives: [], rules: [rule({ when: { event: 'button_pressed', target: null } as Any, do: [act('door_lock', { target: 'door_0' }), act('door_open', { target: 'door_6' })] })] } } as Any, []).scenario as Any;
    const was = (team: string | null) => [
      ...[...s.doors.values()].filter((d: Any) => d.open < 0.9 && (d.locked || !(d.e.auto || s.byHand.has(d.i)) || !teamAllows(d.e.team, team))).map((d: Any) => planeOf(d.e)),
      ...[...s.destructibles.values()].filter((d: Any) => d.alive && d.b.blocksPaths).map((d: Any) => oboxAabb(d.b.box)),
    ];
    const same = () => { for (const team of ['ember', 'tide', null]) expect(s.blockers(team), String(team)).toEqual(was(team)); };
    same();
    expect(s.blockers('tide').length).toBeGreaterThan(12);
    s.blockers('tide').forEach((b: Any, i: number) => expect(b).toBe(s.blockers('tide')[i]));
    // The rule's lock, a wall broken, a window shattered, a door opened: told at once.
    s.doors.get(s.map.entities.findIndex((e: Any) => e.id === 'door_0')).locked = true;
    for (const d of s.destructibles.values()) if (d.i % 2) d.alive = false;
    for (const d of s.doors.values()) if (d.i % 3 === 0) d.open = d.target = 1;
    same();
  });

  it('doors by hand at rest ask for nobody: a tick looks for people only while one moves or one that opens itself is there', () => {
    const at = (auto: boolean) => {
      const ground = makeMap([{ id: 'room_a', tile: 'core.room', x: 20, y: 20, z: 0, rotation: 0 }], [[160, 0, 160]]);
      const door = { id: 'door_1', kind: 'door', position: [0, 0, 0], yaw: 0, startOpen: false, locked: false, auto, style: 'oak' } as unknown as MapEntity;
      const s = bareScenario({ ...ground, entities: [...ground.entities, door] } as Any, []).scenario as Any;
      let asked = 0;
      const actors = s.host.actors;
      s.host = Object.create(s.host, { actors: { value: () => (asked++, actors()) } });
      const step = (n: number) => { asked = 0; for (let t = 0; t < n; t++) s.stepDoors(t); return asked; };
      return { s, step };
    };
    const hand = at(false);
    expect(hand.step(30)).toBe(0);
    hand.s.setDoor([...hand.s.doors.values()][0], 1, null);
    expect(hand.step(5)).toBe(5);
    hand.step(60);
    expect(hand.s.doorOpen('door_1')).toBe(1);
    expect(hand.step(30)).toBe(0);
    expect(at(true).step(30)).toBe(30);
  });

  it("St. Jasper's: a bot is told of a few of its doors, not of all", () => {
    const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(JSON.stringify(r.issues).slice(0, 400));
    const s = bareScenario(r.map, []).scenario as Any;
    const all = whole(s, null);
    expect(all.length).toBeGreaterThan(30);
    const spots = all.flatMap((d: Any) => [[0, 0], [3, 1], [-4.9, 0], [0, 6]].map(([x, z]) => ({ x: d.at.x + x!, y: d.at.y - PLAYER.eyeHeight, z: d.at.z + z! })));
    expect(compare(s, spots)).toBeGreaterThan(all.length * 3);
    expect(Math.max(...spots.map((p: Vec3) => s.handDoors(null, p)?.length ?? 0))).toBeLessThan(all.length / 3);
  });
});
