/**
 * AS-LOGIC study (docs/design/logic/2026-12-20-as-logic.md), sequence 2: a destroyed brace completes an objective,
 * which starts an encounter; clearing it completes a second objective. The reward is tracked apart from both.
 * Only what MapMaker's Logic panel authors today. Study branch proto/as-logic: never merges.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, DEFAULT_COOP_RULES, initPhysics, validateMap, type MapDocument, type MapEntity } from '../../src/index.ts';
import { Match, initNavigation, type Combatant } from '../../src/match.ts';
import { makeMap } from '../helpers.ts';
import { Driver, act, codes, cond, loaded, rule } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const E = Math.PI / 2;

/** Three rooms along +X (centres 0, 8, 16). The brace stands in room A; the squad waits in room C; the reward lies in room B. */
function braceHall(brace: MapEntity): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_c', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, 0]],
  );
  map.entities.push(
    brace,
    { id: 'enc_1', kind: 'encounter', position: [16, 0, 0], yaw: -E, faction: 'syndicate', roster: { trooper: 2, gunner: 0, heavy: 0 }, activeCap: 4, reinforcements: 0, perPlayer: 0, respawnSeconds: 1, radius: 2, order: 'hold', orderTarget: null, startActive: false, difficulty: 'normal' },
    { id: 'pk_reward', kind: 'pickup', position: [8, 0, 3], item: 'core.health_small', respawnSeconds: null },
  );
  map.logic = {
    variables: [{ id: 'var_reward', name: 'reward taken', initial: 0 }],
    timers: [],
    objectives: [
      { id: 'obj_brace', text: 'Break the brace', startActive: true, marker: 'brace_1' },
      { id: 'obj_clear', text: 'Clear the hall', startActive: false, marker: 'enc_1' },
    ],
    rules: [
      rule({ id: 'r_hide_reward', name: 'reward waits', when: { event: 'match_start', target: null }, do: [act('disable', { target: 'pk_reward' })] }),
      rule({ id: 'r_brace', name: 'brace breaks', once: true, when: { event: 'destroyed', target: 'brace_1' }, do: [act('objective', { target: 'obj_brace', state: 'complete' })] }),
      rule({ id: 'r_wake', name: 'squad wakes', when: { event: 'objective_completed', target: 'obj_brace' }, do: [act('objective', { target: 'obj_clear', state: 'active' }), act('encounter_start', { target: 'enc_1' }), act('sound', { state: 'alarm' })] }),
      rule({ id: 'r_clear', name: 'hall cleared', when: { event: 'encounter_cleared', target: 'enc_1' }, do: [act('objective', { target: 'obj_clear', state: 'complete' }), act('enable', { target: 'pk_reward' }), act('sound', { state: 'chime' }), act('message', { text: 'The hall is clear', value: 3 })] }),
      rule({ id: 'r_reward', name: 'reward taken', once: true, when: { event: 'pickup_taken', target: 'pk_reward' }, do: [act('set_var', { target: 'var_reward', value: 1 })] }),
    ],
  };
  return map;
}

const boards = (extra: Partial<Extract<MapEntity, { kind: 'destructible' }>> = {}): MapEntity => ({ id: 'brace_1', kind: 'destructible', model: 'boards', position: [2, 0, 0], yaw: E, health: 20, explosiveOnly: false, ...extra });

function start(map: MapDocument): Driver {
  const match = new Match(loaded(map), DEFAULT_COOP_RULES, 3);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  d.run(2);
  return d;
}

/** Shoot from the spawn at the brace's middle until it breaks (at most 10 bursts). */
function shootBrace(d: Driver): void {
  d.place(-2, 0, 0, E);
  const pitch = -Math.atan2(0.6, 4);
  for (let i = 0; i < 10 && d.match.scenario.destructibleAlive('brace_1'); i++) {
    d.input({ yaw: E, pitch, buttons: BUTTON_FIRE });
    d.run(30, { yaw: E, pitch });
  }
}

const npcsOf = (m: Match) => [...m.npcs.values()].filter((c) => c.alive && c.npc?.encounter === 'enc_1');
function killSquad(m: Match): void {
  const damage = (m as unknown as { damage(v: Combatant, a: number, k: null, w: string): void }).damage.bind(m);
  for (const c of npcsOf(m)) damage(c, 1000, null, 'core.fall');
}

describe('AS-LOGIC 2 · destroyed brace → objective → encounter clear, reward kept apart', () => {
  it('the fixture validates', () => {
    expect(codes(validateMap(loaded(braceHall(boards()))))).toEqual([]);
  });

  it('2a the brace breaking completes the first objective and wakes the squad; clearing it completes the second', () => {
    const d = start(braceHall(boards()));
    const sc = d.match.scenario;
    expect(sc.objectiveState('obj_brace')).toBe('active');
    expect(sc.objectiveState('obj_clear')).toBe('inactive');
    expect(npcsOf(d.match)).toHaveLength(0);
    // The squad cannot be "cleared" before it ever started (encounter_cleared needs spawned members).
    d.run(60);
    expect(sc.objectiveState('obj_clear')).toBe('inactive');

    shootBrace(d);
    expect(sc.destructibleAlive('brace_1')).toBe(false);
    expect(sc.objectiveState('obj_brace')).toBe('complete');
    expect(sc.objectiveState('obj_clear')).toBe('active');
    expect(d.of('cue').map((c) => c.cue)).toEqual(['alarm']);
    d.run(10);
    expect(npcsOf(d.match).length).toBeGreaterThan(0);

    killSquad(d.match);
    d.run(5);
    expect(sc.objectiveState('obj_clear')).toBe('complete');
    expect(d.of('cue').map((c) => c.cue)).toEqual(['alarm', 'chime']);
    expect(d.of('obj')).toEqual([
      { e: 'obj', i: 0, st: 2 },
      { e: 'obj', i: 1, st: 1 },
      { e: 'obj', i: 1, st: 2 },
    ]);
    // Nothing ends the round: completion and reward are separate.
    expect(d.match.phase).toBe('playing');
    expect(sc.variable('var_reward')).toBe(0);
  });

  it('2b the reward is separate: a full-health winner cannot take a heal (no event), the objectives stay complete, and it waits for them', () => {
    const d = start(braceHall(boards()));
    const sc = d.match.scenario;
    // Before the clear, the reward is switched off.
    d.place(8, 0, 3);
    d.me.health = 50;
    d.run(3);
    expect(d.of('pickup')).toHaveLength(0);
    d.me.health = d.me.maxHealth;

    shootBrace(d);
    d.run(10);
    killSquad(d.match);
    d.run(5);
    expect(sc.objectiveState('obj_clear')).toBe('complete');
    d.me.health = d.me.maxHealth;
    d.place(8, 0, 3);
    d.run(3);
    expect(d.of('pickup')).toHaveLength(0);
    expect(sc.variable('var_reward')).toBe(0);
    d.me.health = 50;
    d.run(3);
    expect(d.of('pickup').map((p) => p.id)).toEqual(['pk_reward']);
    expect(sc.variable('var_reward')).toBe(1);
    expect(sc.objectiveState('obj_clear')).toBe('complete');
  });

  it('2c the same chain with the brace as a breakable block (the restylable route: a block has a material role)', () => {
    const map = braceHall({ id: 'brace_1', kind: 'block', position: [2, 0, 0], yaw: 0, size: [0.4, 2.4, 2.4], material: null, tint: null, behaviour: 'breakable', trigger: 'step', delaySeconds: 0.8, respawnSeconds: null, health: 20 } as MapEntity);
    const d = start(map);
    shootBrace(d);
    expect(d.match.scenario.destructibleAlive('brace_1')).toBe(false);
    expect(d.match.scenario.objectiveState('obj_brace')).toBe('complete');
    expect(d.match.scenario.objectiveState('obj_clear')).toBe('active');
  });

  it('2d the IF "NPCs alive in" condition is the only per-encounter count: a "2 of 3 squads cleared" goal needs a variable', () => {
    const d = start(braceHall(boards()));
    const sc = d.match.scenario as unknown as { check(c: unknown): boolean };
    shootBrace(d);
    d.run(10);
    expect(sc.check(cond('encounter_alive', { target: 'enc_1', op: '>', value: 0 }))).toBe(true);
    killSquad(d.match);
    d.run(2);
    expect(sc.check(cond('encounter_alive', { target: 'enc_1', op: '==', value: 0 }))).toBe(true);
  });

  it.todo('GAP · pickups have no "Starts enabled": the reward needs a Match-start Disable rule (r_hide_reward) to stay dormant');
});
