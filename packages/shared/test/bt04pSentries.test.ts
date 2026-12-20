import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, type GameEvent } from '../src/index.ts';
import { initNavigation, type Combatant } from '../src/match.ts';
import { T, kills, squads, type FF } from './bt04pScene.ts';

/**
 * BT04-P, source 6: sentries (Classes: a Mechanic's built sentry; a map's own sentries have no owner, only a team).
 * proto/bt04p-sources: investigation only, red is expected; docs/match/2026-12-20-bt04p-sources.md. A built sentry
 * keeps its builder's slot (MountRt.builtBy) and the team they were on when they built it (MountRt.faction). It is
 * taken down when its builder leaves (Classes.onLeave), so cases b and d are right; nothing takes it down or moves it
 * over when its builder changes team (case c).
 *
 * The rule asked for here is the sentry's own, not the bullets': a sentry is a standing thing of its builder's, and
 * goes with them (as it does when they leave or change class). So after a team change it must not go on shooting
 * for the team its builder left. The checks below hold for either way of doing that (taken down, or handed over).
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const AT = { x: 60, y: 0, z: 0 };
const IN_VIEW: [number, number] = [68, 0];

/** Team Deathmatch with Classes: Ann (Embers) has built a sentry at AT, facing +x. */
function built(ff?: FF) {
  const s = squads(ff, { classes: true });
  if (!s.m.buildSentry(s.ann, AT, Math.PI / 2)) throw new Error('no sentry built');
  const sentry = () => s.m.mounts.find((x) => x.builtBy === s.ann.slot)!;
  /** `c` stands in its view with `hp` for `ticks`; the sentry's shots that struck them. */
  const stands = (c: Combatant, hp: number, ticks = 240) => {
    s.ready(c, IN_VIEW, hp);
    const ev = s.run(ticks);
    return { ev, struck: ev.filter((e): e is Extract<GameEvent, { e: 'shot' }> => e.e === 'shot' && e.s === -1 && e.hit.includes(c.slot)).length };
  };
  return { ...s, sentry, stands };
}

describe('BT04-P sentries: controls (right today)', () => {
  it('control: the builder stays: the sentry downs an enemy for them and leaves a teammate alone', () => {
    const a = built();
    const foe = a.stands(a.tia, 20);
    expect(foe.struck).toBeGreaterThan(0);
    expect(kills(foe.ev)).toEqual([expect.objectContaining({ killer: a.ann.slot, victim: a.tia.slot })]);
    const b = built();
    expect(b.stands(b.eve, 20).struck).toBe(0);
    expect(b.eve.health).toBe(20);
  });

  it('case a: the builder died and respawned in their slot: the sentry stands, and its kill is theirs', () => {
    const { ann, tia, sentry, stands, diesAndRespawns } = built();
    diesAndRespawns(ann, [0, 0]);
    expect(sentry().alive).toBe(true);
    expect(kills(stands(tia, 20).ev)).toEqual([expect.objectContaining({ killer: ann.slot, victim: tia.slot })]);
  });

  it('case d: the builder left, the slot empty: the sentry is gone and shoots nobody', () => {
    const { ann, eve, tia, sentry, stands, leaves } = built();
    leaves(ann);
    expect(sentry().alive).toBe(false);
    expect(stands(tia, 20).struck + stands(eve, 20).struck).toBe(0);
  });

  it('case b: the builder left and someone new has their slot: the sentry is gone, and is not the newcomer\'s', () => {
    const { ann, eve, tia, sentry, stands, leaves, joins } = built();
    const cid = joins('Cid', T.id, leaves(ann));
    expect(sentry().alive).toBe(false);
    expect(stands(tia, 20).struck + stands(eve, 20).struck).toBe(0);
    expect(cid.kills).toBe(0);
  });
});

describe('BT04-P sentries, case c: the builder changed team', () => {
  it('the sentry does not go on shooting at the builder\'s new teammates', () => {
    const { ann, tia, stands, changesTeam } = built();
    changesTeam(ann, T.id);
    expect(stands(tia, 20).struck).toBe(0);
  });

  it('friendly fire on: the builder is not charged with team kills by the sentry they left behind', () => {
    const { ann, tia, stands, changesTeam } = built('on');
    changesTeam(ann, T.id);
    const { ev } = stands(tia, 20);
    expect(kills(ev).filter((k) => k.killer === ann.slot)).toEqual([]);
    expect(kills(ev).filter((k) => k.tk)).toEqual([]);
  });

  it('the sentry does not stand idle for the team its builder left while the builder\'s enemies walk past', () => {
    const { ann, eve, sentry, stands, changesTeam } = built();
    changesTeam(ann, T.id);
    // Eve (Embers) is now the builder's enemy. Either the sentry is gone, or it is the builder's new side's and fires.
    const { struck } = stands(eve, 20);
    expect(!sentry().alive || struck > 0).toBe(true);
  });
});
