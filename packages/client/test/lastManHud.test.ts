/** Last Man Standing on screen (docs/plans/last-man-standing.md, step 3): how many are left, who won the round, and what the fallen read. */
import { describe, expect, it } from 'vitest';
import type { Faction, GameEvent, MapDocument, ModeSnapshot } from '@tiletrigger/shared';
import { Hud } from '../src/game/hud.ts';
import { ModeHud } from '../src/game/modeHud.ts';
import { fourStrip, stripHtml, threeStrip, type StripInput } from '../src/game/fourStrip.ts';
import { tipText, waitsForRound } from '../src/game/tips.ts';

const text = (html: string): string => html.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function seat(rounds: number, compact = false) {
  const said: string[] = [];
  const seam: string[] = [];
  let status = '';
  const hud = {
    compact, box: { append: () => {} }, waitLabel: 'Respawning…', team: () => null, hasTeam: () => false, name: (s: number) => `P${s}`, size: () => ({ w: 1280, h: 720 }),
    showMessage: (t: string) => said.push(t), matchAlert: (t: string) => seam.push(t), setModeScores: () => {}, setModeStatus: (h: string) => (status = h), setModeMarkers: () => {}, modeStatusBottom: () => 0,
  };
  const first = { visuals: {} } as unknown as ModeHud;
  const m = new ModeHud(hud as unknown as Hud, { project: () => null } as never, { entities: [] } as unknown as MapDocument, [] as Faction[], 'core.lastman', () => 0, first, () => rounds);
  const lm = (round: number, next: number, left: number, rs?: number) => {
    m.snapshot({ ts: [], lm: [round, next, left], ...(rs === undefined ? {} : { rs }) } as ModeSnapshot);
    m.frame([], { x: 0, y: 0, z: 0 }, 0, 0);
  };
  const last = (e: Omit<Extract<GameEvent, { e: 'last' }>, 'e'>) => m.event({ e: 'last', ...e });
  return { hud, said, seam, status: () => text(status), lm, last };
}

describe('Last Man Standing on screen', () => {
  it('how many are left and the round clock, all the time; no round number when one round is the match', () => {
    const two = seat(2);
    two.lm(1, 0, 12, 94);
    expect(two.status()).toBe('12 left · round 1 · 1:34');
    two.lm(1, 2, 1);
    expect(two.status()).toBe('Next round in 2s');
    const one = seat(1);
    one.lm(1, 0, 31, 94);
    expect(one.status()).toBe('31 left · 1:34');
  });

  it('the fallen are back next round, or not in a match of one round; nothing over the winner between rounds', () => {
    const two = seat(2);
    two.lm(1, 0, 5, 50);
    expect(two.hud.waitLabel).toBe('Out until the next round');
    const one = seat(1);
    one.lm(1, 0, 5, 50);
    expect(one.hud.waitLabel).toBe('Out until the next match');
    for (const s of [one, two]) {
      s.lm(1, 3, 2);
      expect(s.hud.waitLabel).toBe('');
    }
  });

  it('who won the round, by name', () => {
    const s = seat(2);
    s.last({ a: 'win', round: 1, s: 4 });
    s.last({ a: 'start', round: 2, s: null });
    s.last({ a: 'win', round: 2, s: 0 });
    s.last({ a: 'win', round: 3, s: 4, why: 'time' });
    s.last({ a: 'win', round: 4, s: null, why: 'time' });
    s.last({ a: 'win', round: 5, s: null });
    expect(s.said).toEqual([
      'P4 is the last one alive and wins round 1',
      'Round 2: fight!',
      'You are the last one alive: round 2 is yours!',
      "Time's up: P4 wins round 3 with the most kills",
      "Time's up, level: round 4 is drawn",
      'Nobody left: round 5 is drawn',
    ]);
    // One round: the match says who won; only the clock has something to add.
    const one = seat(1);
    one.last({ a: 'win', round: 1, s: 4 });
    expect(one.said).toEqual([]);
    one.last({ a: 'win', round: 1, s: 4, why: 'time' });
    expect(one.said).toEqual(["Time's up: P4 wins with the most kills"]);
  });

  it('several on one screen read it once, at the seam', () => {
    const s = seat(2, true);
    s.last({ a: 'win', round: 1, s: 0 });
    expect(s.said).toEqual([]);
  });

  it('two, three and four views: how many are left stands at the seam', () => {
    const base: StripInput = {
      mode: 'core.lastman', phase: 'playing', timeLeft: 372, timed: true, limit: 2, md: { ts: [], lm: [2, 0, 9], rs: 94 } as unknown as ModeSnapshot, teams: null,
      seats: [7, 4, 9, 2].map((kills, i) => ({ name: `P${i + 1}`, color: '#fff', kills, alive: true })),
      leader: { name: 'Rollo', kills: 1 }, allied: false, up: [3, 4], map: null, sectors: [], nameOf: (s) => `N${s}`,
    };
    const s = fourStrip(base);
    expect(s).toMatchObject({ clock: '1:34', line: 'Round 2 · match 6:12' });
    expect(text(s.goal)).toBe('9 left First to 2 rounds');
    expect(text(stripHtml(s))).toContain('9 left');
    expect(fourStrip({ ...base, md: { ts: [], lm: [1, 3, 1] } as unknown as ModeSnapshot })).toMatchObject({ clock: '0:03', line: 'Next round' });
    const one = fourStrip({ ...base, limit: 1, md: { ts: [], lm: [1, 0, 9], rs: 94 } as unknown as ModeSnapshot });
    expect(one.line).toBe('Last one alive wins');
    expect(text(one.goal)).toBe('9 left');
    const three = threeStrip(base, 'Last Man Standing');
    expect(text(three.panel.goal)).toBe('9 left');
    expect(three.panel.win).toBe('First to 2 rounds');
  });

  it('the first death says you are out, not that you respawn in a moment', () => {
    expect(waitsForRound('core.lastman')).toBe(true);
    expect(tipText('death', false, waitsForRound('core.lastman'))).not.toContain('respawn in a moment');
  });

  it('the list goes by rounds won, then kills; Deathmatch by kills alone', () => {
    const hud = Object.assign(Object.create(Hud.prototype) as object, {
      roster: new Map(), teams: null, self: 0, classes: new Map(), pings: new Map(), alive: new Map(), leaders: new Set(), squadsRaw: null, honours: { mvp: new Map(), best: null },
      nextMap: '', onlineNote: '', mapName: 'Test', modeLabel: { textContent: '' }, timer: { textContent: '' }, rankCache: new Map(), ranks: null, rankPoints: () => 0,
    }) as unknown as Hud;
    const scores = [{ s: 0, k: 9, d: 1, o: 0 }, { s: 1, k: 2, d: 1, o: 1 }, { s: 2, k: 4, d: 1, o: 1 }] as never;
    const order = (mode: string) => {
      hud.setBoardMode(mode);
      const board = hud.boardData(scores, 0, false);
      return [board.obj, board.groups[0]!.rows.map((r) => r.slot)];
    };
    expect(order('core.lastman')).toEqual(['Won', [2, 1, 0]]);
    expect(order('core.deathmatch')).toEqual([null, [0, 2, 1]]);
    // The boxes beside the timer: rounds won, or kills in a match of one round.
    const box = () => ({ innerHTML: '', title: '' });
    const [sbLeft, sbRight] = [box(), box()];
    Object.assign(hud, { sbLeft, sbRight });
    const boxes = (mode: string, limit: number) => {
      hud.setBoardMode(mode);
      hud.setTeamScore(scores, 0, limit);
      return [sbLeft, sbRight].map((b) => text(b.innerHTML));
    };
    expect(boxes('core.lastman', 2)).toEqual(['0 You', '1 Leader']);
    expect(boxes('core.lastman', 1)).toEqual(['9 You', '4 Leader']);
    expect(boxes('core.deathmatch', 25)).toEqual(['9 You', '4 Leader']);
  });
});
