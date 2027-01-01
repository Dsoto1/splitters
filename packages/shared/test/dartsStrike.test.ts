// DARTS-STRIKE (the owner's yes, 24 December 2026): what sticks to or bounces off a surface hurts the thing it strikes, as a bullet
// does: once, at its first strike. docs/weapons/2026-12-24-darts-strike.md.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_ALT, BUTTON_FIRE, CORE_WEAPONS, DEFAULT_FORTS_RULES, DEFAULT_TDM_RULES, FORT_COMBAT, PLAYER, SnapshotDecoder, SnapshotStream, THROWABLE_DEFS, encodeSnapshots, getWeapon, initPhysics, loadMap, weaponCode, type MapDocument } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

const rules = { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100000, scoreLimit: 0, timeLimitSeconds: 0 };
const X = 20;
const Z = 8;
const at = [X, 0, Z];
const HEALTH = 10000;

/** What each deals in one pull, every round of it striking. */
const DARTS: Record<string, number> = {
  'core.crossbow': 100, 'core.flechette_launcher': 39, 'core.scorpio_carbine': 55, 'core.harpoon_bolter': 90,
  'core.flak': 91, 'core.nailgun': 11, 'core.frost_bore': 84, 'core.spear': 250,
};

function yard(...entities: unknown[]): any {
  const tiles = [];
  for (let x = 0; x < 5; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  const map = makeMap(tiles as any, [[0, 0, 0]]) as MapDocument;
  map.entities.push(...(entities as any[]));
  return new Match(map, rules, 1) as any;
}
const block = (o: object = {}) => ({ id: 't', kind: 'block', position: at, size: [1, 2, 3], yaw: 0, material: null, tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: HEALTH, ...o });
const thing = (model: string, health = HEALTH) => ({ id: 't', kind: 'destructible', model, position: at, yaw: 0, health, explosiveOnly: false });
const mount = (model: string) => ({ id: 't', kind: 'mount', model, position: at, yaw: 0, faction: null, respawnSeconds: null });

function cover(m: any, c: any, id: string): void {
  const spec = id === 'sandbag' ? ((THROWABLE_DEFS as any).sandbag.projectile ?? (THROWABLE_DEFS as any).sandbag) : (getWeapon(id) as any).projectile;
  // (Square to whoever sets it.)
  c.yaw = Math.PI / 2;
  m.deployCover({ by: c, side: c.faction, owner: c.slot, weapon: id, spec, vel: { x: 1, y: 0, z: 0 } }, { x: X, y: 0.3, z: Z }, spec.cover);
  m.covers[0].health = m.covers[0].max = HEALTH;
}

/** `gun` in hand 7.5 m west of (X, Z), aimed `h` up it; one pull, and what comes of it in 1.7 s. */
function pull(m: any, c: any, gun: string, h: number, from = 7.5, ticks = 100): any[] {
  const def = getWeapon(gun) as any;
  m.spreadDir = (d: unknown) => d;
  c.weapons.clear();
  c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 });
  c.current = weaponCode(def);
  c.raiseTicks = 0;
  c.move = { pos: { x: X - from, y: c.move.pos.y, z: Z }, velY: 0, grounded: true };
  m.step();
  c.move = { pos: { x: X - from, y: c.move.pos.y, z: Z }, velY: 0, grounded: true };
  const pitch = -Math.atan2(PLAYER.eyeHeight - h, from);
  const seen = new Map<number, any>();
  for (let i = 0; i < ticks; i++) {
    const buttons = gun === 'core.spear' ? (i < 40 ? BUTTON_ALT : 0) : i < 1 ? BUTTON_FIRE : 0;
    m.queueInputs(c.slot, [{ seq: (c.lastSeq ?? 0) + 1, buttons, forward: 0, right: 0, yaw: Math.PI / 2, pitch }]);
    m.step();
    for (const p of m.projectiles) seen.set(p.id, p);
  }
  return [...seen.values()];
}
const first = (m: any) => [...m.scenario.destructibles.values()][0];

const THINGS: { name: string; scale: number; h: number; open: () => any; set?: (m: any, c: any) => void; hp: (m: any) => number }[] = [
  { name: 'sandbags', scale: 1, h: 0.5, open: () => yard(), set: (m, c) => cover(m, c, 'sandbag'), hp: (m) => m.covers[0].health },
  { name: 'barrier foam', scale: 1, h: 0.5, open: () => yard(), set: (m, c) => cover(m, c, 'core.barrier_foam'), hp: (m) => m.covers[0].health },
  { name: 'ammo box set down', scale: 1, h: 0.25, open: () => yard(), set: (m, c) => { const b = m.addBox('deployed', { x: X, y: 0, z: Z }, 0, c.slot); b.health = b.max = HEALTH; }, hp: (m) => m.boxes[0].health },
  // (By what they are made of, as a bullet: MATERIAL_BALLISTICS.destruction.)
  { name: 'breakable block', scale: 0.4, h: 1, open: () => yard(block()), hp: (m) => first(m).health },
  { name: 'crate', scale: 1.5, h: 0.5, open: () => yard(thing('crate')), hp: (m) => first(m).health },
  { name: 'barrel', scale: 0.8, h: 0.5, open: () => yard(thing('barrel')), hp: (m) => first(m).health },
  // (Armour as against a bullet, not a blast.)
  { name: 'jeep', scale: 1, h: 0.8, open: () => yard(mount('gun_jeep')), hp: (m) => m.mounts[0].health },
  { name: 'tank', scale: 0.1, h: 0.8, open: () => yard(mount('tank')), hp: (m) => m.mounts[0].health },
  { name: 'sentry', scale: 1, h: 0.8, open: () => yard(mount('sentry')), hp: (m) => m.mounts[0].health },
];

describe('what sticks or bounces hurts what it strikes, as a bullet does', () => {
  beforeAll(async () => {
    await initPhysics();
    await initNavigation();
  });

  it('these eight are all there are: they stick or bounce, hurt people on impact and have no blast of their own', () => {
    const all = (Object.values(CORE_WEAPONS) as any[]).flatMap((w) => [[w.id, w.projectile], [w.id, w.alt?.projectile]]);
    const found = all.filter(([, p]) => p?.impactDamage && !p.splashRadius && (p.sticky || p.bounce !== undefined)).map(([id]) => id);
    expect(found.sort()).toEqual(Object.keys(DARTS).sort());
  });

  for (const t of THINGS) {
    it(`${t.name}`, () => {
      const got: Record<string, number> = {};
      const want: Record<string, number> = {};
      for (const [gun, dealt] of Object.entries(DARTS)) {
        const m = t.open();
        const c = m.addHuman('me');
        for (let i = 0; i < 3; i++) m.step();
        t.set?.(m, c);
        m.step();
        if (m.mounts[0]) m.mounts[0].health = HEALTH;
        const before = t.hp(m);
        pull(m, c, gun, t.h);
        got[gun] = Math.round((before - t.hp(m)) * 10) / 10;
        want[gun] = Math.round(dealt * t.scale * 10) / 10;
        m.destroy();
      }
      expect(got).toEqual(want);
    });
  }

  it('Fort Wars pieces keep the scale of what they are made of', () => {
    const doc = (loadMap(readFileSync(new URL('../../../maps/fort_meadow.json', import.meta.url), 'utf8')) as any).map;
    const m = new Match(doc, { ...DEFAULT_FORTS_RULES, fortBuildSeconds: 1, fortCombatSeconds: 600, fortCycles: 2 } as any, 1) as any;
    const c = m.addHuman('me');
    m.addHuman('foe');
    for (let i = 0; i < 2000 && m.mode.phase !== FORT_COMBAT; i++) m.step();
    m.spreadDir = (d: unknown) => d;
    let seq = 0;
    for (const [kind, scale] of [['wall', 0.5], ['metal_wall', 0.15], ['sandbags', 0.3]] as const) {
      const piece = m.mode.stand(1 - m.mode.teamIndex(c.faction), kind, 1, { x: -3, y: -0.1, z: 45 }, -1, 5000);
      m.physics.commit();
      for (const [gun, dealt] of Object.entries(DARTS)) {
        c.alive = true;
        c.move = { pos: { x: -9, y: -0.1, z: 45 }, velY: 0, grounded: true };
        const def = getWeapon(gun) as any;
        c.weapons.clear();
        c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: def.reserveMax, alt: def.alt?.max ?? 0 });
        c.current = weaponCode(def);
        c.raiseTicks = 0;
        const before = piece.health;
        const pitch = -Math.atan2(PLAYER.eyeHeight - 0.5, 6);
        for (let i = 0; i < 100; i++) {
          c.health = 100; // (Its own flak comes back at it.)
          m.queueInputs(c.slot, [{ seq: ++seq, buttons: gun === 'core.spear' ? (i < 40 ? BUTTON_ALT : 0) : i < 1 ? BUTTON_FIRE : 0, forward: 0, right: 0, yaw: Math.PI / 2, pitch }]);
          m.step();
        }
        m.projectiles = [];
        expect(before - piece.health, `${gun} at ${kind}`).toBeCloseTo(dealt * scale, 6);
      }
      m.mode.removePiece(piece);
    }
    m.destroy();
  });

  it('only the first strike counts: a nail off a wall takes nothing off what it meets next', () => {
    const m = yard();
    const c = m.addHuman('me');
    for (let i = 0; i < 3; i++) m.step();
    cover(m, c, 'sandbag');
    const cv = m.covers[0];
    const [nail] = pull(m, c, 'core.nailgun', PLAYER.eyeHeight, 3, 1);
    c.move.pos = { x: 4, y: 0, z: 20 };
    for (const bounces of [1, undefined]) {
      // Straight at the bags, having struck something before, or nothing.
      m.projectiles = [{ ...nail, bounces, age: 30, ticksLeft: 60, pos: { x: cv.pos.x - 3, y: 0.5, z: cv.pos.z }, vel: { x: 60, y: 0, z: 0 } }];
      const before = cv.health;
      for (let i = 0; i < 20; i++) m.step();
      expect(before - cv.health, `after ${bounces ?? 0} bounces`).toBe(bounces ? 0 : 11);
    }
    m.destroy();
  });

  it('whoever fired it gets the barrel\'s blast to their name, and a boost counts as for a bullet', () => {
    const m = yard(thing('crate'));
    const c = m.addHuman('me');
    for (let i = 0; i < 3; i++) m.step();
    c.damageTicks = 1000;
    const bullet = () => { const h = first(m).health; pull(m, c, 'core.pistol', 0.5); return h - first(m).health; };
    const plain = 24 * 1.5;
    const boost = bullet() / plain;
    expect(boost).toBeGreaterThan(1);
    const h = first(m).health;
    c.damageTicks = 1000;
    pull(m, c, 'core.crossbow', 0.5);
    expect(h - first(m).health).toBeCloseTo(150 * boost, 3);
    const by: unknown[] = [];
    const destroy = m.scenario.destroy.bind(m.scenario);
    m.scenario.destroy = (d: unknown, who: unknown) => { by.push(who); destroy(d, who); };
    first(m).health = 1;
    pull(m, c, 'core.harpoon_bolter', 0.5);
    expect(by).toEqual([c.slot]);
    m.destroy();
  });

  it('whoever joined reads the same health off the wire as the host has', () => {
    const m = yard(mount('gun_jeep'));
    const c = m.addHuman('me');
    const joined = m.addHuman('joined');
    joined.move = { pos: { x: 4, y: 0, z: 20 }, velY: 0, grounded: true };
    for (let i = 0; i < 3; i++) m.step();
    const decoder = new SnapshotDecoder();
    const stream = new SnapshotStream();
    const read = (): any => decoder.snapshot(JSON.parse(encodeSnapshots(m.snapshot([]), [{ slot: joined.slot, ack: 0, stream }] as any)[0]!) as any);
    const full = m.mounts[0].health;
    pull(m, c, 'core.crossbow', 0.8);
    expect(m.mounts[0].health).toBe(full - 100);
    // (In percent: MountSnapshot.)
    expect(read().mt[0][7]).toBe(Math.ceil(((full - 100) / full) * 100));
    m.destroy();
    const n = yard();
    const d = n.addHuman('me');
    n.addHuman('joined').move = { pos: { x: 4, y: 0, z: 20 }, velY: 0, grounded: true };
    for (let i = 0; i < 3; i++) n.step();
    cover(n, d, 'sandbag');
    n.covers[0].health = n.covers[0].max = 300;
    const percents: number[] = [];
    for (let i = 0; i < 3; i++) {
      pull(n, d, 'core.crossbow', 0.5);
      percents.push(n.snapshot([]).cv?.[0]?.[5] ?? 0);
    }
    expect(percents).toEqual([67, 34, 0]);
    n.destroy();
  });

  it('nothing else about them changes: where they stick, how they bounce', () => {
    for (const gun of ['core.crossbow', 'core.spear', 'core.nailgun', 'core.frost_bore']) {
      const ends = [true, false].map((breakable) => {
        const m = yard(block(breakable ? {} : { behaviour: 'solid' }));
        const c = m.addHuman('me');
        for (let i = 0; i < 3; i++) m.step();
        const out = pull(m, c, gun, 1, 7.5, 90).map((p) => [!!p.stuck, p.bounces ?? 0, p.pos.x.toFixed(3), p.pos.y.toFixed(3), p.pos.z.toFixed(3)]);
        m.destroy();
        return out;
      });
      expect(ends[0]!.length, gun).toBeGreaterThan(0);
      expect(ends[0], gun).toEqual(ends[1]);
    }
  });

  it('what breaks the thing it strikes falls to the ground beneath, for a joined player too', () => {
    for (const [gun, what] of [['core.crossbow', thing('crate', 20)], ['core.spear', thing('crate', 20)], ['core.spear', block({ health: 20 })]] as const) {
      const m = yard(what);
      const c = m.addHuman('me');
      const joined = m.addHuman('joined');
      joined.move = { pos: { x: 4, y: 0, z: 20 }, velY: 0, grounded: true };
      for (let i = 0; i < 3; i++) m.step();
      pull(m, c, gun, 0.8);
      expect(first(m).alive).toBe(false);
      const [p] = m.projectiles.filter((q: any) => q.stuck);
      expect(p.pos.y, `${gun}: lies on the ground`).toBeLessThan(0.2);
      expect(Math.abs(p.pos.x - X)).toBeLessThan(1);
      const stream = new SnapshotStream();
      const seen = new SnapshotDecoder().snapshot(JSON.parse(encodeSnapshots(m.snapshot([]), [{ slot: joined.slot, ack: 0, stream }] as any)[0]!) as any) as any;
      expect(JSON.stringify(seen.pr ?? seen.projectiles)).toContain(String(Math.round(p.pos.y * 1000) / 1000));
      if (gun === 'core.spear') {
        const w = c.weapons.get(c.current);
        const mag = w.mag;
        c.move.pos = { x: p.pos.x, y: 0, z: p.pos.z };
        m.step();
        expect(w.mag).toBe(mag + 1);
      }
      m.destroy();
    }
    // Shot from above, onto the lid of a crate and onto sandbags: through where they stood, to the ground.
    for (const bags of [false, true]) {
      const m = bags ? yard() : yard(thing('crate', 20));
      const c = m.addHuman('me');
      for (let i = 0; i < 3; i++) m.step();
      if (bags) {
        cover(m, c, 'sandbag');
        m.covers[0].health = 20;
      }
      const [bolt] = pull(m, c, 'core.crossbow', PLAYER.eyeHeight, 3, 1);
      const over = bags ? m.covers[0].pos : { x: X, z: Z };
      m.projectiles = [{ ...bolt, age: 30, ticksLeft: 60, pos: { x: over.x, y: 3, z: over.z }, vel: { x: 0, y: -40, z: 0 } }];
      for (let i = 0; i < 20; i++) m.step();
      expect(bags ? m.covers.length : first(m).alive).toBe(bags ? 0 : false);
      expect(m.projectiles[0].stuck).toBe(true);
      expect(m.projectiles[0].pos.y).toBeLessThan(0.2);
      m.destroy();
    }
    // On a thing that stands, it stays where it struck.
    const m = yard(thing('crate'));
    const c = m.addHuman('me');
    for (let i = 0; i < 3; i++) m.step();
    pull(m, c, 'core.crossbow', 0.8);
    expect(m.projectiles.find((q: any) => q.stuck).pos.y).toBeGreaterThan(0.6);
    m.destroy();
  });

  it('a flare still hurts things only when it goes off', () => {
    const m = yard(thing('crate'));
    const c = m.addHuman('me');
    for (let i = 0; i < 3; i++) m.step();
    const h = first(m).health;
    pull(m, c, 'core.flare_gun', 0.5, 7.5, 20);
    expect(m.projectiles.some((p: any) => p.stuck)).toBe(true);
    expect(first(m).health).toBe(h);
    m.destroy();
  });
});

// HANGS-IN-THE-AIR: what sticks in a thing lies on the ground once somebody else has broken that thing, or opened that door.
describe('what is stuck in a thing falls when that thing goes', () => {
  beforeAll(async () => {
    await initPhysics();
    await initNavigation();
  });

  const room = (o: object) => {
    const map = makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, breakWalls: { sides: ['0,0,0:E'], health: 5000 } }, { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 }] as any, [[-2, 0, 0]]) as MapDocument;
    map.entities.push(o as any);
    return new Match(map, rules, 1) as any;
  };
  const door = { id: 't', kind: 'door', position: [4, 0, 0], yaw: Math.PI / 2, startOpen: false, locked: true, auto: false };
  /** A thrown spear and a bolt already flying at (x, h, z) along +x, and whatever `m` makes of them. */
  const shoot = (m: any, c: any, x: number, h: number, z: number) => {
    const [spear] = pull(m, c, 'core.spear', PLAYER.eyeHeight, 3, 45);
    const [bolt] = pull(m, c, 'core.crossbow', PLAYER.eyeHeight, 3, 1);
    c.move.pos = { x: x - 1, y: 0, z: z + 2 };
    m.projectiles = [spear, bolt].map((p, i) => ({ ...p, id: 9000 + i, stuck: undefined, in: undefined, bounces: undefined, age: 30, ticksLeft: 600, spec: { ...p.spec, gravity: 0 }, pos: { x, y: h, z: z + i * 0.1 }, vel: { x: 40, y: 0, z: 0 } }));
    for (let i = 0; i < 20; i++) m.step();
    return m.projectiles;
  };
  const near = (m: any, x: number, z: number) => m.physics.raycastHit({ x, y: 0.6, z }, { x: 1, y: 0, z: 0 }, 8)!.handle;
  const GONE: { name: string; open: () => any; from: [number, number, number]; go: (m: any) => void }[] = [
    { name: 'a crate somebody else breaks', open: () => yard(thing('crate')), from: [X - 3, 0.6, Z], go: (m) => m.scenario.damageBody(near(m, X - 3, Z), 1e6, null) },
    { name: 'a breakable block', open: () => yard(block()), from: [X - 3, 1, Z], go: (m) => m.scenario.damageBody(near(m, X - 3, Z), 1e6, null) },
    { name: 'a breakable wall', open: () => room(door), from: [1, 1.2, 2.5], go: (m) => m.scenario.splash({ x: 3.5, y: 1.2, z: 2.5 }, 4, 1e6, 1e6, null, m.physics) },
    { name: 'a door that opens', open: () => room(door), from: [1, 1.2, 0.5], go: (m) => m.scenario.setDoor([...m.scenario.doors.values()][0], 1, null) },
    { name: 'a vehicle that blows up', open: () => yard(mount('gun_jeep')), from: [X - 4, 0.8, Z], go: (m) => m.damageMountBody(m.mounts[0].body.handle, 1e6, null, 'bullet', 0) },
  ];

  for (const t of GONE) {
    it(`${t.name}: a spear and a bolt lie on the ground, and the spear can be picked up`, () => {
      const m = t.open();
      const c = m.addHuman('me');
      for (let i = 0; i < 3; i++) m.step();
      const stuck = shoot(m, c, ...t.from);
      expect(stuck.map((p: any) => !!p.stuck)).toEqual([true, true]);
      const at = stuck.map((p: any) => ({ ...p.pos }));
      for (const a of at) expect(a.y).toBeGreaterThan(0.4);
      for (let i = 0; i < 30; i++) m.step();
      expect(m.projectiles.map((p: any) => p.pos)).toEqual(at);
      t.go(m);
      for (let i = 0; i < 120; i++) m.step();
      // (A wreck still holds them, till it is gone.)
      const body = m.mounts[0]?.body;
      for (let i = 0; body?.isEnabled() && i < 3600; i++) {
        expect(m.projectiles.map((p: any) => p.pos)).toEqual(at);
        for (const p of m.projectiles) p.ticksLeft = 600;
        m.step();
      }
      m.step();
      for (const p of m.projectiles) expect(p.pos.y, JSON.stringify(p.pos)).toBeLessThan(0.3);
      expect(m.projectiles.length).toBe(2);
      const spear = m.projectiles[0];
      const def = getWeapon('core.spear') as any;
      const w = { def, mag: 0, reserve: 0, alt: 0 };
      c.weapons.set(weaponCode(def), w);
      c.alive = true;
      c.move.pos = { x: spear.pos.x, y: 0, z: spear.pos.z };
      m.step();
      expect(w.mag).toBe(1);
      m.destroy();
    });
  }

  it('what is stuck elsewhere stays, and so does a mine', () => {
    const m = yard(thing('crate'), { ...(block({ behaviour: 'solid' }) as any), id: 'post', position: [X + 6, 0, Z + 5] });
    const c = m.addHuman('me');
    for (let i = 0; i < 3; i++) m.step();
    const elsewhere = shoot(m, c, X + 2, 1, Z + 5);
    expect(elsewhere.every((p: any) => p.stuck)).toBe(true);
    const mine = { ...elsewhere[1], id: 9100, spec: { ...elsewhere[1].spec, sticky: undefined, impactDamage: 0, mine: { triggerRadius: 0, armSeconds: 1 } }, stuck: undefined, age: 30, pos: { x: X - 3, y: 0.6, z: Z }, vel: { x: 40, y: 0, z: 0 }, ticksLeft: 600 };
    m.projectiles.push(mine);
    for (let i = 0; i < 20; i++) m.step();
    expect(mine.stuck).toBe(true);
    const at = m.projectiles.map((p: any) => ({ ...p.pos }));
    m.scenario.damageBody(near(m, X - 3, Z), 1e6, null);
    expect(first(m).alive).toBe(false);
    for (let i = 0; i < 60; i++) m.step();
    expect(m.projectiles.map((p: any) => p.pos)).toEqual(at);
    m.destroy();
  });

  it('nothing is asked while nothing goes', () => {
    const m = yard(thing('crate'));
    const c = m.addHuman('me');
    for (let i = 0; i < 3; i++) m.step();
    shoot(m, c, X - 3, 0.6, Z);
    c.move.pos = { x: 4, y: 0, z: 20 };
    m.step();
    let rays = 0;
    const cast = m.physics.raycastHit.bind(m.physics);
    m.physics.raycastHit = (...a: unknown[]) => (rays++, cast(...a));
    for (let i = 0; i < 60; i++) m.step();
    expect(rays).toBe(0);
    m.destroy();
  });
});
