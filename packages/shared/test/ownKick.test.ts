import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_CAMERA_ROOM, BUTTON_FIRE, BUTTON_SHOULDER_LEFT, BUTTON_THIRD_PERSON, DEFAULT_DEATHMATCH_RULES, WEAPONS_BY_SLOT, getWeapon, gunplayOf, initPhysics,
  kickOf, lookAngles, thirdPersonCamera, weaponCode, type RoomQuery, type Vec3,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * PROJ-OWN-KICK: a round's kick is for the next one (Match.fireNow), but a gun that launches what it fires worked its aim
 * out anew after the kick, and by where enemies are now instead of where the shooter saw them. A crossbow bolt left 0.02
 * rad over the crosshair, 30 cm at 15 m. Here with spread off: the way each round leaves, to a tenth of a milliradian.
 */
type Round = { vel: Vec3 };
type Inside = { eyeOf(c: Combatant): Vec3; worldRoom: RoomQuery; projectiles: Round[]; spreadDir(d: Vec3, s: number): Vec3 };
const inside = (m: Match) => m as unknown as Inside;
const RIGHT = BUTTON_THIRD_PERSON | BUTTON_CAMERA_ROOM;
const VIEWS = [
  ['in first person', 0, null],
  ['over the right shoulder', RIGHT, 1],
  ['over the left shoulder', RIGHT | BUTTON_SHOULDER_LEFT, -1],
] as const;
/** The guns that launch and kick. */
const KICKERS = WEAPONS_BY_SLOT.filter((w) => w.kind === 'projectile' && gunplayOf(w).kick).map((w) => w.id);

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A 48 x 16 m yard, walled round; you at its west end, `foe` where you put them. */
function yard(id: string) {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const m = new Match(makeMap(tiles, [[0, 0, 4], [30, 0, 4]]), { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 }, 3);
  const me = m.addHuman('me')!;
  const foe = m.addHuman('foe')!;
  for (let i = 0; i < 5; i++) m.step();
  const def = getWeapon(id);
  me.weapons.set(weaponCode(def), { def, mag: Math.max(4, def.magazine), reserve: 0, alt: 0, heat: 0 } as never);
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  inside(m).spreadDir = (d) => d;
  let seq = 0;
  /** One tick with these buttons and view: the rounds that left in it, as they left, and the kick in the gun then. */
  const tick = (buttons: number, view: { yaw: number; pitch: number }, at: { foe: Vec3; viewTick?: number }) => {
    me.health = foe.health = 100;
    me.move = { pos: { x: 4, y: 0, z: 8 }, velY: 0, grounded: true };
    foe.move = { pos: at.foe, velY: 0, grounded: true };
    m.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, ...view, buttons, ...(at.viewTick !== undefined ? { viewTick: at.viewTick } : {}) }]);
    const left: { yaw: number; pitch: number; rp: number; ry: number; shots: number }[] = [];
    const list = inside(m).projectiles;
    list.push = (...rounds: Round[]) => {
      for (const r of rounds) left.push({ ...lookAngles({ x: 0, y: 0, z: 0 }, r.vel), rp: me.gun.rp, ry: me.gun.ry, shots: me.gun.shots });
      return Array.prototype.push.apply(list, rounds);
    };
    m.step();
    return left;
  };
  /** The view that puts the crosshair on `p`. */
  const onto = (p: Vec3, bits: number, side: number | null) => {
    const eye = inside(m).eyeOf(me);
    let v = lookAngles(eye, p);
    if (side === null) return v;
    for (let k = 0; k < 40; k++) v = lookAngles(thirdPersonCamera((o, d, max) => m.physics.raycastWorld(o, d, max), eye, v.yaw, v.pitch, side, inside(m).worldRoom).pos, p);
    return v;
  };
  return { m, me, def, tick, onto, eye: () => inside(m).eyeOf(me) };
}

/** Milliradians between two ways, up and aside. */
const off = (a: { yaw: number; pitch: number }, b: { yaw: number; pitch: number }) => [Math.round((a.pitch - b.pitch) * 1e4) / 10 + 0, Math.round((a.yaw - b.yaw) * 1e4) / 10 + 0];
const AWAY = { x: 4, y: 0, z: 14 };

describe('a gun that launches what it fires', () => {
  it('seven of them kick', () => expect([...KICKERS].sort()).toEqual(['core.blaster_x42', 'core.crossbow', 'core.harpoon_bolter', 'core.heart_taser', 'core.hornet', 'core.scorpio_carbine', 'core.stormvolt']));

  for (const id of KICKERS)
    for (const [name, bits, side] of VIEWS)
      it(`${id}: the round leaves for where the crosshair is, its own kick is the next one's (${name})`, () => {
        const g = yard(id);
        // The far wall, a little up.
        const mark = { x: 43.9, y: 2.2, z: 8 };
        let view = { yaw: Math.PI / 2, pitch: 0 };
        for (let i = 0; i < 40; i++) {
          g.tick(bits, view, { foe: AWAY });
          view = g.onto(mark, bits, side);
        }
        const want = lookAngles(g.eye(), side === null ? mark : { ...mark, x: 44 });
        const kick = gunplayOf(g.def).kick!;
        const rounds: ReturnType<typeof g.tick> = [];
        for (let t = 0; t < 120 && rounds.length < 2; t++) rounds.push(...g.tick(bits | (t % 2 ? 0 : BUTTON_FIRE), view, { foe: AWAY }));
        expect(rounds.length).toBe(2);
        const [first, second] = rounds as [typeof rounds[0], typeof rounds[0]];
        const straight = side === null ? view : { ...want };
        // (In third person the crosshair's own point on the wall, within a millimetre or two of the mark.)
        const near = side === null ? 0.1 : 1;
        const [up, aside] = off(first, straight);
        expect([Math.abs(up!) <= near, Math.abs(aside!) <= near], `${up} mrad up, ${aside} aside`).toEqual([true, true]);
        // The kick itself is what it was: all of it in the gun as the round leaves.
        const k0 = kickOf(kick, 0);
        expect([first.rp, first.ry]).toEqual([k0.pitch, k0.yaw]);
        // The next round leaves with what is left of it, and not with its own.
        const k1 = kickOf(kick, second.shots - 1);
        expect(off(second, first)).toEqual([Math.round((second.rp - k1.pitch) * 1e4) / 10 + 0, Math.round((second.ry - k1.yaw) * 1e4) / 10 + 0]);
      });

  // The timing on its own: a gun without a kick (its spread is off here as well).
  for (const id of ['core.launcher', 'core.crossbow'])
    for (const [name, bits, side] of VIEWS.slice(1))
      it(`${id}: aimed at an enemy as you saw them, not as they are by the time it reaches the host (${name})`, () => {
        const g = yard(id);
        const there = { x: 10, y: 0, z: 8 };
        const mark = { x: 10, y: 1.1, z: 8 };
        let view = { yaw: Math.PI / 2, pitch: 0 };
        for (let i = 0; i < 40; i++) {
          g.tick(bits, view, { foe: there });
          view = g.onto(mark, bits, side);
        }
        const saw = g.m.tick;
        for (let i = 0; i < 6; i++) g.tick(bits, view, { foe: AWAY });
        const [round] = g.tick(bits | BUTTON_FIRE, view, { foe: AWAY, viewTick: saw });
        const kick = gunplayOf(g.def).kick;
        const k = kick ? kickOf(kick, 0) : { pitch: 0, yaw: 0 };
        // (Their kick told apart: what the first test asks.) From the eye, through the front of them the crosshair is on.
        const want = lookAngles(g.eye(), mark);
        const [up, aside] = off({ pitch: round!.pitch, yaw: round!.yaw }, want);
        expect([Math.abs(up!) < 1000 * k.pitch + 5, Math.abs(aside!) < 1000 * Math.abs(k.yaw) + 5], `${up} mrad up, ${aside} aside`).toEqual([true, true]);
      });
});
