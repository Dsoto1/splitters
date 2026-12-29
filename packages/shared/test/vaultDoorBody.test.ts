// The Vault door's body is the round slab that is drawn: one leaf as thick, swinging on its hinge as far and as fast. Before,
// two 20 cm leaves slid into the wall: a shut one was 17 cm inside the steel on both faces, an open one stopped nothing where
// it is seen. (Its drawing: vaultDoorDrawn.test.ts. Swinging leaves in general: doorsSwing.test.ts.)
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_ELIM_RULES, PLAYER, TICK_RATE, doorLeaves, initPhysics, loadMap, type MapDocument, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { EAST, act, loaded, start, twoRooms, type Driver } from './kit20.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
type Door = Extract<MapEntity, { kind: 'door' }>;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const X = 4;
const HALF = 0.275;
const door = (extra: Partial<Door> = {}): Door => ({ id: 'door_1', kind: 'door', position: [X, 0, 0], yaw: EAST, style: 'vault', startOpen: false, locked: false, auto: false, ...extra }) as Door;
const tell = (d: Driver, what: 'door_open' | 'door_close') => (d.match.scenario as Any).execute(act(what, { target: 'door_1' }), null);
const open = (d: Driver) => d.match.scenario.doorOpen('door_1')!;
const hit = (d: Driver, from: [number, number, number], dir: [number, number, number], far: number) =>
  (d.match as Any).physics.raycastHit({ x: from[0], y: from[1], z: from[2] }, { x: dir[0], y: dir[1], z: dir[2] }, far)?.dist as number | undefined;

describe("the Vault door's body", () => {
  it('shut: stops a shot where the slab is seen, on both faces', () => {
    const d = start(twoRooms([door()]));
    for (const y of [0.6, 1.5, 2.4]) for (const z of [-0.9, 0, 0.9]) for (const s of [-1, 1]) expect(hit(d, [X + s * 2, y, z], [-s, 0, 0], 4), `${y} ${z} ${s}`).toBeCloseTo(2 - HALF, 3);
  });

  it('shut: stops a player at its face, from both sides', () => {
    for (const side of [-1, 1]) {
      const d = start(twoRooms([door()]));
      d.place(X + side * 2, 0, 0.7, side < 0 ? EAST : -EAST);
      d.run(TICK_RATE * 2, { forward: 1 });
      const gap = Math.abs(d.me.move.pos.x - X) - PLAYER.radius - HALF;
      expect(gap).toBeGreaterThan(-0.005);
      expect(gap).toBeLessThan(0.05);
    }
  });

  it('shut: stops a vehicle about 17 cm before the old one did; open, one drives through', () => {
    const at = (e: Door) => {
      const car = { id: 'mount_0', kind: 'mount', position: [-0.5, 0, 0], model: 'gun_jeep', yaw: EAST, faction: null, respawnSeconds: null } as Any as MapEntity;
      const d = start(twoRooms([e, car], {}, [-2.5, 0, -2]));
      const I = d.match as Any;
      d.run(TICK_RATE);
      d.place(I.mounts[0].pos.x, 0, I.mounts[0].pos.z, EAST);
      expect(I.enterMount(d.me)).toBe(true);
      d.run(TICK_RATE * 3, { forward: 0.4, yaw: EAST });
      return I.mounts[0].pos.x as number;
    };
    const before = at(door({ style: 'sliding', locked: true })) - at(door({ locked: true }));
    expect(before).toBeGreaterThan(0.13);
    expect(before).toBeLessThan(0.22);
    expect(at(door({ startOpen: true }))).toBeGreaterThan(X + 1);
  });

  it('open: the doorway is free, and the slab stops shots where it is seen, out past the wall; people walk by', () => {
    const d = start(twoRooms([door()]));
    tell(d, 'door_open');
    d.run(Math.round(TICK_RATE * 0.75));
    expect(open(d)).toBeLessThan(1);
    d.run(Math.round(TICK_RATE * 0.15));
    expect(open(d)).toBe(1);
    // (It turns from the hinge at z = -1.5 to the side the drawing goes to, 108 degrees.)
    const [leaf] = doorLeaves(door(), 1);
    expect(leaf!.center.x).toBeCloseTo(X + 1.5 * Math.sin(0.6 * Math.PI), 6);
    expect(leaf!.center.z).toBeCloseTo(-1.5 + 1.5 * Math.cos(0.6 * Math.PI), 6);
    expect(hit(d, [X - 2, 1.5, 0.3], [1, 0, 0], 4)).toBeUndefined();
    const across = hit(d, [leaf!.center.x, 1.5, 1], [0, 0, -1], 4)!;
    expect(1 - across).toBeCloseTo(leaf!.center.z + HALF / Math.sin(0.6 * Math.PI), 2);
    d.place(X - 2, 0, 0, EAST);
    d.run(TICK_RATE * 2, { forward: 1 });
    expect(d.me.move.pos.x).toBeGreaterThan(X + 2);
  });

  it('catches nobody when it shuts, from either side, in the doorway or where the slab comes by', () => {
    for (let off = -1.3; off <= 3.31; off += 0.2)
      for (const z of [-1.05, -0.5, 0, 0.5, 1.05]) {
        const d = start(twoRooms([door({ startOpen: true })]));
        d.place(X + off, 0, z, off < 0 ? -EAST : EAST);
        d.run(3);
        tell(d, 'door_close');
        d.run(TICK_RATE * 1.5);
        const where = `${off.toFixed(1)} ${z}`;
        const p = d.me.move.pos;
        expect(Math.hypot(p.x - X - off, p.z - z), where).toBeLessThan(0.02);
        if (open(d) === 0) expect(Math.abs(p.x - X), where).toBeGreaterThanOrEqual(HALF + PLAYER.radius - 0.005);
        d.run(TICK_RATE, { forward: 1 });
        expect(Math.abs(d.me.move.pos.x - X), where).toBeGreaterThan(1.5);
        d.run(TICK_RATE * 1.5);
        expect(open(d), where).toBe(0);
      }
  });
});

const goTo = (map: MapDocument, from: [number, number, number], to: [number, number, number], id: string, unlock: boolean, seconds: number) => {
  const m = new Match(map, { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0 } as MatchRules, 3) as Any;
  m.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true, { team: m.mode.host.teams[0].id });
  m.mode.botGoal = () => ({ pos: { x: to[0], y: to[1], z: to[2] }, radius: 1, push: true });
  const c = m.combatants()[0];
  for (let t = 0; t < 10 && !c.alive; t++) m.step();
  if (unlock) for (const what of ['door_unlock', 'door_open'] as const) m.scenario.execute(act(what, { target: id }), null);
  Object.assign(c.move.pos, { x: from[0], y: from[1], z: from[2] });
  let there = 0;
  for (let t = 1; t <= seconds * TICK_RATE && !there; t++) {
    m.step();
    if (Math.hypot(c.move.pos.x - to[0], c.move.pos.z - to[2]) < 1.5 && Math.abs(c.move.pos.y - to[1]) < 1.5) there = t / TICK_RATE;
  }
  m.destroy();
  return there;
};
const mapFile = (id: string) => {
  const r = loadMap(JSON.parse(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8')));
  if (!r.ok) throw new Error(id);
  return r.map;
};

describe('bots at a Vault door', () => {
  it('go through, by hand and by itself, from both sides', () => {
    for (const auto of [false, true])
      for (const [a, b] of [[-2, 10], [10, -2]] as const) expect(goTo(loaded(twoRooms([door({ auto })])), [a, 0, 0], [b, 0, 0], 'door_1', false, 7), `auto ${auto} from ${a}`).toBeGreaterThan(0);
  });

  it.each([
    ['dustwater', 'vault_door', [-10, 0, 9.5], [-6.2, 0, 9.2]],
    ['serene_city', 'door_cache', [26, -4, 8], [32, -4, 9]],
  ] as [string, string, [number, number, number], [number, number, number]][])('on %s: in and out of the opened vault', (id, name, outside, inside) => {
    const map = mapFile(id);
    expect(goTo(map, outside, inside, name, true, 8), 'in').toBeGreaterThan(0);
    expect(goTo(map, inside, outside, name, true, 8), 'out').toBeGreaterThan(0);
  });
});
