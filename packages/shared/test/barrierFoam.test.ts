/**
 * The Barrier Foam Cannon's rule (group 2; docs/weapons/2026-12-22-group2-choices.md, cases B1 to B19): a glob that sets
 * as a wall on the sandbags' code, neutral, two standing for each player, its charge back when it can't set.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, BUTTON_USE, DEFAULT_TDM_RULES, getWeapon, initPhysics, weaponCode, type CoverSnapshot, type MapDocument, type MapEntity, type SnapshotMessage } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { SnapshotBinaryDecoder, SnapshotBinaryEncoder } from '../src/net/snapshotBinary.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const FOAM = 'core.barrier_foam';
const code = (id = FOAM) => weaponCode(getWeapon(id));
const rules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0 };

interface CoverInner {
  id: number;
  kind: number;
  pos: Vec3;
  yaw: number;
  health: number;
  half: Vec3;
}
interface Inner {
  covers: CoverInner[];
  splash(at: Vec3, radius: number, damage: number, edge: number, owner: Combatant | null, weapon: string, selfScale: number): void;
  damageMountBody(handle: number, amount: number, attacker: Combatant | null): boolean;
  spreadDir(dir: Vec3, spread: number): Vec3;
}
const inner = (m: Match) => m as unknown as Inner;

/** A 40 by 16 m walled yard, its only start point in the corner. */
const yard = (entities: MapEntity[] = []): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  return { ...map, entities: [...map.entities, ...entities] };
};
const at = (c: Combatant, x: number, z: number, y = 0) => (c.move = { pos: { x, y, z }, velY: 0, grounded: true });
const give = (c: Combatant, id: string) => {
  const def = getWeapon(id);
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
};
let seq = 0;
const press = (m: Match, c: Combatant, buttons: number, ticks: number) => {
  for (let i = 0; i < ticks; i++) {
    m.queueInputs(c.slot, [{ seq: ++seq, buttons, forward: 0, right: 0, yaw: c.yaw, pitch: c.pitch } as never]);
    m.step();
  }
};
const steps = (m: Match, n: number) => {
  for (let i = 0; i < n; i++) m.step();
};
const mag = (c: Combatant) => c.weapons.get(code())!.mag;
const foams = (m: Match) => inner(m).covers.filter((c) => c.kind === code());

function yardWith(entities: MapEntity[] = []) {
  const match = new Match(yard(entities), rules);
  const me = match.addHuman('me')!;
  const others = [match.addHuman('b')!, match.addHuman('c')!, match.addHuman('d')!];
  steps(match, 3);
  const foe = others.find((c) => match.hostile(me, c))!;
  const mate = others.find((c) => !match.hostile(me, c))!;
  others.forEach((c, i) => at(c, 30, 2 + i * 2));
  inner(match).spreadDir = (d) => d;
  me.weapons.clear();
  give(me, 'core.pistol');
  give(me, FOAM);
  at(me, 10, 8);
  me.yaw = Math.PI / 2;
  me.pitch = 0;
  return { match, me, foe, mate };
}
/** One shot, and the time for it to land. */
const fire = (m: Match, c: Combatant) => {
  press(m, c, BUTTON_FIRE, 1);
  press(m, c, 0, 60);
};

describe('the Barrier Foam Cannon', () => {
  it('sets a wall 2 by 1 m with 120 health where the glob lands, square to the shooter, with its own kind and no planter', () => {
    const { match, me } = yardWith();
    fire(match, me);
    expect(foams(match)).toHaveLength(1);
    const f = foams(match)[0]!;
    expect(f.half).toMatchObject({ x: 1, y: 0.5 });
    expect(f.health).toBe(120);
    expect(f.yaw).toBeCloseTo(Math.PI / 2);
    expect(f.pos.x).toBeGreaterThan(14);
    expect(mag(me)).toBe(3);
    const snap = { t: 'snapshot', ack: 0, ...match.snapshot([]) } as SnapshotMessage;
    const row = snap.cv![0]! as CoverSnapshot;
    expect(row.slice(5)).toEqual([100, code()]);
    // The row travels as it is in the binary snapshot.
    expect(new SnapshotBinaryDecoder().decode(new SnapshotBinaryEncoder().encode(snap)!)!.cv).toEqual(snap.cv);
  });

  it('stops everybody\'s shots alike, from both sides, and loses the same (B1, B2)', () => {
    const lost: number[] = [];
    for (const who of ['me', 'foe', 'mate'] as const) for (const side of [-3, 3]) {
      const w = yardWith();
      fire(w.match, w.me);
      const f = foams(w.match)[0]!;
      const c = w[who];
      const behind = who === 'foe' ? w.me : w.foe;
      at(c, f.pos.x + side, f.pos.z);
      at(behind, f.pos.x - side, f.pos.z);
      c.yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      // Level at the wall's upper half from standing height.
      c.pitch = -Math.atan2(1.62 - 0.6, 3);
      c.weapons.clear();
      give(c, 'core.pistol');
      press(w.match, c, 0, 2);
      const health = behind.health;
      press(w.match, c, BUTTON_FIRE, 1);
      press(w.match, c, 0, 3);
      lost.push(120 - f.health);
      expect(behind.health).toBe(health);
    }
    expect(lost[0]).toBeGreaterThan(0);
    for (const l of lost) expect(l).toBeCloseTo(lost[0]!, 5);
  });

  it('stands with 1 health left and breaks with the next, whoever\'s damage it was (B3, B4)', () => {
    const { match, me, foe } = yardWith();
    fire(match, me);
    const f = foams(match)[0]!;
    const body = (f as unknown as { bodies: { handle: number }[] }).bodies[0]!.handle;
    inner(match).damageMountBody(body, 60, me);
    inner(match).damageMountBody(body, 59, foe);
    expect(foams(match)).toHaveLength(1);
    inner(match).damageMountBody(body, 1, me);
    expect(foams(match)).toHaveLength(0);
    expect(match.snapshot([]).cv ?? []).toHaveLength(0);
  });

  it('a blast hurts it one and a half times, as it does sandbags (B6)', () => {
    const { match, me } = yardWith();
    fire(match, me);
    const f = foams(match)[0]!;
    inner(match).splash({ x: f.pos.x, y: f.pos.y + 0.5, z: f.pos.z }, 4, 40, 40, null, 'core.launcher', 1);
    expect(f.health).toBeCloseTo(60);
  });

  it('a third takes away the shooter\'s oldest and nobody else\'s, before the shared limit (B8, B9)', () => {
    const { match, me, mate } = yardWith();
    give(mate, FOAM);
    at(mate, 4, 13);
    mate.yaw = Math.PI / 2;
    fire(match, mate);
    const ids: number[] = [];
    for (const z of [3, 8, 13]) {
      at(me, 12, z);
      fire(match, me);
      ids.push(Math.max(...foams(match).map((c) => c.id)));
    }
    const left = foams(match).map((c) => c.id);
    expect(left).toHaveLength(3);
    expect(left).not.toContain(ids[0]);
    expect(left).toEqual(expect.arrayContaining([ids[1], ids[2]]));
    // Sixteen stand already, the oldest somebody else's: a third of yours costs you yours, not theirs.
    const other = inner(match).covers.find((c) => !ids.includes(c.id))!;
    while (inner(match).covers.length < 16) inner(match).covers.push({ ...other, id: 1000 + inner(match).covers.length, kind: 0, bodies: [] } as never);
    at(me, 12, 5.5);
    me.weapons.get(code())!.mag = 4;
    fire(match, me);
    expect(inner(match).covers).toContain(other);
    expect(inner(match).covers).toHaveLength(16);
  });

  it('gives the charge back where somebody stands, to the cannon also when it is no longer in the hand (B15)', () => {
    const { match, me, foe } = yardWith();
    fire(match, me);
    const spot = foams(match)[0]!.pos;
    inner(match).covers.length = 0;
    const w = yardWith();
    at(w.foe, spot.x, spot.z);
    expect(foe).toBeDefined();
    press(w.match, w.me, BUTTON_FIRE, 1);
    expect(mag(w.me)).toBe(3);
    w.me.current = code('core.pistol');
    w.me.throwable = null;
    steps(w.match, 60);
    expect(foams(w.match)).toHaveLength(0);
    expect(mag(w.me)).toBe(4);
    // Its own charge: no sandbag comes of it.
    expect(w.me.throwable).toBeNull();
  });

  it('gives the charge back over the void and on what moves, and doesn\'t set there (B16)', () => {
    const { match, me } = yardWith();
    fire(match, me);
    const spot = { ...foams(match)[0]!.pos };
    // On a parked vehicle's roof.
    const v = yardWith([{ id: 'car', kind: 'mount', model: 'troop_truck', position: [spot.x, 0, spot.z], yaw: 0, respawnSeconds: null } as never]);
    fire(v.match, v.me);
    expect(foams(v.match)).toHaveLength(0);
    expect(mag(v.me)).toBe(4);
    // Off the edge, nothing under it.
    const tiles = [{ id: 'p', tile: 'core.platform', x: 0, y: 0, z: 0, rotation: 0 as const }];
    const deck = new Match(makeMap(tiles, [[0, 0, 0]]), rules);
    const c = deck.addHuman('me')!;
    steps(deck, 3);
    c.weapons.clear();
    give(c, FOAM);
    c.yaw = Math.PI / 2;
    c.pitch = 0.2;
    press(deck, c, BUTTON_FIRE, 1);
    expect(mag(c)).toBe(3);
    steps(deck, 200);
    expect(foams(deck)).toHaveLength(0);
    expect(mag(c)).toBe(4);
  });

  it('doesn\'t set on a start point (B13)', () => {
    const { match, me } = yardWith();
    const start = (match as unknown as { spawnPoints: { pos: Vec3 }[] }).spawnPoints[0]!.pos;
    for (const c of match.combatants()) if (c !== me) at(c, 30, 12);
    at(me, start.x + 5, start.z);
    me.yaw = -Math.PI / 2;
    me.pitch = -0.32;
    fire(match, me);
    for (const f of foams(match)) expect(Math.hypot(f.pos.x - start.x, f.pos.z - start.z)).toBeGreaterThan(1.3);
    // (Aimed so that it lands on it.)
    expect(foams(match)).toHaveLength(0);
    expect(mag(me)).toBe(4);
  });

  it('can\'t be taken back with Use', () => {
    const { match, me } = yardWith();
    fire(match, me);
    const f = foams(match)[0]!;
    at(me, f.pos.x - 1, f.pos.z);
    me.weapons.delete(code());
    me.current = code('core.pistol');
    press(match, me, BUTTON_USE, 3);
    expect(foams(match)).toHaveLength(1);
    expect(me.weapons.has(code())).toBe(false);
  });

  it('has four charges, one back every 8 s', () => {
    const { match, me } = yardWith();
    me.weapons.get(code())!.mag = 0;
    press(match, me, 0, 8 * 60 - 1);
    expect(mag(me)).toBe(0);
    press(match, me, 0, 1);
    expect(mag(me)).toBe(1);
    press(match, me, 0, 3 * 8 * 60 + 60);
    expect(mag(me)).toBe(4);
  });

  it('stays when its shooter leaves (B17)', () => {
    const { match, me } = yardWith();
    fire(match, me);
    match.remove(me.slot);
    steps(match, 5);
    expect(foams(match)).toHaveLength(1);
  });
});
