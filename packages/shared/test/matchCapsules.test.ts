// The match keeps its players' capsules switched on, in a group nothing meets, and doesn't write a vehicle's body again
// where it already stands (PhysicsWorld.createPlayerCollider `standing`, setBoxTransform): either cost the whole world a
// step every tick (docs/coordination/2026-12-29-match-capsules). Each case is played both ways: `today` is as it was.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, BUTTON_USE, CORE_BOT_PROFILES, DEFAULT_DEATHMATCH_RULES, PhysicsWorld, TICK_RATE, buildMapGeometry, initPhysics, loadMap, rulesForMode, type MapDocument, type MapEntity, type PlayerInput, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const proto = PhysicsWorld.prototype;
const built = { capsule: proto.createPlayerCollider, transform: proto.setBoxTransform, commit: proto.commit };
type World = PhysicsWorld;
const state = (w: World) => w as unknown as { dirty: boolean };
/** The physics world as it was: capsules off, a body written whether or not it moved. */
function today(): void {
  proto.createPlayerCollider = function () {
    return built.capsule.call(this, false);
  };
  proto.setBoxTransform = function (this: World, c, center, rotation) {
    c.setTranslation(center);
    c.setRotation(rotation);
    state(this).dirty = true;
  };
}
const asBuilt = (): void => {
  proto.createPlayerCollider = built.capsule;
  proto.setBoxTransform = built.transform;
  proto.commit = built.commit;
};
afterEach(asBuilt);

const rules = { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000 };
const block = (id: string, position: [number, number, number], size: [number, number, number], extra: object = {}): MapEntity =>
  ({ id, kind: 'block', position, yaw: 0, size, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 600, health: 120, ...extra }) as MapEntity;
const buggy = (id: string, position: [number, number, number], yaw = 0, respawnSeconds: number | null = null): MapEntity => ({ id, kind: 'mount', position, model: 'troop_buggy', yaw, faction: null, respawnSeconds }) as MapEntity;
const barrel = (id: string, x: number, z: number): MapEntity =>
  ({ id, kind: 'destructible', model: 'barrel', position: [x, 0, z], yaw: 0, scale: 1, health: 60, respawnSeconds: null }) as unknown as MapEntity;

/** An open yard 40 × 32 m (x -4..36, z -4..28). */
function yard(extra: MapEntity[]): MapDocument {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  map.entities.push(...extra);
  const r = loadMap(map);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

type Body = ReturnType<PhysicsWorld['createBox']>;
interface Mount {
  body: Body;
  alive: boolean;
  wreckUntil: number;
  pos: Vec3;
  yaw: number;
  push: { x: number; z: number };
  seats: (number | null)[];
  rigid?: { pos: Vec3; q: { x: number; y: number; z: number; w: number } };
  def: { health: number; half: [number, number, number] };
}
interface Inside {
  mounts: Mount[];
  physics: World;
  damageMount(m: Mount, n: number, by: Combatant | null): void;
  splash(at: Vec3, radius: number, damage: number, edge: number, owner: Combatant | null, weapon: string, selfScale: number, knockback?: number): void;
  kill(c: Combatant, by: Combatant | null, weapon: string): void;
}
const inside = (m: Match) => m as unknown as Inside;
const n = (v: number) => v.toFixed(4);

/** Plays a buggy's story, and writes down where it and its body are after every tick, and how often the world was stepped. */
function story(map: MapDocument, ticks: number, at: (t: number, g: { match: Match; me: Combatant; m: Mount; world: Inside; input(i: Partial<PlayerInput>): void }) => void): { rows: string[]; bodies: string[]; steps: number; m: Mount; last: Vec3 } {
  const match = new Match(map, rules, 3);
  const me = match.addHuman('me')!;
  const world = inside(match);
  const m = world.mounts[0]!;
  let steps = 0;
  proto.commit = function (this: World) {
    if (state(this).dirty) steps++;
    built.commit.call(this);
  };
  let seq = 0;
  const rows: string[] = [];
  const bodies: string[] = [];
  let stood = true;
  for (let t = 0; t < ticks; t++) {
    let input: Partial<PlayerInput> = {};
    at(t, { match, me, m, world, input: (i) => (input = i) });
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: me.yaw, pitch: 0, buttons: 0, ...input }]);
    match.step();
    const c = m.body.translation();
    const q = m.body.rotation();
    rows.push([m.alive, m.pos.x, m.pos.y, m.pos.z, m.yaw].map((v) => (typeof v === 'number' ? n(v) : v)).join(' '));
    bodies.push([m.body.isEnabled(), c.x, c.y, c.z, q.x, q.y, q.z, q.w].map((v) => (typeof v === 'number' ? n(v) : v)).join(' '));
    // The body is where the vehicle is, turned as it is (alive: its own place), and what a ray meets there is that body.
    // (From the tick after it came back: on that one its body is placed, and it hasn't stood on its wheels yet.)
    const back = m.alive && !stood;
    stood = m.alive;
    if (m.alive && m.rigid && !back) {
const r = m.rigid.q;
      expect(Math.max(...[q.x - r.x, q.y - r.y, q.z - r.z, q.w - r.w].map(Math.abs)), `turned as the vehicle, tick ${t}`).toBeLessThan(1e-6);
      expect(Math.abs(c.x - m.pos.x) + Math.abs(c.z - m.pos.z), `with the vehicle, tick ${t}`).toBeLessThan(m.def.half[1] * 1.5);
      const hit = world.physics.raycastHit({ x: c.x, y: c.y + 6, z: c.z }, { x: 0, y: -1, z: 0 }, 8);
      expect(hit?.handle, `found where it stands, tick ${t}`).toBe(m.body.handle);
    }
  }
  const last = { ...m.pos };
  match.destroy();
  proto.commit = built.commit;
  return { rows, bodies, steps, m, last };
}

/** The same story as it was and as built: the same to a tenth of a millimetre, with fewer steps of the world. */
function same(map: () => MapDocument, ticks: number, at: Parameters<typeof story>[2]): ReturnType<typeof story> {
  today();
  const was = story(map(), ticks, at);
  asBuilt();
  const is = story(map(), ticks, at);
  expect(is.rows).toEqual(was.rows);
  expect(is.bodies).toEqual(was.bodies);
  expect(is.steps).toBeLessThan(was.steps);
  return is;
}

describe('a vehicle at rest is not set down again where it stands', () => {
  it('standing, then pushed, comes to rest somewhere else; the world is stepped only while something moves', () => {
    const r = same(() => yard([buggy('bug_1', [10, 0, 10])]), 600, (t, { m }) => {
      if (t === 200) m.push = { x: 5, z: 1 };
    });
    expect(Math.hypot(r.last.x - 10, r.last.z - 10)).toBeGreaterThan(0.3);
    expect(r.steps).toBeLessThan(420);
  });

  it('driven off and left', () => {
    const r = same(() => yard([buggy('bug_1', [10, 0, 10], Math.PI / 2)]), 480, (t, { me, input }) => {
      if (t === 100) me.move = { pos: { x: 10, y: 0, z: 7.6 }, velY: 0, grounded: true };
      if (t === 104) input({ buttons: BUTTON_USE });
      if (t > 110 && t < 200) input({ forward: 1, right: 0.6 });
      if (t === 300) input({ buttons: BUTTON_USE });
    });
    expect(r.last.x).toBeGreaterThan(12);
  });

  it('struck by a blast beside it', () => {
    same(() => yard([buggy('bug_1', [10, 0, 10])]), 400, (t, { world }) => {
      if (t === 200) world.splash({ x: 8, y: 0.2, z: 10 }, 7, 40, 10, null, 'core.wreck', 1, 14);
    });
  });

  it('carried up and down by a lift, and turned with nothing else changed', () => {
    const r = same(
      () =>
        yard([
          block('lift_1', [10, 0, 10], [6, 0.3, 7]),
          { id: 'mover_1', kind: 'mover', position: [10, 0, 10], yaw: 0, blocks: ['lift_1'], points: [[0, 0, 0], [0, 1.5, 0]], mode: 'pingpong', speed: 1, turnSpeed: 45, wait: 1, startActive: true } as unknown as MapEntity,
          buggy('bug_1', [10, 0.3, 10]),
        ]),
      700,
      (t, { m }) => {
        if (t === 600) m.yaw += 0.5;
      },
    );
    const ys = r.rows.map((x) => Number(x.split(' ')[2]));
    expect(Math.max(...ys)).toBeGreaterThan(1.5);
    expect(Math.min(...ys.slice(300, 600))).toBeLessThan(0.6);
  });

  it('its ground breaks away: it falls', () => {
    const r = same(() => yard([block('deck', [10, 1.5, 10], [7, 0.3, 8], { behaviour: 'breakable' }), buggy('bug_1', [10, 1.8, 10])]), 400, (t, { match, world }) => {
      if (t !== 200) return;
      const under = world.physics.raycastHit({ x: 12.9, y: 3, z: 13.5 }, { x: 0, y: -1, z: 0 }, 3)!;
      match.scenario.damageBody(under.handle, 10_000, null);
    });
    expect(Number(r.rows[190]!.split(' ')[2])).toBeGreaterThan(1.6);
    expect(r.last.y).toBeLessThan(0.3);
  });

  it('blown up, its wreck gone, back where it was placed: solid there again', () => {
    const r = same(() => yard([buggy('bug_1', [10, 0, 10], 0.4, 12)]), TICK_RATE * 14, (t, { m, world }) => {
      if (t === 120) world.damageMount(m, 10_000, null);
    });
    const off = r.bodies.map((x) => x.startsWith('false'));
    expect(off.includes(true), 'gone for a while').toBe(true);
    expect(off.at(-1), 'there again').toBe(false);
    expect(Math.hypot(r.last.x - 10, r.last.z - 10)).toBeLessThan(0.05);
  });
});

it('a body asked for again where it is costs no step; turned only, moved a hair, or moved by something else meanwhile, it is written', () => {
  const m = yard([]);
  const physics = new PhysicsWorld(buildMapGeometry(m));
  const c = physics.createBox({ x: 5, y: 1, z: 5 }, { x: 1, y: 0.5, z: 2 });
  physics.commit();
  const turn = (a: number) => ({ x: 0, y: Math.sin(a / 2) * 1.0000003, z: 0, w: Math.cos(a / 2) * 1.0000003 });
  const steps = (at: Vec3, a: number) => {
    physics.setBoxTransform(c, at, turn(a));
    const did = state(physics).dirty;
    physics.commit();
    const [t, r] = [c.translation(), c.rotation()];
    expect(Math.abs(t.x - at.x) + Math.abs(t.y - at.y) + Math.abs(t.z - at.z) + Math.abs(r.y - turn(a).y) + Math.abs(r.w - turn(a).w)).toBeLessThan(2e-6);
    return did;
  };
  const at = { x: 6, y: 1, z: 5 };
  expect(steps(at, 0.7)).toBe(true);
  expect([steps(at, 0.7), steps({ ...at }, 0.7)]).toEqual([false, false]);
  expect(steps(at, 0.71)).toBe(true);
  expect(steps({ ...at, y: 1.0001 }, 0.71)).toBe(true);
  physics.setBoxPose(c, { x: 9, y: 1, z: 5 }, 0);
  expect(steps({ ...at, y: 1.0001 }, 0.71)).toBe(true);
  physics.moveBox(c, { x: 9, y: 1, z: 5 });
  expect(steps({ ...at, y: 1.0001 }, 0.71)).toBe(true);
  physics.setBoxPose(c, { ...at, y: 1.0001 }, 2);
  expect(steps({ ...at, y: 1.0001 }, 0.71)).toBe(true);
  expect(steps({ ...at, y: 1.0001 }, 0.71)).toBe(false);
  physics.free();
});

describe("the players' capsules in the match's world", () => {
  /** What rays, sweeps and moves answer round `at`, distances only. */
  const answers = (physics: World, at: Vec3, other: Body): unknown[] => {
    const out: unknown[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const from = { x: at.x + Math.cos(a) * 1.6, y: at.y + 0.9 + Math.sin(a * 3) * 0.4, z: at.z + Math.sin(a) * 1.6 };
      const len = Math.hypot(from.x - at.x, from.y - at.y - 0.9, from.z - at.z);
      const dir = { x: (at.x - from.x) / len, y: (at.y + 0.9 - from.y) / len, z: (at.z - from.z) / len };
      const pick = (h: { dist: number } | null) => h && h.dist;
      out.push(pick(physics.raycastHit(from, dir, 3)), pick(physics.raycastHitFromInside(from, dir, 3)), pick(physics.raycastBoxes(from, dir, 3)), pick(physics.raycastNormal(from, dir, 3)), physics.raycastWorld(from, dir, 3));
    }
    out.push(physics.boxClear({ x: at.x, y: at.y + 1, z: at.z }, { x: 0.3, y: 0.3, z: 0.3 }));
    const moved = physics.moveCharacter(other, { x: at.x - 1.2, y: at.y, z: at.z }, { x: 2.4, y: 0, z: 0 });
    out.push(moved.feet.x, moved.feet.z);
    return out;
  };
  /** Nothing touches it. */
  const alone = (physics: World, c: Body): boolean => {
    let pairs = 0;
    physics.world.contactPairsWith(c, () => pairs++);
    physics.world.intersectionPairsWith(c, () => pairs++);
    return pairs === 0;
  };

  it('no query finds one and no body meets one: alive, walked through, dead, back again', () => {
    const match = new Match(yard([]), { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 30 }, 3);
    const world = inside(match);
    const [a, b] = ['a', 'b'].map((x) => match.addHuman(x)!) as [Combatant, Combatant];
    const other = world.physics.createPlayerCollider();
    const at = { x: 12, y: 0, z: 12 };
    const put = (c: Combatant, p: Vec3) => (c.move = { pos: { ...p }, velY: 0, grounded: true });
    const far = { x: 30, y: 0, z: 24 };
    const step = (k = 1) => {
      for (let i = 0; i < k; i++) match.step();
    };
    step(3);
    put(a, far);
    put(b, far);
    step(2);
    const empty = answers(world.physics, at, other);
    const looks = (what: string) => {
      // (A capsule's move alone doesn't bring the world up to date: made to, so that it is asked where they stand now.)
      state(world.physics).dirty = true;
      world.physics.commit();
      expect(answers(world.physics, at, other), what).toEqual(empty);
      for (const c of [a, b]) expect(alone(world.physics, c.collider), what).toBe(true);
    };
    put(a, at);
    put(b, at);
    let seq = 0;
    for (const c of [a, b]) match.queueInputs(c.slot, [{ seq: ++seq, forward: 0.01, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
    step();
    expect(a.collider.isEnabled()).toBe(true);
    const c = a.collider.translation();
    expect(Math.hypot(c.x - at.x, c.z - at.z), 'the capsule is there').toBeLessThan(0.1);
    looks('two on one spot');
    world.kill(a, b, 'core.wreck');
    expect(a.alive).toBe(false);
    looks('one dead');
    step(120);
    expect(a.alive, 'back').toBe(true);
    put(a, at);
    match.queueInputs(a.slot, [{ seq: ++seq, forward: 0.01, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
    step();
    looks('back again');
    match.destroy();
  });

  it('joining and leaving, bots added and taken out: as many shapes in the world as before', () => {
    const match = new Match(yard([]), rules, 3);
    const { physics } = inside(match);
    match.step();
    const count = () => physics.world.colliders.len();
    const empty = count();
    for (let round = 0; round < 3; round++) {
      const slots = [match.addHuman('a')!, match.addHuman('b')!, ...[0, 1, 2, 3].map((i) => match.addBot(`bot${i}`, CORE_BOT_PROFILES[i]!, BOT_DIFFICULTIES.normal)!)].map((c) => c.slot);
      expect(count()).toBe(empty + 6);
      for (let t = 0; t < 40; t++) match.step();
      for (const s of slots) {
        match.remove(s);
        match.step();
      }
      expect(count()).toBe(empty);
    }
    match.destroy();
  });

  it('a barrel on the move still meets them: thrown at someone, it stops at them, as it did', () => {
    const run = (someone: boolean) => {
      const match = new Match(yard([barrel('brl_1', 10, 12)]), rules, 3);
      const me = match.addHuman('me')!;
      match.step();
      const b = match.scenario.barrels.list[0]!;
      me.move = { pos: someone ? { x: 11.2, y: 0, z: 12 } : { x: 30, y: 0, z: 24 }, velY: 0, grounded: true };
      let seq = 0;
      const rows: string[] = [];
      match.scenario.barrels.push(b.i, { x: 6, y: 1, z: 0 });
      for (let t = 0; t < 90; t++) {
        match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
        match.step();
        rows.push([b.pos.x, b.pos.y, b.pos.z].map(n).join(' '));
      }
      const on = me.collider.isEnabled();
      let pairs = 0;
      inside(match).physics.commit();
      inside(match).physics.world.contactPairsWith(me.collider, () => pairs++);
      match.destroy();
      return { rows, x: Number(rows.at(-1)!.split(' ')[0]), on, pairs };
    };
    today();
    const was = run(true);
    asBuilt();
    const is = run(true);
    expect(is.rows).toEqual(was.rows);
    expect(is.on).toBe(true);
    // (Without anyone there it goes on past the place.)
    expect(run(false).x).toBeGreaterThan(is.x + 0.3);
  });
});

it('the same match, played twice, is the same to the last digit', () => {
  const r = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('st_johns');
  const random = Math.random;
  const play = () => {
    let s = 5;
    Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
    try {
      const match = new Match(r.map, { ...rulesForMode(r.map, 'core.ctf')!, scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [16, 16] } as never, 7);
      for (let i = 0; i < 32; i++) match.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
      const out: string[] = [];
      for (let t = 0; t < 1200; t++) {
        match.step();
        if (t % 10 === 0) out.push(JSON.stringify([match.slots.map((c) => c && [c.move.pos, c.health]), inside(match).mounts.map((m) => [m.pos, m.yaw])]));
      }
      match.destroy();
      return out;
    } finally {
      Math.random = random;
    }
  };
  expect(play()).toEqual(play());
}, 120_000);
