import { describe, expect, it } from 'vitest';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import { CharacterAnimator } from '../src/game/characterAnimator.ts';
import { GameView } from '../src/game/view.ts';

/**
 * Alone, a shot, swing or punch made in the very frame the view goes from first to third person plays on your body
 * (SWITCH-FRAME, 2026-12-22). In a frame the key comes first, then the shots (GameView.kick), then updateAvatars, which
 * wakes the body hidden till then. The real kick, avatarAction and updateAvatars, on a bare view with one body whose
 * animator, as the real one, drops a motion while it sleeps (shadows off) and plays it while awake for its shadow (on).
 */
const DONE = new Error('the body is woken and placed: the rest of updateAvatars is not this test\'s');

function alone(shadows: boolean) {
  const clips: string[] = [];
  let asleep = true;
  const anim = Object.assign(Object.create(CharacterAnimator.prototype) as object, {
    setDormant: (on: boolean) => void (asleep = on),
    settleSeat: () => {},
    trigger: (c: string) => void (asleep || clips.push(c)),
  });
  const root = { name: 'you', position: { x: 0, y: 0, z: 0, set: () => {} }, rotation: { y: 0 }, setEnabled: () => {} };
  const body = { anim, root, muzzle: null, specKey: '{}', hiddenSelf: true, wasAlive: true, vel: { x: 0, z: 0 } };
  let thirdPerson = false;
  const seat = { index: 0, viewRoot: { isEnabled: () => !thirdPerson }, flashGate: { allow: () => false }, kickAmount: 0 };
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, {
    seat, seats: [seat], seatSlots: [0], avatars: new Map([[0, body]]), lyingDead: new Set(), nearInView: [], avatarFrame: 0, mostPoses: 0,
    scene: { activeCamera: null, getFrameId: () => 1 }, atmosphere: { castsShadows: shadows, shadowless: new Set() }, retiring: { run: () => {} }, deathsToStart: () => new Set(),
    statusFx: { flush: () => { throw DONE; } },
    ladders: [], fpMode: 'arms', buildFpArms: () => {}, endShadowSelf: () => {}, showShadowSelf: () => void (asleep = false),
    ownFlashes: { left: 0, right: 0, skipped: 0 }, pairShown: () => false, ejectCasing: () => {}, ejectCasingFrom: () => {},
  });
  Object.defineProperty(view, 'showHitboxes', { get: () => { throw DONE; } });
  return {
    clips,
    toThird: () => void (thirdPerson = true),
    fire: (id: string) => view.kick(CORE_WEAPONS[id]!, false, 0, { off: false, tick: 1, paired: false }),
    act: (c: 'jab' | 'throw') => view.avatarAction(0, c),
    /** The frame's updateAvatars: your own slot is named only while you see from your own eyes, as the session does it. */
    frame: (alive = true) => {
      try {
        view.updateAvatars([{ slot: 0, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, alive, grounded: true, weapon: 0 } as never], thirdPerson ? -1 : 0, () => ({}) as never);
      } catch (e) {
        if (e !== DONE) throw e;
      }
    },
  };
}

for (const shadows of [false, true])
  describe(`the frame the view goes to third person, shadows ${shadows ? 'on' : 'off'}`, () => {
    it('plays a shot, a swing, a punch and a throw made in it, once', () => {
      const made: [string, (r: ReturnType<typeof alone>) => void][] = [
        ['shoot', (r) => r.fire('core.rifle')],
        ['melee', (r) => r.fire('core.katana')],
        ['jab', (r) => r.act('jab')],
        ['throw', (r) => r.act('throw')],
      ];
      for (const [clip, make] of made) {
        const r = alone(shadows);
        r.frame();
        r.toThird();
        make(r);
        r.frame();
        r.frame();
        expect(r.clips, clip).toEqual([clip]);
      }
    });

    it('plays none made in first person before it, however short', () => {
      const r = alone(shadows);
      r.fire('core.rifle');
      r.frame();
      r.toThird();
      r.frame();
      expect(r.clips).toEqual([]);
    });

    it('plays the next shot as it is made', () => {
      const r = alone(shadows);
      r.toThird();
      r.frame();
      r.fire('core.rifle');
      expect(r.clips).toEqual(['shoot']);
      r.frame();
      expect(r.clips).toEqual(['shoot']);
    });

    it('plays none on one who died in it', () => {
      const r = alone(shadows);
      r.toThird();
      r.fire('core.rifle');
      r.frame(false);
      expect(r.clips).toEqual([]);
    });
  });
