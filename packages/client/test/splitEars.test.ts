import { describe, expect, it } from 'vitest';
import { getWeapon, weaponByCode, type GameEvent, type Vec3 } from '@tiletrigger/shared';
import { AudioSystem, type PlayOptions } from '../src/audio/audio.ts';
import { heardAs, nearestEar, type Ear } from '../src/audio/ears.ts';
import { ActiveSounds, EngineSounds, earReach, type EngineMount, type LoopPlayer } from '../src/game/loopAudio.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';
import type { LocalPlayer } from '../src/game/prediction.ts';
import type { RemotePose } from '../src/game/interpolation.ts';
import { ZONE_KINDS, zoneMakerCode, type ZoneSnapshot } from '@tiletrigger/shared';

/**
 * Split screen's sound (docs/SPLIT_SCREEN.md, "Sound"; step 2p): one pair of speakers. A sound in the world is heard by
 * the local player nearest to it and placed as they hear it; every local player's own sounds play centred.
 */
const ear = (x: number, y: number, z: number, yaw = 0, pitch = 0): Ear => ({ pos: { x, y, z }, yaw, pitch });
const close = (p: Vec3, x: number, y: number, z: number) => {
  expect(p.x).toBeCloseTo(x, 5);
  expect(p.y).toBeCloseTo(y, 5);
  expect(p.z).toBeCloseTo(z, 5);
};

describe('ears: the nearest player hears it', () => {
  it('the nearest ear and its distance; a tie stays the first player\'s', () => {
    const first = { x: 0, y: 0, z: 0 };
    const others = [ear(100, 0, 0), ear(0, 0, 40)];
    expect(nearestEar({ x: 3, y: 0, z: 4 }, first, others)).toEqual({ ear: 0, dist: 5 });
    expect(nearestEar({ x: 97, y: 0, z: 4 }, first, others)).toEqual({ ear: 1, dist: 5 });
    expect(nearestEar({ x: 0, y: 0, z: 30 }, first, others)).toEqual({ ear: 2, dist: 10 });
    expect(nearestEar({ x: 50, y: 0, z: 0 }, first, [ear(100, 0, 0)])).toEqual({ ear: 0, dist: 50 });
    expect(nearestEar({ x: 9, y: 0, z: 0 }, first, [])).toEqual({ ear: 0, dist: 9 });
  });

  it('placed for the listener as the hearer has it: as far, to the same side, as high', () => {
    // The hearer faces +X; the sound is 5 m to their left (+Z) and 2 m up.
    const hearer = ear(100, 1, 0, Math.PI / 2);
    const at = { x: 100, y: 3, z: 5 };
    // A listener facing +Z has it 5 m to their own left (-X), 2 m up.
    close(heardAs(at, hearer, ear(0, 1, 0)), -5, 3, 0);
    // A listener facing -X has it 5 m to their left (-Z).
    close(heardAs(at, hearer, ear(10, 0, 10, -Math.PI / 2)), 10, 2, 5);
    // Dead ahead of the hearer is dead ahead of the listener, whichever way either looks up or down.
    const up = ear(0, 0, 0, 0.7, 0.5);
    const ahead = { x: Math.sin(0.7) * Math.cos(0.5) * 8, y: Math.sin(0.5) * 8, z: Math.cos(0.7) * Math.cos(0.5) * 8 };
    close(heardAs(ahead, up, ear(1, 2, 3, 0, 0)), 1, 2, 11);
    close(heardAs(ahead, up, ear(1, 2, 3, Math.PI, 0)), 1, 2, -5);
    // The same ear: where it is.
    close(heardAs(at, hearer, hearer), at.x, at.y, at.z);
    // Always as far away.
    for (const l of [ear(4, 5, 6, 1.1, -0.4), ear(-30, 2, 9, -2.2, 0.9)]) {
      const p = heardAs(at, hearer, l);
      expect(Math.hypot(p.x - l.pos.x, p.y - l.pos.y, p.z - l.pos.z)).toBeCloseTo(Math.hypot(0, 2, 5), 5);
    }
  });

  it('the loops reach by the nearest of the ears', () => {
    expect(earReach({ x: 3, y: 0, z: 4 }, { x: 0, y: 0, z: 0 })).toBe(5);
    expect(earReach({ x: 3, y: 0, z: 4 }, [{ x: 0, y: 0, z: 0 }, { x: 3, y: 0, z: 2 }])).toBe(2);
  });
});

/** A Web Audio stand-in: panners keep where they were put (audio space: Z mirrored). */
function fakeAudio() {
  const param = (v = 0) => ({
    value: v,
    setValueAtTime(x: number) {
      this.value = x;
    },
    setTargetAtTime(x: number) {
      this.value = x;
    },
    linearRampToValueAtTime() {},
    cancelScheduledValues() {},
  });
  const node = () => ({ gain: param(1), frequency: param(0), playbackRate: param(1), pan: param(0), type: '', buffer: null as unknown, onended: null as unknown, loop: false, connect: (to: unknown) => to, disconnect() {}, start() {}, stop() {} });
  const panners: { positionX: { value: number }; positionY: { value: number }; positionZ: { value: number } }[] = [];
  (globalThis as { PannerNode?: unknown }).PannerNode = function PannerNode(_ctx: unknown, o: { positionX: number; positionY: number; positionZ: number }) {
    const p = { ...node(), positionX: param(o.positionX), positionY: param(o.positionY), positionZ: param(o.positionZ) };
    panners.push(p);
    return p;
  };
  const ctx = { state: 'running', currentTime: 0, listener: { setPosition() {}, setOrientation() {} }, createBufferSource: node, createGain: node, createBiquadFilter: node, createStereoPanner: node };
  const sys = new AudioSystem();
  const raw = sys as unknown as { ctx: unknown; master: unknown; buffers: Map<string, unknown[]> };
  raw.ctx = ctx;
  raw.master = node();
  for (const id of ['footstep', 'fire.rifle', 'explosion', 'vehicle.engine.car', 'ui.hit']) raw.buffers.set(id, [{ duration: 1 }]);
  /** Where panner `i` is, in the world's own axes. */
  const where = (i: number): Vec3 => ({ x: panners[i]!.positionX.value, y: panners[i]!.positionY.value, z: -panners[i]!.positionZ.value });
  return { sys, panners, where };
}

describe('AudioSystem on a shared screen', () => {
  it('one player: a sound is where it is, heard from the listener, as ever', () => {
    const { sys, where } = fakeAudio();
    sys.setListener({ x: 0, y: 1.6, z: 0 }, 0, 0);
    sys.play('footstep', { at: { x: 10, y: 0, z: 4 } });
    close(where(0), 10, 0, 4);
    // Past a step's reach: not played.
    sys.play('footstep', { at: { x: 100, y: 0, z: 0 } });
    expect(sys.stats.culled).toBe(1);
    expect(sys.earNear({ x: 100, y: 0, z: 0 })).toEqual({ x: 0, y: 1.6, z: 0 });
  });

  it('a sound by the second player is theirs: played though the first is far, placed as they hear it, and kept there as either turns', () => {
    const { sys, where } = fakeAudio();
    sys.setListener({ x: 0, y: 1.6, z: 0 }, 0, 0);
    // The second player stands 100 m off facing +X; a step 5 m to their left.
    sys.setEars([ear(100, 1.6, 0, Math.PI / 2)]);
    const at = { x: 100, y: 1.6, z: 5 };
    expect(sys.earNear(at)).toEqual({ x: 100, y: 1.6, z: 0 });
    sys.play('footstep', { at });
    expect(sys.stats.culled).toBe(0);
    expect(sys.stats.played).toBe(1);
    close(where(0), -5, 1.6, 0);
    // The first player turns to face +X: it stays to the left for the second (now -... the listener's own left is +Z).
    sys.setListener({ x: 0, y: 1.6, z: 0 }, Math.PI / 2, 0);
    sys.setEars([ear(100, 1.6, 0, Math.PI / 2)]);
    close(where(0), 0, 1.6, 5);
    // The second player turns to face it: dead ahead, for the listener too.
    sys.setEars([ear(100, 1.6, 0, 0)]);
    close(where(0), 5, 1.6, 0);
    // They leave: it is the first player's again, where it really is.
    sys.setEars([]);
    close(where(0), at.x, at.y, at.z);
  });

  it('a sound nearer the first player stays theirs; one far from everyone is not played', () => {
    const { sys, where } = fakeAudio();
    sys.setListener({ x: 0, y: 1.6, z: 0 }, 0, 0);
    sys.setEars([ear(100, 1.6, 0, Math.PI / 2)]);
    sys.play('footstep', { at: { x: 4, y: 0, z: 3 } });
    close(where(0), 4, 0, 3);
    sys.setEars([ear(100, 1.6, 0, 0)]);
    close(where(0), 4, 0, 3);
    sys.play('footstep', { at: { x: 50, y: 0, z: 0 } });
    expect(sys.stats.culled).toBe(1);
  });

  it("Sound captions stay the first player's: by their own distance; a further player's own sound captions and rings from where they stand", () => {
    const { sys } = fakeAudio();
    const told: { id: string; at: Vec3 | undefined; dist: number; by: number | undefined }[] = [];
    sys.onSound = (id, at, dist, _cull, by) => void told.push({ id, at, dist, by });
    const rooms: (Vec3 | undefined)[] = [];
    sys.roomEcho = (_id, at) => {
      rooms.push(at);
      return null;
    };
    sys.setListener({ x: 0, y: 1.6, z: 0 }, 0, 0);
    sys.setEars([ear(100, 1.6, 0)]);
    // A step by the second player, 100 m from the first: heard (theirs), not captioned (the first can't hear it).
    sys.play('footstep', { at: { x: 100, y: 0, z: 2 } });
    expect(told).toEqual([]);
    // The second player's own shot: no place in the world (centred), but told and rung from where they stand.
    const head = { x: 100, y: 1.6, z: 0 };
    sys.play('fire.rifle', { heardAt: head, by: 5, caption: 'fire.shot' });
    expect(told).toEqual([{ id: 'fire.shot', at: head, dist: 100, by: 5 }]);
    expect(rooms.at(-1)).toBe(head);
    // The first player's own: nowhere, as ever.
    sys.play('fire.rifle');
    expect(told.at(-1)).toMatchObject({ id: 'fire.rifle', at: undefined, dist: 0 });
    expect(rooms.at(-1)).toBeUndefined();
  });

  it('a loop by the second player is placed for them, and follows as the players turn', () => {
    const { sys, where } = fakeAudio();
    sys.setListener({ x: 0, y: 1.6, z: 0 }, 0, 0);
    sys.setEars([ear(100, 1.6, 0, Math.PI / 2)]);
    const h = sys.loop('vehicle.engine.car', { at: { x: 100, y: 1.6, z: 5 } })!;
    close(where(0), -5, 1.6, 0);
    sys.setEars([ear(100, 1.6, 0, 0)]);
    close(where(0), 0, 1.6, 5);
    // It drives off towards the first player: theirs once it is nearer them, where it is.
    h.set({ at: { x: 10, y: 1.6, z: 0 } });
    close(where(0), 10, 1.6, 0);
  });
});

/** SessionAudio over a recorder (what was played, with what). */
const heard = () => {
  const played: { id: string; opts: PlayOptions }[] = [];
  const audio = { play: (id: string, opts: PlayOptions = {}) => played.push({ id, opts }) } as unknown as AudioSystem;
  const sfx = new SessionAudio(audio, () => 0);
  const head = { x: 50, y: 1.6, z: 0 };
  const seat = sfx.seat(() => 5, () => head);
  return { played, sfx, seat, head, ids: () => played.map((p) => p.id) };
};
const rifle = getWeapon('core.rifle');
const rifleSound = rifle.view.sound ?? 'fire.rifle';
const shot = (s: number, hit: number | null, from = [50, 1.6, 0], to = [50, 1.6, 30]) => ({ e: 'shot', s, w: 'core.rifle', from, to: [to], hit: [hit], z: [0] }) as unknown as GameEvent;
const pose = (slot: number, x: number, z: number): RemotePose => ({ slot, x, y: 0, z, yaw: 0, pitch: 0, alive: true, grounded: true, weapon: 0, powerups: 0, status: 0 }) as RemotePose;

describe("the second player's own sounds play centred", () => {
  it('their gun: from their own prediction, in the middle, captioned as their gunfire; the match\'s word of it is not played again', () => {
    const { played, sfx, seat, head } = heard();
    seat.shot(rifle, false, 0.01);
    expect(played).toEqual([{ id: rifleSound, opts: { delay: 0.01, heardAt: head, by: 5, caption: 'fire.shot' } }]);
    played.length = 0;
    sfx.event(shot(5, null), () => [], 0);
    expect(played.some((p) => p.id === rifleSound)).toBe(false);
    // (Someone else's is out in the world, as ever.)
    sfx.event(shot(7, null, [9, 1, 9]), () => [], 0);
    expect(played.find((p) => p.id === rifleSound)?.opts.at).toEqual({ x: 9, y: 1, z: 9 });
  });

  it('their hits tell them: the hit marker, a kill, and nothing for someone else\'s', () => {
    const { played, sfx, ids } = heard();
    sfx.event(shot(5, 7), () => [], 0);
    sfx.settle(0);
    expect(played.find((p) => p.id === 'ui.hit')?.opts).toMatchObject({ by: 5 });
    expect(played.find((p) => p.id === 'ui.hit')?.opts.at).toBeUndefined();
    played.length = 0;
    sfx.event(shot(7, 8, [9, 1, 9]), () => [], 0);
    sfx.settle(0);
    expect(ids()).not.toContain('ui.hit');
    played.length = 0;
    sfx.event({ e: 'kill', killer: 5, victim: 7, weapon: 'core.rifle' } as GameEvent, () => [pose(7, 60, 0)], 1000);
    expect(ids()).toContain('ui.kill.confirm');
    // A second in a row climbs a step, on their own count (the first player's kills are their own).
    sfx.event({ e: 'kill', killer: 5, victim: 8, weapon: 'core.rifle' } as GameEvent, () => [pose(8, 60, 0)], 1500);
    expect(played.filter((p) => p.id === 'ui.kill.confirm').map((p) => p.opts.rate)).toEqual([1, 1.12]);
    sfx.event({ e: 'kill', killer: 0, victim: 9, weapon: 'core.rifle' } as GameEvent, () => [pose(9, 60, 0)], 1600);
    expect(played.filter((p) => p.id === 'ui.kill.confirm').at(-1)?.opts.rate).toBe(1);
  });

  it('being hit, dying and picking something up are theirs too: not out in the world', () => {
    const { played, sfx } = heard();
    sfx.event(shot(7, 5, [9, 1, 9], [50, 1, 0]), () => [], 0);
    const body = played.find((p) => p.id === 'impact.body' || p.id === 'impact.heavy')!;
    expect(body.opts.at).toBeUndefined();
    expect(body.opts.gain).toBe(0.6);
    played.length = 0;
    sfx.event({ e: 'kill', killer: 7, victim: 5, weapon: 'core.rifle' } as GameEvent, () => [pose(5, 50, 0)], 0);
    expect(played.find((p) => p.id === 'death')?.opts.at).toBeUndefined();
    expect(played.some((p) => p.id === 'ui.kill.confirm')).toBe(false);
    played.length = 0;
    sfx.event({ e: 'pickup', s: 5, id: 'p1', item: 'core.ammo' } as GameEvent, () => [pose(5, 50, 0)], 0);
    expect(played).toHaveLength(1);
    expect(played[0]!.opts.at).toBeUndefined();
  });

  it('their steps come from their own feet, not the match\'s word of where they are', () => {
    const { played, sfx, seat, head } = heard();
    // The match's poses walk them 5 m: no step from that (it would be a world sound).
    sfx.remoteSteps([pose(5, 50, 0)]);
    sfx.remoteSteps([pose(5, 52.5, 0)]);
    sfx.remoteSteps([pose(5, 55, 0)]);
    expect(played).toEqual([]);
    // (Someone else's walk is still heard out there.)
    sfx.remoteSteps([pose(7, 0, 0)]);
    sfx.remoteSteps([pose(7, 2.5, 0)]);
    expect(played).toHaveLength(1);
    expect(played[0]!.opts.at).toEqual({ x: 2.5, y: 0, z: 0 });
    played.length = 0;
    // Their own prediction walks: a step, centred, from where they stand.
    const local = { alive: true, reloadTicks: 0, state: { pos: { x: 52.5, y: 0, z: 0 }, grounded: true, velY: 0 } } as unknown as LocalPlayer;
    seat.step(local, { x: 50, y: 0, z: 0 }, 1);
    expect(played).toHaveLength(1);
    expect(played[0]!.opts).toMatchObject({ gain: 0.7, heardAt: head, by: 5 });
    expect(played[0]!.opts.at).toBeUndefined();
    // Riding: no steps.
    played.length = 0;
    seat.step(local, { x: 40, y: 0, z: 0 }, 1, true);
    expect(played).toEqual([]);
  });

  it('a round goes by either local player\'s head, never by the head of whoever fired it', () => {
    const { played, sfx } = heard();
    const poses = () => [pose(0, 0, 0), pose(5, 50, 0)];
    // Someone's round passes the second player's head (their eye: 1.6 m up) on its way.
    const eye = 1.6;
    sfx.event(shot(7, null, [50.5, eye, -20], [50.5, eye, 30]), poses, 0);
    expect(played.find((p) => p.id === 'bullet.crack')?.opts.at).toMatchObject({ x: 50.5 });
    // The second player's own rounds don't crack past themselves, but do past the first player.
    played.length = 0;
    sfx.event(shot(5, null, [50, eye, 0.3], [50, eye, 30]), poses, 0);
    expect(played.some((p) => p.id === 'bullet.crack')).toBe(false);
    sfx.event(shot(5, null, [-20, eye, 0.5], [30, eye, 0.5]), poses, 100);
    expect(played.find((p) => p.id === 'bullet.crack')?.opts.at).toMatchObject({ z: 0.5 });
  });

  it('reloads, the empty click and the heartbeat are their own; once they leave, they are someone else again', () => {
    const { played, sfx, seat, head, ids } = heard();
    /** One player's prediction, reloading or not, with so many reloads finished. */
    const gun = (on: boolean, done = 0) => ({ alive: true, held: 3, weapon: weaponByCode(6), paired: false, reloadsDone: [done, 0], reloadNow: () => (on ? { hand: 'main', kind: 'empty', stage: 'out', at: 0, done: 0.2, loaded: 0, toLoad: 0 } : null) }) as unknown as LocalPlayer;
    const reload = 'reload.start';
    seat.weapon(gun(false));
    seat.weapon(gun(true));
    expect(played).toMatchObject([{ id: reload, opts: { heardAt: head, by: 5 } }]);
    // (Their memory is their own: the first player's reload sounds though theirs is under way, and ends by itself.)
    sfx.localWeapon(gun(false));
    sfx.localWeapon(gun(true));
    seat.weapon(gun(false, 1));
    expect(ids()).toEqual([reload, reload, 'reload.end']);
    expect(played[1]!.opts.heardAt).toBeUndefined();
    // (A quick reload's sounds take over from each other, each player's among their own.)
    expect(played[1]!.opts.chain).not.toBe(played[0]!.opts.chain);
    sfx.localWeapon(gun(false, 1));
    expect(ids()).toEqual([reload, reload, 'reload.end', 'reload.end']);
    played.length = 0;
    seat.dryFire(1000);
    seat.dryFire(1100);
    sfx.dryFire(1100);
    seat.heartbeat(1);
    expect(ids()).toEqual(['dryfire', 'dryfire', 'ui.heartbeat']);
    played.length = 0;
    seat.leave();
    sfx.event(shot(5, 7), () => [], 0);
    sfx.settle(0);
    expect(played.find((p) => p.id === rifleSound)?.opts.at).toEqual({ x: 50, y: 1.6, z: 0 });
    expect(ids()).not.toContain('ui.hit');
  });
});

describe('loops on a shared screen', () => {
  const recorder = () => {
    const started: { id: string; at?: Vec3 }[] = [];
    const player: LoopPlayer = {
      loop(id, o = {}) {
        started.push({ id, ...(o.at ? { at: o.at } : {}) });
        return { id, stopped: false, set() {}, stop() {} };
      },
    };
    return { player, started };
  };
  const car = (index: number, x: number, ridden = true): EngineMount => ({ index, alive: true, seats: [ridden ? 1 : -1], vel: { x: 0, y: 0, z: 0 }, shown: { pos: { x, y: 0, z: 0 } }, def: { kind: 'vehicle', vehicle: { maxSpeed: 20 } } });

  it("every local rider's engine is round them; others' reach by the nearest local player", () => {
    const { player, started } = recorder();
    const engines = new EngineSounds(player);
    // The first player rides 1, the second rides 2; 3 is near the second only, 4 near nobody.
    engines.update([car(1, 0), car(2, 200), car(3, 230), car(4, 500)], [1, 2], [{ x: 0, y: 0, z: 0 }, { x: 200, y: 0, z: 0 }], 0);
    expect(started.filter((s) => !s.at)).toHaveLength(2);
    expect(started.filter((s) => s.at).map((s) => s.at!.x)).toEqual([230]);
    // One player, as ever: theirs round them, the others from where they are.
    const solo = recorder();
    new EngineSounds(solo.player).update([car(1, 0), car(2, 30), car(3, 230)], 1, { x: 0, y: 0, z: 0 }, 0);
    expect(solo.started.filter((s) => !s.at)).toHaveLength(1);
    expect(solo.started.filter((s) => s.at).map((s) => s.at!.x)).toEqual([30]);
  });

  it('a fire is heard when it is near any local player', () => {
    const zone = (x: number): ZoneSnapshot => [ZONE_KINDS.indexOf('fire'), x, 0, 0, 3, 5, zoneMakerCode('')];
    const one = recorder();
    new ActiveSounds(one.player).update([zone(200)], undefined, { x: 0, y: 1.6, z: 0 }, 0);
    expect(one.started).toHaveLength(0);
    const two = recorder();
    new ActiveSounds(two.player).update([zone(200)], undefined, [{ x: 0, y: 1.6, z: 0 }, { x: 190, y: 1.6, z: 0 }], 0);
    expect(two.started).toHaveLength(1);
  });
});
