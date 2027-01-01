// DISC-THIRD-PERSON: the arena disc was thrown, and the guided rocket steered, along the eye's line, which in third person
// runs 0.6 m beside the crosshair's: a disc passed whoever the crosshair was on. Played with a match's own inputs.
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_CAMERA_ROOM, BUTTON_FIRE, BUTTON_SHOULDER_LEFT, BUTTON_THIRD_PERSON, DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, TICK_DT, TRIPLE_SPREAD, getWeapon,
  initPhysics, lookAngles, thirdPersonCamera, viewDirection, weaponCode, type DiscPower, type MapEntity, type RoomQuery, type Vec3,
} from '../src/index.ts';
import { add, hypot, normalize, scale, sub } from '../src/math.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Shot = { pos: Vec3; vel: Vec3 };
type Inside = { eyeOf(c: Combatant): Vec3; worldRoom: RoomQuery; projectiles: Shot[] };
const inside = (m: Match) => m as unknown as Inside;

const RIGHT = BUTTON_THIRD_PERSON | BUTTON_CAMERA_ROOM;
/** How you look: the buttons a page sends with every input, and the side the camera is on (null: first person). */
const VIEWS = [
  ['over the right shoulder', RIGHT, 1],
  ['over the left shoulder', RIGHT | BUTTON_SHOULDER_LEFT, -1],
  ['from an older page', BUTTON_THIRD_PERSON, 1],
  ['in first person', 0, null],
] as const;

/** A wall 0.4 m from the middle of your body on the camera's side, beside you and the camera. */
const wallBeside = (side: number): MapEntity =>
  ({ id: 'wall', kind: 'block', position: [3, 0, 8 - side * 0.55], size: [7, 4, 0.3], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapEntity);
/** A 48 x 16 m yard, walled round. */
const yard = (...more: MapEntity[]) => {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 4], [30, 0, 4]]);
  return { ...map, entities: [...map.entities, ...more] };
};

/** The view that puts the crosshair on `p`: from the eye, or from where the camera stands for it. */
function onto(m: Match, c: Combatant, p: Vec3, bits: number, side: number | null): { yaw: number; pitch: number } {
  const eye = inside(m).eyeOf(c);
  let v = lookAngles(eye, p);
  if (side === null) return v;
  const room = bits & BUTTON_CAMERA_ROOM ? inside(m).worldRoom : undefined;
  for (let k = 0; k < 40; k++) v = lookAngles(thirdPersonCamera((o, d, max) => m.physics.raycastWorld(o, d, max), eye, v.yaw, v.pitch, side, room).pos, p);
  return v;
}

/** You stand for a second with the crosshair where `look` puts it, then pull the trigger once; `hold` is a tick after that. */
function play(m: Match, me: Combatant, bits: number, look: () => { yaw: number; pitch: number }, still: () => void) {
  let seq = 0;
  let view = { yaw: Math.PI / 2, pitch: 0 };
  const send = (buttons: number, v = view) => m.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: v.yaw, pitch: v.pitch, buttons }]);
  for (let i = 0; i < 60; i++) {
    send(bits);
    m.step();
    still();
    view = look();
  }
  send(bits | BUTTON_FIRE);
  const events = m.step();
  const hold = (v = view) => {
    send(bits, v);
    return m.step();
  };
  return { view, events, hold };
}

describe('a Disc Arena disc in third person (sim/match.ts throwDisc)', () => {
  /** Throws at an enemy `metres` ahead with the crosshair on their middle. */
  function throwAt(metres: number, bits: number, side: number | null, power: DiscPower | null = null, map = yard()) {
    const m = new Match(map, { ...DEFAULT_RULES['core.discs'], respawnDelayTicks: 100_000 });
    const me = m.addHuman('me')!;
    const foe = m.addHuman('foe')!;
    for (let i = 0; i < 200 && m.phase !== 'playing'; i++) m.step();
    for (const c of [me, foe]) (c as { spawnedAt?: number }).spawnedAt = -100_000;
    if (power) me.discPower = { kind: power, shots: 3 };
    const still = () => {
      me.move = { pos: { x: 4, y: 0, z: 8 }, velY: 0, grounded: true };
      foe.move = { pos: { x: 4 + metres, y: 0, z: 8 }, velY: 0, grounded: true };
    };
    still();
    const mark = { x: 4 + metres, y: 1.1, z: 8 };
    const { view, events, hold } = play(m, me, bits, () => onto(m, me, mark, bits, side), still);
    const thrown = inside(m).projectiles.map((p) => ({ ...p.vel }));
    for (let i = 0; i < 90 && !events.some((e) => e.e === 'knock'); i++) events.push(...hold());
    return { struck: events.some((e) => e.e === 'knock' && e.t === foe.slot), thrown, view };
  }

  for (const [name, bits, side] of VIEWS)
    it(`strikes whoever the crosshair is on (${name})`, () => {
      expect([4, 8, 12, 16, 20].map((d) => throwAt(d, bits, side).struck)).toEqual([true, true, true, true, true]);
    });

  it('beside a wall that brings the camera nearer too (either shoulder)', () => {
    for (const [, bits, side] of VIEWS.slice(0, 2)) expect([6, 14].map((d) => throwAt(d, bits, side, null, yard(wallBeside(side!))).struck)).toEqual([true, true]);
  });

  it('a triple throw fans out about it, as wide as in first person', () => {
    const angles = (bits: number, side: number | null) => throwAt(10, bits, side, 'triple').thrown.map((v) => lookAngles({ x: 0, y: 0, z: 0 }, v));
    const first = angles(0, null);
    for (const [, bits, side] of VIEWS.slice(0, 3)) {
      const three = angles(bits, side);
      expect(three.length).toBe(3);
      three.forEach((a, i) => {
        expect(a.yaw - three[0]!.yaw).toBeCloseTo([0, -TRIPLE_SPREAD, TRIPLE_SPREAD][i]!, 9);
        expect(a.pitch).toBeCloseTo(three[0]!.pitch, 9);
        // From the same eye at the same enemy: the same three ways.
        expect(Math.abs(a.yaw - first[i]!.yaw)).toBeLessThan(0.03);
      });
      expect(throwAt(10, bits, side, 'triple').struck).toBe(true);
    }
  });

  it('in first person flies as before, to the last digit', () => {
    const speed = getWeapon('core.arena_disc').projectile!.speed;
    for (const [power, fan, times] of [[null, [0], 1], ['triple', [0, -TRIPLE_SPREAD, TRIPLE_SPREAD], 1], ['fast', [0], 1.7]] as [DiscPower | null, number[], number][]) {
      const { thrown, view } = throwAt(9, 0, null, power);
      expect(thrown).toEqual(fan.map((yaw) => scale(viewDirection(view.yaw + yaw, view.pitch), speed * times)));
    }
  });
});

describe('the guided rocket in third person (sim/match.ts guide)', () => {
  const GUIDED = getWeapon('core.guided');
  /** Fires from (4, 8) and keeps the crosshair on what `aim` says, tick by tick: the rocket before each, till it bursts. */
  function fly(bits: number, side: number | null, aim: (tick: number) => Vec3, map = yard(), each?: (m: Match, me: Combatant, was: Shot, now: Shot, view: { yaw: number; pitch: number }) => void, foeAt?: number): Shot[] {
    const m = new Match(map, { ...DEFAULT_DEATHMATCH_RULES });
    const me = m.addHuman('me')!;
    const foe = foeAt === undefined ? null : m.addHuman('foe')!;
    for (let i = 0; i < 5; i++) m.step();
    me.weapons.set(weaponCode(GUIDED), { def: GUIDED, mag: 1, reserve: 0, alt: 0 } as never);
    me.current = weaponCode(GUIDED);
    me.raiseTicks = 0;
    const still = () => {
      me.move = { pos: { x: 4, y: 0, z: 8 }, velY: 0, grounded: true };
      if (foe) foe.move = { pos: { x: 4 + foeAt!, y: 0, z: 8 }, velY: 0, grounded: true };
    };
    still();
    const { hold } = play(m, me, bits, () => onto(m, me, aim(0), bits, side), still);
    const path: Shot[] = [];
    for (let i = 0; i < 400; i++) {
      const was = inside(m).projectiles[0];
      if (!was) break;
      const before = { pos: { ...was.pos }, vel: { ...was.vel } };
      path.push(before);
      const view = onto(m, me, aim(i), bits, side);
      hold(view);
      if (inside(m).projectiles[0]) each?.(m, me, before, inside(m).projectiles[0]!, view);
      still();
    }
    return path;
  }
  /** How far `p` is beside the line from the camera (or eye) through what the crosshair is on. */
  const beside = (p: Vec3, from: Vec3, to: Vec3) => {
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const l = Math.hypot(d.x, d.y, d.z);
    const t = ((p.x - from.x) * d.x + (p.y - from.y) * d.y + (p.z - from.z) * d.z) / (l * l);
    return Math.hypot(p.x - from.x - d.x * t, p.y - from.y - d.y * t, p.z - from.z - d.z * t);
  };

  for (const [name, bits, side] of VIEWS)
    it(`flies to where the crosshair is (${name})`, () => {
      // The yard's far wall, a way off the line you fired along: it is steered there.
      const mark = { x: 43.4, y: 1.4, z: 11 };
      const path = fly(bits, side, (t) => (t < 10 ? { x: 43.4, y: 1.4, z: 6 } : mark));
      const last = path.at(-1)!;
      const l = Math.hypot(last.vel.x, last.vel.y, last.vel.z);
      const ahead = { x: last.pos.x + last.vel.x / l, y: last.pos.y + last.vel.y / l, z: last.pos.z + last.vel.z / l };
      expect(beside(mark, last.pos, ahead)).toBeLessThan(0.15);
    });

  for (const [name, bits, side] of VIEWS)
    it(`strikes whoever the crosshair is on, with nothing near behind them (${name})`, () => {
      // It bursts on them, not on the yard's far wall: with the crosshair on their middle, and on either arm.
      for (const metres of [8, 15, 25]) for (const off of [-0.25, 0, 0.25]) {
        const last = fly(bits, side, () => ({ x: 4 + metres, y: 1.1, z: 8 + off }), yard(), undefined, metres).at(-1)!;
        expect([metres, off, last.pos.x < 4 + metres]).toEqual([metres, off, true]);
      }
    });

  it('a post beside and behind you, that only the camera sees, does not call it back', () => {
    for (const [, bits, side] of VIEWS.slice(0, 3)) {
      // 0.3 m thick, 1.1 m behind and 0.65 m to the camera's side: its line meets the post before it passes you.
      const post = { ...wallBeside(1), position: [2.9, 0, 8 - side! * 0.65], size: [0.3, 4, 0.3] } as MapEntity;
      const path = fly(bits, side, () => ({ x: 43.4, y: 1.4, z: 8 }), yard(post));
      expect(path.every((r) => r.vel.x > 0)).toBe(true);
      expect(path.at(-1)!.pos.x).toBeGreaterThan(40);
    }
  });

  it('beside a wall that brings the camera nearer too (either shoulder)', () => {
    for (const [, bits, side] of VIEWS.slice(0, 2)) {
      const mark = { x: 43.4, y: 1.4, z: 8 };
      const last = fly(bits, side, () => mark, yard(wallBeside(side!))).at(-1)!;
      expect(Math.hypot(last.pos.y - mark.y, last.pos.z - mark.z)).toBeLessThan(0.15);
    }
  });

  it('in first person is steered as before, to the last digit', () => {
    const rate = GUIDED.projectile!.guided!.turnRate;
    let ticks = 0;
    fly(0, null, (t) => ({ x: 43.4, y: 1.2 + 0.5 * Math.sin(t / 9), z: 8 + 4 * Math.sin(t / 17) }), yard(), (m, me, was, now, view) => {
      // guide() as it stood, from the eye.
      const eye = inside(m).eyeOf(me);
      const look = viewDirection(view.yaw, view.pitch);
      const to = sub(add(eye, scale(look, m.physics.raycastWorld(eye, look, 300) ?? 300)), was.pos);
      const d = hypot(to.x, to.y, to.z);
      if (d < 0.5) return;
      const speed = hypot(was.vel.x, was.vel.y, was.vel.z);
      const k = Math.min(1, rate * TICK_DT);
      expect(now.vel).toEqual(scale(normalize(add(scale(was.vel, (1 - k) / speed), scale(to, k / d))), speed));
      ticks++;
    });
    expect(ticks).toBeGreaterThan(100);
  });
});
