// Out of the play area (Atomic Court, 2026-11-19: one player crawled out under the perimeter fence, then half his
// team spawned beside him out there and couldn't get back in): a see-through edge with nothing built beyond it stops
// every body, squad spawns refuse a teammate outside the play area, and nobody stays outside it.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_CROUCH, BUTTON_JUMP, BUTTON_PRONE, CORE_BOT_PROFILES, DEFAULT_RULES, buildMapGeometry, initPhysics, loadMap, type GameEvent, type MapDocument, type MapEntity } from '../src/index.ts';
import { Match, OUT_OF_BOUNDS, initNavigation, type Combatant } from '../src/match.ts';
import { GAP_OVER_LYING } from '../src/sim/catchFloor.ts';
import { STANCES, TICK_RATE } from '../src/sim/constants.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * Atomic Court in small: a 24 × 24 m yard (cells 0..2: x and z from -4 to 20) fenced all round on flat terrain, its
 * boundary 4 m outside the fence (the ground between is walkable navmesh nothing routes back from), unless `bounds`.
 */
const fencedYard = (bounds?: MapDocument['bounds']): MapDocument => {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 3; x++)
    for (let y = 0; y < 3; y++) {
      const edges: Record<string, 'fence'> = {};
      if (x === 0) edges['0,0,0:W'] = 'fence';
      if (x === 2) edges['0,0,0:E'] = 'fence';
      if (y === 0) edges['0,0,0:S'] = 'fence';
      if (y === 2) edges['0,0,0:N'] = 'fence';
      tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0, edges });
    }
  const doc = makeMap(tiles, [[0, 0, 0], [16, 0, 16], [16, 0, 0], [0, 0, 16]]);
  const n = 25;
  doc.terrain = { origin: [-24, -24], spacing: 3, cols: n, rows: n, baseY: 0, heights: new Array(n * n).fill(0), materials: new Array((n - 1) * (n - 1)).fill(0), boundary: true, foliage: [] } as unknown as MapDocument['terrain'];
  doc.bounds = bounds ?? { min: [-8, -8], max: [24, 24], style: 'invisible', height: 8 };
  const loaded = loadMap(JSON.stringify(doc));
  if (!loaded.ok) throw new Error(loaded.issues.map((i) => i.message).join('; '));
  return loaded.map;
};
const put = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0.05, z }, velY: 0, grounded: true });
/** Inside the fence line (x and z from -4 to 20). */
const inside = (p: { x: number; z: number }) => p.x > -4 && p.x < 20 && p.z > -4 && p.z < 20;

describe('a see-through edge with nothing beyond it', () => {
  it('gets a body-only box along it (shots and sight pass), and an inner fence does not', () => {
    const map = fencedYard();
    // A fence inside the yard too (between two of its cells): nothing to close there.
    map.classicStructure.tiles.find((t) => t.id === 'y0_0')!.edges = { '0,0,0:W': 'fence', '0,0,0:S': 'fence', '0,0,0:E': 'fence' };
    const boxes = buildMapGeometry(map);
    const shut = boxes.filter((b) => b.bodyOnly);
    // 3 cells a side, 4 sides; not the inner one.
    expect(shut).toHaveLength(12);
    expect(shut.some((b) => b.min[0] > 3 && b.max[0] < 5)).toBe(false);
    expect(shut.every((b) => b.kind === 'barrier' && b.max[1] - b.min[1] >= 2.9)).toBe(true);
  });

  it('nobody crawls, crouches or walks out between its posts, whatever their size', () => {
    const match = new Match(fencedYard(), DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    let seq = 1;
    // A tiny roulette roll on a small look (0.65 × 0.78), a small look, a standard one.
    for (const size of [0.5, 0.78, 1]) {
      me.size = size;
      for (const buttons of [BUTTON_PRONE, BUTTON_CROUCH, 0]) {
        for (const [x, z, yaw] of [[-3, 6.5, -Math.PI / 2], [19, 9.5, Math.PI / 2], [3.5, -3, Math.PI], [11.5, 19, 0]] as const) {
          put(me, x, z);
          me.outsideTicks = 0;
          for (let i = 0; i < 150; i++) {
            match.queueInputs(me.slot, [{ seq: seq++, forward: 1, right: 0, yaw, pitch: 0, buttons }]);
            match.step();
          }
          expect(inside(me.move.pos), `${size} ${buttons} from (${x}, ${z}) got to (${me.move.pos.x.toFixed(2)}, ${me.move.pos.z.toFixed(2)})`).toBe(true);
        }
      }
    }
    // Shots and sight still pass between its slats.
    const physics = (match as unknown as { physics: { lineOfSight: (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => boolean } }).physics;
    expect(physics.lineOfSight({ x: -2, y: 1, z: 6.5 }, { x: -7, y: 1, z: 6.5 })).toBe(true);
    match.destroy();
  });
});

describe('outside the play area', () => {
  it('the ground behind the fence is not in play', () => {
    const match = new Match(fencedYard(), DEFAULT_RULES['core.deathmatch']);
    expect(match.inPlay({ x: 8, y: 0, z: 8 })).toBe(true);
    expect(match.inPlay({ x: -7, y: 0, z: 8 })).toBe(false);
    match.destroy();
  });

  /** A walled yard 32 by 8 m on open ground; its only way out is a gap at the east end, too narrow for the navmesh, not for a body. */
  function longYard(gap: number): MapDocument {
    const map = makeMap(Array.from({ length: 30 }, (_, i) => ({ id: `y${i}`, tile: 'core.yard', x: i % 6, y: Math.floor(i / 6), z: 0, rotation: 0 as const })), [[20, 0, 32]]);
    const end = (8 - gap) / 2;
    const walls: [number, number, number, number][] = [[20, 3.8, 32.8, 0.4], [20, 12.2, 32.8, 0.4], [3.8, 8, 0.4, 8], [36.2, 4 + end / 2, 0.4, end], [36.2, 12 - end / 2, 0.4, end]];
    walls.forEach(([x, z, w, d], i) => map.entities.push({ id: `wall${i}`, kind: 'block', position: [x, 0, z], size: [w, 3, d], yaw: 0, pitch: 0, material: null, tint: null, behaviour: 'solid', trigger: null } as unknown as MapEntity));
    return map;
  }

  it('the answer on a spot does not depend on who asked first', () => {
    const spots = [6, 10, 14, 18, 22, 26, 30, 34];
    const ask = (gap: number, xs: number[], strict: boolean) => {
      const match = new Match(longYard(gap), DEFAULT_RULES['core.deathmatch']);
      const out = new Map(xs.map((x) => [x, match.inPlay({ x, y: 0.05, z: 8 }, strict)]));
      match.destroy();
      return out;
    };
    for (const strict of [false, true]) {
      const alone = new Map(spots.map((x) => [x, ask(0.9, [x], strict).get(x)!]));
      const near = spots.filter((x) => alone.get(x));
      expect([near.length > 0, near.length < spots.length]).toEqual([true, true]);
      // From the far end to the gap: a spot with a way out keeps it, whoever stood far from the gap before.
      const farFirst = ask(0.9, spots, strict);
      expect(near.filter((x) => !farFirst.get(x))).toEqual([]);
      const nearFirst = ask(0.9, [...spots].reverse(), strict);
      expect(near.filter((x) => !nearFirst.get(x))).toEqual([]);
      // No gap: outside, everywhere and each time.
      expect([...ask(0, [...spots, ...spots], strict).values()].some(Boolean)).toBe(false);
    }
  });

  /**
   * RAIL-OUT-OF-PLAY (Express Lobby's walkways): a strip 40 m long and 3 m wide in a yard, shut off all round by a rail
   * `high`, with a roof over the rail at `roof` when given. The navmesh has it cut off; a player jumps a low rail.
   */
  function railedStrip(high: number, roof?: number): MapDocument {
    const map = makeMap(Array.from({ length: 28 }, (_, i) => ({ id: `y${i}`, tile: 'core.yard', x: i % 7, y: Math.floor(i / 7), z: 0, rotation: 0 as const })), [[24, 0, 24], [8, 0, 24]]);
    const block = (id: string, position: [number, number, number], size: [number, number, number]) =>
      map.entities.push({ id, kind: 'block', position, size, yaw: 0, pitch: 0, material: null, tint: null, behaviour: 'solid', trigger: null } as unknown as MapEntity);
    const rails: [number, number, number, number][] = [[24, 6.4, 40.4, 0.2], [24, 9.6, 40.4, 0.2], [3.9, 8, 0.2, 3.4], [44.1, 8, 0.2, 3.4]];
    rails.forEach(([x, z, w, d], k) => block(`rail${k}`, [x, 0, z], [w, high, d]));
    if (roof !== undefined) block('roof', [24, roof, 8], [44, 0.3, 7]);
    return map;
  }
  const alongStrip = [5.5, 10, 17, 24, 31, 38, 42.5];
  /** The watch's own word on standing there for 7 s, each spot in a match of its own: told, and put back? */
  function watchedAt(map: MapDocument, x: number, first?: number): { told: boolean; back: boolean } {
    const match = new Match(map, DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    let told = false;
    const stand = (at: number, ticks: number) => {
      put(me, at, 8);
      me.outsideTicks = 0;
      for (let i = 0; i < ticks; i++) told = match.step().some((e: GameEvent) => e.e === 'msg' && /Outside the play area/.test(e.text)) || told;
    };
    if (first !== undefined) stand(first, 40);
    told = false;
    stand(x, (OUT_OF_BOUNDS.back + 1) * TICK_RATE);
    const back = Math.abs(me.move.pos.x - x) > 0.5 || Math.abs(me.move.pos.z - 8) > 0.5;
    match.destroy();
    return { told, back };
  }

  it('ground behind a rail a player jumps over is in play for the watch, all along it, whoever stood where first', () => {
    const map = railedStrip(1);
    expect(alongStrip.filter((x) => { const w = watchedAt(map, x); return w.told || w.back; })).toEqual([]);
    for (const [first, x] of [[24, 5.5], [5.5, 24], [42.5, 17]] as const) expect(watchedAt(map, x, first), `${x} after ${first}`).toEqual({ told: false, back: false });
  });

  it('a player does get over that rail, and not over a 3 m one', () => {
    for (const [high, out] of [[1, true], [3, false]] as const) {
      const match = new Match(railedStrip(high), DEFAULT_RULES['core.deathmatch']);
      const me = match.addHuman('me')!;
      put(me, 24, 8);
      let furthest = 8;
      for (let i = 0; i < 120; i++) {
        match.queueInputs(me.slot, [{ seq: i + 1, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: i % 30 < 3 ? BUTTON_JUMP : 0 }]);
        match.step();
        furthest = Math.max(furthest, me.move.pos.z);
      }
      expect(furthest > 10.2, `${high} m`).toBe(out);
      match.destroy();
    }
  });

  it('behind a 3 m fence, or under a roof too low to jump under, it stays outside', () => {
    for (const map of [railedStrip(3), railedStrip(1, 2)]) for (const x of [5.5, 24]) expect(watchedAt(map, x), `${x}`).toEqual({ told: true, back: true });
  });

  it('over a low fence at the edge of the map it stays outside: the play area lies on one side of it alone', () => {
    // The same yard, its south side cut off from end to end by a 1 m fence a player jumps.
    const map = railedStrip(1);
    map.entities = map.entities.filter((e) => !e.id.startsWith('rail'));
    map.entities.push({ id: 'fence', kind: 'block', position: [24, 0, 10], size: [80, 1, 0.2], yaw: 0, pitch: 0, material: null, tint: null, behaviour: 'solid', trigger: null } as unknown as MapEntity);
    for (const x of [5.5, 24, 42.5]) expect(watchedAt(map, x), `${x}`).toEqual({ told: true, back: true });
  });

  it('on a roof with a low wall round it, which a player jumps to drop off but never gets onto, it stays outside', () => {
    const map = railedStrip(1);
    map.entities = map.entities.filter((e) => !e.id.startsWith('rail'));
    const block = (id: string, position: [number, number, number], size: [number, number, number]) =>
      map.entities.push({ id, kind: 'block', position, size, yaw: 0, pitch: 0, material: null, tint: null, behaviour: 'solid', trigger: null } as unknown as MapEntity);
    block('house', [24, 0, 12], [12, 3, 8]);
    for (const z of [8.1, 15.9]) block(`wall${z}`, [24, 3, z], [12, 1, 0.2]);
    for (const x of [18.1, 29.9]) block(`wall${x}`, [x, 3, 12], [0.2, 1, 8]);
    const match = new Match(map, DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    me.move = { ...me.move, pos: { x: 24, y: 3.02, z: 12 }, velY: 0, grounded: true };
    me.outsideTicks = 0;
    let told = false;
    for (let i = 0; i < (OUT_OF_BOUNDS.back - 1) * TICK_RATE; i++) told = match.step().some((e: GameEvent) => e.e === 'msg' && /Outside the play area/.test(e.text)) || told;
    expect(me.move.pos.y).toBeGreaterThan(2.9);
    expect(told).toBe(true);
    match.destroy();
  });

  it('starts, squad starts and waves still keep out of it (bots have no way over the rail)', () => {
    const match = new Match(railedStrip(1), DEFAULT_RULES['core.deathmatch']);
    for (const x of alongStrip) for (const strict of [false, true]) expect(match.inPlay({ x, y: 0.05, z: 8 }, strict), `${x} ${strict}`).toBe(false);
    match.destroy();
  });

  it('a squad never spawns beside a teammate outside it', () => {
    const match = new Match(fencedYard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 1], respawnDelayTicks: 1 });
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    const c = match.addHuman('c')!;
    const foe = match.addHuman('foe')!;
    for (let i = 0; i < 5; i++) match.step();
    const mates = [a, b, c].filter((x) => x.faction === a.faction);
    expect(mates.length).toBeGreaterThanOrEqual(2);
    const [out, other] = mates as [Combatant, Combatant];
    const beside = (m: Combatant) => (match as unknown as { besideMate: (m: Combatant) => { pos: { x: number; z: number } } | null }).besideMate(m);
    // Inside: a spot beside them. Outside: none.
    put(out, 8, 8);
    expect(beside(out)).not.toBeNull();
    put(out, -7, 8);
    expect(beside(out)).toBeNull();
    // Over many respawns (squad spawn is a 70% draw each), the teammate is never put out there.
    for (let k = 0; k < 20; k++) {
      put(out, -7, 8);
      out.outsideTicks = 0;
      (match as unknown as { kill: (v: Combatant, k: Combatant | null, w: string) => void }).kill(other, foe.faction === other.faction ? null : foe, 'core.rifle');
      for (let i = 0; i < 10 && !other.alive; i++) match.step();
      expect(other.alive).toBe(true);
      expect(inside(other.move.pos), `respawned at (${other.move.pos.x.toFixed(1)}, ${other.move.pos.z.toFixed(1)})`).toBe(true);
    }
    match.destroy();
  });

  it('someone outside it is told, calmly, then put back inside as they are (no death)', () => {
    const match = new Match(fencedYard(), DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    me.health = 60;
    put(me, -7, 8);
    const events: GameEvent[] = [];
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 1) * TICK_RATE; i++) {
      // Standing still out there (grounded).
      events.push(...match.step());
    }
    const msgs = events.filter((e): e is Extract<GameEvent, { e: 'msg' }> => e.e === 'msg' && e.s === me.slot).map((e) => e.text);
    expect(msgs[0]).toMatch(/Outside the play area/);
    expect(msgs).toContain('Returned to the play area');
    expect(events.some((e) => e.e === 'kill' && e.victim === me.slot)).toBe(false);
    expect(me.alive).toBe(true);
    expect(me.health).toBe(60);
    expect(inside(me.move.pos)).toBe(true);
    expect(match.inPlay(me.move.pos)).toBe(true);
    match.destroy();
  });

  it("a perch the map's own jump pad throws you up onto is in play for people, with no way down but a jump (Skyward)", () => {
    const loaded = loadMap(readFileSync(new URL('../../../maps/skyward.json', import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error('skyward');
    const match = new Match(loaded.map, DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    const bot = match.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal)!;
    for (let i = 0; i < 5; i++) match.step();
    // The middle of each of the four, and an inner edge (off the navmesh).
    for (const [x, y, z] of [[39, 4.02, 0], [-39, 4.02, 0], [0, 8.02, 31], [0, 8.02, -31], [36.5, 4.02, -1.9]] as const) {
      me.move = { pos: { x, y, z }, velY: 0, grounded: true };
      me.outsideTicks = 0;
      const told: string[] = [];
      for (let i = 0; i < (OUT_OF_BOUNDS.back + 1) * TICK_RATE; i++) {
        me.health = 100;
        for (const e of match.step()) if (e.e === 'msg' && e.s === me.slot) told.push(e.text);
      }
      expect(told, `${x},${y},${z}`).toEqual([]);
      expect(Math.hypot(me.move.pos.x - x, me.move.pos.z - z)).toBeLessThan(0.5);
    }
    // A bot is still fetched down: it knows no way off by itself. And no start is ever made there.
    const at = { x: 39, y: 4.02, z: 0 };
    const stands = (match as unknown as { standsInPlay: (p: typeof at, gap: number, perches?: boolean) => boolean | null }).standsInPlay.bind(match);
    expect(stands(at, 0.95)).toBe(true);
    expect(stands(at, 0.95, false)).not.toBe(true);
    expect(match.inPlay(at)).toBe(false);
    // Nor does a Rewind Mine send one back up there; a person it does (`freeAt`, in play as the watch sees each of them).
    me.move = { pos: { x: 0, y: 8.02, z: 31 }, velY: 0, grounded: true };
    const up = { ...at, stance: 0, swim: false };
    const free = (who: typeof me) => (match as unknown as { freeAt: (c: typeof me, p: typeof up, a: ReadonlySet<unknown>, b: ReadonlySet<unknown>, g: ReadonlyMap<unknown, unknown>) => boolean }).freeAt(who, up, new Set(), new Set(), new Map());
    // (Whether a hop leads back is worked out over a few ticks, null till then.)
    for (let i = 0; i < TICK_RATE * 5 && stands(at, 0.95, false) === null; i++) match.step();
    expect(stands(at, 0.95, false)).toBe(false);
    expect(free(me)).toBe(true);
    expect(free(bot)).toBe(false);
    match.destroy();
  });

  it("a spawn on an island of its own doesn't make the rest of the map outside (MapMaker's blank starter: one room on open terrain)", () => {
    const doc = makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
    const n = 49;
    doc.terrain = { origin: [-48, -48], spacing: 2, cols: n, rows: n, baseY: -0.15, heights: new Array(n * n).fill(0), materials: new Array((n - 1) * (n - 1)).fill(0), boundary: true, foliage: [] } as unknown as MapDocument['terrain'];
    const loaded = loadMap(JSON.stringify(doc));
    if (!loaded.ok) throw new Error('starter');
    const match = new Match(loaded.map, DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    expect(match.inPlay({ x: 24, y: -0.15, z: -10 })).toBe(true);
    put(me, 24, -10);
    const events: GameEvent[] = [];
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 1) * TICK_RATE; i++) events.push(...match.step());
    expect(events.some((e) => e.e === 'msg' && e.s === me.slot)).toBe(false);
    expect(Math.hypot(me.move.pos.x - 24, me.move.pos.z + 10)).toBeLessThan(0.5);
    match.destroy();
  });

  it('past the map boundary counts as outside too, and inside play nobody is moved', () => {
    const match = new Match(fencedYard({ min: [-4, -4], max: [20, 20], style: 'invisible', height: 8 }), DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    expect(match.inPlay({ x: -6, y: 0, z: 8 })).toBe(false);
    put(me, 8, 8);
    const events: GameEvent[] = [];
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 1) * TICK_RATE; i++) events.push(...match.step());
    expect(events.some((e) => e.e === 'msg' && e.s === me.slot)).toBe(false);
    expect(Math.hypot(me.move.pos.x - 8, me.move.pos.z - 8)).toBeLessThan(0.5);
    match.destroy();
  });
});

/**
 * Water (owner, 2026-11-27: on Norman Shores swimming or going under was warned, then returned): the seabed has no
 * navmesh and no walking route out, but you can always swim back. In water inside the bounds, or on a floor under it
 * with open water up to it, is in play for the watch; a spot beyond a fence still isn't.
 */
describe('in the water', () => {
  const mapFile = (id: string): MapDocument => {
    const loaded = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error(`${id} failed to load`);
    return loaded.map;
  };

  it('Norman Shores: standing on the seabed and swimming out at sea, nobody is warned or moved', () => {
    const match = new Match(mapFile('norman_shores'), DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    const physics = (match as unknown as { physics: { moveRay(o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, n: number): number | null } }).physics;
    // (Ways lead up out of this sea since BED-EXITS, so its bed is in play as it is. Without them, as in a pool nobody walks out of, the
    // water's own rule keeps it so, and that is what is looked at here.)
    const nav = (match as unknown as { nav: { stranded?(p: { y: number }): boolean; escapes?(): unknown[] } }).nav;
    const stranded = nav.stranded!;
    nav.stranded = (p) => p.y < -3.9 || stranded.call(nav, p);
    nav.escapes = () => [];
    // Out at sea, well inside the bounds (±154): the seabed under the water (its top at -3.9).
    let spot: { x: number; y: number; z: number } | null = null;
    for (const [x, z] of [[120, 120], [-120, 120], [120, -120], [-120, -120], [0, 140], [140, 0], [0, -140], [-140, 0]] as const) {
      const d = physics.moveRay({ x, y: -4.2, z }, { x: 0, y: -1, z: 0 }, 30);
      if (d !== null && match.inPlay({ x, y: -4.2 - d, z }) === false) {
        spot = { x, y: -4.2 - d, z };
        break;
      }
    }
    expect(spot, 'a seabed spot the navmesh calls out of play').not.toBeNull();
    const events: GameEvent[] = [];
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 1) * TICK_RATE; i++) {
      // Held on the seabed (as if walking along it), grounded.
      me.move = { pos: { ...spot! }, velY: 0, grounded: true };
      events.push(...match.step());
    }
    expect(events.some((e) => e.e === 'msg' && e.s === me.slot)).toBe(false);
    expect(me.outsideTicks ?? 0).toBe(0);
    // Swimming at the surface there too.
    me.move = { pos: { x: spot!.x, y: -4.4, z: spot!.z }, velY: 0, grounded: true };
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 1) * TICK_RATE; i++) {
      me.move = { ...me.move, pos: { x: spot!.x, y: -4.4, z: spot!.z }, grounded: true };
      events.push(...match.step());
    }
    expect(events.some((e) => e.e === 'msg' && e.s === me.slot)).toBe(false);
    // (The navmesh may be another match's too: as it was.)
    delete nav.stranded;
    delete nav.escapes;
    match.destroy();
  });

  it('a pool in a fenced yard: in it is in play, behind the fence still is not (told, then returned)', () => {
    const doc = fencedYard();
    doc.entities.push({ id: 'pool', kind: 'water', position: [8, -0.5, 8], size: [6, 1.5, 6], liquid: 'water' } as MapDocument['entities'][number]);
    const match = new Match(doc, DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    for (let i = 0; i < 5; i++) match.step();
    put(me, -7, 8);
    const events: GameEvent[] = [];
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 1) * TICK_RATE; i++) events.push(...match.step());
    const msgs = events.filter((e): e is Extract<GameEvent, { e: 'msg' }> => e.e === 'msg' && e.s === me.slot).map((e) => e.text);
    expect(msgs).toContain('Returned to the play area');
    expect(inside(me.move.pos)).toBe(true);
    match.destroy();
  });
});

// The game lays an unseen floor just under a map's lowest one, to the edge of the map (map/geometry.ts groundBoxes). Under a
// yard with a cellar that is metres down: whoever stepped off the yard's open edge stood there for the rest of the match
// (Ravenscroft Hall), since ground without a navmesh counted as in play.
describe('the unseen floor under a map', () => {
  const map = (id: string): MapDocument => {
    const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    if (!r.ok) throw new Error(`${id} does not load`);
    return r.map;
  };
  it('Ravenscroft Hall: a player and a bot under the yard are back in play after a while, the crypt stays in play', () => {
    const match = new Match(map('ravenscroft_hall'), DEFAULT_RULES['core.tdm']);
    const me = match.addHuman('me')!;
    const bot = match.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, false)!;
    match.step();
    for (const [c, x, z] of [[me, 5.7, 37.6], [bot, 3, 46]] as const) c.move = { pos: { x, y: -4, z }, velY: 0, grounded: true };
    // Six seconds on it, and a few more: the first one down there waits for the search, and a hop (up to -2.9) pauses the count.
    const up = new Map<string, number>();
    for (let i = 1; i <= (OUT_OF_BOUNDS.back + 8) * TICK_RATE && up.size < 2; i++) {
      match.step();
      for (const c of [me, bot]) if (!up.has(c.kind) && c.move.pos.y > -2.5) up.set(c.kind, i / TICK_RATE);
    }
    expect([...up.keys()].sort()).toEqual(['bot', 'human']);
    expect(up.get('human')).toBeGreaterThan(OUT_OF_BOUNDS.back - 1);
    expect(me.alive && bot.alive).toBe(true);
    me.move = { pos: { x: -8, y: -3.95, z: 20 }, velY: 0, grounded: true };
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 2) * TICK_RATE; i++) match.step();
    expect(me.move.pos.y).toBeLessThan(-3.5);
    match.destroy();
  });

  it('Riot Junction, the largest floor of all: the first one down there is back within ten seconds', () => {
    const match = new Match(map('riot_junction'), DEFAULT_RULES['core.tdm']);
    const me = match.addHuman('me')!;
    match.step();
    me.move = { pos: { x: -4, y: -4, z: 202 }, velY: 0, grounded: true };
    let back = 0;
    // (The search for a way up alone took 38 s when it went over the whole empty floor step by step.)
    for (let i = 1; i <= 10 * TICK_RATE && !back; i++) {
      match.step();
      if (me.move.pos.y > -2.5) back = i / TICK_RATE;
    }
    expect(back).toBeGreaterThan(OUT_OF_BOUNDS.back - 1);
    match.destroy();
  });

  it('Iron Compound: whoever keeps walking along the outside of its wall is put back as well', () => {
    const match = new Match(map('iron_compound'), DEFAULT_RULES['core.tdm']);
    const me = match.addHuman('me')!;
    match.step();
    me.move = { pos: { x: -12.42, y: 0, z: -34 }, velY: 0, grounded: true };
    let [back, walked] = [0, 0];
    for (let i = 1; i <= 10 * TICK_RATE && !back; i++) {
      const was = me.move.pos;
      match.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_CROUCH }]);
      match.step();
      const d = Math.hypot(me.move.pos.x - was.x, me.move.pos.z - was.z);
      if (d > 1) back = i / TICK_RATE;
      else walked += d;
    }
    // (Each half metre along a wall was a new place to look at, one of the steps round it being inside the wall: the count stood still.)
    expect(walked).toBeGreaterThan(8);
    expect(back).toBeGreaterThan(OUT_OF_BOUNDS.back - 1);
    match.destroy();
  });

  it('a step off a map all on one level: that floor is ground like any other, nobody is moved', () => {
    const doc = makeMap([{ id: 'a', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': 'open' } }], [[0, 0, 0]]);
    doc.bounds = { min: [-20, -20], max: [20, 20], style: 'invisible', height: 8 };
    const match = new Match(doc, DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    match.step();
    put(me, 12, 12);
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 2) * TICK_RATE; i++) match.step();
    expect([me.move.pos.x, me.move.pos.z]).toEqual([12, 12]);
    expect(me.outsideTicks ?? 0).toBe(0);
    match.destroy();
  });

  // Lying under Iron Compound's truck, or behind a stall's table on Qasr Medina, a player was told they were outside and moved, though they
  // could crawl out: the watch looked for a way at one height for everybody. A pen on that floor: four walls, one hanging over a gap.
  const SIZES = { small: 0.78, standard: 1, large: 1.18 } as const;
  const pen = (gap: number): MapDocument => {
    const doc = makeMap([{ id: 'yard', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0, edges: { '0,0,0:E': 'open' } }], [[0, 0, 0]]);
    doc.bounds = { min: [-20, -20], max: [20, 20], style: 'invisible', height: 8 };
    const wall = (id: string, position: [number, number, number], size: [number, number, number]): MapEntity => ({ id, kind: 'block', position, size, yaw: 0, material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
    // (That floor lies 5 cm under the yard's.)
    doc.entities.push(wall('north', [12, 0, 13.25], [3, 5, 0.5]), wall('south', [12, 0, 10.75], [3, 5, 0.5]), wall('east', [13.25, 0, 12], [0.5, 5, 3]), wall('west', [10.75, gap - 0.05, 12], [0.5, 5, 3]));
    return doc;
  };
  const inPen = () => ({ pos: { x: 12, y: -0.04, z: 12 }, velY: 0, grounded: true });
  const crawlsOut = (gap: number, size: number): boolean => {
    const match = new Match(pen(gap), DEFAULT_RULES['core.deathmatch']);
    const me = match.addHuman('me')!;
    match.step();
    me.size = size;
    me.move = inPen();
    for (let i = 1; i <= 4 * TICK_RATE && me.move.pos.x > 10; i++) {
      match.queueInputs(me.slot, [{ seq: i, forward: 1, right: 0, yaw: -Math.PI / 2, pitch: 0, buttons: BUTTON_PRONE }]);
      match.step();
    }
    match.destroy();
    return me.move.pos.x <= 10;
  };

  it.each([
    [0.5, []],
    [0.72, ['small']],
    [0.9, ['small', 'standard']],
    [0.98, ['small', 'standard']],
    [1.05, ['small', 'standard', 'large']],
  ] as const)('behind a gap %s m high: who can crawl out is left alone (%j), who is trapped is put back', (gap, free) => {
    for (const [name, size] of Object.entries(SIZES)) {
      const out = (free as readonly string[]).includes(name);
      expect(crawlsOut(gap, size), `${name} crawls out`).toBe(out);
      const match = new Match(pen(gap), DEFAULT_RULES['core.deathmatch']);
      const me = match.addHuman('me')!;
      match.step();
      me.size = size;
      me.move = inPen();
      const events: GameEvent[] = [];
      for (let i = 0; i < (OUT_OF_BOUNDS.back + 2) * TICK_RATE; i++) events.push(...match.step());
      expect(Math.hypot(me.move.pos.x - 12, me.move.pos.z - 12) < 1, `${name} left there`).toBe(out);
      expect(events.some((e) => e.e === 'msg' && e.s === me.slot), `${name} told`).toBe(!out);
      match.destroy();
    }
  });

  it('...and one asking after another in the same pen has an answer for its own size; a bot, which never crawls out, is put back', () => {
    const match = new Match(pen(0.72), DEFAULT_RULES['core.deathmatch']);
    const [me, you] = [match.addHuman('me')!, match.addHuman('you')!];
    match.step();
    me.size = SIZES.small;
    for (const c of [you, me, you, me]) {
      c.move = inPen();
      (c === me ? you : me).move = { pos: { x: 0, y: 0.05, z: 0 }, velY: 0, grounded: true };
      for (let i = 0; i < (OUT_OF_BOUNDS.back + 2) * TICK_RATE; i++) match.step();
      expect(Math.hypot(c.move.pos.x - 12, c.move.pos.z - 12) < 1).toBe(c === me);
    }
    match.destroy();
    const alone = new Match(pen(0.72), DEFAULT_RULES['core.deathmatch']);
    const bot = alone.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, false)!;
    alone.step();
    bot.size = SIZES.small;
    bot.move = inPen();
    for (let i = 0; i < (OUT_OF_BOUNDS.back + 4) * TICK_RATE; i++) alone.step();
    expect(Math.hypot(bot.move.pos.x - 12, bot.move.pos.z - 12)).toBeGreaterThan(1.5);
    alone.destroy();
  });

  it('a body gets through a gap 6 cm over its lying height and no less, whatever its size', () => {
    for (const size of Object.values(SIZES)) {
      expect(crawlsOut(STANCES[2].height * size + GAP_OVER_LYING + 0.003, size)).toBe(true);
      expect(crawlsOut(STANCES[2].height * size + GAP_OVER_LYING - 0.003, size)).toBe(false);
    }
  });
});
