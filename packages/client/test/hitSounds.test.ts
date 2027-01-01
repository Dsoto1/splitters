/**
 * Your hits, as they sound (GUNPLAY_SPEC §21; owner, 2026-12-27, "hit feedback polish"): the sound says what the marker
 * says (one rule, hitKind.ts), a message's hits are one sound, a shot is told once, and the shot that kills is told by the
 * kill (hitCues.ts). Heard through SessionAudio as the session plays a message: every event, then `settle`.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { getWeapon, weaponCode, type GameEvent, type Tuple3 } from '@tiletrigger/shared';
import { takeOf, type AudioSystem, type PlayOptions } from '../src/audio/audio.ts';
import { HIT_RUN_MS, HitCues } from '../src/game/hitCues.ts';
import { blowKind, hitKind } from '../src/game/hitKind.ts';
import type { RemotePose } from '../src/game/interpolation.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';

const ME = 0;
const nobody = () => false;

describe('what a hit was (hitKind: the marker and the sound)', () => {
  it('nobody hit, or only rounds still in the air: nothing', () => {
    expect(hitKind([], undefined, false, nobody)).toBeNull();
    expect(hitKind([null, undefined], [0, 1], true, nobody)).toBeNull();
  });

  it('a body, armour, a head: the head over the armour, wherever in the blast it landed', () => {
    expect(hitKind([3], undefined, false, nobody)).toBe('body');
    expect(hitKind([3], [2], true, nobody)).toBe('armor');
    expect(hitKind([3, null, 3], [0, 1, 1], true, nobody)).toBe('head');
    // (A zone of a pellet that hit nobody says nothing.)
    expect(hitKind([3, null], [0, 1], false, nobody)).toBe('body');
  });

  it('spawn protection and the face of a raised shield are a shield; anything that got past it is what it met', () => {
    const guarded = (s: number) => s === 3;
    expect(hitKind([3], [1], false, guarded)).toBe('shield');
    expect(hitKind([5], [4], true, nobody)).toBe('shield');
    expect(hitKind([5, 5, null, 5], [4, 4, 0, 4], false, nobody)).toBe('shield');
    expect(hitKind([5, 5, 5], [4, 0, 4], false, nobody)).toBe('body');
    expect(hitKind([5, 5], [4, 1], false, nobody)).toBe('head');
    expect(hitKind([5, 5], [4, 2], true, nobody)).toBe('armor');
    // Two players in one blast, the head of the one under spawn protection: the other's body is what was hurt.
    expect(hitKind([3, 5], [1, 0], false, guarded)).toBe('body');
  });

  it('a blow: on a raised shield, or on someone under spawn protection, a shield; else the body', () => {
    expect(blowKind(5, false, nobody)).toBe('body');
    expect(blowKind(5, true, nobody)).toBe('shield');
    expect(blowKind(3, false, (s) => s === 3)).toBe('shield');
  });
});

describe('a burst doesn\'t repeat the same tick (PlayOptions.run)', () => {
  it('the takes go up and down one by one', () => {
    expect([...Array(9).keys()].map((k) => takeOf(k, 4))).toEqual([0, 1, 2, 3, 2, 1, 0, 1, 2]);
    expect([...Array(6).keys()].map((k) => takeOf(k, 3))).toEqual([0, 1, 2, 1, 0, 1]);
    expect([0, 1, 2].map((k) => takeOf(k, 1))).toEqual([0, 0, 0]);
  });

  it('a hit by itself is always the first take; the run goes on while hits come quickly and starts again after a pause', () => {
    const c = new HitCues();
    const runs = [0, 100, 200, 300, 300 + HIT_RUN_MS + 1, 700].map((t) => (c.hit('body', [3]), c.take(t)!.run));
    expect(runs).toEqual([0, 1, 2, 3, 0, 1]);
  });
});

type Played = { id: string } & PlayOptions;
const RIFLE = weaponCode(getWeapon('core.rifle'));
const RIOT = getWeapon('core.riot_shield');
const pose = (slot: number, o: Partial<RemotePose> = {}): RemotePose => ({ slot, x: 5, y: 0, z: slot, yaw: 0, pitch: 0, alive: true, grounded: true, weapon: RIFLE, powerups: 0, status: 0, ...o }) as RemotePose;

/** The session's sounds, a message at a time: `say` plays its events as the session does and gives back what was played. */
function rig(poses: RemotePose[] = [pose(ME, { x: 0, z: 0 }), pose(3), pose(4), pose(5)]) {
  const played: Played[] = [];
  const audio = { play: (id: string, o: PlayOptions = {}) => void played.push({ id, ...o }), speak: () => {}, duration: () => null } as unknown as AudioSystem;
  const sfx = new SessionAudio(audio, () => ME);
  let sim = 0;
  const say = (now: number, ...evs: GameEvent[]): Played[] => {
    played.length = 0;
    sim += 33;
    for (const ev of evs) sfx.event(ev, () => poses, now, sim);
    sfx.settle(now);
    return [...played];
  };
  return { sfx, say };
}
const own = (p: Played[]) => p.filter((x) => x.id.startsWith('ui.hit') || x.id === 'glass.crack');
const ids = (p: Played[]) => p.map((x) => x.id);
const at: Tuple3 = [5, 1.2, 3];
const shot = (s: number, hit: (number | null)[], o: { z?: number[]; ar?: 1; q?: number; fl?: number[]; w?: string } = {}): GameEvent => ({ e: 'shot', s, w: 'core.rifle', from: [0, 1.6, 0], to: hit.map(() => at), hit, ...o });
const landed = (s: number, hit: number | null, o: { z?: number; ar?: 1; q?: number } = {}): GameEvent => ({ e: 'impact', s, w: 'core.rifle', from: [0, 1.6, 0], to: at, hit, ...o });
const kill = (victim: number, o: { tk?: 1; hs?: 1 } = {}): GameEvent => ({ e: 'kill', killer: ME, victim, weapon: 'core.rifle', ...o }) as GameEvent;
const broke = (s: number): GameEvent => ({ e: 'hurt', a: 'armor', s, p: at });

describe('each kind has its own sound', () => {
  it('body, head and armour: one sound each, not placed in the world', () => {
    const { say } = rig();
    expect(own(say(0, shot(ME, [3])))).toEqual([{ id: 'ui.hit', run: 0 }]);
    expect(own(say(1000, shot(ME, [3], { z: [1] })))).toEqual([{ id: 'ui.hit.head', run: 0 }]);
    expect(own(say(2000, shot(ME, [3], { ar: 1 })))).toEqual([{ id: 'ui.hit.armor', run: 0 }]);
  });

  it('a raised shield\'s face pings, as spawn protection does, and neither sounds like armour, a head or a body', () => {
    const { sfx, say } = rig();
    const face = own(say(0, shot(ME, [3], { z: [4] })));
    sfx.shielded = (s) => s === 4;
    const spawn = own(say(1000, shot(ME, [4], { z: [1], ar: 1 })));
    expect(spawn).toEqual(face);
    // The clank, lighter, and the head's chime far down: nothing at its own pitch.
    expect(ids(face).sort()).toEqual(['ui.hit.armor', 'ui.hit.head']);
    expect(face.every((p) => p.rate !== undefined && p.rate !== 1 && p.gain! < 1 && p.at === undefined)).toBe(true);
    expect(face.find((p) => p.id === 'ui.hit.head')!.rate).toBeLessThan(0.5);
  });

  it('a blast partly on a shield is what got past it', () => {
    const { say } = rig();
    expect(ids(own(say(0, shot(ME, [3, 3, 3], { z: [4, 0, 4] }))))).toEqual(['ui.hit']);
    expect(ids(own(say(1000, shot(ME, [3, 3, 3], { z: [4, 1, 4] }))))).toEqual(['ui.hit.head']);
  });

  it('a blade, a fist and a disc tick; on a raised shield a blow pings', () => {
    const { say } = rig();
    const blow = (o: object): GameEvent => ({ e: 'melee', s: ME, hit: 3, ...o });
    for (const ev of [blow({}), blow({ u: 1 }), { e: 'knock', s: ME, t: 3 } as GameEvent]) expect(ids(own(say(0, ev)))).toEqual(['ui.hit']);
    for (const ev of [blow({ bl: 1 }), blow({ u: 2, bl: 1 })]) expect(ids(own(say(1000, ev))).sort()).toEqual(['ui.hit.armor', 'ui.hit.head']);
    expect(own(say(2000, { e: 'melee', s: ME, hit: null }))).toEqual([]);
  });

  it('nobody else\'s hits are yours', () => {
    const { say } = rig();
    expect(own(say(0, shot(3, [4]), landed(3, 4, { z: 1 }), { e: 'melee', s: 3, hit: 4 }))).toEqual([]);
  });
});

describe('one sound a shot', () => {
  it('two rounds in one message are one sound, the most of them', () => {
    const { say } = rig();
    expect(ids(own(say(0, shot(ME, [3], { q: 7 }), shot(ME, [3], { q: 9, z: [1] }))))).toEqual(['ui.hit.head']);
    expect(ids(own(say(1000, landed(ME, 3, { q: 20 }), landed(ME, 3, { q: 20 }), landed(ME, 4, { q: 20 }))))).toEqual(['ui.hit']);
  });

  it('pellets that land in a later message say nothing more, unless they struck more', () => {
    const { say } = rig();
    expect(ids(own(say(0, shot(ME, [3, null, null, null], { q: 7, fl: [1, 2, 3] }))))).toEqual(['ui.hit']);
    expect(own(say(33, landed(ME, 3, { q: 7 })))).toEqual([]);
    expect(ids(own(say(66, landed(ME, 3, { q: 7, z: 1 }))))).toEqual(['ui.hit.head']);
    expect(own(say(99, landed(ME, 3, { q: 7 })))).toEqual([]);
    // The next shot is heard, however soon.
    expect(ids(own(say(120, landed(ME, 3, { q: 13 }))))).toEqual(['ui.hit']);
  });
});

describe('the shot that kills is told by the kill', () => {
  const KILL = ['ui.kill.confirm', 'ui.kill'];

  it('no tick under it, near or from a round in flight', () => {
    const { say } = rig();
    const near = say(0, shot(ME, [3]), kill(3));
    expect(own(near)).toEqual([]);
    expect(ids(near).filter((id) => KILL.includes(id))).toEqual(KILL);
    expect(own(say(5000, landed(ME, 4, { ar: 1 }), kill(4)))).toEqual([]);
  });

  it('a head still rings with it', () => {
    const { say } = rig();
    expect(ids(own(say(0, shot(ME, [3], { z: [1] }), kill(3, { hs: 1 }))))).toEqual(['ui.hit.head']);
  });

  it('a hit on somebody else right after it is heard at once', () => {
    const { say } = rig();
    say(0, shot(ME, [3], { q: 7 }), kill(3));
    expect(ids(own(say(120, shot(ME, [4], { q: 14 }))))).toEqual(['ui.hit']);
    // And in the very same message.
    expect(ids(own(say(5000, shot(ME, [3], { q: 300 }), kill(3), shot(ME, [4], { q: 302 }))))).toEqual(['ui.hit']);
  });

  it('a team kill confirms nothing, so the hit is heard', () => {
    const { say } = rig();
    expect(ids(own(say(0, shot(ME, [3]), kill(3, { tk: 1 }))))).toEqual(['ui.hit']);
  });
});

describe('an armour break', () => {
  it('has its own sound and marker over the hit\'s clank; the shot that breaks it and kills has the kill\'s alone', () => {
    const { say } = rig();
    const p = own(say(0, shot(ME, [3], { ar: 1 }), broke(3)));
    expect(ids(p).sort()).toEqual(['glass.crack', 'ui.hit.armor', 'ui.hit.armor']);
    expect(own(say(1000, shot(ME, [4], { ar: 1 }), broke(4), kill(4)))).toEqual([]);
  });
});

describe('where a round stops on a shield, everyone hears the shield', () => {
  const world = (p: Played[]) => p.filter((x) => x.id.startsWith('impact.') || x.id === 'knife.hit');
  const bearer = (o: Partial<RemotePose>) => rig([pose(ME, { x: 0, z: 0 }), pose(3, o), pose(5)]);

  it('metal for a riot shield, wood for the hide one, once a blast, where it landed; never flesh', () => {
    const riot = bearer({ shield: RIOT });
    expect(world(riot.say(0, shot(5, [3, 3, 3], { z: [4, 4, 4] })))).toEqual([{ id: 'impact.metal', at: { x: 5, y: 1.2, z: 3 }, gain: expect.any(Number) }]);
    expect(ids(world(riot.say(100, landed(5, 3, { z: 4 }))))).toEqual(['impact.metal']);
    // In the hand by itself, too.
    const zulu = bearer({ weapon: weaponCode(getWeapon('core.zulu_shield')) });
    expect(ids(world(zulu.say(0, landed(5, 3, { z: 4 }))))).toEqual(['impact.wood']);
  });

  it('a blast past its rim strikes both', () => {
    const { say } = bearer({ shield: RIOT });
    expect(ids(world(say(0, shot(5, [3, 3], { z: [4, 0] })))).sort()).toEqual(['impact.body', 'impact.metal', 'impact.thud']);
  });

  it('a blade and a fist on it, as well', () => {
    const { say } = bearer({ shield: RIOT });
    expect(ids(world(say(0, { e: 'melee', s: 5, hit: 3, bl: 1 })))).toEqual(['impact.metal']);
    expect(ids(world(say(0, { e: 'melee', s: 5, hit: 3 })))).toEqual(['knife.hit']);
    expect(ids(world(say(0, { e: 'melee', s: 5, hit: 3, u: 1, bl: 1 }))).sort()).toEqual(['impact.metal', 'impact.thud']);
  });

  it('on your own shield: yours, not placed in the world', () => {
    const { say } = rig([pose(ME, { x: 0, z: 0, shield: RIOT }), pose(5)]);
    const p = world(say(0, shot(5, [ME], { z: [4] })));
    expect(ids(p)).toEqual(['impact.metal']);
    expect(p[0]!.at).toBeUndefined();
  });
});

describe('a hit on somebody under spawn protection does nothing, and sounds like it', () => {
  const world = (p: Played[]) => p.filter((x) => x.id.startsWith('impact.') || x.id === 'knife.hit');
  /** Slot 3 is protected (and you, when `me`). */
  const guard = (me = false, poses?: RemotePose[]) => {
    const r = rig(poses);
    r.sfx.shielded = (s) => s === 3 || (me && s === ME);
    return r;
  };
  const field = [{ id: 'impact.energy', at: { x: 5, y: 1.2, z: 3 }, gain: 1 }];

  it('a field\'s crackle where it landed, once a blast, for everyone near; never flesh, a head or a thud', () => {
    const { say } = guard();
    expect(world(say(0, shot(5, [3, 3, 3], { z: [0, 1, 2] })))).toEqual(field);
    expect(world(say(100, landed(5, 3, { z: 1 })))).toEqual(field);
    expect(world(say(200, { e: 'land', s: 5, w: 'core.rifle', from: [0, 1.6, 0], to: at, hit: 3 } as GameEvent))).toEqual(field);
    // Yours pings as well, as off a raised shield.
    expect(ids(say(300, shot(ME, [3])))).toEqual(['impact.energy', 'ui.hit.armor', 'ui.hit.head']);
  });

  it('a blade and a fist, too', () => {
    const { say } = guard();
    expect(ids(world(say(0, { e: 'melee', s: 5, hit: 3 })))).toEqual(['impact.energy']);
    expect(ids(world(say(0, { e: 'melee', s: ME, hit: 3 })))).toEqual(['impact.energy']);
    expect(ids(world(say(0, { e: 'melee', s: 5, hit: 3, u: 1 })))).toEqual(['impact.energy', 'impact.thud']);
  });

  it('whoever stands beside them, or once it is over, is flesh', () => {
    const { sfx, say } = guard();
    expect(ids(world(say(0, shot(5, [3, 4])))).sort()).toEqual(['impact.body', 'impact.energy', 'impact.thud']);
    sfx.shielded = nobody;
    expect(ids(world(say(100, shot(5, [3]))))).toEqual(['impact.body', 'impact.thud']);
  });

  it('the shield they hold up is still its plate', () => {
    const { say } = guard(false, [pose(ME, { x: 0, z: 0 }), pose(3, { shield: RIOT }), pose(5)]);
    expect(ids(world(say(0, shot(5, [3, 3], { z: [0, 4] }))))).toEqual(['impact.metal']);
    expect(ids(world(say(0, { e: 'melee', s: 5, hit: 3, bl: 1 })))).toEqual(['impact.metal']);
  });

  it('on your own: yours, not placed in the world', () => {
    const p = world(guard(true).say(0, shot(5, [ME])));
    expect(ids(p)).toEqual(['impact.energy']);
    expect(p[0]!.at).toBeUndefined();
  });
});

describe('each player on a shared screen', () => {
  it('hears their own hits, said from where they stand, and nobody the other\'s', () => {
    const { sfx, say } = rig();
    const head = { x: 50, y: 1.6, z: 0 };
    sfx.seat(() => 5, () => head);
    sfx.myHead = () => ({ x: 0, y: 1.6, z: 0 });
    const p = own(say(0, shot(ME, [3], { z: [1] }), shot(5, [4]), kill(3)));
    expect(p).toEqual([{ id: 'ui.hit.head', run: 0, heardAt: { x: 0, y: 1.6, z: 0 }, by: ME }, { id: 'ui.hit', run: 0, heardAt: head, by: 5 }]);
  });
});

it('all of it from sounds the game already had, made by our own synthesiser', () => {
  const m = JSON.parse(readFileSync(fileURLToPath(new URL('../../../content/sounds.json', import.meta.url)), 'utf8')) as { sounds: Record<string, { synth?: string; lazy?: boolean }> };
  for (const id of ['ui.hit', 'ui.hit.head', 'ui.hit.armor', 'glass.crack']) expect(m.sounds[id]?.synth && !m.sounds[id]!.lazy, id).toBeTruthy();
});

describe('a round and the water (owner, 2027-01-01)', () => {
  const shot = (more: object): GameEvent => ({ s: 5, w: 'core.rifle', from: [0, 1, 0], hit: null, ...more }) as unknown as GameEvent;
  it('spent in open water, it thups under the surface; a wall, under water too, knocks as ever', () => {
    const { sfx, say } = rig();
    sfx.worldImpact = () => 'impact.stone';
    sfx.stoppedByWater = (_from, to) => to.y < 0 && to.x < 10;
    for (const at of [[3, -1, 0], [12, -1, 0]] as const) {
      const wet = at[0] < 10;
      for (const ev of [shot({ e: 'impact', to: at }), shot({ e: 'shot', to: [at], hit: [null] })]) {
        const heard = ids(say(1000, ev)).filter((id) => id === 'bullet.thup' || id === 'impact.stone');
        expect(heard).toEqual([wet ? 'bullet.thup' : 'impact.stone']);
      }
    }
  });
});
