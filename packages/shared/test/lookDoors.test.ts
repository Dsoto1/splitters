// Doors the maps' rules run, given another look (owner, 2026-12-30: the modular doors throughout): Hollowmere Manor's eight, Dead Reel's three and
// Grand Marquee's six swing where sliding steel stood. Asked here of each: the rules shut, lock and open it as they did the steel one;
// shut, it stops a player and a shot; open, it lets one through from either side; and its leaves trap nobody they swing at.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, blockBoxes, doorLeaves, initPhysics, loadMap, localToWorld, oboxLocal, propBoxes, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

type Any = any;
type Door = Extract<MapEntity, { kind: 'door' }>;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Event = [event: string, target: string];
const MAPS: [map: string, style: string, doors: string[], rules: Event[]][] = [
  ['hollowmere_manor', 'entrance', ['door_hall_s', 'door_hall_w', 'door_hall_e', 'door_hall_nw', 'door_hall_ne', 'door_secret', 'door_crypt_w', 'door_crypt_e'], [['button_pressed', 'btn_hall'], ['button_pressed', 'btn_secret_lib'], ['button_pressed', 'btn_secret_pas'], ['button_pressed', 'btn_crypt']]],
  ['dead_reel', 'gym', ['door_lobby', 'door_hall', 'door_booth'], [['encounter_cleared', 'enc_court_w'], ['encounter_cleared', 'enc_foyer'], ['timer_done', 'timer_power']]],
  ['grand_marquee', 'gym', ['door_stalls_west', 'door_aisle_west', 'door_pit_west', 'door_stalls_east', 'door_aisle_east', 'door_pit_east'], [['button_pressed', 'btn_film']]],
];
const load = (map: string): MapDocument => {
  const r = loadMap(readFileSync(new URL(`../../../maps/${map}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
};
/** The map with none of its own robots about (one of them stands in a door now and then), and, asked for, none of its rules. */
const quiet = (map: MapDocument, rules = false): MapDocument => ({ ...map, entities: map.entities.map((e) => (e.kind === 'encounter' ? { ...e, startActive: false } : e)), logic: rules ? map.logic : { ...map.logic, rules: [] } });
/** A match of one person who comes to no harm. */
const start = (map: MapDocument) => {
  const m = new Match(map, { ...DEFAULT_RULES['core.deathmatch']!, scoreLimit: 0, timeLimitSeconds: 0 }, 1) as Any;
  const me = m.addHuman('p');
  m.step();
  let seq = 0;
  const tick = (yaw: number | null = null) => {
    m.queueInputs(me.slot, [{ seq: ++seq, forward: yaw === null ? 0 : 1, right: 0, yaw: yaw ?? 0, pitch: 0, buttons: 0 }]);
    me.health = 100;
    m.step();
  };
  const put = (p: Vec3) => (me.move = { ...me.move, pos: { ...p }, velY: 0, grounded: true });
  return { m, sc: m.scenario, me, tick, put };
};
const found = (map: MapDocument, id: string) => {
  const i = map.entities.findIndex((e) => e.id === id);
  const e = map.entities[i] as Door;
  const [n, a] = [[Math.sin(e.yaw), Math.cos(e.yaw)], [Math.cos(e.yaw), -Math.sin(e.yaw)]] as const;
  /** `out` m to the door's front, `along` m to its side. */
  const at = (out: number, along = 0, up = 0.05): Vec3 => ({ x: e.position[0] + n[0]! * out + a[0]! * along, y: e.position[1] + up, z: e.position[2] + n[1]! * out + a[1]! * along });
  const local = (p: Vec3) => (p.x - e.position[0]) * n[0]! + (p.z - e.position[2]) * n[1]!;
  return { i, e, at, local, yaw: (way: 1 | -1) => Math.atan2(n[0]! * way, n[1]! * way) };
};

describe.each(MAPS)('%s: the doors its rules run, as %s doors', (name, style, ids, rules) => {
  it('they are all of that look, and nothing else of them is new', () => {
    const map = load(name);
    for (const id of ids) expect(found(map, id).e, id).toMatchObject({ style, auto: true, locked: name === 'dead_reel' || id === 'door_secret', startOpen: false });
  });

  it('open, to every side they open to, their leaves stand in nothing of the room', () => {
    const map = load(name);
    const solid = [...propBoxes(map, true), ...blockBoxes(map, true)] as Any[];
    for (const id of ids) {
      const { e } = found(map, id);
      const into = e.parts?.into;
      for (const side of into === 'front' || into === 'back' ? [into] : (['front', 'back'] as const))
        for (const leaf of doorLeaves({ ...e, parts: { ...e.parts, into: side } }, 1)) for (let k = -1; k <= 1; k += 0.05) for (const up of [0.1, 0.4, 0.8, 1.2, 1.6, 2, 2.5]) {
          const p = localToWorld({ x: leaf.center.x, y: 0, z: leaf.center.z }, leaf.yaw, leaf.half.x * k, 0, 0);
          const y = e.position[1] + up;
          const hit = solid.find((b) => p.x > b.min[0] && p.x < b.max[0] && y > b.min[1] && y < b.max[1] && p.z > b.min[2] && p.z < b.max[2]);
          expect(hit?.sourceId, `${id}, opened to its ${side}`).toBeUndefined();
        }
    }
  });

  it('every rule shuts, locks, unlocks and opens them, second by second, as it did sliding steel', () => {
    const run = (steel: boolean) => {
      const map = quiet(load(name), true);
      if (steel) for (const e of map.entities) if (e.kind === 'door' && ids.includes(e.id)) (delete e.style, delete e.parts);
      const { sc, tick, m } = start(map);
      const doors = ids.map((id) => sc.doors.get(found(map, id).i));
      const says: string[] = [];
      for (const [event, target] of rules) {
        sc.fire(event, target, null);
        for (let t = 0; t <= 24 * TICK_RATE; t++) {
          if (t % TICK_RATE === 0) says.push(`${target} ${t / TICK_RATE}: ${doors.map((d: Any) => `${d.locked ? 'L' : '-'}${d.target}${d.open >= 0.99 ? 'o' : d.open <= 0.01 ? 's' : '~'}`).join(' ')}`);
          tick();
        }
      }
      m.destroy();
      return says;
    };
    const now = run(false);
    expect(now).toEqual(run(true));
    // (Each door did something.)
    ids.forEach((id, k) => expect(new Set(now.map((s) => s.split(': ')[1]!.split(' ')[k])).size, id).toBeGreaterThan(1));
  }, 90_000);

  it('shut and locked, nobody walks through and no shot goes through; open, one walks through from either side', () => {
    const map = quiet(load(name));
    const { sc, tick, put, me, m } = start(map);
    for (const id of ids) {
      const { i, at, local, yaw } = found(map, id);
      const d = sc.doors.get(i);
      for (const way of [1, -1] as const) {
        d.locked = true;
        d.target = 0;
        put(at(-9 * way));
        for (let t = 0; t < 3 * TICK_RATE && d.open > 0; t++) (put({ x: 0, y: 60, z: 0 }), tick());
        expect(d.open, id).toBe(0);
        put(at(-1.6 * way));
        for (let t = 0; t < 1.5 * TICK_RATE; t++) tick(yaw(way));
        expect(local(me.move.pos) * way, `${id}: walked at it, ${way}`).toBeLessThan(0);
        for (const up of [0.3, 1.2, 2, 2.7]) for (const along of [-1.3, -0.8, -0.05, 0.05, 0.8, 1.3]) {
          const from = at(-0.6 * way, along, up);
          const to = at(0.6 * way, along, up);
          expect(m.physics.raycastWorld(from, { x: (to.x - from.x) / 1.2, y: 0, z: (to.z - from.z) / 1.2 }, 1.2), `${id}: a shot ${up} m up, ${along} m along`).not.toBeNull();
        }
        d.locked = false;
        for (let t = 0; t < 3 * TICK_RATE && local(me.move.pos) * way < 1.05; t++) tick(yaw(way));
        expect(local(me.move.pos) * way, `${id}: walked through it, ${way}`).toBeGreaterThan(1);
      }
    }
    m.destroy();
  });

  it('somebody standing where the leaves swing, as a rule opens or shuts it, is in no leaf afterwards and walks away', () => {
    const map = quiet(load(name));
    const { sc, tick, put, me, m } = start(map);
    for (const id of ids) {
      const { i, e, at, yaw } = found(map, id);
      const d = sc.doors.get(i);
      for (const target of [1, 0]) for (const out of [-1.1, -0.7, 0.7, 1.1]) for (const along of [-1, -0.5, 0.5, 1]) {
        const says = `${id}: ${target ? 'opened' : 'shut'} on somebody ${out} m before it, ${along} m along`;
        d.locked = true;
        d.target = 1 - target;
        d.open = 1 - target;
        put({ x: 0, y: 60, z: 0 });
        tick();
        put(at(out, along));
        for (let t = 0; t < 5; t++) tick();
        sc.setDoor(d, target, null);
        for (let t = 0; t < 2 * TICK_RATE; t++) tick();
        const p = me.move.pos;
        const leaves = (d.side < 0 ? doorLeaves({ ...e, parts: { ...e.parts, into: 'back' } } as Door, d.open) : doorLeaves(e, d.open)) as Any[];
        for (const b of leaves) {
          const [x, z] = oboxLocal(b, p.x, p.z);
          expect(Math.hypot(Math.max(0, Math.abs(x) - b.half.x), Math.max(0, Math.abs(z) - b.half.z)), says).toBeGreaterThan(0.2);
        }
        expect(Math.abs(p.y - e.position[1]), says).toBeLessThan(1.3);
        // (Which way is free is the room's affair: a barrier stands before the lobby's doors.)
        const stood = { ...p };
        const ways = [0, 1, 2, 3].map((k) => {
          put(stood);
          for (let t = 0; t < 0.8 * TICK_RATE; t++) tick(yaw(1) + (k * Math.PI) / 2);
          return Math.hypot(me.move.pos.x - stood.x, me.move.pos.z - stood.z);
        });
        expect(Math.max(...ways), says).toBeGreaterThan(1.5);
      }
    }
    m.destroy();
  });
});
