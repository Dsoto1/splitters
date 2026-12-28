/** The EMP heard, and what the page makes of a mount that is off (step 3; docs/AUDIO.md). */
import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS, MOUNT_DEFS, MOUNT_FLAG_ALIVE, MOUNT_FLAG_OFF, type GameEvent, type MapDocument, type MountSnapshot, type PhysicsWorld } from '@tiletrigger/shared';
import { SOUNDS, type AudioSystem, type PlayOptions } from '../src/audio/audio.ts';
import { SYNTH_RATE, synthesize } from '../src/audio/synth.ts';
import { EngineSounds, type EngineMount } from '../src/game/loopAudio.ts';
import { MountState } from '../src/game/mountState.ts';
import { EMP_SOUNDS, SessionAudio, pickupSoundOf, weaponSoundIds } from '../src/game/sessionAudio.ts';
import { CAPTION_RULES, captionRule } from '../src/game/soundCaptions.ts';

const physics = { createBox: () => ({ translation: () => ({ x: NaN, y: NaN, z: NaN }) }), setBoxEnabled: () => {}, setBoxPose: () => {}, commit: () => {} } as unknown as PhysicsWorld;
const car = Object.values(MOUNT_DEFS).find((d) => d.kind === 'vehicle' && !d.airplane)!;
const map = { entities: [{ id: 'm', kind: 'mount', model: car.id, position: [0, 0, 0], yaw: 0, faction: null }] } as unknown as MapDocument;
const word = (flags: number): MountSnapshot[] => [[0, 1, 0, 2, 0, 0, 0, 100, flags, ...car.seats.map(() => -1)] as unknown as MountSnapshot];

describe('a mount told off', () => {
  it('says once that its power leaves and once that it is back, however often it is hit in between', () => {
    const s = new MountState(map, physics);
    s.apply(word(MOUNT_FLAG_ALIVE), 1);
    expect(s.takePower()).toEqual([]);
    for (const t of [2, 3, 4]) s.apply(word(MOUNT_FLAG_ALIVE | MOUNT_FLAG_OFF), t);
    expect(s.takePower()).toEqual([{ at: { x: 1, y: 0, z: 2 }, on: false }]);
    expect(s.mounts.get(0)!.off).toBe(true);
    s.apply(word(MOUNT_FLAG_ALIVE), 5);
    expect(s.takePower()).toEqual([{ at: { x: 1, y: 0, z: 2 }, on: true }]);
  });

  it('off already as you come says nothing; destroyed while off says nothing, and the new one runs', () => {
    const s = new MountState(map, physics);
    s.apply(word(MOUNT_FLAG_ALIVE | MOUNT_FLAG_OFF), 1);
    expect(s.takePower()).toEqual([]);
    s.apply(word(0), 2);
    s.apply(word(MOUNT_FLAG_ALIVE), 3);
    expect(s.takePower()).toEqual([]);
    expect(s.mounts.get(0)!.off).toBe(false);
  });

  it('its engine stops, and runs again with its power', () => {
    const live = new Set<string>();
    const audio = { loop: (id: string) => (live.add(id), { stopped: false, set() {}, stop() { live.delete(id); } }) } as never;
    const e = new EngineSounds(audio);
    const m = (off: boolean): EngineMount => ({ index: 0, alive: true, off, seats: [1], vel: { x: 0, y: 0, z: 0 }, shown: { pos: { x: 0, y: 0, z: 0 } }, def: car });
    e.update([m(false)], null, { x: 0, y: 0, z: 0 }, 0);
    expect(e.count).toBe(1);
    e.update([m(true)], null, { x: 0, y: 0, z: 0 }, 1000);
    e.update([m(true)], null, { x: 0, y: 0, z: 0 }, 3000);
    expect(live.size).toBe(0);
    e.update([m(false)], null, { x: 0, y: 0, z: 0 }, 4000);
    expect(live.size).toBe(1);
  });
});

function ears() {
  const played: string[] = [];
  const loops: { id: string; on: boolean }[] = [];
  const audio = {
    play: (id: string, _o: PlayOptions = {}) => void played.push(id),
    loop: (id: string) => {
      const l = { id, on: true };
      loops.push(l);
      return { get stopped() { return !l.on; }, set() {}, stop() { l.on = false; } };
    },
  } as unknown as AudioSystem;
  return { played, loops, sfx: new SessionAudio(audio, () => 0), on: () => loops.filter((l) => l.on).length };
}

describe('heard', () => {
  it('the pulse where it bursts, and power leaving and coming back', () => {
    const { played, sfx } = ears();
    sfx.event({ e: 'emp', s: 1, p: [1, 2, 3], r: 3, m: [], n: [] } as GameEvent, () => [], 0);
    sfx.power({ x: 0, y: 0, z: 0 }, false);
    sfx.power({ x: 0, y: 0, z: 0 }, true);
    expect(played).toEqual(['emp.burst', 'emp.down', 'emp.up']);
  });

  it('jammed: one whine for as long as it lasts, then one chime; dying ends it without one', () => {
    const { played, sfx, on } = ears();
    for (let i = 0; i < 5; i++) sfx.jammed(true, true);
    expect(on()).toBe(1);
    sfx.jammed(false, true);
    sfx.jammed(false, true);
    expect(on()).toBe(0);
    expect(played).toEqual(['emp.back']);
    sfx.jammed(true, true);
    sfx.jammed(false, false);
    expect(on()).toBe(0);
    expect(played).toEqual(['emp.back']);
  });

  it('each player on a shared screen has their own, and it goes with them', () => {
    const { sfx, on } = ears();
    const other = sfx.seat(() => 1, () => ({ x: 0, y: 0, z: 0 }));
    sfx.jammed(true, true);
    other.jammed(true, true);
    expect(on()).toBe(2);
    sfx.jammed(false, true);
    expect(on()).toBe(1);
    other.leave();
    expect(on()).toBe(0);
  });

  it('every one is in the game and loads with the weapons; captions say what they mean', () => {
    const ids = [...Object.values(EMP_SOUNDS), 'emp.hum', 'fire.emp'];
    for (const id of ids) {
      expect(SOUNDS[id], id).toBeDefined();
      expect(weaponSoundIds().has(id), id).toBe(true);
    }
    const said = (id: string) => CAPTION_RULES[captionRule(id)]?.text;
    expect(['emp.hum', 'emp.burst', 'emp.down', 'emp.up', 'emp.back'].map(said)).toEqual(['EMP charging', 'EMP pulse', 'Power out', 'Power back', 'Systems back']);
    expect(pickupSoundOf('core.weapon_emp')).toBe('pickup.emp');
    expect(CORE_WEAPONS['core.emp']!.view.wind!.rate).toEqual([1, 1.5]);
  });

  it('the two loops run on into their own start without a step', () => {
    for (const r of ['emphum', 'empjam'] as const) {
      const s = synthesize(r, 0);
      expect(s.length).toBe(SYNTH_RATE);
      let step = 0;
      for (let i = 1; i < s.length; i++) step = Math.max(step, Math.abs(s[i]! - s[i - 1]!));
      expect(Math.abs(s[0]! - s.at(-1)!)).toBeLessThanOrEqual(step * 1.01);
    }
  });
});
