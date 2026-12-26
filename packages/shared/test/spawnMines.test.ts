import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, MATCH_PLAY, THROWABLE_DEFS, createRng, initPhysics, type Vec3 } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { SpawnSides, pickSpawn, spawnScore, type SpawnChoice, type SpawnSpot } from '../src/sim/spawns.ts';
import { makeMap } from './helpers.ts';

/**
 * SPAWN-ON-MINE (owner, 26 December 2026): a start within reach of an armed mine that would go off for whoever starts
 * there costs 35 points, once; it stays in the running, so with every start covered somebody still gets one.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const W = MATCH_PLAY.spawnChoice;
const spot = (x: number, z: number): SpawnSpot => ({ pos: { x, y: 0, z }, yaw: 0, team: null });
const choice = (candidates: SpawnSpot[], over: Partial<SpawnChoice> = {}): SpawnChoice => ({ tick: 1000, candidates, lastUsed: new Map(), enemies: [], occupants: [], rng: createRng(1), ...over });

describe('a start on a mine, scored', () => {
  it('costs 35 points, and nothing else about its score changes', () => {
    expect(W.minePenalty).toBe(35);
    const [a, b] = [spot(0, 0), spot(20, 0)];
    const enemies = [{ x: 0, y: 0, z: 12 }];
    const plain = choice([a, b], { enemies });
    const mined = choice([a, b], { enemies, mined: (p) => p.x === 0 });
    expect(spawnScore(a, mined)).toBe(spawnScore(a, plain) - 35);
    expect(spawnScore(b, mined)).toBe(spawnScore(b, plain));
  });

  it('the free one wins; with all of them covered the choice is today\'s', () => {
    const pts = Array.from({ length: 9 }, (_, i) => spot(i * 14, (i % 3) * 9));
    for (let seed = 1; seed <= 60; seed++) {
      const enemies = [{ x: seed, y: 0, z: 30 }, { x: 90 - seed, y: 0, z: -20 }];
      const sees = (from: Vec3, to: Vec3) => (Math.round(from.x + to.x) + seed) % 3 === 0;
      const ask = (mined?: (p: Vec3) => boolean) => pickSpawn(choice(pts, { enemies, sees, rng: createRng(seed), ...(mined ? { mined } : {}) }));
      expect(ask(() => true), `seed ${seed}, all covered`).toBe(ask());
      expect(ask(() => false), `seed ${seed}, none covered`).toBe(ask());
      expect(pickSpawn(choice(pts, { rng: createRng(seed), mined: (p) => p.x !== 70 }))).toBe(5);
    }
  });

  it('looks at no more enemies for a start than before: the four nearest', () => {
    const enemies = Array.from({ length: 7 }, (_, i) => ({ x: 10 + i, y: 0, z: 10 }));
    let rays = 0;
    pickSpawn(choice([spot(0, 0), spot(3, 0)], { enemies, mined: (p) => p.x === 0, sees: () => { rays++; return true; } }));
    expect(rays).toBe(2 * W.sightEnemies);
  });
});

describe('in a match: which mines count', () => {
  const HERE: Vec3 = { x: 12, y: 0, z: 12 };
  const THERE: Vec3 = { x: 60, y: 0, z: 60 };
  type Lay = { kind: 'mine' | 'inverter' | 'rewind'; by: 'self' | 'mate' | 'foe'; dx?: number; dz?: number; y?: number; armed?: boolean; popped?: boolean; flying?: boolean };

  /** How many of 24 starts were at HERE, one after the other, with those mines lying there. */
  function starts(lay: Lay[], who: 'person' | 'bot', trace?: string[]): number {
    const tiles = [];
    for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    const m = new Match(makeMap(tiles, [[HERE.x, 0, HERE.z], [THERE.x, 0, THERE.z]]), { ...DEFAULT_RULES['core.tdm'], squadSpawn: false, respawnDelayTicks: 1, scoreLimit: 0 }, 7);
    const profile = Object.values(CORE_BOT_PROFILES)[0]!;
    const all = [m.addHuman('a')!, ...['b', 'c', 'd'].map((n) => m.addBot(n, profile)!)];
    const c = who === 'person' ? all[0]! : all[1]!;
    const mate = all.find((o) => o !== c && o.faction === c.faction)!;
    const foe = all.find((o) => o.faction !== c.faction)!;
    const inside = m as unknown as { tick: number; projectiles: unknown[]; spawn(c: Combatant): void; spawnSides: SpawnSides; rng: () => number };
    for (const o of all) o.alive = false;
    let here = 0;
    for (let k = 0; k < 24; k++) {
      inside.tick += 1200;
      c.alive = false;
      // (Neither end of the field is their side's.)
      inside.spawnSides = new SpawnSides();
      inside.projectiles.length = 0;
      lay.forEach((l, i) => {
        const by = l.by === 'self' ? c : l.by === 'mate' ? mate : foe;
        const spec = THROWABLE_DEFS[l.kind].projectile;
        inside.projectiles.push({ id: 900 + i, owner: by.slot, by, side: by.faction, spec, weapon: `core.${l.kind}`, pos: { x: HERE.x + (l.dx ?? 0), y: (l.y ?? 0) + 0.06, z: HERE.z + (l.dz ?? 0) }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 5000, age: 0, stuck: !l.flying, armAt: l.armed === false ? inside.tick + 5 : inside.tick - 5, ...(l.popped ? { popped: true } : {}) });
      });
      inside.spawn(c);
      if (Math.hypot(c.move.pos.x - HERE.x, c.move.pos.z - HERE.z) < 1) here++;
      trace?.push(`${c.move.pos.x},${c.move.pos.z},${inside.rng()}`);
    }
    m.destroy();
    return here;
  }

  for (const who of ['person', 'bot'] as const) {
    it(`${who}: an enemy's Proximity Mine and anybody's Gravity Inverter or Rewind Mine, armed and within reach`, () => {
      for (const l of [{ kind: 'mine', by: 'foe' }, { kind: 'inverter', by: 'foe' }, { kind: 'inverter', by: 'mate' }, { kind: 'inverter', by: 'self' }, { kind: 'rewind', by: 'foe' }, { kind: 'rewind', by: 'mate' }, { kind: 'rewind', by: 'self' }] as const) expect(starts([l], who), JSON.stringify(l)).toBe(0);
    });

    it(`${who}: not one that wouldn't go off for them`, () => {
      const free = starts([], who);
      expect(free).toBeGreaterThan(4);
      expect(free).toBeLessThan(20);
      const reach = THROWABLE_DEFS.inverter.projectile.mine!.triggerRadius;
      const harmless: Lay[] = [
        { kind: 'mine', by: 'self' }, { kind: 'mine', by: 'mate' },
        { kind: 'mine', by: 'foe', armed: false }, { kind: 'inverter', by: 'foe', armed: false },
        { kind: 'rewind', by: 'foe', armed: false }, { kind: 'rewind', by: 'mate', popped: true }, { kind: 'rewind', by: 'foe', y: 4 },
        { kind: 'rewind', by: 'foe', dx: THROWABLE_DEFS.rewind.projectile.mine!.triggerRadius + 0.3 },
        { kind: 'mine', by: 'foe', popped: true }, { kind: 'inverter', by: 'foe', flying: true },
        { kind: 'mine', by: 'foe', y: 4 }, { kind: 'inverter', by: 'foe', y: 4 }, { kind: 'inverter', by: 'foe', y: -4 },
        { kind: 'inverter', by: 'foe', dx: reach + 0.3 }, { kind: 'mine', by: 'foe', dx: 2.6 },
      ];
      for (const l of harmless) expect(starts([l], who), JSON.stringify(l)).toBe(free);
    });
  }

  it('every start on a Rewind Mine: somebody still gets one, and is refused where they stand, not sent to an earlier life', () => {
    const there = THERE.x - HERE.x;
    const both: Lay[] = [{ kind: 'rewind', by: 'mate' }, { kind: 'rewind', by: 'foe', dx: there, dz: there }];
    const [free, mined]: [string[], string[]] = [[], []];
    starts([], 'bot', free);
    starts(both, 'bot', mined);
    expect(mined).toEqual(free);

    const tiles = [];
    for (let x = 0; x < 10; x++) for (let y = 0; y < 10; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    const m = new Match(makeMap(tiles, [[HERE.x, 0, HERE.z]]), { ...DEFAULT_RULES['core.deathmatch'], respawnDelayTicks: 1, scoreLimit: 0 }, 7);
    const c = m.addHuman('a')!;
    const inside = m as unknown as { rewinds: boolean; tick: number; projectiles: unknown[]; kill(c: Combatant, by: null, weapon: string): void };
    inside.rewinds = true;
    m.step();
    c.move.pos = { x: 50, y: 0, z: 50 };
    for (let i = 0; i < 240; i++) m.step();
    expect(c.past).toBeDefined();
    inside.projectiles.push({ id: 900, owner: -1, by: c, side: c.faction, spec: THROWABLE_DEFS.rewind.projectile, weapon: 'core.rewind', pos: { x: HERE.x, y: 0.06, z: HERE.z }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 5000, age: 0, stuck: true, armAt: 0 });
    inside.kill(c, null, 'core.knife');
    const seen: unknown[] = [];
    for (let i = 0; i < 600 && !seen.length; i++) for (const e of m.step()) if (e.e === 'rewind') seen.push([e.t, e.none]);
    expect(seen).toEqual([[[], [c.slot]]]);
    expect(Math.hypot(c.move.pos.x - HERE.x, c.move.pos.z - HERE.z)).toBeLessThan(1);
    m.destroy();
  });

  it('with no mine about, the same start and the same random numbers; a harmless one changes nothing either', () => {
    const [none, own]: [string[], string[]] = [[], []];
    starts([], 'bot', none);
    starts([{ kind: 'mine', by: 'mate' }], 'bot', own);
    expect(own).toEqual(none);
  });
});
