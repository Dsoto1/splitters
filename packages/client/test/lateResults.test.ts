import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, TICK_RATE, careerXp, emptyCareer, addMatch, matchProgress, type Career, type GameEvent, type ServerMessage } from '@tiletrigger/shared';
import type { Match } from '../../shared/src/match.ts';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost } from '../src/game/matchHost.ts';
import { CareerTally } from '../src/game/careerTally.ts';

/**
 * RESULTS-SLOW: a page further behind its own match than the pause after it. The page here is held back on purpose: it
 * reads what the match sent `behind` ticks later, in order, and does with a match's end what session.ts does.
 */
beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

const hosts: MatchHost[] = [];
afterEach(() => void hosts.splice(0).forEach((h) => h.stop()));

const PAUSE = 30;
const until = async (what: string, f: () => boolean) => {
  for (const end = Date.now() + 20000; !f(); await new Promise((r) => setTimeout(r, 5))) if (Date.now() > end) throw new Error(`never: ${what}`);
};

async function behind(ticks: number, answer: 'card' | 'none' | 'silent') {
  const inbox: { at: number; m: ServerMessage }[] = [];
  let match!: Match;
  const host = new MatchHost(makeMap([{ id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }], [[-2, 0, -2], [2, 0, 2]]), { name: 'One', botFill: 2, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.deathmatch'], intermissionTicks: PAUSE } }, { local: (m: ServerMessage) => void inbox.push({ at: match?.tick ?? 0, m }), send: () => undefined, close: () => undefined, facts: () => undefined } as never);
  hosts.push(host);
  host.onMatch = (m) => (match = m as unknown as Match);
  await host.start();
  host.ready(answer !== 'silent');
  await until('play', () => match.phase === 'playing');
  const me = match.combatants().find((c) => c.name === 'One')!.slot;
  const tally = new CareerTally(() => me, () => true, 0);
  const page = { career: emptyCareer() as Career, ends: 0, xp: 0, card: false, phase: '' };
  const read = (ev: GameEvent) => {
    if (ev.e !== 'round_end') return;
    page.ends++;
    const done = tally.finish(ev, 'core.deathmatch', null, 60_000, 'A map')!;
    page.xp += matchProgress(page.career, done).xp;
    page.career = addMatch(page.career, done);
    page.card = answer === 'card';
    if (answer === 'card') host.holdBetween();
    else if (answer === 'none') host.heardEnd();
  };
  /** The page reads everything old enough. */
  const step = () => {
    while (inbox.length && inbox[0]!.at <= match.tick - ticks) {
      const { m } = inbox.shift()!;
      if (m.t !== 'snapshot') continue;
      m.ev.forEach(read);
      page.phase = m.phase;
      if (m.phase !== 'intermission') page.card = false;
    }
  };
  const endedAt = match.tick;
  (match as unknown as { endRound(): void }).endRound();
  const run = async (n: number) => {
    const to = match.tick + n;
    await until(`${n} ticks`, () => (step(), match.tick >= to));
  };
  return { match, page, run, step, endedAt };
}

describe("a page far behind its own match reads the match's end after the pause", () => {
  it('finds the match still waiting: the results stay up, the match is counted once', async () => {
    const { match, page, run } = await behind(PAUSE * 3, 'card');
    await run(PAUSE * 2);
    expect([page.ends, match.phase]).toEqual([0, 'intermission']);
    await run(PAUSE * 6);
    expect([page.ends, page.phase, page.card, match.phase]).toEqual([1, 'intermission', true, 'intermission']);
    expect([page.career.matches, careerXp(page.career)]).toEqual([1, page.xp]);
    expect(page.xp).toBeGreaterThan(0);
  });

  it('and a page that wants no wait gets the whole pause for its scoreboard, then the next round', async () => {
    const { match, page, run, step } = await behind(PAUSE * 3, 'none');
    await until('the page has read the end', () => (step(), page.ends === 1));
    expect(match.phase).toBe('intermission');
    expect(match.intermissionEnds! - match.tick).toBeGreaterThan(PAUSE - 10);
    await until('the next round', () => match.phase !== 'intermission');
    await run(PAUSE * 4);
    expect([page.ends, page.career.matches]).toEqual([1, 1]);
  });

  it('a page in step changes nothing: with no wait asked, the pause is as long as ever', async () => {
    const { match, page, run, endedAt } = await behind(0, 'none');
    await run(6);
    expect(page.ends).toBe(1);
    expect(match.intermissionEnds! - endedAt).toBeLessThanOrEqual(PAUSE + 1);
    await run(PAUSE + 4);
    expect(match.phase).not.toBe('intermission');
  });

  it('a match nobody answers for (no page said it would) goes on by itself', async () => {
    const { match, run } = await behind(TICK_RATE * 60, 'silent');
    await run(PAUSE + 6);
    expect(match.phase).not.toBe('intermission');
  });
});
