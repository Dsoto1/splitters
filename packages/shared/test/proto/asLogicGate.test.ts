/**
 * AS-LOGIC study (Ancient Suns, Lane A, "Next work" item 2; docs/design/logic/2026-12-20-as-logic.md).
 * Sequence 1: a pickup opens a timed shortcut that then closes safely, with an unconditional route kept.
 * Built only from what MapMaker's Logic panel can author today (map/logic.ts catalogs); nothing here changes the engine.
 * Study branch proto/as-logic: never merges.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, TICK_RATE, initPhysics, rulesForMode, validateMap, type MapDocument, type MapEntity } from '../../src/index.ts';
import { Match, initNavigation, type Combatant } from '../../src/match.ts';
import { makeMap } from '../helpers.ts';
import { Driver, act, codes, cond, loaded, rule } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const E = Math.PI / 2;
const W = -Math.PI / 2;
const N = Math.PI; // walks toward -Z
const S = 0; // walks toward +Z
const sec = (s: number) => Math.round(s * TICK_RATE);
/** The gate door's entity index (after the two spawns): what door events carry. */
const GATE = 2;

/**
 * The neutral gate courtyard, six 8 m rooms (cell centres x = 0, 8, 16; z = 0, 8):
 *
 *   A(0,0) ─[gate]─ G(8,0) ── B(16,0)      portal_a on A's north wall, portal_b on B's north wall (shortcut A→B)
 *     │              │          │
 *   C(0,8) ─────── D(8,8) ─── E(16,8)      crossbow pickup in C, stormvolt pickup in D
 *
 * The A–G doorway holds a locked manual door (the Stormvolt gate). Every other doorway is permanently open:
 * A → C → D → G/E → B is the unconditional route.
 */
function courtyard(extra: { entities?: MapEntity[]; logic?: Partial<MapDocument['logic']>; crossbow?: Partial<Extract<MapEntity, { kind: 'pickup' }>> } = {}): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_g', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
      { id: 'room_c', tile: 'core.room', x: 0, y: 1, z: 0, rotation: 0 },
      { id: 'room_d', tile: 'core.room', x: 1, y: 1, z: 0, rotation: 0 },
      { id: 'room_e', tile: 'core.room', x: 2, y: 1, z: 0, rotation: 0 },
    ],
    [[-2, 0, 0], [18, 0, 10]],
  );
  map.entities.push(
    { id: 'gate_1', kind: 'door', position: [4, 0, 0], yaw: E, startOpen: false, locked: true, auto: false },
    { id: 'portal_a', kind: 'portal', position: [0, 0, -3.6], yaw: 0, size: [2.4, 3.2], pair: 'shortcut', startEnabled: false },
    { id: 'portal_b', kind: 'portal', position: [16, 0, -3.6], yaw: 0, size: [2.4, 3.2], pair: 'shortcut', startEnabled: false },
    { id: 'pk_crossbow', kind: 'pickup', position: [0, 0, 8], item: 'core.weapon_crossbow', respawnSeconds: null, ...extra.crossbow },
    { id: 'pk_stormvolt', kind: 'pickup', position: [8, 0, 8], item: 'core.weapon_stormvolt', respawnSeconds: null },
    ...(extra.entities ?? []),
  );
  map.logic = {
    variables: [],
    timers: [
      { id: 't_portals', name: 'portals', seconds: 12, loop: false, visible: true },
      { id: 't_gate', name: 'gate', seconds: 18, loop: false, visible: true },
    ],
    objectives: [],
    rules: [
      rule({ id: 'r_xbow_open', name: 'crossbow opens the portals', when: { event: 'pickup_taken', target: 'pk_crossbow' }, do: [act('enable', { target: 'portal_a' }), act('enable', { target: 'portal_b' }), act('timer_start', { target: 't_portals' }), act('sound', { state: 'chime' }), act('message', { text: 'The portals wake', value: 3 })] }),
      rule({ id: 'r_xbow_shut', name: 'portals sleep', when: { event: 'timer_done', target: 't_portals' }, do: [act('disable', { target: 'portal_a' }), act('disable', { target: 'portal_b' }), act('sound', { state: 'buzzer' })] }),
      rule({ id: 'r_storm_open', name: 'stormvolt opens the gate', when: { event: 'pickup_taken', target: 'pk_stormvolt' }, do: [act('door_unlock', { target: 'gate_1' }), act('door_open', { target: 'gate_1' }), act('timer_start', { target: 't_gate' }), act('sound', { state: 'chime' })] }),
      rule({ id: 'r_storm_shut', name: 'gate shuts', when: { event: 'timer_done', target: 't_gate' }, do: [act('door_close', { target: 'gate_1' }), act('door_lock', { target: 'gate_1' }), act('sound', { state: 'buzzer' })] }),
    ],
    ...extra.logic,
  };
  return map;
}

function start(map: MapDocument, rules?: ReturnType<typeof rulesForMode>): Driver {
  const doc = loaded(map);
  const match = new Match(doc, rules, 3);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  d.run(2);
  return d;
}

/** Stand on a pickup for a few ticks (another combatant: just put them there). */
function stepOn(d: Driver, at: [number, number, number], who: Combatant = d.me): void {
  who.move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: true };
  for (let i = 0; i < 3; i++) {
    if (who !== d.me) d.match.queueInputs(who.slot, [{ seq: d.match.tick + 1000 + i, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
    d.input();
  }
}

/** Walk from a room centre in one direction for `s` seconds; returns where we ended. */
function walk(d: Driver, from: [number, number], yaw: number, s = 2.5): { x: number; z: number } {
  d.place(from[0], 0, from[1], yaw);
  d.run(sec(s), { forward: 1, yaw });
  return { x: d.me.move.pos.x, z: d.me.move.pos.z };
}

const portalsOn = (d: Driver) => d.match.scenario.isEnabled('portal_a') === true && d.match.scenario.isEnabled('portal_b') === true;
const cues = (d: Driver) => d.of('cue').map((c) => c.cue);

describe('AS-LOGIC 1 · pickup → timed shortcut → safe closure', () => {
  it('the fixture validates with no warnings beyond small-map ones', () => {
    expect(codes(validateMap(loaded(courtyard())))).toEqual([]);
  });

  it('1a Crossbow: portals open on pickup, carry a player A→B, and shut after 12 s (timer)', () => {
    const d = start(courtyard());
    expect(portalsOn(d)).toBe(false);
    // Shut portals lead nowhere.
    expect(walk(d, [0, -1], N, 1.5).z).toBeGreaterThan(-4);
    stepOn(d, [0, 0, 8]);
    expect(d.of('pickup').map((p) => p.id)).toEqual(['pk_crossbow']);
    expect(portalsOn(d)).toBe(true);
    expect(cues(d)).toEqual(['chime']);
    const opened = d.match.tick;
    // Through the portal from A: out of B's portal, in room B.
    const out = walk(d, [0, -1], N, 1.5);
    expect(out.x).toBeGreaterThan(12);
    d.run(sec(12) - (d.match.tick - opened) - 6);
    expect(portalsOn(d)).toBe(true);
    d.run(12);
    expect(portalsOn(d)).toBe(false);
    expect(cues(d)).toEqual(['chime', 'buzzer']);
  });

  it('1b Stormvolt: the gate unlocks and opens on pickup, then closes and relocks after 18 s', () => {
    const d = start(courtyard());
    expect(walk(d, [1, 0], E).x).toBeLessThan(3.9);
    stepOn(d, [8, 0, 8]);
    const opened = d.match.tick;
    d.run(sec(1));
    expect(d.match.scenario.doorOpen('gate_1')).toBe(1);
    expect(walk(d, [1, 0], E).x).toBeGreaterThan(6);
    d.run(sec(18) - (d.match.tick - opened) - 6);
    expect(d.match.scenario.doorOpen('gate_1')).toBe(1);
    d.place(12, 0, 0); // out of the doorway
    d.run(12 + sec(1));
    expect(d.match.scenario.doorOpen('gate_1')).toBe(0);
    expect(walk(d, [1, 0], E).x).toBeLessThan(3.9);
    expect(d.of('door')).toEqual([
      { e: 'door', i: GATE, open: 1 },
      { e: 'door', i: GATE, open: 0 },
    ]);
  });

  it('1c a player standing in the closing gate is never crushed: the door waits, then the player may still walk through', () => {
    const d = start(courtyard());
    stepOn(d, [8, 0, 8]);
    d.place(4, 0, 0, E);
    d.run(sec(18) + 10);
    // Logic says closed (event fired, "Door is closed" is true) while the leaf physically stays open around the player.
    expect(d.of('door').at(-1)).toEqual({ e: 'door', i: GATE, open: 0 });
    expect(d.match.scenario.doorOpen('gate_1')).toBe(1);
    expect(d.me.alive && d.me.health).toBe(100);
    // Observed: the occupant can finish the crossing after the window closed (a short leak, not a trap).
    d.run(sec(1.5), { forward: 1, yaw: E });
    expect(d.me.move.pos.x).toBeGreaterThan(5);
    d.run(sec(2));
    expect(d.match.scenario.doorOpen('gate_1')).toBe(0);
    // ...and cannot come back: it is locked again.
    expect(walk(d, [7, 0], W).x).toBeGreaterThan(4.1);
  });

  it('1c′ a hidden-block gate (Drop / Rebuild block) also waits for whoever stands in it', () => {
    const map = courtyard({ entities: [{ id: 'gate_blk', kind: 'block', position: [4, 0, 8], yaw: E, size: [3, 3.6, 0.6], material: null, tint: null, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 }] });
    map.logic.rules.push(
      rule({ when: { event: 'pickup_taken', target: 'pk_crossbow' }, do: [act('block_drop', { target: 'gate_blk' }), act('wait', { value: 12 }), act('block_restore', { target: 'gate_blk' })] }),
    );
    const d = start(map);
    expect(d.match.scenario.destructibleAlive('gate_blk')).toBe(true);
    stepOn(d, [0, 0, 8]);
    expect(d.match.scenario.destructibleAlive('gate_blk')).toBe(false);
    d.place(4, 0, 8, E);
    d.run(sec(12) + 10);
    expect(d.match.scenario.destructibleAlive('gate_blk')).toBe(false);
    d.place(8, 0, 8);
    d.run(2);
    expect(d.match.scenario.destructibleAlive('gate_blk')).toBe(true);
  });

  it('1d the unconditional route A → C → D → G → B stays open whatever the gate and portals do', () => {
    const d = start(courtyard());
    expect(portalsOn(d)).toBe(false);
    expect(d.match.scenario.doorOpen('gate_1')).toBe(0);
    expect(walk(d, [0, 1], S).z).toBeGreaterThan(5); // A → C
    expect(walk(d, [1, 8], E).x).toBeGreaterThan(5); // C → D
    expect(walk(d, [8, 7], N).z).toBeLessThan(3); // D → G
    expect(walk(d, [9, 0], E).x).toBeGreaterThan(13); // G → B
  });

  it('1e only pickup already gone: a holder at full ammo cannot take it again (no event, no reopening) and nothing else can open it', () => {
    const d = start(courtyard());
    stepOn(d, [0, 0, 8]);
    d.run(sec(12) + 5);
    expect(portalsOn(d)).toBe(false);
    // While the pickup is respawning (Crossbow: 25 s), stepping on it does nothing.
    stepOn(d, [0, 0, 8]);
    expect(d.of('pickup')).toHaveLength(1);
    d.place(-2, 0, 0);
    d.run(sec(25));
    // Topped up to a full reserve (a crossbow pickup alone leaves room for more, which would be taken: see the note).
    for (const w of d.me.weapons.values()) if (w.def.id === 'core.crossbow') w.reserve = w.def.reserveMax;
    // Back, but the same player now carries a full crossbow: applyItem refuses, so pickup_taken never fires.
    stepOn(d, [0, 0, 8]);
    expect(d.match.snapshot([]).pk ?? []).not.toContain('pk_crossbow');
    expect(d.of('pickup')).toHaveLength(1);
    expect(portalsOn(d)).toBe(false);
  });

  it('1f a second taker inside the window: the Timer version restarts the full 12 s; a Wait version is cut short by the first sequence', () => {
    const second = (map: MapDocument) => {
      const d = start(map);
      const other = d.match.addHuman('other')!;
      d.run(2);
      stepOn(d, [0, 0, 8]);
      const first = d.match.tick;
      d.place(-2, 0, 0);
      other.move = { pos: { x: -10, y: 0, z: -10 }, velY: 0, grounded: true };
      d.run(sec(6));
      stepOn(d, [0, 0, 8], other);
      expect(d.of('pickup').map((p) => p.s)).toEqual([d.me.slot, other.slot]);
      d.place(-2, 0, 0);
      other.move = { pos: { x: 2, y: 0, z: 2 }, velY: 0, grounded: true };
      let shut = -1;
      for (let t = 0; t < sec(30) && shut < 0; t++) {
        d.input();
        if (!portalsOn(d)) shut = d.match.tick;
      }
      return (shut - first) / TICK_RATE;
    };
    // A 5 s respawn so a second player can take it inside the window.
    expect(second(courtyard({ crossbow: { respawnSeconds: 5 } }))).toBeCloseTo(6 + 12, 0);
    const waitVersion = courtyard({ crossbow: { respawnSeconds: 5 } });
    waitVersion.logic.rules = waitVersion.logic.rules.filter((r) => !r.id.startsWith('r_xbow'));
    waitVersion.logic.rules.push(rule({ when: { event: 'pickup_taken', target: 'pk_crossbow' }, do: [act('enable', { target: 'portal_a' }), act('enable', { target: 'portal_b' }), act('wait', { value: 12 }), act('disable', { target: 'portal_a' }), act('disable', { target: 'portal_b' })] }));
    expect(second(waitVersion)).toBeCloseTo(12, 0);
  });

  it('1g weapon sets: the event names the pickup, not the item, so a rolled-away Stormvolt still opens the gate', () => {
    const base = rulesForMode(loaded(courtyard()), 'core.deathmatch');
    const d = start(courtyard(), { ...base, weaponSet: 'military' });
    stepOn(d, [8, 0, 8]);
    const taken = d.of('pickup')[0]!;
    expect(taken.id).toBe('pk_stormvolt');
    expect(taken.item).not.toBe('core.weapon_stormvolt');
    d.run(sec(1));
    expect(d.match.scenario.doorOpen('gate_1')).toBe(1);
    // There is no IF that can ask which item was taken or what the instigator now holds: the shortcut cannot be tied to the weapon.
  });

  it('1h a bot (or the other team) taking the pickup opens the shortcut for everyone: the instigator is not filtered', () => {
    const d = start(courtyard());
    const bot = d.match.addBot('bot', CORE_BOT_PROFILES[0]!)!;
    bot.move = { pos: { x: 8, y: 0, z: 8 }, velY: 0, grounded: true };
    d.place(-2, 0, 0);
    d.run(3);
    expect(d.of('pickup')[0]?.s).toBe(bot.slot);
    d.run(sec(1));
    expect(d.match.scenario.doorOpen('gate_1')).toBe(1);
  });

  // The smallest reproducible gaps of sequence 1 (see the note, "First missing control").
  it.todo('GAP · IF "instigator holds weapon <id>" (or a pickup_taken item filter): only the Stormvolt itself opens the gate under any weapon set');
  it.todo('GAP · pickups have no "Starts enabled": a dormant pickup needs a Match-start Disable rule');
  it('GAP · "Door is closed" is true while the leaf is still held open by an occupant (no "door fully shut" event or condition)', () => {
    const d = start(courtyard());
    stepOn(d, [8, 0, 8]);
    d.place(4, 0, 0, E);
    d.run(sec(18) + 10);
    expect(d.match.scenario.doorOpen('gate_1')).toBe(1);
    // What logic sees: closed. The only fully-shut test available would be the leaf, which logic cannot read.
    const sc = d.match.scenario as unknown as { check(c: unknown): boolean };
    expect(sc.check(cond('door', { target: 'gate_1', state: 'closed' }))).toBe(true);
  });
});
