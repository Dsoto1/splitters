// The older doors that swing or rise, on every map that has them (DOORS-OLD-STYLES): their bodies move as they are drawn, and whoever goes
// through them gets as far as with the sliding bodies they had; none shuts on somebody in it, and no bot's way changes.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DOOR, PhysicsWorld, Scenario, TICK_RATE, buildMapGeometry, doorHeight, doorMotion, doorWidth, initPhysics, loadMap, propBoxes, type DoorMotionOf, type MapDocument, type MapEntity, type ScenarioActor } from '../src/index.ts';

beforeAll(() => initPhysics());
type Door = Extract<MapEntity, { kind: 'door' }>;
const MOVED = new Set(['oak', 'portcullis', 'vault', 'saloon', 'arched', 'painted']);
const load = (text: string): MapDocument => {
  const r = loadMap(text);
  if (!r.ok) throw new Error(r.issues.map((x) => x.message).join('; '));
  return r.map;
};
const dir = new URL('../../../maps/', import.meta.url);
const maps = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => load(readFileSync(new URL(f, dir), 'utf8'))).filter((m) => m.entities.some((e) => e.kind === 'door' && MOVED.has(e.style ?? '')));

/** The bodies they had: two leaves that slide into the wall. */
const slid: DoorMotionOf = (e) => (MOVED.has(e.style ?? '') ? ([1, -1] as const).map((way) => ({ kind: 'slide', at: (-way * doorWidth(e)) / 2, way, width: doorWidth(e) / 2, height: doorHeight(e), thick: DOOR.thickness, travel: doorWidth(e) / 2, seconds: DOOR.travelSeconds })) : doorMotion(e));

function played(map: MapDocument, motionOf: DoorMotionOf) {
  const me: ScenarioActor = { slot: 0, alive: true, pos: { x: 0, y: -500, z: 0 }, team: 'tide' };
  const physics = new PhysicsWorld([...buildMapGeometry(map), ...propBoxes(map, true)]);
  const tick = { n: 0 };
  const host = { get tick() { return tick.n; }, players: () => [me], actors: () => [me], teamOf: () => 'tide', hurt() {}, blast() {}, endRound() {}, encounter() {}, encounterAlive: () => 0, setPickupEnabled() {}, emit() {} };
  const scenario = new Scenario(map, physics, host as never, motionOf);
  physics.commit();
  const body = physics.createPlayerCollider();
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * TICK_RATE; i++, tick.n++) scenario.step();
  };
  /** A point `along` metres in front of the door (behind it: less than none), on its foot. */
  const at = (e: Door, along: number) => ({ x: e.position[0] + Math.sin(e.yaw) * along, y: e.position[1] + 0.05, z: e.position[2] + Math.cos(e.yaw) * along });
  /** How far somebody gets who walks from 1.2 m off one side straight through, metres past the doorway's middle. */
  const through = (e: Door, side: 1 | -1) => {
    let pos = at(e, side * 1.2);
    for (let i = 0; i < 60; i++) pos = physics.moveCharacter(body, pos, { x: -side * Math.sin(e.yaw) * 0.05, y: -0.02, z: -side * Math.cos(e.yaw) * 0.05 }).feet;
    return -side * ((pos.x - e.position[0]) * Math.sin(e.yaw) + (pos.z - e.position[2]) * Math.cos(e.yaw));
  };
  return { me, scenario, run, at, through };
}

describe('the older doors that swing or rise, on the maps', () => {
  it.each(maps.map((m) => [m.metadata.name, m] as const))('%s', { timeout: 120_000 }, (_name, map) => {
    const doors = map.entities.filter((e): e is Door => e.kind === 'door' && MOVED.has(e.style ?? ''));
    const [now, was] = [played(map, doorMotion), played(map, slid)];
    const opened: string[] = [];
    for (const e of doors) {
      const said = `${e.style} at ${e.position.map((v) => v.toFixed(1)).join(', ')}`;
      const got = [now, was].map((w) => {
        // Nobody near: shut, but for one that starts open.
        w.me.pos = { x: 0, y: -500, z: 0 };
        w.run(3);
        w.run(1);
        const shut = w.scenario.doorOpen(e.id)!;
        const stopped = ([1, -1] as const).map((s) => w.through(e, s) < 0);
        return { w, shut, stopped };
      });
      expect(got[0]!.shut, said).toBe(got[1]!.shut);
      if (!got[0]!.shut) expect(got[0]!.stopped, said).toEqual([true, true]);
      for (const { w } of got) {
        // Somebody comes, it opens; they stop in the doorway, and it stays.
        w.me.pos = w.at(e, 1.2);
        if (!e.auto && w.scenario.doorOpen(e.id)! < 1) w.scenario.use(0, { ...w.at(e, 1.2), y: e.position[1] + 1.2 }, e.yaw + Math.PI, 0);
        // (A locked one waits for the map's logic: here it is told to open.)
        if (e.locked) (w.scenario as unknown as { doors: Map<number, { target: number }> }).doors.get(map.entities.indexOf(e))!.target = 1;
        w.run(1);
        w.me.pos = w.at(e, 0);
        w.run(4);
      }
      expect(now.scenario.doorOpen(e.id), said).toBe(was.scenario.doorOpen(e.id));
      if (e.auto && !e.locked) expect(now.scenario.doorOpen(e.id), said).toBe(1);
      if (now.scenario.doorOpen(e.id) === 1) opened.push(e.id);
      if (now.scenario.doorOpen(e.id) === 1)
        for (const s of [1, -1] as const) expect(now.through(e, s), `${said}, from side ${s}`).toBeCloseTo(was.through(e, s), 1);
    }
    expect(opened).toEqual(doors.map((e) => e.id));
  });
});
