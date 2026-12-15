/**
 * Split screen, 2r (docs/SPLIT_SCREEN.md, "Their own rounds"): every player on the screen draws their own rounds the
 * moment they fire, by one rule (ownShot.ts), and their rumble goes to their own controller (rumble.ts rumblePads).
 */
import { describe, expect, it } from 'vitest';
import { SHOT_TRIGGER, getWeapon, type Vec3 } from '@tiletrigger/shared';
import { drawOwnShot, hitKickOf, nearness, shotKick, shotStrength, type ShotView } from '../src/game/ownShot.ts';
import { OwnRounds } from '../src/game/ownRounds.ts';
import { rumblePads } from '../src/game/rumble.ts';
import type { PredictedShot } from '../src/game/prediction.ts';

function fakeView(muzzle: Vec3 | null) {
  const drawn: Parameters<ShotView['shotVisual']>[0][] = [];
  const shakes: number[] = [];
  const view: ShotView = {
    localMuzzle: () => muzzle,
    shotVisual: (o) => void drawn.push(o),
    shake: (n) => void shakes.push(n),
  };
  return { view, drawn, shakes };
}

const holes = { removeHole: () => {}, moveHole: () => false };

describe('a player\'s own shot, drawn as they fire', () => {
  it('draws each round from the gun in their hands, as their own, and keeps it for the match\'s word', () => {
    const def = getWeapon('core.shotgun');
    const { view, drawn } = fakeView({ x: 1, y: 1.5, z: 0 });
    const rounds = new OwnRounds(holes);
    const ends = [{ x: 10, y: 1, z: 0 }, { x: 10, y: 1.2, z: 0.3 }];
    const shot: PredictedShot = { def, ends, seq: 42 };
    drawOwnShot(view, rounds, shot, { eye: { x: 0, y: 1.6, z: 0 }, slot: 7, now: 1000 });
    expect(drawn).toHaveLength(2);
    for (const [i, d] of drawn.entries()) {
      expect(d.local).toBe(true);
      expect(d.slot).toBe(7);
      expect(d.muzzle).toEqual({ x: 1, y: 1.5, z: 0 });
      expect(d.to).toEqual(ends[i]);
      expect(d.round).toBeDefined();
    }
    expect(rounds.waiting).toBe(1);
    // The match's word on that shot settles it: one round where it was drawn, the other went elsewhere.
    const draw = rounds.shot(42, SHOT_TRIGGER.primary, [{ kind: 'surface', at: ends[0]! }, { kind: 'body' }], [], 1050);
    expect(draw).toEqual([]);
    expect(rounds.waiting).toBe(0);
    expect(rounds.tally).toMatchObject({ kept: 1, dropped: 1 });
  });

  it('a second gun\'s rounds leave the second gun, and a shot with no input number is drawn but not kept', () => {
    const def = getWeapon('core.pistol');
    const { view, drawn } = fakeView(null);
    const rounds = new OwnRounds(holes);
    drawOwnShot(view, rounds, { def, ends: [{ x: 5, y: 1, z: 0 }], off: true }, { eye: { x: 0, y: 1.6, z: 0 }, slot: 3, now: 0 });
    expect(drawn[0]!.off).toBe(true);
    expect(drawn[0]!.round).toBeUndefined();
    expect(rounds.waiting).toBe(0);
  });

  it('only a big single kick shakes the camera; an automatic never does', () => {
    const heavy = getWeapon('core.shotgun');
    const auto = getWeapon('core.rifle');
    const a = fakeView(null);
    drawOwnShot(a.view, new OwnRounds(holes), { def: heavy, ends: [] }, { eye: { x: 0, y: 0, z: 0 }, slot: 0, now: 0 });
    const b = fakeView(null);
    drawOwnShot(b.view, new OwnRounds(holes), { def: auto, ends: [] }, { eye: { x: 0, y: 0, z: 0 }, slot: 0, now: 0 });
    expect(shotKick({ def: heavy })).toBeGreaterThan(shotKick({ def: auto }));
    expect(b.shakes).toEqual([]);
    expect(a.shakes.length).toBeLessThanOrEqual(1);
    for (const s of a.shakes) expect(s).toBeLessThanOrEqual(0.25);
  });

  it('a round\'s push grows with damage, within its bounds', () => {
    expect(shotStrength(getWeapon('core.shotgun'))).toBeGreaterThanOrEqual(0.6);
    for (const id of ['core.pistol', 'core.rifle', 'core.shotgun']) {
      const s = shotStrength(getWeapon(id));
      expect(s).toBeGreaterThanOrEqual(0.6);
      expect(s).toBeLessThanOrEqual(2.5);
    }
  });
});

describe('a hit taken and a blast near a player', () => {
  it('kicks the view to the side the round came from', () => {
    const def = getWeapon('core.rifle');
    // Looking along +z (yaw 0): the right of the view is +x.
    expect(hitKickOf(def, { x: 5, z: 0 }, { x: 0, z: 0 }, 0).side).toBeCloseTo(1);
    expect(hitKickOf(def, { x: -5, z: 0 }, { x: 0, z: 0 }, 0).side).toBeCloseTo(-1);
    expect(hitKickOf(def, { x: 0, z: 5 }, { x: 0, z: 0 }, 0).side).toBeCloseTo(0);
  });

  it('a pellet kicks its share, and the blast thumps more than one pellet', () => {
    const def = getWeapon('core.shotgun');
    const k = hitKickOf(def, { x: 1, z: 0 }, { x: 0, z: 0 }, 0);
    expect(k.rumble).toBeGreaterThanOrEqual(k.power);
  });

  it('is felt by how near it is, not at all out of reach', () => {
    expect(nearness({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, 10)).toBe(1);
    expect(nearness({ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 }, 10)).toBeCloseTo(0.5);
    expect(nearness({ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }, 10)).toBe(0);
  });
});

describe('each player\'s rumble goes to their own controller', () => {
  const pads = ['a', 'b', null, 'd'];
  it('one seat: any connected pad (the first found); a seat\'s own: only that pad; the keyboard\'s seat: none', () => {
    expect(rumblePads(pads, 'first')).toEqual(pads);
    expect(rumblePads(pads, 1)).toEqual(['b']);
    expect(rumblePads(pads, 2)).toEqual([null]);
    expect(rumblePads(pads, 'none')).toEqual([]);
  });
});
