// The Blast door's body is as thick as the door is drawn (40 cm; it was 20, so shots and people went 10 cm into the steel
// on both faces). A Sliding door keeps its own, and a raised Portcullis still lets everything through.
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_ELIM_RULES, DOOR, PLAYER, TICK_RATE, doorLeaves, doorMotion, initPhysics, type DoorStyle, type MapEntity, type MatchRules } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES } from '../src/index.ts';
import { EAST, act, loaded, start, twoRooms, type Driver } from './kit20.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
type Door = Extract<MapEntity, { kind: 'door' }>;
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const X = 4;
const HALF = 0.2;
const door = (style: DoorStyle, extra: Partial<Door> = {}): Door => ({ id: 'door_1', kind: 'door', position: [X, 0, 0], yaw: EAST, style, startOpen: false, locked: false, auto: false, ...extra }) as Door;
const tell = (d: Driver, what: 'door_open' | 'door_close') => (d.match.scenario as Any).execute(act(what, { target: 'door_1' }), null);
const open = (d: Driver) => d.match.scenario.doorOpen('door_1');
/** How far a shot flies from 2 m off the door's middle, from the west and from the east. */
const shots = (d: Driver, y: number, z: number) => [-2, 2].map((off) => (d.match as Any).physics.raycastHit({ x: X + off, y, z }, { x: -Math.sign(off), y: 0, z: 0 }, 4)?.dist as number | undefined);

describe("the Blast door's body", () => {
  it('stops a shot where the door is seen, on both faces and both leaves', () => {
    const d = start(twoRooms([door('blast')]));
    for (const y of [0.3, 1.5, 2.8]) for (const z of [-1.2, -0.05, 0.05, 1.2]) for (const s of shots(d, y, z)) expect(s, `${y} ${z}`).toBeCloseTo(2 - HALF, 3);
  });

  it('stops a player at its face, from both sides', () => {
    for (const side of [-1, 1]) {
      const d = start(twoRooms([door('blast')]));
      d.place(X + side * 2, 0, 0.7, side < 0 ? EAST : -EAST);
      d.run(TICK_RATE * 2, { forward: 1 });
      const gap = Math.abs(d.me.move.pos.x - X) - PLAYER.radius - HALF;
      expect(gap).toBeGreaterThan(-0.005);
      expect(gap).toBeLessThan(0.05);
    }
  });

  it('stops a vehicle 10 cm before the old one did', () => {
    const at = (style: DoorStyle) => {
      const car = { id: 'mount_0', kind: 'mount', position: [-0.5, 0, 0], model: 'gun_jeep', yaw: EAST, faction: null, respawnSeconds: null } as Any as MapEntity;
      const d = start(twoRooms([door(style, { locked: true }), car], {}, [-2.5, 0, -2]));
      const I = d.match as Any;
      d.run(TICK_RATE);
      d.place(I.mounts[0].pos.x, 0, I.mounts[0].pos.z, EAST);
      expect(I.enterMount(d.me)).toBe(true);
      d.run(TICK_RATE * 3, { forward: 0.4, yaw: EAST });
      return I.mounts[0].pos.x as number;
    };
    const before = at('sliding') - at('blast');
    expect(before).toBeGreaterThan(0.06);
    expect(before).toBeLessThan(0.14);
  });

  it('catches nobody when it shuts: whoever is near walks off either way, whoever is in it holds it', () => {
    for (let off = -1.1; off <= 1.11; off += 0.1)
      for (const z of [-1.05, -0.5, 0, 0.5, 1.05]) {
        const d = start(twoRooms([door('blast', { startOpen: true })]));
        d.place(X + off, 0, z, off < 0 ? -EAST : EAST);
        d.run(3);
        tell(d, 'door_close');
        d.run(TICK_RATE);
        const where = `${off.toFixed(1)} ${z}`;
        const p = d.me.move.pos;
        expect(Math.hypot(p.x - X - off, p.z - z), where).toBeLessThan(0.02);
        if (open(d) === 0) expect(Math.abs(p.x - X), where).toBeGreaterThanOrEqual(HALF + PLAYER.radius - 0.005);
        d.run(TICK_RATE, { forward: 1 });
        expect(Math.abs(d.me.move.pos.x - X), where).toBeGreaterThan(1.5);
        d.run(TICK_RATE);
        expect(open(d), where).toBe(0);
      }
  });

  it('lets bots through, by hand and by itself', () => {
    for (const auto of [false, true]) {
      const m = new Match(loaded(twoRooms([door('blast', { auto })])), { ...DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0 } as MatchRules, 3) as Any;
      m.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true, { team: m.mode.host.teams[0].id });
      m.mode.botGoal = () => ({ pos: { x: 10, y: 0, z: 0 }, radius: 1, push: true });
      const c = m.combatants()[0];
      for (let t = 0; t < 10 && !c.alive; t++) m.step();
      Object.assign(c.move.pos, { x: -2, y: 0, z: 0 });
      let there = 0;
      for (let t = 1; t <= 6 * TICK_RATE && !there; t++) {
        m.step();
        if (c.move.pos.x > 8) there = t / TICK_RATE;
      }
      m.destroy();
      expect(there, `auto ${auto}`).toBeGreaterThan(0);
    }
  });
});

describe('the other older looks', () => {
  // (Those that swing or rise have bodies as they are drawn: doorMotion.test.ts.)
  it('a Sliding door keeps its 20 cm', () => {
    for (const style of [undefined, 'sliding'] as const) expect(doorMotion(door(style as DoorStyle)).map((m) => m.thick), style).toEqual([DOOR.thickness, DOOR.thickness]);
    expect(doorLeaves(door('blast'), 0).map((b) => b.half.z)).toEqual([HALF, HALF]);
  });

  it('a raised Portcullis lets shots and people through', () => {
    const d = start(twoRooms([door('portcullis')]));
    tell(d, 'door_open');
    d.run(TICK_RATE * 2);
    // (Up, it hangs 30 cm out of its lintel.)
    for (const y of [0.3, 1.5, 2.6]) for (const s of shots(d, y, 0.7)) expect(s === undefined || s > 3.9, `${y}`).toBe(true);
    d.place(X - 2, 0, 0.7, EAST);
    d.run(TICK_RATE * 2, { forward: 1 });
    expect(d.me.move.pos.x).toBeGreaterThan(X + 1);
  });
});
