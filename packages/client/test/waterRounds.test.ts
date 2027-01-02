import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_ALT, BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, getWeapon, initPhysics, mapLiquids, weaponCode, type GameEvent, type MapDocument, type Vec3 } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';

// WATER-FIGHT (docs/coordination/2027-01-02-water-fight.md): the match stops a pistol round after a metre of water and a
// rifle's after three; the shooter's own was drawn on to the bed, or 60 m and more under water.

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const TOP = -0.5;
const block = (id: string, position: number[], size: number[]) => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8 }) as unknown as MapDocument['entities'][number];

/** One shot of `gun` from an eye at `eye` along `aim` (radians up): where the page's round ends, and the match's. */
function shoot(gun: string, eye: Vec3, aim: number, pool: { from: number; to: number }, wall?: number, button = BUTTON_FIRE, stand = button !== BUTTON_FIRE): { page: Vec3; host: Vec3; pages: Vec3[]; hosts: Vec3[] } {
  const map = makeMap([], [[-10, 0, 0], [-15, 0, 15]]);
  map.entities.push(block('bank', [-10, -1, 0], [20, 1, 40]), block('bed', [30, -11, 0], [60, 1, 40]));
  // (Something to stand on: in the air the match's cone is a jumper's.)
  if (stand) map.entities.push(block('step', [eye.x, eye.y - 1.62 - 0.5, 0], [0.6, 0.5, 0.6]));
  if (wall !== undefined) map.entities.push(block('wall', [wall + 0.25, -10, 0], [0.5, 20, 10]));
  map.entities.push({ id: 'pool', kind: 'water', position: [(pool.from + pool.to) / 2, -10, 0], size: [pool.to - pool.from, 9.5, 40], liquid: 'water' } as unknown as MapDocument['entities'][number]);
  const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 });
  const me = match.addHuman('me')!;
  for (let i = 0; i < 400; i++) match.step();
  const def = getWeapon(gun);
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  local.liquids = mapLiquids(map.entities);
  me.move = { pos: { x: eye.x, y: eye.y - 1.62, z: eye.z }, velY: 0, grounded: true } as never;
  me.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax } as never);
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  local.reconcile(match.playerSnapshots().find((p) => p.s === me.slot)!, me.lastSeq, match.privateState(me.slot));
  const { input, shot } = local.tick({ forward: 0, right: 0, buttons: button }, Math.PI / 2, aim, 0, 0);
  match.queueInputs(me.slot, [input]);
  let host: Vec3 | null = null;
  let hosts: Vec3[] = [];
  for (let t = 0; t < 240 && !host; t++)
    for (const e of match.step() as GameEvent[]) {
      const to = e.e === 'shot' && !e.fl ? e.to[0]! : e.e === 'impact' ? e.to : null;
      if (to) host = { x: to[0], y: to[1], z: to[2] };
      if (e.e === 'shot') hosts = e.to.map(([x, y, z]) => ({ x, y, z }));
    }
  match.destroy();
  return { page: shot!.ends[0]!, host: host!, pages: shot!.ends, hosts };
}
const apart = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
const SEA = { from: 0, to: 60 };

describe('your own round in water ends where the match stops it', () => {
  for (const gun of ['core.pistol', 'core.rifle', 'core.revolver']) {
    it(`${gun}: from the bank, under water, and up out of it`, () => {
      for (const s of [shoot(gun, { x: -0.6, y: 1.62, z: 0 }, -0.6, SEA), shoot(gun, { x: 5, y: -5, z: 0 }, 0, SEA), shoot(gun, { x: 5, y: -6, z: 0 }, 0.6, SEA)]) expect(apart(s.page, s.host)).toBeLessThan(0.05);
    });
  }
  it('in the air for a while first', () => {
    const s = shoot('core.rifle', { x: -6, y: 21.62, z: 0 }, -0.6, SEA);
    expect(s.host.y).toBeLessThan(TOP);
    expect(apart(s.page, s.host)).toBeLessThan(0.05);
  });
  it('just short of a wall under water: in the water, not on the wall', () => {
    const s = shoot('core.pistol', { x: 5, y: -5, z: 0 }, 0, SEA, 6.2);
    expect(s.host.x).toBeLessThan(6.1);
    expect(apart(s.page, s.host)).toBeLessThan(0.05);
  });
  it('through a narrow pool and out again, slower: the same place on the wall behind', () => {
    const s = shoot('core.revolver', { x: 5, y: -5, z: 0 }, 0, { from: 4, to: 8 }, 40);
    expect(s.host.x).toBeGreaterThan(39.9);
    expect(apart(s.page, s.host)).toBeLessThan(0.05);
  });
  it('and a dry wall is struck as ever', () => {
    const s = shoot('core.pistol', { x: -5, y: 3, z: 0 }, 0, SEA, 20);
    expect(s.host.x).toBeGreaterThan(19.9);
    expect(apart(s.page, s.host)).toBeLessThan(0.05);
  });
  it('the Gilded Pistol goes through all of it, on the page as in the match', () => {
    for (const s of [shoot('core.gilded_pistol', { x: -0.6, y: 1.62, z: 0 }, -0.6, SEA, undefined, BUTTON_FIRE, true), shoot('core.gilded_pistol', { x: 5, y: -5, z: 0 }, 0, SEA, 20, BUTTON_FIRE, true), shoot('core.gilded_pistol', { x: 5, y: -1, z: 0 }, 0.9, SEA, 20, BUTTON_FIRE, true)]) expect(apart(s.pages[0]!, s.hosts[0]!)).toBeLessThan(0.05);
    expect(shoot('core.gilded_pistol', { x: 5, y: -5, z: 0 }, 0, SEA, 20, BUTTON_FIRE, true).pages[0]!.x).toBeGreaterThan(19.9);
  });
  for (const [gun, button] of [['core.shotgun', BUTTON_FIRE], ['core.shotgun', BUTTON_ALT], ['core.sawed_off', BUTTON_FIRE], ['core.auto_shotgun', BUTTON_FIRE], ['core.blunderbuss', BUTTON_FIRE], ['core.net_scattergun', BUTTON_FIRE], ['core.runebreaker', BUTTON_FIRE], ['core.volley_carbine', BUTTON_FIRE], ['core.volley_carbine', BUTTON_ALT]] as const) {
    it(`every pellet of ${gun}${button === BUTTON_ALT ? ', second trigger' : ''}: from the bank, under water, up out of it, and through a narrow pool`, () => {
      const shots = [shoot(gun, { x: -0.6, y: 1.62, z: 0 }, -0.6, SEA, undefined, button, true), shoot(gun, { x: 5, y: -5, z: 0 }, 0, SEA, undefined, button, true), shoot(gun, { x: 5, y: -1, z: 0 }, 0.9, SEA, undefined, button, true), shoot(gun, { x: 5, y: -5, z: 0 }, 0, { from: 6, to: 6.3 }, 12, button, true)];
      for (const s of shots) {
        expect(s.pages.length).toBe(s.hosts.length);
        s.pages.forEach((p, i) => expect(apart(p, s.hosts[i]!)).toBeLessThan(0.05));
      }
      // Under water they stop within a metre, as the match says.
      for (const h of shots[1]!.hosts) expect(h.x).toBeLessThan(6.1);
      // Through 0.3 m of it they go on to the wall.
      expect(Math.max(...shots[3]!.hosts.map((h) => h.x))).toBeGreaterThan(11.9);
    });
  }
});
