/**
 * AS-LOGIC study (docs/design/logic/2026-12-20-as-logic.md), sequence 3: the logic sound cues (alarm, chime, buzzer,
 * boom), the chime first tested against an independent moving marker (a mover with an objective marker on it).
 * Study branch proto/as-logic: never merges.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ACTION_INFO, SOUND_CUES, TICK_RATE, initPhysics, validateMap, type MapEntity } from '../../src/index.ts';
import { initNavigation } from '../../src/match.ts';
import { act, block, codes, loaded, rule, start, twoRooms } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

/** A small platform shuttling between two points 6 m apart in room B, independent of any other logic. */
const shuttle = (): MapEntity[] => [
  block('marker_blk', [6, 0.25, 2], { size: [1, 0.5, 1] }),
  { id: 'mover_marker', kind: 'mover', position: [6, 0, 2], yaw: 0, blocks: ['marker_blk'], points: [[0, 0, 0], [6, 0, 0]], mode: 'pingpong', speed: 3, turnSpeed: 45, wait: 1, startActive: true },
];

describe('AS-LOGIC 3 · logic sound cues', () => {
  it('the Play sound action offers exactly four cues, all global (no position, no emitter, no volume)', () => {
    expect([...SOUND_CUES]).toEqual(['alarm', 'chime', 'buzzer', 'boom']);
    expect(ACTION_INFO.sound).toEqual({ label: 'Play sound', target: null, states: SOUND_CUES });
  });

  it('3a chime on every arrival of an independent moving marker: one cue per arrival, carrying no position', () => {
    const map = twoRooms(shuttle(), {
      objectives: [{ id: 'obj_follow', text: 'Follow the marker', startActive: true, marker: 'mover_marker' }],
      rules: [rule({ when: { event: 'mover_arrived', target: 'mover_marker' }, do: [act('sound', { state: 'chime' })] })],
    });
    expect(codes(validateMap(loaded(map)))).toEqual([]);
    const d = start(map);
    const placed = [...d.match.map.entities.find((e) => e.id === 'mover_marker')!.position];
    const seen = new Set<number | undefined>();
    let arrivals = 0;
    let last = d.match.scenario.moverAt('mover_marker');
    for (let t = 0; t < TICK_RATE * 12; t++) {
      d.input();
      const at = d.match.scenario.moverAt('mover_marker');
      seen.add(at);
      if (at !== last && at !== 0 && at !== undefined) arrivals++;
      last = at;
    }
    // It really moves between its two points (1, 2; 0 while travelling)...
    expect(seen.has(1) && seen.has(2) && seen.has(0)).toBe(true);
    const cues = d.of('cue');
    expect(cues.length).toBeGreaterThanOrEqual(3);
    expect(cues.length).toBe(arrivals);
    // ...and every cue is the same global event: nothing ties it to where the marker is.
    for (const c of cues) expect(Object.keys(c).sort()).toEqual(['cue', 'e']);
    // The objective marker's entity keeps its placed position (the HUD points there: client session.ts reads entity.position).
    expect(d.match.map.entities.find((e) => e.id === 'mover_marker')!.position).toEqual(placed);
  });

  it('3b all four cues play in order from one rule (Wait between them); an empty cue falls back to chime', () => {
    const d = start(
      twoRooms([], {
        rules: [rule({ when: { event: 'match_start', target: null }, do: [act('sound', { state: 'alarm' }), act('wait', { value: 0.5 }), act('sound', { state: 'chime' }), act('wait', { value: 0.5 }), act('sound', { state: 'buzzer' }), act('wait', { value: 0.5 }), act('sound', { state: 'boom' }), act('sound', { state: '' })] })],
      }),
    );
    d.run(TICK_RATE * 2);
    expect(d.of('cue').map((c) => c.cue)).toEqual(['alarm', 'chime', 'buzzer', 'boom', 'chime']);
  });

  it.todo('GAP · a positional cue: Play sound at an entity (the moving marker), heard by distance');
  it.todo('GAP · bespoke sound: Play sound with a content sound id from content/sounds.json');
  it.todo('GAP · localized ambience: a zone or entity with a looping ambience that logic switches on and off');
});
