import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CORE_BOT_PROFILES, DEFAULT_RULES, DEFAULT_ZOMBIES_RULES, NPC_ID_BASE, TICK_RATE, initPhysics, loadMap, playableModes, type GameEvent, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { ZOMBIE_BREAK_SECONDS, ZOMBIE_FIRST_BREAK_SECONDS, ZOMBIE_LOST_SECONDS, ZombieSurvival, zombieCap, zombiesInWave, type ZombieHost } from '../src/sim/zombies.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A scripted host: players are plain records, zombies are IDs we kill by hand. */
function fakeHost(players = 2) {
  const state = {
    tick: 0,
    players: Array.from({ length: players }, (_, i) => ({ slot: i, alive: true, pos: { x: 0, y: 0, z: 0 }, eye: { x: 0, y: 1.6, z: 0 }, bot: false })),
    zombies: new Map<number, boolean>(),
    at: new Map<number, Vec3>(),
    cutOff: (_p: Vec3): boolean => false,
    seen: false,
    events: [] as GameEvent[],
    defeated: false,
    nextId: 1000,
  };
  const host: ZombieHost = {
    get tick() {
      return state.tick;
    },
    players: () => state.players,
    spawnSpots: (): Vec3[] => [
      { x: 40, y: 0, z: 0 },
      { x: 5, y: 0, z: 0 },
    ],
    inPlay: (p) => !state.cutOff(p),
    sees: () => state.seen,
    spawnZombie: (pos) => {
      const id = state.nextId++;
      state.at.set(id, { ...pos });
      state.zombies.set(id, true);
      return id;
    },
    zombieAt: (id) => (state.zombies.get(id) ? state.at.get(id)! : null),
    takeAway: (id) => void state.zombies.delete(id),
    revive: (slot) => (state.players[slot]!.alive = true),
    emit: (ev) => state.events.push(ev),
    defeat: () => (state.defeated = true),
    random: () => 0.5,
  };
  return { state, host };
}

const run = (z: ZombieSurvival, state: { tick: number }, seconds: number) => {
  for (let i = 0; i < seconds * TICK_RATE; i++) {
    state.tick++;
    z.step();
  }
};

describe('zombie survival director', () => {
  it('waits, then raises a wave a few at a time, away from the players', () => {
    const { state, host } = fakeHost(2);
    const z = new ZombieSurvival(host);
    run(z, state, ZOMBIE_FIRST_BREAK_SECONDS - 1);
    expect(z.wave).toBe(0);
    expect(state.zombies.size).toBe(0);
    run(z, state, 2);
    expect(z.wave).toBe(1);
    expect(state.events.some((e) => e.e === 'msg' && e.text === 'Wave 1')).toBe(true);
    // Not all at once: one every second or so.
    expect(state.zombies.size).toBeGreaterThan(0);
    expect(state.zombies.size).toBeLessThan(zombiesInWave(1, 2));
    run(z, state, 30);
    // No more than the cap up at once; the rest wait their turn.
    expect(state.zombies.size).toBe(Math.min(zombiesInWave(1, 2), zombieCap(1, 2)));
    expect(z.left).toBe(zombiesInWave(1, 2));
  });

  it('clears a wave, takes a break, brings the fallen back and sends a bigger wave', () => {
    const { state, host } = fakeHost(2);
    const z = new ZombieSurvival(host);
    run(z, state, ZOMBIE_FIRST_BREAK_SECONDS + 30);
    state.players[1]!.alive = false;
    // Kill them as they come until the wave is done.
    for (let i = 0; i < 40 && z.left > 0; i++) {
      for (const id of state.zombies.keys()) state.zombies.set(id, false);
      run(z, state, 2);
    }
    expect(z.left).toBe(0);
    expect(z.snapshot()[2]).toBeGreaterThan(0);
    expect(state.events.some((e) => e.e === 'msg' && e.text === 'Wave 1 cleared')).toBe(true);
    run(z, state, ZOMBIE_BREAK_SECONDS - 1);
    expect(z.wave).toBe(2);
    expect(state.players[1]!.alive).toBe(true);
    expect(z.left).toBe(zombiesInWave(2, 2));
    expect(zombiesInWave(2, 2)).toBeGreaterThan(zombiesInWave(1, 2));
  });

  it('ends the game when nobody is left standing', () => {
    const { state, host } = fakeHost(2);
    const z = new ZombieSurvival(host);
    run(z, state, ZOMBIE_FIRST_BREAK_SECONDS + 2);
    for (const p of state.players) p.alive = false;
    run(z, state, 1);
    expect(state.defeated).toBe(true);
  });

  it('raises them only where there is a way out, and somewhere all the same when no place has one', () => {
    const { state, host } = fakeHost(1);
    const spots = Array.from({ length: 20 }, (_, i) => ({ x: 20 + 2 * i, y: 0, z: 0 }));
    host.spawnSpots = () => spots;
    let roll = 0;
    host.random = () => (roll = (roll + 0.37) % 1);
    state.cutOff = (p) => p.x !== 34 && p.x !== 50;
    run(new ZombieSurvival(host), state, ZOMBIE_FIRST_BREAK_SECONDS + 20);
    expect(new Set([...state.at.values()].map((p) => p.x))).toEqual(new Set([34, 50]));
    const none = fakeHost(1);
    none.state.cutOff = () => true;
    run(new ZombieSurvival(none.host), none.state, ZOMBIE_FIRST_BREAK_SECONDS + 20);
    expect(none.state.zombies.size).toBeGreaterThan(0);
  });

  it('one that gets no nearer to anybody, out of sight, comes up elsewhere: the wave can always be beaten', () => {
    const { state, host } = fakeHost(2);
    const z = new ZombieSurvival(host);
    run(z, state, ZOMBIE_FIRST_BREAK_SECONDS + 20);
    const [stuck, coming, near] = [...state.zombies.keys()] as [number, number, number];
    state.at.set(near, { x: 10, y: 0, z: 0 });
    const left = z.left;
    for (let s = 0; s < ZOMBIE_LOST_SECONDS + 2; s++) {
      state.at.get(coming)!.x -= 0.6;
      run(z, state, 1);
    }
    expect([state.zombies.has(stuck), state.zombies.has(coming), state.zombies.has(near)]).toEqual([false, true, true]);
    expect(z.left).toBe(left);
    // Close by it gets twice as long (it may be behind a door), but not for ever.
    run(z, state, ZOMBIE_LOST_SECONDS);
    expect([state.zombies.has(near), z.left]).toEqual([false, left]);
    // Right under somebody, on a floor with no way up, is as lost as far away.
    const under = fakeHost(1);
    const z3 = new ZombieSurvival(under.host);
    run(z3, under.state, ZOMBIE_FIRST_BREAK_SECONDS + 20);
    const low = [...under.state.zombies.keys()][0]!;
    under.state.at.set(low, { x: 1, y: -3.6, z: 0 });
    run(z3, under.state, ZOMBIE_LOST_SECONDS + 2);
    expect(under.state.zombies.has(low)).toBe(false);
    // In somebody's sight it stays: it can be shot.
    const s2 = fakeHost(1);
    s2.state.seen = true;
    const z2 = new ZombieSurvival(s2.host);
    run(z2, s2.state, ZOMBIE_FIRST_BREAK_SECONDS + 20);
    const first = [...s2.state.zombies.keys()][0]!;
    run(z2, s2.state, ZOMBIE_LOST_SECONDS + 5);
    expect(s2.state.zombies.has(first)).toBe(true);
  });
});

/** An open yard of 4 × 4 cells. */
function yard(): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) tiles.push({ id: `yard_${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 });
  const r = loadMap(makeMap(tiles, [[4, 0, 4], [8, 0, 4]]));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

describe('zombies mode', () => {
  it.each(['core.zombies', 'core.horde'] as const)('%s on a map with a cut-off rim: every one rises where it can get out', (mode) => {
    // Four places in five of Atomic Court's floor are ground outside its walls, or under it (more of it than of the map).
    const r = loadMap(readFileSync(new URL('../../../maps/atomic_court.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('atomic_court');
    const match = new Match(r.map, DEFAULT_RULES[mode], 2);
    // (A side of three: one player alone meets a wave's soldiers one by one.)
    const side = ['Ann', 'Bea', 'Cid'].map((n) => match.addHuman(n)!);
    const seen = new Set<number>();
    const out: Vec3[] = [];
    for (let t = 0; t < TICK_RATE * 60; t++) {
      match.step();
      for (const c of side) c.health = c.maxHealth;
      for (const z of match.actors()) {
        if (!z.npc || seen.has(z.slot)) continue;
        seen.add(z.slot);
        if (!match.inPlay(z.move.pos, true)) out.push({ ...z.move.pos });
      }
    }
    expect(seen.size).toBeGreaterThan(5);
    expect(out).toEqual([]);
  });

  /**
   * Open ground, 40 m a side, with two decks 3.5 m up: a closed room (walls all round, a sill 1.2 m high under its one
   * window) and an open ledge. Neither has stairs.
   */
  function decks(): MapDocument {
    const map = makeMap(Array.from({ length: 25 }, (_, i) => ({ id: `y${i}`, tile: 'core.yard', x: i % 5, y: Math.floor(i / 5), z: 0, rotation: 0 as const })), [[16, 0, 30]]);
    map.metadata.supportedModes = ['core.zombies'];
    const block = (id: string, position: Vec3, size: [number, number, number]) => map.entities.push({ id, kind: 'block', position: [position.x, position.y, position.z], size, yaw: 0, pitch: 0, material: null, tint: null, behaviour: 'solid', trigger: null } as unknown as MapDocument['entities'][number]);
    for (const [id, x] of [['room', 6], ['ledge', 26]] as const) block(id, { x, y: 3.1, z: 6 }, [8, 0.4, 8]);
    for (const dx of [-3.8, 3.8]) block(`wall${dx}`, { x: 6 + dx, y: 3.5, z: 6 }, [0.4, 3, 8]);
    block('back', { x: 6, y: 3.5, z: 2.2 }, [8, 3, 0.4]);
    block('sill', { x: 6, y: 3.5, z: 9.8 }, [8, 1.2, 0.4]);
    return map;
  }

  it('a wave never rises in a closed room upstairs: the ground under its floor is no way down', () => {
    const match = new Match(decks(), DEFAULT_ZOMBIES_RULES, 3);
    match.addHuman('me');
    match.step();
    const up = match.nav.places().filter((p) => Math.abs(p.y - 3.5) < 0.5);
    const room = up.filter((p) => p.x < 12);
    const ledge = up.filter((p) => p.x > 20);
    expect([room.length > 0, ledge.length > 0]).toEqual([true, true]);
    expect(room.filter((p) => match.inPlay(p, true))).toEqual([]);
    // (An open ledge as high as the room still counts: there they only have to step off.)
    expect(ledge.filter((p) => !match.inPlay(p, true))).toEqual([]);
  });

  it('is offered on every map', () => {
    expect(playableModes(yard())).toContain('core.zombies');
  });

  it('bots hold out: the zombies come straight for them and the bots cut them down, wave after wave', () => {
    const match = new Match(yard(), DEFAULT_ZOMBIES_RULES, 3);
    const bots = [match.addBot('a', CORE_BOT_PROFILES[3]!), match.addBot('b', CORE_BOT_PROFILES[3]!)].filter(Boolean);
    expect(bots.length).toBe(2);
    expect(bots.every((b) => b!.faction === 'players')).toBe(true);
    const events: GameEvent[] = [];
    // Each zombie's distance to the nearest bot when first seen, and the closest it got after.
    const gap = new Map<number, { first: number; best: number }>();
    for (let t = 0; t < TICK_RATE * 60; t++) {
      events.push(...match.step());
      for (const z of match.actors()) {
        if (z.npc?.role !== 'zombie' || !z.alive) continue;
        const d = Math.min(...bots.filter((b) => b!.alive).map((b) => Math.hypot(z.move.pos.x - b!.move.pos.x, z.move.pos.z - b!.move.pos.z)));
        const g = gap.get(z.slot);
        if (!g) gap.set(z.slot, { first: d, best: d });
        else g.best = Math.min(g.best, d);
      }
    }
    expect(match.zombies!.wave).toBeGreaterThanOrEqual(2);
    expect(events.filter((e) => e.e === 'kill' && e.victim >= NPC_ID_BASE).length).toBeGreaterThan(5);
    // They closed in on the living (most got a good deal closer than where they rose).
    const closed = [...gap.values()].filter((g) => g.best < g.first - 4).length;
    expect(closed).toBeGreaterThan(gap.size / 2);
  });

  it('zombies claw a player who stands still, and the game ends when nobody is left', () => {
    const match = new Match(yard(), DEFAULT_ZOMBIES_RULES, 5);
    const me = match.addHuman('me')!;
    const events: GameEvent[] = [];
    for (let t = 0; t < TICK_RATE * 90 && !events.some((e) => e.e === 'round_end'); t++) events.push(...match.step());
    expect(events.some((e) => e.e === 'melee' && e.s >= NPC_ID_BASE && e.hit === me.slot)).toBe(true);
    expect(events.find((e) => e.e === 'round_end')).toMatchObject({ outcome: 'defeat' });
    expect(events.some((e) => e.e === 'msg' && e.text === 'Overrun on wave 1')).toBe(true);
  });
});
