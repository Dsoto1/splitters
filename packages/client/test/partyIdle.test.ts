import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, initPhysics, type RosterEntry } from '@tiletrigger/shared';
import { AWAY, BotFiller, Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { ffaPartyMate } from '../src/game/ffaParty.ts';
import { Hud } from '../src/game/hud.ts';

/** IDLE-COUNT: a party mate who has gone quiet, a bot playing for them, is still your party mate. */
const map = makeMap(Array.from({ length: 5 }, (_, x) => ({ id: `y${x}`, tile: 'core.yard', x, y: 0, z: 0, rotation: 0 as const })), [[0, 0, 4], [30, 0, 4], [10, 0, 5], [20, 0, 5]]);
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const OURS = 'PARTY001';
const THEIRS = 'OTHER001';

/** A free-for-all: you and a friend in one party, two of another, a stranger, bots. */
function party() {
  const match = new Match(map, { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0 }, 6);
  const filler = new BotFiller(match);
  const join = (name: string, tag?: string) => filler.join(name, undefined, 7, tag)!.slot;
  const [you, friend, other, otherMate, stranger] = [join('You', OURS), join('Friend', OURS), join('Other', THEIRS), join('Mate', THEIRS), join('Stranger')];
  const of = () => new Map(match.roster().map((p): [number, RosterEntry] => [p.slot, p]));
  return { match, you, friend, other, otherMate, stranger, of, hold: (slot: number, why: 'afk' | 'dropped') => filler.hold(slot, why, why === 'dropped' ? 'key' : null, 7, why === 'dropped' ? AWAY.holdSeconds : undefined) };
}
/** Who wears `self`'s friendly colour and marker. */
const mates = (r: ReadonlyMap<number, RosterEntry>, self: number) => [...r.keys()].filter((s) => ffaPartyMate(r, self, s));
/** Whose rows carry the party's mark on `self`'s scoreboard. */
const marked = (r: ReadonlyMap<number, RosterEntry>, self: number) => {
  const hud = Object.assign(Object.create(Hud.prototype) as object, { roster: r, teams: null, classes: new Map(), pings: new Map(), alive: new Map(), leaders: new Set(), squadsRaw: null, self, partyColor: '#3ad1ff', honours: { mvp: new Map(), best: null }, switchTeam: { can: false, pending: -1 }, modeScores: null, objLabel: '', coop: false, nextMap: '', onlineNote: '', rankCache: new Map(), ranks: null, rankPoints: () => 0, mapName: 'Test', modeLabel: { textContent: 'Deathmatch' }, timer: { textContent: '' } }) as unknown as Hud;
  const board = hud.boardData([...r.keys()].map((s) => ({ s, k: 1, d: 1 })) as never, self, false);
  return board.groups.flatMap((g) => g.rows).filter((row) => row.party).map((row) => row.slot).sort((a, b) => a - b);
};

describe('a party mate gone idle (IDLE-COUNT)', () => {
  it('keeps the friendly marker and the mark on the board, and sees yours', () => {
    const p = party();
    const both = [p.you, p.friend].sort((a, b) => a - b);
    expect([mates(p.of(), p.you), marked(p.of(), p.you)]).toEqual([[p.friend], both]);
    p.hold(p.friend, 'afk');
    expect(p.of().get(p.friend)).toMatchObject({ bot: true, aw: 'Friend' });
    expect([mates(p.of(), p.you), marked(p.of(), p.you)]).toEqual([[p.friend], both]);
    expect([mates(p.of(), p.friend), marked(p.of(), p.friend)]).toEqual([[p.you], both]);
    p.match.destroy();
  });

  it('one whose link dropped has none, nor has a bot', () => {
    const p = party();
    p.hold(p.friend, 'dropped');
    const r = p.of();
    expect(r.get(p.friend)).toMatchObject({ bot: true });
    expect(r.get(p.friend)!.py).toBeUndefined();
    expect([mates(r, p.you), marked(r, p.you)]).toEqual([[], []]);
    const bots = [...r.values()].filter((e) => e.bot);
    expect(bots.length).toBeGreaterThan(1);
    expect(bots.filter((e) => e.py)).toEqual([]);
    p.match.destroy();
  });

  it("nobody's tag says more than before they went idle", () => {
    const p = party();
    const tags = () => [...p.of().values()].map((e) => [e.slot, e.py]);
    const before = tags();
    for (const slot of [p.friend, p.other, p.stranger]) p.hold(slot, 'afk');
    expect(tags()).toEqual(before);
    expect([p.you, p.other, p.otherMate, p.stranger].map((s) => mates(p.of(), s))).toEqual([[p.friend], [p.otherMate], [p.other], []]);
    p.match.destroy();
  });
});
