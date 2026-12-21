import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, type GameEvent } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { T, inner, kills, squads, tdm, type FF } from './bt04pScene.ts';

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

describe('BT04-P sentries, case c: taken down on a team change (the decision)', () => {
  it('the builder\'s sentry is down the moment they change team', () => {
    const { ann, sentry, changesTeam } = built();
    expect(sentry().alive).toBe(true);
    changesTeam(ann, T.id);
    expect(sentry().alive).toBe(false);
  });

  it('a switch at the next spawn takes down the player\'s sentry and that of the bot moved the other way', () => {
    const tiles = [];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    const match = new Match(makeMap(tiles, [[0, 0, 4], [30, 0, 4], [10, 0, 10], [20, 0, 10]]), tdm(undefined, { classes: true }), 3);
    const filler = new BotFiller(match);
    const [, ana] = ['Host', 'Ana'].map((n) => filler.join(n, undefined, 4)!);
    for (let i = 0; i < 30; i++) match.step();
    const m = inner(match);
    const from = ana!.faction!;
    const bots = match.combatants().filter((c) => c.kind === 'bot' && c.faction !== from);
    expect(bots.length).toBeGreaterThan(0);
    const at = [{ x: 6, y: 0, z: 2 }, { x: 14, y: 0, z: 2 }, { x: 22, y: 0, z: 2 }];
    const builders = [ana!, ...bots];
    builders.forEach((c, i) => expect(m.buildSentry(c, at[i]!, 0)).toBe(true));
    const sentryOf = (c: Combatant) => m.mounts.find((x) => x.builtBy === c.slot)!;
    expect(match.switchTeam(ana!.slot)).toBe(true);
    match.step();
    ana!.alive = false;
    ana!.respawnTick = match.tick;
    for (let i = 0; i < 2; i++) match.step();
    expect(ana!.faction).not.toBe(from);
    const moved = bots.filter((b) => b.faction === from);
    expect(moved).toHaveLength(1);
    expect(sentryOf(ana!).alive).toBe(false);
    expect(sentryOf(moved[0]!).alive).toBe(false);
    // A bot that stayed keeps its sentry.
    for (const b of bots.filter((x) => x.faction !== from)) expect(sentryOf(b).alive).toBe(true);
  });
});
