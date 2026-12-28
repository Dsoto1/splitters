// What a door says and sounds like (MODULAR-DOORS): the prompt is what Use will do, a door is heard to shut when it
// begins to, not while somebody still holds it open, and every style has sounds of its own material.
import { describe, expect, it } from 'vitest';
import { DOOR_STYLES, type MapDocument } from '@tiletrigger/shared';
import { button, loaded, twoRooms } from '../../shared/test/kit20.ts';
import { SOUNDS } from '../src/audio/audio.ts';
import { DOOR_SOUNDS, doorSound, doorSoundIds } from '../src/game/doorSounds.ts';
import { ScenarioState } from '../src/game/scenarioState.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';
import { usePrompt, type UsePlayer } from '../src/game/usePrompt.ts';

const physics = { createBox: () => ({ translation: () => ({ x: NaN, y: NaN, z: NaN }) }), setBoxEnabled: () => {}, setBoxPose: () => {}, setBoxOBox: () => {}, commit: () => {} } as never;
const map = loaded(twoRooms([{ id: 'door_1', kind: 'door', style: 'oak', position: [4, 0, 0], yaw: 0, auto: false, locked: false, startOpen: false }, button('button_1', [2, 0, -3])]));
const DOOR = map.entities.findIndex((e) => e.kind === 'door');
const BUTTON = map.entities.findIndex((e) => e.kind === 'button');

const setup = () => {
  const sc = new ScenarioState(map, physics);
  const shut: number[] = [];
  sc.onDoorShuts = (i) => void shut.push(i);
  /** A message: how far the door is (percent), then what it was told. */
  const msg = (open: number, told?: boolean) => {
    sc.apply({ es: [[DOOR, open, 0]] } as never);
    if (told !== undefined) sc.doorSet(DOOR, told);
  };
  const local = { alive: true, state: { pos: { x: 4, y: 0, z: 1.5 }, grounded: true, velY: 0 }, eye: { x: 4, y: 1.6, z: 1.5 }, ziplines: [], team: () => 0 };
  const says = () => usePrompt({ map, scenario: sc, tipped: () => false }, { local, slot: 0, yaw: Math.PI, pitch: 0, team: null, seat: null, holding: false, key: (a: string) => a, moveKeys: () => '' } as unknown as UsePlayer).text;
  return { sc, shut, msg, says };
};

describe('the prompt at a door by hand', () => {
  it('says what Use will do, from the moment it is set going', () => {
    const { msg, says } = setup();
    msg(0);
    expect(says()).toBe('Open');
    msg(3, true);
    expect(says()).toBe('Close');
    msg(100);
    expect(says()).toBe('Close');
    msg(97, false);
    expect(says()).toBe('Open');
  });

  it('held open by somebody in it: Use opens it again, so it says Open', () => {
    const { msg, says } = setup();
    msg(100, true);
    msg(100, false);
    expect(says()).toBe('Open');
  });

  it('for whoever joined while it moved: by the way it goes', () => {
    const { msg, says } = setup();
    msg(30);
    msg(40);
    expect(says()).toBe('Close');
    msg(35);
    expect(says()).toBe('Open');
  });
});

describe('a door heard', () => {
  it('shuts once: as it is told to, or, held open, when it begins to; not when it was opened again first', () => {
    const { shut, msg } = setup();
    msg(100, true);
    msg(97, false);
    msg(60);
    msg(0);
    expect(shut).toEqual([DOOR]);
    msg(100, true);
    msg(100, false);
    msg(100);
    expect(shut).toEqual([DOOR]);
    msg(95);
    msg(40);
    expect(shut).toEqual([DOOR, DOOR]);
    msg(100, true);
    msg(100, false);
    msg(100, true);
    msg(100);
    expect(shut).toEqual([DOOR, DOOR]);
  });

  it('by its material, and without a button\'s click', () => {
    const played: string[] = [];
    const audio = new SessionAudio({ play: (id: string) => void played.push(id), want: () => {} } as never, () => 0);
    (audio as unknown as { entities: MapDocument['entities'] }).entities = map.entities;
    audio.event({ e: 'use', s: 5, i: DOOR, ok: 1 } as never, () => [], 0, 0);
    audio.event({ e: 'door', i: DOOR, open: 1 } as never, () => [], 0, 0);
    audio.event({ e: 'door', i: DOOR, open: 0 } as never, () => [], 0, 0);
    audio.door(DOOR, 'close');
    expect(played).toEqual([DOOR_SOUNDS.oak.open, DOOR_SOUNDS.oak.close]);
    audio.event({ e: 'use', s: 5, i: BUTTON, ok: 1 } as never, () => [], 0, 0);
    expect(played.at(-1)).toBe('button.press');
  });

  it('every style has sounds that are there, and a map asks for its own doors\' only', () => {
    for (const style of DOOR_STYLES) for (const id of Object.values(doorSound(style))) expect(SOUNDS[id], `${style} ${id}`).toBeDefined();
    expect(doorSound(undefined)).toEqual({ open: 'door.open', close: 'door.close' });
    expect(doorSoundIds(map)).toEqual([DOOR_SOUNDS.oak.open, DOOR_SOUNDS.oak.close]);
  });
});
