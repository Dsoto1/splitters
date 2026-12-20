import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { initPhysics, type GameEvent } from '@tiletrigger/shared';
import { initNavigation, type Combatant } from '../../shared/src/match.ts';
import { WATCH, ffa } from '../../shared/test/roundsInFlightScene.ts';
import type { AudioSystem } from '../src/audio/audio.ts';
import { ArmorBreakWatch } from '../src/game/armorBreak.ts';
import { CareerTally } from '../src/game/careerTally.ts';
import { Hud } from '../src/game/hud.ts';
import type { RemotePose } from '../src/game/interpolation.ts';
import { SessionAudio } from '../src/game/sessionAudio.ts';

/**
 * Audit A3 / BT04, the reviewer's check of everything on a page that reads who fired a round or who made a kill
 * (the sim's side: packages/shared/test/roundsInFlightConsumers.test.ts; the career: roundsInFlightCareer.test.ts).
 * The match's own events of the 100 m pistol fixture (the target with a little armour, so the round breaks it and
 * downs them) are fed to the page of whoever has the shooter's slot when it lands: its hit and kill sounds, the
 * armour-break marker, the career, the kill feed.
 */

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Told = { ev: GameEvent; tick: number };
/** The fixture's round in flight, then `between` (who has the slot), then the match's events tick by tick. */
function landed(between: (s: ReturnType<typeof ffa>) => void = () => undefined) {
  const s = ffa();
  s.tom.armor = 5;
  const slot = s.ann.slot;
  between(s);
  const told: Told[] = [];
  for (let i = 0; i < WATCH; i++) for (const ev of s.run(1)) told.push({ ev, tick: s.match.tick });
  expect(s.tom.alive).toBe(false);
  return { ...s, slot, told };
}
const replaced = (s: ReturnType<typeof ffa>): void => {
  s.filler.leave(s.ann.slot, 1);
  if (s.filler.join('Cid', undefined, 2)!.slot !== s.ann.slot) throw new Error('Cid did not get the slot');
};
const heldAndBack = (s: ReturnType<typeof ffa>): void => {
  s.filler.hold(s.ann.slot, 'dropped', 'key-ann', 2);
  s.run(4);
  if (s.filler.reclaim('key-ann', 'Ann') !== s.ann) throw new Error('Ann did not get her body back');
};

/** A page's sounds for the player in `me` (and, split screen, further seats in `seats`), as their ids. */
function heard(told: readonly Told[], me: number, tom: Combatant, seats: readonly number[] = []) {
  const played: string[] = [];
  const audio = { play: (id: string) => played.push(id), speak: (id: string) => (played.push(id), 1), duration: () => 1 } as unknown as AudioSystem;
  const sfx = new SessionAudio(audio, () => me);
  let marker = 0;
  sfx.onArmorBreak = () => marker++;
  for (const s of seats) sfx.seat(() => s, () => undefined);
  const poses = () => [{ slot: tom.slot, x: tom.move.pos.x, y: 0, z: 0, alive: false } as unknown as RemotePose];
  for (const { ev, tick } of told) sfx.event(ev, poses, tick * 16, tick * 16);
  sfx.tick(1e6);
  const yours = (id: string) => id.startsWith('ui.hit') || id.startsWith('ui.kill') || id === 'glass.crack';
  return { yours: played.filter(yours), marker, all: played };
}

describe('the page of whoever has the shooter\'s slot when the round lands (A3 / BT04: the client\'s readers)', () => {
  it('control: the shooter who stays hears her hit, the armour break and the kill, and sees the armour-break marker', () => {
    const { told, slot, tom } = landed();
    const h = heard(told, slot, tom);
    expect(h.yours).toEqual(expect.arrayContaining(['ui.hit.armor', 'glass.crack', 'ui.kill.confirm', 'ui.kill']));
    expect(h.marker).toBe(1);
  });

  it('someone new in the slot hears no hit, armour break or kill of theirs, and sees no marker; the round still sounds where it landed', () => {
    const { told, slot, tom } = landed(replaced);
    const h = heard(told, slot, tom);
    expect(h.yours).toEqual([]);
    expect(h.marker).toBe(0);
    expect(h.all).toEqual(expect.arrayContaining(['impact.thud', 'death']));
  });

  it('someone new in the slot on a shared screen (a further seat) hears nothing of theirs either', () => {
    const { told, slot, tom } = landed(replaced);
    expect(heard(told, 63, tom, [slot]).yours).toEqual([]);
  });

  it('the shooter back in her held body hears her hit and her kill, and her career counts them', () => {
    const { told, slot, tom, fired } = landed(heldAndBack);
    const h = heard(told, slot, tom);
    expect(h.yours).toEqual(expect.arrayContaining(['ui.hit.armor', 'ui.kill.confirm']));
    expect(h.marker).toBe(1);
    const career = new CareerTally(() => slot, () => true, 0);
    for (const ev of [...fired, ...told.map((t) => t.ev)]) career.event(ev);
    expect({ shots: career.shots, hits: career.hits, kills: career.kills, best: career.bestStreak }).toEqual({ shots: 1, hits: 1, kills: 1, best: 1 });
  });

  it('the armour-break pairing (armorBreak.ts) is nobody\'s for a round with no shooter, whoever\'s slot it was', () => {
    const { told, slot, tom } = landed(replaced);
    const watch = new ArmorBreakWatch();
    expect(told.some(({ ev }) => ev.e === 'hurt' && ev.a === 'armor' && ev.s === tom.slot)).toBe(true);
    expect(told.map(({ ev, tick }) => watch.event(ev, slot, tick)).some(Boolean)).toBe(false);
  });

  it('a page with no place in the match (slot -1) counts nothing for a round with no shooter in its career', () => {
    const { told } = landed(replaced);
    const career = new CareerTally(() => -1, () => true, 0);
    for (const { ev } of told) career.event(ev);
    expect({ hits: career.hits, kills: career.kills }).toEqual({ hits: 0, kills: 0 });
  });

  // OPEN (reported, not fixed here): a further seat of a shared screen that has no place in the match (waiting for
  // the host's answer, or refused: SeatPlayer.seated(-1)) has slot -1, the value a round with no shooter carries
  // (and a sentry's `shot`, before BT04). Its armour-break pairing takes the round for its own: the break sounds for
  // it. The same seat's crosshair shows the hit (seatPlayer.ts `ev.s === me`, session.ts `others.find(o.slot === ev.s)`).
  it.fails('OPEN: a seat with no place in the match (slot -1) hears nothing of its own for a round with no shooter', () => {
    const { told, tom } = landed(replaced);
    expect(heard(told, 63, tom, [-1]).yours).toEqual([]);
  });
});

describe('the kill feed\'s line for a death by a round with no shooter (A3 / BT04)', () => {
  const g = globalThis as Record<string, unknown>;
  let before: { window: unknown; document: unknown };
  beforeEach(() => {
    before = { window: g.window, document: g.document };
    g.window = { setTimeout: () => 0, innerHeight: 800 };
    g.document = { createElement: () => ({ innerHTML: '', style: {}, classList: { add: () => undefined }, querySelector: () => null, insertAdjacentHTML: () => undefined, firstElementChild: null, remove: () => undefined }) };
  });
  afterEach(() => {
    g.window = before.window;
    g.document = before.document;
  });
  /** The feed's line for the match's kill event, as Hud.kill writes it (names as "P<slot>"). */
  function feedLine(told: readonly Told[], me: number): string {
    const lines: { innerHTML: string }[] = [];
    const hud = Object.create(Hud.prototype) as Hud;
    Object.assign(hud, { feed: { prepend: (l: { innerHTML: string }) => lines.push(l) }, nameColor: () => '#fff', feedName: (s: number | null) => `P${s}`, trimFeed: () => undefined });
    for (const { ev } of told) if (ev.e === 'kill') hud.kill(ev.killer, ev.victim, ev.weapon, me, !!ev.hs, !!ev.tk, ev.as);
    expect(lines).toHaveLength(1);
    return lines[0]!.innerHTML.replace(/<[^>]+>/g, '');
  }

  it('names no killer: not the newcomer, not "undefined"', () => {
    const { told, slot, tom } = landed(replaced);
    const line = feedLine(told, slot);
    expect(line.startsWith(`P${tom.slot} `)).toBe(true);
    expect(line).not.toContain(`P${slot}`);
    expect(line).not.toMatch(/undefined|null|-1/);
  });

  // OPEN (reported, not fixed here): hud.ts writes every death with no killer that is not a listed hazard as
  // "<victim> blew themselves up" (HAZARD_DEATHS[weapon] ?? 'blew themselves up'): right for their own grenade, wrong
  // for a pistol round fired by someone who has since left.
  it.fails('OPEN: does not say the victim blew themselves up', () => {
    const { told, slot } = landed(replaced);
    expect(feedLine(told, slot)).not.toContain('blew themselves up');
  });
});
