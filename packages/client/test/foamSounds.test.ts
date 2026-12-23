import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CORE_WEAPONS, weaponCode, type CoverSnapshot, type GameEvent, type PhysicsWorld, type Vec3 } from '@tiletrigger/shared';
import { SOUNDS, type AudioSystem, type PlayOptions } from '../src/audio/audio.ts';
import { CoverState } from '../src/game/coverState.ts';
import { FOAM_SOUNDS, SessionAudio, pickupSoundOf, weaponSoundIds } from '../src/game/sessionAudio.ts';
import { CAPTION_RULES, captionRule } from '../src/game/soundCaptions.ts';

/** The Barrier Foam Cannon's sounds: when foam sets, stops a round and breaks, and its own pickup (docs/AUDIO.md). */
const FOAM = weaponCode(CORE_WEAPONS['core.barrier_foam']!);
const physics = { createBox: () => ({}), removeCollider: () => {}, commit: () => {} } as unknown as PhysicsWorld;
const world = () => {
  const said: { what: string; at: Vec3 }[] = [];
  return { said, covers: new CoverState(new Scene(new NullEngine()), physics, (at, what) => said.push({ what, at })) };
};
const wall = (id: number, x = 0, percent = 100, yaw = 0): CoverSnapshot => [id, x, 0, 0, yaw, percent, FOAM] as unknown as CoverSnapshot;

describe('the foam cannon is heard', () => {
  it('setting: a wall that comes up while you play says so once, one that stood before you came never', () => {
    const { said, covers } = world();
    covers.apply([wall(1)]);
    expect(said).toEqual([]);
    covers.apply([wall(1), wall(2, 5)]);
    covers.apply([wall(1), wall(2, 5)]);
    expect(said).toEqual([{ what: 'set', at: { x: 5, y: 0.5, z: 0 } }]);
  });

  it('breaking when shot down; making room for the next is quiet', () => {
    const { said, covers } = world();
    covers.apply([]);
    covers.apply([wall(1), wall(2, 5)]);
    said.length = 0;
    covers.apply([wall(2, 5), wall(3, 10)]);
    expect(said.map((s) => s.what)).toEqual(['set']);
    covers.apply([wall(3, 10)]);
    expect(said.map((s) => s.what)).toEqual(['set', 'foam']);
  });

  it('knows a round that stopped in it, turned walls too, from one that stopped beside it', () => {
    const { covers } = world();
    covers.apply([wall(1), wall(2, 10, 100, Math.PI / 2)]);
    expect(covers.foamAt({ x: 0.9, y: 0.5, z: -0.3 })).toBe(true);
    expect(covers.foamAt({ x: 0.9, y: 1.2, z: -0.3 })).toBe(false);
    expect(covers.foamAt({ x: 0, y: 0.5, z: 0.9 })).toBe(false);
    expect(covers.foamAt({ x: 10.3, y: 0.5, z: 0.9 })).toBe(true);
    expect(covers.foamAt({ x: 10.9, y: 0.5, z: 0 })).toBe(false);
  });

  it('sandbags stay as they were: no foam in them', () => {
    const { said, covers } = world();
    covers.apply([]);
    covers.apply([[1, 0, 0, 0, 0, 100] as unknown as CoverSnapshot]);
    expect(covers.foamAt({ x: 0, y: 0.5, z: 0 })).toBe(false);
    expect(said).toEqual([]);
  });

  it('every one is in the game, loads with the weapons, and the two that tell you something have a caption', () => {
    for (const id of Object.values(FOAM_SOUNDS)) {
      expect(SOUNDS[id], id).toBeDefined();
      expect(weaponSoundIds().has(id), id).toBe(true);
    }
    const said = (id: string) => CAPTION_RULES[captionRule(id)]?.text;
    expect(said(FOAM_SOUNDS.set)).toBe('Foam setting');
    expect(said(FOAM_SOUNDS.foam)).toBe('Foam breaks');
    expect(captionRule(FOAM_SOUNDS.hit)).toBe(-1);
  });

  it('its pickup has a sound of its own; every other gun and item keeps the one it had', () => {
    expect(pickupSoundOf('core.weapon_barrier_foam')).toBe('pickup.barrier_foam');
    expect(pickupSoundOf('core.weapon_rifle')).toBe('pickup.weapon');
    expect(pickupSoundOf('core.inverter_mines')).toBe('pickup.throwable');
    expect(pickupSoundOf('no.such')).toBe('pickup.ammo');
    const played: { id: string; opts: PlayOptions }[] = [];
    const sfx = new SessionAudio({ play: (id: string, opts: PlayOptions = {}) => played.push({ id, opts }) } as unknown as AudioSystem, () => 0);
    sfx.event({ e: 'pickup', s: 0, id: 'p', item: 'core.weapon_barrier_foam' } as unknown as GameEvent, () => [], 0);
    expect(played.map((p) => p.id)).toEqual(['pickup.barrier_foam']);
  });
});
