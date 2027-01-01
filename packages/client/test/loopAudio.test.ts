import { describe, expect, it } from 'vitest';
import { PROJECTILE_VISUALS, THROWABLE_DEFS, ZONE_KINDS, zoneMakerCode, type ZoneSnapshot } from '@tiletrigger/shared';
import { SOUNDS } from '../src/audio/audio.ts';
import { ACTIVE_MAX, ActiveSounds, AmbienceBed, ENGINE_SOUNDS, sharedIndoor, activeSoundIds, engineSoundOf, engineVoice, lyingSounds, type LoopPlayer } from '../src/game/loopAudio.ts';
import { bounceSoundOf, weaponSoundIds } from '../src/game/sessionAudio.ts';

/** A LoopPlayer that records what it was asked (sound pass 2: game/loopAudio.ts). */
function recorder() {
  const started: { id: string; at?: { x: number; y: number; z: number }; gain?: number; rate?: number }[] = [];
  const live: { id: string; stopped: boolean; sets: number; gain?: number; fade?: number }[] = [];
  const noted: string[] = [];
  const player: LoopPlayer = {
    loop(id, o = {}) {
      started.push({ id, ...o });
      const h = { id, stopped: false, sets: 0, gain: o.gain as number | undefined, fade: undefined as number | undefined };
      live.push(h);
      return {
        id,
        get stopped() {
          return h.stopped;
        },
        set(s) {
          h.sets++;
          if (s.gain !== undefined) h.gain = s.gain;
        },
        stop(fade) {
          h.stopped = true;
          h.fade = fade;
        },
      };
    },
    note: (id) => void noted.push(id),
  };
  return { player, started, live, noted };
}

const zone = (kind: (typeof ZONE_KINDS)[number], x: number, left: number, maker = ''): ZoneSnapshot => [ZONE_KINDS.indexOf(kind), x, 0, 0, 3, left, zoneMakerCode(maker)];
const ear = { x: 0, y: 1.6, z: 0 };

describe('active sounds', () => {
  it('every active sound something can play is in the manifest, and is loaded with the weapons', () => {
    const ids = activeSoundIds();
    expect([...ids].sort()).toEqual(expect.arrayContaining(['loop.fire', 'loop.flare', 'loop.gas', 'loop.pull', 'loop.smoke']));
    const wanted = weaponSoundIds();
    for (const id of ids) {
      expect(SOUNDS[id], id).toBeDefined();
      expect(wanted.has(id), id).toBe(true);
    }
  });

  it("a loop per zone from its maker, one start each, kept while it lasts, faded with its last half second and stopped when it's gone", () => {
    const { player, started, live } = recorder();
    const a = new ActiveSounds(player);
    for (let f = 0; f < 30; f++) a.update([zone('toxic', 3, 5, 'core.toxic'), zone('singularity', -4, 2, 'core.vortex'), zone('oil', 6, 10, 'core.oil_slicker')], undefined, ear, f * 16);
    // The Vortex Grenade's field plays its own pick (the owner's vacuum, 2026-11-29, as a loop).
    expect(started.map((s) => s.id).sort()).toEqual(['fire.vortex.d.loop', 'loop.gas']);
    expect(started.find((s) => s.id === 'loop.gas')!.at).toMatchObject({ x: 3 });
    a.update([zone('toxic', 3, 0.25, 'core.toxic')], undefined, ear, 600);
    expect(live.find((l) => l.id === 'loop.gas')!.gain).toBeCloseTo(0.5);
    expect(live.find((l) => l.id === 'fire.vortex.d.loop')!.stopped).toBe(true);
    a.update([], undefined, ear, 700);
    expect(live.every((l) => l.stopped)).toBe(true);
    expect(a.count).toBe(0);
  });

  it('only the nearest few, within reach; a loop that could not start yet is asked for again', () => {
    const { player, started } = recorder();
    const a = new ActiveSounds(player);
    const many = Array.from({ length: 12 }, (_, i) => zone('fire', 2 + i * 3, 6));
    a.update([...many, zone('fire', 300, 6)], undefined, ear, 0);
    expect(started.length).toBe(ACTIVE_MAX);
    expect(Math.max(...started.map((s) => s.at!.x))).toBeLessThan(2 + ACTIVE_MAX * 3);
    // A player that can't play yet (audio locked): nothing kept but the wish, tried again next frame.
    let ready = false;
    const late: LoopPlayer = { loop: (id, o) => (ready ? player.loop(id, o) : null) };
    const b = new ActiveSounds(late);
    b.update([zone('fire', 2, 6)], undefined, ear, 0);
    const n = started.length;
    ready = true;
    b.update([zone('fire', 2, 6)], undefined, ear, 16);
    expect(started.length).toBe(n + 1);
  });

  it('the Airstrike Flare burns where it lies (its projectile, no zone); a frag in flight is silent', () => {
    const { player, started } = recorder();
    const flare = PROJECTILE_VISUALS.indexOf(THROWABLE_DEFS.airstrike.projectile.visual);
    const frag = PROJECTILE_VISUALS.indexOf(THROWABLE_DEFS.frag.projectile.visual);
    // Its own pick (the owner's, 2026-11-29: the gas hiss); with none it would be the flare (LYING_ACTIVE_SOUND).
    expect(lyingSounds().get(flare)).toBe('loop.gas');
    expect(lyingSounds().has(frag)).toBe(false);
    new ActiveSounds(player).update([], new Map([[7, [1, 0, 1, flare] as const], [8, [2, 0, 2, frag] as const]]), ear, 0);
    expect(started.map((s) => s.id)).toEqual(['loop.gas']);
  });

  it('steady captions are refreshed while a loop plays', () => {
    const { player, noted } = recorder();
    const a = new ActiveSounds(player);
    for (let f = 0; f <= 125; f++) a.update([zone('fire', 3, 6)], undefined, ear, f * 16);
    expect(noted.filter((n) => n === 'loop.fire').length).toBe(2);
  });
});

describe('engines and ambience', () => {
  it('each vehicle class has its recorded engine, climbing in pitch and level with speed', () => {
    for (const id of ENGINE_SOUNDS) expect(SOUNDS[id], id).toBeDefined();
    expect(engineSoundOf({ kind: 'vehicle', vehicle: { maxSpeed: 20, mass: 1.1 } })).toBe('vehicle.engine.car');
    expect(engineSoundOf({ kind: 'vehicle', turret: {}, vehicle: { maxSpeed: 11, mass: 6 } })).toBe('vehicle.engine.heavy');
    expect(engineSoundOf({ kind: 'vehicle', vehicle: { hover: true } })).toBe('vehicle.engine.hover');
    expect(engineSoundOf({ kind: 'vehicle', vehicle: { hover: true, fly: {} } })).toBe('vehicle.engine.flyer');
    for (const id of ENGINE_SOUNDS) {
      const idle = engineVoice(id, 0);
      const flat = engineVoice(id, 1);
      expect(flat.rate).toBeGreaterThan(idle.rate);
      expect(flat.gain).toBeGreaterThan(idle.gain);
      expect(engineVoice(id, 3)).toEqual(flat);
    }
  });

  it("the map's bed plays round you, quieter under rain and a roof; a map with none plays nothing", () => {
    const { player, started, live } = recorder();
    const bed = new AmbienceBed(player, { classicStructure: { theme: 'core.forest' }, backdrop: { sky: 'clear', scenery: 'hills' } });
    expect(bed.id).toBe('ambience.nature');
    expect(SOUNDS[bed.id!]?.lazy).toBe(true);
    bed.update(null, 0, 0, 0);
    bed.update(null, 0, 0, 16);
    expect(started).toHaveLength(1);
    expect(started[0]!.at).toBeUndefined();
    expect(bed.playing).toBe(true);
    expect(AmbienceBed.level({ fall: 'rain', amount: 1, wind: 0, fog: 0 } as never, 1)).toBeLessThan(0.5);
    expect(AmbienceBed.level(null, 0)).toBe(1);
    bed.stop();
    expect(live[0]!.stopped).toBe(true);
    const none = new AmbienceBed(player, { classicStructure: { theme: 'core.prototype' } });
    none.update(null, 0, 0, 0);
    expect(none.id).toBeNull();
    expect(started).toHaveLength(1);
  });

  it("a campus after dark plays the crickets at half; its day, and another map's night, as they were", () => {
    const { player } = recorder();
    const outdoors = (map: object) => {
      const bed = new AmbienceBed(player, map as never);
      bed.update(null, 0, 0, 0);
      return [bed.id, bed.outdoorGain];
    };
    expect(outdoors({ ambience: 'campus', timeOfDay: 23 })).toEqual(['ambience.night', 0.5]);
    expect(outdoors({ ambience: 'campus', timeOfDay: 12 })).toEqual(['ambience.campus', 1]);
    expect(outdoors({ ambience: 'nature', timeOfDay: 23 })).toEqual(['ambience.night', 1]);
    expect(outdoors({ classicStructure: { theme: 'core.forest' }, timeOfDay: 23 })).toEqual(['ambience.night', 1]);
  });

  it('grenade bounces by surface', () => {
    expect(bounceSoundOf('impact.metal')).toBe('bounce.metal');
    expect(bounceSoundOf('impact.sheet')).toBe('bounce.metal');
    expect(bounceSoundOf('impact.wood')).toBe('bounce.wood');
    expect(bounceSoundOf('impact.soft')).toBe('bounce.soft');
    expect(bounceSoundOf('impact.world')).toBe('bounce.hard');
    expect(bounceSoundOf(null)).toBe('bounce.hard');
    for (const id of ['bounce.hard', 'bounce.metal', 'bounce.wood', 'bounce.soft']) expect(SOUNDS[id], id).toBeDefined();
  });
});

describe('SS-BEDS: the beds on a shared screen', () => {
  const { player } = recorder();
  const hall = { ambience: 'campus', indoorAmbience: 'hall' } as never;

  it('mixes the views evenly, whichever player is where, and solo as before', () => {
    expect(sharedIndoor(0.4)).toBe(0.4);
    expect(sharedIndoor([1])).toBe(1);
    expect(sharedIndoor([1, 0])).toBe(sharedIndoor([0, 1]));
    expect(sharedIndoor([1, 0])).toBe(0.5);
    expect(sharedIndoor([1, 1, 0, 0])).toBe(0.5);
    expect(sharedIndoor([])).toBe(0);
  });

  it('plays no bed louder than solo', () => {
    const solo = new AmbienceBed(player, hall);
    solo.update(null, 0, 1, 0);
    const inside = { outdoor: solo.outdoorGain, indoor: solo.indoorGain };
    solo.update(null, 0, 0, 0);
    const outside = { outdoor: solo.outdoorGain, indoor: solo.indoorGain };
    for (const levels of [[1, 0], [0, 1], [1, 0, 0], [0.3, 0.9, 1, 0]]) {
      const bed = new AmbienceBed(player, hall);
      bed.update(null, 0, levels, 0);
      expect(bed.indoorGain).toBeLessThanOrEqual(inside.indoor);
      expect(bed.outdoorGain).toBeLessThanOrEqual(outside.outdoor);
      expect(bed.indoorGain).toBeGreaterThan(0);
      expect(bed.outdoorGain).toBeGreaterThan(inside.outdoor);
    }
  });
});
