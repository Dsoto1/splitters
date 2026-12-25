import { beforeAll, describe, expect, it } from 'vitest';
import {
  BUTTON_CAMERA_ROOM, BUTTON_SHOULDER_LEFT, BUTTON_THIRD_PERSON, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, DEFAULT_RULES, PING, PING_KIND_BASE, PING_KINDS, initPhysics, pingKindOf, thirdPersonCamera, viewDirection,
  type GameEvent, type MapEntity, type Vec3,
} from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A 40 × 16 m yard. */
const yard = () => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [30, 0, 4]]);
};
const hurt = (m: Match, victim: Combatant, by: Combatant | null, n: number, w: string, head = false) => (m as unknown as { damage: (v: Combatant, n: number, a: Combatant | null, w: string, h: boolean) => void }).damage(victim, n, by, w, head);
const say = (m: Match, c: Combatant, seq: number, s: number, yaw = Math.PI / 2, pitch = -0.2, buttons = 0) => {
  m.queueInputs(c.slot, [{ seq, forward: 0, right: 0, yaw, pitch, buttons, say: s }]);
  return m.step();
};

describe('ping wheel (sim/match.ts ping)', () => {
  it('reads its say values', () => {
    expect(pingKindOf(PING)).toBeNull();
    PING_KINDS.forEach((k, i) => expect(pingKindOf(PING_KIND_BASE + i)).toBe(k));
    expect(pingKindOf(1)).toBeUndefined();
    expect(pingKindOf(PING_KIND_BASE + PING_KINDS.length)).toBeUndefined();
  });

  it('a callout carries its kind, for the team; one too soon after the last is dropped', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] });
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    const ev = say(match, me, 1, PING_KIND_BASE + PING_KINDS.indexOf('danger')).find((e) => e.e === 'ping');
    expect(ev && ev.e === 'ping' && ev.k === 'danger' && ev.team === me.faction).toBe(true);
    // Rate-limited (0.75 s), and not read as a quick message.
    const again = say(match, me, 2, PING_KIND_BASE + PING_KINDS.indexOf('go'));
    expect(again.some((e) => e.e === 'ping' || e.e === 'say')).toBe(false);
    for (let i = 0; i < 50; i++) match.step();
    const go = say(match, me, 3, PING_KIND_BASE + PING_KINDS.indexOf('go')).find((e) => e.e === 'ping');
    expect(go && go.e === 'ping' && go.k).toBe('go');
  });

  it('an enemy in your sights is pinged as one, and the bots it is an enemy of hear it', () => {
    const match = new Match(yard(), { ...DEFAULT_DEATHMATCH_RULES });
    const me = match.addHuman('me')!;
    const foe = match.addHuman('foe')!;
    for (let i = 0; i < 5; i++) match.step();
    me.move = { pos: { x: 5, y: 0, z: 8 }, velY: 0, grounded: true };
    foe.move = { pos: { x: 15, y: 0, z: 8 }, velY: 0, grounded: true };
    // Facing +x: yaw = atan2(dx, dz) with dz = 0.
    const ev = say(match, me, 1, PING, Math.PI / 2, -0.05).find((e) => e.e === 'ping');
    expect(ev && ev.e === 'ping' && ev.t === foe.slot && ev.k === 'enemy').toBe(true);
    const noises = (match as unknown as { noises: { by: number; range: number }[] }).noises;
    expect(noises.some((n) => n.by === foe.slot && n.range >= 60)).toBe(true);
  });
});

/** PING-THIRD-PERSON: the mark went along the eye's line, which in third person runs 0.6 m beside the crosshair's. */
describe('ping in third person (sim/match.ts aimAt)', () => {
  const RIGHT = BUTTON_THIRD_PERSON | BUTTON_CAMERA_ROOM;
  const LEFT = RIGHT | BUTTON_SHOULDER_LEFT;
  /** You in the middle of the yard's west end and an enemy ten metres east, `side` m to the right of your eye's line east; what your ping marks. */
  function ping(buttons: number, side: number | null, yaw = Math.PI / 2, pitch = -0.05, kind = PING, map = yard()) {
    const match = new Match(map, { ...DEFAULT_DEATHMATCH_RULES });
    const me = match.addHuman('me')!;
    const foe = side === null ? null : match.addHuman('foe')!;
    for (let i = 0; i < 5; i++) match.step();
    me.move = { pos: { x: 5, y: 0, z: 4 }, velY: 0, grounded: true };
    if (foe) foe.move = { pos: { x: 15, y: 0, z: 4 - side! }, velY: 0, grounded: true };
    say(match, me, 1, 0, yaw, pitch, buttons);
    const eye = (match as unknown as { eyeOf(c: Combatant): Vec3 }).eyeOf(me);
    const ev = say(match, me, 2, kind, yaw, pitch, buttons).find((e) => e.e === 'ping');
    if (ev?.e !== 'ping') throw new Error('no ping');
    const at: Vec3 = { x: ev.p[0], y: ev.p[1], z: ev.p[2] };
    return { at, foe: foe !== null && ev.t === foe.slot, eye };
  }
  /** Where the crosshair's line meets the ground. */
  function ground(from: Vec3, yaw: number, pitch: number): Vec3 {
    const d = viewDirection(yaw, pitch);
    const t = -from.y / d.y;
    return { x: from.x + d.x * t, y: 0, z: from.z + d.z * t };
  }

  for (const [name, buttons, side] of [['over the right shoulder', RIGHT, 1], ['over the left shoulder', LEFT, -1], ['from an older page', BUTTON_THIRD_PERSON, 1], ['in first person, as before', 0, null]] as const)
    it(`marks the spot the crosshair is on (${name})`, () => {
      for (const yaw of [Math.PI / 2, 1.2]) {
        const p = ping(buttons, null, yaw, -0.2, PING_KIND_BASE + PING_KINDS.indexOf('danger'));
        const want = ground(side === null ? p.eye : thirdPersonCamera(() => null, p.eye, yaw, -0.2, side).pos, yaw, -0.2);
        expect(Math.hypot(p.at.x - want.x, p.at.y - want.y, p.at.z - want.z)).toBeLessThan(0.02);
      }
    });

  it('an enemy the crosshair is on is pinged as one, and nobody it is beside', () => {
    // The crosshair's line: 0.6 m to the right of the eye's, or to the left.
    expect([1, 0, -0.5].map((side) => ping(RIGHT, side).foe)).toEqual([true, true, false]);
    expect([-1, 0, 0.5].map((side) => ping(LEFT, side).foe)).toEqual([true, true, false]);
    // In first person as before.
    expect([-1, -0.5, 0, 0.5, 1].map((side) => ping(0, side).foe)).toEqual([false, true, true, true, false]);
  });

  it('past a corner that hides them from your eye, not from the camera, an enemy the crosshair is on is pinged', () => {
    // A wall a step before you, its end 0.3 m to the right of your eye: the camera over the right shoulder looks past it.
    const wall: MapEntity = { id: 'wall', kind: 'block', position: [5.9, 0, 5.7], size: [0.3, 3, 4], yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as MapEntity;
    const map = { ...yard(), entities: [...yard().entities, wall] };
    expect([RIGHT, LEFT, 0].map((buttons) => ping(buttons, buttons === RIGHT ? 0.6 : 0, Math.PI / 2, -0.05, PING, map).foe)).toEqual([true, false, false]);
  });
});

describe('death recap (sim/match.ts recap)', () => {
  it('the person who went down hears who did it, with what, and the damage by source', () => {
    const match = new Match(yard(), { ...DEFAULT_DEATHMATCH_RULES });
    const me = match.addHuman('me')!;
    const foe = match.addHuman('foe')!;
    const bot = match.addBot('bot', CORE_BOT_PROFILES[0]!)!;
    for (let i = 0; i < 5; i++) match.step();
    me.armor = 0;
    hurt(match, me, bot, 20, 'core.smg');
    hurt(match, me, foe, 30, 'core.rifle', true);
    hurt(match, me, foe, 30, 'core.rifle');
    hurt(match, me, null, 5, 'core.fall');
    const events: GameEvent[] = [];
    hurt(match, me, foe, 200, 'core.rifle');
    events.push(...match.step());
    const r = events.find((e) => e.e === 'recap');
    expect(r && r.e === 'recap').toBe(true);
    if (r?.e !== 'recap') return;
    expect(r.s).toBe(me.slot);
    expect(r.k).toBe(foe.slot);
    expect(r.w).toBe('core.rifle');
    expect(r.hp).toBeGreaterThan(0);
    const rifle = r.d.find((d) => d[0] === foe.slot && d[1] === 'core.rifle')!;
    expect(rifle[3]).toBe(3);
    expect(rifle[4]).toBe(1);
    expect(r.d[0]).toBe(rifle);
    expect(r.d.some((d) => d[0] === bot.slot && d[1] === 'core.smg' && d[2] > 0)).toBe(true);
    expect(r.d.some((d) => d[0] === -1)).toBe(true);
    // No more than they had: the killing blow counts what it took.
    expect(r.d.reduce((n, d) => n + d[2], 0)).toBeLessThanOrEqual(me.maxHealth + 1);
    // Bots get none.
    hurt(match, bot, me, 500, 'core.rifle');
    expect(match.step().some((e) => e.e === 'recap')).toBe(false);
  });
});
