import { describe, expect, it, vi } from 'vitest';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import { GameView } from '../src/game/view.ts';

/**
 * Your own shots in third person play the firing clip on your character (CQ01-RECOIL R1): the match's shot event plays
 * it on everyone else's (session.ts, avatarAction) and leaves your own out, so your character never fired. The real
 * GameView.kick and avatarAction on a bare view; an avatar that only counts the clips it is asked for.
 */
const OWN = 3;
type Gun = { off: boolean; tick: number; paired: boolean; together?: boolean };

function rig() {
  const clips: string[] = [];
  const avatar = { anim: { trigger: (c: string) => clips.push(c) }, root: { position: { x: 0, y: 0, z: 0 } }, muzzle: {}, hiddenSelf: false };
  const seat = { index: 0, firstPersonEye: false, viewRoot: { isEnabled: () => false }, flashGate: { allow: vi.fn(() => true) }, kickAmount: 0, kickAmount2: 0, flashRig: { fire: () => true }, flashRig2: { fire: () => true } };
  const view = Object.create(GameView.prototype) as GameView;
  const remoteFlash = vi.fn();
  Object.assign(view, {
    seat, seats: [seat], avatars: new Map([[OWN, avatar]]), scene: { activeCamera: { globalPosition: { x: 0, y: 2, z: -3 } } },
    ownFlashes: { left: 0, right: 0, skipped: 0 }, remoteFlash, ejectCasingFrom: vi.fn(), pairShown: () => false,
  });
  const shoot = (id: string, alt = false, gun: Gun = { off: false, tick: 1, paired: false }) => view.kick(CORE_WEAPONS[id]!, alt, OWN, gun);
  return { view, seat, avatar, clips, remoteFlash, shoot };
}

describe("your own shots' clip on your character in third person", () => {
  it('11 rifle shots play it 11 times', () => {
    const r = rig();
    for (let i = 0; i < 11; i++) r.shoot('core.rifle', false, { off: false, tick: i * 6, paired: false });
    // (The shots themselves got there: each flashed on the character's gun.)
    expect(r.remoteFlash).toHaveBeenCalledTimes(11);
    expect(r.clips).toEqual(Array(11).fill('shoot'));
  });
});
