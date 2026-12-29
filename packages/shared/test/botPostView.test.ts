// POST-SEES-NOTHING: a bot on a vantage post watches a way it can see something from the height it really has there: lying for a sniper with its scope, by its
// own size (docs/bots/2026-12-24-post-view.md). Before, posts were found and turned from 1.5 m up, and a sniper then lay down with a wall before its eyes.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BODY_SIZES, BOT_DIFFICULTIES, CORE_BOT_PROFILES, STANCES, TICK_RATE, createRng, initPhysics, loadMap, rulesForMode, type BotHint, type Vec3 } from '../src/index.ts';
import { VantageBoard } from '../src/bots/vantage.ts';
import { BotBrain, Match, initNavigation } from '../src/match.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const SIDE = Math.cos((35 * Math.PI) / 180);

beforeAll(async () => {
  await initPhysics();
  await initNavigation();
});

/** A match with bots on the map, its board, the main area's ground (spread out) and its lanes. */
function onMap(id: string, botHints?: BotHint[]): { m: Any; board: Any; ground: Vec3[]; lanes: Vec3[] } {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('map');
  const m = new Match(botHints ? { ...r.map, botHints } : r.map, rulesForMode(r.map, 'core.tdm'), 1) as Any;
  for (const look of ['core.dale', 'core.shiba', 'core.barnaby']) for (let i = 0; i < 6; i++) m.addBot(`${look}${i}`, CORE_BOT_PROFILES[i % 4]!, BOT_DIFFICULTIES.normal, false, { look });
  m.step();
  const places: Vec3[] = m.nav.mainPlaces();
  const step = Math.max(1, places.length / 400);
  const ground = Array.from({ length: Math.min(400, places.length) }, (_, i) => places[Math.floor(i * step)]!);
  return { m, board: m.director.vantage, ground, lanes: m.botTrips().flatMap((t: Any) => t.trip.corridors.flatMap((c: Any) => c.line)) };
}

/** A sniper with its scope, settled on post `i` of `board`: the way it watches and the stance it takes. */
function onPost(m: Any, board: Any, i: number, size: number): { yaw: number; stance: 0 | 1 | 2 } {
  const kind = board.spots[i].kind;
  const b = new BotBrain(3, { ...CORE_BOT_PROFILES[1]!, tags: [] }, BOT_DIFFICULTIES.normal, 42) as Any;
  let yaw = NaN;
  const glance = b.glanceAt.bind(b);
  b.glanceAt = (v: Any, y: number, ...rest: Any[]) => ((yaw = y), glance(v, y, ...rest));
  b.heldDef = () => (kind === 'sniper' ? { view: { zoomFov: 0.4 } } : { view: {} });
  b.phase = TICK_RATE * 2;
  b.post = { board, spot: i, kind, arrived: -1, hold: TICK_RATE * 30, until: TICK_RATE * 40, shots: 0, moving: false };
  const plan = { role: kind === 'sniper' ? 'sniper' : 'camper', arms: false, side: 'a', vantage: board };
  const r = b.actPost({ tick: 600, self: { slot: 3, pos: { ...board.spots[i].pos }, alive: true, size }, plan, physics: m.physics, nav: m.nav, others: [], inventory: [], held: 0 });
  return { yaw, stance: r.stance };
}

/** Places in view from a post, within 35° of `yaw`. */
function seen(m: Any, ground: readonly Vec3[], pos: Vec3, h: number, yaw: number): number {
  const eye = { x: pos.x, y: pos.y + h, z: pos.z };
  let n = 0;
  for (const p of ground) {
    const dx = p.x - eye.x;
    const dz = p.z - eye.z;
    const d = Math.hypot(dx, dz);
    if (d < 3 || d > 120 || (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / d < SIDE) continue;
    if (m.physics.lineOfSight(eye, { x: p.x, y: p.y + 1.2, z: p.z })) n++;
  }
  return n;
}

/** Posts of `kind` a body of `size` could be sent to and would see nothing from, and how many it could be sent to. */
function blind(id: string, kind: 'sniper' | 'camp', size: number): { blind: number; of: number } {
  const { m, board, ground, lanes } = onMap(id);
  while (!board.ready(kind, size)) board.step();
  let n = 0;
  let of = 0;
  try {
    board.spots.forEach((s: Any, i: number) => {
      if (s.kind !== kind) return;
      // (Only this post free: is it picked at all?)
      const only = { ...board, spots: board.spots };
      Object.setPrototypeOf(only, Object.getPrototypeOf(board));
      only.holder = new Int32Array(board.spots.length).fill(9);
      only.holdUntil = new Float64Array(board.spots.length).fill(1e9);
      only.holder[i] = -1;
      if (only.pick(kind, s.pos, 0, 110, createRng(1), undefined, -1, undefined, size) !== i) return;
      of++;
      const w = onPost(m, board, i, size);
      if (seen(m, [...ground, ...lanes], s.pos, STANCES[w.stance].eye * size, w.yaw) === 0) n++;
    });
  } finally {
    m.destroy();
  }
  return { blind: n, of };
}

describe('a sniper sees something from its post', () => {
  // (Of 20 posts there 10 saw no ground at all lying down the way they faced.)
  for (const [name, size] of [['standard', 1], ['small', BODY_SIZES.small.scale], ['large', BODY_SIZES.large.scale]] as const) {
    it(`on Bunker Cross, a ${name} body`, () => {
      const r = blind('bunker_cross', 'sniper', size);
      expect(r.of).toBeGreaterThan(14);
      expect(r.blind, `${r.blind} of ${r.of}`).toBe(0);
    }, 120000);
  }
});

describe('a camper sees something from its post', () => {
  // (Campers crouch: 1.02 m, 0.8 for a small body.)
  for (const [name, size] of [['standard', 1], ['small', BODY_SIZES.small.scale], ['large', BODY_SIZES.large.scale]] as const) {
    it(`on Riot Junction, a ${name} body`, () => {
      const r = blind('riot_junction', 'camp', size);
      expect(r.of).toBeGreaterThan(10);
      expect(r.blind, `${r.blind} of ${r.of}`).toBe(0);
    }, 120000);
  }
});

it('a post that sees ground lying down stays as it was found; the others are turned, crouched or left out', () => {
  const { m, board, ground } = onMap('bunker_cross');
  while (!board.ready('sniper', 1)) board.step();
  try {
    const kinds = { kept: 0, changed: 0 };
    board.spots.forEach((s: Any, i: number) => {
      if (s.kind !== 'sniper') return;
      const useful = seen(m, ground, s.pos, STANCES[2].eye, s.yaw) > 0;
      if (useful) {
        expect(board.lookFrom(i, 1)).toBeNull();
        expect(onPost(m, board, i, 1)).toEqual({ yaw: s.yaw, stance: 2 });
      } else expect(board.lookFrom(i, 1)).not.toBeNull();
      kinds[useful ? 'kept' : 'changed']++;
    });
    expect(kinds).toEqual({ kept: 10, changed: 10 });
  } finally {
    m.destroy();
  }
}, 60000);

it('posts are asked only for a kind and body size a bot wants, some 150 sight lines a tick', () => {
  const spots = Array.from({ length: 6 }, (_, i) => ({ pos: { x: i * 20, y: 0, z: 0 }, kind: i % 2 ? 'camp' : 'sniper', yaw: 0, reach: 90, height: 0, score: 1 }) as Any);
  const board = new VantageBoard(spots);
  // (No match behind it: nothing to wait for, spots as they were found.)
  expect(board.ready('sniper', 1)).toBe(true);
  let lines = 0;
  // Nothing in sight anywhere: the most there is to look at.
  const ground = Array.from({ length: 900 }, (_, i) => ({ x: (i % 30) * 4 - 40, y: 0, z: Math.floor(i / 30) * 4 - 60 }));
  board.watchFrom(ground, [ground.slice(0, 200)], () => (lines++, false));
  for (let t = 0; t < 100; t++) board.step();
  expect(lines).toBe(0);
  let ticks = 0;
  while (!board.ready('sniper', 1)) {
    const before = lines;
    board.step();
    ticks++;
    expect(lines - before).toBeLessThanOrEqual(150);
  }
  expect(ticks).toBeGreaterThan(10);
  // All three sniper posts see nothing: none is picked; the camp posts haven't been asked.
  expect(board.pick('sniper', { x: 0, y: 0, z: 0 }, 0, 200, createRng(1))).toBe(-1);
  expect(board.lookFrom(1, 1)).toBeNull();
  const after = lines;
  for (let t = 0; t < 100; t++) board.step();
  expect(lines).toBe(after);
});

describe('a post a map maker placed (a bot hint) keeps its place and its facing; how low a bot watches from it is worked out', () => {
  it('it lies down, crouches or stands: the lowest that sees over what is before it', () => {
    const ground = Array.from({ length: 900 }, (_, i) => ({ x: (i % 30) * 4 - 40, y: 0, z: Math.floor(i / 30) * 4 + 4 }));
    // (A wall this high before the spot: what is under it sees nothing.)
    const stanceBehind = (wall: number, size: number, kind: 'sniper' | 'camp' = 'sniper') => {
      const board = new VantageBoard([{ pos: { x: 0, y: 0, z: 0 }, kind, yaw: 0.2, reach: 90, height: 0, score: 2.6, hint: 'h' } as Any]);
      board.watchFrom(ground, [], (a) => a.y > wall);
      while (!board.ready(kind, size)) board.step();
      const look = board.lookFrom(0, size);
      if (look) expect({ yaw: look.yaw, reach: look.reach }).toEqual({ yaw: 0.2, reach: 90 });
      return look ? look.stance : null;
    };
    // Open ground: lying down, as placed. A window sill, a parapet: crouched, a small body standing. A wall over its head: as placed.
    expect([0, 0.9, 1.3, 3].map((wall) => stanceBehind(wall, 1))).toEqual([null, 1, 0, null]);
    expect([0, 0.9, 1.3, 3].map((wall) => stanceBehind(wall, BODY_SIZES.small.scale))).toEqual([null, 0, null, null]);
    expect([0, 0.9, 1.3, 3].map((wall) => stanceBehind(wall, BODY_SIZES.large.scale))).toEqual([null, 1, 0, null]);
    // A camper crouches as it is.
    expect([0, 0.9, 1.3, 3].map((wall) => stanceBehind(wall, 1, 'camp'))).toEqual([null, null, 0, null]);
  });

  it('at an upstairs window of the campus a sniper no longer lies down behind the wall', () => {
    // (Second floor of the school building, over the main walk: its sill is 0.9 m up.)
    const { m, board, ground, lanes } = onMap('st_johns', [{ id: 'h', kind: 'sniper', position: [-9.5, 4, -69.4], yaw: 0.175, radius: 1.5 }]);
    try {
      const i = board.spots.findIndex((s: Any) => s.hint === 'h');
      const pos = board.spots[i].pos;
      expect(seen(m, [...ground, ...lanes], pos, STANCES[2].eye, 0.175)).toBe(0);
      while (!board.ready('sniper', 1)) board.step();
      const w = onPost(m, board, i, 1);
      expect(w).toEqual({ yaw: 0.175, stance: 1 });
      expect(seen(m, [...ground, ...lanes], pos, STANCES[1].eye, 0.175)).toBeGreaterThan(20);
    } finally {
      m.destroy();
    }
  }, 60000);
});
