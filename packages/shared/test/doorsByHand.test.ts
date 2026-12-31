// Doors by hand (MODULAR-DOORS; `auto: false`): one press leaves the door as set, a doorway somebody stands in is not
// shut on them, and what a player would use is found among a map's buttons and doors alone, the same as among all its things.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON, BUTTON_USE, DOOR_USE_REACH, PLAYER, TICK_RATE, distance, initPhysics, loadMap, pickUsable, viewDirection, type MapDocument, type MapEntity, type ScenarioActor } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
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

describe('two people at one door by hand', () => {
  const setup = (doors: MapEntity[] = [door()], other: Partial<ScenarioActor> = {}) => {
    const people: ScenarioActor[] = [{ slot: 0, alive: true, pos: at(2.5), team: 'tide' }, { slot: 1, alive: true, pos: at(5.5), team: 'embers', ...other }];
    const { scenario, events, tick } = bareScenario(twoRooms(doors), people);
    const run = (seconds: number) => {
      for (let i = 0; i < Math.round(seconds * TICK_RATE); i++, tick.n++) scenario.step();
    };
    // (From the west looking east, or from the east looking west.)
    const press = (slot: number, bot = false) => {
      const p = people[slot]!.pos;
      scenario.use(slot, { x: p.x, y: PLAYER.eyeHeight, z: p.z }, p.x < 4 ? EAST : -EAST, 0, bot);
    };
    const open = (id = 'door_1') => scenario.doorOpen(id);
    return { scenario, people, events, run, press, open };
  };

  it.each([[0, 1], [0.1, 1], [0.33, 1], [0.5, 0]])('both read "Open" and the second presses %s s after the first: the door ends at %s', (gap, end) => {
    const { events, run, press, open } = setup();
    press(0);
    run(gap);
    press(1);
    run(3);
    expect(open()).toBe(end);
    // (The press that does nothing makes no sound and no refusal either.)
    expect(events.filter((e) => e.e === 'use')).toHaveLength(end === 1 ? 1 : 2);
  });

  it('the same from the same side, and when both want an open door shut', () => {
    const { people, run, press, open } = setup();
    people[1]!.pos = at(2.5, 0.6);
    press(0);
    run(0.1);
    press(1);
    run(3);
    expect(open()).toBe(1);
    press(1);
    run(0.2);
    press(0);
    run(3);
    expect(open()).toBe(0);
  });

  it("one's own second press counts at once, also after somebody else's that did nothing", () => {
    const { run, press, open } = setup();
    press(0);
    run(0.1);
    press(0);
    run(3);
    expect(open()).toBe(0);
    press(0);
    run(0.1);
    press(1);
    run(0.1);
    press(0);
    run(3);
    expect(open()).toBe(0);
  });

  it('a press that did nothing holds the door no longer: 0.5 s after the first, the other shuts it', () => {
    const { run, press, open } = setup();
    press(0);
    run(0.3);
    press(1);
    run(0.2);
    press(1);
    run(3);
    expect(open()).toBe(0);
  });

  it('two doors side by side, each pressed by one of them in the same tick: both open', () => {
    const { people, run, press, open } = setup([door({ position: [4, 0, -1.5] }), door({ id: 'door_2', position: [4, 0, 1.5] })]);
    people[0]!.pos = at(2.5, -1.5);
    people[1]!.pos = at(5.5, 1.5);
    press(0);
    press(1);
    run(3);
    expect([open(), open('door_2')]).toEqual([1, 1]);
  });

  it("a person's press just after a bot's leaves it open", () => {
    const { run, press, open } = setup();
    press(0, true);
    run(0.1);
    press(1);
    run(3);
    expect(open()).toBe(1);
  });

  it('somebody who shuts it on purpose right after another opened it: not within 0.4 s, at once from then on', () => {
    for (const [wait, end] of [[0.2, 1], [0.38, 1], [0.4, 0], [1, 0]] as const) {
      const { run, press, open } = setup();
      press(0);
      run(wait);
      press(1);
      run(3);
      expect(open(), `after ${wait} s`).toBe(end);
    }
  });

  it('one player pressing again and again turns it each time, as before, and a second player in between changes nothing', () => {
    for (const presses of [2, 3, 4, 5]) {
      const { run, press, open } = setup();
      for (let i = 0; i < presses; i++) {
        press(0);
        run(0.1);
        press(1);
        run(0.05);
      }
      run(3);
      expect(open(), `${presses} presses`).toBe(presses % 2);
    }
  });

  it('a locked door, and one of the other team, refuse both as before', () => {
    const locked = setup([door({ locked: true })]);
    locked.press(0);
    locked.press(1);
    expect(locked.events.filter((e) => e.e === 'use').map((e) => 'ok' in e && e.ok)).toEqual([0, 0]);
    const team = setup([door({ team: 'tide' })]);
    team.press(0);
    team.press(1);
    team.run(3);
    expect(team.events.filter((e) => e.e === 'use').map((e) => 'ok' in e && e.ok)).toEqual([1, 0]);
    expect(team.open()).toBe(1);
  });
});

describe('two people at one door, over a network with delay', () => {
  /**
   * The first presses, 50 ms from the host; the second, `ms` there and back, presses `after` ticks later if their screen
   * still shows the door shut (it is 0.1 s behind what the host last sent them). Whether they pressed, and the door at the end.
   */
  const play = (ms: number, after: number) => {
    const m = new Match(twoRooms([door()]), undefined, 3);
    const people = [m.addHuman('one')!, m.addHuman('two')!];
    m.step();
    people.forEach((c, i) => (c.move = { ...c.move, pos: { x: i ? 5.5 : 2.5, y: 0.02, z: 0 }, velY: 0, grounded: true }));
    const way = [Math.round((0.05 * TICK_RATE) / 2), Math.round((ms / 1000 / 2) * TICK_RATE)];
    const seen: number[] = [];
    const sent = [new Map<number, number>(), new Map<number, number>()];
    let pressed = false;
    for (let t = 0; t < 3 * TICK_RATE; t++) {
      if (t === 60) sent[0]!.set(t + way[0]!, BUTTON_USE);
      if (t === 60 + after && !(seen[t - way[1]! - TICK_RATE / 10] ?? 0)) {
        pressed = true;
        sent[1]!.set(t + way[1]!, BUTTON_USE);
      }
      people.forEach((c, i) => m.queueInputs(c.slot, [{ seq: t + 1, forward: 0, right: 0, yaw: i ? -EAST : EAST, pitch: 0, buttons: sent[i]!.get(t) ?? 0 }]));
      m.step();
      seen.push(m.scenario.doorOpen('door_1')!);
    }
    return { pressed, open: seen.at(-1)! };
  };

  it.each([50, 100, 200, 300])('%s ms there and back: whoever still sees it shut may press, and it opens', (ms) => {
    let both = 0;
    for (let after = 0; after < 40; after++) {
      const { pressed, open } = play(ms, after);
      if (pressed) both++;
      expect(open, `${after} ticks later`).toBe(1);
    }
    expect(both).toBeGreaterThan(5);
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
