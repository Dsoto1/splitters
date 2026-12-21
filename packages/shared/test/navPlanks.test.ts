import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, initPhysics, loadMap, type MapDocument, type MatchRules } from '../src/index.ts';
import { Match, OUT_OF_BOUNDS, initNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/**
 * NAV-PLANKS (AS-B1, docs/ancient-suns/AS-B1.md point 3): a room whose only way out is closed by something breakable
 * (Breakable Planks, a breakable wall) is part of the play area: you can break your way out. The out-of-play return
 * moved anyone standing there through the standing planks after 6 s (the navmesh has the block as level, so the room
 * was a patch cut off from the spawns' area). A room closed by a solid block is still cut off, and still returned from.
 */
type Closer = 'planks' | 'wall' | 'solid';
function rooms(closer: Closer): MapDocument {
  // Room A (cell 0, x -4..4) and room B (cells 1 and 2, x 4..20): B is the bigger, so A is the patch that could be cut off.
  const wall = closer === 'wall';
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0, ...(wall ? { edges: { '0,0,0:E': 'wall' }, breakWalls: { sides: ['0,0,0:E'], health: 200, shots: true } } : {}) },
      { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0, ...(wall ? { edges: { '0,0,0:W': 'wall' } } : {}) },
      { id: 'room_c', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ] as MapDocument['classicStructure']['tiles'],
    [[-2, 0, 0], [10, 0, 0], [18, 0, 0]],
  );
  // In the doorway between A and B (x 4, z -1.25..1.25).
  if (closer !== 'wall') map.entities.push({ id: 'closer', kind: 'block', position: [4, 0, 0], size: [0.3, 3, 3], yaw: 0, material: null, tint: null, behaviour: closer === 'planks' ? 'breakable' : 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 } as unknown as MapDocument['entities'][number]);
  return map;
}

/** One player standing still in room A for `seconds`: where they end up. */
function standInRoomA(closer: Closer, seconds = OUT_OF_BOUNDS.back + 2): { x: number; stranded: boolean } {
  const r = loadMap(rooms(closer));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  const rules: MatchRules = { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0, timeLimitSeconds: 0 };
  const match = new Match(r.map, rules, 1);
  const me = match.addHuman('me')!;
  match.step();
  me.move = { ...me.move, pos: { x: -2, y: 0, z: 0 }, velY: 0, grounded: true };
  let seq = 0;
  for (let t = 0; t < TICK_RATE * seconds; t++) {
    match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
    match.step();
  }
  return { x: me.move.pos.x, stranded: (match as unknown as { nav: { stranded(p: { x: number; y: number; z: number }): boolean } }).nav.stranded({ x: -2, y: 0, z: 0 }) };
}

describe('NAV-PLANKS: nobody is returned through a standing breakable blocker', () => {
  it('a room closed only by Breakable Planks is in the play area: its player stays there', () => {
    const r = standInRoomA('planks');
    expect(r.stranded).toBe(false);
    expect(r.x).toBeLessThan(4);
  });

  it('so is a room closed only by a breakable wall', () => {
    const r = standInRoomA('wall');
    expect(r.stranded).toBe(false);
    expect(r.x).toBeLessThan(4);
  });

  it('a room closed by a solid block is still cut off, and its player is still returned', () => {
    const r = standInRoomA('solid');
    expect(r.stranded).toBe(true);
    expect(r.x).toBeGreaterThan(4);
  });
});
