// Bot AI Phase C: parkour links (nav/parkour.ts, item 1), ground that goes (Scenario.surfaces, item 2), routes along a
// group's corridor and the per-tick search budget (item 4): drops, gap jumps and jumps up, played through the movement
// code at load; bots that take them; routes off a fallen bridge; a route that keeps to its corridor.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_CROUCH, BUTTON_JUMP, CORE_BOT_PROFILES, PhysicsWorld, TICK_DT, TICK_RATE, buildMapGeometry, initPhysics, loadMap, stepMovement, type MapDocument, type MoveState } from '../src/index.ts';
import { Match, findCorridors, initNavigation, mapNavigation, type Combatant } from '../src/match.ts';
import { parkourAlong, parkourInput, type ParkourLink } from '../src/nav/parkour.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** Open yard tiles, 3 × 3 (x and z from -4 to 20) or more along x, floor at 0. */
const yard = (spawns: [number, number, number][], wide = 3): MapDocument => {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < wide; x++) for (let z = 0; z < 3; z++) tiles.push({ id: `yard${x}${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  return makeMap(tiles, spawns);
};
const block = (id: string, center: [number, number], size: [number, number, number], y = 0, behaviour = 'solid') =>
  ({ id, kind: 'block', position: [center[0], y, center[1]], size, yaw: 0, material: null, behaviour, trigger: 'step', delaySeconds: 0.5, respawnSeconds: null, health: 100 }) as MapDocument['entities'][number];
const gun = (at: [number, number, number]) => ({ id: 'gun_1', kind: 'pickup', position: at, item: 'core.weapon_shotgun', respawnSeconds: null }) as MapDocument['entities'][number];
const loaded = (doc: MapDocument): MapDocument => {
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
};

/** Two platforms 2 m up (or `up`) across a 3 m gap (x 6 to 9), no stairs: the gap jump is the only way between them. */
const gapMap = (withGun: boolean, up = 2): MapDocument => {
  const doc = yard([
    [0, up, 8],
    [15, up, 8],
  ]);
  doc.entities.push(block('west', [1, 8], [10, up, 24]), block('east', [14.5, 8], [11, up, 24]));
  if (withGun) doc.entities.push(gun([15, up, 8]));
  return loaded(doc);
};

/** A ledge 1.1 m up in the yard, no steps: a jump up gets onto it. `far`: that many tiles (8 m) further along x. */
const ledgeMap = (far = 0): MapDocument => {
  const doc = yard(
    [
      [0, 0, 8],
      [0, 0, 0],
    ],
    3 + far,
  );
  doc.entities.push(block('ledge', [12 + far * 8, 8], [8, 1.1, 8]), gun([12 + far * 8, 1.1, 8]));
  return loaded(doc);
};

/** Plays a link through stepMovement with a bot's inputs (parkourInput), as the build does: where the body stands at the end. */
function play(physics: PhysicsWorld, link: ParkourLink): MoveState {
  const collider = physics.createPlayerCollider();
  let s: MoveState = { pos: { ...link.start, y: link.start.y + 0.1 }, velY: 0, grounded: false };
  let jumped = false;
  for (let t = 0; t < 120; t++) {
    const c = parkourInput(link, s.pos, s.grounded, jumped);
    if (c.jump) jumped = true;
    s = stepMovement(physics, collider, s, { seq: t, forward: 1, right: 0, yaw: c.yaw, pitch: 0, buttons: c.buttons }, 1, TICK_DT, 1, { autoChute: true });
    if (jumped && s.grounded && t > 10) break;
  }
  physics.removeCollider(collider);
  return s;
}

describe('parkour links', () => {
  it('finds a gap jump each way between two platforms, played through the movement code, the same every build', () => {
    const map = gapMap(false);
    const a = mapNavigation(map);
    const gaps = a.nav.parkour.filter((l) => l.kind === 'gap');
    expect(gaps.some((l) => l.start.x < 6 && l.end.x > 9)).toBe(true);
    expect(gaps.some((l) => l.start.x > 9 && l.end.x < 6)).toBe(true);
    // A jump, at its takeoff: past the start, before the edge.
    const g = gaps.find((l) => l.start.x < 6)!;
    expect(g.takeoff).toBeGreaterThan(0);
    expect(g.takeoff).toBeLessThan(3);
    // The movement code takes a body across (and the routes do too: one platform to the other).
    const end = play(a.physics, g);
    expect(end.pos.x).toBeGreaterThan(9);
    expect(end.pos.y).toBeGreaterThan(1.9);
    expect(a.nav.findPath({ x: 0, y: 2, z: 8 }, { x: 15, y: 2, z: 8 })).not.toBeNull();
    // (Down into the gap's floor only with a way back up out of it: a mantle onto a platform, sim/moves.ts MANTLE.)
    if (a.nav.parkour.some((l) => l.kind === 'drop' && l.end.y < 0.5)) expect(a.nav.parkour.some((l) => l.kind === 'up' && l.start.y < 0.5)).toBe(true);
    const b = mapNavigation(map);
    expect(b.nav.parkour).toEqual(a.nav.parkour);
    for (const x of [a, b]) {
      x.physics.free();
      x.nav.destroy();
    }
  });

  it('finds a jump up onto a ledge a step can’t climb, and the drop back down', () => {
    const map = ledgeMap();
    const built = mapNavigation(map);
    const up = built.nav.parkour.find((l) => l.kind === 'up');
    expect(up).toBeDefined();
    expect(up!.end.y).toBeGreaterThan(1);
    expect(built.nav.findPath({ x: 0, y: 0, z: 8 }, { x: 12, y: 1.1, z: 8 })).not.toBeNull();
    expect(built.nav.findPath({ x: 12, y: 1.1, z: 8 }, { x: 0, y: 0, z: 8 })).not.toBeNull();
    const end = play(built.physics, up!);
    expect(end.pos.y).toBeGreaterThan(1);
    // The parkour-only places: the ledge's top (where snipers look for spots others don't go).
    expect(built.nav.parkourPlaces().some((p) => p.y > 1 && Math.abs(p.x - 12) < 4)).toBe(true);
    built.physics.free();
    built.nav.destroy();
  });

  it('a jump up from the right takeoff clears the ledge; from too far back it doesn’t (the takeoff is what the build found)', () => {
    const map = ledgeMap();
    const built = mapNavigation(map);
    const up = built.nav.parkour.find((l) => l.kind === 'up')!;
    expect(play(built.physics, up).pos.y).toBeGreaterThan(1);
    // Jumping straight away from a long way back falls short (lands on the yard).
    const back = { ...up, start: { x: up.start.x - Math.sin(up.yaw) * 4, y: up.start.y, z: up.start.z - Math.cos(up.yaw) * 4 }, takeoff: 0 };
    expect(parkourAlong(back, up.start)).toBeCloseTo(4, 1);
    expect(play(built.physics, back).pos.y).toBeLessThan(0.5);
    // (The inputs: a jump at the takeoff, then the legs tucked up for a high ledge.)
    const c = parkourInput({ ...up, tuck: true }, up.start, true, false);
    expect(c.buttons & BUTTON_JUMP).toBe(up.takeoff <= 0 ? BUTTON_JUMP : 0);
    expect(parkourInput({ ...up, tuck: true }, up.start, false, true).buttons & BUTTON_CROUCH).toBe(BUTTON_CROUCH);
    built.physics.free();
    built.nav.destroy();
  });
});

describe('bots take parkour links', () => {
  it('a bot jumps the gap to the gun on the other platform', () => {
    const match = new Match(gapMap(true), undefined, 3);
    const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 })!;
    bot.move = { pos: { x: 0, y: 2, z: 8 }, velY: 0, grounded: true };
    let crossed = -1;
    for (let t = 0; t < TICK_RATE * 20 && crossed < 0; t++) {
      match.step();
      if (bot.alive && bot.move.pos.x > 9.5 && bot.move.pos.y > 1.8) crossed = t;
    }
    expect(crossed).toBeGreaterThan(0);
    // (A move counts once the bot is down and standing.)
    for (let t = 0; t < 30; t++) match.step();
    expect(bot.bot!.parkourDone.gap).toBeGreaterThan(0);
    match.destroy();
  });

  // (Down in the gap it hops to get out, and each hop there was a miss of its own: three of them, a second later, and the
  // jump was off for everyone. On Iron Coast one fall into the sunken deck did that. 2 m deep it climbs out again.)
  it.each([5, 2])('a bot that falls short once has missed the jump once, whatever it does down there (%i m deep)', (deep) => {
    const match = new Match(gapMap(true, deep), undefined, 3);
    const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 })!;
    bot.move = { pos: { x: 0, y: deep, z: 8 }, velY: 0, grounded: true };
    let fell = -1;
    let down = 0;
    for (let t = 0; t < TICK_RATE * 20 && (fell < 0 || t < fell + TICK_RATE * 4); t++) {
      match.step();
      if (fell < 0 && !bot.move.grounded && bot.move.pos.x > 6.3) {
        fell = t;
        bot.move = { ...bot.move, pos: { ...bot.move.pos, x: 7.5, y: 1 }, velY: 0 };
      } else if (fell >= 0 && bot.move.grounded) {
        if (bot.move.pos.y > deep - 0.3) break;
        down++;
      }
    }
    expect(fell).toBeGreaterThan(0);
    expect(down).toBeGreaterThan(3);
    expect(bot.bot!.parkourMissed).toBe(1);
    expect(match.nav!.linksOff).toBe(0);
    match.destroy();
  });

  // (The Void Decks' draft, 2026-12-31: a deck in the void, its gap jumps coming down beside jump pads. Half its falls were these three.)
  describe('over a deep gap it does not walk off the edge', () => {
    type Mind = { link: { l: ParkourLink; jumped: number } | null; padFlights: number };
    /** A bot at `x` on the west platform, 5 m up, after the gun on the east one; `each` tick; how low it got, and whether it got over. */
    const run = (x: number, each: (bot: Combatant, mind: Mind, t: number) => void, more: MapDocument['entities'] = []) => {
      const doc = gapMap(true, 5);
      doc.entities.push(...more);
      const match = new Match(loaded(doc), undefined, 3);
      const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 })!;
      bot.move = { pos: { x, y: 5, z: 8 }, velY: 0, grounded: true };
      let low = 5;
      let over = false;
      for (let t = 0; t < TICK_RATE * 8 && low > 3 && (more.length || !over); t++) {
        match.step();
        each(bot, bot.bot as unknown as Mind, t);
        low = Math.min(low, bot.move.pos.y);
        over = bot.move.grounded && bot.move.pos.x > 9.5 && bot.move.pos.y > 4.8;
      }
      const flights = (bot.bot as unknown as Mind).padFlights;
      match.destroy();
      return { low, over, flights };
    };

    // (Whether it goes wrong hangs on the tick it leaves the ground, so a spread of hops.)
    it('come to the jump in the air, off a hop: down first, then the jump', () => {
      const lows: number[] = [];
      for (const from of [-0.7, -0.4, -0.1]) for (const up of [3, 5, 6.5]) {
        let hopped = false;
        const r = run(0, (bot, mind) => {
          if (hopped || !mind.link || mind.link.jumped >= 0 || parkourAlong(mind.link.l, bot.move.pos) < from - 0.6) return;
          hopped = true;
          const l = mind.link.l;
          bot.move = { ...bot.move, pos: { x: l.start.x + from, y: 5.2, z: l.start.z }, velY: up, grounded: false };
          (mind.link as unknown as { on: boolean }).on = false;
        });
        expect(hopped).toBe(true);
        lows.push(+r.low.toFixed(1));
      }
      expect(Math.min(...lows), lows.join(' ')).toBeGreaterThan(4.5);
    });

    it('put down beside the jump\u2019s start: back to it, not straight at its far end', () => {
      let moved = false;
      const r = run(0, (bot, mind) => {
        if (moved || !mind.link || mind.link.jumped >= 0 || parkourAlong(mind.link.l, bot.move.pos) < -0.7) return;
        moved = true;
        const l = mind.link.l;
        bot.move = { pos: { x: l.start.x, y: 5, z: l.start.z + 1.6 }, velY: 0, grounded: true };
      });
      expect(moved).toBe(true);
      expect(r.low).toBeGreaterThan(4.5);
      expect(r.over).toBe(true);
    });

    it('come down on a jump pad: it lets the pad throw it, and does not steer against it into the gap', () => {
      const lows: number[] = [];
      let against = 0;
      let flights = 0;
      for (const at of [9.8, 10.3, 10.8]) for (const x of [0, 0.15, 0.3, 0.45]) {
        // (A row of them: wherever along the edge it jumps.)
        const pads = Array.from({ length: 12 }, (_, i) => ({ id: `pad_${i}`, kind: 'pad', position: [at, 5, -1.5 + i * 1.5], yaw: -Math.PI / 2, power: 9, push: 9.9 }) as MapDocument['entities'][number]);
        // (Thrown back, and still at its jump: it runs on against the throw.)
        const r = run(x, (bot, mind) => (against += (bot.move.vx ?? 0) < -5 && !bot.move.grounded && (mind.link?.jumped ?? -1) >= 0 ? 1 : 0), pads);
        flights += r.flights;
        lows.push(+r.low.toFixed(1));
      }
      expect(flights).toBeGreaterThan(12);
      // (A throw is seen a tick or two on.)
      expect(against / flights).toBeLessThanOrEqual(2);
      expect(Math.min(...lows), lows.join(' ')).toBeGreaterThan(4.5);
    });
  });

  it('a bot jumps up onto the ledge for the gun on it', () => {
    const match = new Match(ledgeMap(), undefined, 5);
    const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 })!;
    bot.move = { pos: { x: 0, y: 0, z: 8 }, velY: 0, grounded: true };
    let up = -1;
    for (let t = 0; t < TICK_RATE * 20 && up < 0; t++) {
      match.step();
      if (bot.alive && bot.move.pos.y > 1 && bot.move.pos.x > 8.5) up = t;
    }
    expect(up).toBeGreaterThan(0);
    for (let t = 0; t < 30; t++) match.step();
    expect(bot.bot!.parkourDone.up).toBeGreaterThan(0);
    match.destroy();
  });

  // (A link a bot is held up at for 4 s is switched off for everyone. That clock ran on after the jump and on the way back
  // to the link, so a bot soon back at one had been "held up" the moment it came: on Iron Coast the one way out of a sunken
  // floor went that way, and every bot that dropped in there stood there for the rest of the match.)
  for (const [how, off] of [
    ['made', (b: Combatant) => b.bot!.parkourDone.up > 0],
    ['been knocked off', (b: Combatant) => !b.move.grounded && b.move.pos.y > 0.3],
  ] as const) {
    it(`a bot soon back at a jump it has ${how} takes it again, and the jump stays open for everyone`, () => {
      const match = new Match(ledgeMap(4), undefined, 5);
      const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 })!;
      bot.move = { pos: { x: 0, y: 0, z: 8 }, velY: 0, grounded: true };
      let first = -1;
      let again = -1;
      for (let t = 0; t < TICK_RATE * 30 && again < 0; t++) {
        match.step();
        if (first < 0 && off(bot)) {
          // (Back at the far end of the yard: more than four seconds' run from the ledge.)
          first = t;
          bot.move = { pos: { x: 0, y: 0, z: 8 }, velY: 0, grounded: true };
        } else if (first >= 0 && bot.move.grounded && bot.move.pos.y > 1) again = t;
      }
      expect(first).toBeGreaterThan(0);
      expect(match.nav!.linksOff).toBe(0);
      expect(again).toBeGreaterThan(first);
      match.destroy();
    });
  }

  it('a bot held up at a jump still gives it up after four seconds there in all, though it loses the jump and comes back to it', () => {
    const match = new Match(ledgeMap(2), undefined, 5);
    const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 })!;
    bot.move = { pos: { x: 0, y: 0, z: 8 }, velY: 0, grounded: true };
    const mind = bot.bot as unknown as { link: { l: ParkourLink } | null };
    let at: MoveState | null = null;
    let held = 0;
    for (let t = 0; t < TICK_RATE * 20 && !match.nav!.linksOff; t++) {
      match.step();
      const l = mind.link?.l;
      if (!at && l && parkourAlong(l, bot.move.pos) > -0.5) at = { pos: { ...bot.move.pos }, velY: 0, grounded: true };
      if (!at) continue;
      // (Held just short of the takeoff for a second, then two seconds' run back with its link cleared, as by a stuck recovery.)
      held++;
      bot.move = { ...at, pos: { ...at.pos } };
      if (held % TICK_RATE) continue;
      bot.move.pos.x -= 16;
      mind.link = null;
      at = null;
    }
    expect(match.nav!.linksOff).toBe(1);
    // (The last steps up to it count too.)
    expect(held).toBeGreaterThan(TICK_RATE * 3.5);
    expect(held).toBeLessThan(TICK_RATE * 5);
    match.destroy();
  });
});

describe('ground that goes', () => {
  it('routes keep off a bridge once it has crumbled, round by the walkway that is still there', () => {
    // Two platforms 3 m up, a crumbling bridge between them (z 6 to 10) and a solid walkway further round (z 16 to 20).
    const doc = yard([
      [0, 3, 8],
      [16, 3, 8],
    ]);
    doc.entities.push(block('west', [0, 8], [8, 3, 24]), block('east', [16, 8], [8, 3, 24]), block('bridge', [8, 8], [8, 0.4, 4], 2.6, 'crumble'), block('walk', [8, 18], [8, 0.4, 4], 2.6));
    const map = loaded(doc);
    const geometry = buildMapGeometry(map);
    expect(geometry.length).toBeGreaterThan(0);
    const match = new Match(map, undefined, 7);
    match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 });
    const from = { x: 0, y: 3, z: 8 };
    const to = { x: 16, y: 3, z: 8 };
    const maxZ = (p: { z: number }[] | null) => Math.max(...(p ?? []).map((c) => c.z));
    const before = match.nav.findPath(from, to);
    expect(before).not.toBeNull();
    expect(maxZ(before)).toBeLessThan(12);
    // Someone steps on the bridge: it crumbles (half a second), and a few ticks on every route keeps off it.
    const walker = match.addHuman('h')!;
    walker.move = { pos: { x: 8, y: 3, z: 8 }, velY: 0, grounded: true };
    for (let t = 0; t < TICK_RATE * 2; t++) match.step();
    const after = match.nav.findPath(from, to);
    expect(after).not.toBeNull();
    expect(maxZ(after)).toBeGreaterThan(14);
    match.destroy();
  });
});

describe('routes along a corridor, and the search budget', () => {
  it('Bunker Cross: a route along each of the three lanes between the flags keeps to that lane all the way (NavWorld.pathAlong)', () => {
    const map = loadMap(readFileSync(new URL('../../../maps/bunker_cross.json', import.meta.url), 'utf8'));
    if (!map.ok) throw new Error('bunker_cross failed to load');
    const built = mapNavigation(map.map);
    const [from, to] = map.map.entities.filter((e) => e.kind === 'flag').map((e) => ({ x: e.position[0], y: e.position[1], z: e.position[2] }));
    const trip = findCorridors(built.nav, from!, to!);
    expect(trip.corridors.length).toBe(3);
    for (const c of trip.corridors) {
      const path = built.nav.pathAlong(from!, c.polys, to!);
      expect(path).not.toBeNull();
      // Every 2 m of it within a few metres of the lane's own line (the lanes are 10 m and more apart), to the flag.
      for (let i = 1; i < path!.length; i++) {
        const a = path![i - 1]!;
        const b = path![i]!;
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 2));
        for (let k = 0; k <= n; k++) {
          const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
          expect(Math.min(...c.line.map((q) => Math.hypot(q.x - p.x, q.z - p.z)))).toBeLessThan(5);
        }
      }
      const end = path![path!.length - 1]!;
      expect(Math.hypot(end.x - to!.x, end.z - to!.z)).toBeLessThan(1.5);
    }
    // Not to somewhere other than the lane's end.
    expect(built.nav.pathAlong(from!, trip.corridors[1]!.polys, { x: (from!.x + to!.x) / 2, y: from!.y, z: (from!.z + to!.z) / 2 })).toBeNull();
    built.physics.free();
    built.nav.destroy();
  });

  it('a tick has so many route searches; the rest wait for the next', () => {
    const built = mapNavigation(gapMap(false));
    built.nav.beginTick(2);
    expect([built.nav.takeSearch(), built.nav.takeSearch(), built.nav.takeSearch()]).toEqual([true, true, false]);
    expect(built.nav.searchesPutOff).toBe(1);
    built.nav.beginTick(2);
    expect(built.nav.takeSearch()).toBe(true);
    built.physics.free();
    built.nav.destroy();
  });
});

describe('off a sill outside a wall', () => {
  it('Capitol Mall: a bot on the sill outside an office wall gets off it (its nearest navmesh is behind the wall)', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/capitol_mall.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('capitol_mall failed to load');
    const match = new Match(r.map, undefined, 2);
    const bot = match.addBot('b', { ...CORE_BOT_PROFILES[0]!, exploration: 0 })!;
    match.step();
    const sill = { x: 139.58, y: 4.02, z: 10.61 };
    // Without a check for what's in the way, the room behind the wall reads as on the navmesh: no way on is looked for.
    expect(match.nav.wayOnto(sill)).toBeNull();
    const clear = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => [0.5, 1.2].every((h) => match.physics.lineOfSight({ x: a.x, y: Math.max(a.y, b.y) + h, z: a.z }, { x: b.x, y: Math.max(a.y, b.y) + h, z: b.z }));
    const onto = match.nav.wayOnto(sill, clear);
    expect(onto).not.toBeNull();
    expect(onto!.x).toBeLessThan(140);
    bot.move = { pos: { ...sill }, velY: 0, grounded: true };
    let off = -1;
    for (let t = 0; t < TICK_RATE * 15 && off < 0; t++) {
      match.step();
      if (bot.alive && match.nav.nearestPoly(bot.move.pos, { x: 0.6, y: 1, z: 0.6 })) off = t;
    }
    expect(off).toBeGreaterThanOrEqual(0);
    match.destroy();
  });
});
