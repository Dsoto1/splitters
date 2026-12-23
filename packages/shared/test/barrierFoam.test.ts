/**
 * The Barrier Foam Cannon's rule (group 2; docs/weapons/2026-12-22-group2-choices.md, cases B1 to B19): a glob that sets
 * as a wall on the sandbags' code, neutral, two standing for each player, its charge back when it can't set.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, BUTTON_JUMP, BUTTON_USE, DEFAULT_CTF_RULES, DEFAULT_TDM_RULES, DEFAULT_TEAMS, getWeapon, initPhysics, weaponCode, type CoverSnapshot, type MapDocument, type MapEntity, type SnapshotMessage } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { SnapshotBinaryDecoder, SnapshotBinaryEncoder } from '../src/net/snapshotBinary.ts';
import type { Vec3 } from '../src/math.ts';
import { WEAPON_SET_DEFS, setCategoryPool, setMainGuns } from '../src/sim/weaponSets.ts';
import { WEAPON_CATEGORIES } from '../src/sim/weapons.ts';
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

/** A charge spent, its glob landing just there (a shot aimed there would strike what stands before it). */
const landOn = (m: Match, c: Combatant, p: Vec3) => {
  const w = c.weapons.get(code())!;
  w.mag--;
  const spec = w.def.projectile!;
  (m as unknown as { deployCover(p: unknown, at: Vec3, cover: unknown): void }).deployCover({ by: c, side: c.faction, owner: c.slot, weapon: FOAM, spec, vel: { x: 1, y: 0, z: 0 } }, p, spec.cover);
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
    const block: MapEntity = { id: 'lift', kind: 'block', position: [20, 0, 8], size: [4, 0.5, 4], yaw: 0, material: 'core.concrete', behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as never;
    const mover: MapEntity = { id: 'mv', kind: 'mover', position: [20, 0, 8], yaw: 0, blocks: ['lift'], points: [[0, 0, 0], [0, 1.7, 0]], mode: 'pingpong', speed: 1.5, turnSpeed: 45, wait: 1.5, startActive: true } as never;
    const truck: MapEntity = { id: 'car', kind: 'mount', model: 'troop_truck', position: [20, 0, 8], yaw: 0, respawnSeconds: null } as never;
    for (const [what, entities, sets] of [['a block', [block], 1], ['a block a mover carries', [block, mover], 0], ['a vehicle', [truck], 0]] as const) {
      const v = yardWith([...entities]);
      landOn(v.match, v.me, { x: 20, y: 4, z: 8 });
      expect(foams(v.match), what).toHaveLength(sets);
      expect(mag(v.me), what).toBe(sets ? 3 : 4);
    }
    // Past the map's edge, nothing under it.
    const v = yardWith();
    landOn(v.match, v.me, { x: 5000, y: 2, z: 0 });
    expect(foams(v.match)).toHaveLength(0);
    expect(mag(v.me)).toBe(4);
  });

  it('doesn\'t set on a start point (B13)', () => {
    for (const [off, sets] of [[0, 0], [1.2, 0], [2, 1]] as const) {
      const { match, me } = yardWith();
      const start = (match as unknown as { spawnPoints: { pos: Vec3 }[] }).spawnPoints[0]!.pos;
      landOn(match, me, { x: start.x + off + 0.35, y: start.y + 1, z: start.z });
      expect(foams(match), `${off} m from it`).toHaveLength(sets);
      expect(mag(me)).toBe(sets ? 3 : 4);
    }
  });

  it('foam round the start points shuts nobody in: twenty starts, each on free ground and out within 4 s (B14)', () => {
    // A corner, a wall's middle and the open, foam on two sides of each, as near as it sets.
    const doc = yard();
    const [first] = doc.entities.filter((e) => e.kind === 'spawn');
    const places: [number, number][] = [[-3.4, -3.4], [8, -3.4], [16, 4]];
    doc.entities = places.map(([x, z], i) => ({ ...first!, id: `s${i}`, position: [x, 0, z] }) as MapEntity);
    const m = new Match(doc, rules, 3);
    const [me, ...shooters] = ['me', 'b', 'c', 'd'].map((n) => m.addHuman(n)!) as [Combatant, ...Combatant[]];
    steps(m, 3);
    let stood = 0;
    let near = 0;
    for (let n = 0; n < 20; n++) {
      for (const cv of [...inner(m).covers]) (m as unknown as { removeCover(c: unknown): void }).removeCover(cv);
      at(me, 30, 8);
      shooters.forEach((c, i) => at(c, 34, 2 + i * 3));
      shooters.forEach((c, i) => {
        give(c, FOAM);
        const [x, z] = places[i]!;
        const off = 1.45 + (n % 4) * 0.15;
        landOn(m, c, { x: x + off + 0.35, y: 1, z });
        // The second one across the other way: the wall stands square to the shot.
        const w = c.weapons.get(code())!;
        w.mag--;
        const spec = w.def.projectile!;
        (m as unknown as { deployCover(p: unknown, q: Vec3, cover: unknown): void }).deployCover({ by: c, side: c.faction, owner: c.slot, weapon: FOAM, spec, vel: { x: 0, y: 0, z: 1 } }, { x, y: 1, z: z + off + 0.35 }, spec.cover);
      });
      stood += foams(m).length;
      (m as unknown as { spawn(c: Combatant): void }).spawn(me);
      const p = { ...me.move.pos };
      if (places.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 0.5)) near++;
      for (const f of foams(m)) {
        const dx = p.x - f.pos.x, dz = p.z - f.pos.z;
        const across = Math.abs(dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw)), along = Math.abs(dx * Math.sin(f.yaw) + dz * Math.cos(f.yaw));
        expect(across < f.half.x && along < f.half.z, `start ${n} inside foam`).toBe(false);
      }
      // Straight for the open yard, jumping.
      const yaw = Math.atan2(24 - p.x, 4 - p.z);
      let far = 0;
      for (let i = 0; i < 240; i++) {
        m.queueInputs(me.slot, [{ seq: ++seq, buttons: i % 40 === 20 ? BUTTON_JUMP : 0, forward: 1, right: 0, yaw, pitch: 0 } as never]);
        m.step();
        far = Math.max(far, Math.hypot(me.move.pos.x - p.x, me.move.pos.z - p.z));
      }
      expect(far, `start ${n} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBeGreaterThan(5);
    }
    expect(stood).toBeGreaterThan(60);
    expect(near).toBeGreaterThan(10);
  });

  it('a new round: every wall gone, and a cannon picked up then is full (B18)', () => {
    const { match, me } = yardWith();
    fire(match, me);
    fire(match, me);
    expect(foams(match).length).toBeGreaterThan(0);
    (match as unknown as { startRound(): void }).startRound();
    expect(foams(match)).toHaveLength(0);
    expect(match.snapshot([]).cv ?? []).toHaveLength(0);
    steps(match, 3);
    // (It is a map pickup: nobody starts the round with one.)
    expect(me.weapons.has(code())).toBe(false);
    give(me, FOAM);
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

  it('keeps its charges over a change of host', () => {
    const { match, me } = yardWith();
    me.weapons.get(code())!.mag = 2;
    const kept = match.checkpointPlayers(() => null, null).find((p) => p.name === me.name)!;
    const next = new Match(yard(), rules);
    const again = next.addHuman('me')!;
    next.restoreCombatant(again, kept);
    expect(mag(again)).toBe(2);
  });

  it('can be climbed over by anybody, on foot: jump while walking into it (B7)', () => {
    const { match, me, mate, foe } = yardWith();
    fire(match, me);
    const f = foams(match)[0]!;
    for (const c of [mate, foe, me]) {
      at(c, f.pos.x - 1.2, f.pos.z);
      c.yaw = Math.PI / 2;
      for (let i = 0; i < 90; i++) {
        match.queueInputs(c.slot, [{ seq: ++seq, buttons: i === 5 ? BUTTON_JUMP : 0, forward: 1, right: 0, yaw: c.yaw, pitch: 0 } as never]);
        match.step();
      }
      expect(c.move.pos.x).toBeGreaterThan(f.pos.x + 1);
      at(c, 30, 2 + c.slot * 2);
    }
  });

  it('on a flag\'s stand the flag can still be taken from either side (B12)', () => {
    for (const z of [-1.2, 1.2]) {
      const [red, blue] = DEFAULT_TEAMS as unknown as [{ id: string }, { id: string }];
      const doc = yard([{ id: 'flag_a', kind: 'flag', position: [20, 0, 8], yaw: 0, team: red.id } as never, { id: 'flag_b', kind: 'flag', position: [2, 0, 12], yaw: 0, team: blue.id } as never]);
      doc.metadata.supportedModes = ['core.ctf'];
      const m = new Match(doc, { ...DEFAULT_CTF_RULES, timeLimitSeconds: 900 }, 5);
      const c = m.addHuman('me', undefined, blue.id)!;
      steps(m, 3);
      while (m.phase !== 'playing') m.step();
      give(c, FOAM);
      at(c, 30, 2);
      c.yaw = 0;
      landOn(m, c, { x: 20, y: 1, z: 8.35 });
      expect(foams(m)).toHaveLength(1);
      // Walking at it from in front and from behind until the wall stops them.
      at(c, 20, 8 + z);
      c.yaw = z < 0 ? 0 : Math.PI;
      for (let i = 0; i < 40; i++) {
        m.queueInputs(c.slot, [{ seq: ++seq, buttons: 0, forward: 1, right: 0, yaw: c.yaw, pitch: 0 } as never]);
        m.step();
      }
      expect(Math.sign(c.move.pos.z - 8)).toBe(Math.sign(z));
      expect((m.mode as unknown as { flags: { team: string; carrier: number | null }[] }).flags.find((f) => f.team === red.id)!.carrier).toBe(c.slot);
    }
  });

  it('stays when its shooter leaves (B17)', () => {
    const { match, me } = yardWith();
    fire(match, me);
    match.remove(me.slot);
    steps(match, 5);
    expect(foams(match)).toHaveLength(1);
  });

  it('comes from a pickup placed on a map alone: no weapon set starts you with it or rolls it', () => {
    for (const set of Object.values(WEAPON_SET_DEFS)) {
      expect(setMainGuns(set).map((w) => w.id), `${set.id}: random main guns`).not.toContain(FOAM);
      for (const c of WEAPON_CATEGORIES) expect(setCategoryPool(set, c).map((i) => i.id), `${set.id}: ${c} pickups`).not.toContain('core.weapon_barrier_foam');
    }
  });
});
