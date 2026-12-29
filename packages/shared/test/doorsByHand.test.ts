// Doors by hand (MODULAR-DOORS; `auto: false`): one press leaves the door as set, a doorway somebody stands in is not
// shut on them, and what a player would use is found among a map's buttons and doors alone, the same as among all its things.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON, DOOR_USE_REACH, PLAYER, TICK_RATE, distance, initPhysics, loadMap, pickUsable, viewDirection, type MapDocument, type MapEntity, type ScenarioActor } from '../src/index.ts';
import { initNavigation } from '../src/match.ts';
import { EAST, bareScenario, twoRooms } from './kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const door = (extra: Partial<Extract<MapEntity, { kind: 'door' }>> = {}): MapEntity => ({ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen: false, locked: false, auto: false, ...extra });
const at = (x: number, z = 0) => ({ x, y: 0, z });

describe('a door by hand', () => {
  const setup = (others: ScenarioActor[] = []) => {
    const me: ScenarioActor = { slot: 0, alive: true, pos: at(2), team: 'tide' };
    const { scenario, events, tick } = bareScenario(twoRooms([door()]), [me, ...others]);
    const run = (seconds: number) => {
      for (let i = 0; i < seconds * TICK_RATE; i++, tick.n++) scenario.step();
      return scenario.doorOpen('door_1');
    };
    const press = () => scenario.use(0, { x: 2, y: PLAYER.eyeHeight, z: 0 }, EAST, 0);
    return { me, events, run, press };
  };

  it('nobody near opens it; one press opens it, and it stays open with everybody gone; one more shuts it, and it stays shut', () => {
    const { me, run, press } = setup();
    expect(run(2)).toBe(0);
    press();
    expect(run(1)).toBe(1);
    me.pos = at(-30);
    expect(run(20)).toBe(1);
    me.pos = at(2);
    press();
    expect(run(1)).toBe(0);
    expect(run(20)).toBe(0);
  });

  it.each([['another player', 'tide'], ['somebody of the other side, or an NPC', 'embers']])('%s in the doorway: it waits, and shuts once they are out', (_who, team) => {
    const other: ScenarioActor = { slot: 1, alive: true, pos: at(-10), team };
    const { run, press } = setup([other]);
    press();
    expect(run(1)).toBe(1);
    for (const x of [3.1, 4, 4.9]) {
      other.pos = at(x, 0.8);
      press();
      expect(run(5), `standing at ${x}`).toBe(1);
      other.pos = at(-10);
      expect(run(1)).toBe(0);
      press();
      expect(run(1)).toBe(1);
    }
  });

  it('somebody who steps in while it shuts stops it where it is', () => {
    const other: ScenarioActor = { slot: 1, alive: true, pos: at(-10), team: 'tide' };
    const { run, press } = setup([other]);
    press();
    run(1);
    press();
    const half = run(0.3)!;
    expect(half).toBeGreaterThan(0.2);
    expect(half).toBeLessThan(0.8);
    other.pos = at(4);
    expect(run(5)).toBe(half);
    other.pos = at(-10);
    expect(run(1)).toBe(0);
  });
});

/** pickUsable as it was: every thing on the map asked, each time. */
function among(map: MapDocument, eye: { x: number; y: number; z: number }, yaw: number, pitch: number, candidate: (i: number) => boolean): number | null {
  const look = viewDirection(yaw, pitch);
  let best: number | null = null;
  let bestD = Infinity;
  map.entities.forEach((e, i) => {
    if ((e.kind !== 'button' && e.kind !== 'door') || !candidate(i)) return;
    const target = { x: e.position[0], y: e.position[1] + (e.kind === 'button' ? BUTTON.height : Math.min(PLAYER.eyeHeight, 1.5)), z: e.position[2] };
    const d = distance(eye, target);
    if (d > (e.kind === 'button' ? BUTTON.reach : DOOR_USE_REACH) || d >= bestD) return;
    const facing = ((target.x - eye.x) * look.x + (target.y - eye.y) * look.y + (target.z - eye.z) * look.z) / (d || 1);
    if (d > 0.5 && facing < BUTTON.facingCos) return;
    best = i;
    bestD = d;
  });
  return best;
}

describe('what a player would use', () => {
  // (Moving platforms and doors by hand; the most doors of all; a prison's.)
  it.each(['obsidian_orb', 'test_coverage', 'neon_galleria', 'ironhold_prison'])('on %s: the same as among all its things, everywhere round its buttons and doors', (id) => {
    const loaded = loadMap(JSON.parse(readFileSync(fileURLToPath(new URL(`../../../maps/${id}.json`, import.meta.url)), 'utf8')));
    if (!loaded.ok) throw new Error(id);
    const map = loaded.map;
    let some = 0;
    let none = 0;
    map.entities.forEach((e, k) => {
      if (e.kind !== 'button' && e.kind !== 'door') return;
      for (let n = 0; n < 60; n++) {
        const a = n * 2.399;
        const r = 0.2 + (n % 15) * 0.22;
        const eye = { x: e.position[0] + Math.cos(a) * r, y: e.position[1] + 1 + (n % 4) * 0.4, z: e.position[2] + Math.sin(a) * r };
        const yaw = n * 1.7;
        const pitch = ((n % 7) - 3) * 0.2;
        const can = (i: number) => (i + n + k) % 5 !== 0;
        const got = pickUsable(map, eye, yaw, pitch, can);
        expect(got).toBe(among(map, eye, yaw, pitch, can));
        if (got === null) none++;
        else some++;
      }
    });
    expect(some).toBeGreaterThan(20);
    expect(none).toBeGreaterThan(20);
  });

  it('asks a map without any nothing at all', () => {
    let asked = 0;
    const map = { entities: Array.from({ length: 2000 }, (_, i) => new Proxy({ id: `p${i}`, kind: 'prop', position: [0, 0, 0] }, { get: (t, k) => (asked++, t[k as 'id']) })) } as unknown as MapDocument;
    const pick = () => pickUsable(map, { x: 0, y: 1, z: 0 }, 0, 0, () => true);
    expect(pick()).toBeNull();
    asked = 0;
    for (let i = 0; i < 100; i++) pick();
    expect(asked).toBe(0);
  });
});
